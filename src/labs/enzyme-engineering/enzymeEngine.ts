/**
 * Pure simulation & kinetics engine for the Enzyme Engineering, Frugal Extraction & Kinetics Lab.
 * Supports Phase 1 Core (4) + Phase 2 Extended & Applied (5) presets over one shared engine.
 */

import {
  ENZYME_PRESETS,
  ENZYME_PRESET_MAP,
  PURE_ENZYME_PRESETS,
  type EnzymePreset,
  type EnzymePresetId,
  type SubstrateTubeId,
} from './enzymePresets';

export type EnzymeLabMode = 'training' | 'exam';
export type EnzymeTrainingStyle = 'extraction' | 'kinetics' | 'mystery';
export type EnzymeStage = 'structure' | 'extract' | 'assay' | 'kinetics' | 'report';
export type InhibitorMode = 'none' | 'competitive' | 'noncompetitive';
export type PpoInhibitorChoice = 'none' | 'ascorbic' | 'citric' | 'edta';
export type MysteryFault =
  | 'none'
  | 'boiled'
  | 'wrong-ph'
  | 'competitive'
  | 'noncompetitive';

export interface MysteryCase {
  key: string;
  presetId: EnzymePresetId;
  fault: MysteryFault;
}

export type PipetteReagent = 'substrate' | 'fresh' | 'boiled' | 'blank';

export interface PipetteState {
  hasTip: boolean;
  loadedReagent: PipetteReagent | null;
  dirtyFrom: PipetteReagent | null;
  tipContaminated: boolean;
}

export interface AssayTubeState {
  substrateAdded: boolean;
  enzymeAdded: boolean;
  reacted: boolean;
  contaminated?: boolean;
}

export interface EnzymeLabState {
  labMode: EnzymeLabMode;
  trainingStyle: EnzymeTrainingStyle;
  stage: EnzymeStage;
  presetId: EnzymePresetId;
  mysteryCase: MysteryCase | null;

  // Stage 1: Structure explorer
  structureCondition: 'native' | 'heat' | 'ph';
  substrateDocked: boolean;
  inspectedHotspots: string[];

  // Stage 2: Frugal extraction (Standard A + Standard B)
  saltBalanceTared: boolean;
  saltMassG: number;
  saltTransferred: boolean;
  sampleBalanceTared: boolean;
  sampleMassG: number;
  sampleTransferred: boolean;
  bufferVolumeMl: number;
  stirBarInBeaker: boolean;
  stirRpm: number;
  homogeneityPct: number;
  extractTempC: number;
  phProbeDocked: boolean;
  bufferPh: number;
  iceBathUsed: boolean;
  filtered: boolean;
  skippedTarePenalty: boolean;

  // Stage 3: 3-Tube proof of activity + Phase 2 preset controls
  tubes: {
    fresh: AssayTubeState;
    boiled: AssayTubeState;
    blank: AssayTubeState;
  };
  /** Tracks whether a dirty un-ejected tip ever cross-contaminated a bottle or control tube */
  crossContaminated: boolean;
  /** PPO anti-browning additive test */
  ppoInhibitor: PpoInhibitorChoice;
  /** Alliinase tissue crush activation gate (intact vs. crushed) */
  garlicCrushed: boolean;
  /** Mode C quick screening tubes */
  mysteryTubesTested: Partial<Record<SubstrateTubeId, boolean>>;
  mysteryThermalTested: boolean;

  // Stage 4: Optimization & Kinetics (#46)
  kineticTempC: number;
  kineticPh: number;
  substrateConcMm: number;
  inhibitor: InhibitorMode;
  kineticsPlotMode: 'mm' | 'lb';
  estimatedKmInput: string;
  estimatedVmaxInput: string;

  // Stage 5: Report & verdict
  selectedAppId: string | null;
  mysteryGuessEnzymeId: EnzymePresetId | null;
  mysteryGuessFault: MysteryFault | null;
  submitted: boolean;
}

export const BOAT_TARE_OFFSET_G = 1.245;
export const INHIBITOR_ALPHA = 2.0;

/** Exact buffer molarity mass calculation: m (g) = C (mol/L) × MW (g/mol) × V (L). */
export function computeBufferSaltMassG(
  molarityMolL: number,
  mwGPerMol: number,
  volumeMl: number
): number {
  const volumeL = Math.max(0, volumeMl) / 1000;
  return Number((Math.max(0, molarityMolL) * Math.max(0, mwGPerMol) * volumeL).toFixed(3));
}

/** Lipase titration activity (U/mL) = (V_NaOH_mL × N_NaOH × 1000) / (t_min × V_enzyme_mL) × DF */
export function computeLipaseTitrationActivityUml(params: {
  naohVolumeMl: number;
  naohNormality: number;
  timeMin: number;
  enzymeVolMl: number;
  dilutionFactor: number;
}): number {
  if (params.timeMin <= 0 || params.enzymeVolMl <= 0) return 0;
  const raw =
    (Math.max(0, params.naohVolumeMl) * Math.max(0, params.naohNormality) * 1000) /
    (params.timeMin * params.enzymeVolMl);
  return raw * Math.max(1, params.dilutionFactor);
}

/** Spectrophotometric rate via Beer-Lambert (µmol/min) = (ΔA/min × V_total_L) / (ε × l) × 10⁶ */
export function computeBeerLambertRateUmolMin(params: {
  deltaAbsPerMin: number;
  totalVolumeL: number;
  epsilonMInvCmInv: number;
  pathLengthCm?: number;
}): number {
  const l = params.pathLengthCm ?? 1.0;
  if (params.epsilonMInvCmInv <= 0 || l <= 0) return 0;
  return (
    ((Math.max(0, params.deltaAbsPerMin) * Math.max(0, params.totalVolumeL)) /
      (params.epsilonMInvCmInv * l)) *
    1_000_000
  );
}

/** Percent inhibition (%) = ((Rate_control − Rate_treated) / Rate_control) × 100 */
export function computePctInhibition(controlRate: number, treatedRate: number): number {
  if (controlRate <= 0) return 0;
  return Math.max(0, Math.min(100, ((controlRate - treatedRate) / controlRate) * 100));
}

/**
 * Citrus multi-enzyme cleaner clearing % across honest scientific controls.
 * Even when boiled, acid + D-limonene terpenes retain partial grease clearing!
 */
export function computeCitrusClearingPct(
  condition: 'raw' | 'boiled' | 'acid' | 'water',
  extractionIntegrity = 1
): number {
  switch (condition) {
    case 'raw':
      return Math.round(Math.max(40, Math.min(92, 46 + 44 * extractionIntegrity)));
    case 'boiled':
      return 48; // Enzymes denatured, organic acids + D-limonene remain partially active
    case 'acid':
      return 38; // Mild acid control alone
    case 'water':
      return 12; // Plain water baseline
  }
}

/** Thermal activity curve (0..1) with steep denaturation cliff. */
export function computeThermalFactor(tempC: number, preset: EnzymePreset): number {
  if (tempC >= preset.boilThresholdC + 8 || tempC >= 85) return 0;
  if (tempC <= preset.optTempC) {
    const ratio = Math.max(0, tempC) / Math.max(1, preset.optTempC);
    return Math.max(0.06, Math.min(1, 0.14 + 0.86 * Math.pow(ratio, 1.35)));
  }
  if (tempC <= preset.denatureOnsetC) {
    const frac =
      (tempC - preset.optTempC) / Math.max(1, preset.denatureOnsetC - preset.optTempC);
    return 1 - 0.24 * frac * frac;
  }
  const cliffSpan = Math.max(1, preset.boilThresholdC - preset.denatureOnsetC);
  const cliffFrac = Math.min(1, (tempC - preset.denatureOnsetC) / cliffSpan);
  const val = 0.76 * Math.pow(1 - cliffFrac, 2.2);
  return val < 0.015 ? 0 : val;
}

/** pH activity bell curve (0..1) centered at preset.optPh. */
export function computePhFactor(ph: number, preset: EnzymePreset): number {
  const delta = ph - preset.optPh;
  const sigma = Math.max(0.8, preset.phHalfWidth * 0.72);
  const val = Math.exp(-(delta * delta) / (2 * sigma * sigma));
  return val < 0.02 ? 0 : val;
}

/** Apparent kinetic constants under reversible competitive vs. non-competitive inhibition. */
export function getApparentKinetics(
  baseVmax: number,
  baseKm: number,
  inhibitor: InhibitorMode,
  alpha: number = INHIBITOR_ALPHA
): { vmaxApp: number; kmApp: number } {
  if (inhibitor === 'competitive') {
    return { vmaxApp: baseVmax, kmApp: baseKm * alpha };
  }
  if (inhibitor === 'noncompetitive') {
    return { vmaxApp: baseVmax / alpha, kmApp: baseKm };
  }
  return { vmaxApp: baseVmax, kmApp: baseKm };
}

/** Michaelis–Menten initial velocity: v = (Vmax_app · [S]) / (Km_app + [S]). */
export function computeMichaelisMentenRate(
  substrateConcMm: number,
  baseVmax: number,
  baseKm: number,
  inhibitor: InhibitorMode = 'none',
  alpha: number = INHIBITOR_ALPHA
): number {
  const s = Math.max(0, substrateConcMm);
  const { vmaxApp, kmApp } = getApparentKinetics(baseVmax, baseKm, inhibitor, alpha);
  if (s === 0 || vmaxApp <= 0) return 0;
  return (vmaxApp * s) / (kmApp + s);
}

/** Lineweaver–Burk double-reciprocal points (1/[S], 1/v). */
export function computeLineweaverBurkPoints(
  baseVmax: number,
  baseKm: number,
  inhibitor: InhibitorMode = 'none',
  sValuesMm: readonly number[] = [2, 3, 5, 10, 20, 40],
  alpha: number = INHIBITOR_ALPHA
): { invS: number; invV: number; s: number; v: number }[] {
  return sValuesMm
    .filter((s) => s > 0)
    .map((s) => {
      const v = computeMichaelisMentenRate(s, baseVmax, baseKm, inhibitor, alpha);
      return {
        s,
        v,
        invS: 1 / s,
        invV: v > 0 ? 1 / v : 0,
      };
    });
}

/** Enzyme volumetric activity (U/mL): (µmol/min) × (1 / V_enzyme_mL) × DF */
export function computeEnzymeActivityUml(params: {
  umolProduct: number;
  timeMin: number;
  enzymeVolMl: number;
  dilutionFactor: number;
}): number {
  if (params.timeMin <= 0 || params.enzymeVolMl <= 0) return 0;
  const umolPerMin = Math.max(0, params.umolProduct) / params.timeMin;
  return (umolPerMin / params.enzymeVolMl) * Math.max(1, params.dilutionFactor);
}

/** Specific activity (U/mg protein): Activity (U/mL) / Protein Conc (mg/mL) */
export function computeSpecificActivityUmg(
  activityUml: number,
  proteinConcMgMl: number
): number {
  if (proteinConcMgMl <= 0) return 0;
  return Math.max(0, activityUml) / proteinConcMgMl;
}

/** Extraction integrity factor (0..1) from Stage 2 choices. */
export function computeExtractionIntegrity(state: EnzymeLabState): number {
  const preset = ENZYME_PRESET_MAP[state.presetId];
  if (state.trainingStyle === 'kinetics') return 1.0;

  let factor = 1.0;
  const saltErr = Math.abs(state.saltMassG - preset.extractionBuffer.targetSaltG);
  const sampleErr = Math.abs(state.sampleMassG - preset.targetSampleMassG);
  if (state.saltMassG > 0 && saltErr > 0.12) factor *= 0.88;
  if (state.sampleMassG > 0 && sampleErr > 1.5) factor *= 0.85;

  // Mild pending-mix factor while actively preparing; gentle cold stirring (300–600 RPM) does NOT damage enzyme
  if (state.homogeneityPct < 60 && state.bufferVolumeMl > 0) factor *= 0.92;
  if (state.stirRpm > 950 && state.bufferVolumeMl > 0) factor *= 0.92; // foaming/shear penalty only

  const phFactor = computePhFactor(state.bufferPh, preset);
  if (state.bufferVolumeMl > 0) {
    factor *= Math.max(0.45, 0.55 + 0.45 * phFactor);
  }

  if (state.extractTempC >= preset.denatureOnsetC) {
    factor *= computeThermalFactor(state.extractTempC, preset);
  } else if (state.extractTempC > 22 && !state.iceBathUsed) {
    factor *= 0.68;
  } else if (!state.iceBathUsed && state.extractTempC > 8 && state.trainingStyle === 'extraction') {
    factor *= 0.84;
  }

  if (!state.filtered && state.trainingStyle === 'extraction' && state.bufferVolumeMl > 0) {
    factor *= 0.94;
  }

  return Math.max(0, Math.min(1, factor));
}

export function getMysteryFaultModifier(fault: MysteryFault): {
  activityScale: number;
  effectiveInhibitor: InhibitorMode;
  effectivePhShift: number;
} {
  switch (fault) {
    case 'boiled':
      return { activityScale: 0.01, effectiveInhibitor: 'none', effectivePhShift: 0 };
    case 'wrong-ph':
      return { activityScale: 0.22, effectiveInhibitor: 'none', effectivePhShift: 3.8 };
    case 'competitive':
      return { activityScale: 0.56, effectiveInhibitor: 'competitive', effectivePhShift: 0 };
    case 'noncompetitive':
      return { activityScale: 0.48, effectiveInhibitor: 'noncompetitive', effectivePhShift: 0 };
    default:
      return { activityScale: 1.0, effectiveInhibitor: 'none', effectivePhShift: 0 };
  }
}

export function computeRemainingActivityPct(state: EnzymeLabState): number {
  const preset = ENZYME_PRESET_MAP[state.presetId];
  const ext = computeExtractionIntegrity(state);
  const faultMod =
    state.trainingStyle === 'mystery' && state.mysteryCase
      ? getMysteryFaultModifier(state.mysteryCase.fault)
      : null;

  const tFactor = computeThermalFactor(state.kineticTempC, preset);
  const pFactor = computePhFactor(
    state.kineticPh + (faultMod ? faultMod.effectivePhShift : 0),
    preset
  );
  const inh =
    faultMod && faultMod.effectiveInhibitor !== 'none'
      ? faultMod.effectiveInhibitor
      : state.inhibitor;
  const sFactor =
    computeMichaelisMentenRate(state.substrateConcMm, preset.vmaxUml, preset.kmMm, inh) /
    preset.vmaxUml;
  const baseScale = faultMod ? faultMod.activityScale : 1;
  const crushGate = preset.id === 'alliinase' && !state.garlicCrushed ? 0.04 : 1;
  const ppoBlock =
    preset.id === 'ppo' && state.ppoInhibitor !== 'none'
      ? state.ppoInhibitor === 'edta'
        ? 0.08
        : state.ppoInhibitor === 'ascorbic'
          ? 0.1
          : 0.22
      : 1;

  return Math.max(
    0,
    Math.min(100, ext * tFactor * pFactor * sFactor * baseScale * crushGate * ppoBlock * 100)
  );
}

export interface KineticReadout {
  rateUml: number;
  relativeToVmaxPct: number;
  extractionIntegrityPct: number;
  combinedRemainingPct: number;
  thermalFactor: number;
  phFactor: number;
  substrateFactor: number;
}

/**
 * Consistent Stage 4 kinetic readout separating intrinsic kinetic rate
 * (v vs Vmax under active T, pH, [S], inhibitor) from Stage 2 extraction integrity.
 */
export function computeKineticReadout(state: EnzymeLabState): KineticReadout {
  const preset = ENZYME_PRESET_MAP[state.presetId];
  const ext = computeExtractionIntegrity(state);
  const faultMod =
    state.trainingStyle === 'mystery' && state.mysteryCase
      ? getMysteryFaultModifier(state.mysteryCase.fault)
      : null;

  const tFactor = computeThermalFactor(state.kineticTempC, preset);
  const pFactor = computePhFactor(
    state.kineticPh + (faultMod ? faultMod.effectivePhShift : 0),
    preset
  );
  const inh =
    faultMod && faultMod.effectiveInhibitor !== 'none'
      ? faultMod.effectiveInhibitor
      : state.inhibitor;
  const baseRate = computeMichaelisMentenRate(
    state.substrateConcMm,
    preset.vmaxUml,
    preset.kmMm,
    inh
  );
  const baseScale = faultMod ? faultMod.activityScale : 1;
  const crushGate = preset.id === 'alliinase' && !state.garlicCrushed ? 0.04 : 1;
  const ppoBlock =
    preset.id === 'ppo' && state.ppoInhibitor !== 'none'
      ? state.ppoInhibitor === 'edta'
        ? 0.08
        : state.ppoInhibitor === 'ascorbic'
          ? 0.1
          : 0.22
      : 1;

  const rateUml = baseRate * tFactor * pFactor * baseScale * crushGate * ppoBlock;
  const sFactor = preset.vmaxUml > 0 ? baseRate / preset.vmaxUml : 0;
  const relativeToVmaxPct =
    preset.vmaxUml > 0 ? Math.max(0, Math.min(100, (rateUml / preset.vmaxUml) * 100)) : 0;
  const combinedRemainingPct = Math.max(0, Math.min(100, ext * relativeToVmaxPct));

  return {
    rateUml,
    relativeToVmaxPct,
    extractionIntegrityPct: Math.round(ext * 100),
    combinedRemainingPct,
    thermalFactor: tFactor,
    phFactor: pFactor,
    substrateFactor: sFactor,
  };
}

export interface IntegrityIssue {
  code: 'ph' | 'temp' | 'mix' | 'rpm' | 'filter' | 'salt' | 'sample';
  ar: string;
  en: string;
}

/** Human-readable Stage 2 integrity breakdown shown in Training Mode only. */
export function describeExtractionIntegrityIssues(state: EnzymeLabState): IntegrityIssue[] {
  if (state.trainingStyle === 'kinetics') return [];
  const preset = ENZYME_PRESET_MAP[state.presetId];
  const issues: IntegrityIssue[] = [];

  if (state.saltMassG > 0 && Math.abs(state.saltMassG - preset.extractionBuffer.targetSaltG) > 0.12) {
    issues.push({
      code: 'salt',
      ar: `وزن الملح بعيد عن الهدف (${preset.extractionBuffer.targetSaltG.toFixed(2)} g)`,
      en: `Salt mass off target (${preset.extractionBuffer.targetSaltG.toFixed(2)} g)`,
    });
  }
  if (state.sampleMassG > 0 && Math.abs(state.sampleMassG - preset.targetSampleMassG) > 1.5) {
    issues.push({
      code: 'sample',
      ar: `وزن العيّنة بعيد عن الهدف (${preset.targetSampleMassG.toFixed(1)} g)`,
      en: `Sample mass off target (${preset.targetSampleMassG.toFixed(1)} g)`,
    });
  }
  if (state.bufferVolumeMl > 0) {
    const phFactor = computePhFactor(state.bufferPh, preset);
    if (phFactor < 0.92) {
      const actionAr =
        state.bufferPh < preset.optPh ? 'عاير بالـ NaOH ↑' : 'عاير بالـ HCl ↓';
      const actionEn =
        state.bufferPh < preset.optPh ? 'adjust up with NaOH ↑' : 'adjust down with HCl ↓';
      issues.push({
        code: 'ph',
        ar: `pH ${state.bufferPh.toFixed(2)} بعيد عن ${preset.optPh.toFixed(1)} — ${actionAr}`,
        en: `pH ${state.bufferPh.toFixed(2)} away from ${preset.optPh.toFixed(1)} — ${actionEn}`,
      });
    }
    if (state.homogeneityPct < 60) {
      issues.push({
        code: 'mix',
        ar: 'التجانس < 60% — أضف قضيب التحريك وأدر القرص',
        en: 'Homogeneity < 60% — drop stir bar & turn RPM dial',
      });
    }
    if (state.stirRpm > 950) {
      issues.push({
        code: 'rpm',
        ar: 'سرعة عالية (> 950 RPM) تسبّب رغوة وقصّاً',
        en: 'High shear (> 950 RPM) causes foaming',
      });
    }
    if (!state.filtered && state.trainingStyle === 'extraction') {
      issues.push({
        code: 'filter',
        ar: 'لم يُرشَّح المستخلص بعد',
        en: 'Extract not filtered yet',
      });
    }
  }
  if (state.extractTempC >= preset.denatureOnsetC || (state.extractTempC > 22 && !state.iceBathUsed)) {
    issues.push({
      code: 'temp',
      ar: `الحرارة ${state.extractTempC.toFixed(0)} °C — انقل الكأس للحمام الثلجي`,
      en: `Temp ${state.extractTempC.toFixed(0)} °C — move beaker to ice bath`,
    });
  } else if (!state.iceBathUsed && state.extractTempC > 8 && state.trainingStyle === 'extraction') {
    issues.push({
      code: 'temp',
      ar: `الحرارة ${state.extractTempC.toFixed(0)} °C > 8 °C — برّده بالثلج`,
      en: `Temp ${state.extractTempC.toFixed(0)} °C > 8 °C — cool on ice`,
    });
  }
  return issues;
}

/** Pure micropipette tip/reagent state machine (no tip → pick → aspirate → dispense → eject). */
export function createInitialPipetteState(): PipetteState {
  return {
    hasTip: false,
    loadedReagent: null,
    dirtyFrom: null,
    tipContaminated: false,
  };
}

export function pickPipetteTip(p: PipetteState): {
  next: PipetteState;
  ok: boolean;
  reason?: 'already-tipped';
} {
  if (p.hasTip) return { next: p, ok: false, reason: 'already-tipped' };
  return {
    next: { hasTip: true, loadedReagent: null, dirtyFrom: null, tipContaminated: false },
    ok: true,
  };
}

export function aspiratePipetteReagent(
  p: PipetteState,
  reagent: PipetteReagent
): {
  next: PipetteState;
  ok: boolean;
  contaminated: boolean;
  reason?: 'no-tip' | 'already-loaded';
} {
  if (!p.hasTip) return { next: p, ok: false, contaminated: false, reason: 'no-tip' };
  if (p.loadedReagent !== null) {
    return { next: p, ok: false, contaminated: false, reason: 'already-loaded' };
  }
  // Cross-contamination happens when a tip previously used for a different reagent enters another bottle
  const contaminated = p.dirtyFrom !== null && p.dirtyFrom !== reagent;
  return {
    next: {
      hasTip: true,
      loadedReagent: reagent,
      dirtyFrom: p.dirtyFrom,
      tipContaminated: p.tipContaminated || contaminated,
    },
    ok: true,
    contaminated,
  };
}

export function dispensePipetteToTube(
  p: PipetteState,
  _tube: 'fresh' | 'boiled' | 'blank'
): {
  next: PipetteState;
  ok: boolean;
  dispensed: PipetteReagent | null;
  contaminated: boolean;
  reason?: 'empty';
} {
  if (!p.hasTip || p.loadedReagent === null) {
    return { next: p, ok: false, dispensed: null, contaminated: false, reason: 'empty' };
  }
  const dispensed = p.loadedReagent;
  const contaminated = p.tipContaminated;
  return {
    next: {
      hasTip: true,
      loadedReagent: null,
      dirtyFrom: p.dirtyFrom ?? dispensed,
      tipContaminated: p.tipContaminated,
    },
    ok: true,
    dispensed,
    contaminated,
  };
}

export function ejectPipetteTip(_p: PipetteState): PipetteState {
  return createInitialPipetteState();
}

export function countAssayAdditions(tubes: EnzymeLabState['tubes']): number {
  let count = 0;
  for (const id of ['fresh', 'boiled', 'blank'] as const) {
    if (tubes[id].substrateAdded) count += 1;
    if (tubes[id].enzymeAdded) count += 1;
  }
  return count;
}

/**
 * Relative tube readout (0..1) for Stage 3 Fresh vs. Boiled vs. Blank tubes.
 * Respects Phase 2 scientific rules: PPO inhibitor stops browning, Alliinase requires crushing,
 * citrus_cleaner retains partial non-enzymatic clearing when boiled,
 * and cross-contaminated negative controls show visible trace fizz (~0.12).
 */
export function computeAssayTubeSignal(
  preset: EnzymePreset,
  tube: 'fresh' | 'boiled' | 'blank',
  extractionIntegrity: number,
  faultOverride: MysteryFault = 'none',
  opts?: { ppoInhibitor?: PpoInhibitorChoice; garlicCrushed?: boolean; contaminated?: boolean }
): number {
  if (tube === 'blank') {
    return opts?.contaminated ? 0.12 : 0;
  }
  if (tube === 'boiled') {
    if (preset.id === 'citrus_cleaner') return 0.48; // partial acid + D-limonene persistence!
    return opts?.contaminated ? 0.14 : 0.01;
  }
  const faultScale = getMysteryFaultModifier(faultOverride).activityScale;
  let extra = 1;
  if (preset.id === 'ppo' && opts?.ppoInhibitor && opts.ppoInhibitor !== 'none') {
    extra = opts.ppoInhibitor === 'edta' ? 0.08 : opts.ppoInhibitor === 'ascorbic' ? 0.1 : 0.22;
  }
  if (preset.id === 'alliinase' && opts?.garlicCrushed === false) {
    extra = 0.04;
  }
  return Math.max(0, Math.min(1, extractionIntegrity * faultScale * extra * (preset.id === 'catalase' ? 1 : 0.96)));
}

/**
 * Stage 3-accurate "Remaining Activity %" tied strictly to the Fresh assay tube / extract integrity
 * (NEVER multiplied by Stage 4's [S]=Km 50% Michaelis-Menten saturation factor!).
 */
export function computeAssayRemainingActivityPct(state: EnzymeLabState): number {
  const preset = ENZYME_PRESET_MAP[state.presetId];
  const ext = computeExtractionIntegrity(state);
  const fault: MysteryFault =
    state.trainingStyle === 'mystery' && state.mysteryCase ? state.mysteryCase.fault : 'none';
  const rawMax = preset.id === 'catalase' ? 1 : 0.96;
  const freshSig = computeAssayTubeSignal(preset, 'fresh', ext, fault, {
    ppoInhibitor: state.ppoInhibitor,
    garlicCrushed: state.garlicCrushed,
  });
  return Math.max(0, Math.min(100, Math.round((freshSig / rawMax) * 100)));
}

/**
 * Returns null until the Fresh assay tube has actually received both substrate & extract
 * (prevents displaying a premature 100% reading while tubes are still empty).
 */
export function computeMeasuredAssayRemainingPct(state: EnzymeLabState): number | null {
  if (!state.tubes.fresh.reacted) return null;
  return computeAssayRemainingActivityPct(state);
}

export function computeDiagnosticSubstrateSignal(
  presetId: EnzymePresetId,
  tubeId: SubstrateTubeId,
  fault: MysteryFault
): number {
  const preset = ENZYME_PRESET_MAP[presetId];
  if (preset.assayTubeId !== tubeId) return 0;
  if (fault === 'boiled') return 0.02;
  if (fault === 'wrong-ph') return 0.25;
  if (fault === 'competitive') return 0.62;
  if (fault === 'noncompetitive') return 0.52;
  return 0.95;
}

/**
 * Randomized mystery picker drawing across ALL 8 pure enzymes (excludes multi-enzyme citrus_cleaner)
 * guaranteeing NO immediate repeat of the previous case key.
 */
export function pickNextMysteryCase(
  prevKey: string | null,
  rng: () => number = Math.random
): MysteryCase {
  const faults: readonly MysteryFault[] = [
    'none',
    'boiled',
    'wrong-ph',
    'competitive',
    'noncompetitive',
  ];
  const pool: MysteryCase[] = [];
  for (const preset of PURE_ENZYME_PRESETS) {
    for (const fault of faults) {
      pool.push({
        key: `${preset.id}::${fault}`,
        presetId: preset.id,
        fault,
      });
    }
  }
  const candidates = prevKey ? pool.filter((c) => c.key !== prevKey) : pool;
  const idx = Math.floor(rng() * candidates.length) % candidates.length;
  return candidates[idx];
}

export function pickNextPresetId(
  prevId: EnzymePresetId | null,
  rng: () => number = Math.random
): EnzymePresetId {
  const candidates = prevId
    ? ENZYME_PRESETS.map((p) => p.id).filter((id) => id !== prevId)
    : ENZYME_PRESETS.map((p) => p.id);
  const idx = Math.floor(rng() * candidates.length) % candidates.length;
  return candidates[idx];
}

export function createInitialEnzymeState(
  labMode: EnzymeLabMode = 'training',
  trainingStyle: EnzymeTrainingStyle = 'extraction',
  presetId: EnzymePresetId = 'catalase',
  mysteryCase: MysteryCase | null = null
): EnzymeLabState {
  const resolvedPresetId =
    trainingStyle === 'mystery' && mysteryCase ? mysteryCase.presetId : presetId;
  const preset = ENZYME_PRESET_MAP[resolvedPresetId];

  const startStage: EnzymeStage =
    trainingStyle === 'kinetics'
      ? 'kinetics'
      : trainingStyle === 'mystery'
        ? 'assay'
        : 'structure';

  return {
    labMode,
    trainingStyle,
    stage: startStage,
    presetId: resolvedPresetId,
    mysteryCase,

    structureCondition: 'native',
    substrateDocked: false,
    inspectedHotspots: [],

    saltBalanceTared: false,
    saltMassG: 0,
    saltTransferred: false,
    sampleBalanceTared: false,
    sampleMassG: 0,
    sampleTransferred: false,
    bufferVolumeMl: 0,
    stirBarInBeaker: false,
    stirRpm: 0,
    homogeneityPct: 0,
    extractTempC: 4,
    phProbeDocked: false,
    bufferPh: preset.extractionBuffer.saltFormula.includes('KH₂PO₄')
      ? 4.7
      : Number(Math.max(4.0, Math.min(preset.extractionBuffer.targetPh - 0.8, 6.6)).toFixed(2)),
    iceBathUsed: false,
    filtered: false,
    skippedTarePenalty: false,

    tubes: {
      fresh: { substrateAdded: false, enzymeAdded: false, reacted: false, contaminated: false },
      boiled: { substrateAdded: false, enzymeAdded: false, reacted: false, contaminated: false },
      blank: { substrateAdded: false, enzymeAdded: false, reacted: false, contaminated: false },
    },
    crossContaminated: false,
    ppoInhibitor: 'none',
    garlicCrushed: false,
    mysteryTubesTested: {},
    mysteryThermalTested: false,

    kineticTempC: preset.optTempC,
    kineticPh: preset.optPh,
    substrateConcMm: preset.kmMm,
    inhibitor: 'none',
    kineticsPlotMode: 'mm',
    estimatedKmInput: '',
    estimatedVmaxInput: '',

    selectedAppId: null,
    mysteryGuessEnzymeId: null,
    mysteryGuessFault: null,
    submitted: false,
  };
}

export interface EnzymeErrorItem {
  code: string;
  ar: string;
  en: string;
  deduction: number;
}

export interface EnzymeEvaluationResult {
  score: number;
  passed: boolean;
  activityUml: number;
  specificActivityUmg: number;
  remainingPct: number;
  extractionIntegrityPct: number;
  errors: EnzymeErrorItem[];
}

export function evaluateEnzymeRun(state: EnzymeLabState): EnzymeEvaluationResult {
  const preset = ENZYME_PRESET_MAP[state.presetId];
  const extIntegrity = computeExtractionIntegrity(state);
  const fault = state.mysteryCase?.fault ?? 'none';
  const inh =
    state.trainingStyle === 'mystery' &&
    (fault === 'competitive' || fault === 'noncompetitive')
      ? fault
      : state.inhibitor;
  const { vmaxApp, kmApp } = getApparentKinetics(preset.vmaxUml, preset.kmMm, inh);
  const activityUml = Number(
    (
      computeMichaelisMentenRate(state.substrateConcMm, preset.vmaxUml, preset.kmMm, inh) *
      computeThermalFactor(state.kineticTempC, preset) *
      computePhFactor(state.kineticPh, preset) *
      extIntegrity *
      (state.trainingStyle === 'mystery' && fault === 'boiled' ? 0.01 : 1)
    ).toFixed(1)
  );
  const specificActivityUmg = Number(
    computeSpecificActivityUmg(activityUml, preset.proteinConcMgMl).toFixed(1)
  );
  const remainingPct = computeAssayRemainingActivityPct(state);

  let score = 100;
  const errors: EnzymeErrorItem[] = [];
  const addErr = (item: EnzymeErrorItem) => {
    errors.push(item);
    score -= item.deduction;
  };

  if (state.trainingStyle === 'extraction') {
    if (state.skippedTarePenalty) {
      addErr({
        code: 'skipped-tare',
        ar: 'تخطّي ضغط زر TARE قبل الوزن أضاف كتلة قارب الوزن (1.245 g) للقياس.',
        en: 'Skipping TARE before weighing added the weigh-boat offset (1.245 g).',
        deduction: 12,
      });
    }
    if (!state.iceBathUsed || state.extractTempC > 22) {
      addErr({
        code: 'warm-extraction',
        ar: 'الاستخلاص بدرجة حرارة مرتفعة أو دون حمّام ثلجي (0–4 °C) خفّض فعالية المستخلص.',
        en: 'Warm extraction or skipping the 0–4 °C ice bath reduced extract activity.',
        deduction: 15,
      });
    }
    if (!state.filtered) {
      addErr({
        code: 'unfiltered',
        ar: 'لم يُرشَّح المستخلص عبر الشاش/المصفاة قبل المقايسة.',
        en: 'Crude extract was not filtered through cheesecloth/mesh before assay.',
        deduction: 8,
      });
    }
    if (!state.tubes.fresh.reacted || !state.tubes.boiled.reacted || !state.tubes.blank.reacted) {
      addErr({
        code: 'incomplete-controls',
        ar: 'لم تُنفّذ جميع الأنابيب الثلاثة (الطازج + المغلي + الشاهد السالب).',
        en: 'All three assay tubes (Fresh + Boiled + Blank) must be run.',
        deduction: 15,
      });
    }
    if (state.crossContaminated) {
      addErr({
        code: 'cross-contamination',
        ar: 'حدث تلوّث متبادل نتيجة استخدام رأس ماصّة مستعمل بين كواشف مختلفة دون التخلّص منه.',
        en: 'Cross-contamination occurred from reusing a dirty pipette tip across different reagents.',
        deduction: 12,
      });
    }
  }

  if (state.trainingStyle === 'mystery' && state.mysteryCase) {
    if (state.mysteryGuessEnzymeId !== state.mysteryCase.presetId) {
      addErr({
        code: 'wrong-enzyme-id',
        ar: 'تشخيص هوية الإنزيم المجهول غير صحيح مقارنة بنتائج الأنابيب.',
        en: 'Mystery enzyme identification did not match the substrate tube fingerprint.',
        deduction: 40,
      });
    }
    if (state.mysteryGuessFault !== state.mysteryCase.fault) {
      addErr({
        code: 'wrong-fault',
        ar: 'تشخيص سبب تغيّر الفعالية (تمسّخ/pH/تثبيط) غير دقيق.',
        en: 'Batch activity fault diagnosis (boiled/pH/inhibitor) was incorrect.',
        deduction: 25,
      });
    }
  }

  if (state.trainingStyle === 'kinetics' || state.estimatedKmInput.trim() !== '') {
    const kmEst = Number.parseFloat(state.estimatedKmInput);
    if (!Number.isFinite(kmEst) || Math.abs(kmEst - kmApp) / Math.max(0.5, kmApp) > 0.2) {
      addErr({
        code: 'km-estimate',
        ar: `تقدير Km الظاهري بعيد عن القيمة المتوقعة (${kmApp.toFixed(1)} mM).`,
        en: `Estimated apparent Km differed from expected (${kmApp.toFixed(1)} mM).`,
        deduction: 12,
      });
    }
  }
  if (state.trainingStyle === 'kinetics' || state.estimatedVmaxInput.trim() !== '') {
    const vmaxEst = Number.parseFloat(state.estimatedVmaxInput);
    if (!Number.isFinite(vmaxEst) || Math.abs(vmaxEst - vmaxApp) / Math.max(1, vmaxApp) > 0.2) {
      addErr({
        code: 'vmax-estimate',
        ar: `تقدير Vmax الظاهري بعيد عن القيمة المتوقعة (${vmaxApp.toFixed(1)} U/mL).`,
        en: `Estimated apparent Vmax differed from expected (${vmaxApp.toFixed(1)} U/mL).`,
        deduction: 12,
      });
    }
  }

  if (state.selectedAppId !== preset.application.id) {
    addErr({
      code: 'app-mismatch',
      ar: 'التطبيق التقاني الحيوي المختار لا يطابق هذا الإنزيم.',
      en: 'Selected biotechnological application does not match this enzyme.',
      deduction: 10,
    });
  }

  const finalScore = Math.max(0, Math.min(100, Math.round(score)));
  return {
    score: finalScore,
    passed: finalScore >= 65,
    activityUml,
    specificActivityUmg,
    remainingPct,
    extractionIntegrityPct: Math.round(extIntegrity * 100),
    errors,
  };
}

export interface ShuffledApplicationChoice {
  id: string;
  presetId: EnzymePresetId;
  title: { ar: string; en: string };
}

/** Deterministic seeded Fisher-Yates shuffle so choices reorder once per round stably. */
export function shuffleApplicationChoices(seed: string): ShuffledApplicationChoice[] {
  const items: ShuffledApplicationChoice[] = ENZYME_PRESETS.map((p) => ({
    id: p.application.id,
    presetId: p.id,
    title: p.application.title,
  }));
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const nextRand = () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export interface EnzymeStageScore {
  id: EnzymeStage;
  title: { ar: string; en: string };
  detail: { ar: string; en: string };
  earned: number;
  max: number;
  applicable: boolean;
}

export interface EnzymeAutopsyItem {
  code: string;
  title: { ar: string; en: string };
  detail: { ar: string; en: string };
  fix?: { ar: string; en: string };
  severity?: 'error' | 'warning';
  deduction?: number;
}

export interface EnzymeCalculationBreakdown {
  freshSignal: number;
  boiledSignal: number;
  blankSignal: number;
  freshReadout: string;
  boiledReadout: string;
  blankReadout: string;
  dilutionFactor: number;
  enzymeVolMl: number;
  umolPerMinRaw: number;
  substrateConcMm: number;
  kmMm: number;
  vmaxUml: number;
  kmAppMm: number;
  vmaxAppUml: number;
  inhibitor: InhibitorMode;
  thermalFactor: number;
  phFactor: number;
  extractionIntegrityPct: number;
  remainingActivityPct: number;
  activityUml: number;
  proteinConcMgMl: number;
  specificActivityUmg: number;
}

export interface EnzymeReport {
  evaluation: EnzymeEvaluationResult;
  preset: EnzymePreset;
  xpEarned: number;
  stageScores: EnzymeStageScore[];
  strengths: EnzymeAutopsyItem[];
  mistakes: EnzymeAutopsyItem[];
  calculations: EnzymeCalculationBreakdown;
}

function formatAssaySignalLabel(
  preset: EnzymePreset,
  sig: number,
  reacted: boolean,
  contaminated: boolean,
  tubeId: 'fresh' | 'boiled' | 'blank'
): string {
  if (!reacted) return '—';
  if (preset.assayType === 'o2-foam') {
    const mm =
      tubeId === 'fresh'
        ? Math.min(60, Math.max(0, Math.round(sig * 60)))
        : tubeId === 'boiled'
          ? contaminated
            ? 9
            : Math.max(1, Math.round(sig * 60))
          : contaminated
            ? 7
            : 0;
    return `${mm} mm O₂`;
  }
  if (preset.assayType === 'browning-slice') {
    return `A₄₂₀ ${(0.06 + sig * 0.82).toFixed(2)}`;
  }
  if (preset.assayType === 'phenolphthalein-fade') {
    return `pH ${(8.5 - sig * 2.1).toFixed(1)}`;
  }
  if (preset.assayType === 'lox-a234-aroma') {
    return `A₂₃₄ ${(0.08 + sig * 1.45).toFixed(2)}`;
  }
  if (preset.assayType === 'citrus-stain-tiles') {
    return `${Math.round(sig * 100)}% clear`;
  }
  return `${Math.round(sig * 100)}%`;
}

/**
 * Single source of truth for Stage 5 Report, Per-Stage Score Breakdown,
 * Dynamic Error Autopsy, and Transparent U/mL & U/mg Calculations.
 */
export function buildEnzymeReport(state: EnzymeLabState): EnzymeReport {
  const evaluation = evaluateEnzymeRun(state);
  const preset = ENZYME_PRESET_MAP[state.presetId];
  const extIntegrity = computeExtractionIntegrity(state);
  const fault: MysteryFault =
    state.trainingStyle === 'mystery' && state.mysteryCase ? state.mysteryCase.fault : 'none';
  const inh: InhibitorMode =
    state.trainingStyle === 'mystery' &&
    (fault === 'competitive' || fault === 'noncompetitive')
      ? fault
      : state.inhibitor;
  const { vmaxApp, kmApp } = getApparentKinetics(preset.vmaxUml, preset.kmMm, inh);
  const tFactor = computeThermalFactor(state.kineticTempC, preset);
  const pFactor = computePhFactor(state.kineticPh, preset);

  const freshSignal = computeAssayTubeSignal(preset, 'fresh', extIntegrity, fault, {
    ppoInhibitor: state.ppoInhibitor,
    garlicCrushed: state.garlicCrushed,
    contaminated: Boolean(state.tubes.fresh.contaminated),
  });
  const boiledSignal = computeAssayTubeSignal(preset, 'boiled', extIntegrity, fault, {
    ppoInhibitor: state.ppoInhibitor,
    garlicCrushed: state.garlicCrushed,
    contaminated: Boolean(state.tubes.boiled.contaminated),
  });
  const blankSignal = computeAssayTubeSignal(preset, 'blank', extIntegrity, fault, {
    ppoInhibitor: state.ppoInhibitor,
    garlicCrushed: state.garlicCrushed,
    contaminated: Boolean(state.tubes.blank.contaminated),
  });

  const enzymeVolMl = 0.1;
  const umolPerMinRaw = Number(
    ((evaluation.activityUml * enzymeVolMl) / Math.max(1, preset.dilutionFactor)).toFixed(3)
  );
  const specificActivityUmg = Number(
    computeSpecificActivityUmg(evaluation.activityUml, preset.proteinConcMgMl).toFixed(1)
  );

  const errByCode = new Map(evaluation.errors.map((e) => [e.code, e]));
  const strengths: EnzymeAutopsyItem[] = [];
  const mistakes: EnzymeAutopsyItem[] = [];

  // ---- Stage 1: Structure ----
  const structurePts =
    (state.substrateDocked ? 6 : 0) + (state.inspectedHotspots.length > 0 ? 4 : 0);
  if (state.substrateDocked) {
    strengths.push({
      code: 'structure-dock',
      title: { ar: 'تلاؤم مستحث سليم للموقع الفعّال', en: 'Correct Active-Site Induced Fit' },
      detail: {
        ar: `تم ربط الركيزة داخل الجيب التحفيزي (${preset.activeSiteResidues}) في الحالة الطبيعية.`,
        en: `Docked substrate into the native catalytic pocket (${preset.activeSiteResidues}).`,
      },
    });
  }

  // ---- Stage 2: Extraction ----
  const isExtraction = state.trainingStyle === 'extraction';
  let extractPts = 35;
  if (isExtraction) {
    if (state.skippedTarePenalty) {
      extractPts -= 12;
      mistakes.push({
        code: 'skipped-tare',
        severity: 'error',
        deduction: 12,
        title: { ar: 'تخطّي تصفير الميزان (TARE)', en: 'Skipped Balance TARE' },
        detail: {
          ar: `أُضيفت كتلة قارب الوزن (${BOAT_TARE_OFFSET_G.toFixed(3)} g) إلى القراءة مما شوّه تركيز المنظّم/العيّنة.`,
          en: `Weigh-boat tare offset (${BOAT_TARE_OFFSET_G.toFixed(3)} g) inflated the recorded mass.`,
        },
        fix: {
          ar: 'اضغط TARE دائماً بعد وضع قارب الوزن وقبل إضافة الملح أو العيّنة.',
          en: 'Always press TARE after placing the weigh boat and before adding reagent.',
        },
      });
    } else if (state.saltBalanceTared || state.sampleBalanceTared) {
      strengths.push({
        code: 'tare-ok',
        title: { ar: 'تصفير دقيق للميزان التحليلي (TARE)', en: 'Proper Analytical Balance TARE' },
        detail: {
          ar: 'تم تصفير كتلة قارب الوزن قبل القياس لضمان تركيز دقيق للمنظّم والعيّنة.',
          en: 'Tared the weigh boat properly prior to dosing buffer salt and sample.',
        },
      });
    }

    if (!state.iceBathUsed || state.extractTempC > 22) {
      extractPts -= 15;
      mistakes.push({
        code: 'warm-extraction',
        severity: 'error',
        deduction: 15,
        title: { ar: 'استخلاص حراري دون حماية ثلجية', en: 'Warm / Unchilled Extraction' },
        detail: {
          ar: `الحرارة (${state.extractTempC.toFixed(0)} °C) أو غياب الحمّام الثلجي (0–4 °C) يسرّع التفكك الحراري والتحلّل الذاتي للإنزيم.`,
          en: `Extracting at ${state.extractTempC.toFixed(0)} °C without a 0–4 °C ice bath accelerates denaturation and proteolysis.`,
        },
        fix: {
          ar: 'انقل الكأس إلى الحمّام الثلجي (0–4 °C) فور إضافة المنظّم.',
          en: 'Move the extraction beaker onto the 0–4 °C ice bath immediately.',
        },
      });
    } else {
      strengths.push({
        code: 'cold-ok',
        title: { ar: 'استخلاص بارد سليم (0–4 °C)', en: 'Cold Extraction Maintained (0–4 °C)' },
        detail: {
          ar: 'استخدام الحمّام الثلجي حافظ على ثبات البنية الثلاثية للإنزيم ومنع تمسّخه.',
          en: 'Ice bath cooling preserved native tertiary folding and minimized loss.',
        },
      });
    }

    if (state.bufferVolumeMl > 0 && Math.abs(state.bufferPh - preset.optPh) > 0.55) {
      mistakes.push({
        code: 'wrong-buffer-ph',
        severity: 'warning',
        deduction: 0,
        title: { ar: 'انحراف pH محلول الاستخلاص', en: 'Extraction Buffer pH Drift' },
        detail: {
          ar: `سُجّل pH ${state.bufferPh.toFixed(2)} مقابل القيمة المثلى ${preset.optPh.toFixed(1)}، ما يقلل سلامة المستخلص.`,
          en: `Recorded pH ${state.bufferPh.toFixed(2)} vs. optimum ${preset.optPh.toFixed(1)}, lowering extraction integrity.`,
        },
        fix: {
          ar:
            state.bufferPh < preset.optPh
              ? 'عاير المحلول بقطرات NaOH 0.2 M مع قطب pH حتى الوصول للنطاق الأمثل.'
              : 'عاير المحلول بقطرات HCl 0.2 M مع قطب pH حتى الوصول للنطاق الأمثل.',
          en:
            state.bufferPh < preset.optPh
              ? 'Titrate up with NaOH 0.2 M using the docked pH probe.'
              : 'Titrate down with HCl 0.2 M using the docked pH probe.',
        },
      });
    } else if (state.bufferVolumeMl > 0) {
      strengths.push({
        code: 'ph-ok',
        title: { ar: 'معايرة دقيقة لـ pH المنظّم', en: 'Accurate Buffer pH Calibration' },
        detail: {
          ar: `تم ضبط المحلول قرب pH ${preset.optPh.toFixed(1)} (${preset.optPhRangeLabel}).`,
          en: `Adjusted buffer near optimum pH ${preset.optPh.toFixed(1)} (${preset.optPhRangeLabel}).`,
        },
      });
    }

    if (!state.filtered) {
      extractPts -= 8;
      mistakes.push({
        code: 'unfiltered',
        severity: 'error',
        deduction: 8,
        title: { ar: 'تجاهل خطوة الترشيح', en: 'Extract Left Unfiltered' },
        detail: {
          ar: 'بقايا الأنسجة العالقة تعكّر القياس وتُضعف تجانس المقايسة.',
          en: 'Cellular debris scatters optical readings and reduces assay reproducibility.',
        },
        fix: {
          ar: 'اسكب المستخلص عبر قمع الشاش/المصفاة قبل نقله لأنابيب المقايسة.',
          en: 'Pour the extract through the cheesecloth funnel before running assays.',
        },
      });
    } else {
      strengths.push({
        code: 'filtered-ok',
        title: { ar: 'ترشيح وتصفية المستخلص الخام', en: 'Clean Extract Filtration' },
        detail: {
          ar: 'أُزيلت الألياف والرواسب الصلبة للحصول على راشح صافٍ جاهز للمقايسة.',
          en: 'Removed insoluble tissue debris to obtain a clarified enzymatic filtrate.',
        },
      });
    }
  }
  extractPts = Math.max(0, extractPts);

  // ---- Stage 3: Assay & Controls ----
  let assayPts = 25;
  if (isExtraction) {
    const allReacted =
      state.tubes.fresh.reacted && state.tubes.boiled.reacted && state.tubes.blank.reacted;
    if (!allReacted) {
      assayPts -= 15;
      mistakes.push({
        code: 'incomplete-controls',
        severity: 'error',
        deduction: 15,
        title: { ar: 'نقص في أنابيب الشواهد', en: 'Incomplete Assay Controls' },
        detail: {
          ar: 'يجب تنفيذ الأنابيب الثلاثة معاً (طازج + مغلي + شاهد سالب) لإثبات الطبيعة الإنزيمية للتفاعل.',
          en: 'All three tubes (Fresh, Boiled, Blank) are required to prove enzymatic catalysis.',
        },
        fix: {
          ar: 'أضف الركيزة والكاشف المطابق لكل أنبوب من الأنابيب الثلاثة في المرحلة 3.',
          en: 'Complete both substrate and matched reagent additions for all 3 tubes in Stage 3.',
        },
      });
    } else {
      strengths.push({
        code: 'controls-ok',
        title: { ar: 'إتمام الشواهد الثلاثة كاملة', en: 'All 3 Assay Controls Completed' },
        detail: {
          ar:
            preset.id === 'citrus_cleaner'
              ? 'قورنت الفعالية الخام مع المغلي (أثر الأحماض والتربينات المتبقي) والشاهد السالب.'
              : 'تحقّق الشاهد المغلي المنخفض جداً مقابل الأنبوب الطازج النشط والشاهد السالب الصفري.',
          en:
            preset.id === 'citrus_cleaner'
              ? 'Compared raw bio-extract against boiled (persistent acid/terpene effect) and blank.'
              : 'Confirmed near-zero boiled control vs. active fresh tube and zero blank.',
        },
      });
    }

    if (state.crossContaminated) {
      assayPts -= 12;
      mistakes.push({
        code: 'cross-contamination',
        severity: 'error',
        deduction: 12,
        title: { ar: 'تلوّث متبادل برأس الماصّة', en: 'Pipette Tip Cross-Contamination' },
        detail: {
          ar: 'إعادة استخدام رأس مستعمل بين كواشف مختلفة لوّثت المحاليل وأحدثت فوراناً كاذباً في الشواهد.',
          en: 'Reusing a dirty tip transferred enzyme traces and caused false signal in negative controls.',
        },
        fix: {
          ar: 'تخلّص من الرأس المستعمل في سلة النفايات الحمراء ثم ركّب رأساً نظيفاً قبل كل كاشف مختلف.',
          en: 'Eject used tips into the red waste bin and mount a fresh tip for each different reagent.',
        },
      });
    } else if (allReacted) {
      strengths.push({
        code: 'tips-clean',
        title: { ar: 'استخدام نظيف لرؤوس الماصّة الدقيقة', en: 'Clean Micropipette Tip Technique' },
        detail: {
          ar: 'تم تفادي أي تلوّث متبادل بين الكواشف وأنابيب الشواهد.',
          en: 'Prevented cross-contamination between reagents and negative controls.',
        },
      });
    }
  } else if (state.trainingStyle === 'mystery') {
    const testedCount = Object.values(state.mysteryTubesTested).filter(Boolean).length;
    assayPts = Math.min(25, Math.round((testedCount / 8) * 18) + (state.mysteryThermalTested ? 7 : 0));
    if (testedCount === 8 && state.mysteryThermalTested) {
      strengths.push({
        code: 'mystery-screen-ok',
        title: { ar: 'فحص شامل للأنابيب الثمانية واختبار الحرارة', en: 'Full 8-Tube & Thermal Screen' },
        detail: {
          ar: 'اختُبرت جميع الركائز التشخيصية الثماني متبوعة بالاختبار الحراري الحركي.',
          en: 'Screened all 8 substrate tubes followed by the thermal & kinetic test.',
        },
      });
    }
  }
  assayPts = Math.max(0, assayPts);

  // ---- Stage 4: Kinetics (Km / Vmax) ----
  const kmStr = state.estimatedKmInput.trim();
  const vmaxStr = state.estimatedVmaxInput.trim();
  const kmVal = Number.parseFloat(kmStr);
  const vmaxVal = Number.parseFloat(vmaxStr);
  const kmRelErr = Number.isFinite(kmVal)
    ? Math.abs(kmVal - kmApp) / Math.max(0.5, kmApp)
    : Number.POSITIVE_INFINITY;
  const vmaxRelErr = Number.isFinite(vmaxVal)
    ? Math.abs(vmaxVal - vmaxApp) / Math.max(1, vmaxApp)
    : Number.POSITIVE_INFINITY;

  const kmPenalized = errByCode.has('km-estimate');
  const vmaxPenalized = errByCode.has('vmax-estimate');
  const kmAccurate10 = Number.isFinite(kmVal) && kmRelErr <= 0.1;
  const vmaxAccurate10 = Number.isFinite(vmaxVal) && vmaxRelErr <= 0.1;

  if (kmPenalized) {
    mistakes.push({
      code: 'km-estimate',
      severity: 'error',
      deduction: 12,
      title: { ar: 'خطأ في تقدير Km الظاهري', en: 'Inaccurate Apparent Km Estimate' },
      detail: {
        ar: `إدخال (${kmStr || '—'}) يبتعد عن Km الظاهري المتوقع (${kmApp.toFixed(1)} mM).`,
        en: `Entered (${kmStr || '—'}) vs. expected apparent Km (${kmApp.toFixed(1)} mM).`,
      },
      fix: {
        ar: 'اقرأ تركيز [S] على المحور الأفقي عندما تصل السرعة إلى نصف Vmax (½ Vmax).',
        en: 'Read [S] on the horizontal axis where initial velocity reaches ½ Vmax.',
      },
    });
  } else if (kmStr !== '' && kmRelErr > 0.1) {
    mistakes.push({
      code: 'km-drift',
      severity: 'warning',
      deduction: 0,
      title: { ar: 'هامش انحراف طفيف في Km (> 10%)', en: 'Minor Km Deviation (> 10%)' },
      detail: {
        ar: `التقدير ${kmVal.toFixed(1)} mM قريب لكنه يبتعد بأكثر من 10% عن ${kmApp.toFixed(1)} mM.`,
        en: `Estimate ${kmVal.toFixed(1)} mM is within passing band but > 10% off ${kmApp.toFixed(1)} mM.`,
      },
      fix: {
        ar: 'استخدم مخطّط Lineweaver–Burk لتقاطع المحور الأفقي (-1/Km) بدقة أعلى.',
        en: 'Toggle Lineweaver–Burk mode to read the -1/Km x-intercept more precisely.',
      },
    });
  } else if (kmAccurate10 || (kmStr !== '' && !kmPenalized)) {
    strengths.push({
      code: 'km-ok',
      title: { ar: 'تقدير دقيق لثابت Km الظاهري', en: 'Accurate Apparent Km Reading' },
      detail: {
        ar: `تقديرك (${kmVal.toFixed(1)} mM) يطابق القيمة المتوقعة (${kmApp.toFixed(1)} mM).`,
        en: `Your estimate (${kmVal.toFixed(1)} mM) matches expected (${kmApp.toFixed(1)} mM).`,
      },
    });
  }

  if (vmaxPenalized) {
    mistakes.push({
      code: 'vmax-estimate',
      severity: 'error',
      deduction: 12,
      title: { ar: 'خطأ في تقدير Vmax الظاهري', en: 'Inaccurate Apparent Vmax Estimate' },
      detail: {
        ar: `إدخال (${vmaxStr || '—'}) يبتعد عن Vmax الظاهري المتوقع (${vmaxApp.toFixed(1)} U/mL).`,
        en: `Entered (${vmaxStr || '—'}) vs. expected apparent Vmax (${vmaxApp.toFixed(1)} U/mL).`,
      },
      fix: {
        ar: 'اقرأ خط التقارب العلوي للمنحنى عند تراكيز ركيزة مشبعة عالية جداً.',
        en: 'Read the upper horizontal plateau at high saturating substrate concentrations.',
      },
    });
  } else if (vmaxStr !== '' && vmaxRelErr > 0.1) {
    mistakes.push({
      code: 'vmax-drift',
      severity: 'warning',
      deduction: 0,
      title: { ar: 'هامش انحراف طفيف في Vmax (> 10%)', en: 'Minor Vmax Deviation (> 10%)' },
      detail: {
        ar: `التقدير ${vmaxVal.toFixed(1)} U/mL قريب لكنه يبتعد بأكثر من 10% عن ${vmaxApp.toFixed(1)} U/mL.`,
        en: `Estimate ${vmaxVal.toFixed(1)} U/mL is within passing band but > 10% off ${vmaxApp.toFixed(1)} U/mL.`,
      },
      fix: {
        ar: 'اقرأ تقاطع المحور العمودي (1/Vmax) في مخطّط Lineweaver–Burk.',
        en: 'Use the 1/Vmax y-intercept on Lineweaver–Burk for tighter accuracy.',
      },
    });
  } else if (vmaxAccurate10 || (vmaxStr !== '' && !vmaxPenalized)) {
    strengths.push({
      code: 'vmax-ok',
      title: { ar: 'تقدير دقيق للسرعة القصوى Vmax', en: 'Accurate Apparent Vmax Reading' },
      detail: {
        ar: `تقديرك (${vmaxVal.toFixed(1)} U/mL) يطابق القيمة المتوقعة (${vmaxApp.toFixed(1)} U/mL).`,
        en: `Your estimate (${vmaxVal.toFixed(1)} U/mL) matches expected (${vmaxApp.toFixed(1)} U/mL).`,
      },
    });
  }

  let kineticsMax = 20;
  let kineticsPts = 20;
  if (state.trainingStyle === 'kinetics') {
    kineticsMax = 60;
    kineticsPts = 60 - (kmPenalized ? 25 : 0) - (vmaxPenalized ? 25 : 0);
  } else {
    kineticsPts = 20 - (kmPenalized ? 10 : 0) - (vmaxPenalized ? 10 : 0);
  }

  // ---- Stage 5: Application / Mystery Verdict ----
  if (state.trainingStyle === 'mystery' && state.mysteryCase) {
    if (errByCode.has('wrong-enzyme-id')) {
      mistakes.push({
        code: 'wrong-enzyme-id',
        severity: 'error',
        deduction: 40,
        title: { ar: 'خطأ في تشخيص هوية الإنزيم المجهول', en: 'Wrong Mystery Enzyme Identification' },
        detail: {
          ar: `الإنزيم الفعلي هو ${preset.shortName.ar} (${preset.ecNumber}) وفق بصمة أنبوب الركيزة الوحيد الإيجابي.`,
          en: `Actual enzyme is ${preset.shortName.en} (${preset.ecNumber}) from the positive substrate tube.`,
        },
        fix: {
          ar: 'طابق الأنبوب الوحيد الذي أعطى إشارة إيجابية مع نوع الركيزة الخاصة بكل إنزيم.',
          en: 'Match the single positive screening tube to its corresponding enzyme substrate.',
        },
      });
    } else {
      strengths.push({
        code: 'mystery-id-ok',
        title: { ar: 'تشخيص صحيح للإنزيم المجهول', en: 'Correct Mystery Enzyme ID' },
        detail: {
          ar: `تم تحديد ${preset.shortName.ar} (${preset.ecNumber}) بدقة من بصمته الكيميائية.`,
          en: `Identified ${preset.shortName.en} (${preset.ecNumber}) accurately from its assay fingerprint.`,
        },
      });
    }

    if (errByCode.has('wrong-fault')) {
      mistakes.push({
        code: 'wrong-fault',
        severity: 'error',
        deduction: 25,
        title: { ar: 'خطأ في تشخيص سبب خلل الفعالية', en: 'Wrong Batch Fault Diagnosis' },
        detail: {
          ar: 'لم يطابق التشخيص سلوك الفحص الحراري والحركي للعيّنة المجهولة.',
          en: 'Fault diagnosis did not match the thermal & kinetic screening behavior.',
        },
        fix: {
          ar: 'راقب هل يستعيد المحلول نشاطه بتعديل pH أم عند زيادة [S] أم ينهار نهائياً بالغليان.',
          en: 'Check whether activity recovers with pH adjustment, high [S], or remains dead after boiling.',
        },
      });
    } else {
      strengths.push({
        code: 'mystery-fault-ok',
        title: { ar: 'تشخيص سليم لحالة الدفعة الحركية', en: 'Correct Batch Fault Diagnosis' },
        detail: {
          ar: 'تطابقت قراءتك مع اختبار الحرارة والمثبّطات.',
          en: 'Matched the thermal and inhibitor diagnostic signature.',
        },
      });
    }
  }

  const appMatched = state.selectedAppId === preset.application.id;
  if (!appMatched) {
    mistakes.push({
      code: 'app-mismatch',
      severity: 'error',
      deduction: 10,
      title: { ar: 'تطبيق حيوي غير مطابق للإنزيم', en: 'Mismatched Biotechnological Application' },
      detail: {
        ar: `الاختيار الصحيح لهذا الإنزيم هو: ${preset.application.title.ar}.`,
        en: `Expected match for this enzyme: ${preset.application.title.en}.`,
      },
      fix: {
        ar: 'اربط بين الركيزة التي يفككها الإنزيم (الموضّحة في المرحلة 3) وبين الاستخدام الصناعي/الحيوي.',
        en: 'Link the enzyme’s specific substrate (Stage 3) directly to its industrial or household use.',
      },
    });
  } else {
    strengths.push({
      code: 'app-ok',
      title: { ar: 'مطابقة صحيحة للتطبيق الحيوي', en: 'Correct Application Match' },
      detail: {
        ar: `${preset.application.title.ar}`,
        en: `${preset.application.title.en}`,
      },
    });
  }

  const reportMax = state.trainingStyle === 'mystery' ? 75 : state.trainingStyle === 'kinetics' ? 30 : 10;
  const reportPts =
    state.trainingStyle === 'mystery'
      ? (errByCode.has('wrong-enzyme-id') ? 0 : 40) +
        (errByCode.has('wrong-fault') ? 0 : 25) +
        (appMatched ? 10 : 0)
      : state.trainingStyle === 'kinetics'
        ? (appMatched ? 30 : 0)
        : appMatched
          ? 10
          : 0;

  const stageScores: EnzymeStageScore[] = [
    {
      id: 'structure',
      title: { ar: '1. البنية والموقع الفعّال', en: '1. Active Site & Structure' },
      detail: {
        ar: state.substrateDocked ? 'تم ربط الركيزة بالموقع الفعّال' : 'استكشاف اختياري غير مكتمل',
        en: state.substrateDocked ? 'Substrate docked cleanly' : 'Optional exploration incomplete',
      },
      earned: structurePts,
      max: 10,
      applicable: state.trainingStyle === 'extraction',
    },
    {
      id: 'extract',
      title: { ar: '2. الوزن والاستخلاص البارد', en: '2. Weighing & Cold Extract' },
      detail: {
        ar: isExtraction
          ? `سلامة المستخلص ${evaluation.extractionIntegrityPct}%`
          : 'إنزيم قياسي جاهز لهذا المسار',
        en: isExtraction
          ? `Extract integrity ${evaluation.extractionIntegrityPct}%`
          : 'Standardized enzyme for this track',
      },
      earned: isExtraction ? extractPts : 35,
      max: 35,
      applicable: isExtraction,
    },
    {
      id: 'assay',
      title: { ar: '3. المقايسة والشواهد', en: '3. Assay & Controls' },
      detail: {
        ar: isExtraction
          ? state.crossContaminated
            ? 'تلوّث متبادل مرصود'
            : `الفعالية المتبقية ${evaluation.remainingPct}%`
          : 'فحص ركائز تشخيصي',
        en: isExtraction
          ? state.crossContaminated
            ? 'Cross-contamination detected'
            : `Remaining activity ${evaluation.remainingPct}%`
          : 'Diagnostic substrate screen',
      },
      earned: assayPts,
      max: 25,
      applicable: state.trainingStyle !== 'kinetics',
    },
    {
      id: 'kinetics',
      title: { ar: '4. الحركية (Km / Vmax)', en: '4. Kinetics (Km / Vmax)' },
      detail: {
        ar:
          kmStr || vmaxStr
            ? `Km ${kmApp.toFixed(1)} mM · Vmax ${vmaxApp.toFixed(1)} U/mL`
            : 'تقدير اختياري للمقارنة',
        en:
          kmStr || vmaxStr
            ? `Km ${kmApp.toFixed(1)} mM · Vmax ${vmaxApp.toFixed(1)} U/mL`
            : 'Optional comparison estimate',
      },
      earned: Math.max(0, kineticsPts),
      max: kineticsMax,
      applicable: true,
    },
    {
      id: 'report',
      title: {
        ar:
          state.trainingStyle === 'mystery'
            ? '5. تشخيص العيّنة والتطبيق'
            : '5. التطبيق الحيوي / التقرير',
        en:
          state.trainingStyle === 'mystery'
            ? '5. Mystery Verdict & App'
            : '5. Application Match & Report',
      },
      detail: {
        ar: appMatched ? 'مطابقة تطبيق حيوي صحيحة ✓' : 'المطابقة غير صحيحة',
        en: appMatched ? 'Application matched ✓' : 'Application mismatched',
      },
      earned: reportPts,
      max: reportMax,
      applicable: true,
    },
  ];

  const xpEarned = evaluation.passed ? Math.round(60 + evaluation.score * 0.9) : Math.round(evaluation.score * 0.4);

  return {
    evaluation,
    preset,
    xpEarned,
    stageScores,
    strengths,
    mistakes,
    calculations: {
      freshSignal,
      boiledSignal,
      blankSignal,
      freshReadout: formatAssaySignalLabel(
        preset,
        freshSignal,
        state.tubes.fresh.reacted || !isExtraction,
        Boolean(state.tubes.fresh.contaminated),
        'fresh'
      ),
      boiledReadout: formatAssaySignalLabel(
        preset,
        boiledSignal,
        state.tubes.boiled.reacted || !isExtraction,
        Boolean(state.tubes.boiled.contaminated),
        'boiled'
      ),
      blankReadout: formatAssaySignalLabel(
        preset,
        blankSignal,
        state.tubes.blank.reacted || !isExtraction,
        Boolean(state.tubes.blank.contaminated),
        'blank'
      ),
      dilutionFactor: preset.dilutionFactor,
      enzymeVolMl,
      umolPerMinRaw,
      substrateConcMm: state.substrateConcMm,
      kmMm: preset.kmMm,
      vmaxUml: preset.vmaxUml,
      kmAppMm: kmApp,
      vmaxAppUml: vmaxApp,
      inhibitor: inh,
      thermalFactor: tFactor,
      phFactor: pFactor,
      extractionIntegrityPct: evaluation.extractionIntegrityPct,
      remainingActivityPct: evaluation.remainingPct,
      activityUml: evaluation.activityUml,
      proteinConcMgMl: preset.proteinConcMgMl,
      specificActivityUmg,
    },
  };
}


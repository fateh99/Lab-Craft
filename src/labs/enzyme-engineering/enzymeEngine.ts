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

export interface AssayTubeState {
  substrateAdded: boolean;
  enzymeAdded: boolean;
  reacted: boolean;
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

/**
 * Relative tube readout (0..1) for Stage 3 Fresh vs. Boiled vs. Blank tubes.
 * Respects Phase 2 scientific rules: PPO inhibitor stops browning, Alliinase requires crushing,
 * and citrus_cleaner retains partial non-enzymatic clearing when boiled!
 */
export function computeAssayTubeSignal(
  preset: EnzymePreset,
  tube: 'fresh' | 'boiled' | 'blank',
  extractionIntegrity: number,
  faultOverride: MysteryFault = 'none',
  opts?: { ppoInhibitor?: PpoInhibitorChoice; garlicCrushed?: boolean }
): number {
  if (tube === 'blank') return 0;
  if (tube === 'boiled') {
    if (preset.id === 'citrus_cleaner') return 0.48; // partial acid + D-limonene persistence!
    return 0.01;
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
      fresh: { substrateAdded: false, enzymeAdded: false, reacted: false },
      boiled: { substrateAdded: false, enzymeAdded: false, reacted: false },
      blank: { substrateAdded: false, enzymeAdded: false, reacted: false },
    },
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
  const remainingPct = Math.round(computeRemainingActivityPct(state));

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

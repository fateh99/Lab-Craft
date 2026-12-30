/**
 * Pure Chemistry, Physics, Scoring & Error Autopsy Engine
 * Thin-Layer Chromatography (TLC) & Rf Lab — Roadmap #10
 * Pharmacopeial References: USP <621> / Ph. Eur. 2.2.27
 * Stationary Phase: Normal-Phase Silica Gel 60 F₂₅₄
 * Mobile Phase: Ethyl acetate : n-Hexane : Glacial acetic acid (70:28:2 v/v/v)
 */

export type TlcStage = 'chamber' | 'spot' | 'develop' | 'detect' | 'rf';
export type TlcMode = 'training' | 'exam';
export type TlcSolventId = 'ethyl_acetate' | 'n_hexane' | 'acetic_acid';
export type TlcVialId = 'S1' | 'S2' | 'S3' | 'S4' | 'U' | 'Lim';
export type TlcHandlingTool = 'tweezers' | 'bare_hand';
export type TlcWritingTool = 'pencil' | 'ink_pen';
export type TlcDetectMode = 'visible' | 'uv254' | 'uv365' | 'iodine';
export type TlcRulerAnchor = 'origin' | 'plate_bottom' | 'free';
export type TlcPurityDecision = 'pass' | 'fail' | 'not_detected';

export type TlcAnalyteId =
  | 'aspirin'
  | 'paracetamol'
  | 'caffeine'
  | 'salicylic_acid';

export type TlcUnknownCaseId =
  | 'pure-aspirin'
  | 'aspirin-salicylic-high'
  | 'aspirin-salicylic-pass'
  | 'apc-combo';

export interface TlcCompoundSpec {
  id: TlcAnalyteId;
  code: TlcVialId;
  name: { ar: string; en: string };
  shortLabel: string;
  formula: string;
  /** Concentration of pre-prepared certified reference vial (mg/mL) */
  concMgPerMl: number;
  /** Textbook-representative normal-phase Rf on Silica Gel 60 F₂₅₄ with 70:28:2 eluent */
  baseRf: number;
  /** Carboxylic acid (-COOH) compound sensitive to acetic acid tailing suppression */
  isCarboxylicAcid: boolean;
  /** Unique long-wave UV 365 nm sky-blue fluorescence (Salicylic acid!) */
  uv365BlueFluorescence: boolean;
}

export const TLC_COMPOUNDS: Readonly<Record<TlcAnalyteId, TlcCompoundSpec>> = {
  aspirin: {
    id: 'aspirin',
    code: 'S1',
    name: {
      ar: 'حمض الأسيتيل ساليسيليك (الأسبرين)',
      en: 'Acetylsalicylic acid (Aspirin)',
    },
    shortLabel: 'ASA',
    formula: 'C₉H₈O₄',
    concMgPerMl: 1.0,
    baseRf: 0.56,
    isCarboxylicAcid: true,
    uv365BlueFluorescence: false,
  },
  paracetamol: {
    id: 'paracetamol',
    code: 'S2',
    name: {
      ar: 'الباراسيتامول (أسيتامينوفين)',
      en: 'Paracetamol (Acetaminophen)',
    },
    shortLabel: 'PCM',
    formula: 'C₈H₉NO₂',
    concMgPerMl: 1.0,
    baseRf: 0.34,
    isCarboxylicAcid: false,
    uv365BlueFluorescence: false,
  },
  caffeine: {
    id: 'caffeine',
    code: 'S3',
    name: {
      ar: 'الكافيين',
      en: 'Caffeine',
    },
    shortLabel: 'CAF',
    formula: 'C₈H₁₀N₄O₂',
    concMgPerMl: 1.0,
    baseRf: 0.16,
    isCarboxylicAcid: false,
    uv365BlueFluorescence: false,
  },
  salicylic_acid: {
    id: 'salicylic_acid',
    code: 'S4',
    name: {
      ar: 'حمض الساليسيليك (شائبة تحلل)',
      en: 'Salicylic acid (impurity marker)',
    },
    shortLabel: 'SA',
    formula: 'C₇H₆O₃',
    concMgPerMl: 1.0,
    baseRf: 0.68,
    isCarboxylicAcid: true,
    uv365BlueFluorescence: true,
  },
};

export interface TlcSolventSpec {
  id: TlcSolventId;
  label: { ar: string; en: string };
  shortLabel: string;
  targetMl: number;
  maxBottleMl: number;
  flowRateMlPerSec: number;
  color: string;
  accent: string;
}

/** 70:28:2 v/v/v mobile phase scaled to 10.0 mL total */
export const TLC_SOLVENTS: Readonly<Record<TlcSolventId, TlcSolventSpec>> = {
  ethyl_acetate: {
    id: 'ethyl_acetate',
    label: { ar: 'إيثيل أسيتات', en: 'Ethyl acetate' },
    shortLabel: 'EtOAc',
    targetMl: 7.0,
    maxBottleMl: 12.0,
    flowRateMlPerSec: 2.3,
    color: '#BAE6FD',
    accent: '#0284C7',
  },
  n_hexane: {
    id: 'n_hexane',
    label: { ar: 'هكسان نظامي', en: 'n-Hexane' },
    shortLabel: 'n-Hex',
    targetMl: 2.8,
    maxBottleMl: 8.0,
    flowRateMlPerSec: 1.5,
    color: '#FEF3C7',
    accent: '#D97706',
  },
  acetic_acid: {
    id: 'acetic_acid',
    label: { ar: 'حمض الخليك الجليدي', en: 'Glacial acetic acid' },
    shortLabel: 'AcOH',
    targetMl: 0.2,
    maxBottleMl: 2.0,
    flowRateMlPerSec: 0.34,
    color: '#E0E7FF',
    accent: '#4F46E5',
  },
};

export const TLC_MOBILE_PHASE_TARGET_ML = 10.0;
export const TLC_CYLINDER_MAX_ML = 20.0;
export const TLC_CHAMBER_MAX_ML = 20.0;

/** Plate physical dimensions in millimeters (standard 10 cm tall analytical TLC plate) */
export const TLC_PLATE_HEIGHT_MM = 100.0;
export const TLC_PLATE_WIDTH_MM = 84.0;
export const TLC_ORIGIN_MIN_CM = 1.0;
export const TLC_ORIGIN_MAX_CM = 1.5;
export const TLC_DEFAULT_TARGET_ORIGIN_CM = 1.2;
export const TLC_MIN_EDGE_MARGIN_CM = 1.0;
export const TLC_MIN_LANE_SPACING_CM = 1.0;
export const TLC_OPTIMAL_FRONT_MIN_PCT = 80;
export const TLC_OPTIMAL_FRONT_MAX_PCT = 85;
export const TLC_WET_FRONT_FADE_SEC = 22;

export interface TlcLaneSpec {
  id: TlcVialId;
  label: string;
  /** X position on plate measured in cm from left edge (0..8.4 cm) */
  xCm: number;
  concLabel: string;
  isUnknown?: boolean;
  isLimitStd?: boolean;
}

export const TLC_LANES: readonly TlcLaneSpec[] = [
  { id: 'S1', label: 'S1', xCm: 1.2, concLabel: '1.0 mg/mL' },
  { id: 'S2', label: 'S2', xCm: 2.4, concLabel: '1.0 mg/mL' },
  { id: 'S3', label: 'S3', xCm: 3.6, concLabel: '1.0 mg/mL' },
  { id: 'S4', label: 'S4', xCm: 4.8, concLabel: '1.0 mg/mL' },
  { id: 'U', label: 'U', xCm: 6.0, concLabel: '10.0 mg/mL', isUnknown: true },
  { id: 'Lim', label: 'Lim', xCm: 7.2, concLabel: '0.10 mg/mL', isLimitStd: true },
];

export interface TlcUnknownCase {
  id: TlcUnknownCaseId;
  label: { ar: string; en: string };
  analytes: TlcAnalyteId[];
  /** Relative spot intensity of Salicylic acid compared to the 1% Limit standard (`0.10 mg/mL` = 1.0) */
  salicylicRatioToLimit: number;
  expectedPurity: TlcPurityDecision;
}

export const TLC_UNKNOWN_CASES: Readonly<Record<TlcUnknownCaseId, TlcUnknownCase>> = {
  'pure-aspirin': {
    id: 'pure-aspirin',
    label: {
      ar: 'أسبرين نقي (مطابق — شوائب غير مكتشفة)',
      en: 'Pure Aspirin (pass — no impurity detected)',
    },
    analytes: ['aspirin'],
    salicylicRatioToLimit: 0,
    expectedPurity: 'not_detected',
  },
  'aspirin-salicylic-high': {
    id: 'aspirin-salicylic-high',
    label: {
      ar: 'أسبرين + حمض ساليسيليك أعلى من حد 1%',
      en: 'Aspirin + Salicylic acid (> 1% limit — fail)',
    },
    analytes: ['aspirin', 'salicylic_acid'],
    salicylicRatioToLimit: 1.85,
    expectedPurity: 'fail',
  },
  'aspirin-salicylic-pass': {
    id: 'aspirin-salicylic-pass',
    label: {
      ar: 'أسبرين + أثر طفيف ساليسيليك (≤ 1% مطابق)',
      en: 'Aspirin + trace Salicylic acid (≤ 1% — pass)',
    },
    analytes: ['aspirin', 'salicylic_acid'],
    salicylicRatioToLimit: 0.45,
    expectedPurity: 'pass',
  },
  'apc-combo': {
    id: 'apc-combo',
    label: {
      ar: 'قرص مركب: أسبرين + باراسيتامول + كافيين',
      en: 'Multi-component tablet: Aspirin + Paracetamol + Caffeine',
    },
    analytes: ['aspirin', 'paracetamol', 'caffeine'],
    salicylicRatioToLimit: 0,
    expectedPurity: 'not_detected',
  },
};

export const EXAM_CASE_ORDER: readonly TlcUnknownCaseId[] = [
  'pure-aspirin',
  'aspirin-salicylic-high',
  'aspirin-salicylic-pass',
  'apc-combo',
];

export interface TlcSpotRecord {
  id: string;
  laneId: TlcVialId;
  /** Actual X position on plate (cm from left edge) */
  xCm: number;
  /** Analytes physically deposited (may include ghost contaminant if dirty capillary reused) */
  depositedFromVial: TlcVialId;
  /** Ghost contaminant analyte if a dirty capillary was reused */
  ghostVial: TlcVialId | null;
  /** Hold duration during spotting (ms): 150..500 crisp; > 720 overloaded */
  holdMs: number;
  /** True if spotted too long (> 720 ms) creating an overloaded fat blob */
  overloaded: boolean;
  /** Spot visual radius in mm on dry plate */
  diameterMm: number;
  /** True if user spotted < 1.0 cm from left/right plate edge */
  nearEdge: boolean;
  /** True if pencil-traced under UV 254 nm */
  traced: boolean;
}

export interface TlcSmudgeRecord {
  id: string;
  xCm: number;
  yCm: number;
}

export interface TlcState {
  mode: TlcMode;
  stage: TlcStage;
  unknownCaseId: TlcUnknownCaseId;
  /** Seeded deterministic micro-drift (-1..+1) so each run feels real yet reproducible */
  noiseSeed: number;

  // Stage 1 — Chamber & Mobile Phase (Standard B)
  cylinderVolumesMl: Record<TlcSolventId, number>;
  bottleCapped: Record<TlcSolventId, boolean>;
  chamberVolumeMl: number;
  wickInstalled: boolean;
  lidOnChamber: boolean;
  saturationPct: number; // 0..100
  swirlCount: number;

  // Stage 2 — Plate Handling, Origin Line & Spotting
  plateOnMat: boolean;
  handlingTool: TlcHandlingTool;
  bareHandSmudge: boolean;
  smudges: TlcSmudgeRecord[];
  writingTool: TlcWritingTool;
  originLineDrawn: boolean;
  originLineCm: number; // distance from bottom edge (target 1.0..1.5 cm)
  originLineGouged: boolean;
  usedInkPen: boolean;
  capillaryFresh: boolean;
  capillaryLoadedVial: TlcVialId | null;
  capillaryDirtyFromVial: TlcVialId | null;
  capillaryUsedCount: number;
  capillariesDiscarded: number;
  reusedDirtyCapillary: boolean;
  spots: TlcSpotRecord[];

  // Stage 3 — Development
  plateInChamber: boolean;
  lidOpenedMidRun: boolean;
  frontPct: number; // 0..100 of plate height above bottom edge
  developmentStarted: boolean;
  developmentStopped: boolean;
  developmentSpeed: 1 | 5;
  submergedOriginFailure: boolean;
  frontHitTopFailure: boolean;
  wetFrontMarked: boolean;
  wetFrontMarkedAtPct: number | null;
  wetFrontFadeSecRemaining: number;
  frontFadedFailure: boolean;

  // Stage 4 — Detection
  uvShieldOn: boolean;
  uvUnshieldedError: boolean;
  detectMode: TlcDetectMode;
  plateInIodineJar: boolean;
  iodineStainIntensity: number; // 0..1 (reversible fade outside jar)
  visitedUv254: boolean;
  visitedUv365: boolean;
  visitedIodine: boolean;

  // Stage 5 — Ruler, Rf Calculations & Diagnosis
  rulerVisible: boolean;
  rulerZeroMmFromBottom: number; // 12.0 when aligned to origin line; 0.0 if erroneously at plate bottom
  rulerAnchor: TlcRulerAnchor;
  rulerOffsetErrorLogged: boolean;
  userFrontMmInput: string;
  userRfInputs: Partial<Record<TlcAnalyteId, string>>;
  userIdentifiedAnalytes: TlcAnalyteId[];
  userPurityDecision: TlcPurityDecision | null;
  submitted: boolean;
}

export type TlcTrapCode =
  | 'UNBALANCED_ELUENT'
  | 'NO_WICK_OR_LID'
  | 'OVERPOUR_SUBMERGED'
  | 'BARE_HAND_SMUDGE'
  | 'INK_PEN_BASELINE'
  | 'OVERLOADED_SPOT'
  | 'DIRTY_CAPILLARY_REUSE'
  | 'EDGE_EFFECT_SPOT'
  | 'LID_OPENED_MID_RUN'
  | 'FRONT_HIT_TOP'
  | 'FRONT_FADED'
  | 'UV_UNSHIELDED'
  | 'RULER_AT_PLATE_EDGE';

export interface TlcAutopsyIssue {
  code: TlcTrapCode;
  severity: 'critical' | 'major' | 'minor';
  penalty: number;
  title: { ar: string; en: string };
  consequence: { ar: string; en: string };
  fix: { ar: string; en: string };
}

export interface TlcRenderedBand {
  key: string;
  laneId: TlcVialId;
  analyteId: TlcAnalyteId;
  isGhost: boolean;
  /** Center X position (cm from plate left edge) */
  xCm: number;
  /** True physical Rf under current conditions (including drift/smiling) */
  effectiveRf: number;
  /** Distance from origin line in mm */
  dSpotMm: number;
  /** Relative visual intensity (0.2..1.0) */
  intensity: number;
  /** Spot vertical stretch factor (tailing from missing AcOH or overload) */
  tailStretch: number;
  /** Spot horizontal width mm */
  widthMm: number;
  /** True if compound fluoresces bright blue at UV 365 nm */
  blueFluorescence: boolean;
  /** True if user traced the spot ring under UV 254 nm */
  traced: boolean;
}

export interface TlcEvaluationResult {
  score: number;
  maxScore: 100;
  passed: boolean;
  trueFrontMm: number;
  userFrontMm: number | null;
  frontMeasurementOk: boolean;
  rfAccuracyByAnalyte: Partial<
    Record<TlcAnalyteId, { trueRf: number; userRf: number | null; ok: boolean; delta: number | null }>
  >;
  identificationOk: boolean;
  purityDecisionOk: boolean;
  issues: TlcAutopsyIssue[];
  stageBreakdown: {
    chamber: number;
    spotting: number;
    development: number;
    detection: number;
    analysis: number;
  };
}

/** Deterministic PRNG helper for repeatable Exam Mode noise & randomization */
export function pickRandomExamCase(seedValue?: number): TlcUnknownCaseId {
  const n =
    seedValue !== undefined
      ? Math.abs(Math.floor(seedValue))
      : Math.floor(Math.random() * 10000);
  return EXAM_CASE_ORDER[n % EXAM_CASE_ORDER.length];
}

export function createInitialTlcState(
  mode: TlcMode,
  unknownCaseId?: TlcUnknownCaseId,
  noiseSeed = 0.37
): TlcState {
  const resolvedCase: TlcUnknownCaseId =
    unknownCaseId ?? (mode === 'exam' ? pickRandomExamCase() : 'aspirin-salicylic-high');

  return {
    mode,
    stage: 'chamber',
    unknownCaseId: resolvedCase,
    noiseSeed: Math.max(-1, Math.min(1, noiseSeed)),

    cylinderVolumesMl: {
      ethyl_acetate: 0,
      n_hexane: 0,
      acetic_acid: 0,
    },
    bottleCapped: {
      ethyl_acetate: true,
      n_hexane: true,
      acetic_acid: true,
    },
    chamberVolumeMl: 0,
    wickInstalled: false,
    lidOnChamber: false,
    saturationPct: 0,
    swirlCount: 0,

    plateOnMat: false,
    handlingTool: 'tweezers',
    bareHandSmudge: false,
    smudges: [],
    writingTool: 'pencil',
    originLineDrawn: false,
    originLineCm: TLC_DEFAULT_TARGET_ORIGIN_CM,
    originLineGouged: false,
    usedInkPen: false,
    capillaryFresh: false,
    capillaryLoadedVial: null,
    capillaryDirtyFromVial: null,
    capillaryUsedCount: 0,
    capillariesDiscarded: 0,
    reusedDirtyCapillary: false,
    spots: [],

    plateInChamber: false,
    lidOpenedMidRun: false,
    frontPct: 0,
    developmentStarted: false,
    developmentStopped: false,
    developmentSpeed: 1,
    submergedOriginFailure: false,
    frontHitTopFailure: false,
    wetFrontMarked: false,
    wetFrontMarkedAtPct: null,
    wetFrontFadeSecRemaining: TLC_WET_FRONT_FADE_SEC,
    frontFadedFailure: false,

    uvShieldOn: false,
    uvUnshieldedError: false,
    detectMode: 'visible',
    plateInIodineJar: false,
    iodineStainIntensity: 0,
    visitedUv254: false,
    visitedUv365: false,
    visitedIodine: false,

    rulerVisible: true,
    rulerZeroMmFromBottom: TLC_DEFAULT_TARGET_ORIGIN_CM * 10,
    rulerAnchor: 'origin',
    rulerOffsetErrorLogged: false,
    userFrontMmInput: '',
    userRfInputs: {},
    userIdentifiedAnalytes: [],
    userPurityDecision: null,
    submitted: false,
  };
}

/** Total volume inside the graduated cylinder (mL) using integer-hundredths rounding */
export function getCylinderTotalMl(vols: Record<TlcSolventId, number>): number {
  const totalHundredths =
    Math.round(vols.ethyl_acetate * 100) +
    Math.round(vols.n_hexane * 100) +
    Math.round(vols.acetic_acid * 100);
  return totalHundredths / 100;
}

/**
 * Pure solvent pour stepper using integer hundredths to prevent floating-point
 * stalls/rejections (e.g., 9.8 + 0.2000000000000001 > 10.0) and sub-0.01 rounding deadlocks.
 */
export function computeNextSolventPourMl(
  vols: Record<TlcSolventId, number>,
  solventId: TlcSolventId,
  deltaMl: number,
  mode: TlcMode
): number {
  const spec = TLC_SOLVENTS[solventId];
  const currentH = Math.round(vols[solventId] * 100);
  const totalH =
    Math.round(vols.ethyl_acetate * 100) +
    Math.round(vols.n_hexane * 100) +
    Math.round(vols.acetic_acid * 100);
  const maxCylH = Math.round(TLC_CYLINDER_MAX_ML * 100);
  const roomH = Math.max(0, maxCylH - totalH);
  const ceilingH = Math.round((mode === 'training' ? spec.targetMl : spec.maxBottleMl) * 100);
  const rawStepH = Math.round(deltaMl * 100);
  const stepH = Math.min(roomH, Math.max(0, rawStepH));
  const nextH = Math.min(ceilingH, currentH + stepH);
  return nextH / 100;
}

/** Approximate liquid pool depth in developing chamber (cm) */
export function getChamberDepthCm(chamberVolumeMl: number): number {
  if (chamberVolumeMl <= 0) return 0;
  // 10.0 mL yields ~0.65 cm depth (optimal 0.5–0.7 cm); >= 15.4 mL crosses 1.00 cm origin line!
  return Number((chamberVolumeMl * 0.065).toFixed(2));
}

/** Check if prepared mobile phase matches 70:28:2 v/v/v within practical lab tolerance */
export function evaluateEluentRatio(vols: Record<TlcSolventId, number>): {
  ok: boolean;
  totalMl: number;
  eaPct: number;
  hexPct: number;
  acohPct: number;
  missingAceticAcid: boolean;
} {
  const totalMl = getCylinderTotalMl(vols);
  if (totalMl < 1.0) {
    return {
      ok: false,
      totalMl,
      eaPct: 0,
      hexPct: 0,
      acohPct: 0,
      missingAceticAcid: true,
    };
  }
  const eaPct = (vols.ethyl_acetate / totalMl) * 100;
  const hexPct = (vols.n_hexane / totalMl) * 100;
  const acohPct = (vols.acetic_acid / totalMl) * 100;
  const missingAceticAcid = vols.acetic_acid < 0.1 || acohPct < 0.9;
  const ok =
    totalMl >= 8.5 &&
    totalMl <= 11.8 &&
    Math.abs(eaPct - 70) <= 8 &&
    Math.abs(hexPct - 28) <= 8 &&
    !missingAceticAcid &&
    acohPct <= 5.0;
  return {
    ok,
    totalMl,
    eaPct: Number(eaPct.toFixed(1)),
    hexPct: Number(hexPct.toFixed(1)),
    acohPct: Number(acohPct.toFixed(1)),
    missingAceticAcid,
  };
}

/** Compute effective compound Rf including realistic saturation drift, edge smiling & ratio shift */
export function computeEffectiveRf(
  baseRf: number,
  params: {
    xCm: number;
    saturated: boolean;
    noiseSeed: number;
    eaPct: number;
  }
): number {
  const { xCm, saturated, noiseSeed, eaPct } = params;
  // Slightly higher ethyl acetate increases polarity -> raises Rf gently
  const polarityShift = eaPct > 0 ? Math.max(-0.12, Math.min(0.12, (eaPct - 70) * 0.004)) : 0;
  // Subtle micro-drift when unsaturated (±0.015 to ±0.025)
  const satDrift = saturated ? noiseSeed * 0.006 : 0.02 + noiseSeed * 0.008;
  // Edge smiling distortion if spotted close to left/right edges or unsaturated chamber
  const distFromCenter = Math.abs(xCm - TLC_PLATE_WIDTH_MM / 20);
  const edgeSmile =
    xCm < TLC_MIN_EDGE_MARGIN_CM || xCm > TLC_PLATE_WIDTH_MM / 10 - TLC_MIN_EDGE_MARGIN_CM
      ? 0.045
      : !saturated
      ? (distFromCenter / 4.2) * 0.032
      : 0;

  return Number(Math.max(0.05, Math.min(0.95, baseRf + polarityShift + satDrift + edgeSmile)).toFixed(3));
}

/** Pure Rf calculation helper (dimensionless, rounded to 2–3 decimals) */
export function calculateRf(dSpot: number, dFront: number): number | null {
  if (!Number.isFinite(dSpot) || !Number.isFinite(dFront) || dFront <= 0 || dSpot < 0) {
    return null;
  }
  const raw = dSpot / dFront;
  if (!Number.isFinite(raw)) return null;
  return Number(raw.toFixed(3));
}

/** Dilution calculator helper (`C₁ × V₁ = C₂ × V₂`) for Standard C & unit tests */
export function calculateDilutionV1Ml(
  c1MgPerMl: number,
  c2MgPerMl: number,
  v2Ml: number
): { v1Ml: number; v1Ul: number; df: number } | null {
  if (c1MgPerMl <= 0 || c2MgPerMl <= 0 || v2Ml <= 0 || c2MgPerMl > c1MgPerMl) {
    return null;
  }
  const v1Ml = (c2MgPerMl * v2Ml) / c1MgPerMl;
  return {
    v1Ml: Number(v1Ml.toFixed(4)),
    v1Ul: Number((v1Ml * 1000).toFixed(1)),
    df: Number((c1MgPerMl / c2MgPerMl).toFixed(2)),
  };
}

/** Map a vial ID to the analytes contained in that vial */
export function getAnalytesForVial(
  vialId: TlcVialId,
  unknownCaseId: TlcUnknownCaseId
): TlcAnalyteId[] {
  switch (vialId) {
    case 'S1':
      return ['aspirin'];
    case 'S2':
      return ['paracetamol'];
    case 'S3':
      return ['caffeine'];
    case 'S4':
      return ['salicylic_acid'];
    case 'Lim':
      return ['salicylic_acid'];
    case 'U':
      return [...TLC_UNKNOWN_CASES[unknownCaseId].analytes];
  }
}

/** Compute true solvent front distance (mm) above the pencil origin line */
export function getTrueFrontMm(state: TlcState): number {
  const originMm = state.originLineCm * 10;
  const frontMmFromBottom = (state.frontPct / 100) * TLC_PLATE_HEIGHT_MM;
  return Number(Math.max(0, frontMmFromBottom - originMm).toFixed(1));
}

/** Build all physically separated bands currently visible on the TLC plate */
export function computePlateBands(state: TlcState): TlcRenderedBand[] {
  const ratio = evaluateEluentRatio(state.cylinderVolumesMl);
  const saturated = state.wickInstalled && state.saturationPct >= 85 && !state.lidOpenedMidRun;
  const unknownCase = TLC_UNKNOWN_CASES[state.unknownCaseId];
  const frontMm = getTrueFrontMm(state);
  const bands: TlcRenderedBand[] = [];

  for (const spot of state.spots) {
    const primaryAnalytes = getAnalytesForVial(spot.laneId, state.unknownCaseId);
    for (const analyteId of primaryAnalytes) {
      const spec = TLC_COMPOUNDS[analyteId];
      const effectiveRf = computeEffectiveRf(spec.baseRf, {
        xCm: spot.xCm,
        saturated,
        noiseSeed: state.noiseSeed,
        eaPct: ratio.eaPct,
      });

      let intensity = 0.88;
      if (spot.laneId === 'Lim') {
        intensity = 0.56; // 1% Salicylic acid reference intensity
      } else if (spot.laneId === 'U' && analyteId === 'salicylic_acid') {
        intensity = Math.min(1.0, 0.56 * unknownCase.salicylicRatioToLimit);
      }

      const tailStretch =
        1 +
        (spot.overloaded ? 1.45 : 0) +
        (ratio.missingAceticAcid && spec.isCarboxylicAcid ? 1.35 : 0);

      bands.push({
        key: `${spot.id}-${analyteId}`,
        laneId: spot.laneId,
        analyteId,
        isGhost: false,
        xCm: spot.xCm,
        effectiveRf,
        dSpotMm: Number((effectiveRf * frontMm).toFixed(1)),
        intensity,
        tailStretch,
        widthMm: spot.overloaded ? 4.4 : 2.5,
        blueFluorescence: spec.uv365BlueFluorescence,
        traced: spot.traced,
      });
    }

    // Ghost contaminant band from reusing a dirty capillary!
    if (spot.ghostVial && spot.ghostVial !== spot.laneId) {
      const ghostAnalytes = getAnalytesForVial(spot.ghostVial, state.unknownCaseId);
      for (const ghostId of ghostAnalytes) {
        const spec = TLC_COMPOUNDS[ghostId];
        const effectiveRf = computeEffectiveRf(spec.baseRf, {
          xCm: spot.xCm,
          saturated,
          noiseSeed: state.noiseSeed,
          eaPct: ratio.eaPct,
        });
        bands.push({
          key: `${spot.id}-ghost-${ghostId}`,
          laneId: spot.laneId,
          analyteId: ghostId,
          isGhost: true,
          xCm: spot.xCm,
          effectiveRf,
          dSpotMm: Number((effectiveRf * frontMm).toFixed(1)),
          intensity: 0.34,
          tailStretch: 1.0,
          widthMm: 2.0,
          blueFluorescence: spec.uv365BlueFluorescence,
          traced: false,
        });
      }
    }
  }

  return bands;
}

/** Check if spotting distance violates edge or spacing rule */
export function checkSpotGeometry(xCm: number, existingSpots: TlcSpotRecord[], laneId: TlcVialId): {
  nearEdge: boolean;
  tooClose: boolean;
} {
  const plateWidthCm = TLC_PLATE_WIDTH_MM / 10;
  const nearEdge = xCm < TLC_MIN_EDGE_MARGIN_CM || xCm > plateWidthCm - TLC_MIN_EDGE_MARGIN_CM;
  const tooClose = existingSpots.some(
    (s) => s.laneId !== laneId && Math.abs(s.xCm - xCm) < TLC_MIN_LANE_SPACING_CM
  );
  return { nearEdge, tooClose };
}

/** Pure helper: record a hand-drawn TLC baseline height (cm from bottom edge) */
export function drawOriginLineState(
  prev: TlcState,
  originCm: number,
  usedInkPen: boolean,
  gouged = false
): TlcState {
  const clamped = Number(Math.max(0.4, Math.min(2.6, originCm)).toFixed(2));
  return {
    ...prev,
    originLineDrawn: true,
    originLineCm: clamped,
    usedInkPen: prev.usedInkPen || usedInkPen,
    originLineGouged: prev.originLineGouged || gouged,
    rulerZeroMmFromBottom: clamped * 10,
  };
}

/** Pure helper: clear/undo baseline before any spots are deposited */
export function undoOriginLineState(prev: TlcState): TlcState {
  if (prev.spots.length > 0) return prev;
  return {
    ...prev,
    originLineDrawn: false,
    originLineCm: TLC_DEFAULT_TARGET_ORIGIN_CM,
    originLineGouged: false,
    usedInkPen: false,
    rulerZeroMmFromBottom: TLC_DEFAULT_TARGET_ORIGIN_CM * 10,
  };
}

/** Pure helper: pick a fresh clean glass capillary from the rack */
export function pickFreshCapillaryState(prev: TlcState): TlcState {
  return {
    ...prev,
    capillaryFresh: true,
    capillaryDirtyFromVial: null,
    capillaryLoadedVial: null,
  };
}

/**
 * Pure helper: dip the active capillary into a sample vial.
 * Reusing a dirty capillary from another vial flags cross-contamination (`reusedDirtyCapillary`).
 */
export function dipCapillaryState(
  prev: TlcState,
  vialId: TlcVialId
): { next: TlcState; reusedDirty: boolean } {
  const reusedDirty =
    !prev.capillaryFresh &&
    prev.capillaryDirtyFromVial !== null &&
    prev.capillaryDirtyFromVial !== vialId;
  return {
    reusedDirty,
    next: {
      ...prev,
      capillaryLoadedVial: vialId,
      capillaryFresh: false,
      reusedDirtyCapillary: prev.reusedDirtyCapillary || reusedDirty,
      capillaryDirtyFromVial: prev.capillaryDirtyFromVial ?? vialId,
    },
  };
}

/**
 * Pure helper: deposit the loaded capillary sample onto the plate baseline.
 * Tracks hold duration (> 720 ms => overloaded), edge distance, and ghost carryover.
 */
export function depositSpotState(
  prev: TlcState,
  xCm: number,
  holdMs: number
): {
  next: TlcState;
  deposited: boolean;
  snappedX: number;
  overloaded: boolean;
  nearEdge: boolean;
  ghostVial: TlcVialId | null;
} {
  if (!prev.capillaryLoadedVial || !prev.plateOnMat || !prev.originLineDrawn) {
    return {
      next: prev,
      deposited: false,
      snappedX: xCm,
      overloaded: false,
      nearEdge: false,
      ghostVial: null,
    };
  }
  const vialId = prev.capillaryLoadedVial;
  const nearest = TLC_LANES.reduce((best, lane) =>
    Math.abs(lane.xCm - xCm) < Math.abs(best.xCm - xCm) ? lane : best
  );
  const snappedX = Math.abs(nearest.xCm - xCm) < 0.52 ? nearest.xCm : Number(Math.max(0.25, Math.min(8.15, xCm)).toFixed(2));
  const geom = checkSpotGeometry(snappedX, prev.spots, vialId);
  const overloaded = holdMs > 720;
  const ghostVial =
    prev.capillaryDirtyFromVial && prev.capillaryDirtyFromVial !== vialId
      ? prev.capillaryDirtyFromVial
      : null;

  const existingIdx = prev.spots.findIndex((s) => s.laneId === vialId);
  const newSpot: TlcSpotRecord = {
    id: `spot-${vialId}`,
    laneId: vialId,
    xCm: snappedX,
    depositedFromVial: vialId,
    ghostVial,
    holdMs,
    overloaded,
    diameterMm: overloaded ? 4.2 : 1.8,
    nearEdge: geom.nearEdge,
    traced: false,
  };
  const nextSpots = [...prev.spots];
  if (existingIdx >= 0) nextSpots[existingIdx] = newSpot;
  else nextSpots.push(newSpot);

  return {
    deposited: true,
    snappedX,
    overloaded,
    nearEdge: geom.nearEdge,
    ghostVial,
    next: {
      ...prev,
      spots: nextSpots,
      capillaryUsedCount: prev.capillaryUsedCount + 1,
      capillaryDirtyFromVial: prev.capillaryDirtyFromVial ?? vialId,
      capillaryLoadedVial: null,
    },
  };
}

/** Pure helper: discard used capillary into the glass waste bin */
export function discardCapillaryState(prev: TlcState): TlcState {
  return {
    ...prev,
    capillaryFresh: false,
    capillaryDirtyFromVial: null,
    capillaryLoadedVial: null,
    capillariesDiscarded: prev.capillariesDiscarded + 1,
  };
}

/** Evaluate full TLC experiment run, computing score (0..100) and detailed Error Autopsy */
export function evaluateTlcRun(state: TlcState): TlcEvaluationResult {
  const issues: TlcAutopsyIssue[] = [];
  const ratio = evaluateEluentRatio(state.cylinderVolumesMl);
  const depthCm = getChamberDepthCm(state.chamberVolumeMl);

  let chamberScore = 20;
  let spottingScore = 25;
  let developmentScore = 20;
  let detectionScore = 15;
  let analysisScore = 20;

  // 1. Mobile phase ratio & acetic acid suppression
  if (!ratio.ok) {
    chamberScore -= 8;
    issues.push({
      code: 'UNBALANCED_ELUENT',
      severity: ratio.missingAceticAcid ? 'major' : 'minor',
      penalty: 8,
      title: {
        ar: 'نسبة طور متحرك غير مضبوطة (أو غياب حمض الخليك)',
        en: 'Unbalanced mobile phase ratio (or missing acetic acid)',
      },
      consequence: {
        ar: 'تسبّب نقص حمض الخليك في تذيّل بقع الأحماض الكربوكسيلية (Aspirin / Salicylic acid) أو انزياح Rf.',
        en: 'Missing glacial acetic acid causes -COOH tailing/streaking; incorrect EtOAc:Hex ratio shifts Rf values.',
      },
      fix: {
        ar: 'حضّر النسبة القياسية 70:28:2 v/v/v (7.0 mL EtOAc + 2.8 mL n-Hexane + 0.2 mL AcOH).',
        en: 'Prepare the exact 70:28:2 v/v/v ratio (7.0 mL EtOAc + 2.8 mL n-Hexane + 0.2 mL AcOH).',
      },
    });
  }

  // 2. Filter paper wick & lid saturation
  if (!state.wickInstalled || !state.lidOnChamber || state.saturationPct < 80) {
    chamberScore -= 7;
    issues.push({
      code: 'NO_WICK_OR_LID',
      severity: 'major',
      penalty: 7,
      title: {
        ar: 'عدم إشباع بخار الحجرة (ورقة الترشيح أو الغطاء)',
        en: 'Incomplete chamber vapor saturation (wick or lid missing)',
      },
      consequence: {
        ar: 'أدى تبخّر المذيب من سطح الصفيحة إلى تقوّس الجبهة (Smiling Effect) وانحراف Rf بمقدار ±0.025.',
        en: 'Solvent evaporation off the plate caused edge smiling and ±0.025 Rf drift.',
      },
      fix: {
        ar: 'ثبّت ورقة ترشيح على الجدار الداخلي وأغلق الغطاء الزجاجي حتى اكتمال الإشباع (100%).',
        en: 'Place a filter paper wick on the inner wall and seal the glass lid until saturated (100%).',
      },
    });
  }

  // 3. Over-poured / submerged origin trap
  if (state.submergedOriginFailure || (state.chamberVolumeMl > 0 && depthCm >= state.originLineCm)) {
    developmentScore -= 14;
    chamberScore -= 5;
    issues.push({
      code: 'OVERPOUR_SUBMERGED',
      severity: 'critical',
      penalty: 19,
      title: {
        ar: 'انغمار خط الأساس في المذيب (عمق ≥ خط الرصاص)',
        en: 'Origin line submerged in mobile phase',
      },
      consequence: {
        ar: 'ذابت البقع مباشرة في بركة المذيب بدلاً من الصعود بالخاصية الشعرية مما أفشل الفصل.',
        en: 'Sample spots dissolved straight into the solvent pool instead of ascending by capillary action.',
      },
      fix: {
        ar: 'حافظ على عمق المذيب بين 0.5–0.7 cm وارسم خط الرصاص عند 1.0–1.5 cm من الحافة السفلية.',
        en: 'Keep solvent depth at 0.5–0.7 cm and draw the pencil baseline at 1.0–1.5 cm from the bottom edge.',
      },
    });
  }

  // 4. Bare-hand smudge trap
  if (state.bareHandSmudge) {
    spottingScore -= 5;
    issues.push({
      code: 'BARE_HAND_SMUDGE',
      severity: 'minor',
      penalty: 5,
      title: {
        ar: 'لمس صفيحة السيليكا باليد العارية',
        en: 'Plate handled with bare hands instead of tweezers',
      },
      consequence: {
        ar: 'ظهرت لطخات دهنية لبصمات الأصابع عند الكشف ببخار اليود I₂.',
        en: 'Organic fingerprint lipids stained yellow-brown inside the I₂ vapor chamber.',
      },
      fix: {
        ar: 'استخدم الملقط (Tweezers) دائماً ومسك الصفيحة من الحواف الجانبية فقط.',
        en: 'Always handle Silica Gel 60 F₂₅₄ plates by their side edges using clean tweezers.',
      },
    });
  }

  // 5. Ink pen trap
  if (state.usedInkPen) {
    spottingScore -= 15;
    issues.push({
      code: 'INK_PEN_BASELINE',
      severity: 'critical',
      penalty: 15,
      title: {
        ar: 'استخدام قلم حبر جاف بدلاً من قلم الرصاص',
        en: 'Ballpoint ink pen used for origin baseline',
      },
      consequence: {
        ar: 'انحلت أصباغ الحبر الملونة وصعدت عمودياً مفسدةً كامل صفيحة TLC.',
        en: 'Soluble ink dyes eluted vertically across all lanes, ruining the chromatogram.',
      },
      fix: {
        ar: 'استخدم قلم الرصاص الغرافيتي الخامل فقط دون خدش طبقة السيليكا.',
        en: 'Use only a graphite pencil gently so you never gouge the silica coating.',
      },
    });
  }

  // 6. Overloaded spot trap
  if (state.spots.some((s) => s.overloaded)) {
    spottingScore -= 6;
    issues.push({
      code: 'OVERLOADED_SPOT',
      severity: 'major',
      penalty: 6,
      title: {
        ar: 'فرط تحميل البقعة (Spot Overloading)',
        en: 'Overloaded wide sample spot (> 3.5 mm)',
      },
      consequence: {
        ar: 'أدى إبقاء الأنبوب الشعري طويلاً إلى تذيّل البقعة وتداخل الحزم المجاورة.',
        en: 'Holding the capillary too long produced a fat blob that tailed and broadened during elution.',
      },
      fix: {
        ar: 'اعتمد تقنية التنقيط والتجفيف المتكرر بلمسة خفيفة سريعة (1.5–2 mm).',
        en: 'Use quick gentle spot-dry-spot taps to keep compact 1.5–2 mm origin spots.',
      },
    });
  }

  // 7. Dirty capillary reuse trap
  if (state.reusedDirtyCapillary) {
    spottingScore -= 8;
    issues.push({
      code: 'DIRTY_CAPILLARY_REUSE',
      severity: 'major',
      penalty: 8,
      title: {
        ar: 'إعادة استخدام أنبوب شعري ملوّث (Cross-Contamination)',
        en: 'Reused contaminated capillary across vials',
      },
      consequence: {
        ar: 'ظهرت بقعة شبحية دخيلة في المسار التالي نتيجة انتقال بقايا المحلول السابق.',
        en: 'Residual compound transferred into the next lane, producing a misleading ghost band.',
      },
      fix: {
        ar: 'تخلّص من الأنبوب الشعري في سلة الزجاج واسحب أنبوباً نظيفاً لكل قنينة.',
        en: 'Discard each used capillary in the glass waste bin and pick a fresh one per vial.',
      },
    });
  }

  // 8. Edge effect spotting trap
  if (state.spots.some((s) => s.nearEdge)) {
    spottingScore -= 5;
    issues.push({
      code: 'EDGE_EFFECT_SPOT',
      severity: 'minor',
      penalty: 5,
      title: {
        ar: 'التنقيط قرب حافة الصفيحة (< 1.0 cm)',
        en: 'Spot placed too close to plate edge (< 1.0 cm)',
      },
      consequence: {
        ar: 'تسبّب تأثير الحافة في انحناء مسار البقعة نحو الأعلى (Smiling distortion).',
        en: 'Edge-effect evaporation skewed the spot upward compared to interior reference lanes.',
      },
      fix: {
        ar: 'اترك مسافة ≥ 1.0 cm من الحافتين الجانبيتين وبينيّة ≥ 1.0 cm بين كل مسارين.',
        en: 'Keep spots ≥ 1.0 cm from side edges and ≥ 1.0 cm apart.',
      },
    });
  }

  // 9. Lid opened mid-run trap
  if (state.lidOpenedMidRun) {
    developmentScore -= 5;
    issues.push({
      code: 'LID_OPENED_MID_RUN',
      severity: 'minor',
      penalty: 5,
      title: {
        ar: 'فتح غطاء الحجرة أثناء التطوير',
        en: 'Chamber lid opened mid-development',
      },
      consequence: {
        ar: 'اختل توازن البخار وانحرفت جبهة المذيب قبل اكتمال الصعود.',
        en: 'Disrupted vapor equilibrium altered solvent-front uniformity and Rf stability.',
      },
      fix: {
        ar: 'أبقِ الغطاء مغلقاً طوال التطوير ولا ترفعه إلا لإخراج الصفيحة في نافذة التوقف.',
        en: 'Keep the lid sealed throughout development until removing the plate at 80–85%.',
      },
    });
  }

  // 10. Front ran off top edge trap
  if (state.frontHitTopFailure || state.frontPct >= 98) {
    developmentScore -= 12;
    issues.push({
      code: 'FRONT_HIT_TOP',
      severity: 'critical',
      penalty: 12,
      title: {
        ar: 'تجاوز جبهة المذيب للحافة العلوية (100%)',
        en: 'Solvent front ran off top edge (100%)',
      },
      consequence: {
        ar: 'يستحيل قياس المسافة الفعلية d_front فتصبح جميع قيم Rf غير صالحة.',
        en: 'Because d_front became unmeasurable, calculated Rf values are invalid.',
      },
      fix: {
        ar: 'أوقف التطوير وأخرج الصفيحة بالملقط عند وصول الجبهة إلى 80–85% (~1 cm أسفل الحافة).',
        en: 'Remove the plate with tweezers when the solvent front reaches 80–85% height.',
      },
    });
  }

  // 11. Wet front faded before marking
  if (state.frontFadedFailure || (!state.wetFrontMarked && state.developmentStopped)) {
    developmentScore -= 6;
    issues.push({
      code: 'FRONT_FADED',
      severity: 'major',
      penalty: 6,
      title: {
        ar: 'تأخّر تحديد الجبهة المبللة بقلم الرصاص',
        en: 'Wet solvent front faded before marking',
      },
      consequence: {
        ar: 'تبخّر المذيب بسرعة مما صعّب تحديد خط d_front بدقة ميليمترية.',
        en: 'Rapid solvent evaporation obscured the true solvent front position.',
      },
      fix: {
        ar: 'اسحب قلم الرصاص فوراً عبر خط الجبهة المبلل حال إخراج الصفيحة.',
        en: 'Trace the wet solvent front immediately with graphite pencil on the drying mat.',
      },
    });
  }

  // 12. UV safety shield error
  if (state.uvUnshieldedError) {
    detectionScore -= 9;
    issues.push({
      code: 'UV_UNSHIELDED',
      severity: 'critical',
      penalty: 9,
      title: {
        ar: 'تشغيل مصباح UV دون درع الحماية أو النظارات',
        en: 'UV lamp activated without eye safety shield',
      },
      consequence: {
        ar: 'مخاطرة مباشرة بإصابة القرنية والجلد بأشعة UV 254 nm القصيرة الضارة.',
        en: 'Exposes eyes and skin to harmful short-wave UV 254 nm radiation.',
      },
      fix: {
        ar: 'أغلق درع الوقاية الزجاجي/النظارات الواقية دائماً قبل تشغيل مصباح UV.',
        en: 'Always engage the protective UV safety shield/goggles before powering either UV lamp.',
      },
    });
  }

  // 13. Ruler zero aligned at plate bottom edge instead of origin line
  if (state.rulerOffsetErrorLogged || state.rulerAnchor === 'plate_bottom') {
    analysisScore -= 6;
    issues.push({
      code: 'RULER_AT_PLATE_EDGE',
      severity: 'major',
      penalty: 6,
      title: {
        ar: 'محاذاة صفر المسطرة لحافة الصفيحة بدلاً من خط البداية',
        en: 'Ruler zero aligned to plate bottom edge instead of origin line',
      },
      consequence: {
        ar: `أُضيف خطأ منهجي (+${(state.originLineCm * 10).toFixed(0)} mm) لكل من d_spot و d_front فشوّه Rf.`,
        en: `Added a systematic +${(state.originLineCm * 10).toFixed(0)} mm offset to both distances, distorting Rf.`,
      },
      fix: {
        ar: 'اضبط علامة 0.0 mm في المسطرة تماماً على خط الرصاص (Origin line).',
        en: 'Always snap the ruler 0.0 mm mark directly onto the pencil origin line.',
      },
    });
  }

  // Evaluate quantitative Stage 5 inputs
  const trueFrontMm = getTrueFrontMm(state);
  const parsedFront = parseFloat(state.userFrontMmInput);
  const userFrontMm = Number.isFinite(parsedFront) ? parsedFront : null;
  const frontMeasurementOk =
    userFrontMm !== null && trueFrontMm > 0 && Math.abs(userFrontMm - trueFrontMm) <= 2.5;
  if (!frontMeasurementOk) {
    analysisScore -= 4;
  }

  const ratioObj = evaluateEluentRatio(state.cylinderVolumesMl);
  const saturated = state.wickInstalled && state.saturationPct >= 85 && !state.lidOpenedMidRun;
  const rfAccuracyByAnalyte: TlcEvaluationResult['rfAccuracyByAnalyte'] = {};

  let rfMatches = 0;
  let rfChecked = 0;
  for (const analyteId of ['aspirin', 'paracetamol', 'caffeine', 'salicylic_acid'] as TlcAnalyteId[]) {
    const spec = TLC_COMPOUNDS[analyteId];
    const laneSpec = TLC_LANES.find((l) => l.id === spec.code)!;
    const trueRf = computeEffectiveRf(spec.baseRf, {
      xCm: laneSpec.xCm,
      saturated,
      noiseSeed: state.noiseSeed,
      eaPct: ratioObj.eaPct,
    });
    const rawStr = state.userRfInputs[analyteId] ?? '';
    const parsedRf = parseFloat(rawStr);
    const userRf = Number.isFinite(parsedRf) ? parsedRf : null;
    const delta = userRf !== null ? Number(Math.abs(userRf - trueRf).toFixed(3)) : null;
    const ok = delta !== null && delta <= 0.04;
    rfChecked += 1;
    if (ok) rfMatches += 1;
    rfAccuracyByAnalyte[analyteId] = { trueRf, userRf, ok, delta };
  }
  const rfMisses = rfChecked - rfMatches;
  analysisScore -= Math.min(8, rfMisses * 2);

  // Unknown component identification
  const unknownCase = TLC_UNKNOWN_CASES[state.unknownCaseId];
  const expectedSet = new Set(unknownCase.analytes);
  const chosenSet = new Set(state.userIdentifiedAnalytes);
  const identificationOk =
    expectedSet.size === chosenSet.size && [...expectedSet].every((a) => chosenSet.has(a));
  if (!identificationOk) {
    analysisScore -= 5;
  }

  // Impurity limit decision
  const purityDecisionOk = state.userPurityDecision === unknownCase.expectedPurity;
  if (!purityDecisionOk) {
    analysisScore -= 3;
  }

  // Detection coverage gentle check (encourage checking both UV 254 and 365/I2)
  if (!state.visitedUv254) {
    detectionScore -= 4;
  }
  if (!state.visitedUv365 && !state.visitedIodine) {
    detectionScore -= 2;
  }

  const stageBreakdown = {
    chamber: Math.max(0, Math.min(20, chamberScore)),
    spotting: Math.max(0, Math.min(25, spottingScore)),
    development: Math.max(0, Math.min(20, developmentScore)),
    detection: Math.max(0, Math.min(15, detectionScore)),
    analysis: Math.max(0, Math.min(20, analysisScore)),
  };

  const score =
    stageBreakdown.chamber +
    stageBreakdown.spotting +
    stageBreakdown.development +
    stageBreakdown.detection +
    stageBreakdown.analysis;

  const hasCriticalFail = issues.some(
    (i) =>
      i.code === 'INK_PEN_BASELINE' ||
      i.code === 'OVERPOUR_SUBMERGED' ||
      i.code === 'FRONT_HIT_TOP'
  );

  return {
    score,
    maxScore: 100,
    passed: score >= 70 && !hasCriticalFail,
    trueFrontMm,
    userFrontMm,
    frontMeasurementOk,
    rfAccuracyByAnalyte,
    identificationOk,
    purityDecisionOk,
    issues,
    stageBreakdown,
  };
}

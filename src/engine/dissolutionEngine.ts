export type DissolutionSceneId = 'media' | 'paddle' | 'quantify' | 'profile';

export type DissolutionApparatusId = 'paddle' | 'basket';
export type DissolutionDosageFormId = 'tablet' | 'capsule';
export type DissolutionFormulationTypeId = 'single_api' | 'multi_api';
export type DissolutionAnalyzerId = 'uv_vis' | 'hplc';

export const DISSOLUTION_TARGET_VOLUME_ML = 900;
export const DISSOLUTION_VOLUME_TOLERANCE_ML = 15;
export const DISSOLUTION_MAX_VOLUME_ML = 1000;

export const DISSOLUTION_TARGET_TEMP_C = 37.0;
export const DISSOLUTION_TEMP_TOLERANCE_C = 0.5;

export const DISSOLUTION_PADDLE_TARGET_RPM = 50;
export const DISSOLUTION_BASKET_TARGET_RPM = 100;
/** Legacy alias preserved for backward compatibility (Apparatus 2 Paddle default) */
export const DISSOLUTION_TARGET_RPM = DISSOLUTION_PADDLE_TARGET_RPM;
export const DISSOLUTION_RPM_TOLERANCE = 2;

export const DISSOLUTION_DURATION_MIN = 30;
export const DISSOLUTION_USP_Q_PCT = 80;
export const DISSOLUTION_USP_STAGE1_MIN_PCT = 85; // USP <711> Stage 1 (S1): each unit >= Q + 5%
export const DISSOLUTION_SAMPLE_TARGET_ML = 10.0;

// Pharmacopeial Bench Mode — Phosphate Buffer (0.05 M KH₂PO₄, pH 5.80) & Analytical Weighing Constants
export const DISSOLUTION_BUFFER_TARGET_PH = 5.8;
export const DISSOLUTION_BUFFER_PH_TOLERANCE = 0.05;
export const DISSOLUTION_SALT_TARGET_G = 6.8;
export const DISSOLUTION_SALT_TOLERANCE_G = 0.2;
export const DISSOLUTION_SALT_MAX_G = 9.0;
export const DISSOLUTION_INITIAL_WATER_PH = 7.0;
export const DISSOLUTION_DISSOLVED_SALT_PH = 7.2;
export const DISSOLUTION_ACID_MAX_DROPS = 16;

// Authentic 0.05 M KH₂PO₄ -> 1,000 mL prep -> 900 mL transfer constants
export const DISSOLUTION_PREP_FLASK_VOLUME_ML = 1000;
export const DISSOLUTION_KH2PO4_NATIVE_PH = 4.58;
export const DISSOLUTION_WEIGH_BOAT_TARE_G = 2.45;
export const DISSOLUTION_PH_PKA2 = 7.2;
export const DISSOLUTION_BUFFER_TARGET_TOLERANCE_TIGHT = 0.05;
export const DISSOLUTION_BUFFER_MAX_DROPS = 40;

export type DissolutionBenchMode = 'pharmacopeial' | 'legacy';
export type DissolutionAcidChoice = 'HCl' | 'H3PO4';
export type DissolutionSafetyHazardCode = 'water_on_concentrated_acid';

export interface DissolutionSampleLogEntry {
  id: string;
  dosageForm: DissolutionDosageFormId;
  labelAr: string;
  labelEn: string;
  massMg: number;
  recordedAt: string;
}

/** Extra optical absorbance bias added when inserting an unwiped quartz cuvette */
export const UV_FINGERPRINT_ABS_ERROR = 0.088;

export interface ApiSpec {
  id: string;
  nameAr: string;
  nameEn: string;
  doseMg: number;
  lambdaMaxNm: number;
  /** Absorbance corresponding to 100% release in standard diluted aliquot */
  idealAbsAt100Pct: number;
  /** HPLC retention time in minutes */
  retentionTimeMin: number;
  /** Ideal first-order release constant k (min^-1) */
  idealKPerMin: number;
  peakColorHex: string;
}

export interface DissolutionFormulationProfile {
  dosageForm: DissolutionDosageFormId;
  formulationType: DissolutionFormulationTypeId;
  recommendedApparatus: DissolutionApparatusId;
  recommendedAnalyzer: DissolutionAnalyzerId;
  nameAr: string;
  nameEn: string;
  apis: [ApiSpec] | [ApiSpec, ApiSpec];
}

export function getFormulationProfile(
  dosageForm: DissolutionDosageFormId,
  formulationType: DissolutionFormulationTypeId
): DissolutionFormulationProfile {
  if (dosageForm === 'tablet' && formulationType === 'single_api') {
    return {
      dosageForm,
      formulationType,
      recommendedApparatus: 'paddle',
      recommendedAnalyzer: 'uv_vis',
      nameAr: 'مضغوطة باراسيتامول 500 mg (مادة فعالة واحدة)',
      nameEn: 'Paracetamol 500 mg Tablet (Single API)',
      apis: [
        {
          id: 'paracetamol',
          nameAr: 'باراسيتامول',
          nameEn: 'Paracetamol',
          doseMg: 500,
          lambdaMaxNm: 243,
          idealAbsAt100Pct: 0.562,
          retentionTimeMin: 3.2,
          idealKPerMin: 0.0938, // ~94.0% at 30 min
          peakColorHex: '#0EA5E9',
        },
      ],
    };
  }

  if (dosageForm === 'capsule' && formulationType === 'single_api') {
    return {
      dosageForm,
      formulationType,
      recommendedApparatus: 'basket',
      recommendedAnalyzer: 'uv_vis',
      nameAr: 'كبسولة أموكسيسيلين 500 mg (مادة فعالة واحدة)',
      nameEn: 'Amoxicillin 500 mg Capsule (Single API)',
      apis: [
        {
          id: 'amoxicillin',
          nameAr: 'أموكسيسيلين',
          nameEn: 'Amoxicillin',
          doseMg: 500,
          lambdaMaxNm: 272,
          idealAbsAt100Pct: 0.618,
          retentionTimeMin: 2.8,
          idealKPerMin: 0.0885, // ~93.0% at 30 min
          peakColorHex: '#0EA5E9',
        },
      ],
    };
  }

  if (dosageForm === 'tablet' && formulationType === 'multi_api') {
    return {
      dosageForm,
      formulationType,
      recommendedApparatus: 'paddle',
      recommendedAnalyzer: 'hplc',
      nameAr: 'مضغوطة باراسيتامول 500 mg + كافيين 65 mg (مادتان فعالتان)',
      nameEn: 'Paracetamol 500 mg + Caffeine 65 mg Tablet (Multi-API)',
      apis: [
        {
          id: 'paracetamol',
          nameAr: 'باراسيتامول',
          nameEn: 'Paracetamol',
          doseMg: 500,
          lambdaMaxNm: 243,
          idealAbsAt100Pct: 0.562,
          retentionTimeMin: 3.2,
          idealKPerMin: 0.0938, // ~94.0% at 30 min
          peakColorHex: '#0EA5E9',
        },
        {
          id: 'caffeine',
          nameAr: 'كافيين',
          nameEn: 'Caffeine',
          doseMg: 65,
          lambdaMaxNm: 273,
          idealAbsAt100Pct: 0.348,
          retentionTimeMin: 5.8,
          idealKPerMin: 0.0825, // ~91.6% at 30 min
          peakColorHex: '#8B5CF6',
        },
      ],
    };
  }

  // capsule + multi_api
  return {
    dosageForm: 'capsule',
    formulationType: 'multi_api',
    recommendedApparatus: 'basket',
    recommendedAnalyzer: 'hplc',
    nameAr: 'كبسولة أموكسيسيلين 500 mg + حمض الكلافولانيك 125 mg (مادتان فعالتان)',
    nameEn: 'Amoxicillin 500 mg + Clavulanic Acid 125 mg Capsule (Multi-API)',
    apis: [
      {
        id: 'amoxicillin',
        nameAr: 'أموكسيسيلين',
        nameEn: 'Amoxicillin',
        doseMg: 500,
        lambdaMaxNm: 272,
        idealAbsAt100Pct: 0.618,
        retentionTimeMin: 2.8,
        idealKPerMin: 0.0885, // ~93.0% at 30 min
        peakColorHex: '#0EA5E9',
      },
      {
        id: 'clavulanic_acid',
        nameAr: 'حمض الكلافولانيك',
        nameEn: 'Clavulanic Acid',
        doseMg: 125,
        lambdaMaxNm: 228,
        idealAbsAt100Pct: 0.412,
        retentionTimeMin: 5.1,
        idealKPerMin: 0.0812, // ~91.2% at 30 min
        peakColorHex: '#8B5CF6',
      },
    ],
  };
}

export function getTargetRpmForApparatus(
  apparatus: DissolutionApparatusId
): number {
  return apparatus === 'basket'
    ? DISSOLUTION_BASKET_TARGET_RPM
    : DISSOLUTION_PADDLE_TARGET_RPM;
}

export interface DissolutionState {
  // Compendial Test Configuration
  apparatus: DissolutionApparatusId;
  dosageForm: DissolutionDosageFormId;
  formulationType: DissolutionFormulationTypeId;

  // Scene 1: Media Prep & Water Bath Setup
  mediaVolumeMl: number; // 0..1000 mL (Target: 900 mL)
  degasProgress: number; // 0..100
  degassed: boolean;
  bathTempC: number; // 25.0..45.0 °C (Target: 37.0 ± 0.5 °C)

  // Scene 2: Apparatus 1 Basket / Apparatus 2 Paddle & Sampling Syringe
  rpm: number; // 20..120 RPM (Target: 50 RPM Paddle / 100 RPM Basket)
  tabletDropped: boolean; // For Basket: loaded inside wire-mesh basket; for Paddle: dropped into vessel
  paddleLowered: boolean; // For Basket: basket snapped onto shaft & lowered; for Paddle: paddle shaft lowered
  runStatus: 'idle' | 'running' | 'complete';
  elapsedMin: number; // 0..30 min
  syringeFillPct: number; // 0..100% (100% = 10.0 mL aliquot)
  sampleWithdrawn: boolean;

  // Scene 3: Post-Dissolution Analytical Routing & Hands-On Quantification
  selectedAnalyzer: DissolutionAnalyzerId | null;
  uvOverlapWarningShown: boolean; // True when user clicked UV-Vis for Multi-API and saw overlapping UV spectrum warning
  // UV-Vis hands-on bench state
  uvCuvetteWiped: boolean;
  uvBlankInserted: boolean;
  uvBlankZeroed: boolean;
  uvSampleInserted: boolean;
  uvMeasuredWithSmudge: boolean; // True if user inserted sample cuvette without wiping optical faces
  uvMeasuredAbs: number | null;
  // HPLC / Separation hands-on bench state
  hplcVialFilled: boolean;
  hplcVialInAutosampler: boolean;
  hplcRunStatus: 'idle' | 'running' | 'complete';
  hplcProgressPct: number; // 0..100

  // Pharmacopeial Bench Mode: Buffer Prep, Acid Adjustment & Safety Hazard
  benchMode: DissolutionBenchMode;
  bufferPrepActive: boolean; // True once user engages manual phosphate buffer prep
  saltWeighedG: number; // 0..9.0 g phosphate salt on balance (target ~6.8 g)
  saltAddedToVessel: boolean;
  solventVolumeMl: number; // 0..1000 mL purified water added
  acidChoice: DissolutionAcidChoice;
  acidInVesselFirst: boolean; // True if concentrated acid entered dry vessel before water
  acidDropsAdded: number; // 0..16 drops to lower pH toward 5.80 ± 0.05
  bufferPh: number;
  bufferPhVerified: boolean;
  waterOnAcidHazardTriggered: boolean;
  waterOnAcidVaporActive: boolean;
  safetyHazardCount: number;
  lastHazardCode: DissolutionSafetyHazardCode | null;

  // Pharmacopeial Bench Mode: Analytical Balance Weighing & Pre-Submit Sample Log
  unitWeighedOnBalance: boolean;
  balanceReadingMg: number | null;
  sampleLog: DissolutionSampleLogEntry[];
  sampleLogNote: string;

  // Tactile Stage 1 Buffer Prep (HPLC-style Balance + Stirring + H-H Titration + Degas + 900 mL Transfer)
  boatOnPan?: boolean;
  balanceTared?: boolean;
  forgotTareError?: boolean;
  jarCapOpen?: boolean;
  spatulaSaltG?: number;
  stirBarInBeaker?: boolean;
  stirRpm?: number;
  dissolutionPct?: number;
  phProbeInBeaker?: boolean;
  baseDropsAdded?: number;
  titrantAcidDropsAdded?: number;
  degasserOn?: boolean;
  tactilePrepActive?: boolean;
}

export interface CreateDissolutionOptions {
  apparatus?: DissolutionApparatusId;
  dosageForm?: DissolutionDosageFormId;
  formulationType?: DissolutionFormulationTypeId;
  benchMode?: DissolutionBenchMode;
  /** Preset state ready to jump directly onto the UV-Vis quantification bench (e.g. launching `generic_uv_vis` from Instruments) */
  startAtUvVisBench?: boolean;
}

export function createInitialDissolutionState(
  opts: CreateDissolutionOptions = {}
): DissolutionState {
  const apparatus: DissolutionApparatusId = opts.apparatus ?? 'paddle';
  const dosageForm: DissolutionDosageFormId =
    opts.dosageForm ?? (apparatus === 'basket' ? 'capsule' : 'tablet');
  const formulationType: DissolutionFormulationTypeId =
    opts.formulationType ?? 'single_api';

  if (opts.startAtUvVisBench) {
    return {
      apparatus: 'paddle',
      dosageForm: 'tablet',
      formulationType: 'single_api',
      mediaVolumeMl: DISSOLUTION_TARGET_VOLUME_ML,
      degasProgress: 100,
      degassed: true,
      bathTempC: DISSOLUTION_TARGET_TEMP_C,
      rpm: DISSOLUTION_PADDLE_TARGET_RPM,
      tabletDropped: true,
      paddleLowered: true,
      runStatus: 'complete',
      elapsedMin: DISSOLUTION_DURATION_MIN,
      syringeFillPct: 100,
      sampleWithdrawn: true,
      selectedAnalyzer: 'uv_vis',
      uvOverlapWarningShown: false,
      uvCuvetteWiped: false,
      uvBlankInserted: false,
      uvBlankZeroed: false,
      uvSampleInserted: false,
      uvMeasuredWithSmudge: false,
      uvMeasuredAbs: null,
      hplcVialFilled: false,
      hplcVialInAutosampler: false,
      hplcRunStatus: 'idle',
      hplcProgressPct: 0,
      benchMode: opts.benchMode ?? 'pharmacopeial',
      bufferPrepActive: false,
      saltWeighedG: DISSOLUTION_SALT_TARGET_G,
      saltAddedToVessel: true,
      solventVolumeMl: DISSOLUTION_TARGET_VOLUME_ML,
      acidChoice: 'H3PO4',
      acidInVesselFirst: false,
      acidDropsAdded: 7,
      bufferPh: DISSOLUTION_BUFFER_TARGET_PH,
      bufferPhVerified: true,
      waterOnAcidHazardTriggered: false,
      waterOnAcidVaporActive: false,
      safetyHazardCount: 0,
      lastHazardCode: null,
      unitWeighedOnBalance: true,
      balanceReadingMg: 612.4,
      sampleLog: [
        {
          id: 'preset-u1',
          dosageForm: 'tablet',
          labelAr: 'مضغوطة 500 mg (وحدة 1)',
          labelEn: 'Tablet 500 mg (Unit 1)',
          massMg: 612.4,
          recordedAt: 'Preset',
        },
      ],
      sampleLogNote: '',
    };
  }

  return {
    apparatus,
    dosageForm,
    formulationType,
    mediaVolumeMl: 0,
    degasProgress: 0,
    degassed: false,
    bathTempC: 34.5,

    rpm: apparatus === 'basket' ? 75 : 35,
    tabletDropped: false,
    paddleLowered: false,
    runStatus: 'idle',
    elapsedMin: 0,
    syringeFillPct: 0,
    sampleWithdrawn: false,

    selectedAnalyzer: null,
    uvOverlapWarningShown: false,
    uvCuvetteWiped: false,
    uvBlankInserted: false,
    uvBlankZeroed: false,
    uvSampleInserted: false,
    uvMeasuredWithSmudge: false,
    uvMeasuredAbs: null,
    hplcVialFilled: false,
    hplcVialInAutosampler: false,
    hplcRunStatus: 'idle',
    hplcProgressPct: 0,

    benchMode: opts.benchMode ?? 'pharmacopeial',
    bufferPrepActive: false,
    saltWeighedG: 0,
    saltAddedToVessel: false,
    solventVolumeMl: 0,
    acidChoice: 'H3PO4',
    acidInVesselFirst: false,
    acidDropsAdded: 0,
    bufferPh: DISSOLUTION_INITIAL_WATER_PH,
    bufferPhVerified: false,
    waterOnAcidHazardTriggered: false,
    waterOnAcidVaporActive: false,
    safetyHazardCount: 0,
    lastHazardCode: null,

    unitWeighedOnBalance: false,
    balanceReadingMg: null,
    sampleLog: [],
    sampleLogNote: '',

    boatOnPan: false,
    balanceTared: false,
    forgotTareError: false,
    jarCapOpen: false,
    spatulaSaltG: 0,
    stirBarInBeaker: false,
    stirRpm: 0,
    dissolutionPct: 0,
    phProbeInBeaker: false,
    baseDropsAdded: 0,
    titrantAcidDropsAdded: 0,
    degasserOn: false,
    tactilePrepActive: false,
  };
}

function resetQuantificationFields(
  state: DissolutionState
): Partial<DissolutionState> {
  return {
    selectedAnalyzer: null,
    uvOverlapWarningShown: false,
    uvCuvetteWiped: false,
    uvBlankInserted: false,
    uvBlankZeroed: false,
    uvSampleInserted: false,
    uvMeasuredWithSmudge: false,
    uvMeasuredAbs: null,
    hplcVialFilled: false,
    hplcVialInAutosampler: false,
    hplcRunStatus: 'idle',
    hplcProgressPct: 0,
  };
}

export function configureDissolutionTest(
  state: DissolutionState,
  patch: Partial<{
    apparatus: DissolutionApparatusId;
    dosageForm: DissolutionDosageFormId;
    formulationType: DissolutionFormulationTypeId;
  }>
): DissolutionState {
  if (state.runStatus === 'running') return state;
  const nextApparatus = patch.apparatus ?? state.apparatus;
  const nextDosage = patch.dosageForm ?? state.dosageForm;
  const nextFormulation = patch.formulationType ?? state.formulationType;
  const apparatusChanged = nextApparatus !== state.apparatus;

  return {
    ...state,
    apparatus: nextApparatus,
    dosageForm: nextDosage,
    formulationType: nextFormulation,
    rpm: apparatusChanged
      ? nextApparatus === 'basket'
        ? 75
        : 35
      : state.rpm,
    tabletDropped: false,
    paddleLowered: false,
    runStatus: 'idle',
    elapsedMin: 0,
    syringeFillPct: 0,
    sampleWithdrawn: false,
    unitWeighedOnBalance: false,
    balanceReadingMg: null,
    ...resetQuantificationFields(state),
  };
}

export function isCapsuleFloatingInPaddle(state: DissolutionState): boolean {
  return state.dosageForm === 'capsule' && state.apparatus === 'paddle';
}

/**
 * Press-and-hold Phosphate Buffer (pH 5.8) pouring physics step.
 * Pours briskly at 300 mL/s up to 855 mL, then slows gently to 95 mL/s near the
 * 900 mL USP calibration mark so users can stop cleanly within 900 ± 15 mL.
 */
export function pourDissolutionMediaStep(
  state: DissolutionState,
  dtSec: number
): DissolutionState {
  if (state.runStatus !== 'idle' || state.tabletDropped) return state;
  const clampedDt = Math.max(0, Math.min(0.25, dtSec));
  const rateMlPerSec =
    state.mediaVolumeMl >= 855 && state.mediaVolumeMl <= 925 ? 95 : 300;
  const nextMl = Math.min(
    DISSOLUTION_MAX_VOLUME_ML,
    Math.round((state.mediaVolumeMl + clampedDt * rateMlPerSec) * 10) / 10
  );
  return {
    ...state,
    mediaVolumeMl: nextMl,
  };
}

export function advanceDegassingStep(
  state: DissolutionState,
  deltaPct: number
): DissolutionState {
  if (state.mediaVolumeMl < 100 || state.degassed) return state;
  const nextPct = Math.max(
    0,
    Math.min(100, Math.round(state.degasProgress + deltaPct))
  );
  return {
    ...state,
    degasProgress: nextPct,
    degassed: nextPct >= 100,
  };
}

export function adjustBathTempC(
  state: DissolutionState,
  deltaC: number
): DissolutionState {
  if (state.runStatus === 'running') return state;
  const next = Math.round((state.bathTempC + deltaC) * 10) / 10;
  return {
    ...state,
    bathTempC: Math.max(25.0, Math.min(45.0, next)),
  };
}

export function adjustPaddleRpm(
  state: DissolutionState,
  deltaRpm: number
): DissolutionState {
  if (state.runStatus === 'running') return state;
  return {
    ...state,
    rpm: Math.max(20, Math.min(120, Math.round(state.rpm + deltaRpm))),
  };
}

export function isBufferPhInSpec(ph: number): boolean {
  return (
    Math.abs(ph - DISSOLUTION_BUFFER_TARGET_PH) <= DISSOLUTION_BUFFER_PH_TOLERANCE
  );
}

export function isSaltMassInSpec(massG: number): boolean {
  return (
    Math.abs(massG - DISSOLUTION_SALT_TARGET_G) <= DISSOLUTION_SALT_TOLERANCE_G
  );
}

export function getExpectedDosageMassMg(
  dosageForm: DissolutionDosageFormId,
  formulationType: DissolutionFormulationTypeId
): number {
  if (dosageForm === 'tablet' && formulationType === 'single_api') return 612.4;
  if (dosageForm === 'capsule' && formulationType === 'single_api') return 594.8;
  if (dosageForm === 'tablet' && formulationType === 'multi_api') return 688.6;
  return 732.2;
}

export function setDissolutionBenchMode(
  state: DissolutionState,
  benchMode: DissolutionBenchMode
): DissolutionState {
  return {
    ...state,
    benchMode,
  };
}

/**
 * Progressive pH model for phosphate salt + concentrated acid adjustment (`HCl` / `H3PO4`).
 * - Pure water: pH 7.00
 * - Phosphate salt dissolved in water: pH 7.20
 * - Each drop of concentrated HCl lowers pH by ~0.28 units (strong monoprotic acid)
 * - Each drop of concentrated H3PO4 lowers pH by ~0.20 units (controlled buffer adjustment)
 */
export function computeBufferPh(
  saltAddedToVessel: boolean,
  solventVolumeMl: number,
  acidChoice: DissolutionAcidChoice,
  acidDropsAdded: number
): number {
  if (solventVolumeMl <= 0 && !saltAddedToVessel && acidDropsAdded === 0) {
    return DISSOLUTION_INITIAL_WATER_PH;
  }
  const basePh = saltAddedToVessel
    ? DISSOLUTION_DISSOLVED_SALT_PH
    : DISSOLUTION_INITIAL_WATER_PH;
  const stepPerDrop = acidChoice === 'HCl' ? 0.28 : 0.2;
  const rawPh = basePh - acidDropsAdded * stepPerDrop;
  return Number(Math.max(1.8, Math.min(8.5, rawPh)).toFixed(2));
}

/**
 * Authentic Henderson-Hasselbalch model for 0.05 M KH₂PO₄ (50 mmol in 1,000 mL):
 * - Native aqueous 0.05 M KH₂PO₄ starts weakly acidic at pH ~4.58 (NOT 7.00!).
 * - Adding 0.2 M NaOH (`baseDrops`, scaled cleanly for interactive titration ~0.182 mmol/drop)
 *   deprotonates H₂PO₄⁻ -> HPO₄²⁻ so ~11 drops lands smoothly at pH 5.80 ± 0.03.
 * - Buffering flattens naturally around pKa₂ = 7.20 and bends sharply outside 5.0–8.0.
 * - Overshoot rescue with H₃PO₄ (or HCl) reverses the net equivalent balance cleanly.
 */
export function computeHendersonHasselbalchBufferPh(params: {
  saltMassG: number;
  baseDrops: number;
  acidDrops: number;
  acidChoice: DissolutionAcidChoice;
}): number {
  const totalSaltMmol = Math.max(25, (Math.max(0.5, params.saltMassG) / 136.086) * 1000);
  const acidStrengthFactor = params.acidChoice === 'HCl' ? 1.25 : 1.0;
  // Each NaOH drop in the simulation corresponds to ~0.175 mmol OH⁻ equiv so ~11 drops hits pH 5.80
  const baseEquivMmol = params.baseDrops * 0.175;
  const acidEquivMmol = params.acidDrops * 0.175 * acidStrengthFactor;
  const netEquivMmol = baseEquivMmol - acidEquivMmol;

  // Ratio r = n(HPO₄²⁻) / n(H₂PO₄⁻)
  if (netEquivMmol < -0.05) {
    // Excess strong/polyprotic acid drops pH rapidly below native 4.58
    const excessRatio = Math.min(10, Math.abs(netEquivMmol) / (totalSaltMmol * 0.06));
    const ph = DISSOLUTION_KH2PO4_NATIVE_PH - Math.log10(1 + excessRatio * 5.2) * 1.45;
    return Number(Math.max(1.8, Math.min(4.58, ph)).toFixed(2));
  }

  // Exact midpoint calibration: at netEquiv = 0, pH = 4.58 (native KH₂PO₄)
  // At baseDrops = 11 (netEquiv = 1.925 mmol out of 50 mmol), ratio = 1.925 / 48.075 = 0.04004
  // pKa2 + log10(0.04004) = 7.20 - 1.3975 = 5.8025 ≈ 5.80!
  const remainingAcidMmol = totalSaltMmol - netEquivMmol;
  if (remainingAcidMmol <= 0.15) {
    // Past equivalence point -> sharp alkaline climb
    const excessBase = netEquivMmol - totalSaltMmol;
    const ph = 9.4 + Math.log10(1 + Math.max(0, excessBase) * 2.5) * 1.65;
    return Number(Math.min(12.2, ph).toFixed(2));
  }

  // Smooth transition from native 4.58 at 0 drops into exact H-H buffer curve
  const hhRatio = Math.max(0.0024, netEquivMmol / remainingAcidMmol);
  const blend = Math.min(1, netEquivMmol / 0.8);
  const rawHhPh = DISSOLUTION_PH_PKA2 + Math.log10(hhRatio);
  const ph = (1 - blend) * DISSOLUTION_KH2PO4_NATIVE_PH + blend * rawHhPh;
  return Number(Math.max(1.8, Math.min(12.2, ph)).toFixed(2));
}

export function getDissolutionBalanceReadoutG(state: DissolutionState): number {
  const boatMass = state.boatOnPan ? DISSOLUTION_WEIGH_BOAT_TARE_G : 0;
  const raw = boatMass + state.saltWeighedG;
  if (state.balanceTared) {
    return Number(Math.max(0, state.saltWeighedG).toFixed(2));
  }
  return Number(raw.toFixed(2));
}

export function placeBoatOnDissolutionBalance(state: DissolutionState): DissolutionState {
  if (state.saltAddedToVessel) return state;
  return {
    ...state,
    bufferPrepActive: true,
    tactilePrepActive: true,
    boatOnPan: true,
    balanceTared: false,
  };
}

export function tareDissolutionBalance(state: DissolutionState): DissolutionState {
  if (!state.boatOnPan || state.saltAddedToVessel) return state;
  return {
    ...state,
    bufferPrepActive: true,
    tactilePrepActive: true,
    balanceTared: true,
    forgotTareError: false,
  };
}

export function openDissolutionSaltJarCap(state: DissolutionState): DissolutionState {
  return {
    ...state,
    jarCapOpen: true,
    bufferPrepActive: true,
    tactilePrepActive: true,
  };
}

export function scoopSaltIntoSpatula(
  state: DissolutionState,
  amountG = 1.05
): DissolutionState {
  if (state.saltAddedToVessel || !state.jarCapOpen) return state;
  return {
    ...state,
    bufferPrepActive: true,
    tactilePrepActive: true,
    spatulaSaltG: Number(Math.min(1.8, amountG).toFixed(2)),
  };
}

export function pourSaltFromSpatulaToBoat(
  state: DissolutionState,
  dropG: number
): DissolutionState {
  if (!state.boatOnPan || state.saltAddedToVessel) return state;
  const available = state.spatulaSaltG ?? 0;
  const delta = Math.max(0, Math.min(available, dropG));
  if (delta <= 0) return state;
  const nextSalt = Number(
    Math.min(DISSOLUTION_SALT_MAX_G, state.saltWeighedG + delta).toFixed(2)
  );
  const nextSpatula = Number(Math.max(0, available - delta).toFixed(2));
  return {
    ...state,
    bufferPrepActive: true,
    tactilePrepActive: true,
    saltWeighedG: nextSalt,
    spatulaSaltG: nextSpatula,
  };
}

export function returnSaltFromBoatToJar(
  state: DissolutionState,
  removeG = 0.25
): DissolutionState {
  if (state.saltAddedToVessel || state.saltWeighedG <= 0) return state;
  const nextSalt = Number(Math.max(0, state.saltWeighedG - removeG).toFixed(2));
  return {
    ...state,
    bufferPrepActive: true,
    tactilePrepActive: true,
    saltWeighedG: nextSalt,
    spatulaSaltG: 0,
  };
}

export function transferWeighedSaltBoatToBeaker(
  state: DissolutionState
): DissolutionState {
  if (!state.boatOnPan || state.saltWeighedG < 0.5 || state.saltAddedToVessel) {
    return state;
  }
  const skippedTare = !state.balanceTared;
  return {
    ...state,
    bufferPrepActive: true,
    tactilePrepActive: true,
    saltAddedToVessel: true,
    forgotTareError: skippedTare,
    spatulaSaltG: 0,
    bufferPh: DISSOLUTION_KH2PO4_NATIVE_PH,
    bufferPhVerified: false,
    dissolutionPct: 0,
  };
}

export function pourPrepWaterToBeakerStep(
  state: DissolutionState,
  dtSec: number,
  isExamMode = false
): DissolutionState {
  if (state.runStatus !== 'idle' || state.tabletDropped) return state;
  const clampedDt = Math.max(0, Math.min(0.25, dtSec));
  const curMl = state.solventVolumeMl;
  const rateMlPerSec = curMl >= 920 && curMl <= 1000 ? 110 : 320;
  const nextMl = Math.min(
    DISSOLUTION_PREP_FLASK_VOLUME_ML,
    Math.round((curMl + clampedDt * rateMlPerSec) * 10) / 10
  );
  const triggeredHazardNow =
    state.acidInVesselFirst && !state.waterOnAcidHazardTriggered && isExamMode;

  return {
    ...state,
    bufferPrepActive: true,
    tactilePrepActive: true,
    solventVolumeMl: nextMl,
    waterOnAcidHazardTriggered:
      state.waterOnAcidHazardTriggered || triggeredHazardNow,
    waterOnAcidVaporActive:
      state.waterOnAcidVaporActive || triggeredHazardNow,
    safetyHazardCount: triggeredHazardNow
      ? state.safetyHazardCount + 1
      : state.safetyHazardCount,
    lastHazardCode: triggeredHazardNow
      ? 'water_on_concentrated_acid'
      : state.lastHazardCode,
    acidInVesselFirst: state.acidInVesselFirst && nextMl < 250,
  };
}

export function dropStirBarIntoPrepBeaker(state: DissolutionState): DissolutionState {
  return {
    ...state,
    bufferPrepActive: true,
    tactilePrepActive: true,
    stirBarInBeaker: true,
  };
}

export function setPrepStirrerRpm(
  state: DissolutionState,
  rpm: number
): DissolutionState {
  return {
    ...state,
    bufferPrepActive: true,
    tactilePrepActive: true,
    stirRpm: Math.max(0, Math.min(600, Math.round(rpm))),
  };
}

export function advanceSaltDissolutionStep(
  state: DissolutionState,
  dtSec: number
): DissolutionState {
  const curPct = state.dissolutionPct ?? 0;
  if (curPct >= 100) return state;
  if (!state.stirBarInBeaker || (state.stirRpm ?? 0) < 120 || state.solventVolumeMl < 250) {
    return state;
  }
  const speedFactor = Math.min(1.8, (state.stirRpm ?? 0) / 300);
  const nextPct = Math.min(100, Math.round((curPct + dtSec * 36 * speedFactor) * 10) / 10);
  return {
    ...state,
    dissolutionPct: nextPct,
    bufferPh:
      (state.baseDropsAdded ?? 0) === 0 && (state.titrantAcidDropsAdded ?? 0) === 0
        ? DISSOLUTION_KH2PO4_NATIVE_PH
        : state.bufferPh,
  };
}

export function setPhElectrodeInBeaker(
  state: DissolutionState,
  inBeaker: boolean
): DissolutionState {
  const baseDrops = state.baseDropsAdded ?? 0;
  const acidDrops = state.titrantAcidDropsAdded ?? 0;
  const nextPh = computeHendersonHasselbalchBufferPh({
    saltMassG: state.saltWeighedG || DISSOLUTION_SALT_TARGET_G,
    baseDrops,
    acidDrops,
    acidChoice: state.acidChoice,
  });
  return {
    ...state,
    bufferPrepActive: true,
    tactilePrepActive: true,
    phProbeInBeaker: inBeaker,
    bufferPh: inBeaker ? nextPh : state.bufferPh,
  };
}

export function addBaseDropToPrepBeaker(
  state: DissolutionState,
  drops = 1
): DissolutionState {
  if (state.runStatus !== 'idle' || state.tabletDropped) return state;
  const nextBase = Math.max(
    0,
    Math.min(DISSOLUTION_BUFFER_MAX_DROPS, (state.baseDropsAdded ?? 0) + drops)
  );
  const nextPh = computeHendersonHasselbalchBufferPh({
    saltMassG: state.saltWeighedG || DISSOLUTION_SALT_TARGET_G,
    baseDrops: nextBase,
    acidDrops: state.titrantAcidDropsAdded ?? 0,
    acidChoice: state.acidChoice,
  });
  return {
    ...state,
    bufferPrepActive: true,
    tactilePrepActive: true,
    baseDropsAdded: nextBase,
    bufferPh: nextPh,
    bufferPhVerified: isBufferPhInSpec(nextPh) && (state.dissolutionPct ?? 0) >= 90,
  };
}

export function addRescueAcidDropToPrepBeaker(
  state: DissolutionState,
  acidChoice: DissolutionAcidChoice = state.acidChoice,
  drops = 1
): DissolutionState {
  if (state.runStatus !== 'idle' || state.tabletDropped) return state;
  const vesselIsDry = state.solventVolumeMl < 50 && state.mediaVolumeMl < 50;
  const nextAcid = Math.max(
    0,
    Math.min(DISSOLUTION_BUFFER_MAX_DROPS, (state.titrantAcidDropsAdded ?? 0) + drops)
  );
  const nextPh = vesselIsDry
    ? 1.5
    : computeHendersonHasselbalchBufferPh({
        saltMassG: state.saltWeighedG || DISSOLUTION_SALT_TARGET_G,
        baseDrops: state.baseDropsAdded ?? 0,
        acidDrops: nextAcid,
        acidChoice,
      });
  return {
    ...state,
    bufferPrepActive: true,
    tactilePrepActive: true,
    acidChoice,
    acidInVesselFirst: state.acidInVesselFirst || vesselIsDry,
    titrantAcidDropsAdded: nextAcid,
    acidDropsAdded: Math.min(DISSOLUTION_ACID_MAX_DROPS, state.acidDropsAdded + drops),
    bufferPh: nextPh,
    bufferPhVerified:
      !vesselIsDry && isBufferPhInSpec(nextPh) && (state.dissolutionPct ?? 0) >= 90,
  };
}

export function transferBufferToDissolutionVesselStep(
  state: DissolutionState,
  dtSec: number
): DissolutionState {
  if (state.runStatus !== 'idle' || state.tabletDropped) return state;
  const clampedDt = Math.max(0, Math.min(0.25, dtSec));
  const rateMlPerSec =
    state.mediaVolumeMl >= 845 && state.mediaVolumeMl <= 930 ? 95 : 310;
  const maxTransfer = Math.min(
    DISSOLUTION_MAX_VOLUME_ML,
    Math.max(DISSOLUTION_TARGET_VOLUME_ML, state.solventVolumeMl || DISSOLUTION_PREP_FLASK_VOLUME_ML)
  );
  const nextMl = Math.min(
    maxTransfer,
    Math.round((state.mediaVolumeMl + clampedDt * rateMlPerSec) * 10) / 10
  );
  return {
    ...state,
    mediaVolumeMl: nextMl,
  };
}

export function weighPhosphateSaltStep(
  state: DissolutionState,
  deltaG: number
): DissolutionState {
  if (state.saltAddedToVessel || state.runStatus !== 'idle') return state;
  const nextG = Math.max(
    0,
    Math.min(DISSOLUTION_SALT_MAX_G, Math.round((state.saltWeighedG + deltaG) * 100) / 100)
  );
  return {
    ...state,
    bufferPrepActive: true,
    saltWeighedG: nextG,
  };
}

export function transferSaltToPrepVessel(state: DissolutionState): DissolutionState {
  if (state.saltWeighedG < 0.5 || state.saltAddedToVessel) return state;
  const nextPh = computeBufferPh(
    true,
    state.solventVolumeMl,
    state.acidChoice,
    state.acidDropsAdded
  );
  return {
    ...state,
    bufferPrepActive: true,
    saltAddedToVessel: true,
    bufferPh: nextPh,
    bufferPhVerified: false,
  };
}

export function selectAcidReagent(
  state: DissolutionState,
  acidChoice: DissolutionAcidChoice
): DissolutionState {
  const nextPh = computeBufferPh(
    state.saltAddedToVessel,
    state.solventVolumeMl,
    acidChoice,
    state.acidDropsAdded
  );
  return {
    ...state,
    bufferPrepActive: true,
    acidChoice,
    bufferPh: state.acidDropsAdded > 0 ? nextPh : state.bufferPh,
    bufferPhVerified: false,
  };
}

/**
 * Adds concentrated acid (`HCl` or `H3PO4`) to the preparation vessel.
 * - If vessel is dry (`solventVolumeMl < 50 && mediaVolumeMl < 50`), marks `acidInVesselFirst = true`
 *   so pouring water directly onto it will trigger the realistic exothermic vapor hazard in Exam mode.
 */
export function addAcidDropToVessel(
  state: DissolutionState,
  acidChoice: DissolutionAcidChoice = state.acidChoice,
  drops = 1
): DissolutionState {
  if (state.runStatus !== 'idle' || state.tabletDropped) return state;
  const vesselIsDry = state.solventVolumeMl < 50 && state.mediaVolumeMl < 50;
  const nextDrops = Math.max(
    0,
    Math.min(DISSOLUTION_ACID_MAX_DROPS, state.acidDropsAdded + drops)
  );
  const nextPh = computeBufferPh(
    state.saltAddedToVessel,
    Math.max(state.solventVolumeMl, vesselIsDry ? 0 : state.mediaVolumeMl),
    acidChoice,
    nextDrops
  );
  return {
    ...state,
    bufferPrepActive: true,
    acidChoice,
    acidInVesselFirst: state.acidInVesselFirst || vesselIsDry,
    acidDropsAdded: nextDrops,
    bufferPh: vesselIsDry ? 1.5 : nextPh,
    bufferPhVerified: false,
  };
}

/**
 * Progressive purified-water / solvent pouring step in Pharmacopeial Bench Mode.
 * Detects adding water onto concentrated acid (`acidInVesselFirst`) and triggers the
 * realistic vapor/mist safety hazard when `isExamMode` is true.
 */
export function addSolventToPrepStep(
  state: DissolutionState,
  dtSec: number,
  isExamMode = false
): DissolutionState {
  if (state.runStatus !== 'idle' || state.tabletDropped) return state;
  const clampedDt = Math.max(0, Math.min(0.25, dtSec));
  const rateMlPerSec =
    state.solventVolumeMl >= 855 && state.solventVolumeMl <= 925 ? 95 : 300;
  const nextMl = Math.min(
    DISSOLUTION_MAX_VOLUME_ML,
    Math.round((state.solventVolumeMl + clampedDt * rateMlPerSec) * 10) / 10
  );

  const triggeredHazardNow =
    state.acidInVesselFirst && !state.waterOnAcidHazardTriggered && isExamMode;

  const nextPh = computeBufferPh(
    state.saltAddedToVessel,
    nextMl,
    state.acidChoice,
    state.acidDropsAdded
  );

  return {
    ...state,
    bufferPrepActive: true,
    solventVolumeMl: nextMl,
    mediaVolumeMl: nextMl,
    bufferPh: nextPh,
    bufferPhVerified: false,
    waterOnAcidHazardTriggered:
      state.waterOnAcidHazardTriggered || triggeredHazardNow,
    waterOnAcidVaporActive:
      state.waterOnAcidVaporActive || triggeredHazardNow,
    safetyHazardCount: triggeredHazardNow
      ? state.safetyHazardCount + 1
      : state.safetyHazardCount,
    lastHazardCode: triggeredHazardNow
      ? 'water_on_concentrated_acid'
      : state.lastHazardCode,
    acidInVesselFirst: state.acidInVesselFirst && nextMl < 250,
  };
}

export function clearAcidHazardVapor(state: DissolutionState): DissolutionState {
  if (!state.waterOnAcidVaporActive) return state;
  return {
    ...state,
    waterOnAcidVaporActive: false,
  };
}

export function verifyBufferPh(state: DissolutionState): DissolutionState {
  if (state.mediaVolumeMl < 100) return state;
  return {
    ...state,
    bufferPrepActive: true,
    bufferPhVerified: true,
  };
}

export function resetBufferPrep(state: DissolutionState): DissolutionState {
  if (state.runStatus === 'running') return state;
  return {
    ...state,
    bufferPrepActive: true,
    saltWeighedG: 0,
    saltAddedToVessel: false,
    solventVolumeMl: 0,
    mediaVolumeMl: 0,
    degasProgress: 0,
    degassed: false,
    acidInVesselFirst: false,
    acidDropsAdded: 0,
    bufferPh: DISSOLUTION_INITIAL_WATER_PH,
    bufferPhVerified: false,
    waterOnAcidVaporActive: false,
    boatOnPan: false,
    balanceTared: false,
    forgotTareError: false,
    jarCapOpen: false,
    spatulaSaltG: 0,
    stirBarInBeaker: false,
    stirRpm: 0,
    dissolutionPct: 0,
    phProbeInBeaker: false,
    baseDropsAdded: 0,
    titrantAcidDropsAdded: 0,
    degasserOn: false,
  };
}

export function placeDosageUnitOnBalance(state: DissolutionState): DissolutionState {
  const massMg = getExpectedDosageMassMg(state.dosageForm, state.formulationType);
  return {
    ...state,
    unitWeighedOnBalance: true,
    balanceReadingMg: massMg,
  };
}

export function recordDosageUnitToLog(
  state: DissolutionState,
  note = ''
): DissolutionState {
  if (!state.unitWeighedOnBalance || state.balanceReadingMg === null) return state;
  const idx = state.sampleLog.length + 1;
  const formLabelAr = state.dosageForm === 'capsule' ? 'كبسولة' : 'مضغوطة';
  const formLabelEn = state.dosageForm === 'capsule' ? 'Capsule' : 'Tablet';
  const entry: DissolutionSampleLogEntry = {
    id: `unit-${idx}-${state.dosageForm}`,
    dosageForm: state.dosageForm,
    labelAr: `${formLabelAr} · وحدة ${idx}`,
    labelEn: `${formLabelEn} · Unit ${idx}`,
    massMg: state.balanceReadingMg,
    recordedAt: new Date().toISOString().slice(11, 19),
  };
  return {
    ...state,
    sampleLog: [...state.sampleLog, entry],
    sampleLogNote: note.trim() ? note.trim() : state.sampleLogNote,
  };
}

export function updateSampleLogNote(
  state: DissolutionState,
  note: string
): DissolutionState {
  return {
    ...state,
    sampleLogNote: note,
  };
}

export function getDosageDropPrerequisites(state: DissolutionState): {
  tempOk: boolean;
  degasOk: boolean;
  weighedOk: boolean;
  loggedOk: boolean;
  allReady: boolean;
} {
  const tempOk = isBathTempInSpec(state.bathTempC);
  const degasOk = state.degassed;
  const weighedOk = state.unitWeighedOnBalance;
  const loggedOk = state.sampleLog.length > 0;
  return {
    tempOk,
    degasOk,
    weighedOk,
    loggedOk,
    allReady: tempOk && degasOk && weighedOk && loggedOk,
  };
}

export function dropTabletIntoVessel(
  state: DissolutionState,
  options?: { enforceChecks?: boolean }
): DissolutionState {
  if (state.tabletDropped || state.mediaVolumeMl < 200) return state;
  if (options?.enforceChecks) {
    const prereq = getDosageDropPrerequisites(state);
    if (!prereq.allReady) return state;
  }
  return {
    ...state,
    tabletDropped: true,
  };
}

export function lowerPaddleHead(state: DissolutionState): DissolutionState {
  if (state.paddleLowered) return state;
  // For Apparatus 1 Basket, capsule/tablet must be placed inside the basket first
  if (state.apparatus === 'basket' && !state.tabletDropped) return state;
  return {
    ...state,
    paddleLowered: true,
  };
}

/**
 * Cumulative upward syringe plunger drag at 30 min (mobile-friendly ~70px full stroke).
 */
export function pullSamplingSyringeByDeltaPct(
  state: DissolutionState,
  deltaPct: number
): DissolutionState {
  if (state.runStatus !== 'complete') return state;
  const nextPct = Math.max(
    0,
    Math.min(100, Math.round(state.syringeFillPct + deltaPct))
  );
  return {
    ...state,
    syringeFillPct: nextPct,
    sampleWithdrawn: state.sampleWithdrawn || nextPct >= 80,
  };
}

// ================= POST-DISSOLUTION ANALYTICAL ROUTING & QUANTIFICATION =================

export function selectAnalyticalInstrument(
  state: DissolutionState,
  analyzer: DissolutionAnalyzerId
): DissolutionState {
  // Real compendial mistake physics: UV-Vis cannot directly quantify Multi-API due to spectral overlap!
  if (analyzer === 'uv_vis' && state.formulationType === 'multi_api') {
    return {
      ...state,
      selectedAnalyzer: null,
      uvOverlapWarningShown: true,
    };
  }

  return {
    ...state,
    selectedAnalyzer: analyzer,
    uvOverlapWarningShown:
      analyzer === 'hplc' ? false : state.uvOverlapWarningShown,
  };
}

export function wipeQuartzCuvette(state: DissolutionState): DissolutionState {
  return {
    ...state,
    uvCuvetteWiped: true,
  };
}

export function insertAndZeroUvBlank(state: DissolutionState): DissolutionState {
  if (state.selectedAnalyzer !== 'uv_vis') return state;
  return {
    ...state,
    uvBlankInserted: true,
    uvBlankZeroed: true,
  };
}

/**
 * Computes true Beer-Lambert Absorbance of the primary API at 30 min
 * plus any unzeroed baseline offset or unwiped fingerprint scattering error.
 */
export function computeSampleUvAbsorbance(
  state: DissolutionState,
  trueReleasePct: number
): {
  measuredAbs: number;
  apparentReleasePct: number;
  fingerprintError: boolean;
  unzeroedError: boolean;
} {
  const formulation = getFormulationProfile(
    state.dosageForm,
    state.formulationType
  );
  const api = formulation.apis[0];
  const baseAbs = (trueReleasePct / 100) * api.idealAbsAt100Pct;
  const fingerprintBias = state.uvCuvetteWiped ? 0 : UV_FINGERPRINT_ABS_ERROR;
  const blankBias = state.uvBlankZeroed ? 0 : 0.064;
  const measuredAbs = Number((baseAbs + fingerprintBias + blankBias).toFixed(3));
  const apparentReleasePct = Number(
    Math.min(118.5, (measuredAbs / api.idealAbsAt100Pct) * 100).toFixed(1)
  );
  return {
    measuredAbs,
    apparentReleasePct,
    fingerprintError: !state.uvCuvetteWiped,
    unzeroedError: !state.uvBlankZeroed,
  };
}

export function insertAndReadUvSample(state: DissolutionState): DissolutionState {
  if (state.selectedAnalyzer !== 'uv_vis') return state;
  const trueProfile = generateDissolutionProfile(state);
  const trueRelease30 = trueProfile[trueProfile.length - 1]?.pctReleased ?? 0;
  const { measuredAbs, fingerprintError } = computeSampleUvAbsorbance(
    state,
    trueRelease30
  );
  return {
    ...state,
    uvSampleInserted: true,
    uvMeasuredWithSmudge: fingerprintError,
    uvMeasuredAbs: measuredAbs,
  };
}

export function transferAliquotToHplcVial(
  state: DissolutionState
): DissolutionState {
  if (state.selectedAnalyzer !== 'hplc') return state;
  return {
    ...state,
    hplcVialFilled: true,
  };
}

export function loadHplcVialIntoAutosampler(
  state: DissolutionState
): DissolutionState {
  if (state.selectedAnalyzer !== 'hplc' || !state.hplcVialFilled) return state;
  return {
    ...state,
    hplcVialInAutosampler: true,
  };
}

export function advanceHplcSeparationProgress(
  state: DissolutionState,
  progressPct: number
): DissolutionState {
  if (state.selectedAnalyzer !== 'hplc' || !state.hplcVialInAutosampler) {
    return state;
  }
  const clamped = Math.max(0, Math.min(100, Math.round(progressPct)));
  return {
    ...state,
    hplcProgressPct: clamped,
    hplcRunStatus: clamped >= 100 ? 'complete' : 'running',
  };
}

export function isQuantificationComplete(state: DissolutionState): boolean {
  if (state.selectedAnalyzer === 'uv_vis') {
    return state.uvSampleInserted && state.uvMeasuredAbs !== null;
  }
  if (state.selectedAnalyzer === 'hplc') {
    return state.hplcRunStatus === 'complete';
  }
  return false;
}

// ================= SPEC CHECKS =================

export function isMediaVolumeInSpec(volumeMl: number): boolean {
  return (
    Math.abs(volumeMl - DISSOLUTION_TARGET_VOLUME_ML) <=
    DISSOLUTION_VOLUME_TOLERANCE_ML
  );
}

export function isBathTempInSpec(tempC: number): boolean {
  return (
    Math.abs(tempC - DISSOLUTION_TARGET_TEMP_C) <= DISSOLUTION_TEMP_TOLERANCE_C
  );
}

export function isPaddleRpmInSpec(
  rpm: number,
  apparatus: DissolutionApparatusId = 'paddle'
): boolean {
  const target = getTargetRpmForApparatus(apparatus);
  return Math.abs(rpm - target) <= DISSOLUTION_RPM_TOLERANCE;
}

export function isScene1Ready(state: DissolutionState): boolean {
  return state.mediaVolumeMl >= 450;
}

export interface DissolutionProfilePoint {
  timeMin: number;
  pctReleased: number;
  pctReleasedApi2?: number;
  targetPct: number;
}

export type DissolutionFaultCode =
  | 'not_degassed'
  | 'temp_low'
  | 'temp_high'
  | 'rpm_low'
  | 'rpm_high'
  | 'volume_off'
  | 'not_sampled'
  | 'capsule_floating_paddle'
  | 'uv_not_wiped'
  | 'uv_not_zeroed'
  | 'not_quantified'
  | 'buffer_ph_off'
  | 'water_on_concentrated_acid';

export interface DissolutionEvaluation {
  passed: boolean;
  uspStage1Pass: boolean;
  /** True when the 30-min dissolved % criterion alone (≥ Q + 5% = 85%) is met for every API */
  releasePctInSpec: boolean;
  /** True when no water-on-concentrated-acid safety violation occurred */
  safetyPassed: boolean;
  accuracyScore: number; // 0..100
  releaseAt30MinPct: number;
  releaseApi2At30MinPct: number | null;
  profile: DissolutionProfilePoint[];
  volumeInSpec: boolean;
  tempInSpec: boolean;
  rpmInSpec: boolean;
  targetRpm: number;
  degassed: boolean;
  sampleWithdrawn: boolean;
  sampledVolumeMl: number;
  apparatusAppropriate: boolean;
  capsuleFloatingWarning: boolean;
  routingOptimal: boolean;
  routingValid: boolean;
  hplcSingleApiAdvisory: boolean;
  quantificationComplete: boolean;
  uvFingerprintError: boolean;
  uvUnzeroedError: boolean;
  measuredAbs: number | null;
  bufferPh: number;
  bufferPhInSpec: boolean;
  bufferPhVerified: boolean;
  waterOnAcidHazardTriggered: boolean;
  safetyHazardCount: number;
  unitWeighedOnBalance: boolean;
  sampleLogCount: number;
  faults: DissolutionFaultCode[];
  primaryFault: DissolutionFaultCode | null;
}

const PROFILE_TIMEPOINTS_MIN = [0, 2, 5, 10, 15, 20, 25, 30] as const;

function computeKineticMultipliers(state: DissolutionState): {
  kFactor: number;
  plateauPct: number;
  erraticJitter: boolean;
} {
  let kFactor = 1.0;
  let plateau = 100;
  let erraticJitter = false;

  // 1. Dissolved air micro-bubbles adhere to dosage surface -> hydrophobic shielding & erratic slow release (<80%)
  if (!state.degassed) {
    kFactor *= 0.45;
    plateau = 86;
    erraticJitter = true;
  }

  // 2. Floating capsule in Apparatus 2 Paddle without a sinker causes erratic incomplete wetting
  if (isCapsuleFloatingInPaddle(state)) {
    kFactor *= 0.62;
    plateau = Math.min(plateau, 83);
    erraticJitter = true;
  }

  // 3. Temperature effect (Arrhenius diffusivity & API solubility in pH 5.8 buffer)
  const tempDiff = state.bathTempC - DISSOLUTION_TARGET_TEMP_C;
  if (tempDiff < -0.5) {
    const factor = Math.max(0.38, 1 + tempDiff * 0.11);
    kFactor *= factor;
  } else if (tempDiff > 0.5) {
    const factor = Math.min(2.1, 1 + tempDiff * 0.16);
    kFactor *= factor;
  }

  // 4. Hydrodynamic boundary layer (Apparatus-specific target RPM)
  const targetRpm = getTargetRpmForApparatus(state.apparatus);
  const rpmRatio = state.rpm / targetRpm;
  if (state.rpm < targetRpm - DISSOLUTION_RPM_TOLERANCE) {
    kFactor *= Math.pow(rpmRatio, 0.85);
  } else if (state.rpm > targetRpm + DISSOLUTION_RPM_TOLERANCE) {
    kFactor *= Math.pow(rpmRatio, 0.78);
  }

  // 5. Sink condition volume effect
  if (state.mediaVolumeMl < 800) {
    kFactor *= Math.max(0.7, state.mediaVolumeMl / DISSOLUTION_TARGET_VOLUME_ML);
  }

  return { kFactor, plateauPct: plateau, erraticJitter };
}

export function generateDissolutionProfile(
  state: DissolutionState
): DissolutionProfilePoint[] {
  const formulation = getFormulationProfile(
    state.dosageForm,
    state.formulationType
  );
  const api1 = formulation.apis[0];
  const api2 = formulation.apis[1];
  const { kFactor, plateauPct, erraticJitter } = computeKineticMultipliers(state);

  return PROFILE_TIMEPOINTS_MIN.map((t, idx) => {
    const targetRaw = t === 0 ? 0 : 100 * (1 - Math.exp(-api1.idealKPerMin * t));
    let actual1 =
      t === 0 ? 0 : plateauPct * (1 - Math.exp(-api1.idealKPerMin * kFactor * t));

    if (erraticJitter && t > 0) {
      const wobble = idx % 2 === 0 ? -2.4 : 1.6;
      actual1 = Math.max(0, Math.min(99.5, actual1 + wobble));
    }

    let pctReleasedApi2: number | undefined;
    if (api2) {
      let actual2 =
        t === 0 ? 0 : plateauPct * (1 - Math.exp(-api2.idealKPerMin * kFactor * t));
      if (erraticJitter && t > 0) {
        const wobble2 = idx % 2 === 0 ? -1.8 : 1.2;
        actual2 = Math.max(0, Math.min(99.5, actual2 + wobble2));
      }
      pctReleasedApi2 = Number(Math.max(0, Math.min(99.8, actual2)).toFixed(1));
    }

    return {
      timeMin: t,
      pctReleased: Number(Math.max(0, Math.min(99.8, actual1)).toFixed(1)),
      ...(pctReleasedApi2 !== undefined ? { pctReleasedApi2 } : {}),
      targetPct: Number(Math.max(0, Math.min(99.8, targetRaw)).toFixed(1)),
    };
  });
}

/**
 * Generates overlapping UV-Vis absorbance spectra (200–340 nm) for the Mistake Physics
 * diagram when a user tries to use UV-Vis on a Multi-API combination.
 */
export function generateOverlappingUvSpectra(
  state: DissolutionState
): Array<{ nm: number; api1Abs: number; api2Abs: number; combinedAbs: number }> {
  const formulation = getFormulationProfile(
    state.dosageForm,
    state.formulationType
  );
  const api1 = formulation.apis[0];
  const api2 = formulation.apis[1] ?? {
    lambdaMaxNm: 273,
    idealAbsAt100Pct: 0.35,
  };
  const points: Array<{
    nm: number;
    api1Abs: number;
    api2Abs: number;
    combinedAbs: number;
  }> = [];

  for (let nm = 200; nm <= 340; nm += 4) {
    const a1 =
      api1.idealAbsAt100Pct *
      Math.exp(-Math.pow((nm - api1.lambdaMaxNm) / 21, 2));
    const a2 =
      api2.idealAbsAt100Pct *
      Math.exp(-Math.pow((nm - api2.lambdaMaxNm) / 22, 2));
    points.push({
      nm,
      api1Abs: Number(a1.toFixed(3)),
      api2Abs: Number(a2.toFixed(3)),
      combinedAbs: Number((a1 + a2).toFixed(3)),
    });
  }
  return points;
}

/**
 * Generates an analytical HPLC chromatogram (0–8 min) cleanly resolving 1 or 2 API peaks
 * scaled proportionally to each API's 30-min dissolved release percentage.
 */
export function generateDissolutionChromatogram(
  state: DissolutionState,
  evaluation: Pick<DissolutionEvaluation, 'releaseAt30MinPct' | 'releaseApi2At30MinPct'>
): Array<{ timeMin: number; signalMau: number }> {
  const formulation = getFormulationProfile(
    state.dosageForm,
    state.formulationType
  );
  const api1 = formulation.apis[0];
  const api2 = formulation.apis[1];
  const h1 = (evaluation.releaseAt30MinPct / 100) * 86;
  const h2 =
    api2 && evaluation.releaseApi2At30MinPct !== null
      ? (evaluation.releaseApi2At30MinPct / 100) * 68
      : 0;

  const points: Array<{ timeMin: number; signalMau: number }> = [];
  for (let i = 0; i <= 80; i++) {
    const t = Number((i * 0.1).toFixed(1));
    const peak1 = h1 * Math.exp(-Math.pow((t - api1.retentionTimeMin) / 0.24, 2));
    const peak2 = api2
      ? h2 * Math.exp(-Math.pow((t - api2.retentionTimeMin) / 0.26, 2))
      : 0;
    const baseline = 1.5 + Math.sin(t * 2.1) * 0.35;
    points.push({
      timeMin: t,
      signalMau: Number((baseline + peak1 + peak2).toFixed(2)),
    });
  }
  return points;
}

/**
 * Evaluates the complete USP <711> Apparatus 1 (Basket) / Apparatus 2 (Paddle)
 * dissolution + post-dissolution UV-Vis / HPLC analytical workflow.
 */
export function evaluateDissolutionRun(
  state: DissolutionState
): DissolutionEvaluation {
  const formulation = getFormulationProfile(
    state.dosageForm,
    state.formulationType
  );
  const profile = generateDissolutionProfile(state);
  const lastPt = profile[profile.length - 1];
  const trueRelease1 = lastPt?.pctReleased ?? 0;
  const releaseApi2At30MinPct =
    lastPt?.pctReleasedApi2 !== undefined ? lastPt.pctReleasedApi2 : null;

  const targetRpm = getTargetRpmForApparatus(state.apparatus);
  const volumeInSpec = isMediaVolumeInSpec(state.mediaVolumeMl);
  const tempInSpec = isBathTempInSpec(state.bathTempC);
  const rpmInSpec = isPaddleRpmInSpec(state.rpm, state.apparatus);
  const sampledVolumeMl = Number(
    ((state.syringeFillPct / 100) * DISSOLUTION_SAMPLE_TARGET_ML).toFixed(1)
  );

  const capsuleFloatingWarning = isCapsuleFloatingInPaddle(state);
  const apparatusAppropriate = !capsuleFloatingWarning;

  const quantificationComplete = isQuantificationComplete(state);
  const routingValid =
    state.selectedAnalyzer === 'hplc' ||
    (state.selectedAnalyzer === 'uv_vis' &&
      state.formulationType === 'single_api');
  const routingOptimal =
    state.selectedAnalyzer === formulation.recommendedAnalyzer;
  const hplcSingleApiAdvisory =
    state.selectedAnalyzer === 'hplc' && state.formulationType === 'single_api';

  const uvFingerprintError =
    state.selectedAnalyzer === 'uv_vis' &&
    state.uvSampleInserted &&
    state.uvMeasuredWithSmudge;
  const uvUnzeroedError =
    state.selectedAnalyzer === 'uv_vis' &&
    state.uvSampleInserted &&
    !state.uvBlankZeroed;

  // If UV-Vis measured with fingerprint smudge or unzeroed blank, apparent reported release is biased upward
  let reportedRelease1 = trueRelease1;
  if (state.selectedAnalyzer === 'uv_vis' && state.uvSampleInserted) {
    const uvCalc = computeSampleUvAbsorbance(state, trueRelease1);
    reportedRelease1 = uvCalc.apparentReleasePct;
  }

  const faults: DissolutionFaultCode[] = [];
  if (!state.degassed) faults.push('not_degassed');
  if (capsuleFloatingWarning) faults.push('capsule_floating_paddle');
  if (state.bathTempC < DISSOLUTION_TARGET_TEMP_C - DISSOLUTION_TEMP_TOLERANCE_C) {
    faults.push('temp_low');
  } else if (
    state.bathTempC > DISSOLUTION_TARGET_TEMP_C + DISSOLUTION_TEMP_TOLERANCE_C
  ) {
    faults.push('temp_high');
  }
  if (state.rpm < targetRpm - DISSOLUTION_RPM_TOLERANCE) {
    faults.push('rpm_low');
  } else if (state.rpm > targetRpm + DISSOLUTION_RPM_TOLERANCE) {
    faults.push('rpm_high');
  }
  if (!volumeInSpec) faults.push('volume_off');
  if (!state.sampleWithdrawn) faults.push('not_sampled');
  if (!quantificationComplete) faults.push('not_quantified');
  if (uvFingerprintError) faults.push('uv_not_wiped');
  if (uvUnzeroedError) faults.push('uv_not_zeroed');

  const bufferPhInSpec = isBufferPhInSpec(state.bufferPh);
  if (state.waterOnAcidHazardTriggered) {
    faults.push('water_on_concentrated_acid');
  }
  if (state.bufferPrepActive && !bufferPhInSpec) {
    faults.push('buffer_ph_off');
  }

  const bothApisMeetStage1 =
    trueRelease1 >= DISSOLUTION_USP_STAGE1_MIN_PCT &&
    (releaseApi2At30MinPct === null ||
      releaseApi2At30MinPct >= DISSOLUTION_USP_STAGE1_MIN_PCT);

  const uspStage1Pass =
    bothApisMeetStage1 &&
    state.degassed &&
    apparatusAppropriate &&
    tempInSpec &&
    rpmInSpec &&
    volumeInSpec &&
    state.runStatus === 'complete' &&
    state.sampleWithdrawn &&
    quantificationComplete &&
    routingValid &&
    !uvFingerprintError &&
    !uvUnzeroedError &&
    !state.waterOnAcidHazardTriggered &&
    (!state.bufferPrepActive || bufferPhInSpec);

  // Deterministic 0..100% accuracy scoring
  let score = 100;
  if (!volumeInSpec) {
    const volDelta = Math.abs(state.mediaVolumeMl - DISSOLUTION_TARGET_VOLUME_ML);
    score -= Math.min(20, Math.max(10, Math.round(volDelta / 15)));
  }
  if (!state.degassed) score -= 28;
  if (capsuleFloatingWarning) score -= 20;
  if (!tempInSpec) {
    const tempErr = Math.abs(state.bathTempC - DISSOLUTION_TARGET_TEMP_C);
    score -= tempErr >= 2.0 ? 25 : 14;
  }
  if (!rpmInSpec) {
    const rpmErr = Math.abs(state.rpm - targetRpm);
    score -= rpmErr >= 15 ? 25 : 14;
  }
  if (!state.sampleWithdrawn) score -= 15;
  if (state.runStatus !== 'complete') score -= 20;
  if (!quantificationComplete) score -= 18;
  if (uvFingerprintError) score -= 16;
  if (uvUnzeroedError) score -= 14;
  if (state.waterOnAcidHazardTriggered) score -= 25;
  if (state.bufferPrepActive && !bufferPhInSpec) score -= 12;

  const accuracyScore = Math.max(0, Math.min(100, Math.round(score)));
  const primaryFault = faults[0] ?? null;
  const passed = uspStage1Pass && accuracyScore >= 85;

  return {
    passed,
    uspStage1Pass,
    releasePctInSpec: bothApisMeetStage1,
    safetyPassed: !state.waterOnAcidHazardTriggered,
    accuracyScore,
    releaseAt30MinPct: reportedRelease1,
    releaseApi2At30MinPct,
    profile,
    volumeInSpec,
    tempInSpec,
    rpmInSpec,
    targetRpm,
    degassed: state.degassed,
    sampleWithdrawn: state.sampleWithdrawn,
    sampledVolumeMl,
    apparatusAppropriate,
    capsuleFloatingWarning,
    routingOptimal,
    routingValid,
    hplcSingleApiAdvisory,
    quantificationComplete,
    uvFingerprintError,
    uvUnzeroedError,
    measuredAbs: state.uvMeasuredAbs,
    bufferPh: state.bufferPh,
    bufferPhInSpec,
    bufferPhVerified: state.bufferPhVerified,
    waterOnAcidHazardTriggered: state.waterOnAcidHazardTriggered,
    safetyHazardCount: state.safetyHazardCount,
    unitWeighedOnBalance: state.unitWeighedOnBalance,
    sampleLogCount: state.sampleLog.length,
    faults,
    primaryFault,
  };
}

export interface DissolutionLabPadStep {
  id:
    | 'pour_media'
    | 'degas_media'
    | 'set_temp'
    | 'set_rpm'
    | 'drop_and_run'
    | 'pull_aliquot'
    | 'quantify_sample'
    | 'review_usp';
  scene: DissolutionSceneId;
  done: boolean;
}

export function buildDissolutionLabPadChecklist(
  state: DissolutionState,
  viewedProfile: boolean
): {
  steps: DissolutionLabPadStep[];
  completedCount: number;
  progressPct: number;
} {
  const steps: DissolutionLabPadStep[] = [
    {
      id: 'pour_media',
      scene: 'media',
      done: isMediaVolumeInSpec(state.mediaVolumeMl),
    },
    { id: 'degas_media', scene: 'media', done: state.degassed },
    { id: 'set_temp', scene: 'media', done: isBathTempInSpec(state.bathTempC) },
    {
      id: 'set_rpm',
      scene: 'paddle',
      done: isPaddleRpmInSpec(state.rpm, state.apparatus),
    },
    {
      id: 'drop_and_run',
      scene: 'paddle',
      done:
        state.tabletDropped &&
        state.paddleLowered &&
        state.runStatus === 'complete',
    },
    { id: 'pull_aliquot', scene: 'paddle', done: state.sampleWithdrawn },
    {
      id: 'quantify_sample',
      scene: 'quantify',
      done: isQuantificationComplete(state),
    },
    {
      id: 'review_usp',
      scene: 'profile',
      done:
        viewedProfile &&
        state.runStatus === 'complete' &&
        isQuantificationComplete(state),
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;
  return {
    steps,
    completedCount,
    progressPct: Math.round((completedCount / steps.length) * 100),
  };
}

export type DissolutionTheoryNoteId =
  | 'apparatus_1_vs_2'
  | 'deaeration_physics'
  | 'beer_lambert_vs_hplc'
  | 'usp_711_criteria';

export function getUnlockedDissolutionTheoryNotes(
  state: DissolutionState
): DissolutionTheoryNoteId[] {
  const notes: DissolutionTheoryNoteId[] = [
    'apparatus_1_vs_2',
    'deaeration_physics',
  ];
  if (state.runStatus === 'complete' || state.sampleWithdrawn || state.selectedAnalyzer !== null) {
    notes.push('beer_lambert_vs_hplc');
  }
  if (isQuantificationComplete(state) || state.sampleWithdrawn) {
    notes.push('usp_711_criteria');
  }
  return notes;
}

export type DissolutionBackAction =
  | { type: 'close_result' }
  | { type: 'close_labpad' }
  | { type: 'prev_scene'; target: DissolutionSceneId }
  | { type: 'exit_to_dashboard' };

export function resolveDissolutionBackAction(ctx: {
  showResult: boolean;
  labPadOpen: boolean;
  activeScene: DissolutionSceneId;
}): DissolutionBackAction {
  if (ctx.showResult) return { type: 'close_result' };
  if (ctx.labPadOpen) return { type: 'close_labpad' };
  if (ctx.activeScene === 'profile') return { type: 'prev_scene', target: 'quantify' };
  if (ctx.activeScene === 'quantify') return { type: 'prev_scene', target: 'paddle' };
  if (ctx.activeScene === 'paddle') return { type: 'prev_scene', target: 'media' };
  return { type: 'exit_to_dashboard' };
}

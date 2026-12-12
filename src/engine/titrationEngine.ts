/**
 * Pure Chemistry & Physics Engine for Acid-Base Volumetric Titration Simulator.
 * Supports dual-direction strong-acid / strong-base titrations (HCl <-> NaOH),
 * exact water-autoprotolysis pH calculation, three compendial indicators
 * (Phenolphthalein, Bromothymol Blue, Methyl Orange) with localized swirl
 * physics, 0.05 mL burette precision, and endpoint evaluation.
 *
 * 100% Brand-Neutral — zero manufacturer names or model numbers.
 */

export type TitrationDirection = 'acid-in-flask' | 'base-in-flask';

export type TitrationIndicatorId =
  | 'none'
  | 'phenolphthalein'
  | 'bromothymol_blue'
  | 'methyl_orange';

export type TitrationColorStateId =
  | 'colorless'
  | 'faint_pink'
  | 'deep_magenta'
  | 'yellow'
  | 'emerald_green'
  | 'deep_blue'
  | 'red'
  | 'orange_peach';

export type TitrationOutcomeCode =
  | 'no_indicator'
  | 'no_titrant'
  | 'exact_endpoint'
  | 'under_titrated'
  | 'overshot';

export const TITRATION_ANALYTE_VOLUME_ML = 25.0;
export const TITRATION_TITRANT_MOLARITY = 0.1; // 0.100 M NaOH or HCl
export const TITRATION_BURETTE_MAX_ML = 50.0;
export const TITRATION_SINGLE_DROP_ML = 0.05;
export const TITRATION_NEAR_EQ_WINDOW_ML = 1.5;
export const TITRATION_PASS_TOLERANCE_ML = 0.2;
export const TITRATION_MIN_INDICATOR_DROPS = 2;
export const TITRATION_MAX_INDICATOR_DROPS = 5;

const KW = 1e-14;

export interface IndicatorSpec {
  id: Exclude<TitrationIndicatorId, 'none'>;
  pHLow: number;
  pHHigh: number;
  midPh: number;
  bottleCapHex: string;
  acidicHex: string;
  endpointHex: string;
  basicHex: string;
}

export const INDICATOR_SPECS: Record<
  Exclude<TitrationIndicatorId, 'none'>,
  IndicatorSpec
> = {
  phenolphthalein: {
    id: 'phenolphthalein',
    pHLow: 8.2,
    pHHigh: 10.0,
    midPh: 9.1,
    bottleCapHex: '#EC4899',
    acidicHex: '#F8FAFC',
    endpointHex: '#F9A8D4',
    basicHex: '#DB2777',
  },
  bromothymol_blue: {
    id: 'bromothymol_blue',
    pHLow: 6.0,
    pHHigh: 7.6,
    midPh: 6.8,
    bottleCapHex: '#2563EB',
    acidicHex: '#FACC15',
    endpointHex: '#10B981',
    basicHex: '#2563EB',
  },
  methyl_orange: {
    id: 'methyl_orange',
    pHLow: 3.1,
    pHHigh: 4.4,
    midPh: 3.75,
    bottleCapHex: '#F97316',
    acidicHex: '#EF4444',
    endpointHex: '#FB923C',
    basicHex: '#FACC15',
  },
};

export interface TitrationState {
  direction: TitrationDirection;
  /** True equivalence volume in mL (randomized in 20.00..30.00 mL, 0.25 mL steps) */
  equivalenceVolumeMl: number;
  /** True unknown analyte molarity in flask = (0.100 * V_eq) / 25.0 */
  trueUnknownMolarity: number;
  /** Selected indicator bottle */
  selectedIndicator: TitrationIndicatorId;
  /** Indicator actually dispensed into the flask (first added indicator locks for the run) */
  flaskIndicator: TitrationIndicatorId;
  /** Total indicator drops added to the flask */
  indicatorDrops: number;
  /** Titrant dispensed from 50.00 mL burette (quantized to 0.05 mL) */
  volumeDispensedMl: number;
  /** Localized swirl intensity (0..1), boosted on drops and decayed by time or manual flask swirling */
  swirlIntensity: number;
  /** Count of manual flask swirls performed by user */
  manualSwirlCount: number;
  /** Timestamp/counter incremented on each drop to drive drop visuals */
  dropCount: number;
  /** Whether the user has recorded the endpoint for this run */
  endpointRecorded: boolean;
}

/**
 * Generates a realistic randomized equivalence volume between 20.00 and 30.00 mL
 * in crisp 0.25 mL increments (exact multiples of 0.05 mL single drops).
 */
export function pickRandomEquivalenceVolumeMl(rng: () => number = Math.random): number {
  const steps = Math.floor(rng() * 41); // 0..40 -> 20.00..30.00 in 0.25 steps
  return Number((20.0 + steps * 0.25).toFixed(2));
}

export function roundToDropPrecision(volumeMl: number): number {
  const clamped = Math.max(0, Math.min(TITRATION_BURETTE_MAX_ML, volumeMl));
  return Number((Math.round(clamped / TITRATION_SINGLE_DROP_ML) * TITRATION_SINGLE_DROP_ML).toFixed(2));
}

export function createInitialTitrationState(
  direction: TitrationDirection = 'acid-in-flask',
  equivalenceVolumeMl?: number
): TitrationState {
  const vEq =
    typeof equivalenceVolumeMl === 'number'
      ? roundToDropPrecision(Math.max(15.0, Math.min(35.0, equivalenceVolumeMl)))
      : pickRandomEquivalenceVolumeMl();
  const trueMolarity = Number(
    ((TITRATION_TITRANT_MOLARITY * vEq) / TITRATION_ANALYTE_VOLUME_ML).toFixed(4)
  );
  return {
    direction,
    equivalenceVolumeMl: vEq,
    trueUnknownMolarity: trueMolarity,
    selectedIndicator: 'phenolphthalein',
    flaskIndicator: 'none',
    indicatorDrops: 0,
    volumeDispensedMl: 0,
    swirlIntensity: 0,
    manualSwirlCount: 0,
    dropCount: 0,
    endpointRecorded: false,
  };
}

/**
 * Computes exact strong-acid / strong-base pH using charge balance with water
 * autoprotolysis (Kw = 1e-14).
 * - acid-in-flask: 25.0 mL HCl (C_u) + V_t mL 0.100 M NaOH -> pH rises ~1 -> 7 -> ~13
 * - base-in-flask: 25.0 mL NaOH (C_u) + V_t mL 0.100 M HCl -> pH drops ~13 -> 7 -> ~1
 */
export function computeTitrationPh(
  direction: TitrationDirection,
  equivalenceVolumeMl: number,
  volumeDispensedMl: number
): number {
  const cUnknown =
    (TITRATION_TITRANT_MOLARITY * equivalenceVolumeMl) /
    TITRATION_ANALYTE_VOLUME_ML;
  const totalVol = TITRATION_ANALYTE_VOLUME_ML + Math.max(0, volumeDispensedMl);
  // Excess analyte concentration (positive before equivalence, negative after)
  const excessAnalyte =
    (cUnknown * TITRATION_ANALYTE_VOLUME_ML -
      TITRATION_TITRANT_MOLARITY * Math.max(0, volumeDispensedMl)) /
    totalVol;

  if (direction === 'acid-in-flask') {
    // excessAnalyte = [H+] - [OH-]
    const hPlus = (excessAnalyte + Math.sqrt(excessAnalyte * excessAnalyte + 4 * KW)) / 2;
    const ph = -Math.log10(Math.max(1e-14, hPlus));
    return Number(Math.max(0.5, Math.min(13.5, ph)).toFixed(2));
  } else {
    // excessAnalyte = [OH-] - [H+]
    const ohMinus = (excessAnalyte + Math.sqrt(excessAnalyte * excessAnalyte + 4 * KW)) / 2;
    const pOH = -Math.log10(Math.max(1e-14, ohMinus));
    const ph = 14 - pOH;
    return Number(Math.max(0.5, Math.min(13.5, ph)).toFixed(2));
  }
}

export interface FlaskSolutionAppearance {
  /** Primary bulk RGBA fill color of the flask solution */
  bulkFillRgba: string;
  /** Subtle deeper meniscus/rim shade */
  surfaceFillRgba: string;
  /** Localized swirl plume color when a drop hits the solution */
  swirlFillRgba: string;
  /** Secondary wispy accent for the swirl */
  swirlStrokeRgba: string;
  /** Canonical semantic color label ID */
  colorStateId: TitrationColorStateId;
  /** Whether the flask has active indicator molecules */
  hasIndicator: boolean;
}

function lerp(a: number, b: number, t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return a + (b - a) * c;
}

function lerpRgba(
  c1: [number, number, number, number],
  c2: [number, number, number, number],
  t: number
): string {
  const r = Math.round(lerp(c1[0], c2[0], t));
  const g = Math.round(lerp(c1[1], c2[1], t));
  const b = Math.round(lerp(c1[2], c2[2], t));
  const a = Number(lerp(c1[3], c2[3], t).toFixed(3));
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

/**
 * Computes exact, smooth bulk color + localized swirl color for any indicator
 * and titration direction at the current solution pH.
 */
export function getFlaskSolutionAppearance(
  indicator: TitrationIndicatorId,
  indicatorDrops: number,
  ph: number,
  direction: TitrationDirection
): FlaskSolutionAppearance {
  const clearFill = 'rgba(226, 240, 252, 0.34)';
  const clearSurface = 'rgba(241, 248, 255, 0.52)';

  if (indicator === 'none' || indicatorDrops <= 0) {
    return {
      bulkFillRgba: clearFill,
      surfaceFillRgba: clearSurface,
      swirlFillRgba: 'rgba(255, 255, 255, 0.55)',
      swirlStrokeRgba: 'rgba(186, 230, 253, 0.45)',
      colorStateId: 'colorless',
      hasIndicator: false,
    };
  }

  // Slight visual dilution factor if only 1 drop was added vs 2-3 drops
  const dropStrength = indicatorDrops === 1 ? 0.72 : 1.0;

  if (indicator === 'phenolphthalein') {
    // Acidic/Neutral (< 8.1): Colorless
    // Endpoint (8.1 .. 10.35): Delicate Faint Blush Pink (visible clearly on white porcelain tile)
    // Basic (> 10.35): Deep Magenta / Fuchsia
    const clearRgb: [number, number, number, number] = [232, 242, 252, 0.34];
    const blushRgb: [number, number, number, number] = [244, 114, 182, 0.34 * dropStrength];
    const magentaRgb: [number, number, number, number] = [219, 39, 119, 0.76 * dropStrength];

    let bulkFillRgba = clearFill;
    let surfaceFillRgba = clearSurface;
    let colorStateId: TitrationColorStateId = 'colorless';

    if (ph < 8.1) {
      bulkFillRgba = lerpRgba(clearRgb, clearRgb, 0);
      surfaceFillRgba = clearSurface;
      colorStateId = 'colorless';
    } else if (ph <= 10.35) {
      const t = (ph - 8.1) / (10.35 - 8.1);
      bulkFillRgba = lerpRgba([244, 168, 206, 0.24 * dropStrength], blushRgb, t);
      surfaceFillRgba = lerpRgba([249, 198, 224, 0.38 * dropStrength], [244, 114, 182, 0.48 * dropStrength], t);
      colorStateId = 'faint_pink';
    } else {
      const t = Math.min(1, (ph - 10.35) / 1.45);
      bulkFillRgba = lerpRgba(blushRgb, magentaRgb, t);
      surfaceFillRgba = lerpRgba([244, 114, 182, 0.48 * dropStrength], [190, 24, 93, 0.85 * dropStrength], t);
      colorStateId = 'deep_magenta';
    }

    // Swirl behavior:
    // - Base into Acid: vibrant pink swirl inside clear flask
    // - Acid into Base: colorless clearing swirl inside pink/magenta flask
    const swirlFillRgba =
      direction === 'acid-in-flask'
        ? `rgba(236, 72, 153, ${(0.68 * dropStrength).toFixed(2)})`
        : 'rgba(255, 255, 255, 0.88)';
    const swirlStrokeRgba =
      direction === 'acid-in-flask'
        ? `rgba(219, 39, 119, ${(0.82 * dropStrength).toFixed(2)})`
        : 'rgba(241, 245, 249, 0.95)';

    return {
      bulkFillRgba,
      surfaceFillRgba,
      swirlFillRgba,
      swirlStrokeRgba,
      colorStateId,
      hasIndicator: true,
    };
  }

  if (indicator === 'bromothymol_blue') {
    // Acidic (< 6.0): Bright Yellow
    // Endpoint (6.0 .. 7.6, centered pH 7.0): Emerald Green
    // Basic (> 7.6): Deep Blue
    const yellowRgb: [number, number, number, number] = [250, 204, 21, 0.66 * dropStrength];
    const greenRgb: [number, number, number, number] = [16, 185, 129, 0.68 * dropStrength];
    const blueRgb: [number, number, number, number] = [37, 99, 235, 0.72 * dropStrength];

    let bulkFillRgba: string;
    let surfaceFillRgba: string;
    let colorStateId: TitrationColorStateId;

    if (ph < 6.0) {
      bulkFillRgba = lerpRgba(yellowRgb, yellowRgb, 0);
      surfaceFillRgba = `rgba(253, 224, 71, ${(0.76 * dropStrength).toFixed(2)})`;
      colorStateId = 'yellow';
    } else if (ph <= 7.6) {
      if (ph <= 7.0) {
        const t = (ph - 6.0) / 1.0;
        bulkFillRgba = lerpRgba(yellowRgb, greenRgb, t);
      } else {
        const t = (ph - 7.0) / 0.6;
        bulkFillRgba = lerpRgba(greenRgb, blueRgb, t);
      }
      surfaceFillRgba = `rgba(52, 211, 153, ${(0.75 * dropStrength).toFixed(2)})`;
      colorStateId = 'emerald_green';
    } else {
      const t = Math.min(1, (ph - 7.6) / 1.4);
      bulkFillRgba = lerpRgba([29, 132, 216, 0.7 * dropStrength], blueRgb, t);
      surfaceFillRgba = `rgba(59, 130, 246, ${(0.82 * dropStrength).toFixed(2)})`;
      colorStateId = 'deep_blue';
    }

    // Swirl behavior:
    // - Base into Acid: blue swirls in yellow
    // - Acid into Base: yellow swirls in blue
    const swirlFillRgba =
      direction === 'acid-in-flask'
        ? `rgba(37, 99, 235, ${(0.76 * dropStrength).toFixed(2)})`
        : `rgba(250, 204, 21, ${(0.84 * dropStrength).toFixed(2)})`;
    const swirlStrokeRgba =
      direction === 'acid-in-flask'
        ? 'rgba(29, 78, 216, 0.85)'
        : 'rgba(234, 179, 8, 0.9)';

    return {
      bulkFillRgba,
      surfaceFillRgba,
      swirlFillRgba,
      swirlStrokeRgba,
      colorStateId,
      hasIndicator: true,
    };
  }

  // Methyl Orange (pH 3.1 – 4.4)
  // Acidic (< 3.1): Red
  // Endpoint (3.1 .. 4.4): Orange / Peach
  // Basic (> 4.4): Yellow
  const redRgb: [number, number, number, number] = [239, 68, 68, 0.72 * dropStrength];
  const orangeRgb: [number, number, number, number] = [249, 115, 22, 0.68 * dropStrength];
  const yellowRgb: [number, number, number, number] = [250, 204, 21, 0.66 * dropStrength];

  let bulkFillRgba: string;
  let surfaceFillRgba: string;
  let colorStateId: TitrationColorStateId;

  if (ph < 3.1) {
    bulkFillRgba = lerpRgba(redRgb, redRgb, 0);
    surfaceFillRgba = `rgba(248, 113, 113, ${(0.8 * dropStrength).toFixed(2)})`;
    colorStateId = 'red';
  } else if (ph <= 4.4) {
    if (ph <= 3.75) {
      const t = (ph - 3.1) / 0.65;
      bulkFillRgba = lerpRgba(redRgb, orangeRgb, t);
    } else {
      const t = (ph - 3.75) / 0.65;
      bulkFillRgba = lerpRgba(orangeRgb, yellowRgb, t);
    }
    surfaceFillRgba = `rgba(251, 146, 60, ${(0.76 * dropStrength).toFixed(2)})`;
    colorStateId = 'orange_peach';
  } else {
    bulkFillRgba = lerpRgba(yellowRgb, yellowRgb, 0);
    surfaceFillRgba = `rgba(253, 224, 71, ${(0.74 * dropStrength).toFixed(2)})`;
    colorStateId = 'yellow';
  }

  // Swirl behavior:
  // - Base into Acid: yellow swirls in red
  // - Acid into Base: red swirls in yellow
  const swirlFillRgba =
    direction === 'acid-in-flask'
      ? `rgba(250, 204, 21, ${(0.82 * dropStrength).toFixed(2)})`
      : `rgba(239, 68, 68, ${(0.78 * dropStrength).toFixed(2)})`;
  const swirlStrokeRgba =
    direction === 'acid-in-flask'
      ? 'rgba(234, 179, 8, 0.9)'
      : 'rgba(220, 38, 38, 0.88)';

  return {
    bulkFillRgba,
    surfaceFillRgba,
    swirlFillRgba,
    swirlStrokeRgba,
    colorStateId,
    hasIndicator: true,
  };
}

/**
 * Selects an indicator bottle on the bench.
 */
export function selectIndicatorBottle(
  state: TitrationState,
  indicator: Exclude<TitrationIndicatorId, 'none'>
): TitrationState {
  return {
    ...state,
    selectedIndicator: indicator,
  };
}

/**
 * Adds 1 drop of the currently selected indicator into the Erlenmeyer flask.
 * Once drops are added, the active flask indicator is set cleanly for the run
 * (switching bottles mid-run before titrating replaces it cleanly).
 */
export function addIndicatorDrop(
  state: TitrationState,
  indicator?: Exclude<TitrationIndicatorId, 'none'>
): TitrationState {
  const chosen =
    indicator ??
    (state.selectedIndicator === 'none'
      ? 'phenolphthalein'
      : state.selectedIndicator);

  const isSame = state.flaskIndicator === chosen;
  const nextDrops = isSame
    ? Math.min(TITRATION_MAX_INDICATOR_DROPS, state.indicatorDrops + 1)
    : 1;

  return {
    ...state,
    selectedIndicator: chosen,
    flaskIndicator: chosen,
    indicatorDrops: nextDrops,
    swirlIntensity: Math.min(1, state.swirlIntensity + 0.55),
  };
}

/**
 * Returns how many seconds a localized swirl naturally lingers based on proximity
 * to the equivalence point (lingers 2.5–3.0s within 1.5 mL of equivalence!).
 */
export function getSwirlLingerSeconds(state: TitrationState): number {
  const remaining = state.equivalenceVolumeMl - state.volumeDispensedMl;
  if (remaining > 0 && remaining <= TITRATION_NEAR_EQ_WINDOW_ML) {
    const closeness = 1 - remaining / TITRATION_NEAR_EQ_WINDOW_ML; // 0..1
    return Number((2.2 + closeness * 0.9).toFixed(2)); // 2.2s -> 3.1s
  }
  return 0.75;
}

/**
 * Dispenses a volume increment (quantized to 0.05 mL) from the 50.00 mL burette.
 */
export function dispenseTitrantVolume(
  state: TitrationState,
  deltaMl: number
): TitrationState {
  if (deltaMl <= 0 || state.volumeDispensedMl >= TITRATION_BURETTE_MAX_ML) {
    return state;
  }
  const nextVol = roundToDropPrecision(state.volumeDispensedMl + deltaMl);
  const actualDelta = nextVol - state.volumeDispensedMl;
  if (actualDelta <= 0) return state;

  const remaining = state.equivalenceVolumeMl - nextVol;
  const nearEqBoost =
    remaining > -0.15 && remaining <= TITRATION_NEAR_EQ_WINDOW_ML ? 0.95 : 0.75;

  return {
    ...state,
    volumeDispensedMl: nextVol,
    swirlIntensity: Math.min(1, Math.max(state.swirlIntensity, nearEqBoost)),
    dropCount: state.dropCount + 1,
  };
}

/**
 * Decays localized swirl intensity over elapsed time dtSec.
 */
export function decayTitrationSwirl(
  state: TitrationState,
  dtSec: number
): TitrationState {
  if (state.swirlIntensity <= 0.001) {
    return state.swirlIntensity === 0 ? state : { ...state, swirlIntensity: 0 };
  }
  const lingerSec = getSwirlLingerSeconds(state);
  const next = Math.max(0, state.swirlIntensity - dtSec / lingerSec);
  return {
    ...state,
    swirlIntensity: Number(next.toFixed(3)),
  };
}

/**
 * Manually swirling/dragging the Erlenmeyer flask blends the localized swirl smoothly.
 */
export function swirlFlaskManually(
  state: TitrationState,
  strength = 0.42
): TitrationState {
  return {
    ...state,
    swirlIntensity: Number(Math.max(0, state.swirlIntensity - strength).toFixed(3)),
    manualSwirlCount: state.manualSwirlCount + 1,
  };
}

export interface TitrationCurvePoint {
  volumeMl: number;
  ph: number;
}

/**
 * Generates a high-resolution pH titration curve (0..50 mL) with dense sampling
 * right across the steep equivalence inflection so the SVG curve is razor-sharp.
 */
export function generateTitrationCurve(
  direction: TitrationDirection,
  equivalenceVolumeMl: number
): TitrationCurvePoint[] {
  const volumes = new Set<number>();
  for (let v = 0; v <= 50; v += 2) {
    volumes.add(Number(v.toFixed(2)));
  }
  // Dense points around equivalence point
  const offsets = [
    -3.0, -2.0, -1.0, -0.5, -0.25, -0.1, -0.05, 0, 0.05, 0.1, 0.25, 0.5, 1.0,
    2.0, 3.0,
  ];
  for (const d of offsets) {
    const v = Number((equivalenceVolumeMl + d).toFixed(2));
    if (v >= 0 && v <= 50) volumes.add(v);
  }

  return Array.from(volumes)
    .sort((a, b) => a - b)
    .map((volumeMl) => ({
      volumeMl,
      ph: computeTitrationPh(direction, equivalenceVolumeMl, volumeMl),
    }));
}

export interface TitrationEvaluation {
  passed: boolean;
  accuracyScore: number; // 0..100
  outcomeCode: TitrationOutcomeCode;
  hasIndicator: boolean;
  volumeErrorMl: number; // signed: yours - true
  absVolumeErrorMl: number;
  finalPh: number;
  equivalencePh: number;
  calculatedMolarity: number;
  trueMolarity: number;
  colorStateId: TitrationColorStateId;
  volumeInSpec: boolean;
  molarityInSpec: boolean;
  curve: TitrationCurvePoint[];
}

/**
 * Evaluates the student's recorded endpoint against the exact stoichiometric
 * equivalence point and selected indicator chemistry.
 */
export function evaluateTitrationRun(state: TitrationState): TitrationEvaluation {
  const finalPh = computeTitrationPh(
    state.direction,
    state.equivalenceVolumeMl,
    state.volumeDispensedMl
  );
  const appearance = getFlaskSolutionAppearance(
    state.flaskIndicator,
    state.indicatorDrops,
    finalPh,
    state.direction
  );
  const hasIndicator = state.flaskIndicator !== 'none' && state.indicatorDrops >= 1;
  const volumeErrorMl = Number(
    (state.volumeDispensedMl - state.equivalenceVolumeMl).toFixed(2)
  );
  const absVolumeErrorMl = Math.abs(volumeErrorMl);
  const calculatedMolarity = Number(
    (
      (TITRATION_TITRANT_MOLARITY * state.volumeDispensedMl) /
      TITRATION_ANALYTE_VOLUME_ML
    ).toFixed(4)
  );
  const trueMolarity = state.trueUnknownMolarity;

  const volumeInSpec = absVolumeErrorMl <= TITRATION_PASS_TOLERANCE_ML;
  const molarityInSpec =
    Math.abs(calculatedMolarity - trueMolarity) <= 0.0012;

  let outcomeCode: TitrationOutcomeCode;
  if (!hasIndicator) {
    outcomeCode = 'no_indicator';
  } else if (state.volumeDispensedMl < 0.5) {
    outcomeCode = 'no_titrant';
  } else if (volumeInSpec) {
    outcomeCode = 'exact_endpoint';
  } else if (volumeErrorMl < 0) {
    outcomeCode = 'under_titrated';
  } else {
    outcomeCode = 'overshot';
  }

  // Smooth quantitative accuracy score (0..100%)
  let accuracyScore: number;
  if (state.volumeDispensedMl < 0.5) {
    accuracyScore = 0;
  } else if (absVolumeErrorMl <= 0.1) {
    accuracyScore = 100;
  } else if (absVolumeErrorMl <= TITRATION_PASS_TOLERANCE_ML) {
    accuracyScore = Math.round(99 - ((absVolumeErrorMl - 0.1) / 0.1) * 7); // 92..99
  } else if (absVolumeErrorMl <= 1.0) {
    accuracyScore = Math.round(88 - ((absVolumeErrorMl - 0.2) / 0.8) * 28); // 60..88
  } else {
    accuracyScore = Math.max(
      10,
      Math.round(60 - (absVolumeErrorMl - 1.0) * 8)
    );
  }

  if (!hasIndicator) {
    accuracyScore = Math.min(accuracyScore, 35);
  } else if (state.indicatorDrops < TITRATION_MIN_INDICATOR_DROPS) {
    accuracyScore = Math.max(0, accuracyScore - 5);
  }

  const passed = hasIndicator && volumeInSpec;

  return {
    passed,
    accuracyScore,
    outcomeCode,
    hasIndicator,
    volumeErrorMl,
    absVolumeErrorMl,
    finalPh,
    equivalencePh: 7.0,
    calculatedMolarity,
    trueMolarity,
    colorStateId: appearance.colorStateId,
    volumeInSpec,
    molarityInSpec,
    curve: generateTitrationCurve(state.direction, state.equivalenceVolumeMl),
  };
}

export interface TitrationLabPadStep {
  id: string;
  done: boolean;
}

export function buildTitrationLabPadChecklist(
  state: TitrationState
): TitrationLabPadStep[] {
  return [
    { id: 'direction', done: true },
    {
      id: 'indicator',
      done:
        state.flaskIndicator !== 'none' &&
        state.indicatorDrops >= TITRATION_MIN_INDICATOR_DROPS,
    },
    { id: 'bulk', done: state.volumeDispensedMl >= 5.0 },
    { id: 'swirl', done: state.manualSwirlCount >= 1 },
    {
      id: 'precision',
      done:
        state.volumeDispensedMl > 0 &&
        Math.abs(state.volumeDispensedMl - state.equivalenceVolumeMl) <= 1.5,
    },
    { id: 'record', done: state.endpointRecorded },
  ];
}

export type TitrationBackAction =
  | { type: 'close_result' }
  | { type: 'close_labpad' }
  | { type: 'exit_to_dashboard' };

export function resolveTitrationBackAction(ctx: {
  showResult: boolean;
  labPadOpen: boolean;
}): TitrationBackAction {
  if (ctx.showResult) return { type: 'close_result' };
  if (ctx.labPadOpen) return { type: 'close_labpad' };
  return { type: 'exit_to_dashboard' };
}

// ================= PHYSICAL BURETTE STOPCOCK KINEMATICS =================

export type StopcockFlowMode = 'closed' | 'slow' | 'fast';

export function clampStopcockAngle(angleDeg: number): number {
  if (!Number.isFinite(angleDeg)) return 0;
  return Math.max(0, Math.min(90, Math.round(angleDeg)));
}

/**
 * Maps physical burette stopcock rotation angle to flow rate:
 * - 0° (horizontal) .. < 20°  => 'closed'
 * - 20° .. 65° (~45° angled)  => 'slow' (drop-by-drop 0.05 mL)
 * - > 65° .. 90° (vertical)   => 'fast' (continuous stream)
 */
export function resolveStopcockFlowMode(angleDeg: number): StopcockFlowMode {
  const clamped = clampStopcockAngle(angleDeg);
  if (clamped < 20) return 'closed';
  if (clamped <= 65) return 'slow';
  return 'fast';
}

/**
 * Computes physical stopcock angle (0° horizontal closed -> 90° vertical fast stream)
 * from a pointer position relative to the stopcock pivot in SVG coordinates.
 */
export function computeStopcockAngleFromDrag(
  pivot: { x: number; y: number },
  pointer: { x: number; y: number }
): number {
  const dx = pointer.x - pivot.x;
  const dy = pointer.y - pivot.y;
  if (dy <= 0) return 0;
  if (dx <= 2) {
    return clampStopcockAngle(Math.min(90, dy * 1.45));
  }
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  return clampStopcockAngle(deg);
}


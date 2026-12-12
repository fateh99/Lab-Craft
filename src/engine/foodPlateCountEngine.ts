import { LocalizedText } from '../types/lab';
import type { CompendialReferenceInfo } from '../components/studio/StudioResultModal';

export type FoodCountScene = 1 | 2 | 3;

export type DilutionLevelId = '10-2' | '10-3' | '10-4';

export type FoodBatchVerdict = 'pass' | 'fail';

export interface FoodColonyDot {
  id: string;
  /** Normalized position inside Petri dish circle (-0.82 .. 0.82) */
  x: number;
  y: number;
  /** Radius in SVG units (1.4 .. 3.4) */
  r: number;
  /** Subtle colony tone */
  shade: 'ivory' | 'cream' | 'pale-amber';
}

export interface FoodPlateDataset {
  dilution: DilutionLevelId;
  dilutionFactor: 100 | 1000 | 10000;
  label: string;
  classification: 'tntc' | 'countable' | 'tftc';
  /** True biological colony count on this plate */
  actualCount: number;
  /** Rendered SVG colony dots inside the dish */
  dots: FoodColonyDot[];
}

export interface FoodBatchProfile {
  batchCode: string;
  sampleName: LocalizedText;
  expectedVerdict: FoodBatchVerdict;
  /** Exact true countable colony count on the 10^-3 plate (30–300 CFU) */
  countableCount: number;
  /** Exact true CFU/g = countableCount * 1000 */
  actualCfuPerG: number;
  /** Specification limit: 1.0 x 10^5 CFU/g */
  specLimitCfuPerG: number;
  plates: Record<DilutionLevelId, FoodPlateDataset>;
}

export interface DilutionTubeState {
  transferred: boolean;
  vortexed: boolean;
}

export interface PourPlateState {
  inoculated: boolean;
  pcaPoured: boolean;
  swirled: boolean;
}

export interface FoodPlateCountState {
  scene: FoodCountScene;
  batch: FoodBatchProfile;

  // Scene 1 — Aseptic Weighing & Paddle Homogenization (10^-1)
  bagOnBalance: boolean;
  balanceTared: boolean;
  skippedTarePenalty: boolean;
  sampleMassG: number; // Target 25.0 g
  bpwVolumeMl: number; // Target 225 mL
  bagInBlender: boolean;
  blenderDoorClosed: boolean;
  doorOpenInterlockTriggered: boolean;
  blenderRunning: boolean;
  blenderElapsedSec: number; // 0 .. 60 s
  homogenizationDone: boolean;

  // Scene 2 — Serial Dilutions (10^-1 -> 10^-4) & Pour-Plate (PCA)
  tipMounted: boolean;
  tipContaminated: boolean;
  tipReuseMistakes: number;
  lastTipReuseWarning: boolean;
  aspiratedSource: null | '10-1' | '10-2' | '10-3';
  dilutions: Record<DilutionLevelId, DilutionTubeState>;
  plates: Record<DilutionLevelId, PourPlateState>;
  swirlProgress: number; // 0..100 for figure-8 swirl gesture
  platesInverted: boolean;
  incubating: boolean;
  incubationHours: number; // 0 .. 72 h
  incubationDone: boolean;

  // Scene 3 — Countable Plate Selection & CFU/g Verdict
  selectedPlate: DilutionLevelId | null;
  countedDotIds: string[];
  autoScannedCount: number | null;
  selectedCfuOption: number | null;
  selectedVerdict: FoodBatchVerdict | null;
  submitted: boolean;
}

export interface CfuCalculationChoice {
  valueCfuPerG: number;
  formulaLabel: string;
  scientificLabel: string;
}

export interface FoodPlateCountDiagnosis {
  id: string;
  severity: 'ok' | 'warn' | 'fail';
  title: LocalizedText;
  body: LocalizedText;
}

export interface FoodPlateCountEvaluation {
  passed: boolean;
  accuracyScore: number;
  plateSelectionCorrect: boolean;
  cfuCalculationCorrect: boolean;
  verdictCorrect: boolean;
  taredProperly: boolean;
  ratioExact: boolean;
  tipDisciplineClean: boolean;
  effectiveUserCount: number;
  actualCfuPerG: number;
  selectedCfuPerG: number | null;
  expectedVerdict: FoodBatchVerdict;
  selectedVerdict: FoodBatchVerdict | null;
  diagnoses: FoodPlateCountDiagnosis[];
}

export const FOOD_BAG_TARE_MASS_G = 12.4;
export const TARGET_SAMPLE_MASS_G = 25.0;
export const TARGET_BPW_VOLUME_ML = 225;
export const BLENDER_DURATION_SEC = 60;
export const INCUBATION_DURATION_HOURS = 72;
export const INCUBATION_TEMP_C = 30;
export const FOOD_SPEC_LIMIT_CFU_PER_G = 100000; // 1.0 x 10^5 CFU/g

export const FOOD_PLATE_COUNT_COMPENDIAL_REFERENCE: CompendialReferenceInfo = {
  standardCode: 'ISO 6887-1 / ISO 4833-1 / USP <61>',
  standardTitle: {
    ar: 'الفحص الميكروبيولوجي للأغذية والمنتجات غير العقيمة — التجانس والتعداد الكلي الهوائي',
    en: 'Microbiological Examination of Food & Nonsterile Products — Homogenization & Aerobic Plate Count',
  },
  summary: {
    ar: 'تحضير المعلق الأولي (1:10) عبر تجانس 25 غرام عينة مع 225 مل BPW، متبوعاً بسلسلة تخفيفات عشرية وزراعة صبّ في وسط PCA عند 30 °C لمدة 72 ساعة، ثم اختيار الطبق المحصور بين 30–300 مستعمرة لحساب CFU/g.',
    en: 'Prepare a 1:10 initial suspension by homogenizing 25 g sample with 225 mL BPW, execute 10-fold serial dilutions with sterile tip changes, pour-plate in 45 °C PCA, incubate at 30 °C for 72 h, and calculate CFU/g from the 30–300 CFU plate.',
  },
  whyWeTest: {
    ar: 'تقدير التعداد الكلي للبكتيريا الهوائية (CFU/g) في العينات الصلبة والغذائية بدقة إحصائية للتحقق من سلامة المنتج وجودة التخزين والالتزام بممارسات التصنيع الجيد (GMP / HACCP).',
    en: 'Quantify total aerobic mesophilic viable bacteria (CFU/g) in solid food and nonsterile matrices with statistical precision to verify product safety, cold-chain integrity, and GMP/HACCP compliance.',
  },
  industries: {
    ar: 'مصانع الأغذية والألبان واللحوم، مخابر الرقابة التموينية وسلامة الغذاء، ومخابر ضبط جودة المستحضرات الدوائية غير العقيمة والمستحضرات التجميلية.',
    en: 'Food, dairy, and meat processing plants, food-safety regulatory laboratories, and quality control labs for nonsterile pharmaceuticals and cosmetics.',
  },
};

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates visually well-distributed colony coordinates inside a circular Petri dish.
 * Keeps colonies away from the rim and uses gentle rejection sampling for countable plates.
 */
export function generateDishColonies(
  count: number,
  seed: number,
  maxRenderedDots = 220
): FoodColonyDot[] {
  const rng = mulberry32(seed);
  const renderCount = Math.min(count, maxRenderedDots);
  const dots: FoodColonyDot[] = [];
  const shades: FoodColonyDot['shade'][] = ['ivory', 'cream', 'pale-amber'];
  const minDist = renderCount > 120 ? 0.045 : renderCount > 60 ? 0.085 : 0.12;

  for (let i = 0; i < renderCount; i++) {
    let placed = false;
    let x = 0;
    let y = 0;
    for (let attempt = 0; attempt < 26; attempt++) {
      const angle = rng() * Math.PI * 2;
      const radius = Math.sqrt(rng()) * 0.8;
      const cx = Math.cos(angle) * radius;
      const cy = Math.sin(angle) * radius;
      const tooClose = dots.some((d) => {
        const dx = d.x - cx;
        const dy = d.y - cy;
        return dx * dx + dy * dy < minDist * minDist;
      });
      if (!tooClose || attempt === 25) {
        x = Number(cx.toFixed(3));
        y = Number(cy.toFixed(3));
        placed = true;
        break;
      }
    }
    if (placed) {
      dots.push({
        id: `col-${seed}-${i}`,
        x,
        y,
        r:
          renderCount > 140
            ? Number((1.4 + rng() * 1.0).toFixed(2))
            : Number((2.2 + rng() * 1.2).toFixed(2)),
        shade: shades[Math.floor(rng() * shades.length)],
      });
    }
  }
  return dots;
}

const PASS_COUNTABLE_OPTIONS = [45, 62, 78] as const;
const FAIL_COUNTABLE_OPTIONS = [148, 180, 224] as const;

const SAMPLE_MATRICES: readonly LocalizedText[] = [
  { ar: 'جبنة بيضاء مبسترة (عينة خط إنتاج)', en: 'Pasteurized White Cheese (Line Sample)' },
  { ar: 'حليب مجفف للأطفال (دفعة مراقبة)', en: 'Spray-Dried Dairy Powder (QC Lot)' },
  { ar: 'لحم دواجن مبرّد (فحص التعداد الهوائي)', en: 'Chilled Poultry Matrix (Aerobic Count)' },
];

export function formatScientificCfu(value: number): string {
  if (value <= 0) return '0 CFU/g';
  const exp = Math.floor(Math.log10(value));
  const mantissa = value / Math.pow(10, exp);
  const rounded = Number(mantissa.toFixed(2));
  const superscriptMap: Record<string, string> = {
    '0': '⁰',
    '1': '¹',
    '2': '²',
    '3': '³',
    '4': '⁴',
    '5': '⁵',
    '6': '⁶',
    '7': '⁷',
    '8': '⁸',
    '9': '⁹',
  };
  const supExp = String(exp)
    .split('')
    .map((ch) => superscriptMap[ch] ?? ch)
    .join('');
  return `${rounded} × 10${supExp} CFU/g`;
}

/**
 * Generates a randomized or forced PASS/FAIL food microbiology batch
 * with realistic TNTC (>300 at 10^-2), Countable (30–300 at 10^-3), and TFTC (<30 at 10^-4) plates.
 */
export function generateFoodBatch(
  forcedVerdict?: FoodBatchVerdict,
  seedInput?: number
): FoodBatchProfile {
  const seed = seedInput ?? Math.floor(Math.random() * 100000) + 13;
  const rng = mulberry32(seed);
  const verdict: FoodBatchVerdict =
    forcedVerdict ?? (rng() < 0.5 ? 'pass' : 'fail');

  const pool =
    verdict === 'pass' ? PASS_COUNTABLE_OPTIONS : FAIL_COUNTABLE_OPTIONS;
  const countableCount = pool[Math.floor(rng() * pool.length)];
  const actualCfuPerG = countableCount * 1000;
  const tntcCount = countableCount * 10; // > 300 (e.g. 450..2240)
  const tftcCount = Math.max(4, Math.min(24, Math.round(countableCount / 10)));

  const sampleName =
    SAMPLE_MATRICES[Math.floor(rng() * SAMPLE_MATRICES.length)];
  const batchNum = 100 + Math.floor(rng() * 899);

  return {
    batchCode: `FD-${batchNum}`,
    sampleName,
    expectedVerdict: verdict,
    countableCount,
    actualCfuPerG,
    specLimitCfuPerG: FOOD_SPEC_LIMIT_CFU_PER_G,
    plates: {
      '10-2': {
        dilution: '10-2',
        dilutionFactor: 100,
        label: '10⁻²',
        classification: 'tntc',
        actualCount: tntcCount,
        dots: generateDishColonies(tntcCount, seed + 101, 210),
      },
      '10-3': {
        dilution: '10-3',
        dilutionFactor: 1000,
        label: '10⁻³',
        classification: 'countable',
        actualCount: countableCount,
        dots: generateDishColonies(countableCount, seed + 202, 240),
      },
      '10-4': {
        dilution: '10-4',
        dilutionFactor: 10000,
        label: '10⁻⁴',
        classification: 'tftc',
        actualCount: tftcCount,
        dots: generateDishColonies(tftcCount, seed + 303, 40),
      },
    },
  };
}

export function createInitialFoodPlateCountState(
  forcedVerdict?: FoodBatchVerdict,
  seedInput?: number
): FoodPlateCountState {
  return {
    scene: 1,
    batch: generateFoodBatch(forcedVerdict, seedInput),

    bagOnBalance: false,
    balanceTared: false,
    skippedTarePenalty: false,
    sampleMassG: 0,
    bpwVolumeMl: 0,
    bagInBlender: false,
    blenderDoorClosed: false,
    doorOpenInterlockTriggered: false,
    blenderRunning: false,
    blenderElapsedSec: 0,
    homogenizationDone: false,

    tipMounted: false,
    tipContaminated: false,
    tipReuseMistakes: 0,
    lastTipReuseWarning: false,
    aspiratedSource: null,
    dilutions: {
      '10-2': { transferred: false, vortexed: false },
      '10-3': { transferred: false, vortexed: false },
      '10-4': { transferred: false, vortexed: false },
    },
    plates: {
      '10-2': { inoculated: false, pcaPoured: false, swirled: false },
      '10-3': { inoculated: false, pcaPoured: false, swirled: false },
      '10-4': { inoculated: false, pcaPoured: false, swirled: false },
    },
    swirlProgress: 0,
    platesInverted: false,
    incubating: false,
    incubationHours: 0,
    incubationDone: false,

    selectedPlate: null,
    countedDotIds: [],
    autoScannedCount: null,
    selectedCfuOption: null,
    selectedVerdict: null,
    submitted: false,
  };
}

// ==================== SCENE 1 PURE TRANSITIONS ====================

export function getBalanceReadoutG(state: FoodPlateCountState): number {
  if (!state.bagOnBalance) return 0;
  const bagWeight = state.balanceTared ? 0 : FOOD_BAG_TARE_MASS_G;
  // BPW density ~1.0 g/mL added on top if poured while on balance
  return Number((bagWeight + state.sampleMassG + state.bpwVolumeMl).toFixed(1));
}

export function placeBagOnBalance(state: FoodPlateCountState): FoodPlateCountState {
  if (state.bagOnBalance || state.bagInBlender) return state;
  return {
    ...state,
    bagOnBalance: true,
  };
}

export function tareBalance(state: FoodPlateCountState): FoodPlateCountState {
  if (!state.bagOnBalance || state.sampleMassG > 0) return state;
  return {
    ...state,
    balanceTared: true,
  };
}

export function addFoodSample25g(state: FoodPlateCountState): FoodPlateCountState {
  if (!state.bagOnBalance || state.sampleMassG >= TARGET_SAMPLE_MASS_G) {
    return state;
  }
  const skippedTare = !state.balanceTared;
  return {
    ...state,
    sampleMassG: TARGET_SAMPLE_MASS_G,
    skippedTarePenalty: state.skippedTarePenalty || skippedTare,
  };
}

export function pourBpw225ml(state: FoodPlateCountState): FoodPlateCountState {
  if (!state.bagOnBalance || state.sampleMassG < TARGET_SAMPLE_MASS_G) {
    return state;
  }
  if (state.bpwVolumeMl >= TARGET_BPW_VOLUME_ML) return state;
  return {
    ...state,
    bpwVolumeMl: TARGET_BPW_VOLUME_ML,
  };
}

export function loadBagIntoBlender(state: FoodPlateCountState): FoodPlateCountState {
  if (
    state.sampleMassG < TARGET_SAMPLE_MASS_G ||
    state.bpwVolumeMl < TARGET_BPW_VOLUME_ML ||
    state.bagInBlender
  ) {
    return state;
  }
  return {
    ...state,
    bagOnBalance: false,
    bagInBlender: true,
  };
}

export function toggleBlenderDoor(
  state: FoodPlateCountState,
  closed?: boolean
): FoodPlateCountState {
  if (!state.bagInBlender || state.blenderRunning) return state;
  const nextClosed = closed ?? !state.blenderDoorClosed;
  return {
    ...state,
    blenderDoorClosed: nextClosed,
    doorOpenInterlockTriggered: nextClosed
      ? false
      : state.doorOpenInterlockTriggered,
  };
}

export function startPaddleBlender(
  state: FoodPlateCountState
): { next: FoodPlateCountState; blockedByInterlock: boolean } {
  if (!state.bagInBlender || state.homogenizationDone) {
    return { next: state, blockedByInterlock: false };
  }
  if (!state.blenderDoorClosed) {
    return {
      next: {
        ...state,
        doorOpenInterlockTriggered: true,
      },
      blockedByInterlock: true,
    };
  }
  return {
    next: {
      ...state,
      doorOpenInterlockTriggered: false,
      blenderRunning: true,
    },
    blockedByInterlock: false,
  };
}

export function stepPaddleBlender(
  state: FoodPlateCountState,
  deltaSec: number
): FoodPlateCountState {
  if (!state.blenderRunning) return state;
  const elapsed = Math.min(
    BLENDER_DURATION_SEC,
    Number((state.blenderElapsedSec + deltaSec).toFixed(1))
  );
  const done = elapsed >= BLENDER_DURATION_SEC;
  return {
    ...state,
    blenderElapsedSec: elapsed,
    blenderRunning: !done,
    homogenizationDone: done,
  };
}

// ==================== SCENE 2 PURE TRANSITIONS ====================

export function areAllDilutionsComplete(state: FoodPlateCountState): boolean {
  return (
    state.dilutions['10-2'].transferred &&
    state.dilutions['10-2'].vortexed &&
    state.dilutions['10-3'].transferred &&
    state.dilutions['10-3'].vortexed &&
    state.dilutions['10-4'].transferred &&
    state.dilutions['10-4'].vortexed
  );
}

export function areAllPlatesInoculated(state: FoodPlateCountState): boolean {
  return (
    state.plates['10-2'].inoculated &&
    state.plates['10-3'].inoculated &&
    state.plates['10-4'].inoculated
  );
}

export function areAllPlatesPoured(state: FoodPlateCountState): boolean {
  return (
    state.plates['10-2'].pcaPoured &&
    state.plates['10-3'].pcaPoured &&
    state.plates['10-4'].pcaPoured
  );
}

export function areAllPlatesSwirled(state: FoodPlateCountState): boolean {
  return (
    state.plates['10-2'].swirled &&
    state.plates['10-3'].swirled &&
    state.plates['10-4'].swirled
  );
}

export function mountFreshTip(state: FoodPlateCountState): FoodPlateCountState {
  return {
    ...state,
    tipMounted: true,
    tipContaminated: false,
    lastTipReuseWarning: false,
  };
}

export function ejectTip(state: FoodPlateCountState): FoodPlateCountState {
  return {
    ...state,
    tipMounted: false,
    tipContaminated: false,
    aspiratedSource: null,
    lastTipReuseWarning: false,
  };
}

export function getNextRequiredDilutionTransfer(
  state: FoodPlateCountState
): { from: '10-1' | '10-2' | '10-3'; to: DilutionLevelId } | null {
  if (!state.dilutions['10-2'].transferred) {
    return { from: '10-1', to: '10-2' };
  }
  if (!state.dilutions['10-2'].vortexed) {
    return null; // Must vortex 10^-2 before moving to 10^-3
  }
  if (!state.dilutions['10-3'].transferred) {
    return { from: '10-2', to: '10-3' };
  }
  if (!state.dilutions['10-3'].vortexed) {
    return null;
  }
  if (!state.dilutions['10-4'].transferred) {
    return { from: '10-3', to: '10-4' };
  }
  return null;
}

export function getTubeAwaitingVortex(
  state: FoodPlateCountState
): DilutionLevelId | null {
  if (state.dilutions['10-2'].transferred && !state.dilutions['10-2'].vortexed) {
    return '10-2';
  }
  if (state.dilutions['10-3'].transferred && !state.dilutions['10-3'].vortexed) {
    return '10-3';
  }
  if (state.dilutions['10-4'].transferred && !state.dilutions['10-4'].vortexed) {
    return '10-4';
  }
  return null;
}

/**
 * Executes a 1 mL serial dilution transfer from `from` -> `to`.
 * Mistake Physics: If the tip was already used (`tipContaminated === true`),
 * allows the transfer to show real carryover consequence while flagging a tip-reuse SOP penalty.
 */
export function transferSerialDilution1mL(
  state: FoodPlateCountState,
  target: DilutionLevelId
): {
  next: FoodPlateCountState;
  error: 'no-tip' | 'wrong-order' | 'vortex-first' | null;
  reusedContaminatedTip: boolean;
} {
  if (!state.tipMounted) {
    return { next: state, error: 'no-tip', reusedContaminatedTip: false };
  }
  if (getTubeAwaitingVortex(state)) {
    return { next: state, error: 'vortex-first', reusedContaminatedTip: false };
  }
  const req = getNextRequiredDilutionTransfer(state);
  if (!req || req.to !== target) {
    return { next: state, error: 'wrong-order', reusedContaminatedTip: false };
  }

  const reused = state.tipContaminated;
  return {
    next: {
      ...state,
      tipContaminated: true,
      tipReuseMistakes: state.tipReuseMistakes + (reused ? 1 : 0),
      lastTipReuseWarning: reused,
      aspiratedSource: null,
      dilutions: {
        ...state.dilutions,
        [target]: {
          ...state.dilutions[target],
          transferred: true,
        },
      },
    },
    error: null,
    reusedContaminatedTip: reused,
  };
}

export function vortexDilutionTube(
  state: FoodPlateCountState,
  tube: DilutionLevelId
): FoodPlateCountState {
  if (!state.dilutions[tube].transferred || state.dilutions[tube].vortexed) {
    return state;
  }
  return {
    ...state,
    dilutions: {
      ...state.dilutions,
      [tube]: {
        ...state.dilutions[tube],
        vortexed: true,
      },
    },
  };
}

export function inoculatePourPlate(
  state: FoodPlateCountState,
  dilution: DilutionLevelId
): {
  next: FoodPlateCountState;
  error: 'dilutions-incomplete' | 'no-tip' | 'already-done' | null;
} {
  if (!areAllDilutionsComplete(state)) {
    return { next: state, error: 'dilutions-incomplete' };
  }
  if (state.plates[dilution].inoculated) {
    return { next: state, error: 'already-done' };
  }
  if (!state.tipMounted) {
    return { next: state, error: 'no-tip' };
  }
  return {
    next: {
      ...state,
      plates: {
        ...state.plates,
        [dilution]: {
          ...state.plates[dilution],
          inoculated: true,
        },
      },
    },
    error: null,
  };
}

export function pourMoltenPcaAllPlates(
  state: FoodPlateCountState
): FoodPlateCountState {
  if (!areAllPlatesInoculated(state)) return state;
  return {
    ...state,
    plates: {
      '10-2': { ...state.plates['10-2'], pcaPoured: true },
      '10-3': { ...state.plates['10-3'], pcaPoured: true },
      '10-4': { ...state.plates['10-4'], pcaPoured: true },
    },
  };
}

export function stepFigure8Swirl(
  state: FoodPlateCountState,
  deltaPct: number
): FoodPlateCountState {
  if (!areAllPlatesPoured(state) || areAllPlatesSwirled(state)) return state;
  const nextPct = Math.min(100, Math.max(0, state.swirlProgress + deltaPct));
  const done = nextPct >= 100;
  return {
    ...state,
    swirlProgress: nextPct,
    plates: done
      ? {
          '10-2': { ...state.plates['10-2'], swirled: true },
          '10-3': { ...state.plates['10-3'], swirled: true },
          '10-4': { ...state.plates['10-4'], swirled: true },
        }
      : state.plates,
  };
}

export function invertAndStartIncubation(
  state: FoodPlateCountState
): FoodPlateCountState {
  if (!areAllPlatesSwirled(state) || state.incubationDone) return state;
  return {
    ...state,
    platesInverted: true,
    incubating: true,
  };
}

export function stepIncubation(
  state: FoodPlateCountState,
  deltaHours: number
): FoodPlateCountState {
  if (!state.incubating) return state;
  const nextHours = Math.min(
    INCUBATION_DURATION_HOURS,
    Math.round(state.incubationHours + deltaHours)
  );
  const done = nextHours >= INCUBATION_DURATION_HOURS;
  return {
    ...state,
    incubationHours: nextHours,
    incubating: !done,
    incubationDone: done,
  };
}

// ==================== SCENE 3 PURE TRANSITIONS & SCORING ====================

export function selectCountPlate(
  state: FoodPlateCountState,
  dilution: DilutionLevelId
): FoodPlateCountState {
  if (state.selectedPlate === dilution) return state;
  return {
    ...state,
    selectedPlate: dilution,
    countedDotIds: [],
    autoScannedCount: null,
    selectedCfuOption: null,
  };
}

export function toggleCountedColonyDot(
  state: FoodPlateCountState,
  dotId: string
): FoodPlateCountState {
  if (!state.selectedPlate) return state;
  const exists = state.countedDotIds.includes(dotId);
  const nextIds = exists
    ? state.countedDotIds.filter((id) => id !== dotId)
    : [...state.countedDotIds, dotId];
  return {
    ...state,
    countedDotIds: nextIds,
    autoScannedCount: null,
  };
}

export function scanSelectedPlateCounter(
  state: FoodPlateCountState
): FoodPlateCountState {
  if (!state.selectedPlate) return state;
  const plate = state.batch.plates[state.selectedPlate];
  return {
    ...state,
    countedDotIds: plate.dots.map((d) => d.id),
    autoScannedCount: plate.actualCount,
  };
}

export function clearCountedColonyDots(
  state: FoodPlateCountState
): FoodPlateCountState {
  if (!state.selectedPlate) return state;
  return {
    ...state,
    countedDotIds: [],
    autoScannedCount: null,
    selectedCfuOption: null,
  };
}

export function getEffectiveColonyCount(state: FoodPlateCountState): number {
  if (!state.selectedPlate) return 0;
  if (state.autoScannedCount !== null) return state.autoScannedCount;
  return state.countedDotIds.length;
}

/**
 * Generates 4 clean CFU/g calculation choices anchored to the selected plate's colony count
 * so the student actively applies `Count × Dilution Factor` (10^2, 10^3, 10^4, or raw count).
 */
export function buildCfuCalculationChoices(
  state: FoodPlateCountState
): CfuCalculationChoice[] {
  const plateId = state.selectedPlate ?? '10-3';
  const plate = state.batch.plates[plateId];
  const baseCount =
    getEffectiveColonyCount(state) > 0
      ? getEffectiveColonyCount(state)
      : plate.actualCount;

  const candidates: CfuCalculationChoice[] = [
    {
      valueCfuPerG: baseCount * 100,
      formulaLabel: `${baseCount} × 10²`,
      scientificLabel: formatScientificCfu(baseCount * 100),
    },
    {
      valueCfuPerG: baseCount * 1000,
      formulaLabel: `${baseCount} × 10³`,
      scientificLabel: formatScientificCfu(baseCount * 1000),
    },
    {
      valueCfuPerG: baseCount * 10000,
      formulaLabel: `${baseCount} × 10⁴`,
      scientificLabel: formatScientificCfu(baseCount * 10000),
    },
    {
      valueCfuPerG: baseCount * 10,
      formulaLabel: `${baseCount} × 10¹`,
      scientificLabel: formatScientificCfu(baseCount * 10),
    },
  ];
  return candidates;
}

export function evaluateFoodPlateCountRun(
  state: FoodPlateCountState
): FoodPlateCountEvaluation {
  const taredProperly = state.balanceTared && !state.skippedTarePenalty;
  const ratioExact =
    state.sampleMassG === TARGET_SAMPLE_MASS_G &&
    state.bpwVolumeMl === TARGET_BPW_VOLUME_ML &&
    state.homogenizationDone;
  const tipDisciplineClean = state.tipReuseMistakes === 0;
  const plateSelectionCorrect = state.selectedPlate === '10-3';

  const effectiveUserCount = getEffectiveColonyCount(state);
  const actualCfuPerG = state.batch.actualCfuPerG;
  // Accept within ±10% if user manually counted close to exact, OR exact match with countableCount * 1000
  const cfuCalculationCorrect =
    plateSelectionCorrect &&
    state.selectedCfuOption !== null &&
    Math.abs(state.selectedCfuOption - actualCfuPerG) <= actualCfuPerG * 0.1;

  const verdictCorrect =
    state.selectedVerdict === state.batch.expectedVerdict;

  let score = 100;
  if (!taredProperly) score -= 15;
  if (!ratioExact) score -= 15;
  if (!tipDisciplineClean) score -= Math.min(20, state.tipReuseMistakes * 15);
  if (!plateSelectionCorrect) score -= 25;
  if (!cfuCalculationCorrect) score -= 20;
  if (!verdictCorrect) score -= 25;
  score = Math.max(0, Math.min(100, score));

  const passed =
    plateSelectionCorrect &&
    cfuCalculationCorrect &&
    verdictCorrect &&
    score >= 70;

  const diagnoses: FoodPlateCountDiagnosis[] = [];

  if (taredProperly && ratioExact) {
    diagnoses.push({
      id: 'homogenate-ok',
      severity: 'ok',
      title: {
        ar: 'تحضير المعلّق الابتدائي 10⁻¹ بدقة ISO 6887',
        en: 'Exact 10⁻¹ Primary Homogenate (ISO 6887)',
      },
      body: {
        ar: 'تم تصفير الميزان، توزين 25.0 g وإضافة 225 mL من BPW ومجانستها 60 ثانية بنسبة 1:10 دقيقة.',
        en: 'Balance tared cleanly, 25.0 g weighed into 225 mL BPW, and homogenized for 60 s at an exact 1:10 dilution.',
      },
    });
  } else {
    diagnoses.push({
      id: 'tare-warn',
      severity: 'warn',
      title: {
        ar: 'خطأ تصفير الميزان التحليلي (Tare SOP)',
        en: 'Analytical Balance Tare Deviation',
      },
      body: {
        ar: 'تجاهل زر تصفير الميزان (TARE) يُدخل وزن الكيس الفارغ (12.4 g) ضمن كتلة العينة ويؤثر على دقة نسبة التخفيف 1:10.',
        en: 'Skipping balance tare includes the empty filter bag mass (12.4 g) in the reading, skewing the 1:10 primary dilution.',
      },
    });
  }

  if (tipDisciplineClean) {
    diagnoses.push({
      id: 'tips-ok',
      severity: 'ok',
      title: {
        ar: 'انضباط تبديل الأطراف العقيمة في التخفيفات العشرية',
        en: 'Sterile Fresh-Tip Serial Dilution Discipline',
      },
      body: {
        ar: 'تم استخدام طرف معقّم جديد لكل خطوة تخفيف عشري دون أي تلوث مرحّل (Carryover).',
        en: 'Fresh sterile tips were mounted for every 10-fold transfer with zero carryover contamination.',
      },
    });
  } else {
    diagnoses.push({
      id: 'tips-warn',
      severity: 'warn',
      title: {
        ar: 'تنبيه تلوث مرحّل (إعادة استخدام طرف الماصة)',
        en: 'Carryover Error — Pipette Tip Reused',
      },
      body: {
        ar: 'إعادة استخدام طرف ملوّث ينقل بكتيريا عالقة من التركيز الأعلى إلى الأنبوب التالي ويضخّم التعداد النهائي بشكل مصطنع.',
        en: 'Reusing a wetted tip carries concentrated bacteria into higher dilutions, artificially inflating final CFU/g counts.',
      },
    });
  }

  if (plateSelectionCorrect && cfuCalculationCorrect) {
    diagnoses.push({
      id: 'plate-ok',
      severity: 'ok',
      title: {
        ar: 'اختيار الطبق الصالح إحصائياً (30–300 CFU) وحساب CFU/g',
        en: 'Valid 30–300 CFU Plate Selected & Accurate CFU/g',
      },
      body: {
        ar: `تم اختيار طبق 10⁻³ (${state.batch.countableCount} مستعمرة) بدلاً من TNTC (>300) و TFTC (<30) وحساب ${formatScientificCfu(actualCfuPerG)} بدقة.`,
        en: `Selected the statistically valid 10⁻³ plate (${state.batch.countableCount} CFU) over TNTC/TFTC plates and computed ${formatScientificCfu(actualCfuPerG)}.`,
      },
    });
  } else {
    diagnoses.push({
      id: 'plate-fail',
      severity: 'fail',
      title: {
        ar: 'مراجعة قاعدة 30–300 CFU ومعادلة التعداد',
        en: 'Review 30–300 CFU Range & Formula',
      },
      body: {
        ar: `وفق ISO 4833-1 يُعتمد فقط الطبق الذي يحوي 30–300 مستعمرة (طبق 10⁻³ بـ ${state.batch.countableCount} مستعمرة × 10³ = ${formatScientificCfu(actualCfuPerG)}).`,
        en: `Per ISO 4833-1, only the 30–300 CFU plate is statistically valid (10⁻³ plate: ${state.batch.countableCount} × 10³ = ${formatScientificCfu(actualCfuPerG)}).`,
      },
    });
  }

  if (!verdictCorrect) {
    diagnoses.push({
      id: 'verdict-fail',
      severity: 'fail',
      title: {
        ar: 'عدم تطابق قرار القبول/الرفض مع المواصفة (1.0 × 10⁵ CFU/g)',
        en: 'Specification Verdict Mismatch (≤ 1.0 × 10⁵ CFU/g)',
      },
      body: {
        ar:
          state.batch.expectedVerdict === 'pass'
            ? `التعداد الفعلي ${formatScientificCfu(actualCfuPerG)} يقع ضمن الحد المسموح (≤ 1.0 × 10⁵ CFU/g)، لذا فالدُفعة مطابقة (PASS).`
            : `التعداد الفعلي ${formatScientificCfu(actualCfuPerG)} يتجاوز الحد الأقصى (1.0 × 10⁵ CFU/g)، لذا يجب رفض الدُفعة (FAIL / OOS).`,
        en:
          state.batch.expectedVerdict === 'pass'
            ? `Actual load ${formatScientificCfu(actualCfuPerG)} is within the ≤ 1.0 × 10⁵ CFU/g limit, so the batch is Compliant (PASS).`
            : `Actual load ${formatScientificCfu(actualCfuPerG)} exceeds 1.0 × 10⁵ CFU/g, so the batch must be Rejected (FAIL / OOS).`,
      },
    });
  }

  return {
    passed,
    accuracyScore: score,
    plateSelectionCorrect,
    cfuCalculationCorrect,
    verdictCorrect,
    taredProperly,
    ratioExact,
    tipDisciplineClean,
    effectiveUserCount,
    actualCfuPerG,
    selectedCfuPerG: state.selectedCfuOption,
    expectedVerdict: state.batch.expectedVerdict,
    selectedVerdict: state.selectedVerdict,
    diagnoses,
  };
}

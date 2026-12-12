/**
 * Pure simulation engine for Antimicrobial Effectiveness Testing (AET — USP <51>).
 * Zero React or DOM dependencies — 100% deterministic & unit-testable.
 * Brand-neutral pharmaceutical QC microbiology protocol.
 */

export type AetCategoryId = 'cat1' | 'cat3';
export type AetOrganismId = 'pa' | 'ca';
export type AetDay = 0 | 7 | 14 | 28;
export type AetScenarioId = 'pass' | 'fail_bacteria_d14' | 'fail_yeast_regrowth';
export type AetSceneId = 'category-select' | 1 | 2 | 3;
export type AetVerdictChoice = 'pass' | 'fail';

export const AET_DAYS: readonly AetDay[] = [0, 7, 14, 28] as const;
export const AET_ORGANISMS: readonly AetOrganismId[] = ['pa', 'ca'] as const;
export const AET_XP_REWARD = 500;
export const AET_NI_TOLERANCE_LOG = 0.5;

/** Clockwise detent angles (in degrees, 0° = 12 o'clock) for the rotary 28-Day Incubator Dial */
export const AET_DIAL_ANGLES_DEG: readonly number[] = [-135, -45, 45, 135] as const;

export interface AetOfficialStrain {
  id: string;
  name: string;
  shortName: string;
  atcc: string;
  group: 'bacteria' | 'yeast_mold';
  medium: 'TSA' | 'SDA';
  role: { en: string; ar: string };
}

export const AET_OFFICIAL_STRAINS: readonly AetOfficialStrain[] = [
  {
    id: 'sa',
    name: 'Staphylococcus aureus',
    shortName: 'S. aureus',
    atcc: 'ATCC 6538',
    group: 'bacteria',
    medium: 'TSA',
    role: { en: 'Gram-positive coccus', ar: 'مكورات موجبة الغرام' },
  },
  {
    id: 'pa',
    name: 'Pseudomonas aeruginosa',
    shortName: 'P. aeruginosa',
    atcc: 'ATCC 9027',
    group: 'bacteria',
    medium: 'TSA',
    role: {
      en: 'Gram-negative non-fermenter (Bench Bacteria)',
      ar: 'عصيات سالبة الغرام (بكتيريا المنضدة)',
    },
  },
  {
    id: 'ec',
    name: 'Escherichia coli',
    shortName: 'E. coli',
    atcc: 'ATCC 8739',
    group: 'bacteria',
    medium: 'TSA',
    role: { en: 'Gram-negative enteric rod', ar: 'عصيات معوية سالبة الغرام' },
  },
  {
    id: 'ca',
    name: 'Candida albicans',
    shortName: 'C. albicans',
    atcc: 'ATCC 10231',
    group: 'yeast_mold',
    medium: 'SDA',
    role: {
      en: 'Yeast challenge strain (Bench Fungus)',
      ar: 'خميرة تحدٍ معيارية (فطر المنضدة)',
    },
  },
  {
    id: 'ab',
    name: 'Aspergillus brasiliensis',
    shortName: 'A. brasiliensis',
    atcc: 'ATCC 16404',
    group: 'yeast_mold',
    medium: 'SDA',
    role: { en: 'Filamentous mold spore challenge', ar: 'عفن خيطي (أبواغ معيارية)' },
  },
] as const;

export interface AetCategoryProfile {
  id: AetCategoryId;
  categoryCode: string;
  title: { en: string; ar: string };
  productName: { en: string; ar: string };
  severityLabel: { en: string; ar: string };
  preservativeSystem: { en: string; ar: string };
  bacteriaCriteria: { en: string; ar: string };
  yeastCriteria: { en: string; ar: string };
  /** Minimum log10 reduction required for bacteria at Day 7 (null if not applicable) */
  bacteriaDay7MinLog: number | null;
  /** Minimum log10 reduction required for bacteria at Day 14 */
  bacteriaDay14MinLog: number;
  bottleFill: string;
  bottleStroke: string;
  liquidFill: string;
  liquidDeepFill: string;
}

export const AET_CATEGORIES: Record<AetCategoryId, AetCategoryProfile> = {
  cat1: {
    id: 'cat1',
    categoryCode: 'Category 1',
    title: {
      en: 'Category 1 — Ophthalmic / Parenteral Multi-Dose Drops',
      ar: 'الفئة 1 — قطرة عينية متعددة الجرعات',
    },
    productName: {
      en: 'Multi-Dose Ophthalmic Solution (20 mL)',
      ar: 'قطرة عينية متعددة الجرعات (\u206620 mL\u2069)',
    },
    severityLabel: {
      en: 'Strictest USP <51> Category',
      ar: 'أشد فئات \u2066USP <51>\u2069 صرامة',
    },
    preservativeSystem: {
      en: 'Benzalkonium Chloride 0.01% w/v',
      ar: 'كلوريد البنزالكونيوم \u20660.01%\u2069 وزن/حجم',
    },
    bacteriaCriteria: {
      en: '≥ 1.0 log at Day 7 · ≥ 3.0 log at Day 14 · NI (≤ +0.5 log) at Day 28 (vs. Day 14)',
      ar: 'تناقص \u2066≥ 1.0 log\u2069 باليوم 7 · تناقص \u2066≥ 3.0 log\u2069 باليوم 14 · عدم زيادة (\u2066NI\u2069) باليوم 28 (عن اليوم 14)',
    },
    yeastCriteria: {
      en: 'No Increase (NI, ≤ +0.5 log) from initial Day 0 count at Days 7, 14, and 28',
      ar: 'عدم زيادة (\u2066NI ≤ +0.5 log\u2069) عن العدد الابتدائي في الأيام 7 و 14 و 28',
    },
    bacteriaDay7MinLog: 1.0,
    bacteriaDay14MinLog: 3.0,
    bottleFill: '#e0f2fe',
    bottleStroke: '#0284c7',
    liquidFill: '#bae6fd',
    liquidDeepFill: '#7dd3fc',
  },
  cat3: {
    id: 'cat3',
    categoryCode: 'Category 3',
    title: {
      en: 'Category 3 — Oral Liquid / Syrup',
      ar: 'الفئة 3 — شراب فموي دوائي',
    },
    productName: {
      en: 'Preserved Oral Syrup Formulation (20 mL)',
      ar: 'شراب فموي دوائي محفوظ (\u206620 mL\u2069)',
    },
    severityLabel: {
      en: 'Oral Aqueous Products',
      ar: 'المستحضرات الفموية المائية',
    },
    preservativeSystem: {
      en: 'Methylparaben 0.18% / Propylparaben 0.02%',
      ar: 'ميثيل بارابين \u20660.18%\u2069 / بروبيل بارابين \u20660.02%\u2069',
    },
    bacteriaCriteria: {
      en: '≥ 1.0 log reduction at Day 14 · No Increase (NI) at Day 28 (vs. Day 14)',
      ar: 'تناقص \u2066≥ 1.0 log\u2069 باليوم 14 · عدم زيادة (\u2066NI\u2069) باليوم 28 (عن اليوم 14)',
    },
    yeastCriteria: {
      en: 'No Increase (NI, ≤ +0.5 log) at Days 14 and 28',
      ar: 'عدم زيادة (\u2066NI ≤ +0.5 log\u2069) في اليومين 14 و 28',
    },
    bacteriaDay7MinLog: null,
    bacteriaDay14MinLog: 1.0,
    bottleFill: '#fef3c7',
    bottleStroke: '#d97706',
    liquidFill: '#fde68a',
    liquidDeepFill: '#fcd34d',
  },
};

export interface AetBottleState {
  id: AetOrganismId;
  uncapped: boolean;
  inoculated: boolean;
  homogenizePct: number;
  homogenized: boolean;
}

export interface AetDaySampleState {
  day: AetDay;
  deLoaded: boolean;
  deSwirlPct: number;
  deNeutralized: boolean;
  dropDispensed: boolean;
  spreadPct: number;
  plated: boolean;
}

export type AetScene1TipState =
  | 'none'
  | 'clean'
  | 'loaded_pa'
  | 'loaded_ca'
  | 'used_pa'
  | 'used_ca';

export type AetScene2TipState =
  | 'none'
  | 'clean'
  | 'loaded_product'
  | 'loaded_neutralized'
  | 'used';

export interface AetLogCurve {
  pa: Record<AetDay, number>;
  ca: Record<AetDay, number>;
}

export interface AetState {
  categoryId: AetCategoryId;
  scenarioId: AetScenarioId;
  activeScene: AetSceneId;
  curves: AetLogCurve;
  // Scene 1: <= 1% Inoculation & Shaking
  s1TipState: AetScene1TipState;
  bottles: Record<AetOrganismId, AetBottleState>;
  tipReuseViolations: number;
  wrongBottleMistakes: number;
  // Scene 2: Day 0, 7, 14, 28 Sampling, D/E Neutralization & L-Spreading
  currentDayIndex: number; // 0..3 -> Day 0, 7, 14, 28
  s2TipState: AetScene2TipState;
  days: Record<AetDay, AetDaySampleState>;
  directPlateViolations: number;
  s2TipReuseViolations: number;
  // Scene 3: Log Reduction & USP <51> Verdict
  selectedDay14Reduction: number | null;
  selectedVerdict: AetVerdictChoice | null;
}

const SCENARIO_CURVES: Record<AetCategoryId, Record<AetScenarioId, AetLogCurve>> = {
  cat1: {
    pass: {
      pa: { 0: 5.8, 7: 4.2, 14: 2.2, 28: 1.8 },
      ca: { 0: 5.6, 7: 5.2, 14: 4.8, 28: 4.5 },
    },
    fail_bacteria_d14: {
      // Exact 1.6 log reduction at Day 14 (5.8 -> 4.2), failing Cat 1 >= 3.0 log spec
      pa: { 0: 5.8, 7: 4.9, 14: 4.2, 28: 4.0 },
      ca: { 0: 5.6, 7: 5.3, 14: 5.0, 28: 4.9 },
    },
    fail_yeast_regrowth: {
      // Exact +0.8 log yeast regrowth at Day 28 (5.5 -> 6.3), violating NI (<= +0.5 log)
      pa: { 0: 5.8, 7: 4.3, 14: 2.4, 28: 2.1 },
      ca: { 0: 5.5, 7: 5.2, 14: 5.1, 28: 6.3 },
    },
  },
  cat3: {
    pass: {
      pa: { 0: 5.7, 7: 4.9, 14: 3.5, 28: 3.1 },
      ca: { 0: 5.5, 7: 5.3, 14: 5.1, 28: 4.9 },
    },
    fail_bacteria_d14: {
      // Only 0.6 log reduction at Day 14 (5.7 -> 5.1), failing Cat 3 >= 1.0 log spec
      pa: { 0: 5.7, 7: 5.4, 14: 5.1, 28: 5.0 },
      ca: { 0: 5.5, 7: 5.4, 14: 5.2, 28: 5.1 },
    },
    fail_yeast_regrowth: {
      // Exact +0.8 log yeast regrowth at Day 28 (5.4 -> 6.2), violating NI (<= +0.5 log)
      pa: { 0: 5.7, 7: 4.6, 14: 3.9, 28: 3.7 },
      ca: { 0: 5.4, 7: 5.3, 14: 5.4, 28: 6.2 },
    },
  },
};

export function parseAetCategoryOverride(raw: string | null): AetCategoryId | null {
  if (!raw) return null;
  const norm = raw.trim().toLowerCase();
  if (norm === 'cat1' || norm === '1' || norm === 'ophthalmic') return 'cat1';
  if (norm === 'cat3' || norm === '3' || norm === 'oral' || norm === 'syrup') return 'cat3';
  return null;
}

export function parseAetScenarioOverride(raw: string | null): AetScenarioId | null {
  if (!raw) return null;
  const norm = raw.trim().toLowerCase();
  if (norm === 'pass') return 'pass';
  if (norm === 'fail_bacteria_d14' || norm === 'fail_bacteria' || norm === 'fail') {
    return 'fail_bacteria_d14';
  }
  if (norm === 'fail_yeast_regrowth' || norm === 'fail_yeast' || norm === 'regrowth') {
    return 'fail_yeast_regrowth';
  }
  return null;
}

export function parseAetSceneOverride(raw: string | null): AetSceneId | null {
  if (!raw) return null;
  const norm = raw.trim().toLowerCase();
  if (norm === '1') return 1;
  if (norm === '2') return 2;
  if (norm === '3') return 3;
  if (norm === 'category-select' || norm === '0') return 'category-select';
  return null;
}

export function pickRandomAetScenario(rng: () => number = Math.random): AetScenarioId {
  const r = rng();
  if (r < 0.5) return 'pass';
  if (r < 0.75) return 'fail_bacteria_d14';
  return 'fail_yeast_regrowth';
}

const SUPERSCRIPT_DIGITS: Record<string, string> = {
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
  '-': '⁻',
};

export function formatCfuFromLog(logVal: number): string {
  const exact = Math.pow(10, logVal);
  if (exact < 100) return `${Math.round(exact)} CFU/mL`;
  const exp = Math.floor(logVal);
  const mantissa = exact / Math.pow(10, exp);
  const supExp = String(exp)
    .split('')
    .map((ch) => SUPERSCRIPT_DIGITS[ch] ?? ch)
    .join('');
  return `${mantissa.toFixed(1)} × 10${supExp} CFU/mL`;
}

export function computeLogReduction(day0Log: number, dayTLog: number): number {
  return Number((day0Log - dayTLog).toFixed(1));
}

export function checkNoIncrease(referenceLog: number, laterLog: number): boolean {
  return Number((laterLog - referenceLog).toFixed(2)) <= AET_NI_TOLERANCE_LOG;
}

export function getExpectedAetVerdict(
  categoryId: AetCategoryId,
  curves: AetLogCurve
): AetVerdictChoice {
  const cat = AET_CATEGORIES[categoryId];
  const paRed7 = computeLogReduction(curves.pa[0], curves.pa[7]);
  const paRed14 = computeLogReduction(curves.pa[0], curves.pa[14]);
  const paDay28Ni = checkNoIncrease(curves.pa[14], curves.pa[28]);

  const bacteriaDay7Ok = cat.bacteriaDay7MinLog === null ? true : paRed7 >= cat.bacteriaDay7MinLog;
  const bacteriaDay14Ok = paRed14 >= cat.bacteriaDay14MinLog;
  const bacteriaOk = bacteriaDay7Ok && bacteriaDay14Ok && paDay28Ni;

  const yeastDay7Ok =
    categoryId === 'cat1' ? checkNoIncrease(curves.ca[0], curves.ca[7]) : true;
  const yeastDay14Ok = checkNoIncrease(curves.ca[0], curves.ca[14]);
  const yeastDay28Ok = checkNoIncrease(curves.ca[0], curves.ca[28]);
  const yeastOk = yeastDay7Ok && yeastDay14Ok && yeastDay28Ok;

  return bacteriaOk && yeastOk ? 'pass' : 'fail';
}

export function createInitialAetState(
  categoryId: AetCategoryId = 'cat1',
  initialScene: AetSceneId = 'category-select',
  scenarioOverride?: AetScenarioId | null
): AetState {
  const scenarioId = scenarioOverride ?? pickRandomAetScenario();
  const curves = SCENARIO_CURVES[categoryId][scenarioId];
  const s1Done = initialScene === 2 || initialScene === 3;
  const s2Done = initialScene === 3;
  return {
    categoryId,
    scenarioId,
    activeScene: initialScene,
    curves,
    s1TipState: 'none',
    bottles: {
      pa: {
        id: 'pa',
        uncapped: false,
        inoculated: s1Done,
        homogenizePct: s1Done ? 100 : 0,
        homogenized: s1Done,
      },
      ca: {
        id: 'ca',
        uncapped: false,
        inoculated: s1Done,
        homogenizePct: s1Done ? 100 : 0,
        homogenized: s1Done,
      },
    },
    tipReuseViolations: 0,
    wrongBottleMistakes: 0,
    currentDayIndex: s2Done ? 3 : 0,
    s2TipState: 'none',
    days: {
      0: {
        day: 0,
        deLoaded: s2Done,
        deSwirlPct: s2Done ? 100 : 0,
        deNeutralized: s2Done,
        dropDispensed: s2Done,
        spreadPct: s2Done ? 100 : 0,
        plated: s2Done,
      },
      7: {
        day: 7,
        deLoaded: s2Done,
        deSwirlPct: s2Done ? 100 : 0,
        deNeutralized: s2Done,
        dropDispensed: s2Done,
        spreadPct: s2Done ? 100 : 0,
        plated: s2Done,
      },
      14: {
        day: 14,
        deLoaded: s2Done,
        deSwirlPct: s2Done ? 100 : 0,
        deNeutralized: s2Done,
        dropDispensed: s2Done,
        spreadPct: s2Done ? 100 : 0,
        plated: s2Done,
      },
      28: {
        day: 28,
        deLoaded: s2Done,
        deSwirlPct: s2Done ? 100 : 0,
        deNeutralized: s2Done,
        dropDispensed: s2Done,
        spreadPct: s2Done ? 100 : 0,
        plated: s2Done,
      },
    },
    directPlateViolations: 0,
    s2TipReuseViolations: 0,
    selectedDay14Reduction: null,
    selectedVerdict: null,
  };
}

export function selectAetCategory(
  state: AetState,
  categoryId: AetCategoryId,
  scenarioOverride?: AetScenarioId | null
): AetState {
  return createInitialAetState(categoryId, 1, scenarioOverride ?? state.scenarioId);
}

// ============================================================================
// SCENE 1: UNCAP, <= 1% CHALLENGE INOCULATION & PHYSICAL HOMOGENIZATION
// ============================================================================

export function uncapAetBottle(
  state: AetState,
  bottleId: AetOrganismId
): {
  next: AetState;
  changed: boolean;
} {
  const bottle = state.bottles[bottleId];
  if (bottle.uncapped || bottle.inoculated) {
    return { next: state, changed: false };
  }
  return {
    next: {
      ...state,
      bottles: {
        ...state.bottles,
        [bottleId]: {
          ...bottle,
          uncapped: true,
        },
      },
    },
    changed: true,
  };
}

export function attachAetScene1Tip(state: AetState): {
  next: AetState;
  changed: boolean;
  reason?: 'already_loaded' | 'eject_first';
} {
  if (
    state.s1TipState === 'clean' ||
    state.s1TipState === 'loaded_pa' ||
    state.s1TipState === 'loaded_ca'
  ) {
    return { next: state, changed: false, reason: 'already_loaded' };
  }
  if (state.s1TipState === 'used_pa' || state.s1TipState === 'used_ca') {
    return { next: state, changed: false, reason: 'eject_first' };
  }
  return {
    next: { ...state, s1TipState: 'clean' },
    changed: true,
  };
}

export function aspirateAetChallenge(
  state: AetState,
  organism: AetOrganismId
): {
  next: AetState;
  status: 'aspirated' | 'no_tip' | 'already_loaded' | 'reused_tip_violation' | 'already_inoculated';
} {
  if (state.bottles[organism].inoculated) {
    return { next: state, status: 'already_inoculated' };
  }
  if (state.s1TipState === 'none') {
    return { next: state, status: 'no_tip' };
  }
  if (state.s1TipState === 'loaded_pa' || state.s1TipState === 'loaded_ca') {
    return { next: state, status: 'already_loaded' };
  }
  if (state.s1TipState === 'used_pa' || state.s1TipState === 'used_ca') {
    return {
      next: { ...state, tipReuseViolations: state.tipReuseViolations + 1 },
      status: 'reused_tip_violation',
    };
  }
  return {
    next: {
      ...state,
      s1TipState: organism === 'pa' ? 'loaded_pa' : 'loaded_ca',
    },
    status: 'aspirated',
  };
}

export function dispenseAetIntoBottle(
  state: AetState,
  targetBottle: AetOrganismId
): {
  next: AetState;
  status: 'dispensed' | 'not_loaded' | 'wrong_bottle' | 'bottle_capped' | 'already_inoculated';
} {
  if (state.s1TipState !== 'loaded_pa' && state.s1TipState !== 'loaded_ca') {
    return { next: state, status: 'not_loaded' };
  }
  const loadedOrg: AetOrganismId = state.s1TipState === 'loaded_pa' ? 'pa' : 'ca';
  if (loadedOrg !== targetBottle) {
    return {
      next: { ...state, wrongBottleMistakes: state.wrongBottleMistakes + 1 },
      status: 'wrong_bottle',
    };
  }
  if (state.bottles[targetBottle].inoculated) {
    return { next: state, status: 'already_inoculated' };
  }
  if (!state.bottles[targetBottle].uncapped) {
    return { next: state, status: 'bottle_capped' };
  }

  return {
    next: {
      ...state,
      s1TipState: targetBottle === 'pa' ? 'used_pa' : 'used_ca',
      bottles: {
        ...state.bottles,
        [targetBottle]: {
          ...state.bottles[targetBottle],
          uncapped: false, // Cap re-seals automatically after inoculation for safe horizontal shaking
          inoculated: true,
        },
      },
    },
    status: 'dispensed',
  };
}

export function ejectAetScene1Tip(state: AetState): {
  next: AetState;
  ejected: boolean;
} {
  if (state.s1TipState === 'none') {
    return { next: state, ejected: false };
  }
  return {
    next: { ...state, s1TipState: 'none' },
    ejected: true,
  };
}

export function shakeAetBottle(
  state: AetState,
  bottleId: AetOrganismId,
  deltaSvgDistance: number
): {
  next: AetState;
  status: 'not_inoculated' | 'already_homogenized' | 'shaking' | 'completed';
} {
  const bottle = state.bottles[bottleId];
  if (!bottle.inoculated) {
    return { next: state, status: 'not_inoculated' };
  }
  if (bottle.homogenized) {
    return { next: state, status: 'already_homogenized' };
  }
  const gain = Math.min(26, Math.max(0, deltaSvgDistance * 0.44));
  const nextPct = Math.min(100, bottle.homogenizePct + gain);
  const completed = nextPct >= 100;

  return {
    next: {
      ...state,
      bottles: {
        ...state.bottles,
        [bottleId]: {
          ...bottle,
          homogenizePct: Math.round(nextPct),
          homogenized: completed,
        },
      },
    },
    status: completed ? 'completed' : 'shaking',
  };
}

export function isAetScene1Complete(state: AetState): boolean {
  return (
    state.bottles.pa.homogenized &&
    state.bottles.ca.homogenized &&
    state.s1TipState === 'none'
  );
}

// ============================================================================
// SCENE 2: DAY 0, 7, 14, 28 NEUTRALIZATION, L-SPREADER & ROTARY TIME DIAL
// ============================================================================

export function getActiveAetDay(state: AetState): AetDay {
  return AET_DAYS[Math.max(0, Math.min(AET_DAYS.length - 1, state.currentDayIndex))];
}

export function getRotaryDialAngleDeg(dayIndex: number): number {
  const idx = Math.max(0, Math.min(AET_DIAL_ANGLES_DEG.length - 1, dayIndex));
  return AET_DIAL_ANGLES_DEG[idx];
}

/**
 * Converts a pointer angle relative to the rotary dial center (0° = 12 o'clock,
 * clockwise positive in [-180, 180]) into whether it has rotated clockwise far enough
 * to snap into the next sequential day detent.
 */
export function shouldRotaryDialSnapNext(
  pointerAngleFromTopDeg: number,
  currentDayIndex: number
): boolean {
  if (currentDayIndex < 0 || currentDayIndex >= AET_DIAL_ANGLES_DEG.length - 1) {
    return false;
  }
  const currentAngle = AET_DIAL_ANGLES_DEG[currentDayIndex];
  const nextAngle = AET_DIAL_ANGLES_DEG[currentDayIndex + 1];
  const midpoint = (currentAngle + nextAngle) / 2;
  // Require clockwise progress past midpoint while staying within the active upper/right arc
  return pointerAngleFromTopDeg >= midpoint && pointerAngleFromTopDeg <= nextAngle + 40;
}

export function attachAetScene2Tip(state: AetState): {
  next: AetState;
  changed: boolean;
  reason?: 'already_loaded' | 'eject_first';
} {
  if (
    state.s2TipState === 'clean' ||
    state.s2TipState === 'loaded_product' ||
    state.s2TipState === 'loaded_neutralized'
  ) {
    return { next: state, changed: false, reason: 'already_loaded' };
  }
  if (state.s2TipState === 'used') {
    return { next: state, changed: false, reason: 'eject_first' };
  }
  return {
    next: { ...state, s2TipState: 'clean' },
    changed: true,
  };
}

export function aspirateAetProductForDay(state: AetState): {
  next: AetState;
  status: 'aspirated' | 'no_tip' | 'already_loaded' | 'reused_tip_violation' | 'day_already_done';
} {
  const day = getActiveAetDay(state);
  const dState = state.days[day];
  if (dState.plated || dState.dropDispensed || dState.deLoaded) {
    return { next: state, status: 'day_already_done' };
  }
  if (state.s2TipState === 'none') {
    return { next: state, status: 'no_tip' };
  }
  if (state.s2TipState === 'used') {
    return {
      next: { ...state, s2TipReuseViolations: state.s2TipReuseViolations + 1 },
      status: 'reused_tip_violation',
    };
  }
  if (state.s2TipState !== 'clean') {
    return { next: state, status: 'already_loaded' };
  }
  return {
    next: { ...state, s2TipState: 'loaded_product' },
    status: 'aspirated',
  };
}

export function dispenseAetIntoNeutralizer(state: AetState): {
  next: AetState;
  status: 'neutralizer_loaded' | 'not_loaded_product' | 'already_loaded';
} {
  const day = getActiveAetDay(state);
  const dState = state.days[day];
  if (dState.deLoaded) {
    return { next: state, status: 'already_loaded' };
  }
  if (state.s2TipState !== 'loaded_product') {
    return { next: state, status: 'not_loaded_product' };
  }
  return {
    next: {
      ...state,
      s2TipState: 'clean', // same sterile assay aliquot tip may aspirate neutralized broth after swirl
      days: {
        ...state.days,
        [day]: {
          ...dState,
          deLoaded: true,
        },
      },
    },
    status: 'neutralizer_loaded',
  };
}

export function swirlAetNeutralizerTube(
  state: AetState,
  deltaSvgDistance: number
): {
  next: AetState;
  status: 'not_loaded' | 'already_neutralized' | 'swirling' | 'completed';
} {
  const day = getActiveAetDay(state);
  const dState = state.days[day];
  if (!dState.deLoaded) {
    return { next: state, status: 'not_loaded' };
  }
  if (dState.deNeutralized) {
    return { next: state, status: 'already_neutralized' };
  }
  const gain = Math.min(28, Math.max(0, deltaSvgDistance * 0.48));
  const nextPct = Math.min(100, dState.deSwirlPct + gain);
  const completed = nextPct >= 100;
  return {
    next: {
      ...state,
      days: {
        ...state.days,
        [day]: {
          ...dState,
          deSwirlPct: Math.round(nextPct),
          deNeutralized: completed,
        },
      },
    },
    status: completed ? 'completed' : 'swirling',
  };
}

export function aspirateAetNeutralizedSample(state: AetState): {
  next: AetState;
  status: 'aspirated' | 'not_neutralized' | 'no_tip' | 'already_plated';
} {
  const day = getActiveAetDay(state);
  const dState = state.days[day];
  if (dState.plated || dState.dropDispensed) {
    return { next: state, status: 'already_plated' };
  }
  if (!dState.deNeutralized) {
    return { next: state, status: 'not_neutralized' };
  }
  if (state.s2TipState === 'none' || state.s2TipState === 'used') {
    return { next: state, status: 'no_tip' };
  }
  return {
    next: { ...state, s2TipState: 'loaded_neutralized' },
    status: 'aspirated',
  };
}

export function plateAetSampleOntoAgar(state: AetState): {
  next: AetState;
  status: 'drop_dispensed' | 'carryover_violation' | 'not_loaded' | 'already_plated';
} {
  const day = getActiveAetDay(state);
  const dState = state.days[day];
  if (dState.plated || dState.dropDispensed) {
    return { next: state, status: 'already_plated' };
  }
  // CRITICAL MISTAKE PHYSICS: plating un-neutralized product directly onto agar!
  if (state.s2TipState === 'loaded_product') {
    return {
      next: {
        ...state,
        directPlateViolations: state.directPlateViolations + 1,
      },
      status: 'carryover_violation',
    };
  }
  if (state.s2TipState !== 'loaded_neutralized') {
    return { next: state, status: 'not_loaded' };
  }
  return {
    next: {
      ...state,
      s2TipState: 'used',
      days: {
        ...state.days,
        [day]: {
          ...dState,
          dropDispensed: true,
        },
      },
    },
    status: 'drop_dispensed',
  };
}

export function spreadAetAgarPlate(
  state: AetState,
  deltaSvgDistance: number
): {
  next: AetState;
  status: 'no_drop' | 'already_plated' | 'spreading' | 'completed';
} {
  const day = getActiveAetDay(state);
  const dState = state.days[day];
  if (dState.plated) {
    return { next: state, status: 'already_plated' };
  }
  if (!dState.dropDispensed) {
    return { next: state, status: 'no_drop' };
  }
  const gain = Math.min(26, Math.max(0, deltaSvgDistance * 0.45));
  const nextPct = Math.min(100, dState.spreadPct + gain);
  const completed = nextPct >= 100;
  return {
    next: {
      ...state,
      days: {
        ...state.days,
        [day]: {
          ...dState,
          spreadPct: Math.round(nextPct),
          plated: completed,
        },
      },
    },
    status: completed ? 'completed' : 'spreading',
  };
}

export function ejectAetScene2Tip(state: AetState): {
  next: AetState;
  ejected: boolean;
} {
  if (state.s2TipState === 'none') {
    return { next: state, ejected: false };
  }
  return {
    next: { ...state, s2TipState: 'none' },
    ejected: true,
  };
}

export function advanceAetDayIndex(
  state: AetState,
  targetDayIndex: number
): {
  next: AetState;
  status: 'advanced' | 'current_day_incomplete' | 'eject_tip_first' | 'invalid_jump';
} {
  const clamped = Math.max(0, Math.min(AET_DAYS.length - 1, targetDayIndex));
  if (clamped <= state.currentDayIndex) {
    return { next: state, status: 'invalid_jump' };
  }
  const activeDay = getActiveAetDay(state);
  if (!state.days[activeDay].plated) {
    return { next: state, status: 'current_day_incomplete' };
  }
  if (state.s2TipState === 'used') {
    return { next: state, status: 'eject_tip_first' };
  }
  // Enforce sequential Day 0 -> Day 7 -> Day 14 -> Day 28 progression
  const nextIndex = Math.min(state.currentDayIndex + 1, clamped);
  return {
    next: {
      ...state,
      currentDayIndex: nextIndex,
      s2TipState: 'none',
    },
    status: 'advanced',
  };
}

export function countRecordedAetDays(state: AetState): number {
  return AET_DAYS.filter((d) => state.days[d].plated).length;
}

export function isAetScene2Complete(state: AetState): boolean {
  return AET_DAYS.every((d) => state.days[d].plated) && state.s2TipState === 'none';
}

// ============================================================================
// SCENE 3: LOG REDUCTION MATH & USP <51> EVALUATION
// ============================================================================

export function buildDay14ReductionOptions(state: AetState): number[] {
  const exact = computeLogReduction(state.curves.pa[0], state.curves.pa[14]);
  const rawOffsets = [-1.2, 0.8, 1.4, -0.6];
  const set = new Set<number>([exact]);
  for (const off of rawOffsets) {
    const candidate = Number(Math.max(0.2, Math.min(5.5, exact + off)).toFixed(1));
    if (Math.abs(candidate - exact) >= 0.4) {
      set.add(candidate);
    }
    if (set.size >= 4) break;
  }
  let fallback = 0.5;
  while (set.size < 4) {
    const cand = Number((exact + fallback).toFixed(1));
    if (!set.has(cand)) set.add(cand);
    fallback += 0.7;
  }
  return Array.from(set).sort((a, b) => a - b);
}

export function selectAetDay14Reduction(state: AetState, val: number): AetState {
  return { ...state, selectedDay14Reduction: val };
}

export function selectAetVerdict(state: AetState, verdict: AetVerdictChoice): AetState {
  return { ...state, selectedVerdict: verdict };
}

export function isAetReadyToSubmit(state: AetState): boolean {
  return state.selectedDay14Reduction !== null && state.selectedVerdict !== null;
}

export interface AetEvaluationRow {
  label: { en: string; ar: string };
  target: { en: string; ar: string };
  yours: { en: string; ar: string };
  inSpec: boolean;
  monoValues?: boolean;
}

export interface AetDiagnosis {
  severity: 'ok' | 'warning' | 'critical';
  title: { en: string; ar: string };
  body: { en: string; ar: string };
}

export interface AetEvaluationResult {
  passed: boolean;
  accuracyScore: number;
  xpEarned: number;
  expectedDay14Reduction: number;
  expectedVerdict: AetVerdictChoice;
  paDay7Reduction: number;
  paDay14Reduction: number;
  paDay28DeltaFrom14: number;
  caMaxDeltaFrom0: number;
  rows: AetEvaluationRow[];
  diagnoses: AetDiagnosis[];
}

export function evaluateAetRun(state: AetState): AetEvaluationResult {
  const cat = AET_CATEGORIES[state.categoryId];
  const paDay7Reduction = computeLogReduction(state.curves.pa[0], state.curves.pa[7]);
  const paDay14Reduction = computeLogReduction(state.curves.pa[0], state.curves.pa[14]);
  const paDay28DeltaFrom14 = Number((state.curves.pa[28] - state.curves.pa[14]).toFixed(1));
  const caMaxDeltaFrom0 = Number(
    Math.max(
      state.curves.ca[7] - state.curves.ca[0],
      state.curves.ca[14] - state.curves.ca[0],
      state.curves.ca[28] - state.curves.ca[0]
    ).toFixed(1)
  );

  const expectedVerdict = getExpectedAetVerdict(state.categoryId, state.curves);
  const mathCorrect =
    state.selectedDay14Reduction !== null &&
    Math.abs(state.selectedDay14Reduction - paDay14Reduction) <= 0.15;
  const verdictCorrect = state.selectedVerdict === expectedVerdict;

  // 4-part 100-point rubric
  const asepticViolations =
    state.tipReuseViolations + state.wrongBottleMistakes + state.s2TipReuseViolations;
  const s1Score = Math.max(
    8,
    (isAetScene1Complete(state) ? 25 : 10) - asepticViolations * 6
  );
  const s2Score = Math.max(
    8,
    (isAetScene2Complete(state) ? 25 : 10) - state.directPlateViolations * 7
  );
  const mathScore = mathCorrect ? 25 : 0;
  const verdictScore = verdictCorrect ? 25 : 0;

  const accuracyScore = Math.max(0, Math.min(100, s1Score + s2Score + mathScore + verdictScore));
  const passed = verdictCorrect && accuracyScore >= 75;
  const xpEarned = passed ? AET_XP_REWARD : Math.round((accuracyScore / 100) * 200);

  const rows: AetEvaluationRow[] = [
    {
      label: { en: 'Challenge Volume Rule (≤ 1%)', ar: 'قاعدة حجم اللقاح (\u2066≤ 1%\u2069)' },
      target: {
        en: '0.1 mL / 20 mL (0.5%) · 10⁵–10⁶ CFU/mL',
        ar: '\u20660.1 mL / 20 mL (0.5%) · 10⁵–10⁶ CFU/mL\u2069',
      },
      yours: {
        en: asepticViolations === 0 ? '0.5% Aseptic' : `${asepticViolations} SOP error(s)`,
        ar: asepticViolations === 0 ? '\u20660.5%\u2069 معقّم' : `${asepticViolations} مخالفة تعقيم`,
      },
      inSpec: asepticViolations === 0,
      monoValues: true,
    },
    {
      label: {
        en: 'D/E Preservative Neutralization & L-Spread',
        ar: 'معادلة المادة الحافظة (\u2066D/E Broth\u2069) والفرد',
      },
      target: {
        en: 'Neutralize & spread 4/4 days (0 carryover)',
        ar: 'معادلة وفرد 4/4 أيام (0 ترحيل حافظ)',
      },
      yours: {
        en:
          state.directPlateViolations === 0
            ? '4/4 Days Neutralized & Spread'
            : `${state.directPlateViolations} Carryover alert(s)`,
        ar:
          state.directPlateViolations === 0
            ? 'معادلة وفرد 4/4 أيام'
            : `${state.directPlateViolations} محاولة زرع مباشر`,
      },
      inSpec: state.directPlateViolations === 0,
    },
    {
      label: {
        en: 'P. aeruginosa Day 14 Log Reduction',
        ar: 'تناقص \u2066P. aeruginosa\u2069 اللوغاريتمي (اليوم 14)',
      },
      target: {
        en: `${paDay14Reduction.toFixed(1)} log (Spec ≥ ${cat.bacteriaDay14MinLog.toFixed(1)} log)`,
        ar: `\u2066${paDay14Reduction.toFixed(1)} log\u2069 (المعيار \u2066≥ ${cat.bacteriaDay14MinLog.toFixed(1)} log\u2069)`,
      },
      yours: {
        en:
          state.selectedDay14Reduction !== null
            ? `${state.selectedDay14Reduction.toFixed(1)} log`
            : '—',
        ar:
          state.selectedDay14Reduction !== null
            ? `\u2066${state.selectedDay14Reduction.toFixed(1)} log\u2069`
            : '—',
      },
      inSpec: mathCorrect,
      monoValues: true,
    },
    {
      label: {
        en: 'C. albicans 28-Day NI Check',
        ar: 'فحص عدم الزيادة (\u2066NI\u2069) لـ \u2066C. albicans\u2069',
      },
      target: {
        en: 'NI (≤ +0.5 log₁₀ vs Day 0)',
        ar: 'عدم زيادة (\u2066≤ +0.5 log₁₀\u2069 عن اليوم 0)',
      },
      yours: {
        en: `${caMaxDeltaFrom0 >= 0 ? '+' : ''}${caMaxDeltaFrom0.toFixed(1)} log₁₀`,
        ar: `\u2066${caMaxDeltaFrom0 >= 0 ? '+' : ''}${caMaxDeltaFrom0.toFixed(1)} log₁₀\u2069`,
      },
      inSpec: caMaxDeltaFrom0 <= AET_NI_TOLERANCE_LOG,
      monoValues: true,
    },
    {
      label: { en: 'USP <51> Formulation Verdict', ar: 'قرار \u2066USP <51>\u2069 النهائي للمستحضر' },
      target: {
        en: expectedVerdict === 'pass' ? 'PASS — Preservative Effective' : 'FAIL — Preservative Failed',
        ar: expectedVerdict === 'pass' ? 'مطابق — المادة الحافظة فعّالة' : 'غير مطابق — فشل نظام الحفظ',
      },
      yours: {
        en: state.selectedVerdict === 'pass' ? 'PASS' : 'FAIL',
        ar: state.selectedVerdict === 'pass' ? 'مطابق' : 'غير مطابق',
      },
      inSpec: verdictCorrect,
    },
  ];

  const diagnoses: AetDiagnosis[] = [];

  if (verdictCorrect) {
    diagnoses.push({
      severity: 'ok',
      title: {
        en:
          expectedVerdict === 'pass'
            ? `${cat.categoryCode} Preservative Efficacy Confirmed (PASS)`
            : `${cat.categoryCode} Preservative Failure Correctly Detected (FAIL)`,
        ar:
          expectedVerdict === 'pass'
            ? `تأكيد فعالية المادة الحافظة لـ ${cat.categoryCode} (مطابق)`
            : `رصد صحيح لفشل نظام الحفظ في ${cat.categoryCode} (غير مطابق)`,
      },
      body: {
        en:
          expectedVerdict === 'pass'
            ? `P. aeruginosa achieved ${paDay14Reduction.toFixed(1)} log reduction by Day 14 (≥ ${cat.bacteriaDay14MinLog.toFixed(1)} log) with No Increase through Day 28, and C. albicans stayed within NI (≤ +0.5 log₁₀).`
            : state.scenarioId === 'fail_bacteria_d14'
            ? `P. aeruginosa only declined by ${paDay14Reduction.toFixed(1)} log at Day 14 — below the USP <51> ${cat.categoryCode} threshold of ≥ ${cat.bacteriaDay14MinLog.toFixed(1)} log. Formulation requires preservative re-optimization.`
            : `C. albicans regrew by +${caMaxDeltaFrom0.toFixed(1)} log₁₀ by Day 28, violating the USP <51> No Increase (NI ≤ +0.5 log₁₀) antifungal criterion.`,
        ar:
          expectedVerdict === 'pass'
            ? `حقّقت P. aeruginosa تناقصاً قدره ${paDay14Reduction.toFixed(1)} log باليوم 14 (≥ ${cat.bacteriaDay14MinLog.toFixed(1)} log) دون زيادة باليوم 28، والتزمت C. albicans بشرط عدم الزيادة (≤ +0.5 log₁₀).`
            : state.scenarioId === 'fail_bacteria_d14'
            ? `انخفضت P. aeruginosa بمقدار ${paDay14Reduction.toFixed(1)} log فقط في اليوم 14، وهو أقل من حد USP <51> المطلوب (≥ ${cat.bacteriaDay14MinLog.toFixed(1)} log)؛ لذا يُرفض نظام الحفظ ويُعاد تطويره.`
            : `تكاثرت خميرة C. albicans بمقدار +${caMaxDeltaFrom0.toFixed(1)} log₁₀ في اليوم 28، متجاوزة حد عدم الزيادة (NI ≤ +0.5 log₁₀)، مما يُبطل صلاحية المادة الحافظة.`,
      },
    });
  } else {
    diagnoses.push({
      severity: 'critical',
      title: {
        en: 'USP <51> Acceptance Verdict Mismatch',
        ar: 'عدم تطابق قرار القبول والرفض مع USP <51>',
      },
      body: {
        en: `Expected ${expectedVerdict.toUpperCase()} based on ${cat.categoryCode} criteria (Bacteria Day 14 ≥ ${cat.bacteriaDay14MinLog.toFixed(1)} log; Yeast NI ≤ +0.5 log₁₀).`,
        ar: `القرار الصحيح هو ${expectedVerdict === 'pass' ? 'مطابق (PASS)' : 'غير مطابق (FAIL)'} وفق معايير ${cat.categoryCode} (تناقص البكتيريا باليوم 14 ≥ ${cat.bacteriaDay14MinLog.toFixed(1)} log وعدم زيادة الفطريات ≤ +0.5 log₁₀).`,
      },
    });
  }

  if (state.directPlateViolations > 0) {
    diagnoses.push({
      severity: 'warning',
      title: {
        en: 'Preservative Carryover Attempt Detected',
        ar: 'تنبيه ترحيل المادة الحافظة (Carryover)',
      },
      body: {
        en: 'Plating preserved product directly onto TSA/SDA without D/E Neutralizing Broth causes bacteriostatic carryover and false-negative CFU counts.',
        ar: 'الزرع المباشر للمستحضر المحفوظ على الآغار دون معادلته أولاً في مرق D/E يؤدي لتثبيط كاذب للنمو ونتائج سالبة مضلِّلة.',
      },
    });
  }

  if (asepticViolations > 0) {
    diagnoses.push({
      severity: 'warning',
      title: {
        en: 'Aseptic Tip Discipline Reminder',
        ar: 'ملاحظة حول تعقيم أقماع الماصة',
      },
      body: {
        en: 'Always eject used sterile pipette tips between ATCC challenge suspensions and sampling days to avoid cross-contamination.',
        ar: 'احرص دائماً على تفريغ قمع الماصة المستعمل بين سلالات ATCC وأيام السحب لمنع التلوث المتبادل.',
      },
    });
  }

  return {
    passed,
    accuracyScore,
    xpEarned,
    expectedDay14Reduction: paDay14Reduction,
    expectedVerdict,
    paDay7Reduction,
    paDay14Reduction,
    paDay28DeltaFrom14,
    caMaxDeltaFrom0,
    rows,
    diagnoses,
  };
}

import type { CompendialReferenceInfo } from '../components/studio/StudioResultModal';

/**
 * Pure Scientific & Geometric Simulation Engine for:
 * Antibiotic Susceptibility Testing — Kirby-Bauer Disk Diffusion (CLSI M02 / M100).
 *
 * Zero React/DOM dependencies — 100% unit-testable via `node:test`.
 */

export type KirbyBauerScene = 'inoculation' | 'discs-incubation' | 'measurement';

export type AntibioticDiscId = 'AMP' | 'CIP' | 'GEN' | 'CRO';

export type ClsiCategory = 'S' | 'I' | 'R';

export interface AntibioticDiscSpec {
  id: AntibioticDiscId;
  code: string;
  potencyLabel: string;
  nameEn: string;
  nameAr: string;
  classEn: string;
  classAr: string;
  /** CLSI M100 Enterobacterales breakpoints (mm) */
  rMaxMm: number;
  iMinMm: number;
  iMaxMm: number;
  sMinMm: number;
  /** Canonical E. coli clinical isolate zone diameter (mm) */
  trueZoneMm: number;
  expectedCategory: ClsiCategory;
  accentHex: string;
}

export const KIRBY_PLATE_DIAMETER_MM = 90;
export const KIRBY_PLATE_RADIUS_MM = 45;
export const KIRBY_DISC_DIAMETER_MM = 6;
export const KIRBY_MIN_DISC_SPACING_MM = 24;
export const KIRBY_MIN_RIM_CLEARANCE_MM = 15;
export const KIRBY_AGAR_DEPTH_MM = 4;
export const KIRBY_INCUBATION_TEMP_C = 35;
export const KIRBY_INCUBATION_HOURS = 18;
export const KIRBY_MEASUREMENT_TOLERANCE_MM = 1;

export const KIRBY_COMPENDIAL_REFERENCE: CompendialReferenceInfo = {
  standardCode: 'CLSI M02 / M100',
  standardTitle: {
    ar: 'CLSI M02 / M100 — اختبار حساسية المضادات الحيوية بانتشار الأقراص (كيربي-باور)',
    en: 'CLSI M02 / M100 — Performance Standards for Antimicrobial Disk Susceptibility Tests',
  },
  summary: {
    ar: 'الطريقة المرجعية القياسية لتحديد حساسية البكتيريا للمضادات الحيوية باستخدام معلّق بعكارة 0.5 McFarland، وتخطيط متجانس بزاوية 60° على وسط مولر-هنتون (عمق 4 مم)، وتوزيع الأقراص بتباعد ≥ 24 مم، والحضن عند 35 °C لمدة 16–18 ساعة، ثم قياس أقطار هالات التثبيط وتفسيرها (S / I / R).',
    en: 'Standardized clinical reference method for antimicrobial susceptibility testing using a 0.5 McFarland inoculum, 3-pass 60° confluent lawn streaking on 4 mm Mueller-Hinton Agar, disc spacing ≥ 24 mm (≥ 15 mm from rim), 35 °C incubation for 16–18 h, and millimeter zone interpretation (S / I / R).',
  },
  whyWeTest: {
    ar: 'توجيه الطبيب لاختيار المضاد الحيوي الفعّال بدقة، وتقليل فشل العلاج، والحد من انتشار مقاومة مضادات الميكروبات (AMR).',
    en: 'To guide clinicians toward effective targeted antibiotic therapy, prevent treatment failure, and combat antimicrobial resistance (AMR) stewardship.',
  },
  industries: {
    ar: 'مختبرات الميكروبيولوجيا السريرية بالمستشفيات، مراكز مكافحة العدوى، المختبرات الجامعية الطبية، وأبحاث المضادات الحيوية.',
    en: 'Hospital clinical microbiology laboratories, infectious disease stewardship teams, university microbiology training, and antimicrobial R&D.',
  },
};

export const ANTIBIOTIC_DISCS: readonly AntibioticDiscSpec[] = [
  {
    id: 'AMP',
    code: 'AMP 10',
    potencyLabel: '10 µg',
    nameEn: 'Ampicillin',
    nameAr: 'أمبيسلين',
    classEn: 'Aminopenicillin',
    classAr: 'أمينوبنسلين',
    rMaxMm: 13,
    iMinMm: 14,
    iMaxMm: 16,
    sMinMm: 17,
    trueZoneMm: 8,
    expectedCategory: 'R',
    accentHex: '#E11D48',
  },
  {
    id: 'CIP',
    code: 'CIP 5',
    potencyLabel: '5 µg',
    nameEn: 'Ciprofloxacin',
    nameAr: 'سيبروفلوكساسين',
    classEn: 'Fluoroquinolone',
    classAr: 'فلوروكينولون',
    rMaxMm: 21,
    iMinMm: 22,
    iMaxMm: 25,
    sMinMm: 26,
    trueZoneMm: 28,
    expectedCategory: 'S',
    accentHex: '#0284C7',
  },
  {
    id: 'GEN',
    code: 'GEN 10',
    potencyLabel: '10 µg',
    nameEn: 'Gentamicin',
    nameAr: 'جنتاميسين',
    classEn: 'Aminoglycoside',
    classAr: 'أمينوغليكوزيد',
    rMaxMm: 12,
    iMinMm: 13,
    iMaxMm: 14,
    sMinMm: 15,
    trueZoneMm: 14,
    expectedCategory: 'I',
    accentHex: '#D97706',
  },
  {
    id: 'CRO',
    code: 'CRO 30',
    potencyLabel: '30 µg',
    nameEn: 'Ceftriaxone',
    nameAr: 'سيفترياكسون',
    classEn: '3rd-Gen Cephalosporin',
    classAr: 'سيفالوسبورين جيل 3',
    rMaxMm: 19,
    iMinMm: 20,
    iMaxMm: 22,
    sMinMm: 23,
    trueZoneMm: 26,
    expectedCategory: 'S',
    accentHex: '#059669',
  },
] as const;

export function getAntibioticSpec(id: AntibioticDiscId): AntibioticDiscSpec {
  return ANTIBIOTIC_DISCS.find((d) => d.id === id) ?? ANTIBIOTIC_DISCS[0];
}

export interface PlacedDisc {
  id: AntibioticDiscId;
  /** Position in plate millimeters relative to plate center (0,0); valid radius <= 30 mm */
  xMm: number;
  yMm: number;
  /** Seated flat onto Mueller-Hinton agar via gentle forceps tap/press */
  pressed: boolean;
}

export interface DiscPlacementValidation {
  valid: boolean;
  reason: 'ok' | 'too-close-disc' | 'too-close-rim';
  rimClearanceMm: number;
  minNeighborDistMm: number;
  conflictingDiscId: AntibioticDiscId | null;
}

export interface KirbyBauerState {
  isolateId: string;
  scene: KirbyBauerScene;

  // Scene 1: 0.5 McFarland Inoculation & 3-Pass 60° Lawn Streaking
  swabDipped: boolean;
  wallSqueezePct: number; // 0..100
  swabSqueezed: boolean;
  excessMoistureWarning: boolean;
  /** Current active pass (1, 2, or 3) */
  streakPass: 1 | 2 | 3;
  /** Progress 0..100 for each of the 3 60° passes */
  passProgress: [number, number, number];
  /** Physical plate rotation angle in degrees (0, 60, 120) */
  plateAngleDeg: number;
  /** True when user must physically rotate the plate rim by 60° before next pass */
  awaitingRotation: boolean;
  /** Total lawn coverage 0..100% */
  lawnCoveragePct: number;

  // Scene 2: Antibiotic Disc Placement & 35 °C Incubation
  placedDiscs: PlacedDisc[];
  spacingViolations: number;
  plateInIncubator: boolean;
  incubationStarted: boolean;
  incubationHours: number; // 0..18
  incubationComplete: boolean;

  // Scene 3: Millimeter Ruler Measurement & CLSI S/I/R Classification
  loggedMm: Record<AntibioticDiscId, number | null>;
  selectedCategory: Record<AntibioticDiscId, ClsiCategory | null>;
  submitted: boolean;
}

export interface DiscEvaluationRow {
  id: AntibioticDiscId;
  code: string;
  trueZoneMm: number;
  loggedMm: number | null;
  measurementOk: boolean;
  expectedCategory: ClsiCategory;
  selectedCategory: ClsiCategory | null;
  categoryOk: boolean;
}

export interface KirbyBauerEvaluation {
  passed: boolean;
  accuracyScore: number;
  squeezedSwabOk: boolean;
  threePassLawnOk: boolean;
  spacingOk: boolean;
  allDiscsSeatedOk: boolean;
  incubationOk: boolean;
  allMeasurementsOk: boolean;
  allCategoriesOk: boolean;
  discRows: DiscEvaluationRow[];
}

export function createInitialKirbyBauerState(isolateId = 'EC-2026-418'): KirbyBauerState {
  return {
    isolateId,
    scene: 'inoculation',
    swabDipped: false,
    wallSqueezePct: 0,
    swabSqueezed: false,
    excessMoistureWarning: false,
    streakPass: 1,
    passProgress: [0, 0, 0],
    plateAngleDeg: 0,
    awaitingRotation: false,
    lawnCoveragePct: 0,
    placedDiscs: [],
    spacingViolations: 0,
    plateInIncubator: false,
    incubationStarted: false,
    incubationHours: 0,
    incubationComplete: false,
    loggedMm: {
      AMP: null,
      CIP: null,
      GEN: null,
      CRO: null,
    },
    selectedCategory: {
      AMP: null,
      CIP: null,
      GEN: null,
      CRO: null,
    },
    submitted: false,
  };
}

// ==================== SCENE 1: 0.5 McFARLAND & 3-PASS LAWN STREAKING ====================

export function dipSwabInSuspension(state: KirbyBauerState): KirbyBauerState {
  if (state.swabDipped) return state;
  return {
    ...state,
    swabDipped: true,
  };
}

export function advanceWallSqueeze(
  state: KirbyBauerState,
  pct: number
): KirbyBauerState {
  if (!state.swabDipped) return state;
  const clamped = Math.max(state.wallSqueezePct, Math.min(100, Math.round(pct)));
  return {
    ...state,
    wallSqueezePct: clamped,
    swabSqueezed: clamped >= 100,
  };
}

/**
 * Advances swab lawn streaking for the active pass (1, 2, or 3).
 * - If user streaks before squeezing excess broth on the tube wall, flags `excessMoistureWarning`.
 * - Completing Pass 1 locks Pass 2 behind a physical 60° rim rotation (`awaitingRotation = true`).
 * - Completing Pass 2 locks Pass 3 behind a second 60° rim rotation (`awaitingRotation = true`).
 * - Completing Pass 3 reaches 100% lawn coverage.
 */
export function advanceLawnStreakPass(
  state: KirbyBauerState,
  passPct: number
): { nextState: KirbyBauerState; triggeredMoistureWarning: boolean; passJustCompleted: boolean } {
  if (!state.swabDipped || state.awaitingRotation || state.lawnCoveragePct >= 100) {
    return {
      nextState: state,
      triggeredMoistureWarning: false,
      passJustCompleted: false,
    };
  }

  const triggeredMoistureWarning = !state.swabSqueezed && !state.excessMoistureWarning;
  const passIdx = state.streakPass - 1;
  const prevPassPct = state.passProgress[passIdx];
  const nextPassPct = Math.max(prevPassPct, Math.min(100, Math.round(passPct)));

  const nextPasses: [number, number, number] = [
    state.passProgress[0],
    state.passProgress[1],
    state.passProgress[2],
  ];
  nextPasses[passIdx] = nextPassPct;

  const totalPct = Math.min(
    100,
    Math.round((nextPasses[0] + nextPasses[1] + nextPasses[2]) / 3)
  );
  const passJustCompleted = prevPassPct < 100 && nextPassPct >= 100;
  const awaitingRotation = passJustCompleted && state.streakPass < 3;

  return {
    nextState: {
      ...state,
      excessMoistureWarning: state.excessMoistureWarning || !state.swabSqueezed,
      passProgress: nextPasses,
      awaitingRotation,
      lawnCoveragePct: totalPct,
    },
    triggeredMoistureWarning,
    passJustCompleted,
  };
}

/**
 * Completes a physical 60° plate rim rotation when awaiting rotation between passes.
 * Pass 1 -> 60° (unlocks Pass 2), Pass 2 -> 120° (unlocks Pass 3).
 */
export function completePlateRotation60(state: KirbyBauerState): KirbyBauerState {
  if (!state.awaitingRotation) return state;
  if (state.streakPass === 1) {
    return {
      ...state,
      plateAngleDeg: 60,
      streakPass: 2,
      awaitingRotation: false,
    };
  }
  if (state.streakPass === 2) {
    return {
      ...state,
      plateAngleDeg: 120,
      streakPass: 3,
      awaitingRotation: false,
    };
  }
  return state;
}

export function advanceToDiscPlacementScene(state: KirbyBauerState): KirbyBauerState {
  if (state.lawnCoveragePct < 100) return state;
  return {
    ...state,
    scene: 'discs-incubation',
  };
}

// ==================== SCENE 2: CLSI DISC SPACING & 35 °C INCUBATION ====================

/**
 * Validates CLSI M02 disc spacing rules on a 90 mm Mueller-Hinton plate:
 * 1) Center-to-center distance to every other placed disc must be >= 24 mm.
 * 2) Clearance from the plate rim (45 mm radius) must be >= 15 mm (i.e. center radius <= 30 mm).
 */
export function validateDiscPlacementMm(
  placedDiscs: readonly PlacedDisc[],
  candidateId: AntibioticDiscId,
  xMm: number,
  yMm: number
): DiscPlacementValidation {
  const distFromCenter = Math.hypot(xMm, yMm);
  const rimClearanceMm = Number((KIRBY_PLATE_RADIUS_MM - distFromCenter).toFixed(1));

  let minNeighborDistMm = Infinity;
  let conflictingDiscId: AntibioticDiscId | null = null;

  for (const disc of placedDiscs) {
    if (disc.id === candidateId) continue;
    const d = Math.hypot(xMm - disc.xMm, yMm - disc.yMm);
    if (d < minNeighborDistMm) {
      minNeighborDistMm = d;
      if (d < KIRBY_MIN_DISC_SPACING_MM) {
        conflictingDiscId = disc.id;
      }
    }
  }

  const roundedNeighbor = Number.isFinite(minNeighborDistMm)
    ? Number(minNeighborDistMm.toFixed(1))
    : 90;

  if (conflictingDiscId !== null) {
    return {
      valid: false,
      reason: 'too-close-disc',
      rimClearanceMm,
      minNeighborDistMm: roundedNeighbor,
      conflictingDiscId,
    };
  }

  if (rimClearanceMm < KIRBY_MIN_RIM_CLEARANCE_MM) {
    return {
      valid: false,
      reason: 'too-close-rim',
      rimClearanceMm,
      minNeighborDistMm: roundedNeighbor,
      conflictingDiscId: null,
    };
  }

  return {
    valid: true,
    reason: 'ok',
    rimClearanceMm,
    minNeighborDistMm: roundedNeighbor,
    conflictingDiscId: null,
  };
}

export function placeAntibioticDisc(
  state: KirbyBauerState,
  discId: AntibioticDiscId,
  xMm: number,
  yMm: number
): { nextState: KirbyBauerState; validation: DiscPlacementValidation } {
  const validation = validateDiscPlacementMm(state.placedDiscs, discId, xMm, yMm);
  if (!validation.valid) {
    return {
      nextState: {
        ...state,
        spacingViolations: state.spacingViolations + 1,
      },
      validation,
    };
  }

  const filtered = state.placedDiscs.filter((d) => d.id !== discId);
  const placed: PlacedDisc = {
    id: discId,
    xMm: Number(xMm.toFixed(1)),
    yMm: Number(yMm.toFixed(1)),
    pressed: false,
  };

  return {
    nextState: {
      ...state,
      placedDiscs: [...filtered, placed],
    },
    validation,
  };
}

export function pressAntibioticDisc(
  state: KirbyBauerState,
  discId: AntibioticDiscId
): KirbyBauerState {
  let changed = false;
  const nextDiscs = state.placedDiscs.map((d) => {
    if (d.id === discId && !d.pressed) {
      changed = true;
      return { ...d, pressed: true };
    }
    return d;
  });
  if (!changed) return state;
  return {
    ...state,
    placedDiscs: nextDiscs,
  };
}

export function areAllDiscsSeated(state: KirbyBauerState): boolean {
  return (
    state.placedDiscs.length === ANTIBIOTIC_DISCS.length &&
    state.placedDiscs.every((d) => d.pressed)
  );
}

export function startKirbyIncubation(state: KirbyBauerState): KirbyBauerState {
  if (!areAllDiscsSeated(state) || state.incubationStarted) return state;
  return {
    ...state,
    plateInIncubator: true,
    incubationStarted: true,
  };
}

export function stepKirbyIncubation(
  state: KirbyBauerState,
  deltaHours: number
): KirbyBauerState {
  if (!state.incubationStarted || state.incubationComplete) return state;
  const nextHours = Math.min(
    KIRBY_INCUBATION_HOURS,
    Number((state.incubationHours + deltaHours).toFixed(2))
  );
  return {
    ...state,
    incubationHours: nextHours,
    incubationComplete: nextHours >= KIRBY_INCUBATION_HOURS,
  };
}

export function advanceToMeasurementScene(state: KirbyBauerState): KirbyBauerState {
  if (!state.incubationComplete) return state;
  return {
    ...state,
    scene: 'measurement',
  };
}

// ==================== SCENE 3: ZONE MEASUREMENT & CLSI M100 S/I/R ====================

export function classifyZoneDiameter(
  spec: AntibioticDiscSpec,
  diameterMm: number
): ClsiCategory {
  if (diameterMm <= spec.rMaxMm) return 'R';
  if (diameterMm >= spec.sMinMm) return 'S';
  return 'I';
}

export function isMeasurementWithinTolerance(
  trueZoneMm: number,
  loggedMm: number | null
): boolean {
  if (loggedMm === null || !Number.isFinite(loggedMm)) return false;
  return Math.abs(trueZoneMm - loggedMm) <= KIRBY_MEASUREMENT_TOLERANCE_MM;
}

export function logDiscMeasurement(
  state: KirbyBauerState,
  discId: AntibioticDiscId,
  measuredMm: number
): KirbyBauerState {
  const clamped = Math.max(6, Math.min(45, Math.round(measuredMm)));
  return {
    ...state,
    loggedMm: {
      ...state.loggedMm,
      [discId]: clamped,
    },
  };
}

export function selectDiscCategory(
  state: KirbyBauerState,
  discId: AntibioticDiscId,
  category: ClsiCategory
): KirbyBauerState {
  return {
    ...state,
    selectedCategory: {
      ...state.selectedCategory,
      [discId]: category,
    },
  };
}

export function areAllDiscsEvaluated(state: KirbyBauerState): boolean {
  return ANTIBIOTIC_DISCS.every(
    (d) => state.loggedMm[d.id] !== null && state.selectedCategory[d.id] !== null
  );
}

/**
 * Evaluates the complete Kirby-Bauer CLSI M02 / M100 run:
 * - Measurement accuracy within ±1 mm for each of 4 antibiotics (32 pts = 8 pts each)
 * - Correct CLSI S/I/R classification for each of 4 antibiotics (40 pts = 10 pts each)
 * - Inoculum moisture control (wall squeeze before streaking) (8 pts)
 * - Complete 3-pass 60° lawn streaking (6 pts)
 * - Zero CLSI disc spacing violations (>= 24 mm apart, >= 15 mm rim) (8 pts, -4 per violation capped at 8)
 * - Flat disc seating + 35 °C / 18 h incubation (6 pts)
 */
export function evaluateKirbyBauerRun(
  state: KirbyBauerState
): KirbyBauerEvaluation {
  const discRows: DiscEvaluationRow[] = ANTIBIOTIC_DISCS.map((spec) => {
    const logged = state.loggedMm[spec.id];
    const selected = state.selectedCategory[spec.id];
    const measurementOk = isMeasurementWithinTolerance(spec.trueZoneMm, logged);
    const categoryOk = selected === spec.expectedCategory;
    return {
      id: spec.id,
      code: spec.code,
      trueZoneMm: spec.trueZoneMm,
      loggedMm: logged,
      measurementOk,
      expectedCategory: spec.expectedCategory,
      selectedCategory: selected,
      categoryOk,
    };
  });

  const squeezedSwabOk = state.swabSqueezed && !state.excessMoistureWarning;
  const threePassLawnOk = state.lawnCoveragePct >= 100 && state.plateAngleDeg >= 120;
  const spacingOk = state.spacingViolations === 0;
  const allDiscsSeatedOk = areAllDiscsSeated(state);
  const incubationOk = state.incubationComplete;
  const allMeasurementsOk = discRows.every((r) => r.measurementOk);
  const allCategoriesOk = discRows.every((r) => r.categoryOk);

  let score = 0;
  for (const row of discRows) {
    if (row.measurementOk) score += 8;
    if (row.categoryOk) score += 10;
  }
  if (squeezedSwabOk) score += 8;
  if (threePassLawnOk) score += 6;
  score += Math.max(0, 8 - state.spacingViolations * 4);
  if (allDiscsSeatedOk && incubationOk) score += 6;

  const accuracyScore = Math.max(0, Math.min(100, Math.round(score)));
  const passed =
    accuracyScore >= 80 &&
    allCategoriesOk &&
    discRows.filter((r) => r.measurementOk).length >= 3;

  return {
    passed,
    accuracyScore,
    squeezedSwabOk,
    threePassLawnOk,
    spacingOk,
    allDiscsSeatedOk,
    incubationOk,
    allMeasurementsOk,
    allCategoriesOk,
    discRows,
  };
}

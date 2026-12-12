import type { CompendialReferenceInfo } from '../components/studio/StudioResultModal';

/**
 * Pure simulation physics, mistake modeling, gridded colony generation, and
 * USP <1231> / ISO 9308-1 grading engine for LabCraft's
 * Pharmaceutical Water Membrane Filtration (PW / WFI) workbench.
 * Strictly brand-neutral, side-effect free, and unit-tested via node:test.
 */

export type WaterFiltrationScene = 'filtration' | 'transfer' | 'counting';

export type WaterBatchOutcome = 'pass' | 'fail';

export type WaterVerdictId = 'pass' | 'fail';

export type WaterColonyHue = 'cream' | 'pale-yellow' | 'translucent' | 'pinkish';

export interface WaterColony {
  id: string;
  /** Normalized position in [-0.76, 0.76] inside the circular gridded membrane */
  x: number;
  y: number;
  /** Visual radius in SVG units (within 260x260 dish viewBox) */
  radius: number;
  hue: WaterColonyHue;
  /** Grid coordinate label such as "B3" or "D5" */
  gridCell: string;
}

export interface TrappedBubble {
  id: string;
  x: number;
  y: number;
  radius: number;
  smoothed: boolean;
}

export const WATER_SAMPLE_VOLUME_ML = 100;
export const WATER_MEMBRANE_PORE_UM = 0.45;
export const WATER_WFI_ACTION_LIMIT_CFU = 10; // ≤ 10 CFU / 100 mL
export const WATER_PW_ACTION_LIMIT_CFU_PER_ML = 100; // ≤ 100 CFU / mL
export const WATER_R2A_INCUBATION_DAYS = 5;
export const WATER_R2A_TEMP_RANGE = '30–35 °C';

export const WATER_FILTRATION_COMPENDIAL_REFERENCE: CompendialReferenceInfo = {
  standardCode: 'USP <1231> / ISO 9308-1',
  standardTitle: {
    ar: 'USP <1231> — Water for Pharmaceutical Purposes & ISO 9308-1',
    en: 'USP <1231> — Water for Pharmaceutical Purposes & ISO 9308-1',
  },
  summary: {
    ar: 'الطريقة المرجعية للترشيح الغشائي عبر غشاء نترات السليلوز الشبكي (0.45 µm) لحجم 100 mL من مياه الحقن (WFI)، متبوعاً بنقل الغشاء بدون فقاعات هواء على وسط R2A وحضنه عند 30–35 °C لمدة 5 أيام لعدّ المستعمرات ومقارنتها بحد الإجراء الدستوري (WFI ≤ 10 CFU / 100 mL).',
    en: 'Compendial membrane filtration of 100 mL Water for Injection (WFI) through a sterile 0.45 µm gridded cellulose nitrate filter, bubble-free rolling transfer onto low-nutrient R2A agar, 5-day incubation at 30–35 °C, and colony enumeration against the USP <1231> WFI action limit (≤ 10 CFU / 100 mL).',
  },
  whyWeTest: {
    ar: 'مراقبة الحمل الميكروبي في المياه المنقاة (PW) ومياه الحقن (WFI) باستخدام وسط R2A منخفض المغذيات المناسب لرصد البكتيريا المجهَدة بيئياً قبل استخدام المياه في التصنيع الدوائي.',
    en: 'Monitoring microbial bioburden in Purified Water (PW) and Water for Injection (WFI) using low-nutrient R2A agar designed to recover environmentally stressed waterborne bacteria before pharmaceutical manufacturing.',
  },
  industries: {
    ar: 'محطات تحلية وتنقية المياه الدوائية (PW / WFI)، خطوط إنتاج الحقن والمستحضرات العقيمة، ومخابر مراقبة جودة مياه الشرب والأغذية.',
    en: 'Pharmaceutical water purification & WFI loops (PW / WFI), sterile parenteral production lines, and drinking-water & food microbiology QC laboratories.',
  },
};

export interface WaterFiltrationState {
  scene: WaterFiltrationScene;
  sampleCode: string;
  batchOutcome: WaterBatchOutcome;
  actualCfuCount: number;
  colonies: WaterColony[];

  // Scene 1: Sterile Membrane Assembly & Vacuum Filtration of 100 mL WFI
  membranePlacedOnManifold: boolean;
  funnelAssembled: boolean;
  asepticContaminationCount: number;
  offCenterDrops: number;
  funnelSanitized: boolean;
  skippedSanitization: boolean;
  pouredVolumeMl: number; // 0..100
  samplePoured: boolean;
  filteredVolumeMl: number; // 0..100
  sampleFiltered: boolean;
  vacuumPumpOn: boolean;
  vacuumLockAttempts: number;
  funnelClampOpen: boolean;

  // Scene 2: Bubble-Free Membrane Transfer onto R2A Agar & 5-Day Incubation
  forcepsEquipped: boolean;
  membranePicked: boolean;
  rollProgress: number; // 0..1
  membranePlacedOnR2A: boolean;
  hadAbruptDrop: boolean;
  trappedBubbles: TrappedBubble[];
  dishCovered: boolean;
  inIncubator: boolean;
  incubationDay: number; // 0..5
  incubationComplete: boolean;

  // Scene 3: Gridded Colony Counting & USP <1231> Verdict
  markedColonyIds: string[];
  submittedVerdict: WaterVerdictId | null;
}

export interface WaterFiltrationEvaluationResult {
  passed: boolean;
  accuracyScore: number;
  userCount: number;
  actualCount: number;
  countDelta: number;
  expectedVerdict: WaterVerdictId;
  submittedVerdict: WaterVerdictId;
  verdictCorrect: boolean;
  sanitizationOk: boolean;
  asepticHandlingOk: boolean;
  vacuumSafetyOk: boolean;
  bubbleFreeOk: boolean;
  bubblesSmoothedAfterDrop: boolean;
  countAccurate: boolean;
}

const COLONY_HUES: readonly WaterColonyHue[] = [
  'cream',
  'pale-yellow',
  'translucent',
  'pinkish',
];

const GRID_COLS = ['A', 'B', 'C', 'D', 'E', 'F'];

function computeGridCell(x: number, y: number): string {
  const colIdx = Math.max(
    0,
    Math.min(GRID_COLS.length - 1, Math.floor(((x + 0.85) / 1.7) * GRID_COLS.length))
  );
  const rowNum = Math.max(
    1,
    Math.min(6, Math.floor(((y + 0.85) / 1.7) * 6) + 1)
  );
  return `${GRID_COLS[colIdx]}${rowNum}`;
}

/**
 * Generates well-separated, tappable colonies on a circular gridded 0.45 µm membrane.
 */
export function generateMembraneColonies(
  count: number,
  rng: () => number = Math.random
): WaterColony[] {
  const safeCount = Math.max(0, Math.min(28, Math.round(count)));
  const colonies: WaterColony[] = [];
  const minDistance = safeCount > 16 ? 0.21 : 0.25;

  for (let i = 0; i < safeCount; i++) {
    let placed = false;
    for (let attempt = 0; attempt < 90; attempt++) {
      const angle = rng() * Math.PI * 2;
      const dist = Math.sqrt(rng()) * 0.72;
      const x = Math.round(Math.cos(angle) * dist * 1000) / 1000;
      const y = Math.round(Math.sin(angle) * dist * 1000) / 1000;

      const overlaps = colonies.some((other) => {
        const dx = other.x - x;
        const dy = other.y - y;
        return Math.hypot(dx, dy) < minDistance;
      });
      if (!overlaps) {
        const hue = COLONY_HUES[Math.floor(rng() * COLONY_HUES.length)];
        const radius = Math.round((4.8 + rng() * 2.4) * 10) / 10;
        colonies.push({
          id: `col-${i + 1}`,
          x,
          y,
          radius,
          hue,
          gridCell: computeGridCell(x, y),
        });
        placed = true;
        break;
      }
    }

    // Deterministic spiral fallback if random sampling was tight
    if (!placed) {
      const angle = i * 2.39996;
      const dist = Math.min(0.72, 0.14 + Math.sqrt((i + 1) / (safeCount + 1)) * 0.56);
      const x = Math.round(Math.cos(angle) * dist * 1000) / 1000;
      const y = Math.round(Math.sin(angle) * dist * 1000) / 1000;
      colonies.push({
        id: `col-${i + 1}`,
        x,
        y,
        radius: 5.5,
        hue: COLONY_HUES[i % COLONY_HUES.length],
        gridCell: computeGridCell(x, y),
      });
    }
  }

  return colonies;
}

export function pickRandomWaterBatch(rng: () => number = Math.random): {
  outcome: WaterBatchOutcome;
  actualCfuCount: number;
} {
  const isPass = rng() < 0.5;
  if (isPass) {
    // PASS: 0–8 CFU / 100 mL
    const count = Math.floor(rng() * 9); // 0..8 inclusive
    return { outcome: 'pass', actualCfuCount: count };
  }
  // FAIL (Exceeds Action Limit): 14–22 CFU / 100 mL
  const count = 14 + Math.floor(rng() * 9); // 14..22 inclusive
  return { outcome: 'fail', actualCfuCount: count };
}

export function createInitialWaterFiltrationState(options?: {
  outcome?: WaterBatchOutcome;
  actualCfuCount?: number;
  sampleCode?: string;
  rng?: () => number;
}): WaterFiltrationState {
  const rng = options?.rng ?? Math.random;
  const randomBatch = pickRandomWaterBatch(rng);
  const outcome =
    options?.outcome ??
    (options?.actualCfuCount !== undefined
      ? options.actualCfuCount <= WATER_WFI_ACTION_LIMIT_CFU
        ? 'pass'
        : 'fail'
      : randomBatch.outcome);
  const actualCfuCount =
    options?.actualCfuCount !== undefined
      ? Math.max(0, Math.round(options.actualCfuCount))
      : outcome === randomBatch.outcome
        ? randomBatch.actualCfuCount
        : outcome === 'pass'
          ? Math.floor(rng() * 9)
          : 14 + Math.floor(rng() * 9);

  const loopNum = 100 + Math.floor(rng() * 899);

  return {
    scene: 'filtration',
    sampleCode: options?.sampleCode ?? `WFI-L${loopNum}`,
    batchOutcome: outcome,
    actualCfuCount,
    colonies: generateMembraneColonies(actualCfuCount, rng),

    membranePlacedOnManifold: false,
    funnelAssembled: false,
    asepticContaminationCount: 0,
    offCenterDrops: 0,
    funnelSanitized: false,
    skippedSanitization: false,
    pouredVolumeMl: 0,
    samplePoured: false,
    filteredVolumeMl: 0,
    sampleFiltered: false,
    vacuumPumpOn: false,
    vacuumLockAttempts: 0,
    funnelClampOpen: false,

    forcepsEquipped: false,
    membranePicked: false,
    rollProgress: 0,
    membranePlacedOnR2A: false,
    hadAbruptDrop: false,
    trappedBubbles: [],
    dishCovered: false,
    inIncubator: false,
    incubationDay: 0,
    incubationComplete: false,

    markedColonyIds: [],
    submittedVerdict: null,
  };
}

/**
 * Scene 1: Record bare-hand touch on sterile 0.45 µm membrane pack without forceps.
 */
export function recordBareHandMembraneTouch(
  state: WaterFiltrationState
): WaterFiltrationState {
  return {
    ...state,
    asepticContaminationCount: state.asepticContaminationCount + 1,
  };
}

/**
 * Scene 1: Seat sterile 0.45 µm gridded membrane onto the manifold base using forceps.
 * Dropping off-center records an aseptic contamination warning & requires re-centering.
 */
export function placeMembraneOnManifold(
  state: WaterFiltrationState,
  centered: boolean
): {
  nextState: WaterFiltrationState;
  placed: boolean;
  reason?: 'already-placed' | 'off-center';
} {
  if (state.membranePlacedOnManifold) {
    return { nextState: state, placed: false, reason: 'already-placed' };
  }
  if (!centered) {
    return {
      nextState: {
        ...state,
        asepticContaminationCount: state.asepticContaminationCount + 1,
        offCenterDrops: state.offCenterDrops + 1,
      },
      placed: false,
      reason: 'off-center',
    };
  }
  return {
    nextState: {
      ...state,
      membranePlacedOnManifold: true,
    },
    placed: true,
  };
}

/**
 * Scene 1: Snap & lock the sterile filtration funnel onto the manifold base over the membrane.
 */
export function assembleFiltrationFunnel(state: WaterFiltrationState): {
  nextState: WaterFiltrationState;
  assembled: boolean;
  reason?: 'no-membrane' | 'already-assembled';
} {
  if (state.funnelAssembled) {
    return { nextState: state, assembled: false, reason: 'already-assembled' };
  }
  if (!state.membranePlacedOnManifold) {
    return { nextState: state, assembled: false, reason: 'no-membrane' };
  }
  return {
    nextState: {
      ...state,
      funnelAssembled: true,
      funnelSanitized: true,
    },
    assembled: true,
  };
}

/**
 * Scene 1: Flame / sanitize the funnel rim and verify sterile manifold assembly.
 */
export function sanitizeFunnelAssembly(
  state: WaterFiltrationState
): WaterFiltrationState {
  if (state.funnelSanitized && state.membranePlacedOnManifold && state.funnelAssembled) {
    return state;
  }
  return {
    ...state,
    membranePlacedOnManifold: true,
    funnelAssembled: true,
    funnelSanitized: true,
  };
}

/**
 * Scene 1: Smoothly pour 100 mL WFI sample into the graduated funnel (0 -> 100 mL).
 * Mistake physics: pouring before sanitizing the funnel assembly flags skippedSanitization.
 */
export function advanceSamplePour(
  state: WaterFiltrationState,
  deltaMl: number
): {
  nextState: WaterFiltrationState;
  accepted: boolean;
  skippedSanitizationWarning: boolean;
} {
  if (state.samplePoured || state.sampleFiltered) {
    return { nextState: state, accepted: false, skippedSanitizationWarning: false };
  }
  const skippedSanitization = !state.funnelSanitized && state.pouredVolumeMl === 0;
  const nextMl = Math.min(
    WATER_SAMPLE_VOLUME_ML,
    Math.round((state.pouredVolumeMl + Math.max(0, deltaMl)) * 10) / 10
  );
  const done = nextMl >= WATER_SAMPLE_VOLUME_ML;
  return {
    nextState: {
      ...state,
      pouredVolumeMl: nextMl,
      samplePoured: done,
      skippedSanitization: state.skippedSanitization || skippedSanitization,
    },
    accepted: true,
    skippedSanitizationWarning: skippedSanitization,
  };
}

/**
 * Scene 1: Toggle Vacuum Pump ON or OFF.
 */
export function toggleWaterVacuumPump(
  state: WaterFiltrationState,
  forceOn?: boolean
): WaterFiltrationState {
  const nextOn = forceOn !== undefined ? forceOn : !state.vacuumPumpOn;
  return {
    ...state,
    vacuumPumpOn: nextOn,
  };
}

/**
 * Scene 1: Draw the 100 mL sample through the 0.45 µm gridded membrane while vacuum pump is ON.
 * Notice: Pump STAYS ON once filtration finishes so the user must deliberately switch it OFF
 * before opening the funnel clamp (testing USP / SOP vacuum-release safety!).
 */
export function stepWaterVacuumFiltration(
  state: WaterFiltrationState,
  deltaMl: number
): WaterFiltrationState {
  if (!state.vacuumPumpOn || !state.samplePoured || state.sampleFiltered) {
    return state;
  }
  const nextFiltered = Math.min(
    WATER_SAMPLE_VOLUME_ML,
    Math.round((state.filteredVolumeMl + Math.max(0, deltaMl)) * 10) / 10
  );
  const done = nextFiltered >= WATER_SAMPLE_VOLUME_ML;
  return {
    ...state,
    filteredVolumeMl: nextFiltered,
    sampleFiltered: done,
  };
}

/**
 * Scene 1: Open the funnel clamp to access the gridded 0.45 µm membrane.
 * Mistake physics: Attempting to open clamp / lift membrane while vacuum pump is STILL ON
 * locks/warns the user and records a vacuum safety violation!
 */
export function openFunnelClamp(state: WaterFiltrationState): {
  nextState: WaterFiltrationState;
  opened: boolean;
  reason?: 'not-filtered' | 'vacuum-still-on' | 'already-open';
} {
  if (!state.sampleFiltered) {
    return { nextState: state, opened: false, reason: 'not-filtered' };
  }
  if (state.funnelClampOpen) {
    return { nextState: state, opened: false, reason: 'already-open' };
  }
  if (state.vacuumPumpOn) {
    return {
      nextState: {
        ...state,
        vacuumLockAttempts: state.vacuumLockAttempts + 1,
      },
      opened: false,
      reason: 'vacuum-still-on',
    };
  }
  return {
    nextState: {
      ...state,
      funnelClampOpen: true,
    },
    opened: true,
  };
}

/**
 * Transition Scene 1 -> Scene 2 once sample is filtered, vacuum is OFF, and clamp is open.
 */
export function advanceToTransferScene(state: WaterFiltrationState): {
  nextState: WaterFiltrationState;
  accepted: boolean;
  reason?: 'not-filtered' | 'vacuum-still-on' | 'clamp-closed';
} {
  if (!state.sampleFiltered) {
    return { nextState: state, accepted: false, reason: 'not-filtered' };
  }
  if (state.vacuumPumpOn) {
    return {
      nextState: {
        ...state,
        vacuumLockAttempts: state.vacuumLockAttempts + 1,
      },
      accepted: false,
      reason: 'vacuum-still-on',
    };
  }
  if (!state.funnelClampOpen) {
    return { nextState: state, accepted: false, reason: 'clamp-closed' };
  }
  return {
    nextState: {
      ...state,
      scene: 'transfer',
    },
    accepted: true,
  };
}

/**
 * Scene 2: Equip sterile flat-tip forceps.
 */
export function equipSterileForceps(
  state: WaterFiltrationState
): WaterFiltrationState {
  if (state.forcepsEquipped) return state;
  return {
    ...state,
    forcepsEquipped: true,
  };
}

/**
 * Scene 2: Gently pick up the gridded 0.45 µm membrane by its outer edge using flat-tip forceps.
 */
export function pickMembraneEdge(state: WaterFiltrationState): {
  nextState: WaterFiltrationState;
  accepted: boolean;
  reason?: 'need-forceps' | 'already-picked';
} {
  if (!state.forcepsEquipped) {
    return { nextState: state, accepted: false, reason: 'need-forceps' };
  }
  if (state.membranePicked) {
    return { nextState: state, accepted: false, reason: 'already-picked' };
  }
  return {
    nextState: {
      ...state,
      membranePicked: true,
    },
    accepted: true,
  };
}

/**
 * Scene 2: Smoothly roll/lay the gridded membrane edge-to-edge onto R2A agar (grid-side up).
 * Reaching progress >= 0.90 completes a bubble-free placement!
 */
export function advanceMembraneRoll(
  state: WaterFiltrationState,
  progress01: number
): WaterFiltrationState {
  if (!state.membranePicked || state.membranePlacedOnR2A) return state;
  const clamped = Math.max(state.rollProgress, Math.min(1, progress01));
  const placed = clamped >= 0.9;
  return {
    ...state,
    rollProgress: placed ? 1 : Math.round(clamped * 100) / 100,
    membranePlacedOnR2A: placed,
  };
}

/**
 * Scene 2 Mistake Physics: Dropping the membrane abruptly from above traps air bubbles
 * underneath the filter, impairing nutrient diffusion from R2A agar unless smoothed out.
 */
export function dropMembraneAbruptly(
  state: WaterFiltrationState
): WaterFiltrationState {
  if (!state.membranePicked || state.membranePlacedOnR2A) return state;
  const bubbles: TrappedBubble[] = [
    { id: 'bub-1', x: -0.26, y: -0.18, radius: 13, smoothed: false },
    { id: 'bub-2', x: 0.24, y: 0.08, radius: 15, smoothed: false },
    { id: 'bub-3', x: -0.06, y: 0.3, radius: 11, smoothed: false },
  ];
  return {
    ...state,
    rollProgress: 1,
    membranePlacedOnR2A: true,
    hadAbruptDrop: true,
    trappedBubbles: bubbles,
  };
}

/**
 * Scene 2: Gently tap/press a trapped air bubble with flat-tip forceps to smooth it out.
 */
export function smoothTrappedBubble(
  state: WaterFiltrationState,
  bubbleId: string
): WaterFiltrationState {
  if (!state.membranePlacedOnR2A) return state;
  const exists = state.trappedBubbles.some((b) => b.id === bubbleId && !b.smoothed);
  if (!exists) return state;
  return {
    ...state,
    trappedBubbles: state.trappedBubbles.map((b) =>
      b.id === bubbleId ? { ...b, smoothed: true } : b
    ),
  };
}

export function countRemainingBubbles(state: WaterFiltrationState): number {
  return state.trappedBubbles.filter((b) => !b.smoothed).length;
}

/**
 * Scene 2: Cover the R2A Petri dish with its sterile lid.
 */
export function coverR2ADish(state: WaterFiltrationState): WaterFiltrationState {
  if (!state.membranePlacedOnR2A || state.dishCovered) return state;
  return {
    ...state,
    dishCovered: true,
  };
}

/**
 * Scene 2: Place the covered R2A dish into the 30–35 °C incubator.
 */
export function placeDishInIncubator(
  state: WaterFiltrationState
): WaterFiltrationState {
  if (!state.dishCovered || state.inIncubator) return state;
  return {
    ...state,
    inIncubator: true,
  };
}

/**
 * Scene 2: Advance accelerated 5-day R2A incubation at 30–35 °C.
 */
export function advanceR2AIncubationDays(
  state: WaterFiltrationState,
  deltaDays: number
): WaterFiltrationState {
  if (!state.inIncubator || state.incubationComplete) return state;
  const nextDay = Math.min(
    WATER_R2A_INCUBATION_DAYS,
    Math.round((state.incubationDay + Math.max(0, deltaDays)) * 10) / 10
  );
  return {
    ...state,
    incubationDay: nextDay,
    incubationComplete: nextDay >= WATER_R2A_INCUBATION_DAYS,
  };
}

/**
 * Transition Scene 2 -> Scene 3 (Magnified Gridded Membrane Colony Counting).
 */
export function advanceToCountingScene(
  state: WaterFiltrationState
): WaterFiltrationState {
  if (!state.incubationComplete) return state;
  return {
    ...state,
    scene: 'counting',
  };
}

/**
 * Scene 3: Toggle a glowing counter dot on a colony directly on the gridded membrane.
 */
export function toggleColonyMark(
  state: WaterFiltrationState,
  colonyId: string
): WaterFiltrationState {
  if (state.scene !== 'counting') return state;
  const valid = state.colonies.some((c) => c.id === colonyId);
  if (!valid) return state;
  const already = state.markedColonyIds.includes(colonyId);
  return {
    ...state,
    markedColonyIds: already
      ? state.markedColonyIds.filter((id) => id !== colonyId)
      : [...state.markedColonyIds, colonyId],
  };
}

export function clearColonyMarks(
  state: WaterFiltrationState
): WaterFiltrationState {
  if (state.markedColonyIds.length === 0) return state;
  return {
    ...state,
    markedColonyIds: [],
  };
}

/**
 * Final USP <1231> / ISO 9308-1 Evaluation & SOP Accuracy Grading (0–100%).
 */
export function evaluateWaterFiltrationRun(
  state: WaterFiltrationState,
  verdict: WaterVerdictId
): WaterFiltrationEvaluationResult {
  const actualCount = state.actualCfuCount;
  const userCount = state.markedColonyIds.length;
  const countDelta = Math.abs(userCount - actualCount);
  const expectedVerdict: WaterVerdictId =
    actualCount <= WATER_WFI_ACTION_LIMIT_CFU ? 'pass' : 'fail';
  const verdictCorrect = verdict === expectedVerdict;

  const sanitizationOk = state.funnelSanitized && !state.skippedSanitization;
  const asepticHandlingOk = state.asepticContaminationCount === 0;
  const vacuumSafetyOk = state.vacuumLockAttempts === 0;
  const remainingBubbles = countRemainingBubbles(state);
  const bubbleFreeOk = !state.hadAbruptDrop;
  const bubblesSmoothedAfterDrop = state.hadAbruptDrop && remainingBubbles === 0;
  const countAccurate = countDelta === 0;

  let score = 100;
  if (!sanitizationOk) score -= 10;
  if (!asepticHandlingOk) score -= 12;
  if (!vacuumSafetyOk) score -= 15;
  if (state.hadAbruptDrop) {
    score -= remainingBubbles > 0 ? 20 : 8;
  }
  if (countDelta === 1) {
    score -= 6;
  } else if (countDelta === 2) {
    score -= 14;
  } else if (countDelta >= 3) {
    score -= 22;
  }
  if (!verdictCorrect) {
    score -= 30;
  }

  const accuracyScore = Math.max(0, Math.min(100, score));
  const passed =
    verdictCorrect &&
    accuracyScore >= 75 &&
    countDelta <= 1;

  return {
    passed,
    accuracyScore,
    userCount,
    actualCount,
    countDelta,
    expectedVerdict,
    submittedVerdict: verdict,
    verdictCorrect,
    sanitizationOk,
    asepticHandlingOk,
    vacuumSafetyOk,
    bubbleFreeOk,
    bubblesSmoothedAfterDrop,
    countAccurate,
  };
}

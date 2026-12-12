import { LocalizedText } from '../types/lab';

export const MIC_XP_REWARD = 600;

export type MicTrackId = 'saureus-vancomycin' | 'ecoli-meropenem';

export type MicScenarioId =
  | 'susceptible'
  | 'intermediate'
  | 'resistant'
  | 'invalid-sc-turbid'
  | 'invalid-gc-clear';

export type MicSceneId = 'setup' | 1 | 2 | 3;

export type MicVerdictId = 'S' | 'I' | 'R' | 'invalid-qc';

export type MicViolationCode =
  | 'REUSED_TIP_STOCK'
  | 'ANTIBIOTIC_INTO_GC'
  | 'INOCULATED_STERILITY_CONTROL'
  | 'UNSEALED_INCUBATION';

export interface MicViolation {
  code: MicViolationCode;
  points: number;
  label: LocalizedText;
}

/** Standard CLSI M07 2-fold final concentrations across A1 -> A10 (µg/mL) */
export const MIC_FINAL_CONCENTRATIONS: readonly number[] = [
  32, 16, 8, 4, 2, 1, 0.5, 0.25, 0.125, 0.06,
];

/** Pre-inoculation 2× concentrations in A1 -> A10 before adding 50 µL inoculum */
export const MIC_TWO_X_CONCENTRATIONS: readonly number[] = [
  64, 32, 16, 8, 4, 2, 1, 0.5, 0.25, 0.125,
];

export const MIC_WELL_IDS: readonly string[] = [
  'A1',
  'A2',
  'A3',
  'A4',
  'A5',
  'A6',
  'A7',
  'A8',
  'A9',
  'A10',
  'A11',
  'A12',
];

export function formatMicConcentration(conc: number): string {
  if (conc >= 1) return String(conc);
  return String(conc);
}

export interface MicTrackSpec {
  id: MicTrackId;
  organismName: string;
  antibioticName: LocalizedText;
  qcStrain: string;
  incubationHoursLabel: LocalizedText;
  shortBadge: LocalizedText;
  title: LocalizedText;
  breakpointsSummary: LocalizedText;
  description: LocalizedText;
  /** Inclusive upper bound for Susceptible (µg/mL) */
  sMax: number;
  /** Inclusive range for Intermediate (µg/mL) */
  iMin: number;
  iMax: number;
  /** Inclusive lower bound for Resistant (µg/mL) */
  rMin: number;
  /** Well index (0..9) for S / I / R scenarios */
  scenarioMicWellIndex: {
    susceptible: number;
    intermediate: number;
    resistant: number;
  };
}

export const MIC_TRACKS: Record<MicTrackId, MicTrackSpec> = {
  'saureus-vancomycin': {
    id: 'saureus-vancomycin',
    organismName: 'Staphylococcus aureus',
    antibioticName: { ar: 'فانكومايسين (Vancomycin)', en: 'Vancomycin' },
    qcStrain: 'ATCC 29213',
    incubationHoursLabel: { ar: '24 ساعة @ 35 °C (CLSI Vancomycin)', en: '24 h @ 35 °C (CLSI Vancomycin)' },
    shortBadge: { ar: 'S. aureus · Vancomycin', en: 'S. aureus · Vancomycin' },
    title: {
      ar: 'Staphylococcus aureus مقابل Vancomycin',
      en: 'Staphylococcus aureus vs. Vancomycin',
    },
    breakpointsSummary: {
      ar: 'CLSI M100: حساس (S) ≤ 2 | متوسط VISA (I) 4–8 | مقاوم VRSA (R) ≥ 16 µg/mL',
      en: 'CLSI M100: S ≤ 2 µg/mL | I (VISA) 4–8 µg/mL | R (VRSA) ≥ 16 µg/mL',
    },
    description: {
      ar: 'الطريقة المرجعية الذهبية (CLSI M07) لتحديد MIC للفانكومايسين ضد المكورات العنقودية الذهبية (سلالة QC المرجعية ATCC 29213) مع حضن كامل 24 ساعة لكشف سلالات VISA/VRSA.',
      en: 'CLSI M07 gold-standard broth microdilution for Staphylococcus aureus vs. Vancomycin (QC Ref: ATCC 29213) with mandatory 24-hour incubation to detect VISA and VRSA.',
    },
    sMax: 2,
    iMin: 4,
    iMax: 8,
    rMin: 16,
    scenarioMicWellIndex: {
      susceptible: 5, // A6 = 1 µg/mL (S <= 2)
      intermediate: 3, // A4 = 4 µg/mL (I = 4-8, VISA)
      resistant: 1, // A2 = 16 µg/mL (R >= 16, VRSA)
    },
  },
  'ecoli-meropenem': {
    id: 'ecoli-meropenem',
    organismName: 'Escherichia coli',
    antibioticName: { ar: 'ميروبينيم (Meropenem)', en: 'Meropenem' },
    qcStrain: 'ATCC 25922',
    incubationHoursLabel: { ar: '16–20 ساعة @ 35 °C (هوائي)', en: '16–20 h @ 35 °C (Ambient Air)' },
    shortBadge: { ar: 'E. coli · Meropenem', en: 'E. coli · Meropenem' },
    title: {
      ar: 'Escherichia coli مقابل Meropenem',
      en: 'Escherichia coli vs. Meropenem',
    },
    breakpointsSummary: {
      ar: 'CLSI M100: حساس (S) ≤ 1 | متوسط (I) 2 | مقاوم CRE (R) ≥ 4 µg/mL',
      en: 'CLSI M100: S ≤ 1 µg/mL | I 2 µg/mL | R (CRE) ≥ 4 µg/mL',
    },
    description: {
      ar: 'فحص التخفيف الميكروي الدقيق (CLSI M07) لقياس MIC لمضاد الكاربابينيم (Meropenem) ضد الإشريكية القولونية (سلالة QC المرجعية ATCC 25922) وكشف السلالات المقاومة للكاربابينيم (CRE).',
      en: 'CLSI M07 quantitative broth microdilution for Escherichia coli vs. Meropenem (QC Ref: ATCC 25922) to confirm carbapenem susceptibility or Carbapenem-Resistant Enterobacterales (CRE).',
    },
    sMax: 1,
    iMin: 2,
    iMax: 2,
    rMin: 4,
    scenarioMicWellIndex: {
      susceptible: 7, // A8 = 0.25 µg/mL (S <= 1)
      intermediate: 4, // A5 = 2 µg/mL (I = 2)
      resistant: 2, // A3 = 8 µg/mL (R >= 4, CRE)
    },
  },
};

export interface MicWellState {
  index: number; // 0..11
  id: string; // 'A1'..'A12'
  role: 'dilution' | 'gc' | 'sc';
  /** Current liquid volume in µL (0, 50, 100) */
  volumeUl: number;
  /** Has CAMHB base broth been loaded */
  hasCamhb: boolean;
  /** Has antibiotic reached this well */
  hasAntibiotic: boolean;
  /** Pre-inoculation (2×) concentration if serial diluted, else null */
  preInocConcUgMl: number | null;
  /** Final concentration after 50 µL inoculum addition (halves 2× -> final) */
  finalConcUgMl: number | null;
  /** Number of vertical mix pumps completed in Scene 1 (0..3) */
  mixPumps: number;
  /** Has 50 µL bacterial inoculum been dispensed in Scene 2 */
  inoculated: boolean;
}

export type PipetteTipKind = 'none' | 'camhb' | 'stock' | 'serial' | 'inoculum';
export type PipetteLiquidKind = 'empty' | 'camhb' | 'stock' | 'serial-50' | 'inoculum';

export interface MicPipetteState {
  hasTip: boolean;
  tipKind: PipetteTipKind;
  liquid: PipetteLiquidKind;
  volumeUl: number;
  /** Source well index (0..9) when carrying 50 µL serial dilution transfer */
  sourceWellIndex: number | null;
}

export interface MicIncubatedWellReading {
  index: number;
  id: string;
  role: 'dilution' | 'gc' | 'sc';
  finalConcUgMl: number | null;
  /** True if visible bacterial button (>= 2 mm) / turbidity present */
  hasGrowthButton: boolean;
  /** Relative button radius in visual units (0 when clear, 5.5..9.5 when turbid) */
  buttonSize: number;
}

export interface MicMicrodilutionState {
  scene: MicSceneId;
  trackId: MicTrackId;
  scenarioId: MicScenarioId;
  wells: MicWellState[];
  pipette: MicPipetteState;

  // Scene 1 tracking
  camhbLoadedAll: boolean;
  stockLoadedA1: boolean;
  /** Current well index waiting to be transferred FROM (0 -> 9). 10 means A10 -> Waste done */
  serialCursor: number;
  /** When serial transfer has been dispensed into well `pendingMixWell`, user must pump 3x */
  pendingMixWell: number | null;
  final50DiscardedToWaste: boolean;

  // Scene 2 tracking
  inoculatedCount: number; // 0..11 (A1..A11)
  plateSealed: boolean;
  plateIncubated: boolean;

  // Scene 3 tracking
  inspectedWellIndices: number[];
  gcControlReport: 'positive' | 'negative' | null;
  scControlReport: 'clear' | 'turbid' | null;
  selectedMicWellIndex: number | null; // 0..9
  selectedVerdict: MicVerdictId | null;

  violations: MicViolation[];
  submitted: boolean;
}

export interface MicActionResult {
  next: MicMicrodilutionState;
  changed: boolean;
  violation?: MicViolation;
  feedbackKey?: string;
}

export interface MicEvaluation {
  score: number;
  passed: boolean;
  controlsValidExpected: boolean;
  controlsMarkedCorrect: boolean;
  expectedMicWellIndex: number | null;
  expectedMicValueUgMl: number | null;
  micWellCorrect: boolean;
  clickedHighestTurbidMistake: boolean;
  expectedVerdict: MicVerdictId;
  verdictCorrect: boolean;
  violations: MicViolation[];
  debriefSummary: LocalizedText;
}

function createInitialWells(): MicWellState[] {
  return MIC_WELL_IDS.map((id, index) => ({
    index,
    id,
    role: index < 10 ? 'dilution' : index === 10 ? 'gc' : 'sc',
    volumeUl: 0,
    hasCamhb: false,
    hasAntibiotic: false,
    preInocConcUgMl: null,
    finalConcUgMl: null,
    mixPumps: 0,
    inoculated: false,
  }));
}

export function pickRandomMicScenario(rng: () => number = Math.random): MicScenarioId {
  const r = rng();
  if (r < 0.30) return 'susceptible';
  if (r < 0.56) return 'intermediate';
  if (r < 0.80) return 'resistant';
  if (r < 0.90) return 'invalid-sc-turbid';
  return 'invalid-gc-clear';
}

export function createInitialMicState(
  trackId: MicTrackId = 'saureus-vancomycin',
  scene: MicSceneId = 'setup',
  scenarioOverride?: MicScenarioId | null
): MicMicrodilutionState {
  const scenarioId = scenarioOverride ?? pickRandomMicScenario();
  const base: MicMicrodilutionState = {
    scene,
    trackId,
    scenarioId,
    wells: createInitialWells(),
    pipette: {
      hasTip: false,
      tipKind: 'none',
      liquid: 'empty',
      volumeUl: 0,
      sourceWellIndex: null,
    },
    camhbLoadedAll: false,
    stockLoadedA1: false,
    serialCursor: 0,
    pendingMixWell: null,
    final50DiscardedToWaste: false,
    inoculatedCount: 0,
    plateSealed: false,
    plateIncubated: false,
    inspectedWellIndices: [],
    gcControlReport: null,
    scControlReport: null,
    selectedMicWellIndex: null,
    selectedVerdict: null,
    violations: [],
    submitted: false,
  };

  if (scene === 2) {
    return fastForwardToScene2(base);
  }
  if (scene === 3) {
    return fastForwardToScene3(base);
  }
  return base;
}

function fastForwardToScene2(base: MicMicrodilutionState): MicMicrodilutionState {
  const wells: MicWellState[] = base.wells.map((w) => {
    if (w.role === 'dilution') {
      return {
        ...w,
        volumeUl: 50,
        hasCamhb: w.index > 0,
        hasAntibiotic: true,
        preInocConcUgMl: MIC_TWO_X_CONCENTRATIONS[w.index],
        finalConcUgMl: null,
        mixPumps: w.index > 0 ? 3 : 0,
        inoculated: false,
      };
    }
    if (w.role === 'gc') {
      return { ...w, volumeUl: 50, hasCamhb: true, inoculated: false };
    }
    return { ...w, volumeUl: 100, hasCamhb: true, inoculated: false };
  });

  return {
    ...base,
    scene: 2,
    wells,
    pipette: {
      hasTip: false,
      tipKind: 'none',
      liquid: 'empty',
      volumeUl: 0,
      sourceWellIndex: null,
    },
    camhbLoadedAll: true,
    stockLoadedA1: true,
    serialCursor: 10,
    pendingMixWell: null,
    final50DiscardedToWaste: true,
  };
}

function fastForwardToScene3(base: MicMicrodilutionState): MicMicrodilutionState {
  const s2 = fastForwardToScene2(base);
  const wells: MicWellState[] = s2.wells.map((w) => {
    if (w.role === 'dilution') {
      return {
        ...w,
        volumeUl: 100,
        finalConcUgMl: MIC_FINAL_CONCENTRATIONS[w.index],
        inoculated: true,
      };
    }
    if (w.role === 'gc') {
      return { ...w, volumeUl: 100, inoculated: true };
    }
    return { ...w, volumeUl: 100, inoculated: false };
  });

  return {
    ...s2,
    scene: 3,
    wells,
    inoculatedCount: 11,
    plateSealed: true,
    plateIncubated: true,
  };
}

export function startMicRun(
  trackId: MicTrackId,
  scenarioOverride?: MicScenarioId | null
): MicMicrodilutionState {
  return createInitialMicState(trackId, 1, scenarioOverride);
}

function recordViolation(
  state: MicMicrodilutionState,
  code: MicViolationCode,
  points: number,
  label: LocalizedText
): { next: MicMicrodilutionState; violation: MicViolation } {
  const violation: MicViolation = { code, points, label };
  if (state.violations.some((v) => v.code === code)) {
    return { next: state, violation };
  }
  return {
    next: { ...state, violations: [...state.violations, violation] },
    violation,
  };
}

// ============================================================================
// SCENE 1: CAMHB LOADING & 1:2 TWO-FOLD SERIAL DILUTION
// ============================================================================

export function attachSterileTip(state: MicMicrodilutionState): MicActionResult {
  if (state.pipette.hasTip) {
    return { next: state, changed: false };
  }
  return {
    next: {
      ...state,
      pipette: {
        hasTip: true,
        tipKind: 'none',
        liquid: 'empty',
        volumeUl: 0,
        sourceWellIndex: null,
      },
    },
    changed: true,
    feedbackKey: 'tip_attached',
  };
}

export function ejectPipetteToWaste(state: MicMicrodilutionState): MicActionResult {
  // Special critical step: discarding final 50 µL from A10 into Waste Bin!
  if (
    state.scene === 1 &&
    state.pipette.liquid === 'serial-50' &&
    state.pipette.sourceWellIndex === 9 &&
    state.serialCursor === 9 &&
    state.pendingMixWell === null
  ) {
    return {
      next: {
        ...state,
        serialCursor: 10,
        final50DiscardedToWaste: true,
        pipette: {
          hasTip: false,
          tipKind: 'none',
          liquid: 'empty',
          volumeUl: 0,
          sourceWellIndex: null,
        },
      },
      changed: true,
      feedbackKey: 'final_50_discarded',
    };
  }

  if (!state.pipette.hasTip) {
    return { next: state, changed: false };
  }

  return {
    next: {
      ...state,
      pipette: {
        hasTip: false,
        tipKind: 'none',
        liquid: 'empty',
        volumeUl: 0,
        sourceWellIndex: null,
      },
    },
    changed: true,
    feedbackKey: 'tip_ejected',
  };
}

export function aspirateCamhbReservoir(state: MicMicrodilutionState): MicActionResult {
  if (state.scene !== 1 || !state.pipette.hasTip) {
    return { next: state, changed: false };
  }
  if (state.camhbLoadedAll) {
    return { next: state, changed: false };
  }
  return {
    next: {
      ...state,
      pipette: {
        ...state.pipette,
        tipKind: 'camhb',
        liquid: 'camhb',
        volumeUl: 100,
        sourceWellIndex: null,
      },
    },
    changed: true,
    feedbackKey: 'camhb_aspirated',
  };
}

export function dispenseCamhbToWell(
  state: MicMicrodilutionState,
  wellIndex: number
): MicActionResult {
  if (state.scene !== 1 || state.pipette.liquid !== 'camhb') {
    return { next: state, changed: false };
  }
  // CAMHB is loaded into A2..A11 (50 µL) and A12 (100 µL) — NOT A1!
  if (wellIndex < 1 || wellIndex > 11) {
    return { next: state, changed: false };
  }
  const target = state.wells[wellIndex];
  if (target.hasCamhb) {
    return { next: state, changed: false };
  }

  const dispenseVol = wellIndex === 11 ? 100 : 50;
  const wells = state.wells.map((w) =>
    w.index === wellIndex ? { ...w, hasCamhb: true, volumeUl: dispenseVol } : w
  );
  const camhbLoadedAll = wells.slice(1).every((w) => w.hasCamhb);

  return {
    next: {
      ...state,
      wells,
      camhbLoadedAll,
      pipette: camhbLoadedAll
        ? { ...state.pipette, liquid: 'empty', volumeUl: 0 }
        : state.pipette,
    },
    changed: true,
    feedbackKey: camhbLoadedAll ? 'camhb_all_loaded' : 'camhb_well_loaded',
  };
}

export function aspirateAntibioticStock(state: MicMicrodilutionState): MicActionResult {
  if (state.scene !== 1 || !state.pipette.hasTip || !state.camhbLoadedAll || state.stockLoadedA1) {
    return { next: state, changed: false };
  }

  let working = state;
  let violation: MicViolation | undefined;

  // Enforce fresh sterile tip before aspirating 2× antibiotic stock
  if (state.pipette.tipKind === 'camhb') {
    const rec = recordViolation(state, 'REUSED_TIP_STOCK', 8, {
      ar: 'تم استخدام طرف وسط CAMHB لسحب المضاد الحيوي دون تبديله بطرف معقّم جديد.',
      en: 'Reused the CAMHB tip to aspirate 2× antibiotic stock without attaching a fresh sterile tip.',
    });
    working = rec.next;
    violation = rec.violation;
  }

  return {
    next: {
      ...working,
      pipette: {
        ...working.pipette,
        tipKind: 'stock',
        liquid: 'stock',
        volumeUl: 100,
        sourceWellIndex: null,
      },
    },
    changed: true,
    violation,
    feedbackKey: 'stock_aspirated',
  };
}

export function dispenseStockToA1(state: MicMicrodilutionState): MicActionResult {
  if (state.scene !== 1 || state.pipette.liquid !== 'stock' || state.stockLoadedA1) {
    return { next: state, changed: false };
  }

  const wells = state.wells.map((w) =>
    w.index === 0
      ? {
          ...w,
          volumeUl: 100,
          hasAntibiotic: true,
          preInocConcUgMl: MIC_TWO_X_CONCENTRATIONS[0], // 64 µg/mL (2×)
        }
      : w
  );

  return {
    next: {
      ...state,
      wells,
      stockLoadedA1: true,
      serialCursor: 0,
      pipette: {
        ...state.pipette,
        tipKind: 'serial',
        liquid: 'empty',
        volumeUl: 0,
        sourceWellIndex: null,
      },
    },
    changed: true,
    feedbackKey: 'stock_dispensed_a1',
  };
}

export function aspirateSerial50FromWell(
  state: MicMicrodilutionState,
  wellIndex: number
): MicActionResult {
  if (
    state.scene !== 1 ||
    !state.camhbLoadedAll ||
    !state.stockLoadedA1 ||
    !state.pipette.hasTip ||
    state.pipette.liquid !== 'empty' ||
    state.pendingMixWell !== null ||
    state.final50DiscardedToWaste
  ) {
    return { next: state, changed: false };
  }

  if (wellIndex !== state.serialCursor || wellIndex > 9) {
    return { next: state, changed: false };
  }

  const sourceWell = state.wells[wellIndex];
  if (sourceWell.volumeUl < 100) {
    return { next: state, changed: false };
  }

  const wells = state.wells.map((w) =>
    w.index === wellIndex ? { ...w, volumeUl: 50 } : w
  );

  return {
    next: {
      ...state,
      wells,
      pipette: {
        ...state.pipette,
        tipKind: 'serial',
        liquid: 'serial-50',
        volumeUl: 50,
        sourceWellIndex: wellIndex,
      },
    },
    changed: true,
    feedbackKey: wellIndex === 9 ? 'serial_aspirated_a10' : 'serial_aspirated',
  };
}

export function dispenseSerial50ToWell(
  state: MicMicrodilutionState,
  targetWellIndex: number
): MicActionResult {
  if (
    state.scene !== 1 ||
    state.pipette.liquid !== 'serial-50' ||
    state.pipette.sourceWellIndex === null
  ) {
    return { next: state, changed: false };
  }

  const srcIdx = state.pipette.sourceWellIndex;

  // CRITICAL CLSI M07 MISTAKE PHYSICS: dispensing final 50 µL from A10 into A11 (GC)!
  if (srcIdx === 9 && targetWellIndex === 10) {
    const rec = recordViolation(state, 'ANTIBIOTIC_INTO_GC', 12, {
      ar: 'خطأ: أدخلت المضاد الحيوي إلى بئر شاهد النمو GC! يجب التخلص من آخر 50 ميكرولتر في سلة النفايات.',
      en: 'Error: Antibiotic transferred into Growth Control well A11 (GC)! Discard the final 50 µL from A10 into the Biohazard Waste Bin.',
    });
    return {
      next: rec.next,
      changed: false,
      violation: rec.violation,
      feedbackKey: 'antibiotic_into_gc',
    };
  }

  // Must dispense into immediate next dilution well (srcIdx + 1), up to A10 (index 9)
  if (srcIdx >= 9 || targetWellIndex !== srcIdx + 1) {
    return { next: state, changed: false };
  }

  const wells = state.wells.map((w) =>
    w.index === targetWellIndex
      ? {
          ...w,
          volumeUl: 100,
          hasAntibiotic: true,
          preInocConcUgMl: MIC_TWO_X_CONCENTRATIONS[targetWellIndex],
          mixPumps: 0,
        }
      : w
  );

  return {
    next: {
      ...state,
      wells,
      pendingMixWell: targetWellIndex,
      pipette: {
        ...state.pipette,
        liquid: 'empty',
        volumeUl: 0,
        sourceWellIndex: null,
      },
    },
    changed: true,
    feedbackKey: 'serial_dispensed_needs_mix',
  };
}

export function pumpMixSerialWell(
  state: MicMicrodilutionState,
  wellIndex: number
): MicActionResult {
  if (state.scene !== 1 || state.pendingMixWell !== wellIndex) {
    return { next: state, changed: false };
  }

  const target = state.wells[wellIndex];
  const nextPumps = Math.min(3, target.mixPumps + 1);
  const mixDone = nextPumps >= 3;

  const wells = state.wells.map((w) =>
    w.index === wellIndex ? { ...w, mixPumps: nextPumps } : w
  );

  return {
    next: {
      ...state,
      wells,
      pendingMixWell: mixDone ? null : wellIndex,
      serialCursor: mixDone ? wellIndex : state.serialCursor,
    },
    changed: true,
    feedbackKey: mixDone ? 'serial_well_mixed' : 'serial_pump_tick',
  };
}

export function isScene1Complete(state: MicMicrodilutionState): boolean {
  return state.camhbLoadedAll && state.stockLoadedA1 && state.final50DiscardedToWaste;
}

export function advanceToInoculationScene(
  state: MicMicrodilutionState
): MicMicrodilutionState {
  if (!isScene1Complete(state)) return state;
  return {
    ...state,
    scene: 2,
    pipette: {
      hasTip: false,
      tipKind: 'none',
      liquid: 'empty',
      volumeUl: 0,
      sourceWellIndex: null,
    },
  };
}

// ============================================================================
// SCENE 2: 5×10⁵ CFU/mL STANDARDIZED INOCULATION, SEAL & 35 °C INCUBATION
// ============================================================================

export function aspirateBacterialInoculum(state: MicMicrodilutionState): MicActionResult {
  if (state.scene !== 2 || !state.pipette.hasTip || state.inoculatedCount >= 11) {
    return { next: state, changed: false };
  }
  return {
    next: {
      ...state,
      pipette: {
        ...state.pipette,
        tipKind: 'inoculum',
        liquid: 'inoculum',
        volumeUl: 50,
        sourceWellIndex: null,
      },
    },
    changed: true,
    feedbackKey: 'inoculum_aspirated',
  };
}

export function inoculateWell(
  state: MicMicrodilutionState,
  wellIndex: number
): MicActionResult {
  if (state.scene !== 2 || state.pipette.liquid !== 'inoculum') {
    return { next: state, changed: false };
  }

  // CRITICAL MISTAKE PHYSICS: attempting to inoculate A12 (SC — Sterility Control)!
  if (wellIndex === 11) {
    const rec = recordViolation(state, 'INOCULATED_STERILITY_CONTROL', 15, {
      ar: 'تحذير: بئر A12 هو شاهد العقامة SC ويجب أن يبقى خالياً من الجراثيم!',
      en: 'Warning: Well A12 is the Sterility Control (SC) and must remain uninoculated (broth only)!',
    });
    return {
      next: rec.next,
      changed: false,
      violation: rec.violation,
      feedbackKey: 'inoculated_sc_error',
    };
  }

  if (wellIndex < 0 || wellIndex > 10) {
    return { next: state, changed: false };
  }

  const target = state.wells[wellIndex];
  if (target.inoculated) {
    return { next: state, changed: false };
  }

  const wells = state.wells.map((w) =>
    w.index === wellIndex
      ? {
          ...w,
          volumeUl: 100,
          inoculated: true,
          finalConcUgMl: w.role === 'dilution' ? MIC_FINAL_CONCENTRATIONS[w.index] : null,
        }
      : w
  );

  const inoculatedCount = wells.slice(0, 11).filter((w) => w.inoculated).length;

  return {
    next: {
      ...state,
      wells,
      inoculatedCount,
      pipette:
        inoculatedCount >= 11
          ? { ...state.pipette, liquid: 'empty', volumeUl: 0 }
          : state.pipette,
    },
    changed: true,
    feedbackKey: inoculatedCount >= 11 ? 'inoculation_all_done' : 'well_inoculated',
  };
}

export function sealMicroplate(state: MicMicrodilutionState): MicActionResult {
  if (state.scene !== 2 || state.inoculatedCount < 11 || state.plateSealed) {
    return { next: state, changed: false };
  }
  return {
    next: { ...state, plateSealed: true },
    changed: true,
    feedbackKey: 'plate_sealed',
  };
}

export function completeMicIncubation(state: MicMicrodilutionState): MicActionResult {
  if (state.scene !== 2 || state.inoculatedCount < 11 || state.plateIncubated) {
    return { next: state, changed: false };
  }
  let working = state;
  let violation: MicViolation | undefined;
  if (!state.plateSealed) {
    const rec = recordViolation(state, 'UNSEALED_INCUBATION', 8, {
      ar: 'تم إدخال الطبق إلى الحاضنة دون تثبيت الغطاء اللاصق المانع للتبخر.',
      en: 'Microplate incubated without adhesive seal — evaporation alters well concentrations.',
    });
    working = rec.next;
    violation = rec.violation;
  }
  return {
    next: { ...working, plateSealed: true, plateIncubated: true },
    changed: true,
    violation,
    feedbackKey: 'mic_incubated',
  };
}

export function advanceToReadingScene(state: MicMicrodilutionState): MicMicrodilutionState {
  if (!state.plateIncubated) return state;
  return { ...state, scene: 3 };
}

// ============================================================================
// SCENE 3: DARK-FIELD READING MIRROR, CONTROLS & CLSI M100 EVALUATION
// ============================================================================

export function getIncubatedWellReadings(
  trackId: MicTrackId,
  scenarioId: MicScenarioId
): MicIncubatedWellReading[] {
  const track = MIC_TRACKS[trackId];

  const micIndex =
    scenarioId === 'susceptible'
      ? track.scenarioMicWellIndex.susceptible
      : scenarioId === 'intermediate'
      ? track.scenarioMicWellIndex.intermediate
      : scenarioId === 'resistant'
      ? track.scenarioMicWellIndex.resistant
      : track.scenarioMicWellIndex.susceptible;

  return MIC_WELL_IDS.map((id, index) => {
    const role = index < 10 ? 'dilution' : index === 10 ? 'gc' : 'sc';
    const finalConcUgMl = index < 10 ? MIC_FINAL_CONCENTRATIONS[index] : null;

    let hasGrowthButton = false;
    if (role === 'gc') {
      hasGrowthButton = scenarioId !== 'invalid-gc-clear';
    } else if (role === 'sc') {
      hasGrowthButton = scenarioId === 'invalid-sc-turbid';
    } else {
      // Dilution wells A1 (0, 32 µg/mL) -> A10 (9, 0.06 µg/mL)
      // If GC failed (invalid-gc-clear), no bacteria grew anywhere
      if (scenarioId === 'invalid-gc-clear') {
        hasGrowthButton = false;
      } else {
        // Wells at index <= micIndex are inhibited (clear); index > micIndex have growth button!
        hasGrowthButton = index > micIndex;
      }
    }

    // Subtle visual realism: button gets slightly larger as antibiotic drops further below MIC
    let buttonSize = 0;
    if (hasGrowthButton) {
      if (role === 'gc') {
        buttonSize = 9.2;
      } else if (role === 'sc') {
        buttonSize = 7.6;
      } else {
        const stepsBelowMic = Math.max(1, index - micIndex);
        buttonSize = Math.min(9.0, 5.8 + stepsBelowMic * 0.75);
      }
    }

    return {
      index,
      id,
      role,
      finalConcUgMl,
      hasGrowthButton,
      buttonSize,
    };
  });
}

export function markWellInspectedWithMirror(
  state: MicMicrodilutionState,
  wellIndex: number
): MicMicrodilutionState {
  if (wellIndex < 0 || wellIndex > 11) return state;
  if (state.inspectedWellIndices.includes(wellIndex)) return state;
  return {
    ...state,
    inspectedWellIndices: [...state.inspectedWellIndices, wellIndex],
  };
}

export function setControlReadings(
  state: MicMicrodilutionState,
  gc: 'positive' | 'negative' | null,
  sc: 'clear' | 'turbid' | null
): MicMicrodilutionState {
  return {
    ...state,
    gcControlReport: gc,
    scControlReport: sc,
  };
}

export function selectMicWell(
  state: MicMicrodilutionState,
  wellIndex: number | null
): MicMicrodilutionState {
  return {
    ...state,
    selectedMicWellIndex: wellIndex,
  };
}

export function selectMicVerdict(
  state: MicMicrodilutionState,
  verdict: MicVerdictId
): MicMicrodilutionState {
  return {
    ...state,
    selectedVerdict: verdict,
    // If invalid-qc chosen, clear any MIC well requirement cleanly
    selectedMicWellIndex: verdict === 'invalid-qc' ? null : state.selectedMicWellIndex,
  };
}

export function classifyMicValue(trackId: MicTrackId, micUgMl: number): 'S' | 'I' | 'R' {
  const track = MIC_TRACKS[trackId];
  if (micUgMl <= track.sMax) return 'S';
  if (micUgMl >= track.rMin) return 'R';
  return 'I';
}

export function evaluateMicReport(
  state: MicMicrodilutionState
): { next: MicMicrodilutionState; evaluation: MicEvaluation } {
  const track = MIC_TRACKS[state.trackId];
  const isInvalidScenario =
    state.scenarioId === 'invalid-sc-turbid' || state.scenarioId === 'invalid-gc-clear';

  const expectedGc: 'positive' | 'negative' =
    state.scenarioId === 'invalid-gc-clear' ? 'negative' : 'positive';
  const expectedSc: 'clear' | 'turbid' =
    state.scenarioId === 'invalid-sc-turbid' ? 'turbid' : 'clear';

  const controlsMarkedCorrect =
    state.gcControlReport === expectedGc && state.scControlReport === expectedSc;

  let expectedMicWellIndex: number | null = null;
  let expectedMicValueUgMl: number | null = null;
  let expectedVerdict: MicVerdictId = 'invalid-qc';

  if (!isInvalidScenario) {
    expectedMicWellIndex =
      state.scenarioId === 'susceptible'
        ? track.scenarioMicWellIndex.susceptible
        : state.scenarioId === 'intermediate'
        ? track.scenarioMicWellIndex.intermediate
        : track.scenarioMicWellIndex.resistant;
    expectedMicValueUgMl = MIC_FINAL_CONCENTRATIONS[expectedMicWellIndex];
    expectedVerdict = classifyMicValue(state.trackId, expectedMicValueUgMl);
  }

  const micWellCorrect = isInvalidScenario
    ? state.selectedVerdict === 'invalid-qc'
    : state.selectedMicWellIndex === expectedMicWellIndex;

  // Detect #1 student mistake: clicking the highest turbid well (micIndex + 1) instead of lowest clear well!
  const clickedHighestTurbidMistake =
    !isInvalidScenario &&
    expectedMicWellIndex !== null &&
    state.selectedMicWellIndex === expectedMicWellIndex + 1;

  const verdictCorrect = state.selectedVerdict === expectedVerdict;

  let score = 100;
  if (!controlsMarkedCorrect) score -= 20;
  if (!micWellCorrect) score -= 35;
  if (!verdictCorrect) score -= 30;
  for (const v of state.violations) {
    score -= v.points;
  }
  score = Math.max(0, Math.min(100, score));

  const passed =
    verdictCorrect &&
    micWellCorrect &&
    controlsMarkedCorrect &&
    score >= 70;

  let debriefSummary: LocalizedText;
  if (state.scenarioId === 'invalid-sc-turbid') {
    debriefSummary = {
      ar: 'فشل ضبط الجودة (Invalid QC): أظهر بئر شاهد العقامة SC (A12) تعكّراً/زراً جرثومياً، مما يدل على تلوث وسط CAMHB أو خطأ في التلقيح؛ وفق معيار CLSI M07 يُرفض الاختبار بالكامل وتُعاد التجربة بوسط وأطراف معقّمة جديدة.',
      en: 'Invalid QC Run: Sterility Control well A12 (SC) showed visible turbidity/growth, indicating contaminated CAMHB broth or pipetting cross-contamination. Per CLSI M07, the entire run must be rejected and repeated.',
    };
  } else if (state.scenarioId === 'invalid-gc-clear') {
    debriefSummary = {
      ar: 'فشل ضبط الجودة (Invalid QC): بقي بئر شاهد النمو GC (A11) رائقاً بلا نمو، مما يعني فشل حيوية اللقاح الجرثومي أو انتقال المضاد الحيوي إلى A11؛ لا يجوز اعتماد قراءة MIC ويجب إعادة الاختبار.',
      en: 'Invalid QC Run: Growth Control well A11 (GC) remained crystal clear with no bacterial button, indicating non-viable inoculum or antibiotic carryover into GC. No MIC may be reported; repeat the assay.',
    };
  } else {
    const concStr = `${expectedMicValueUgMl} µg/mL`;
    const catAr =
      expectedVerdict === 'S'
        ? 'حساس (Susceptible — S)'
        : expectedVerdict === 'I'
        ? 'متوسط (Intermediate — I)'
        : 'مقاوم (Resistant — R)';
    const catEn =
      expectedVerdict === 'S'
        ? 'Susceptible (S)'
        : expectedVerdict === 'I'
        ? 'Intermediate (I)'
        : 'Resistant (R)';
    debriefSummary = {
      ar: `ضبط الجودة صالح (GC موجب + و SC رائق −). أقل تركيز رائق تماماً دون زر جرثومي هو البئر ${MIC_WELL_IDS[expectedMicWellIndex!]} (${concStr})؛ وبمقارنته مع نقاط القطع CLSI M100 (${track.breakpointsSummary.ar}) يُصنّف العزل: ${catAr}.`,
      en: `Controls valid (GC positive button + / SC crystal clear −). The lowest concentration well with complete visual inhibition is ${MIC_WELL_IDS[expectedMicWellIndex!]} (${concStr}); per CLSI M100 breakpoints (${track.breakpointsSummary.en}), this isolate is classified as ${catEn}.`,
    };
  }

  return {
    next: { ...state, submitted: true },
    evaluation: {
      score,
      passed,
      controlsValidExpected: !isInvalidScenario,
      controlsMarkedCorrect,
      expectedMicWellIndex,
      expectedMicValueUgMl,
      micWellCorrect,
      clickedHighestTurbidMistake,
      expectedVerdict,
      verdictCorrect,
      violations: state.violations,
      debriefSummary,
    },
  };
}

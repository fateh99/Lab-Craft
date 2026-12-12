/**
 * Pure simulation engine for Most Probable Number (MPN) Coliform Detection —
 * 3x3 Serial Dilution & Durham Tubes (ISO 4831 / FDA BAM Ch. 4 / APHA 9221).
 * Zero React or DOM dependencies — 100% deterministic & unit-testable.
 * Brand-neutral Food, Dairy & Water QC microbiology protocol.
 */

export type MpnTrackId = 'water' | 'food';
export type MpnSceneId = 'track-select' | 1 | 2 | 3;
export type MpnVerdictChoice = 'pass' | 'fail';

export type MpnScenarioId =
  | 'water_pass_000'
  | 'water_fail_210'
  | 'water_fail_310'
  | 'food_pass_100'
  | 'food_fail_320'
  | 'food_fail_210';

export const MPN_XP_REWARD = 520;
export const MPN_GAS_THRESHOLD_PCT = 10;

export interface MpnDilutionSetSpec {
  index: 0 | 1 | 2;
  shortLabel: string;
  volumeLabel: string;
  brothStrength: '2x' | '1x';
  brothLabel: string;
  accentHex: string;
  bgTintHex: string;
  middleFactorMassOrVol: number; // mL (water) or g (food)
}

export interface MpnTrackProfile {
  id: MpnTrackId;
  standardCode: string;
  title: { en: string; ar: string };
  sampleName: { en: string; ar: string };
  unit: string;
  qcLimitText: { en: string; ar: string };
  /** Maximum acceptable MPN index (strictly < 3 for potable water, <= 10 for pasteurized milk) */
  passPredicate: (mpnValue: number, isLessThanThree: boolean) => boolean;
  sets: readonly [MpnDilutionSetSpec, MpnDilutionSetSpec, MpnDilutionSetSpec];
  sampleBottleFill: string;
  sampleBottleStroke: string;
  sampleLiquidFill: string;
}

export const MPN_TRACKS: Record<MpnTrackId, MpnTrackProfile> = {
  water: {
    id: 'water',
    standardCode: 'APHA 9221',
    title: {
      en: 'Drinking / Process Water (APHA 9221)',
      ar: 'مياه الشرب أو الإنتاج (\u2066APHA 9221\u2069)',
    },
    sampleName: {
      en: 'Municipal / Process Water Sample (100 mL)',
      ar: 'عينة مياه شرب / إنتاج (\u2066100 mL\u2069)',
    },
    unit: 'MPN / 100 mL',
    qcLimitText: {
      en: 'Potable Water Limit: < 3 MPN / 100 mL (Absent)',
      ar: 'حد مياه الشرب الصالحة: \u2066< 3 MPN / 100 mL\u2069 (خالية)',
    },
    passPredicate: (mpnValue, isLessThanThree) => isLessThanThree || mpnValue < 3,
    sets: [
      {
        index: 0,
        shortLabel: '10 mL',
        volumeLabel: '10 mL (2× LST)',
        brothStrength: '2x',
        brothLabel: '2× LST',
        accentHex: '#0284c7',
        bgTintHex: '#e0f2fe',
        middleFactorMassOrVol: 10,
      },
      {
        index: 1,
        shortLabel: '1 mL',
        volumeLabel: '1.0 mL (1× LST)',
        brothStrength: '1x',
        brothLabel: '1× LST',
        accentHex: '#0d9488',
        bgTintHex: '#ccfbf1',
        middleFactorMassOrVol: 1,
      },
      {
        index: 2,
        shortLabel: '0.1 mL',
        volumeLabel: '0.1 mL (1× LST)',
        brothStrength: '1x',
        brothLabel: '1× LST',
        accentHex: '#d97706',
        bgTintHex: '#fef3c7',
        middleFactorMassOrVol: 0.1,
      },
    ],
    sampleBottleFill: '#e0f2fe',
    sampleBottleStroke: '#0284c7',
    sampleLiquidFill: '#bae6fd',
  },
  food: {
    id: 'food',
    standardCode: 'ISO 4831 / FDA BAM',
    title: {
      en: 'Pasteurized Milk / Food Homogenate (ISO 4831 / FDA BAM)',
      ar: 'الحليب المبستر / عينة غذائية (\u2066ISO 4831 / FDA BAM\u2069)',
    },
    sampleName: {
      en: 'Pasteurized Milk / 1:10 Food Homogenate',
      ar: 'حليب مبستر / متجانس غذائي (\u20661:10\u2069)',
    },
    unit: 'MPN / g',
    qcLimitText: {
      en: 'Pasteurized Milk Coliform Limit: ≤ 10 MPN / mL (or g)',
      ar: 'حد القولونيات للحليب المبستر: \u2066≤ 10 MPN / mL\u2069',
    },
    passPredicate: (mpnValue) => mpnValue <= 10,
    sets: [
      {
        index: 0,
        shortLabel: '10⁻¹',
        volumeLabel: '10⁻¹ (0.1 g)',
        brothStrength: '1x',
        brothLabel: '1× LST',
        accentHex: '#0284c7',
        bgTintHex: '#e0f2fe',
        middleFactorMassOrVol: 0.1,
      },
      {
        index: 1,
        shortLabel: '10⁻²',
        volumeLabel: '10⁻² (0.01 g)',
        brothStrength: '1x',
        brothLabel: '1× LST',
        accentHex: '#0d9488',
        bgTintHex: '#ccfbf1',
        middleFactorMassOrVol: 0.01,
      },
      {
        index: 2,
        shortLabel: '10⁻³',
        volumeLabel: '10⁻³ (0.001 g)',
        brothStrength: '1x',
        brothLabel: '1× LST',
        accentHex: '#d97706',
        bgTintHex: '#fef3c7',
        middleFactorMassOrVol: 0.001,
      },
    ],
    sampleBottleFill: '#fef9c3',
    sampleBottleStroke: '#b45309',
    sampleLiquidFill: '#fef3c7',
  },
};

export interface MpnTableEntry {
  code: string; // e.g. '2-1-0'
  digits: readonly [number, number, number];
  mpnIndex: number; // Numeric value (3.0 represents '< 3.0' when isLessThan === true)
  displayValue: string; // e.g. '< 3.0', '3.6', '15', '43', '93', '> 1100'
  isLessThan?: boolean;
  isGreaterThan?: boolean;
  ciLow: string;
  ciHigh: string;
}

/**
 * Official 3-Tube MPN Reference Table (FDA BAM Appendix 2 / APHA 9221).
 * Direct lookup gives MPN / 100 mL for (10, 1.0, 0.1 mL) water volumes,
 * and MPN / g (or mL) for (0.1, 0.01, 0.001 g) food/dairy dilutions.
 */
export const MPN_3_TUBE_TABLE: readonly MpnTableEntry[] = [
  { code: '0-0-0', digits: [0, 0, 0], mpnIndex: 0, displayValue: '< 3.0', isLessThan: true, ciLow: '—', ciHigh: '9.5' },
  { code: '0-0-1', digits: [0, 0, 1], mpnIndex: 3.0, displayValue: '3.0', ciLow: '0.15', ciHigh: '9.6' },
  { code: '0-1-0', digits: [0, 1, 0], mpnIndex: 3.0, displayValue: '3.0', ciLow: '0.15', ciHigh: '11' },
  { code: '0-1-1', digits: [0, 1, 1], mpnIndex: 6.1, displayValue: '6.1', ciLow: '1.2', ciHigh: '18' },
  { code: '0-2-0', digits: [0, 2, 0], mpnIndex: 6.2, displayValue: '6.2', ciLow: '1.2', ciHigh: '18' },
  { code: '1-0-0', digits: [1, 0, 0], mpnIndex: 3.6, displayValue: '3.6', ciLow: '0.17', ciHigh: '18' },
  { code: '1-0-1', digits: [1, 0, 1], mpnIndex: 7.2, displayValue: '7.2', ciLow: '1.3', ciHigh: '18' },
  { code: '1-1-0', digits: [1, 1, 0], mpnIndex: 7.4, displayValue: '7.4', ciLow: '1.3', ciHigh: '20' },
  { code: '1-1-1', digits: [1, 1, 1], mpnIndex: 11, displayValue: '11', ciLow: '3.6', ciHigh: '38' },
  { code: '1-2-0', digits: [1, 2, 0], mpnIndex: 11, displayValue: '11', ciLow: '3.6', ciHigh: '42' },
  { code: '2-0-0', digits: [2, 0, 0], mpnIndex: 9.2, displayValue: '9.2', ciLow: '1.4', ciHigh: '38' },
  { code: '2-0-1', digits: [2, 0, 1], mpnIndex: 14, displayValue: '14', ciLow: '3.6', ciHigh: '42' },
  { code: '2-1-0', digits: [2, 1, 0], mpnIndex: 15, displayValue: '15', ciLow: '3.7', ciHigh: '42' },
  { code: '2-1-1', digits: [2, 1, 1], mpnIndex: 20, displayValue: '20', ciLow: '7.0', ciHigh: '89' },
  { code: '2-2-0', digits: [2, 2, 0], mpnIndex: 21, displayValue: '21', ciLow: '4.0', ciHigh: '47' },
  { code: '2-2-1', digits: [2, 2, 1], mpnIndex: 28, displayValue: '28', ciLow: '10', ciHigh: '150' },
  { code: '3-0-0', digits: [3, 0, 0], mpnIndex: 23, displayValue: '23', ciLow: '4.6', ciHigh: '94' },
  { code: '3-0-1', digits: [3, 0, 1], mpnIndex: 38, displayValue: '38', ciLow: '8.7', ciHigh: '110' },
  { code: '3-1-0', digits: [3, 1, 0], mpnIndex: 43, displayValue: '43', ciLow: '9.0', ciHigh: '180' },
  { code: '3-1-1', digits: [3, 1, 1], mpnIndex: 75, displayValue: '75', ciLow: '17', ciHigh: '200' },
  { code: '3-2-0', digits: [3, 2, 0], mpnIndex: 93, displayValue: '93', ciLow: '18', ciHigh: '420' },
  { code: '3-2-1', digits: [3, 2, 1], mpnIndex: 150, displayValue: '150', ciLow: '37', ciHigh: '420' },
  { code: '3-2-2', digits: [3, 2, 2], mpnIndex: 210, displayValue: '210', ciLow: '35', ciHigh: '470' },
  { code: '3-3-0', digits: [3, 3, 0], mpnIndex: 240, displayValue: '240', ciLow: '42', ciHigh: '1000' },
  { code: '3-3-1', digits: [3, 3, 1], mpnIndex: 460, displayValue: '460', ciLow: '90', ciHigh: '2000' },
  { code: '3-3-2', digits: [3, 3, 2], mpnIndex: 1100, displayValue: '1100', ciLow: '180', ciHigh: '4100' },
  { code: '3-3-3', digits: [3, 3, 3], mpnIndex: 1101, displayValue: '> 1100', isGreaterThan: true, ciLow: '420', ciHigh: '—' },
] as const;

export function lookupMpn3Tube(d0: number, d1: number, d2: number): MpnTableEntry {
  const c0 = Math.max(0, Math.min(3, Math.round(d0)));
  const c1 = Math.max(0, Math.min(3, Math.round(d1)));
  const c2 = Math.max(0, Math.min(3, Math.round(d2)));
  const code = `${c0}-${c1}-${c2}`;
  const exact = MPN_3_TUBE_TABLE.find((row) => row.code === code);
  if (exact) return exact;
  // Rare statistically improbable combination fallback (Thomas approximation)
  const approx = Number(((c0 * 4 + c1 * 3 + c2 * 2) * 1.1).toFixed(1));
  return {
    code,
    digits: [c0, c1, c2],
    mpnIndex: approx,
    displayValue: `${approx}`,
    ciLow: `${Math.max(0.5, Number((approx * 0.25).toFixed(1)))}`,
    ciHigh: `${Number((approx * 3.2).toFixed(1))}`,
  };
}

export interface MpnScenarioSpec {
  id: MpnScenarioId;
  trackId: MpnTrackId;
  /** True LST presumptive positive counts per dilution set [Set0, Set1, Set2] */
  presumptiveCounts: readonly [number, number, number];
  /** True BGLB 2% confirmed positive counts per dilution set [Set0, Set1, Set2] */
  confirmedCounts: readonly [number, number, number];
  /** Tube ID that exhibits a false-positive Gram-positive gas result in LST (suppressed in BGLB 2%) */
  falsePositiveTubeId: string;
}

export const MPN_SCENARIOS: Record<MpnScenarioId, MpnScenarioSpec> = {
  water_pass_000: {
    id: 'water_pass_000',
    trackId: 'water',
    presumptiveCounts: [1, 0, 0],
    confirmedCounts: [0, 0, 0],
    falsePositiveTubeId: 's0-r0',
  },
  water_fail_210: {
    id: 'water_fail_210',
    trackId: 'water',
    presumptiveCounts: [3, 1, 0],
    confirmedCounts: [2, 1, 0],
    falsePositiveTubeId: 's0-r2',
  },
  water_fail_310: {
    id: 'water_fail_310',
    trackId: 'water',
    presumptiveCounts: [3, 2, 0],
    confirmedCounts: [3, 1, 0],
    falsePositiveTubeId: 's1-r1',
  },
  food_pass_100: {
    id: 'food_pass_100',
    trackId: 'food',
    presumptiveCounts: [2, 0, 0],
    confirmedCounts: [1, 0, 0],
    falsePositiveTubeId: 's0-r1',
  },
  food_fail_320: {
    id: 'food_fail_320',
    trackId: 'food',
    presumptiveCounts: [3, 2, 1],
    confirmedCounts: [3, 2, 0],
    falsePositiveTubeId: 's2-r0',
  },
  food_fail_210: {
    id: 'food_fail_210',
    trackId: 'food',
    presumptiveCounts: [2, 2, 0],
    confirmedCounts: [2, 1, 0],
    falsePositiveTubeId: 's1-r1',
  },
};

export interface MpnTubeState {
  id: string; // 's0-r0' .. 's2-r2'
  setIndex: 0 | 1 | 2;
  repIndex: 0 | 1 | 2;
  /** Tube starts with an air bubble trapped inside the Durham tube before inoculation */
  hasPreExistingBubble: boolean;
  bubbleExpelled: boolean;
  inoculated: boolean;
  /** True biological outcome after LST 35 °C incubation */
  lstTurbid: boolean;
  lstGasPct: number; // 0..42 (% of Durham tube height; >= 10% is Presumptive +)
  isPresumptivePositive: boolean;
  /** User inspection state in Scene 2A */
  inspected: boolean;
  flaggedPresumptive: boolean;
  /** Confirmed BGLB 2% outcome (only meaningful for presumptive-positive tubes) */
  bglbInoculated: boolean;
  isConfirmedPositive: boolean;
  bglbGasPct: number; // 0..40
  isFalsePositiveSuppressed: boolean;
}

export type MpnPipetteState =
  | 'none'
  | 'clean'
  | 'loaded_s0'
  | 'loaded_s1'
  | 'loaded_s2'
  | 'used_s0'
  | 'used_s1'
  | 'used_s2';

export type MpnLoopState = 'unflamed' | 'hot' | 'cooled' | 'loaded' | 'used';

export interface MpnState {
  trackId: MpnTrackId;
  scenarioId: MpnScenarioId;
  activeScene: MpnSceneId;
  tubes: MpnTubeState[];
  // Scene 1: Presumptive LST inoculation & incubation
  pipetteState: MpnPipetteState;
  lstIncubated: boolean;
  unexpelledBubbleViolations: number;
  wrongStrengthViolations: number;
  wrongDilutionViolations: number;
  tipReuseViolations: number;
  // Scene 2: Magnifier inspection + BGLB 2% aseptic confirmation
  s2Phase: 'inspect' | 'bglb';
  loopState: MpnLoopState;
  loopHeatPct: number; // 0..100
  loopLoadedTubeId: string | null;
  bglbIncubated: boolean;
  loopSterilityViolations: number;
  loopTooHotViolations: number;
  // Scene 3: 3-Digit MPN Code, Table Lookup & QC Verdict
  selectedCode: [number, number, number];
  selectedMpnResult: string | null;
  selectedVerdict: MpnVerdictChoice | null;
}

export function parseMpnTrackOverride(raw: string | null): MpnTrackId | null {
  if (!raw) return null;
  const norm = raw.trim().toLowerCase();
  if (norm === 'water' || norm === 'apha') return 'water';
  if (norm === 'food' || norm === 'dairy' || norm === 'milk' || norm === 'iso') return 'food';
  return null;
}

export function parseMpnScenarioOverride(raw: string | null): MpnScenarioId | null {
  if (!raw) return null;
  const norm = raw.trim().toLowerCase();
  if (norm in MPN_SCENARIOS) return norm as MpnScenarioId;
  if (norm === 'pass') return 'water_pass_000';
  if (norm === 'fail') return 'water_fail_210';
  return null;
}

export function parseMpnSceneOverride(raw: string | null): MpnSceneId | null {
  if (!raw) return null;
  const norm = raw.trim().toLowerCase();
  if (norm === '1') return 1;
  if (norm === '2') return 2;
  if (norm === '3') return 3;
  if (norm === '0' || norm === 'track-select') return 'track-select';
  return null;
}

export function pickRandomMpnScenario(
  trackId: MpnTrackId,
  rng: () => number = Math.random
): MpnScenarioId {
  const pool: MpnScenarioId[] =
    trackId === 'water'
      ? ['water_pass_000', 'water_fail_210', 'water_fail_310']
      : ['food_pass_100', 'food_fail_320', 'food_fail_210'];
  const idx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  return pool[idx];
}

function buildInitialTubes(
  spec: MpnScenarioSpec,
  s1Done: boolean,
  s2Done: boolean
): MpnTubeState[] {
  const tubes: MpnTubeState[] = [];
  const bubbleTubeId = 's0-r1'; // Middle tube of Set 1 always starts with a pre-existing trapped air bubble

  for (const sIdx of [0, 1, 2] as const) {
    const presCount = spec.presumptiveCounts[sIdx];
    for (const rIdx of [0, 1, 2] as const) {
      const id = `s${sIdx}-r${rIdx}`;
      const isPres = rIdx < presCount;
      const isFalsePos = isPres && id === spec.falsePositiveTubeId;
      const isConf = isPres && !isFalsePos;

      // Also include 1 subtle "turbid only, NO gas" tube in negative tubes to test Durham gas reading!
      const isTurbidOnlyNoGas = !isPres && sIdx === 1 && rIdx === 2;

      const lstGasPct = isPres ? 24 + ((sIdx * 5 + rIdx * 7) % 14) : 0;
      const bglbGasPct = isConf ? 22 + ((sIdx * 6 + rIdx * 5) % 15) : 0;

      tubes.push({
        id,
        setIndex: sIdx,
        repIndex: rIdx,
        hasPreExistingBubble: id === bubbleTubeId && !s1Done,
        bubbleExpelled: id === bubbleTubeId ? s1Done : true,
        inoculated: s1Done,
        lstTurbid: isPres || isTurbidOnlyNoGas,
        lstGasPct,
        isPresumptivePositive: isPres,
        inspected: s2Done,
        flaggedPresumptive: s2Done ? isPres : false,
        bglbInoculated: s2Done ? isPres : false,
        isConfirmedPositive: isConf,
        bglbGasPct,
        isFalsePositiveSuppressed: isFalsePos,
      });
    }
  }
  return tubes;
}

export function createInitialMpnState(
  trackId: MpnTrackId = 'water',
  initialScene: MpnSceneId = 'track-select',
  scenarioOverride?: MpnScenarioId | null
): MpnState {
  const resolvedScenario =
    scenarioOverride && MPN_SCENARIOS[scenarioOverride].trackId === trackId
      ? scenarioOverride
      : pickRandomMpnScenario(trackId);
  const spec = MPN_SCENARIOS[resolvedScenario];
  const s1Done = initialScene === 2 || initialScene === 3;
  const s2Done = initialScene === 3;

  return {
    trackId,
    scenarioId: resolvedScenario,
    activeScene: initialScene,
    tubes: buildInitialTubes(spec, s1Done, s2Done),
    pipetteState: 'none',
    lstIncubated: s1Done,
    unexpelledBubbleViolations: 0,
    wrongStrengthViolations: 0,
    wrongDilutionViolations: 0,
    tipReuseViolations: 0,
    s2Phase: s2Done ? 'bglb' : 'inspect',
    loopState: 'unflamed',
    loopHeatPct: 0,
    loopLoadedTubeId: null,
    bglbIncubated: s2Done,
    loopSterilityViolations: 0,
    loopTooHotViolations: 0,
    selectedCode: [0, 0, 0],
    selectedMpnResult: null,
    selectedVerdict: null,
  };
}

export function selectMpnTrack(
  trackId: MpnTrackId,
  scenarioOverride?: MpnScenarioId | null
): MpnState {
  return createInitialMpnState(trackId, 1, scenarioOverride);
}

// ============================================================================
// SCENE 1: PRE-CHECK BUBBLE EXPULSION, 3x3 PIPETTING & 35 °C INCUBATION
// ============================================================================

export function expelDurhamBubble(
  state: MpnState,
  tubeId: string
): { next: MpnState; expelled: boolean } {
  const target = state.tubes.find((t) => t.id === tubeId);
  if (!target || !target.hasPreExistingBubble || target.bubbleExpelled) {
    return { next: state, expelled: false };
  }
  return {
    next: {
      ...state,
      tubes: state.tubes.map((t) =>
        t.id === tubeId
          ? { ...t, hasPreExistingBubble: false, bubbleExpelled: true }
          : t
      ),
    },
    expelled: true,
  };
}

export function attachMpnTip(state: MpnState): {
  next: MpnState;
  changed: boolean;
  reason?: 'already_loaded' | 'eject_first';
} {
  if (
    state.pipetteState === 'clean' ||
    state.pipetteState === 'loaded_s0' ||
    state.pipetteState === 'loaded_s1' ||
    state.pipetteState === 'loaded_s2'
  ) {
    return { next: state, changed: false, reason: 'already_loaded' };
  }
  if (
    state.pipetteState === 'used_s0' ||
    state.pipetteState === 'used_s1' ||
    state.pipetteState === 'used_s2'
  ) {
    return { next: state, changed: false, reason: 'eject_first' };
  }
  return {
    next: { ...state, pipetteState: 'clean' },
    changed: true,
  };
}

export function getLoadedSetIndex(pipetteState: MpnPipetteState): 0 | 1 | 2 | null {
  if (pipetteState === 'loaded_s0') return 0;
  if (pipetteState === 'loaded_s1') return 1;
  if (pipetteState === 'loaded_s2') return 2;
  return null;
}

export function isSetFullyInoculated(state: MpnState, setIndex: 0 | 1 | 2): boolean {
  return state.tubes
    .filter((t) => t.setIndex === setIndex)
    .every((t) => t.inoculated);
}

export function aspirateMpnSource(
  state: MpnState,
  sourceSetIndex: 0 | 1 | 2
): {
  next: MpnState;
  status:
    | 'aspirated'
    | 'no_tip'
    | 'already_loaded_same'
    | 'reused_tip_violation'
    | 'set_already_done';
} {
  if (isSetFullyInoculated(state, sourceSetIndex)) {
    return { next: state, status: 'set_already_done' };
  }
  if (state.pipetteState === 'none') {
    return { next: state, status: 'no_tip' };
  }
  const currentLoaded = getLoadedSetIndex(state.pipetteState);
  if (currentLoaded === sourceSetIndex) {
    return { next: state, status: 'already_loaded_same' };
  }
  if (state.pipetteState !== 'clean') {
    // Reusing a used or differently-loaded tip across dilution levels causes carryover!
    return {
      next: { ...state, tipReuseViolations: state.tipReuseViolations + 1 },
      status: 'reused_tip_violation',
    };
  }
  const nextPipette: MpnPipetteState =
    sourceSetIndex === 0
      ? 'loaded_s0'
      : sourceSetIndex === 1
      ? 'loaded_s1'
      : 'loaded_s2';
  return {
    next: { ...state, pipetteState: nextPipette },
    status: 'aspirated',
  };
}

export function dispenseMpnIntoTube(
  state: MpnState,
  tubeId: string
): {
  next: MpnState;
  status:
    | 'dispensed'
    | 'dispensed_with_bubble_warning'
    | 'set_complete'
    | 'not_loaded'
    | 'already_inoculated'
    | 'wrong_strength_1x'
    | 'wrong_dilution_set';
} {
  const loadedSet = getLoadedSetIndex(state.pipetteState);
  if (loadedSet === null) {
    return { next: state, status: 'not_loaded' };
  }
  const tube = state.tubes.find((t) => t.id === tubeId);
  if (!tube) return { next: state, status: 'not_loaded' };
  if (tube.inoculated) return { next: state, status: 'already_inoculated' };

  // Critical SOP mistake: Dispensing 10 mL water into 1x LST instead of 2x LST
  if (state.trackId === 'water' && loadedSet === 0 && tube.setIndex !== 0) {
    return {
      next: {
        ...state,
        wrongStrengthViolations: state.wrongStrengthViolations + 1,
      },
      status: 'wrong_strength_1x',
    };
  }

  // Dispensing a dilution/volume into the wrong set row
  if (loadedSet !== tube.setIndex) {
    return {
      next: {
        ...state,
        wrongDilutionViolations: state.wrongDilutionViolations + 1,
      },
      status: 'wrong_dilution_set',
    };
  }

  const hadUnexpelledBubble = tube.hasPreExistingBubble && !tube.bubbleExpelled;
  const nextTubes = state.tubes.map((t) =>
    t.id === tubeId ? { ...t, inoculated: true } : t
  );
  const allThreeDone = nextTubes
    .filter((t) => t.setIndex === loadedSet)
    .every((t) => t.inoculated);

  const nextPipette: MpnPipetteState = allThreeDone
    ? loadedSet === 0
      ? 'used_s0'
      : loadedSet === 1
      ? 'used_s1'
      : 'used_s2'
    : state.pipetteState;

  return {
    next: {
      ...state,
      tubes: nextTubes,
      pipetteState: nextPipette,
      unexpelledBubbleViolations:
        state.unexpelledBubbleViolations + (hadUnexpelledBubble ? 1 : 0),
    },
    status: hadUnexpelledBubble
      ? 'dispensed_with_bubble_warning'
      : allThreeDone
      ? 'set_complete'
      : 'dispensed',
  };
}

export function ejectMpnTip(state: MpnState): { next: MpnState; ejected: boolean } {
  if (state.pipetteState === 'none') {
    return { next: state, ejected: false };
  }
  return {
    next: { ...state, pipetteState: 'none' },
    ejected: true,
  };
}

export function areAllLstTubesInoculated(state: MpnState): boolean {
  return state.tubes.every((t) => t.inoculated);
}

export function incubateLstRack(state: MpnState): {
  next: MpnState;
  status: 'incubated' | 'incomplete_inoculation' | 'eject_tip_first' | 'already_incubated';
} {
  if (state.lstIncubated) return { next: state, status: 'already_incubated' };
  if (!areAllLstTubesInoculated(state)) {
    return { next: state, status: 'incomplete_inoculation' };
  }
  if (state.pipetteState !== 'none') {
    return { next: state, status: 'eject_tip_first' };
  }
  return {
    next: { ...state, lstIncubated: true },
    status: 'incubated',
  };
}

export function isMpnScene1Complete(state: MpnState): boolean {
  return state.lstIncubated && areAllLstTubesInoculated(state);
}

// ============================================================================
// SCENE 2: MAGNIFIER INSPECTION + BUNSEN FLAME LOOP + BGLB 2% CONFIRMATION
// ============================================================================

export function markTubeInspected(state: MpnState, tubeId: string): MpnState {
  return {
    ...state,
    tubes: state.tubes.map((t) => (t.id === tubeId ? { ...t, inspected: true } : t)),
  };
}

export function togglePresumptiveFlag(
  state: MpnState,
  tubeId: string
): {
  next: MpnState;
  flagged: boolean;
  isActualGasPositive: boolean;
} {
  const tube = state.tubes.find((t) => t.id === tubeId);
  if (!tube) return { next: state, flagged: false, isActualGasPositive: false };
  const nextFlag = !tube.flaggedPresumptive;
  return {
    next: {
      ...state,
      tubes: state.tubes.map((t) =>
        t.id === tubeId ? { ...t, inspected: true, flaggedPresumptive: nextFlag } : t
      ),
    },
    flagged: nextFlag,
    isActualGasPositive: tube.isPresumptivePositive,
  };
}

export function isPresumptiveInspectionComplete(state: MpnState): boolean {
  const presTubes = state.tubes.filter((t) => t.isPresumptivePositive);
  const negTubes = state.tubes.filter((t) => !t.isPresumptivePositive);
  return (
    presTubes.every((t) => t.flaggedPresumptive) &&
    negTubes.every((t) => !t.flaggedPresumptive)
  );
}

export function advanceToBglbConfirmation(state: MpnState): {
  next: MpnState;
  ready: boolean;
} {
  if (!isPresumptiveInspectionComplete(state)) {
    return { next: state, ready: false };
  }
  return {
    next: {
      ...state,
      s2Phase: 'bglb',
      loopState: 'unflamed',
      loopHeatPct: 0,
      loopLoadedTubeId: null,
    },
    ready: true,
  };
}

export function heatMpnLoop(
  state: MpnState,
  deltaPct: number
): { next: MpnState; reachedRedHot: boolean } {
  if (state.loopState === 'hot' || state.loopState === 'cooled') {
    return { next: state, reachedRedHot: false };
  }
  const nextPct = Math.min(100, state.loopHeatPct + Math.max(0, deltaPct));
  const reachedRedHot = nextPct >= 100;
  return {
    next: {
      ...state,
      loopHeatPct: Math.round(nextPct),
      loopState: reachedRedHot ? 'hot' : state.loopState,
      loopLoadedTubeId: null,
    },
    reachedRedHot,
  };
}

export function coolMpnLoop(state: MpnState): MpnState {
  if (state.loopState !== 'hot') return state;
  return {
    ...state,
    loopState: 'cooled',
    loopHeatPct: 0,
  };
}

export function dipLoopInLstTube(
  state: MpnState,
  tubeId: string
): {
  next: MpnState;
  status:
    | 'loaded'
    | 'loop_unsterile'
    | 'loop_too_hot'
    | 'already_transferred'
    | 'not_presumptive';
} {
  const tube = state.tubes.find((t) => t.id === tubeId);
  if (!tube || !tube.isPresumptivePositive) {
    return { next: state, status: 'not_presumptive' };
  }
  if (tube.bglbInoculated) {
    return { next: state, status: 'already_transferred' };
  }
  if (state.loopState === 'hot') {
    return {
      next: { ...state, loopTooHotViolations: state.loopTooHotViolations + 1 },
      status: 'loop_too_hot',
    };
  }
  if (state.loopState !== 'cooled') {
    return {
      next: { ...state, loopSterilityViolations: state.loopSterilityViolations + 1 },
      status: 'loop_unsterile',
    };
  }
  return {
    next: {
      ...state,
      loopState: 'loaded',
      loopLoadedTubeId: tubeId,
    },
    status: 'loaded',
  };
}

export function transferLoopToBglbTube(
  state: MpnState,
  targetTubeId: string
): {
  next: MpnState;
  status: 'transferred' | 'not_loaded' | 'wrong_bglb_tube' | 'already_transferred';
} {
  if (state.loopState !== 'loaded' || !state.loopLoadedTubeId) {
    return { next: state, status: 'not_loaded' };
  }
  if (state.loopLoadedTubeId !== targetTubeId) {
    return { next: state, status: 'wrong_bglb_tube' };
  }
  const target = state.tubes.find((t) => t.id === targetTubeId);
  if (!target || target.bglbInoculated) {
    return { next: state, status: 'already_transferred' };
  }
  return {
    next: {
      ...state,
      loopState: 'used',
      loopLoadedTubeId: null,
      tubes: state.tubes.map((t) =>
        t.id === targetTubeId ? { ...t, bglbInoculated: true } : t
      ),
    },
    status: 'transferred',
  };
}

export function getPresumptivePositiveTubes(state: MpnState): MpnTubeState[] {
  return state.tubes.filter((t) => t.isPresumptivePositive);
}

export function areAllBglbTubesInoculated(state: MpnState): boolean {
  const pres = getPresumptivePositiveTubes(state);
  return pres.length > 0 && pres.every((t) => t.bglbInoculated);
}

export function incubateBglbRack(state: MpnState): {
  next: MpnState;
  status: 'incubated' | 'incomplete_transfers' | 'already_incubated';
} {
  if (state.bglbIncubated) return { next: state, status: 'already_incubated' };
  if (!areAllBglbTubesInoculated(state)) {
    return { next: state, status: 'incomplete_transfers' };
  }
  return {
    next: { ...state, bglbIncubated: true },
    status: 'incubated',
  };
}

export function isMpnScene2Complete(state: MpnState): boolean {
  return state.s2Phase === 'bglb' && state.bglbIncubated;
}

// ============================================================================
// SCENE 3: 3-DIGIT CODE, OFFICIAL MPN TABLE LOOKUP & QC VERDICT
// ============================================================================

export function setSelectedMpnCodeDigit(
  state: MpnState,
  setIndex: 0 | 1 | 2,
  value: number
): MpnState {
  const clamped = Math.max(0, Math.min(3, Math.round(value)));
  const nextCode: [number, number, number] = [...state.selectedCode];
  nextCode[setIndex] = clamped;
  return {
    ...state,
    selectedCode: nextCode,
  };
}

export function selectMpnResultChoice(state: MpnState, value: string): MpnState {
  return { ...state, selectedMpnResult: value };
}

export function selectMpnVerdict(state: MpnState, verdict: MpnVerdictChoice): MpnState {
  return { ...state, selectedVerdict: verdict };
}

export function isMpnReadyToSubmit(state: MpnState): boolean {
  return state.selectedMpnResult !== null && state.selectedVerdict !== null;
}

export function getTrueConfirmedCode(state: MpnState): [number, number, number] {
  const counts: [number, number, number] = [0, 0, 0];
  for (const t of state.tubes) {
    if (t.isConfirmedPositive) counts[t.setIndex] += 1;
  }
  return counts;
}

export function getTruePresumptiveCode(state: MpnState): [number, number, number] {
  const counts: [number, number, number] = [0, 0, 0];
  for (const t of state.tubes) {
    if (t.isPresumptivePositive) counts[t.setIndex] += 1;
  }
  return counts;
}

export function formatMpnResultLabel(entry: MpnTableEntry, trackId: MpnTrackId): string {
  const unit = MPN_TRACKS[trackId].unit;
  return `${entry.displayValue} ${unit}`;
}

export function buildMpnResultChoices(state: MpnState): string[] {
  const conf = getTrueConfirmedCode(state);
  const pres = getTruePresumptiveCode(state);
  const confEntry = lookupMpn3Tube(conf[0], conf[1], conf[2]);
  const presEntry = lookupMpn3Tube(pres[0], pres[1], pres[2]);

  const set = new Set<string>([
    formatMpnResultLabel(confEntry, state.trackId),
    formatMpnResultLabel(presEntry, state.trackId), // Classic distractor: reading unconfirmed LST!
  ]);

  const distractorCodes: Array<[number, number, number]> =
    state.trackId === 'water'
      ? [
          [0, 0, 0],
          [1, 0, 0],
          [2, 1, 0],
          [3, 1, 0],
          [3, 2, 0],
        ]
      : [
          [1, 0, 0],
          [2, 0, 0],
          [2, 1, 0],
          [3, 1, 0],
          [3, 2, 0],
        ];

  for (const [a, b, c] of distractorCodes) {
    if (set.size >= 4) break;
    set.add(formatMpnResultLabel(lookupMpn3Tube(a, b, c), state.trackId));
  }

  return Array.from(set).slice(0, 4);
}

export interface MpnEvaluationRow {
  label: { en: string; ar: string };
  target: { en: string; ar: string };
  yours: { en: string; ar: string };
  inSpec: boolean;
  monoValues?: boolean;
}

export interface MpnDiagnosis {
  severity: 'ok' | 'warning' | 'critical';
  title: { en: string; ar: string };
  body: { en: string; ar: string };
}

export interface MpnEvaluationResult {
  passed: boolean;
  accuracyScore: number;
  xpEarned: number;
  expectedCode: string;
  expectedMpnLabel: string;
  expectedEntry: MpnTableEntry;
  expectedVerdict: MpnVerdictChoice;
  rows: MpnEvaluationRow[];
  diagnoses: MpnDiagnosis[];
}

export function evaluateMpnRun(state: MpnState): MpnEvaluationResult {
  const track = MPN_TRACKS[state.trackId];
  const conf = getTrueConfirmedCode(state);
  const expectedEntry = lookupMpn3Tube(conf[0], conf[1], conf[2]);
  const expectedCode = expectedEntry.code;
  const expectedMpnLabel = formatMpnResultLabel(expectedEntry, state.trackId);
  const expectedVerdict: MpnVerdictChoice = track.passPredicate(
    expectedEntry.mpnIndex,
    Boolean(expectedEntry.isLessThan)
  )
    ? 'pass'
    : 'fail';

  const userCode = `${state.selectedCode[0]}-${state.selectedCode[1]}-${state.selectedCode[2]}`;
  const codeCorrect = userCode === expectedCode;
  const mpnResultCorrect = state.selectedMpnResult === expectedMpnLabel;
  const verdictCorrect = state.selectedVerdict === expectedVerdict;

  const s1Mistakes =
    state.unexpelledBubbleViolations +
    state.wrongStrengthViolations +
    state.wrongDilutionViolations +
    state.tipReuseViolations;
  const s2Mistakes = state.loopSterilityViolations + state.loopTooHotViolations;

  const s1Score = Math.max(8, (isMpnScene1Complete(state) ? 25 : 10) - s1Mistakes * 5);
  const s2Score = Math.max(8, (isMpnScene2Complete(state) ? 25 : 10) - s2Mistakes * 5);
  const mathScore = (codeCorrect ? 15 : 0) + (mpnResultCorrect ? 15 : 0);
  const verdictScore = verdictCorrect ? 20 : 0;

  const accuracyScore = Math.max(0, Math.min(100, s1Score + s2Score + mathScore + verdictScore));
  const passed = codeCorrect && mpnResultCorrect && verdictCorrect && accuracyScore >= 75;
  const xpEarned = passed ? MPN_XP_REWARD : Math.round((accuracyScore / 100) * 200);

  const rows: MpnEvaluationRow[] = [
    {
      label: {
        en: 'Presumptive LST & Durham Pre-Check',
        ar: 'التلقيح الاحتمالي (\u2066LST\u2069) وفحص فقاعة درهام',
      },
      target: {
        en: 'Bubble expelled · 9/9 tubes · 0 strength/tip errors',
        ar: 'طرد الفقاعة المسبقة · 9/9 أنابيب · 0 مخالفات',
      },
      yours: {
        en: s1Mistakes === 0 ? '9/9 Aseptic' : `${s1Mistakes} SOP warning(s)`,
        ar: s1Mistakes === 0 ? '9/9 معقّم وسليم' : `${s1Mistakes} تنبيه تقني`,
      },
      inSpec: s1Mistakes === 0,
    },
    {
      label: {
        en: 'BGLB 2% Aseptic Loop Confirmation',
        ar: 'التأكيد المعقّم باللهب في \u2066BGLB 2%\u2069',
      },
      target: {
        en: 'Flame loop red-hot & cool · Confirm all Presumptive +',
        ar: 'تلهيب العروة وتبريدها · تأكيد كافة الأنابيب المحتملة',
      },
      yours: {
        en: s2Mistakes === 0 ? 'Confirmed cleanly' : `${s2Mistakes} loop warning(s)`,
        ar: s2Mistakes === 0 ? 'تأكيد معقّم سليم' : `${s2Mistakes} مخالفة عروة`,
      },
      inSpec: s2Mistakes === 0,
    },
    {
      label: {
        en: 'Confirmed 3-Digit BGLB Code',
        ar: 'الرمز الثلاثي المؤكَّد (\u2066BGLB 2%\u2069)',
      },
      target: { en: expectedCode, ar: expectedCode },
      yours: { en: userCode, ar: userCode },
      inSpec: codeCorrect,
      monoValues: true,
    },
    {
      label: {
        en: `Calculated MPN Index (95% CI: ${expectedEntry.ciLow}–${expectedEntry.ciHigh})`,
        ar: `قيمة \u2066MPN\u2069 الإحصائية (ثقة 95%: \u2066${expectedEntry.ciLow}–${expectedEntry.ciHigh}\u2069)`,
      },
      target: { en: expectedMpnLabel, ar: expectedMpnLabel },
      yours: {
        en: state.selectedMpnResult ?? '—',
        ar: state.selectedMpnResult ?? '—',
      },
      inSpec: mpnResultCorrect,
      monoValues: true,
    },
    {
      label: {
        en: `QC Compliance Verdict (${track.standardCode})`,
        ar: `قرار مراقبة الجودة النهائي (\u2066${track.standardCode}\u2069)`,
      },
      target: {
        en: expectedVerdict === 'pass' ? 'PASS — Compliant' : 'FAIL — Coliform Contamination',
        ar: expectedVerdict === 'pass' ? 'مطابق للمواصفة (PASS)' : 'تلوث بالقولونيات — مرفوض (FAIL)',
      },
      yours: {
        en: state.selectedVerdict === 'pass' ? 'PASS' : 'FAIL',
        ar: state.selectedVerdict === 'pass' ? 'مطابق' : 'مرفوض',
      },
      inSpec: verdictCorrect,
    },
  ];

  const diagnoses: MpnDiagnosis[] = [];

  if (codeCorrect && mpnResultCorrect && verdictCorrect) {
    diagnoses.push({
      severity: 'ok',
      title: {
        en:
          expectedVerdict === 'pass'
            ? `Confirmed MPN (${expectedCode} → ${expectedMpnLabel}) Meets ${track.standardCode} Spec`
            : `Coliform Contamination Accurately Detected (${expectedCode} → ${expectedMpnLabel})`,
        ar:
          expectedVerdict === 'pass'
            ? `النتيجة المؤكَّدة (\u2066${expectedCode} → ${expectedMpnLabel}\u2069) مطابقة لمواصفة \u2066${track.standardCode}\u2069`
            : `تم رصد التلوث بالقولونيات بدقة (\u2066${expectedCode} → ${expectedMpnLabel}\u2069)`,
      },
      body: {
        en: `Brilliant Green & Bile Salts in BGLB 2% eliminated the false-positive Gram-positive gas producer from LST, yielding the true confirmed code ${expectedCode} (95% CI: ${expectedEntry.ciLow}–${expectedEntry.ciHigh}). For Fecal Coliforms / E. coli confirmation, transfer BGLB+ tubes to EC Broth at 44.5 °C.`,
        ar: `أوقفت أملاح الصفراء والأخضر اللامع في وسط \u2066BGLB 2%\u2069 نمو البكتيريا موجبة الغرام المسببة للغاز الكاذب في \u2066LST\u2069، فأعطى الاختبار الرمز الحقيقي \u2066${expectedCode}\u2069 (بفاصل ثقة 95%: \u2066${expectedEntry.ciLow}–${expectedEntry.ciHigh}\u2069). وللتأكيد على القولونيات البرازية والإشريكية القولونية، تُنقل الأنابيب الموجبة إلى وسط \u2066EC Broth\u2069 عند \u206644.5 °C\u2069.`,
      },
    });
  } else {
    diagnoses.push({
      severity: 'critical',
      title: {
        en: 'MPN Code, Table Index, or QC Verdict Mismatch',
        ar: 'عدم تطابق الرمز الثلاثي أو قيمة MPN أو قرار الجودة',
      },
      body: {
        en: `Count only BGLB 2% confirmed gas-positive tubes (${expectedCode} → ${expectedMpnLabel}), not unconfirmed LST tubes. Expected verdict: ${expectedVerdict.toUpperCase()} (${track.qcLimitText.en}).`,
        ar: `احسب الأنابيب الموجبة للغاز في وسط BGLB 2% المؤكَّد فقط (${expectedCode} ← ${expectedMpnLabel}) وليس أنابيب LST الاحتمالية. القرار الصحيح: ${expectedVerdict === 'pass' ? 'مطابق (PASS)' : 'مرفوض (FAIL)'}.`,
      },
    });
  }

  if (state.unexpelledBubbleViolations > 0) {
    diagnoses.push({
      severity: 'warning',
      title: {
        en: 'Pre-Existing Durham Air Bubble Warning',
        ar: 'تنبيه فقاعة الهواء المسبقة في أنبوب درهام',
      },
      body: {
        en: 'Always invert or tap tubes to expel pre-existing trapped air from inverted Durham tubes before inoculation to avoid false-positive gas readings.',
        ar: 'احرص دائماً على إمالة الأنبوب لطرد أي فقاعة هواء عالقة داخل أنبوب درهام قبل التلقيح لتفادي قراءة غاز موجبة كاذبة.',
      },
    });
  }

  if (state.wrongStrengthViolations > 0) {
    diagnoses.push({
      severity: 'warning',
      title: {
        en: 'Double-Strength (2× LST) Dilution Rule',
        ar: 'قاعدة الوسط مضاعف القوة (2× LST)',
      },
      body: {
        en: 'Adding 10 mL of water to 10 mL of Single-Strength (1× LST) over-dilutes nutrients and lauryl sulfate; always use 2× Double-Strength LST for 10 mL aliquots.',
        ar: 'إضافة 10 mL من الماء إلى مرق أحادي القوة (1× LST) تخفّف المغذيات واللوريل سلفات؛ يجب استخدام مرق مضاعف القوة (2× LST) لحجم 10 mL.',
      },
    });
  }

  return {
    passed,
    accuracyScore,
    xpEarned,
    expectedCode,
    expectedMpnLabel,
    expectedEntry,
    expectedVerdict,
    rows,
    diagnoses,
  };
}

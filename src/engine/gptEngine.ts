import { LocalizedText } from '../types/lab';

export type GptTrackId = 'tsa' | 'sda';
export type GptSceneId = 'track-select' | 1 | 2 | 3;
export type GptPlateId = 'test' | 'control' | 'negative';
export type GptScenarioId = 'pass' | 'weak_test' | 'contaminated_neg';
export type GptTipState = 'none' | 'sterile' | 'loaded' | 'used';
export type GptSpreaderState = 'fresh' | 'used_test' | 'used_control';
export type GptVerdictChoice = 'pass' | 'fail';

export interface GptTrackProfile {
  id: GptTrackId;
  mediumCode: string;
  mediumName: LocalizedText;
  categoryLabel: LocalizedText;
  primaryStrain: string;
  atccCode: string;
  strainDisplay: LocalizedText;
  additionalStrains: string;
  incubationTempLabel: string;
  incubationTargetC: number;
  incubationWindowLabel: LocalizedText;
  incubationSimulatedDays: number;
  agarFill: string;
  agarRim: string;
  colonyFill: string;
  colonyStroke: string;
  uspReference: string;
}

export const GPT_TRACKS: Record<GptTrackId, GptTrackProfile> = {
  tsa: {
    id: 'tsa',
    mediumCode: 'TSA',
    mediumName: {
      ar: 'آغار هضم الصويا والكازيين (TSA)',
      en: 'Soybean-Casein Digest Agar (TSA)',
    },
    categoryLabel: {
      ar: 'فحص إنماء البكتيريا (Bacterial GPT)',
      en: 'Bacterial Growth Promotion Test',
    },
    primaryStrain: 'Staphylococcus aureus',
    atccCode: 'ATCC 6538',
    strainDisplay: {
      ar: 'المكورات العنقودية الذهبية (S. aureus ATCC 6538)',
      en: 'Staphylococcus aureus (ATCC 6538)',
    },
    additionalStrains: 'B. subtilis ATCC 6633 · P. aeruginosa ATCC 9027',
    incubationTempLabel: '30–35 °C',
    incubationTargetC: 32.5,
    incubationWindowLabel: {
      ar: '≤ 3 أيام (48 ساعة)',
      en: '≤ 3 days (48 h)',
    },
    incubationSimulatedDays: 2,
    agarFill: '#e4ba64',
    agarRim: '#b9882f',
    colonyFill: '#fef9c3',
    colonyStroke: '#ca8a04',
    uspReference: 'USP <61> · USP <71> · ISO 11133',
  },
  sda: {
    id: 'sda',
    mediumCode: 'SDA',
    mediumName: {
      ar: 'آغار سابورو ديكستروز (SDA)',
      en: 'Sabouraud Dextrose Agar (SDA)',
    },
    categoryLabel: {
      ar: 'فحص إنماء الفطريات والخمائر (Fungal GPT)',
      en: 'Fungal & Yeast Growth Promotion Test',
    },
    primaryStrain: 'Candida albicans',
    atccCode: 'ATCC 10231',
    strainDisplay: {
      ar: 'المبيضة البيضاء (C. albicans ATCC 10231)',
      en: 'Candida albicans (ATCC 10231)',
    },
    additionalStrains: 'A. brasiliensis ATCC 16404',
    incubationTempLabel: '20–25 °C',
    incubationTargetC: 22.5,
    incubationWindowLabel: {
      ar: '≤ 5 أيام (72 ساعة)',
      en: '≤ 5 days (72 h)',
    },
    incubationSimulatedDays: 3,
    agarFill: '#f1d9a7',
    agarRim: '#c59e56',
    colonyFill: '#ffffff',
    colonyStroke: '#94a3b8',
    uspReference: 'USP <61> · USP <71> · ISO 11133',
  },
};

export const GPT_PLATE_LIST: readonly GptPlateId[] = ['test', 'control', 'negative'] as const;

export interface GptColony {
  id: string;
  /** Normalized Petri dish coordinates (-0.82 .. 0.82) */
  x: number;
  y: number;
  r: number;
}

export interface GptPlateState {
  id: GptPlateId;
  dropletDeposited: boolean;
  spreadPct: number;
  spreadDone: boolean;
  inIncubator: boolean;
  trueCount: number;
  colonies: GptColony[];
  markedIds: string[];
  confirmedCount: number | null;
}

export interface GptLogEntry {
  id: string;
  scene: 1 | 2 | 3;
  severity: 'info' | 'success' | 'warning';
  text: LocalizedText;
}

export interface GptState {
  trackId: GptTrackId;
  scenarioId: GptScenarioId;
  activeScene: GptSceneId;

  // Scene 1: <=100 CFU Inoculation, Spreading & Incubation
  tipState: GptTipState;
  spreaderState: GptSpreaderState;
  activePlate: GptPlateId;
  plates: Record<GptPlateId, GptPlateState>;
  incubationProgressPct: number;
  incubated: boolean;
  tipReuseViolations: number;
  spreaderReuseViolations: number;
  negInoculationViolations: number;

  // Scene 2: Magnified Colony Counting & Negative Control Check
  negativeObservedSterile: boolean | null;

  // Scene 3: % Recovery & Batch Release Verdict
  selectedRecoveryPct: number | null;
  selectedVerdict: GptVerdictChoice | null;
  submitted: boolean;

  logs: GptLogEntry[];
}

export interface GptEvaluationResult {
  passed: boolean;
  accuracyScore: number;
  xpEarned: number;
  expectedRecoveryPct: number;
  countedRecoveryPct: number;
  expectedVerdict: GptVerdictChoice;
  recoveryInSpec: boolean;
  inoculumInSpec: boolean;
  negControlSterile: boolean;
  testCountAccurate: boolean;
  controlCountAccurate: boolean;
  negObservationCorrect: boolean;
  recoveryChoiceCorrect: boolean;
  verdictCorrect: boolean;
  rows: Array<{
    label: LocalizedText;
    target: LocalizedText;
    yours: LocalizedText;
    inSpec: boolean;
    monoValues?: boolean;
  }>;
  diagnoses: Array<{
    severity: 'success' | 'warning' | 'error';
    title: LocalizedText;
    body: LocalizedText;
  }>;
}

export const GPT_XP_REWARD = 480;

export function parseGptTrackOverride(raw?: string | null): GptTrackId | null {
  if (!raw) return null;
  const v = raw.trim().toLowerCase();
  if (v === 'tsa' || v === 'sda') return v;
  return null;
}

export function parseGptScenarioOverride(raw?: string | null): GptScenarioId | null {
  if (!raw) return null;
  const v = raw.trim().toLowerCase();
  if (v === 'pass' || v === 'weak_test' || v === 'contaminated_neg') return v;
  return null;
}

function pickRandomGptScenario(override?: GptScenarioId | null): GptScenarioId {
  if (override) return override;
  const r = Math.random();
  if (r < 0.58) return 'pass';
  if (r < 0.79) return 'weak_test';
  return 'contaminated_neg';
}

/** Deterministic PRNG (mulberry32) so colony coordinates are stable & nicely spaced */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Generates well-spaced, countable colony positions inside a circular Petri dish */
export function generateGptColonies(
  count: number,
  plateId: GptPlateId,
  seed: number
): GptColony[] {
  if (count <= 0) return [];
  const rand = mulberry32(seed);
  const colonies: GptColony[] = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < count; i++) {
    // Vogel spiral with gentle organic jitter ensures zero overlap & realistic spread-plate distribution
    const baseR = Math.sqrt((i + 0.65) / (count + 0.8)) * 0.78;
    const baseTheta = i * goldenAngle + rand() * 0.24;
    const jitterR = Math.min(0.81, Math.max(0.06, baseR + (rand() - 0.5) * 0.055));
    const x = Math.round(Math.cos(baseTheta) * jitterR * 1000) / 1000;
    const y = Math.round(Math.sin(baseTheta) * jitterR * 1000) / 1000;
    const r = Math.round((2.6 + rand() * 1.15) * 100) / 100;
    colonies.push({
      id: `${plateId}-c${i + 1}`,
      x,
      y,
      r,
    });
  }
  return colonies;
}

function getScenarioCounts(
  scenario: GptScenarioId,
  trackId: GptTrackId
): { test: number; control: number; negative: number } {
  if (scenario === 'pass') {
    return trackId === 'tsa'
      ? { test: 54, control: 60, negative: 0 } // 90.0% recovery
      : { test: 48, control: 50, negative: 0 }; // 96.0% recovery
  }
  if (scenario === 'weak_test') {
    return trackId === 'tsa'
      ? { test: 22, control: 60, negative: 0 } // 36.7% recovery (< 50% FAIL)
      : { test: 21, control: 55, negative: 0 }; // 38.2% recovery (< 50% FAIL)
  }
  // contaminated_neg: recovery is valid, but Negative Control has visible contamination!
  return trackId === 'tsa'
    ? { test: 56, control: 60, negative: 5 } // 93.3% recovery, but 5 CFU in Neg Ctrl -> FAIL
    : { test: 46, control: 50, negative: 4 }; // 92.0% recovery, but 4 CFU in Neg Ctrl -> FAIL
}

function appendLog(
  logs: GptLogEntry[],
  scene: 1 | 2 | 3,
  severity: GptLogEntry['severity'],
  text: LocalizedText
): GptLogEntry[] {
  return [
    ...logs.slice(-24),
    {
      id: `gpt-log-${logs.length + 1}`,
      scene,
      severity,
      text,
    },
  ];
}

export function createInitialGptState(
  trackId: GptTrackId = 'tsa',
  initialScene: GptSceneId = 'track-select',
  scenarioOverride?: GptScenarioId | null
): GptState {
  const scenarioId = pickRandomGptScenario(scenarioOverride);
  const counts = getScenarioCounts(scenarioId, trackId);
  const seedBase = (trackId === 'tsa' ? 6538 : 10231) + (scenarioId === 'pass' ? 11 : scenarioId === 'weak_test' ? 37 : 73);
  const profile = GPT_TRACKS[trackId];

  return {
    trackId,
    scenarioId,
    activeScene: initialScene,
    tipState: 'none',
    spreaderState: 'fresh',
    activePlate: 'test',
    plates: {
      test: {
        id: 'test',
        dropletDeposited: false,
        spreadPct: 0,
        spreadDone: false,
        inIncubator: false,
        trueCount: counts.test,
        colonies: generateGptColonies(counts.test, 'test', seedBase + 101),
        markedIds: [],
        confirmedCount: null,
      },
      control: {
        id: 'control',
        dropletDeposited: false,
        spreadPct: 0,
        spreadDone: false,
        inIncubator: false,
        trueCount: counts.control,
        colonies: generateGptColonies(counts.control, 'control', seedBase + 202),
        markedIds: [],
        confirmedCount: null,
      },
      negative: {
        id: 'negative',
        dropletDeposited: false,
        spreadPct: 0,
        spreadDone: false,
        inIncubator: false,
        trueCount: counts.negative,
        colonies: generateGptColonies(counts.negative, 'negative', seedBase + 303),
        markedIds: [],
        confirmedCount: null,
      },
    },
    incubationProgressPct: 0,
    incubated: false,
    tipReuseViolations: 0,
    spreaderReuseViolations: 0,
    negInoculationViolations: 0,

    negativeObservedSterile: null,
    selectedRecoveryPct: null,
    selectedVerdict: null,
    submitted: false,

    logs: [
      {
        id: 'gpt-init',
        scene: 1,
        severity: 'info',
        text: {
          ar: `بدء اختبار إنماء الأوساط (GPT) لوسط ${profile.mediumCode} بسلالة ${profile.primaryStrain} ${profile.atccCode} (≤ 100 CFU / 0.1 mL).`,
          en: `Started Growth Promotion Test (GPT) on ${profile.mediumCode} with ${profile.primaryStrain} ${profile.atccCode} (≤ 100 CFU / 0.1 mL).`,
        },
      },
    ],
  };
}

export function selectGptTrack(
  trackId: GptTrackId,
  scenarioOverride?: GptScenarioId | null
): GptState {
  return createInitialGptState(trackId, 1, scenarioOverride);
}

// ---------------------------------------------------------------------------
// Scene 1: <= 100 CFU Inoculation, L-Spreader Sweeping & Incubation
// ---------------------------------------------------------------------------

export function attachGptTip(state: GptState): {
  state: GptState;
  event: 'attached' | 'already-has-tip';
} {
  if (state.tipState !== 'none') {
    return { state, event: 'already-has-tip' };
  }
  return {
    state: {
      ...state,
      tipState: 'sterile',
      logs: appendLog(state.logs, 1, 'info', {
        ar: 'تم تركيب قمع ماصة معقّم (100 µL) من صندوق الأقماع المعقّمة.',
        en: 'Attached sterile 100 µL pipette tip from sterile tip box.',
      }),
    },
    event: 'attached',
  };
}

export function aspirateGptInoculum(state: GptState): {
  state: GptState;
  event: 'aspirated' | 'needs-tip' | 'tip-reused' | 'already-loaded';
} {
  if (state.tipState === 'none') {
    return { state, event: 'needs-tip' };
  }
  if (state.tipState === 'loaded') {
    return { state, event: 'already-loaded' };
  }
  const profile = GPT_TRACKS[state.trackId];
  if (state.tipState === 'used') {
    return {
      state: {
        ...state,
        tipState: 'loaded',
        tipReuseViolations: state.tipReuseViolations + 1,
        logs: appendLog(state.logs, 1, 'warning', {
          ar: 'مخالفة SOP: أعدت استخدام قمع ماصة مستعمل! تخلّص من القمع في سلة التخلص وركّب قمعاً معقماً جديداً.',
          en: 'SOP violation: Reused a used pipette tip! Always eject used tips and attach a fresh sterile tip.',
        }),
      },
      event: 'tip-reused',
    };
  }

  return {
    state: {
      ...state,
      tipState: 'loaded',
      logs: appendLog(state.logs, 1, 'success', {
        ar: `تم سحب 0.1 mL (100 µL) من معلق ${profile.atccCode} المعياري (≤ 100 CFU).`,
        en: `Aspirated 0.1 mL (100 µL) of standardized ${profile.atccCode} inoculum (≤ 100 CFU).`,
      }),
    },
    event: 'aspirated',
  };
}

export function dispenseGptOntoPlate(
  state: GptState,
  plateId: GptPlateId
): {
  state: GptState;
  event: 'dispensed' | 'needs-aspirate' | 'already-dispensed' | 'neg-control-error';
} {
  if (state.tipState !== 'loaded') {
    return { state, event: 'needs-aspirate' };
  }

  if (plateId === 'negative') {
    return {
      state: {
        ...state,
        tipState: 'used',
        negInoculationViolations: state.negInoculationViolations + 1,
        logs: appendLog(state.logs, 1, 'warning', {
          ar: 'خطأ بروتوكول حرج! لا يجوز تلقيح الشاهد السالب (Negative Control) مطلقاً — يُحضن فارغاً للتحقق من عقامة الوسط.',
          en: 'Critical SOP error! Never inoculate the Negative Control plate — it must incubate uninoculated to verify media sterility.',
        }),
      },
      event: 'neg-control-error',
    };
  }

  const plate = state.plates[plateId];
  if (plate.dropletDeposited) {
    return { state, event: 'already-dispensed' };
  }

  const labelAr = plateId === 'test' ? 'الدفعة الجديدة (Test Batch)' : 'الدفعة المرجعية (Control Batch)';
  const labelEn = plateId === 'test' ? 'Test Batch' : 'Control Batch';

  return {
    state: {
      ...state,
      tipState: 'used',
      plates: {
        ...state.plates,
        [plateId]: {
          ...plate,
          dropletDeposited: true,
        },
      },
      logs: appendLog(state.logs, 1, 'success', {
        ar: `تم تقطير 0.1 mL (100 µL) في مركز طبق ${labelAr} — تخلّص الآن من القمع المستعمل.`,
        en: `Dispensed 0.1 mL (100 µL) droplet onto ${labelEn} plate — eject used tip into bin.`,
      }),
    },
    event: 'dispensed',
  };
}

export function ejectGptTip(state: GptState): {
  state: GptState;
  event: 'ejected' | 'no-tip';
} {
  if (state.tipState === 'none') {
    return { state, event: 'no-tip' };
  }
  return {
    state: {
      ...state,
      tipState: 'none',
      logs: appendLog(state.logs, 1, 'info', {
        ar: 'تم التخلص من قمع الماصة المستعمل في سلة المخلفات الحيوية.',
        en: 'Ejected used pipette tip into the tip disposal bin.',
      }),
    },
    event: 'ejected',
  };
}

export function grabFreshGptSpreader(state: GptState): GptState {
  if (state.spreaderState === 'fresh') return state;
  return {
    ...state,
    spreaderState: 'fresh',
    logs: appendLog(state.logs, 1, 'info', {
      ar: 'تم أخذ ناشر L معقّم جديد من العبوة العقيمة.',
      en: 'Picked a fresh sterile L-shaped cell spreader.',
    }),
  };
}

export function spreadGptPlate(
  state: GptState,
  plateId: GptPlateId,
  deltaPct: number
): {
  state: GptState;
  event:
    | 'progress'
    | 'completed'
    | 'needs-droplet'
    | 'neg-control-error'
    | 'already-spread'
    | 'spreader-reused';
} {
  if (plateId === 'negative') {
    return {
      state: {
        ...state,
        negInoculationViolations: state.negInoculationViolations + 1,
        logs: appendLog(state.logs, 1, 'warning', {
          ar: 'لا تلمس الشاهد السالب (Negative Control) بالناشر — يجب أن يبقى معقماً تماماً!',
          en: 'Do not touch the Negative Control plate with a spreader — it must stay strictly sterile!',
        }),
      },
      event: 'neg-control-error',
    };
  }

  const plate = state.plates[plateId];
  if (plate.spreadDone) return { state, event: 'already-spread' };
  if (!plate.dropletDeposited) return { state, event: 'needs-droplet' };

  const isReusedFromOther =
    (plateId === 'test' && state.spreaderState === 'used_control') ||
    (plateId === 'control' && state.spreaderState === 'used_test');

  const nextPct = Math.min(100, plate.spreadPct + Math.max(0, deltaPct));
  const completedNow = nextPct >= 100;

  let nextSpreaderState = state.spreaderState;
  if (completedNow) {
    nextSpreaderState = plateId === 'test' ? 'used_test' : 'used_control';
  }

  const labelAr = plateId === 'test' ? 'الدفعة الجديدة' : 'الدفعة المرجعية';
  const labelEn = plateId === 'test' ? 'Test Batch' : 'Control Batch';

  let nextLogs = state.logs;
  if (isReusedFromOther && plate.spreadPct === 0) {
    nextLogs = appendLog(nextLogs, 1, 'warning', {
      ar: 'ملاحظة تعقيم: يُفضّل استخدام ناشر L معقّم جديد لكل طبق لتجنب النقل المتبادل للخلايا.',
      en: 'Aseptic note: Use a fresh sterile L-spreader for each plate to avoid cell carryover.',
    });
  }
  if (completedNow) {
    nextLogs = appendLog(nextLogs, 1, 'success', {
      ar: `اكتمل نشر اللقاح بشكل متجانس (100%) على طبق ${labelAr}.`,
      en: `Uniformly spread 0.1 mL inoculum across ${labelEn} plate (100%).`,
    });
  }

  return {
    state: {
      ...state,
      spreaderState: nextSpreaderState,
      spreaderReuseViolations:
        isReusedFromOther && plate.spreadPct === 0
          ? state.spreaderReuseViolations + 1
          : state.spreaderReuseViolations,
      plates: {
        ...state.plates,
        [plateId]: {
          ...plate,
          spreadPct: nextPct,
          spreadDone: completedNow,
        },
      },
      logs: nextLogs,
    },
    event:
      isReusedFromOther && plate.spreadPct === 0
        ? 'spreader-reused'
        : completedNow
        ? 'completed'
        : 'progress',
  };
}

export function areGptPlatesReadyForIncubation(state: GptState): boolean {
  return state.plates.test.spreadDone && state.plates.control.spreadDone;
}

export function loadGptPlateIntoIncubator(
  state: GptState,
  plateId: GptPlateId
): {
  state: GptState;
  event: 'loaded' | 'all-loaded' | 'not-ready' | 'already-in';
} {
  if (!areGptPlatesReadyForIncubation(state)) {
    return { state, event: 'not-ready' };
  }
  const plate = state.plates[plateId];
  if (plate.inIncubator) {
    return { state, event: 'already-in' };
  }

  const nextPlates: Record<GptPlateId, GptPlateState> = {
    ...state.plates,
    [plateId]: {
      ...plate,
      inIncubator: true,
    },
  };

  const allIn = GPT_PLATE_LIST.every((id) => nextPlates[id].inIncubator);
  const profile = GPT_TRACKS[state.trackId];

  return {
    state: {
      ...state,
      plates: nextPlates,
      logs: allIn
        ? appendLog(state.logs, 1, 'success', {
            ar: `تم تحميل الأطباق الثلاثة في حاضنة ${profile.mediumCode} (${profile.incubationTempLabel} · ${profile.incubationWindowLabel.ar}) — جارٍ الحضن.`,
            en: `Loaded all 3 plates into ${profile.mediumCode} Incubator (${profile.incubationTempLabel} · ${profile.incubationWindowLabel.en}) — incubating.`,
          })
        : state.logs,
    },
    event: allIn ? 'all-loaded' : 'loaded',
  };
}

export function countGptPlatesInIncubator(state: GptState): number {
  return GPT_PLATE_LIST.filter((id) => state.plates[id].inIncubator).length;
}

export function stepGptIncubation(state: GptState, deltaPct: number): GptState {
  if (state.incubated || countGptPlatesInIncubator(state) < 3) return state;
  const nextPct = Math.min(100, state.incubationProgressPct + Math.max(0, deltaPct));
  const done = nextPct >= 100;
  const profile = GPT_TRACKS[state.trackId];

  return {
    ...state,
    incubationProgressPct: nextPct,
    incubated: done,
    logs: done
      ? appendLog(state.logs, 1, 'success', {
          ar: `اكتمل الحضن عند ${profile.incubationTempLabel} — المستعمرات جاهزة للعدّ على عدّاد كيبيك المكبّر.`,
          en: `Incubation complete at ${profile.incubationTempLabel} — plates ready for Quebec Colony Counter.`,
        })
      : state.logs,
  };
}

// ---------------------------------------------------------------------------
// Scene 2: Magnified Quebec Colony Counter & Negative Control Inspection
// ---------------------------------------------------------------------------

export function toggleGptColonyMark(
  state: GptState,
  plateId: 'test' | 'control',
  colonyId: string
): GptState {
  const plate = state.plates[plateId];
  const exists = plate.markedIds.includes(colonyId);
  const nextMarked = exists
    ? plate.markedIds.filter((id) => id !== colonyId)
    : [...plate.markedIds, colonyId];

  return {
    ...state,
    plates: {
      ...state.plates,
      [plateId]: {
        ...plate,
        markedIds: nextMarked,
      },
    },
  };
}

export function clearGptColonyMarks(
  state: GptState,
  plateId: 'test' | 'control'
): GptState {
  return {
    ...state,
    plates: {
      ...state.plates,
      [plateId]: {
        ...state.plates[plateId],
        markedIds: [],
      },
    },
  };
}

export function opticalScanGptPlate(
  state: GptState,
  plateId: 'test' | 'control'
): GptState {
  const plate = state.plates[plateId];
  return {
    ...state,
    plates: {
      ...state.plates,
      [plateId]: {
        ...plate,
        markedIds: plate.colonies.map((c) => c.id),
      },
    },
  };
}

export function confirmGptPlateCount(
  state: GptState,
  plateId: 'test' | 'control'
): GptState {
  const plate = state.plates[plateId];
  const count = plate.markedIds.length;
  const labelAr = plateId === 'test' ? 'الدفعة الجديدة' : 'الدفعة المرجعية';
  const labelEn = plateId === 'test' ? 'Test Batch' : 'Control Batch';

  return {
    ...state,
    plates: {
      ...state.plates,
      [plateId]: {
        ...plate,
        confirmedCount: count,
      },
    },
    logs: appendLog(state.logs, 2, 'success', {
      ar: `تم تثبيت عدّ مستعمرات ${labelAr}: ${count} CFU.`,
      en: `Confirmed ${labelEn} colony count: ${count} CFU.`,
    }),
  };
}

export function confirmGptNegativeControl(
  state: GptState,
  observedSterile: boolean
): GptState {
  const trueSterile = state.plates.negative.trueCount === 0;
  return {
    ...state,
    negativeObservedSterile: observedSterile,
    plates: {
      ...state.plates,
      negative: {
        ...state.plates.negative,
        confirmedCount: observedSterile ? 0 : state.plates.negative.trueCount || 1,
      },
    },
    logs: appendLog(state.logs, 2, observedSterile === trueSterile ? 'success' : 'warning', {
      ar: observedSterile
        ? 'تم فحص الشاهد السالب وتسجيله: 0 CFU (معقّم / لا نمو).'
        : 'تم فحص الشاهد السالب وتسجيل وجود نمو/تلوث (> 0 CFU)!',
      en: observedSterile
        ? 'Inspected Negative Control and recorded: 0 CFU (Sterile / No Growth).'
        : 'Inspected Negative Control and flagged visible contamination (> 0 CFU)!',
    }),
  };
}

export function isGptScene2Complete(state: GptState): boolean {
  return (
    state.plates.test.confirmedCount !== null &&
    state.plates.control.confirmedCount !== null &&
    state.negativeObservedSterile !== null
  );
}

// ---------------------------------------------------------------------------
// Scene 3: Recovery Ratio (% Recovery) & Batch Release Verdict
// ---------------------------------------------------------------------------

export function computeRecoveryPct(testCfu: number, controlCfu: number): number {
  if (controlCfu <= 0) return 0;
  return Math.round((testCfu / controlCfu) * 1000) / 10;
}

export function getGptRecoveryChoices(state: GptState): number[] {
  const testCfu = state.plates.test.confirmedCount ?? state.plates.test.trueCount;
  const controlCfu = state.plates.control.confirmedCount ?? state.plates.control.trueCount;
  const exact = computeRecoveryPct(testCfu, controlCfu);
  const inverted = controlCfu > 0 && testCfu > 0
    ? Math.round((controlCfu / testCfu) * 1000) / 10
    : Math.round((exact + 18.5) * 10) / 10;

  const candidates = new Set<number>([exact]);
  const distractorPool = [
    inverted,
    Math.max(12.5, Math.round((exact - 16.4) * 10) / 10),
    Math.round((exact + 21.8) * 10) / 10,
    Math.max(18.0, Math.round((exact * 0.5) * 10) / 10),
    Math.round((exact + 33.2) * 10) / 10,
  ];

  for (const val of distractorPool) {
    if (candidates.size >= 4) break;
    // Keep options clearly distinct (>= 4% apart)
    const tooClose = Array.from(candidates).some((existing) => Math.abs(existing - val) < 4);
    if (!tooClose && val > 0 && val <= 280) {
      candidates.add(val);
    }
  }

  return Array.from(candidates).sort((a, b) => a - b);
}

export function selectGptRecoveryChoice(state: GptState, pct: number): GptState {
  return { ...state, selectedRecoveryPct: pct };
}

export function selectGptVerdict(state: GptState, verdict: GptVerdictChoice): GptState {
  return { ...state, selectedVerdict: verdict };
}

export function isGptReadyToSubmit(state: GptState): boolean {
  return state.selectedRecoveryPct !== null && state.selectedVerdict !== null;
}

export function evaluateGptRun(state: GptState): GptEvaluationResult {
  const profile = GPT_TRACKS[state.trackId];
  const testTrue = state.plates.test.trueCount;
  const controlTrue = state.plates.control.trueCount;
  const negTrue = state.plates.negative.trueCount;

  const testUser = state.plates.test.confirmedCount ?? 0;
  const controlUser = state.plates.control.confirmedCount ?? 0;

  const expectedRecoveryPct = computeRecoveryPct(testTrue, controlTrue);
  const countedRecoveryPct = computeRecoveryPct(testUser, controlUser);

  const recoveryInSpec = expectedRecoveryPct >= 50 && expectedRecoveryPct <= 200;
  const inoculumInSpec = controlTrue <= 100 && controlTrue > 0;
  const negControlSterile = negTrue === 0;

  const expectedVerdict: GptVerdictChoice =
    recoveryInSpec && inoculumInSpec && negControlSterile ? 'pass' : 'fail';

  const testCountAccurate = Math.abs(testUser - testTrue) <= 3;
  const controlCountAccurate = Math.abs(controlUser - controlTrue) <= 3;
  const negObservationCorrect = state.negativeObservedSterile === negControlSterile;

  const recoveryChoiceCorrect =
    state.selectedRecoveryPct !== null &&
    (Math.abs(state.selectedRecoveryPct - countedRecoveryPct) <= 0.2 ||
      Math.abs(state.selectedRecoveryPct - expectedRecoveryPct) <= 1.5);

  const verdictCorrect = state.selectedVerdict === expectedVerdict;

  let score = 100;
  if (!verdictCorrect) score -= 35;
  if (!recoveryChoiceCorrect) score -= 20;
  if (!testCountAccurate) score -= 12;
  if (!controlCountAccurate) score -= 12;
  if (!negObservationCorrect) score -= 15;
  score -= Math.min(12, state.negInoculationViolations * 6);
  score -= Math.min(10, state.tipReuseViolations * 5);
  score -= Math.min(6, state.spreaderReuseViolations * 3);

  score = Math.max(0, score);
  const passed =
    verdictCorrect &&
    recoveryChoiceCorrect &&
    negObservationCorrect &&
    testCountAccurate &&
    controlCountAccurate &&
    score >= 75;

  const rows: GptEvaluationResult['rows'] = [
    {
      label: { ar: 'عدّ الدفعة الجديدة (Test Batch)', en: 'New Test Batch Count' },
      target: { ar: `${testTrue} CFU (±3)`, en: `${testTrue} CFU (±3)` },
      yours: { ar: `${testUser} CFU`, en: `${testUser} CFU` },
      inSpec: testCountAccurate,
      monoValues: true,
    },
    {
      label: { ar: 'عدّ الدفعة المرجعية (≤ 100 CFU)', en: 'Control Batch Count (≤ 100 CFU)' },
      target: { ar: `${controlTrue} CFU (±3)`, en: `${controlTrue} CFU (±3)` },
      yours: { ar: `${controlUser} CFU`, en: `${controlUser} CFU` },
      inSpec: controlCountAccurate,
      monoValues: true,
    },
    {
      label: { ar: 'الشاهد السالب (Negative Control)', en: 'Negative Control Sterility' },
      target: negControlSterile
        ? { ar: '0 CFU (معقّم)', en: '0 CFU (Sterile)' }
        : { ar: `${negTrue} CFU (ملوّث)`, en: `${negTrue} CFU (Contaminated)` },
      yours:
        state.negativeObservedSterile === true
          ? { ar: '0 CFU (معقّم)', en: '0 CFU (Sterile)' }
          : state.negativeObservedSterile === false
          ? { ar: 'نمو/تلوث (> 0 CFU)', en: 'Contaminated (> 0 CFU)' }
          : { ar: '—', en: '—' },
      inSpec: negObservationCorrect,
    },
    {
      label: { ar: 'نسبة الاسترداد (% Recovery)', en: '% Recovery Ratio (50%–200%)' },
      target: { ar: `${expectedRecoveryPct.toFixed(1)}%`, en: `${expectedRecoveryPct.toFixed(1)}%` },
      yours:
        state.selectedRecoveryPct !== null
          ? { ar: `${state.selectedRecoveryPct.toFixed(1)}%`, en: `${state.selectedRecoveryPct.toFixed(1)}%` }
          : { ar: '—', en: '—' },
      inSpec: recoveryChoiceCorrect,
      monoValues: true,
    },
    {
      label: { ar: 'قرار مراقبة الجودة النهائي (QC)', en: 'Final QC Batch Disposition' },
      target:
        expectedVerdict === 'pass'
          ? { ar: 'إفراج عن الدفعة (PASS)', en: 'Batch Released (PASS)' }
          : { ar: 'رفض الدفعة (FAIL)', en: 'Batch Rejected (FAIL)' },
      yours:
        state.selectedVerdict === 'pass'
          ? { ar: 'إفراج عن الدفعة (PASS)', en: 'Batch Released (PASS)' }
          : state.selectedVerdict === 'fail'
          ? { ar: 'رفض الدفعة (FAIL)', en: 'Batch Rejected (FAIL)' }
          : { ar: '—', en: '—' },
      inSpec: verdictCorrect,
    },
    {
      label: { ar: 'الالتزام بالتقنية العقيمة (Tips & Neg Ctrl)', en: 'Aseptic Technique & SOP Compliance' },
      target: { ar: '0 مخالفات', en: '0 violations' },
      yours: {
        ar: `${state.negInoculationViolations + state.tipReuseViolations + state.spreaderReuseViolations} تنبيهات`,
        en: `${state.negInoculationViolations + state.tipReuseViolations + state.spreaderReuseViolations} alerts`,
      },
      inSpec:
        state.negInoculationViolations === 0 &&
        state.tipReuseViolations === 0 &&
        state.spreaderReuseViolations === 0,
    },
  ];

  const diagnoses: GptEvaluationResult['diagnoses'] = [];

  if (expectedVerdict === 'pass') {
    diagnoses.push({
      severity: passed ? 'success' : 'error',
      title: {
        ar: `الدفعة مطابقة لاشتراطات USP <61> (${profile.mediumCode} · ${expectedRecoveryPct.toFixed(1)}%)`,
        en: `Media Batch Meets USP <61> Criteria (${profile.mediumCode} · ${expectedRecoveryPct.toFixed(1)}%)`,
      },
      body: {
        ar: `حققت دفعة ${profile.mediumCode} الجديدة نسبة استرداد ${expectedRecoveryPct.toFixed(1)}% (ضمن المعامل 2: 50%–200%) مع لقاح مرجعي ${controlTrue} CFU (≤ 100 CFU) وشاهد سالب معقّم تماماً (0 CFU) — مما يؤهل الدفعة للإفراج المخبري.`,
        en: `The new ${profile.mediumCode} lot achieved ${expectedRecoveryPct.toFixed(1)}% recovery (within factor of 2: 50%–200%), with valid ≤ 100 CFU inoculum (${controlTrue} CFU) and sterile Negative Control (0 CFU), qualifying the batch for QC release.`,
      },
    });
  } else if (!recoveryInSpec) {
    diagnoses.push({
      severity: verdictCorrect ? 'success' : 'error',
      title: {
        ar: `فشل كفاءة الإنماء — نسبة الاسترداد ${expectedRecoveryPct.toFixed(1)}% (< 50%)`,
        en: `Growth Promotion Failure — Recovery ${expectedRecoveryPct.toFixed(1)}% (< 50%)`,
      },
      body: {
        ar: `أعطت الدفعة الجديدة ${testTrue} CFU فقط مقارنةً بـ ${controlTrue} CFU في الدفعة المرجعية (${expectedRecoveryPct.toFixed(1)}%)، وهو أقل من الحد الدستوري الأدنى 50% (قد يعود ذلك لفرط التعقيم بالأوتوكلاف أو تحلل المغذيات)؛ يجب رفض الدفعة فوراً.`,
        en: `The new batch recovered only ${testTrue} CFU vs ${controlTrue} CFU on the approved control (${expectedRecoveryPct.toFixed(1)}%), falling below the mandatory 50% USP <61> threshold (e.g., over-autoclaving or nutrient degradation); batch must be REJECTED.`,
      },
    });
  } else {
    diagnoses.push({
      severity: verdictCorrect ? 'success' : 'error',
      title: {
        ar: `فشل العقامة — تلوث الشاهد السالب (${negTrue} CFU)`,
        en: `Sterility Failure — Negative Control Contaminated (${negTrue} CFU)`,
      },
      body: {
        ar: `رغم أن نسبة الاسترداد (${expectedRecoveryPct.toFixed(1)}%) كانت ضمن المجال المقبول، إلا أن ظهور ${negTrue} مستعمرات على الشاهد السالب غير الملقّح يثبت تلوث دفعة الوسط الغذائي ويوجب رفض الدفعة فوراً وفق USP <61> و ISO 11133.`,
        en: `Although % Recovery (${expectedRecoveryPct.toFixed(1)}%) was within 50%–200%, finding ${negTrue} CFU on the uninoculated Negative Control proves lot contamination and mandates immediate batch REJECTION per USP <61> / ISO 11133.`,
      },
    });
  }

  if (state.negInoculationViolations > 0 || state.tipReuseViolations > 0) {
    diagnoses.push({
      severity: 'warning',
      title: { ar: 'ملاحظة بروتوكول التلقيح العقيم', en: 'Aseptic Inoculation SOP Note' },
      body: {
        ar: 'تذكّر دائماً: استخدم قمع ماصة معقّماً جديداً لكل طبق (0.1 mL) وتخلّص منه فوراً في سلة الأقماع، ولا تقم أبداً بتلقيح أو لمس الشاهد السالب (Negative Control).',
        en: 'Always use a fresh sterile 100 µL tip per plate, eject immediately after dispensing, and never inoculate or touch the uninoculated Negative Control plate.',
      },
    });
  }

  return {
    passed,
    accuracyScore: score,
    xpEarned: passed ? GPT_XP_REWARD : 0,
    expectedRecoveryPct,
    countedRecoveryPct,
    expectedVerdict,
    recoveryInSpec,
    inoculumInSpec,
    negControlSterile,
    testCountAccurate,
    controlCountAccurate,
    negObservationCorrect,
    recoveryChoiceCorrect,
    verdictCorrect,
    rows,
    diagnoses,
  };
}

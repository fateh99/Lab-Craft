import { LocalizedText } from '../types/lab';

export type ZnSpecimenId = 'afb_pos_3' | 'afb_pos_2' | 'afb_pos_1' | 'afb_neg';

export type ZnAfbResult = 'positive' | 'negative';

export type ZnWhoGrade = 'negative' | '1+' | '2+' | '3+';

export type ZnSceneId = 1 | 2 | 3;

export type ZnStainStage =
  | 'flood_cf'
  | 'steam_slide'
  | 'rinse_1'
  | 'decolorize'
  | 'rinse_2'
  | 'counterstain'
  | 'rinse_3'
  | 'complete';

export type ZnDecolorStatus = 'pending' | 'under' | 'optimal' | 'over';

export interface ZnSpecimenProfile {
  id: ZnSpecimenId;
  sampleCode: string;
  afbResult: ZnAfbResult;
  whoGrade: ZnWhoGrade;
  organismName: LocalizedText;
  specimenLabel: LocalizedText;
  expectedCountHint: LocalizedText;
  /** Number of AFB bacilli placed across the 5-field virtual slide (640x640) */
  totalBacilliInVirtualField: number;
  clinicalNote: LocalizedText;
}

export const ZN_SPECIMENS: Record<ZnSpecimenId, ZnSpecimenProfile> = {
  afb_pos_3: {
    id: 'afb_pos_3',
    sampleCode: 'SP-483',
    afbResult: 'positive',
    whoGrade: '3+',
    organismName: {
      ar: 'المتفطرة السلية (Mycobacterium tuberculosis complex)',
      en: 'Mycobacterium tuberculosis complex',
    },
    specimenLabel: {
      ar: 'عينة بلغم سريرية — SP-483',
      en: 'Clinical Sputum Sample — SP-483',
    },
    expectedCountHint: {
      ar: 'أكثر من 10 عصيات مقاومة للحمض في كل حقل مجهري (3+)',
      en: '>10 AFB per oil-immersion field (3+)',
    },
    totalBacilliInVirtualField: 78,
    clinicalNote: {
      ar: 'حمل عصوي مرتفع جداً (>10 عصية/حقل) يتطابق مع درجة WHO 3+ ويستلزم إبلاغاً عاجلاً وإجراءات عزل تنفسي.',
      en: 'High bacillary load (>10 AFB/field) consistent with WHO 3+ smear positivity requiring urgent clinical notification.',
    },
  },
  afb_pos_2: {
    id: 'afb_pos_2',
    sampleCode: 'SP-482',
    afbResult: 'positive',
    whoGrade: '2+',
    organismName: {
      ar: 'المتفطرة السلية (Mycobacterium tuberculosis complex)',
      en: 'Mycobacterium tuberculosis complex',
    },
    specimenLabel: {
      ar: 'عينة بلغم سريرية — SP-482',
      en: 'Clinical Sputum Sample — SP-482',
    },
    expectedCountHint: {
      ar: 'من 1 إلى 10 عصيات مقاومة للحمض في كل حقل مجهري (2+)',
      en: '1–10 AFB per oil-immersion field (2+)',
    },
    totalBacilliInVirtualField: 28,
    clinicalNote: {
      ar: 'وجود 1–10 عصيات قرمزية مسبحية واضحة في الحقل الزيتي يتوافق مع تصنيف WHO 2+.',
      en: 'Presence of 1–10 slender beaded magenta rods per oil-immersion field corresponds to WHO Grade 2+.',
    },
  },
  afb_pos_1: {
    id: 'afb_pos_1',
    sampleCode: 'SP-481',
    afbResult: 'positive',
    whoGrade: '1+',
    organismName: {
      ar: 'المتفطرة السلية (Mycobacterium tuberculosis complex)',
      en: 'Mycobacterium tuberculosis complex',
    },
    specimenLabel: {
      ar: 'عينة بلغم سريرية — SP-481',
      en: 'Clinical Sputum Sample — SP-481',
    },
    expectedCountHint: {
      ar: '10 إلى 99 عصية لكل 100 حقل (قليلة — تتطلب تحريك الحقل) (1+)',
      en: '10–99 AFB per 100 fields (sparse — pan across fields) (1+)',
    },
    totalBacilliInVirtualField: 5,
    clinicalNote: {
      ar: 'عصيات مقاومة للحمض متفرقة (~10–99 عصية في 100 حقل) تتطلب فحص عدة حقول بدقة لتصنيفها بدرجة WHO 1+.',
      en: 'Sparse acid-fast bacilli (10–99 AFB per 100 fields) requiring systematic panning across multiple oil fields for WHO Grade 1+.',
    },
  },
  afb_neg: {
    id: 'afb_neg',
    sampleCode: 'SP-480',
    afbResult: 'negative',
    whoGrade: 'negative',
    organismName: {
      ar: 'فلورا تنفسية طبيعية غير مقاومة للحمض',
      en: 'Non-Acid-Fast Normal Respiratory Flora',
    },
    specimenLabel: {
      ar: 'عينة بلغم سريرية — SP-480',
      en: 'Clinical Sputum Sample — SP-480',
    },
    expectedCountHint: {
      ar: '0 عصيات مقاومة للحمض — خلايا زرقاء وبكتيريا غير مقاومة للحمض فقط',
      en: '0 AFB seen — blue background cells & non-acid-fast flora only',
    },
    totalBacilliInVirtualField: 0,
    clinicalNote: {
      ar: 'لم تُشاهد أي عصيات قرمزية مقاومة للحمض؛ جميع الخلايا الظهارية والكريات البيض والفلورا البكتيرية تلوّنت بالأزرق الميثيليني فقط.',
      en: 'No acid-fast bacilli observed across fields; epithelial cells, leukocytes, and background flora stained uniformly blue with Methylene Blue.',
    },
  },
};

export const ZN_SPECIMEN_LIST: ZnSpecimenId[] = [
  'afb_pos_3',
  'afb_pos_2',
  'afb_pos_1',
  'afb_neg',
];

export interface ZnWhoGradeSpec {
  grade: ZnWhoGrade;
  label: LocalizedText;
  criterion: LocalizedText;
  afbResult: ZnAfbResult;
}

export const ZN_WHO_GRADES: ZnWhoGradeSpec[] = [
  {
    grade: 'negative',
    label: { ar: 'سلبي (Negative)', en: 'Negative (No AFB)' },
    criterion: { ar: '0 عصيات / 100 حقل', en: '0 AFB / 100 fields' },
    afbResult: 'negative',
  },
  {
    grade: '1+',
    label: { ar: 'درجة 1+ (خفيف)', en: 'Grade 1+ (Low)' },
    criterion: { ar: '10–99 عصية / 100 حقل', en: '10–99 AFB / 100 fields' },
    afbResult: 'positive',
  },
  {
    grade: '2+',
    label: { ar: 'درجة 2+ (متوسط)', en: 'Grade 2+ (Moderate)' },
    criterion: { ar: '1–10 عصيات / حقل', en: '1–10 AFB / field' },
    afbResult: 'positive',
  },
  {
    grade: '3+',
    label: { ar: 'درجة 3+ (مرتفع)', en: 'Grade 3+ (High)' },
    criterion: { ar: '> 10 عصيات / حقل', en: '> 10 AFB / field' },
    afbResult: 'positive',
  },
];

export interface ZnLogEntry {
  id: string;
  scene: ZnSceneId;
  severity: 'info' | 'success' | 'warning';
  text: LocalizedText;
}

export interface ZnState {
  specimenId: ZnSpecimenId;
  activeScene: ZnSceneId;

  // Scene 1: Smear Prep & Heat Fixation
  burnerOn: boolean;
  loopDipped: boolean;
  smearProgressPct: number;
  smearDone: boolean;
  fixPasses: number;
  flameDwellMs: number;
  scorchCount: number;

  // Scene 2: Hot Carbol Fuchsin, Acid-Alcohol, Methylene Blue
  stainStage: ZnStainStage;
  cfFloodPct: number;
  slideTempC: number;
  steamProgressPct: number;
  flameStationaryMs: number;
  stainBoiledDry: boolean;
  boilCount: number;
  rinse1Pct: number;
  decolorSec: number;
  decolorStatus: ZnDecolorStatus;
  rinse2Pct: number;
  mbFloodPct: number;
  rinse3Pct: number;
  outOfOrderCount: number;

  // Scene 3: 100x Oil-Immersion Microscopy & WHO Verdict
  oilApplied: boolean;
  slideMounted: boolean;
  focusValue: number;
  optimalFocus: number;
  focusLocked: boolean;
  panX: number;
  panY: number;
  visitedFields: number[];
  selectedResult: ZnAfbResult | null;
  selectedGrade: ZnWhoGrade | null;
  submitted: boolean;

  logs: ZnLogEntry[];
}

export interface ZnEvaluationResult {
  passed: boolean;
  accuracyScore: number;
  xpEarned: number;
  resultCorrect: boolean;
  gradeCorrect: boolean;
  rows: Array<{
    label: LocalizedText;
    value: LocalizedText;
    status: 'good' | 'warn' | 'bad';
  }>;
  diagnoses: Array<{
    severity: 'success' | 'warning' | 'error';
    text: LocalizedText;
  }>;
}

export interface ZnOpticalBacillus {
  id: string;
  x: number;
  y: number;
  angleDeg: number;
  length: number;
  curvature: number;
  beads: number;
  opacity: number;
}

export interface ZnOpticalBackgroundCell {
  id: string;
  kind: 'epithelial' | 'leukocyte' | 'nonAfbCocci' | 'nonAfbRod';
  x: number;
  y: number;
  r: number;
  angleDeg: number;
  opacity: number;
}

export interface ZnOpticalFieldData {
  bacilli: ZnOpticalBacillus[];
  backgroundCells: ZnOpticalBackgroundCell[];
}

export const ZN_STEAM_MIN_C = 60;
export const ZN_STEAM_MAX_C = 70;
export const ZN_BOIL_THRESHOLD_C = 90;
export const ZN_DECOLOR_MIN_SEC = 15;
export const ZN_DECOLOR_MAX_SEC = 30;
export const ZN_DECOLOR_OVER_SEC = 33;
export const ZN_AMBIENT_TEMP_C = 24;
export const ZN_XP_REWARD = 450;

export function parseZnSpecimenOverride(raw?: string | null): ZnSpecimenId | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase();
  if (
    normalized === 'afb_pos_3' ||
    normalized === 'afb_pos_2' ||
    normalized === 'afb_pos_1' ||
    normalized === 'afb_neg'
  ) {
    return normalized;
  }
  return null;
}

export function pickRandomZnSpecimen(override?: string | null): ZnSpecimenId {
  const parsed = parseZnSpecimenOverride(override);
  if (parsed) return parsed;
  const idx = Math.floor(Math.random() * ZN_SPECIMEN_LIST.length);
  return ZN_SPECIMEN_LIST[idx];
}

export function createInitialZnState(specimenId?: ZnSpecimenId): ZnState {
  const chosen = specimenId ?? pickRandomZnSpecimen();
  return {
    specimenId: chosen,
    activeScene: 1,
    burnerOn: false,
    loopDipped: false,
    smearProgressPct: 0,
    smearDone: false,
    fixPasses: 0,
    flameDwellMs: 0,
    scorchCount: 0,

    stainStage: 'flood_cf',
    cfFloodPct: 0,
    slideTempC: ZN_AMBIENT_TEMP_C,
    steamProgressPct: 0,
    flameStationaryMs: 0,
    stainBoiledDry: false,
    boilCount: 0,
    rinse1Pct: 0,
    decolorSec: 0,
    decolorStatus: 'pending',
    rinse2Pct: 0,
    mbFloodPct: 0,
    rinse3Pct: 0,
    outOfOrderCount: 0,

    oilApplied: false,
    slideMounted: false,
    focusValue: 18,
    optimalFocus: 64,
    focusLocked: false,
    panX: 0,
    panY: 0,
    visitedFields: [],
    selectedResult: null,
    selectedGrade: null,
    submitted: false,

    logs: [
      {
        id: 'init-0',
        scene: 1,
        severity: 'info',
        text: {
          ar: `بدء فحص صبغة تسيل–نيلسن للعينة ${ZN_SPECIMENS[chosen].sampleCode} وفق بروتوكول WHO / CLSI M48.`,
          en: `Started Ziehl-Neelsen AFB assay for ${ZN_SPECIMENS[chosen].sampleCode} per WHO / CLSI M48 protocol.`,
        },
      },
    ],
  };
}

function appendLog(
  logs: ZnLogEntry[],
  scene: ZnSceneId,
  severity: ZnLogEntry['severity'],
  text: LocalizedText
): ZnLogEntry[] {
  const next: ZnLogEntry = {
    id: `zn-log-${logs.length + 1}`,
    scene,
    severity,
    text,
  };
  return [...logs.slice(-24), next];
}

// ---------------------------------------------------------------------------
// Scene 1: Smear Prep & Heat Fixation
// ---------------------------------------------------------------------------

export function toggleZnBurner(state: ZnState): ZnState {
  const nextOn = !state.burnerOn;
  return {
    ...state,
    burnerOn: nextOn,
    flameDwellMs: 0,
    logs: appendLog(state.logs, 1, 'info', {
      ar: nextOn ? 'تم إشعال موقد بنزن لتثبيت المسحة باللهب.' : 'تم إطفاء موقد بنزن.',
      en: nextOn
        ? 'Ignited Bunsen burner for gentle flame fixation.'
        : 'Extinguished Bunsen burner.',
    }),
  };
}

export function dipZnLoopInSample(state: ZnState): {
  state: ZnState;
  event: 'dipped' | 'already-dipped' | 'smear-done';
} {
  if (state.smearDone) return { state, event: 'smear-done' };
  if (state.loopDipped) return { state, event: 'already-dipped' };
  const sampleCode = ZN_SPECIMENS[state.specimenId].sampleCode;
  return {
    state: {
      ...state,
      loopDipped: true,
      logs: appendLog(state.logs, 1, 'info', {
        ar: `تم التقاط جزء قيحي مخاطي من العينة ${sampleCode} بواسطة الحلقة العقيمة.`,
        en: `Picked mucopurulent portion from ${sampleCode} with sterile applicator loop.`,
      }),
    },
    event: 'dipped',
  };
}

export function rubZnSmear(
  state: ZnState,
  deltaPct: number
): { state: ZnState; event: 'progress' | 'completed' | 'needs-dip' | 'already-done' } {
  if (state.smearDone) return { state, event: 'already-done' };
  if (!state.loopDipped) return { state, event: 'needs-dip' };

  const nextPct = Math.min(100, state.smearProgressPct + Math.max(0, deltaPct));
  const completedNow = nextPct >= 100;
  return {
    state: {
      ...state,
      smearProgressPct: nextPct,
      smearDone: completedNow,
      logs: completedNow
        ? appendLog(state.logs, 1, 'success', {
            ar: 'تم فرد مسحة بيضاوية متجانسة (2 × 1 سم) على الشريحة الزجاجية.',
            en: 'Spread an even oval smear (2 × 1 cm) onto the glass slide.',
          })
        : state.logs,
    },
    event: completedNow ? 'completed' : 'progress',
  };
}

export function registerZnHeatFixPass(state: ZnState): {
  state: ZnState;
  event: 'pass' | 'completed' | 'needs-smear' | 'needs-burner' | 'already-fixed';
} {
  if (!state.smearDone) return { state, event: 'needs-smear' };
  if (state.fixPasses >= 3) return { state, event: 'already-fixed' };
  if (!state.burnerOn) return { state, event: 'needs-burner' };

  const nextPasses = Math.min(3, state.fixPasses + 1);
  const completed = nextPasses >= 3;
  return {
    state: {
      ...state,
      fixPasses: nextPasses,
      flameDwellMs: 0,
      logs: completed
        ? appendLog(state.logs, 1, 'success', {
            ar: 'اكتمل التثبيت الحراري بـ 3 تمريرات سلسة فوق اللهب دون احتراق.',
            en: 'Completed heat fixation with 3 smooth flame passes without scorching.',
          })
        : state.logs,
    },
    event: completed ? 'completed' : 'pass',
  };
}

export function tickZnFlameDwell(
  state: ZnState,
  dtMs: number,
  isStationaryInFlame: boolean
): { state: ZnState; scorched: boolean } {
  if (!state.burnerOn || !state.smearDone || state.fixPasses >= 3 || !isStationaryInFlame) {
    if (state.flameDwellMs === 0) return { state, scorched: false };
    return { state: { ...state, flameDwellMs: 0 }, scorched: false };
  }

  const nextDwell = state.flameDwellMs + Math.max(0, dtMs);
  if (nextDwell >= 1600) {
    return {
      state: {
        ...state,
        flameDwellMs: 0,
        scorchCount: state.scorchCount + 1,
        logs: appendLog(state.logs, 1, 'warning', {
          ar: 'تحذير: تثبيت الشريحة ساكنة داخل اللهب يؤدي إلى احتراق المسحة وتشويه العصيات!',
          en: 'Warning: Holding the slide stationary in the flame scorches cells and distorts bacilli!',
        }),
      },
      scorched: true,
    };
  }

  return { state: { ...state, flameDwellMs: nextDwell }, scorched: false };
}

export function isZnScene1Complete(state: ZnState): boolean {
  return state.smearDone && state.fixPasses >= 3;
}

// ---------------------------------------------------------------------------
// Scene 2: Hot Carbol Fuchsin, Steam Physics, Acid-Alcohol & Methylene Blue
// ---------------------------------------------------------------------------

export function applyZnCarbolFuchsin(
  state: ZnState,
  deltaPct: number
): { state: ZnState; event: 'flooding' | 'ready-to-steam' | 'wrong-stage' } {
  if (state.stainStage !== 'flood_cf') {
    return {
      state: { ...state, outOfOrderCount: state.outOfOrderCount + 1 },
      event: 'wrong-stage',
    };
  }

  const nextPct = Math.min(100, state.cfFloodPct + Math.max(0, deltaPct));
  const done = nextPct >= 100;
  return {
    state: {
      ...state,
      cfFloodPct: nextPct,
      stainBoiledDry: false,
      stainStage: done ? 'steam_slide' : 'flood_cf',
      logs: done
        ? appendLog(state.logs, 2, 'success', {
            ar: 'تم غمر المسحة بالكامل بصبغة كاربول فوكسين (1%) — جاهزة للتسخين اللطيف.',
            en: 'Flooded smear completely with 1% Carbol Fuchsin — ready for gentle steaming.',
          })
        : state.logs,
    },
    event: done ? 'ready-to-steam' : 'flooding',
  };
}

export function tickZnSteaming(
  state: ZnState,
  dtMs: number,
  flameUnderSlide: boolean,
  isSweeping: boolean
): {
  state: ZnState;
  event: 'idle' | 'heating' | 'steaming' | 'completed' | 'boiled' | 'wrong-stage';
} {
  if (state.stainStage !== 'steam_slide') {
    if (state.slideTempC > ZN_AMBIENT_TEMP_C) {
      const cooled = Math.max(ZN_AMBIENT_TEMP_C, state.slideTempC - (dtMs / 1000) * 14);
      return { state: { ...state, slideTempC: cooled, flameStationaryMs: 0 }, event: 'idle' };
    }
    return { state, event: flameUnderSlide ? 'wrong-stage' : 'idle' };
  }

  const dtSec = Math.max(0, dtMs) / 1000;

  if (!flameUnderSlide) {
    const cooled = Math.max(ZN_AMBIENT_TEMP_C, state.slideTempC - dtSec * 12);
    return {
      state: {
        ...state,
        slideTempC: cooled,
        flameStationaryMs: 0,
      },
      event: 'idle',
    };
  }

  let nextTemp = state.slideTempC;
  let nextStationary = state.flameStationaryMs;

  if (isSweeping) {
    // Smooth back-and-forth sweeping drives temperature into the ideal 64–67°C steaming zone
    const targetTemp = 66;
    const rate = state.slideTempC < ZN_STEAM_MIN_C ? 28 : 10;
    if (state.slideTempC < targetTemp) {
      nextTemp = Math.min(targetTemp, state.slideTempC + dtSec * rate);
    } else {
      nextTemp = Math.max(targetTemp, state.slideTempC - dtSec * 14);
    }
    nextStationary = Math.max(0, state.flameStationaryMs - dtMs * 1.5);
  } else {
    // Holding flame stationary in one spot spikes temperature toward boiling (>= 90°C)
    nextStationary = state.flameStationaryMs + dtMs;
    const spikeRate = nextStationary > 650 ? 34 : 18;
    nextTemp = Math.min(100, state.slideTempC + dtSec * spikeRate);
  }

  // Boil / dry-out mistake physics
  if (nextTemp >= ZN_BOIL_THRESHOLD_C) {
    return {
      state: {
        ...state,
        slideTempC: 72,
        flameStationaryMs: 0,
        stainBoiledDry: true,
        boilCount: state.boilCount + 1,
        cfFloodPct: 35,
        stainStage: 'flood_cf',
        logs: appendLog(state.logs, 2, 'warning', {
          ar: 'غليان الصبغة وترسّب كاذب! تجاوزت الحرارة 90°م — أعد غمر الشريحة بكاربول فوكسين وحرّك اللهب بلطف ذهاباً وإياباً.',
          en: 'Stain boiled dry (>90 °C) causing false dye precipitate! Re-flood with Carbol Fuchsin and sweep flame gently.',
        }),
      },
      event: 'boiled',
    };
  }

  // Optimal steaming zone (58–76°C allows comfortable human hand feedback while highlighting 60–70°C)
  const inSteamZone = nextTemp >= 58 && nextTemp <= 76;
  const nextSteamPct = inSteamZone
    ? Math.min(100, state.steamProgressPct + dtSec * 32)
    : state.steamProgressPct;

  if (nextSteamPct >= 100) {
    return {
      state: {
        ...state,
        slideTempC: nextTemp,
        steamProgressPct: 100,
        flameStationaryMs: 0,
        stainStage: 'rinse_1',
        logs: appendLog(state.logs, 2, 'success', {
          ar: 'اكتمل التبخير اللطيف لمدة 5 دقائق (60–70°م) بنجاح دون غليان — اشطف بالماء المقطر.',
          en: 'Completed gentle 5-min steaming (60–70 °C) without boiling — rinse with distilled water.',
        }),
      },
      event: 'completed',
    };
  }

  return {
    state: {
      ...state,
      slideTempC: nextTemp,
      steamProgressPct: nextSteamPct,
      flameStationaryMs: nextStationary,
    },
    event: inSteamZone ? 'steaming' : 'heating',
  };
}

export function applyZnAcidAlcohol(
  state: ZnState,
  deltaSec: number
): { state: ZnState; event: 'decolorizing' | 'optimal-window' | 'over-decolorized' | 'wrong-stage' } {
  if (state.stainStage !== 'decolorize') {
    return {
      state: { ...state, outOfOrderCount: state.outOfOrderCount + 1 },
      event: 'wrong-stage',
    };
  }

  const nextSec = Math.min(42, state.decolorSec + Math.max(0, deltaSec));
  const crossedOver = state.decolorSec < ZN_DECOLOR_OVER_SEC && nextSec >= ZN_DECOLOR_OVER_SEC;

  let nextStatus: ZnDecolorStatus = state.decolorStatus;
  if (nextSec >= ZN_DECOLOR_OVER_SEC) {
    nextStatus = 'over';
  } else if (nextSec >= ZN_DECOLOR_MIN_SEC) {
    nextStatus = 'optimal';
  } else if (nextSec > 0) {
    nextStatus = 'under';
  }

  const nextLogs = crossedOver
    ? appendLog(state.logs, 2, 'warning', {
        ar: 'تجاوز زمن إزالة اللون الحد المثالي (>30 ثانية) — اشطف بالماء فوراً لتفادي بهتان العصيات.',
        en: 'Decolorization exceeded optimal window (>30 s) — rinse immediately to avoid fading weak AFB.',
      })
    : state.logs;

  return {
    state: {
      ...state,
      decolorSec: nextSec,
      decolorStatus: nextStatus,
      logs: nextLogs,
    },
    event:
      nextSec >= ZN_DECOLOR_OVER_SEC
        ? 'over-decolorized'
        : nextSec >= ZN_DECOLOR_MIN_SEC
        ? 'optimal-window'
        : 'decolorizing',
  };
}

export function applyZnMethyleneBlue(
  state: ZnState,
  deltaPct: number
): { state: ZnState; event: 'flooding' | 'completed' | 'wrong-stage' } {
  if (state.stainStage !== 'counterstain') {
    return {
      state: { ...state, outOfOrderCount: state.outOfOrderCount + 1 },
      event: 'wrong-stage',
    };
  }

  const nextPct = Math.min(100, state.mbFloodPct + Math.max(0, deltaPct));
  const done = nextPct >= 100;
  return {
    state: {
      ...state,
      mbFloodPct: nextPct,
      stainStage: done ? 'rinse_3' : 'counterstain',
      logs: done
        ? appendLog(state.logs, 2, 'success', {
            ar: 'تم التلوين المضاد بأزرق الميثيلين (0.3% لمدة دقيقة) — نفّذ الشطف النهائي اللطيف.',
            en: 'Counterstained with 0.3% Methylene Blue (1 min) — perform final gentle water rinse.',
          })
        : state.logs,
    },
    event: done ? 'completed' : 'flooding',
  };
}

export function applyZnWaterRinse(
  state: ZnState,
  deltaPct: number
): {
  state: ZnState;
  event:
    | 'rinsing'
    | 'rinse1-done'
    | 'rinse2-done-optimal'
    | 'rinse2-done-under'
    | 'rinse2-done-over'
    | 'rinse3-done'
    | 'wrong-stage';
} {
  // Rinse 1: After steaming
  if (state.stainStage === 'rinse_1') {
    const nextPct = Math.min(100, state.rinse1Pct + Math.max(0, deltaPct));
    const done = nextPct >= 100;
    return {
      state: {
        ...state,
        rinse1Pct: nextPct,
        slideTempC: Math.max(ZN_AMBIENT_TEMP_C, state.slideTempC - 6),
        stainStage: done ? 'decolorize' : 'rinse_1',
        logs: done
          ? appendLog(state.logs, 2, 'info', {
              ar: 'تم شطف فائض كاربول فوكسين بالماء المقطر — جاهز لإزالة اللون بحمض–كحول 3%.',
              en: 'Rinsed excess Carbol Fuchsin with distilled water — ready for 3% Acid-Alcohol decolorization.',
            })
          : state.logs,
      },
      event: done ? 'rinse1-done' : 'rinsing',
    };
  }

  // Rinse 2: Stops Acid-Alcohol decolorization (allow once user started decolorizing >= 4 s)
  if (state.stainStage === 'decolorize' && state.decolorSec >= 4) {
    const finalizedStatus: ZnDecolorStatus =
      state.decolorSec >= ZN_DECOLOR_OVER_SEC
        ? 'over'
        : state.decolorSec >= ZN_DECOLOR_MIN_SEC
        ? 'optimal'
        : 'under';
    const nextPct = Math.min(100, state.rinse2Pct + Math.max(0, deltaPct));
    const done = nextPct >= 100;
    const nextStage: ZnStainStage = done ? 'counterstain' : 'rinse_2';
    return {
      state: {
        ...state,
        decolorStatus: finalizedStatus,
        rinse2Pct: nextPct,
        stainStage: nextStage,
        logs: done
          ? appendLog(
              state.logs,
              2,
              finalizedStatus === 'optimal' ? 'success' : 'warning',
              finalizedStatus === 'optimal'
                ? {
                    ar: `تم إيقاف إزالة اللون بالماء عند ${Math.round(state.decolorSec)} ثانية (ضمن المدى المثالي 15–30 ث).`,
                    en: `Halted decolorization with water at ${Math.round(state.decolorSec)} s (optimal 15–30 s window).`,
                  }
                : finalizedStatus === 'under'
                ? {
                    ar: `إزالة لون قصيرة (${Math.round(state.decolorSec)} ث < 15 ث) — قد تبقى بقايا صبغة حمراء بالخلفية.`,
                    en: `Short decolorization (${Math.round(state.decolorSec)} s < 15 s) — residual red dye may remain in background.`,
                  }
                : {
                    ar: `إزالة لون مطوّلة (${Math.round(state.decolorSec)} ث > 30 ث) — يُنصح بدقة التوقيت لتفادي بهتان العصيات.`,
                    en: `Prolonged decolorization (${Math.round(state.decolorSec)} s > 30 s) — watch timing carefully to preserve AFB intensity.`,
                  }
            )
          : state.logs,
      },
      event: done
        ? finalizedStatus === 'optimal'
          ? 'rinse2-done-optimal'
          : finalizedStatus === 'under'
          ? 'rinse2-done-under'
          : 'rinse2-done-over'
        : 'rinsing',
    };
  }

  if (state.stainStage === 'rinse_2') {
    const nextPct = Math.min(100, state.rinse2Pct + Math.max(0, deltaPct));
    const done = nextPct >= 100;
    const status = state.decolorStatus === 'pending' ? 'optimal' : state.decolorStatus;
    return {
      state: {
        ...state,
        rinse2Pct: nextPct,
        stainStage: done ? 'counterstain' : 'rinse_2',
        logs: done
          ? appendLog(state.logs, 2, status === 'optimal' ? 'success' : 'warning', {
              ar: 'تم شطف الحمض–كحول بالماء المقطر — جاهز للتلوين المضاد بأزرق الميثيلين.',
              en: 'Rinsed Acid-Alcohol thoroughly — ready for 0.3% Methylene Blue counterstain.',
            })
          : state.logs,
      },
      event: done
        ? status === 'optimal'
          ? 'rinse2-done-optimal'
          : status === 'under'
          ? 'rinse2-done-under'
          : 'rinse2-done-over'
        : 'rinsing',
    };
  }

  // Rinse 3: Final rinse after Methylene Blue
  if (state.stainStage === 'rinse_3') {
    const nextPct = Math.min(100, state.rinse3Pct + Math.max(0, deltaPct));
    const done = nextPct >= 100;
    return {
      state: {
        ...state,
        rinse3Pct: nextPct,
        stainStage: done ? 'complete' : 'rinse_3',
        logs: done
          ? appendLog(state.logs, 2, 'success', {
              ar: 'اكتمل الشطف النهائي وتجفيف الشريحة — جاهزة للفحص المجهري بالعدسة الزيتية 100×.',
              en: 'Final rinse complete — slide is stained and ready for 100× oil-immersion microscopy.',
            })
          : state.logs,
      },
      event: done ? 'rinse3-done' : 'rinsing',
    };
  }

  return {
    state: { ...state, outOfOrderCount: state.outOfOrderCount + 1 },
    event: 'wrong-stage',
  };
}

export function isZnScene2Complete(state: ZnState): boolean {
  return state.stainStage === 'complete';
}

// ---------------------------------------------------------------------------
// Scene 3: 100x Oil-Immersion Microscopy & WHO / IUATLD Verdict
// ---------------------------------------------------------------------------

export function applyZnImmersionOil(state: ZnState): {
  state: ZnState;
  event: 'applied' | 'already-applied';
} {
  if (state.oilApplied) return { state, event: 'already-applied' };
  return {
    state: {
      ...state,
      oilApplied: true,
      logs: appendLog(state.logs, 3, 'success', {
        ar: 'تم وضع قطرة واحدة من زيت الغمر على المسحة لتقليل انكسار الضوء عند تكبير 100×.',
        en: 'Applied 1 drop of immersion oil onto the smear to match glass refractive index at 100×.',
      }),
    },
    event: 'applied',
  };
}

export function mountZnSlideOnStage(state: ZnState): {
  state: ZnState;
  event: 'mounted' | 'needs-oil' | 'already-mounted';
} {
  if (state.slideMounted) return { state, event: 'already-mounted' };
  if (!state.oilApplied) return { state, event: 'needs-oil' };
  return {
    state: {
      ...state,
      slideMounted: true,
      logs: appendLog(state.logs, 3, 'success', {
        ar: 'تم تثبيت الشريحة على منضدة المجهر وتلامس العدسة الزيتية 100× مع قطرة الزيت.',
        en: 'Mounted oiled slide on microscope stage with 100× oil-immersion objective engaged.',
      }),
    },
    event: 'mounted',
  };
}

export function computeZnBlurPx(focusValue: number, optimalFocus: number): number {
  const diff = Math.abs(focusValue - optimalFocus);
  if (diff <= 6) return 0;
  return Number(Math.min(10, ((diff - 6) / 48) * 10).toFixed(2));
}

export function adjustZnFineFocus(state: ZnState, nextFocus: number): ZnState {
  const clamped = Math.max(0, Math.min(100, Math.round(nextFocus)));
  const isSharp = Math.abs(clamped - state.optimalFocus) <= 7;
  const newlyLocked = isSharp && !state.focusLocked;
  const visited = isSharp
    ? Array.from(new Set([...state.visitedFields, getZnFieldIndex(state.panX, state.panY)]))
    : state.visitedFields;

  return {
    ...state,
    focusValue: clamped,
    focusLocked: state.focusLocked || isSharp,
    visitedFields: visited,
    logs: newlyLocked
      ? appendLog(state.logs, 3, 'success', {
          ar: 'تم ضبط الضابط الدقيق بنجاح — الحقل المجهري 100× واضح تماماً، اسحب الحقل لفحص عدة مناطق.',
          en: 'Crisp 100× fine focus achieved — pan across the optical field to inspect multiple fields.',
        })
      : state.logs,
  };
}

export function getZnFieldIndex(panX: number, panY: number): number {
  if (Math.abs(panX) < 55 && Math.abs(panY) < 55) return 0; // Center
  if (panX >= 0 && panY < 0) return 1; // NE
  if (panX < 0 && panY < 0) return 2; // NW
  if (panX >= 0 && panY >= 0) return 3; // SE
  return 4; // SW
}

export function panZnMicroscopeField(state: ZnState, nextPanX: number, nextPanY: number): ZnState {
  const clampedX = Math.max(-165, Math.min(165, nextPanX));
  const clampedY = Math.max(-165, Math.min(165, nextPanY));
  const isSharp = Math.abs(state.focusValue - state.optimalFocus) <= 7;
  const fieldIdx = getZnFieldIndex(clampedX, clampedY);
  const visited =
    isSharp && !state.visitedFields.includes(fieldIdx)
      ? [...state.visitedFields, fieldIdx]
      : state.visitedFields;
  return {
    ...state,
    panX: clampedX,
    panY: clampedY,
    visitedFields: visited,
  };
}

export function selectZnVerdict(
  state: ZnState,
  result: ZnAfbResult | null,
  grade: ZnWhoGrade | null
): ZnState {
  return {
    ...state,
    selectedResult: result,
    selectedGrade: grade,
  };
}

// Deterministic pseudo-random generator for reproducible microscopic fields
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SPECIMEN_SEEDS: Record<ZnSpecimenId, number> = {
  afb_pos_3: 30483,
  afb_pos_2: 20482,
  afb_pos_1: 10481,
  afb_neg: 40480,
};

export function generateZnOpticalField(specimenId: ZnSpecimenId): ZnOpticalFieldData {
  const profile = ZN_SPECIMENS[specimenId];
  const rand = mulberry32(SPECIMEN_SEEDS[specimenId]);

  const backgroundCells: ZnOpticalBackgroundCell[] = [];

  // 16 blue squamous epithelial cells across virtual field (-240..240)
  for (let i = 0; i < 16; i++) {
    backgroundCells.push({
      id: `epi-${i}`,
      kind: 'epithelial',
      x: (rand() - 0.5) * 480,
      y: (rand() - 0.5) * 480,
      r: 22 + rand() * 14,
      angleDeg: rand() * 360,
      opacity: 0.24 + rand() * 0.14,
    });
  }

  // 28 blue polymorphonuclear leukocytes (neutrophils)
  for (let i = 0; i < 28; i++) {
    backgroundCells.push({
      id: `wbc-${i}`,
      kind: 'leukocyte',
      x: (rand() - 0.5) * 470,
      y: (rand() - 0.5) * 470,
      r: 10 + rand() * 4,
      angleDeg: rand() * 360,
      opacity: 0.45 + rand() * 0.2,
    });
  }

  // 54 blue non-acid-fast cocci & short rods
  for (let i = 0; i < 54; i++) {
    backgroundCells.push({
      id: `naf-${i}`,
      kind: i % 3 === 0 ? 'nonAfbRod' : 'nonAfbCocci',
      x: (rand() - 0.5) * 480,
      y: (rand() - 0.5) * 480,
      r: 2.3 + rand() * 1.4,
      angleDeg: rand() * 360,
      opacity: 0.52 + rand() * 0.25,
    });
  }

  const bacilli: ZnOpticalBacillus[] = [];
  const total = profile.totalBacilliInVirtualField;

  // Ensure guaranteed visible placement across center + quadrants so counts strictly match WHO grading
  const fieldCenters: Array<[number, number]> = [
    [0, 0],
    [115, -105],
    [-115, -105],
    [115, 105],
    [-115, 105],
  ];

  for (let i = 0; i < total; i++) {
    const [cx, cy] = fieldCenters[i % fieldCenters.length];
    const spread = specimenId === 'afb_pos_1' ? 58 : 88;
    const x = cx + (rand() - 0.5) * spread * 1.6;
    const y = cy + (rand() - 0.5) * spread * 1.6;
    bacilli.push({
      id: `afb-${i}`,
      x,
      y,
      angleDeg: rand() * 360,
      length: 13 + rand() * 7,
      curvature: (rand() - 0.5) * 5.2,
      beads: 3 + Math.floor(rand() * 3),
      opacity: 0.88 + rand() * 0.12,
    });
  }

  return { bacilli, backgroundCells };
}

export function evaluateZiehlNeelsenRun(state: ZnState): ZnEvaluationResult {
  const profile = ZN_SPECIMENS[state.specimenId];
  const resultCorrect = state.selectedResult === profile.afbResult;
  const gradeCorrect = state.selectedGrade === profile.whoGrade;

  let score = 100;
  if (!resultCorrect) score -= 35;
  if (!gradeCorrect) score -= 20;

  const scorchPenalty = Math.min(16, state.scorchCount * 8);
  const boilPenalty = Math.min(20, state.boilCount * 10);
  const decolorPenalty = state.decolorStatus === 'optimal' ? 0 : 8;
  const orderPenalty = Math.min(9, state.outOfOrderCount * 3);
  const fieldPenalty = state.visitedFields.length >= 2 ? 0 : 5;

  score = Math.max(
    0,
    score - scorchPenalty - boilPenalty - decolorPenalty - orderPenalty - fieldPenalty
  );

  const passed = resultCorrect && gradeCorrect && score >= 75;
  const xpEarned = passed ? ZN_XP_REWARD : 0;

  const rows: ZnEvaluationResult['rows'] = [
    {
      label: { ar: 'نتيجة العصيات المقاومة للحمض (AFB)', en: 'Acid-Fast Bacilli (AFB) Result' },
      value: {
        ar:
          profile.afbResult === 'positive'
            ? resultCorrect
              ? 'إيجابي (AFB Positive) ✓'
              : 'المتوقع: إيجابي (AFB Positive)'
            : resultCorrect
            ? 'سلبي (AFB Negative) ✓'
            : 'المتوقع: سلبي (AFB Negative)',
        en:
          profile.afbResult === 'positive'
            ? resultCorrect
              ? 'AFB Positive ✓'
              : 'Expected: AFB Positive'
            : resultCorrect
            ? 'AFB Negative ✓'
            : 'Expected: AFB Negative',
      },
      status: resultCorrect ? 'good' : 'bad',
    },
    {
      label: { ar: 'تصنيف منظمة الصحة العالمية (WHO / IUATLD)', en: 'WHO / IUATLD Smear Grade' },
      value: {
        ar: gradeCorrect
          ? `${profile.whoGrade.toUpperCase()} — مطابق`
          : `إجابتك: ${(state.selectedGrade ?? '—').toUpperCase()} | المرجعي: ${profile.whoGrade.toUpperCase()}`,
        en: gradeCorrect
          ? `${profile.whoGrade.toUpperCase()} — Verified`
          : `Yours: ${(state.selectedGrade ?? '—').toUpperCase()} | Expected: ${profile.whoGrade.toUpperCase()}`,
      },
      status: gradeCorrect ? 'good' : 'bad',
    },
    {
      label: { ar: 'التثبيت باللهب (3 تمريرات)', en: 'Heat Fixation (3 Flame Passes)' },
      value: {
        ar:
          state.scorchCount === 0
            ? '3/3 تمريرات سلسة دون احتراق'
            : `تم التثبيت مع ${state.scorchCount} تنبيه احتراق`,
        en:
          state.scorchCount === 0
            ? '3/3 smooth passes without scorching'
            : `Fixed with ${state.scorchCount} scorch alert(s)`,
      },
      status: state.scorchCount === 0 ? 'good' : 'warn',
    },
    {
      label: { ar: 'التسخين اللطيف بكاربول فوكسين (60–70°م)', en: 'Hot Carbol Fuchsin Steaming (60–70 °C)' },
      value: {
        ar:
          state.boilCount === 0
            ? 'تبخير لطيف متوازن دون غليان'
            : `حدث غليان/جفاف ${state.boilCount} مرة وتمت إعادة الغمر`,
        en:
          state.boilCount === 0
            ? 'Gentle steaming maintained without boiling'
            : `Boiled dry ${state.boilCount} time(s) and re-flooded`,
      },
      status: state.boilCount === 0 ? 'good' : 'warn',
    },
    {
      label: { ar: 'إزالة اللون بحمض–كحول 3% (15–30 ث)', en: '3% Acid-Alcohol Decolorization (15–30 s)' },
      value: {
        ar:
          state.decolorStatus === 'optimal'
            ? `مثالي (${Math.round(state.decolorSec)} ثانية)`
            : state.decolorStatus === 'under'
            ? `أقصر من المثالي (${Math.round(state.decolorSec)} ثانية)`
            : `أطول من المثالي (${Math.round(state.decolorSec)} ثانية)`,
        en:
          state.decolorStatus === 'optimal'
            ? `Optimal (${Math.round(state.decolorSec)} s)`
            : state.decolorStatus === 'under'
            ? `Under-decolorized (${Math.round(state.decolorSec)} s)`
            : `Over-decolorized (${Math.round(state.decolorSec)} s)`,
      },
      status: state.decolorStatus === 'optimal' ? 'good' : 'warn',
    },
    {
      label: { ar: 'مسح الحقول الزيتية 100×', en: '100× Oil-Immersion Field Inspection' },
      value: {
        ar: `${state.visitedFields.length} / 5 حقول مفحوصة بوضوح بؤري`,
        en: `${state.visitedFields.length} / 5 fields inspected in crisp focus`,
      },
      status: state.visitedFields.length >= 2 ? 'good' : 'warn',
    },
  ];

  const diagnoses: ZnEvaluationResult['diagnoses'] = [
    {
      severity: passed ? 'success' : 'error',
      text: {
        ar:
          profile.afbResult === 'positive'
            ? `تقاوم عصيات المتفطرات إزالة اللون بـ 3% حمض–كحول بفضل جدارها الخلوي الغني بأحماض الميكوليك الشمعية، فتحتفظ بصبغة كاربول فوكسين القرمزية الساخنة بينما تتلوّن الخلفية بأزرق الميثيلين. ${profile.clinicalNote.ar}`
            : `عند غياب العصيات ذات الجدار الشمعي الغني بأحماض الميكوليك، يزيل حمض–كحول 3% صبغة كاربول فوكسين تماماً لتأخذ جميع الخلايا الظهارية والكريات البيض والفلورا لون أزرق الميثيلين فقط. ${profile.clinicalNote.ar}`,
        en:
          profile.afbResult === 'positive'
            ? `Mycobacteria resist 3% Acid-Alcohol decolorization because their waxy cell wall is rich in mycolic acids, retaining hot magenta Carbol Fuchsin against a Methylene Blue background. ${profile.clinicalNote.en}`
            : `Without waxy mycolic-acid cell walls, 3% Acid-Alcohol completely strips Carbol Fuchsin so epithelial cells, leukocytes, and normal flora counterstain uniformly blue. ${profile.clinicalNote.en}`,
      },
    },
  ];

  if (state.boilCount > 0) {
    diagnoses.push({
      severity: 'warning',
      text: {
        ar: 'تجنّب إبقاء اللهب ساكناً أسفل الشريحة؛ فغليان كاربول فوكسين يكوّن بلورات راسبة قد تُلتبس مع العصيات الإيجابية.',
        en: 'Avoid holding the flame stationary beneath the slide; boiling Carbol Fuchsin forms crystalline dye precipitates that can mimic AFB.',
      },
    });
  }

  if (state.decolorStatus !== 'optimal') {
    diagnoses.push({
      severity: 'warning',
      text: {
        ar: 'حافظ على نافذة إزالة اللون بين 15–30 ثانية ثم اشطف فوراً بالماء المقطر لضمان تباين حاد بين العصيات القرمزية والخلفية الزرقاء.',
        en: 'Keep Acid-Alcohol decolorization within 15–30 s followed by an immediate water rinse for crisp magenta-on-blue contrast.',
      },
    });
  }

  return {
    passed,
    accuracyScore: score,
    xpEarned,
    resultCorrect,
    gradeCorrect,
    rows,
    diagnoses,
  };
}

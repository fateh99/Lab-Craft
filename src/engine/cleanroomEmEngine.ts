import { LocalizedText } from '../types/lab';

export type CleanroomZoneId = 'grade-a' | 'grade-b';
export type EmSceneId = 'air' | 'surface' | 'verdict';
export type EmSamplingPointId = 'activeAir' | 'settle' | 'rodac' | 'glove';
export type EmVerdictId = 'pass' | 'alert' | 'action-fail';
export type EmScenarioId =
  | 'compliant-controlled'
  | 'personnel-glove-excursion'
  | 'air-sporeformer-excursion'
  | 'alert-trend-watch';

export type FingerId = 'thumb' | 'index' | 'middle' | 'ring' | 'little';

export const FINGER_ORDER: readonly FingerId[] = [
  'thumb',
  'index',
  'middle',
  'ring',
  'little',
] as const;

export const SAMPLING_POINT_ORDER: readonly EmSamplingPointId[] = [
  'activeAir',
  'settle',
  'rodac',
  'glove',
] as const;

export interface CleanroomZoneSpec {
  id: CleanroomZoneId;
  isoClass: string;
  gmpGrade: string;
  shortCode: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  differentialPressurePa: number;
  airflowVelocityMs: number;
  airflowLabel: LocalizedText;
  usp1116CrrLimitPct: number;
  usp1116CrrLabel: LocalizedText;
  annex1ActionLimits: Record<EmSamplingPointId, number>;
  annex1AlertLimits: Record<EmSamplingPointId, number>;
  annex1LimitLabels: Record<EmSamplingPointId, string>;
  note: LocalizedText;
}

export const CLEANROOM_ZONES: Record<CleanroomZoneId, CleanroomZoneSpec> = {
  'grade-a': {
    id: 'grade-a',
    isoClass: 'ISO 5',
    gmpGrade: 'EU GMP Grade A',
    shortCode: 'ISO 5 / Grade A',
    title: {
      ar: 'ISO 5 / EU GMP Grade A — منطقة التعبئة العقيمة الحرجة (LAF)',
      en: 'ISO 5 / EU GMP Grade A — Critical Aseptic Filling Zone (LAF)',
    },
    subtitle: {
      ar: 'تدفق هواء صفحي أحادي الاتجاه (0.45 m/s) فوق القوارير العقيمة المفتوحة — لا تسامح مع أي مستعمرة (No Growth).',
      en: 'Unidirectional laminar HEPA airflow (0.45 m/s) over open sterile vials — strict No Growth (< 1 CFU) across all sites.',
    },
    differentialPressurePa: 15,
    airflowVelocityMs: 0.45,
    airflowLabel: {
      ar: '0.45 m/s تدفق صفحي هابط',
      en: '0.45 m/s Unidirectional LAF',
    },
    usp1116CrrLimitPct: 1.0,
    usp1116CrrLabel: {
      ar: '< 1% (العوازل < 0.1%)',
      en: '< 1% (Isolator < 0.1%)',
    },
    annex1ActionLimits: {
      activeAir: 0,
      settle: 0,
      rodac: 0,
      glove: 0,
    },
    annex1AlertLimits: {
      activeAir: 0,
      settle: 0,
      rodac: 0,
      glove: 0,
    },
    annex1LimitLabels: {
      activeAir: 'No Growth (< 1 CFU/m³)',
      settle: 'No Growth (< 1 CFU/4 h)',
      rodac: 'No Growth (< 1 CFU/plate)',
      glove: 'No Growth (< 1 CFU/glove)',
    },
    note: {
      ar: 'في الدرجة A، أي مستعمرة واحدة (≥ 1 CFU) تُعد تجاوزاً لحد العمل وتستوجب التعريف الميكروبي الكامل وفتح تحقيق انحراف.',
      en: 'In Grade A, any single colony (≥ 1 CFU) breaches the Action Limit and triggers mandatory species ID and Deviation investigation.',
    },
  },
  'grade-b': {
    id: 'grade-b',
    isoClass: 'ISO 7',
    gmpGrade: 'EU GMP Grade B',
    shortCode: 'ISO 7 / Grade B',
    title: {
      ar: 'ISO 7 / EU GMP Grade B — الغرفة النظيفة المحيطة (Aseptic Background)',
      en: 'ISO 7 / EU GMP Grade B — Aseptic Background Cleanroom',
    },
    subtitle: {
      ar: 'بيئة الخلفية العقيمة المحيطة بمنطقة التعبئة بفرق ضغط موجب (+15 Pa) ومعدل استرداد CRR < 5%.',
      en: 'Aseptic background environment surrounding Grade A with +15 Pa positive pressure cascade and USP <1116> CRR < 5%.',
    },
    differentialPressurePa: 15,
    airflowVelocityMs: 0.3,
    airflowLabel: {
      ar: '≥ 20 تبديل هواء/ساعة (HEPA)',
      en: '≥ 20 ACH Turbulent HEPA',
    },
    usp1116CrrLimitPct: 5.0,
    usp1116CrrLabel: {
      ar: '< 5%',
      en: '< 5%',
    },
    annex1ActionLimits: {
      activeAir: 10,
      settle: 5,
      rodac: 5,
      glove: 5,
    },
    annex1AlertLimits: {
      activeAir: 5,
      settle: 3,
      rodac: 3,
      glove: 3,
    },
    annex1LimitLabels: {
      activeAir: '≤ 10 CFU/m³',
      settle: '≤ 5 CFU/4 h',
      rodac: '≤ 5 CFU/plate',
      glove: '≤ 5 CFU/glove',
    },
    note: {
      ar: 'في الدرجة B، تُضبط حدود التنبيه عادةً عند 50–60% من حد العمل لرصد الاتجاهات المبكرة قبل بلوغ التجاوز الحرج.',
      en: 'In Grade B, Alert Levels (typically 50–60% of Action Limits) detect adverse trends before reaching critical Action excursions.',
    },
  },
};

export interface CompendialGradeRow {
  grade: string;
  iso: string;
  crr: string;
  activeAir: string;
  settle: string;
  rodac: string;
  glove: string;
}

export const ISO_ANNEX1_REFERENCE_TABLE: readonly CompendialGradeRow[] = [
  {
    grade: 'Grade A',
    iso: 'ISO 5',
    crr: '< 1% (< 0.1% Isolator)',
    activeAir: 'No Growth',
    settle: 'No Growth',
    rodac: 'No Growth',
    glove: 'No Growth',
  },
  {
    grade: 'Grade B',
    iso: 'ISO 7',
    crr: '< 5%',
    activeAir: '≤ 10 CFU/m³',
    settle: '≤ 5 CFU/4 h',
    rodac: '≤ 5 CFU/plate',
    glove: '≤ 5 CFU/glove',
  },
  {
    grade: 'Grade C',
    iso: 'ISO 8',
    crr: '< 10%',
    activeAir: '≤ 100 CFU/m³',
    settle: '≤ 50 CFU/4 h',
    rodac: '≤ 25 CFU/plate',
    glove: 'N/A',
  },
  {
    grade: 'Grade D',
    iso: 'ISO 8 / CNC',
    crr: 'Trended',
    activeAir: '≤ 200 CFU/m³',
    settle: '≤ 100 CFU/4 h',
    rodac: '≤ 50 CFU/plate',
    glove: 'N/A',
  },
] as const;

export const SAMPLING_POINT_META: Record<
  EmSamplingPointId,
  {
    id: EmSamplingPointId;
    shortCode: string;
    label: LocalizedText;
    unit: string;
    mediumLabel: string;
  }
> = {
  activeAir: {
    id: 'activeAir',
    shortCode: 'Active Air',
    label: { ar: 'الهواء النشط (1000 L / 1 m³)', en: 'Active Air (1000 L / 1 m³)' },
    unit: 'CFU/m³',
    mediumLabel: '90 mm TSA',
  },
  settle: {
    id: 'settle',
    shortCode: 'Settle Plate',
    label: { ar: 'الطبق الترسيبي (4 ساعات)', en: 'Settle Plate (4 h Exposure)' },
    unit: 'CFU/4 h',
    mediumLabel: '90 mm TSA',
  },
  rodac: {
    id: 'rodac',
    shortCode: 'RODAC Surface',
    label: { ar: 'طبق التلامس RODAC (السطح)', en: 'RODAC Contact Plate (Surface)' },
    unit: 'CFU/plate',
    mediumLabel: '55 mm TSA + Lecithin/Tween 80',
  },
  glove: {
    id: 'glove',
    shortCode: '5-Finger Glove',
    label: { ar: 'بصمة القفازات (5 أصابع)', en: '5-Finger Glove Print' },
    unit: 'CFU/glove',
    mediumLabel: '90 mm TSA',
  },
};

export interface EmColonyMarker {
  id: string;
  /** Normalized position (-0.75..0.75) inside agar plate */
  nx: number;
  ny: number;
  radiusPx: number;
  morphology: 'skin-flora-creamy' | 'bacillus-wrinkled' | 'mold-fuzzy';
  speciesHint: string;
}

export interface EmScenarioInstance {
  scenarioId: EmScenarioId;
  zoneId: CleanroomZoneId;
  label: LocalizedText;
  counts: Record<EmSamplingPointId, number>;
  colonies: Record<EmSamplingPointId, EmColonyMarker[]>;
  monthlyPositiveSamples: number;
  monthlyTotalSamples: number;
  crrPercent: number;
  identifiedFlora: LocalizedText;
  expectedBreachedPoints: EmSamplingPointId[];
  expectedAlertPoints: EmSamplingPointId[];
  expectedVerdict: EmVerdictId;
  capaGuidance: LocalizedText;
}

export function calculateCrrPercent(positiveSamples: number, totalSamples: number): number {
  if (totalSamples <= 0) return 0;
  return Number(((positiveSamples / totalSamples) * 100).toFixed(2));
}

export function evaluateEmCompliance(
  zoneId: CleanroomZoneId,
  counts: Record<EmSamplingPointId, number>,
  crrPercent: number
): {
  breachedPoints: EmSamplingPointId[];
  alertPoints: EmSamplingPointId[];
  crrBreached: boolean;
  expectedVerdict: EmVerdictId;
} {
  const zone = CLEANROOM_ZONES[zoneId];
  const breachedPoints: EmSamplingPointId[] = [];
  const alertPoints: EmSamplingPointId[] = [];

  for (const pt of SAMPLING_POINT_ORDER) {
    const val = counts[pt];
    const actionLimit = zone.annex1ActionLimits[pt];
    const alertLimit = zone.annex1AlertLimits[pt];
    if (val > actionLimit) {
      breachedPoints.push(pt);
    } else if (zoneId === 'grade-b' && val > alertLimit) {
      alertPoints.push(pt);
    }
  }

  const crrBreached = crrPercent >= zone.usp1116CrrLimitPct;

  let expectedVerdict: EmVerdictId = 'pass';
  if (breachedPoints.length > 0 || crrBreached) {
    expectedVerdict = 'action-fail';
  } else if (alertPoints.length > 0) {
    expectedVerdict = 'alert';
  }

  return { breachedPoints, alertPoints, crrBreached, expectedVerdict };
}

function generateColoniesForPoint(
  point: EmSamplingPointId,
  count: number,
  morphology: EmColonyMarker['morphology'],
  speciesHint: string
): EmColonyMarker[] {
  const presets: Array<[number, number, number]> = [
    [-0.36, -0.24, 6.2],
    [0.28, -0.3, 5.8],
    [-0.12, 0.34, 6.5],
    [0.42, 0.22, 5.4],
    [-0.48, 0.14, 5.6],
    [0.06, -0.44, 5.5],
    [0.18, 0.08, 6.0],
    [-0.26, -0.02, 5.2],
    [0.46, -0.1, 5.7],
    [-0.08, -0.18, 5.9],
    [-0.32, 0.4, 5.3],
    [0.24, 0.44, 5.6],
    [-0.5, -0.34, 5.1],
    [0.02, 0.18, 6.1],
  ];
  const out: EmColonyMarker[] = [];
  for (let i = 0; i < count; i++) {
    const [nx, ny, r] = presets[i % presets.length];
    const jitter = i >= presets.length ? 0.08 : 0;
    out.push({
      id: `${point}-col-${i + 1}`,
      nx: Number((nx + jitter).toFixed(2)),
      ny: Number((ny - jitter).toFixed(2)),
      radiusPx: morphology === 'mold-fuzzy' ? r + 3.2 : r,
      morphology,
      speciesHint,
    });
  }
  return out;
}

export function getAvailableScenariosForZone(zoneId: CleanroomZoneId): EmScenarioId[] {
  if (zoneId === 'grade-b') {
    return [
      'compliant-controlled',
      'personnel-glove-excursion',
      'air-sporeformer-excursion',
      'alert-trend-watch',
    ];
  }
  return [
    'compliant-controlled',
    'personnel-glove-excursion',
    'air-sporeformer-excursion',
  ];
}

export function buildEmScenario(
  zoneId: CleanroomZoneId,
  scenarioId: EmScenarioId
): EmScenarioInstance {
  // Grade A does not have a non-zero Alert tier (any >= 1 CFU is an Action breach)
  const resolvedScenario: EmScenarioId =
    zoneId === 'grade-a' && scenarioId === 'alert-trend-watch'
      ? 'personnel-glove-excursion'
      : scenarioId;

  if (resolvedScenario === 'compliant-controlled') {
    const counts: Record<EmSamplingPointId, number> =
      zoneId === 'grade-a'
        ? { activeAir: 0, settle: 0, rodac: 0, glove: 0 }
        : { activeAir: 2, settle: 1, rodac: 1, glove: 0 };
    const pos = zoneId === 'grade-a' ? 0 : 4;
    const total = 120;
    const crrPercent = calculateCrrPercent(pos, total);
    const evalRes = evaluateEmCompliance(zoneId, counts, crrPercent);
    return {
      scenarioId: resolvedScenario,
      zoneId,
      label: {
        ar: 'حالة مسيطر عليها ومطابقة (Controlled State)',
        en: 'Compliant Controlled State',
      },
      counts,
      colonies: {
        activeAir: generateColoniesForPoint('activeAir', counts.activeAir, 'skin-flora-creamy', 'Micrococcus luteus'),
        settle: generateColoniesForPoint('settle', counts.settle, 'skin-flora-creamy', 'Micrococcus spp.'),
        rodac: generateColoniesForPoint('rodac', counts.rodac, 'skin-flora-creamy', 'Staphylococcus spp.'),
        glove: [],
      },
      monthlyPositiveSamples: pos,
      monthlyTotalSamples: total,
      crrPercent,
      identifiedFlora: {
        ar: zoneId === 'grade-a'
          ? 'لا يوجد نمو ميكروبي (0 CFU) — سلامة كاملة للتدفق الصفحي والتعقيم.'
          : 'عزلات خلفية طفيفة ضمن حدود الدرجة B دون اتجاه تصاعدي.',
        en: zoneId === 'grade-a'
          ? 'Zero microbial recovery (0 CFU) — full LAF & aseptic integrity confirmed.'
          : 'Trace background flora well below Grade B Alert/Action limits with stable CRR.',
      },
      expectedBreachedPoints: evalRes.breachedPoints,
      expectedAlertPoints: evalRes.alertPoints,
      expectedVerdict: evalRes.expectedVerdict,
      capaGuidance: {
        ar: 'البيئة العقيمة تحت السيطرة التامة وفق USP <1116> و EU GMP Annex 1 — يُعتمد استمرار التعبئة والإفراج الروتيني.',
        en: 'Cleanroom environment is in a state of microbiological control per USP <1116> & EU GMP Annex 1 — continue aseptic operations.',
      },
    };
  }

  if (resolvedScenario === 'personnel-glove-excursion') {
    const counts: Record<EmSamplingPointId, number> =
      zoneId === 'grade-a'
        ? { activeAir: 0, settle: 0, rodac: 0, glove: 3 }
        : { activeAir: 2, settle: 1, rodac: 2, glove: 7 };
    const pos = zoneId === 'grade-a' ? 3 : 9;
    const total = 120;
    const crrPercent = calculateCrrPercent(pos, total);
    const evalRes = evaluateEmCompliance(zoneId, counts, crrPercent);
    return {
      scenarioId: resolvedScenario,
      zoneId,
      label: {
        ar: 'تجاوز قفازات المشغّل — بكتيريا جلدية (Staphylococcus epidermidis)',
        en: 'Personnel Glove Excursion — Human Skin Flora (S. epidermidis)',
      },
      counts,
      colonies: {
        activeAir: generateColoniesForPoint('activeAir', counts.activeAir, 'skin-flora-creamy', 'Micrococcus spp.'),
        settle: generateColoniesForPoint('settle', counts.settle, 'skin-flora-creamy', 'Micrococcus spp.'),
        rodac: generateColoniesForPoint('rodac', counts.rodac, 'skin-flora-creamy', 'S. epidermidis'),
        glove: generateColoniesForPoint('glove', counts.glove, 'skin-flora-creamy', 'Staphylococcus epidermidis'),
      },
      monthlyPositiveSamples: pos,
      monthlyTotalSamples: total,
      crrPercent,
      identifiedFlora: {
        ar: 'Staphylococcus epidermidis (فلورا جلدية بشرية كريمية بيضاء) — مؤشر مباشر لخلل في تقنية التعقيم أو ارتداء القفازات.',
        en: 'Staphylococcus epidermidis (creamy white human skin flora) — directly implicates aseptic gowning or glove sanitization breach.',
      },
      expectedBreachedPoints: evalRes.breachedPoints,
      expectedAlertPoints: evalRes.alertPoints,
      expectedVerdict: evalRes.expectedVerdict,
      capaGuidance: {
        ar: 'تجاوز حد العمل! يجب فتح تحقيق انحراف، تعريف السلالة، تقييم تأثير الدفعة، وإعادة تأهيل المشغّل في ارتداء الملابس العقيمة وتطهير القفازات.',
        en: 'Action Limit breached! Open Deviation, perform species ID, assess batch impact, and retrain/requalify operator aseptic gowning & glove disinfection.',
      },
    };
  }

  if (resolvedScenario === 'alert-trend-watch') {
    const counts: Record<EmSamplingPointId, number> = {
      activeAir: 7,
      settle: 2,
      rodac: 2,
      glove: 1,
    };
    const pos = 5;
    const total = 120;
    const crrPercent = calculateCrrPercent(pos, total); // 4.17% < 5%
    const evalRes = evaluateEmCompliance(zoneId, counts, crrPercent);
    return {
      scenarioId: resolvedScenario,
      zoneId,
      label: {
        ar: 'تجاوز حد التنبيه المبكر في الهواء النشط (Grade B Alert)',
        en: 'Early Alert Level Trend in Active Air (Grade B)',
      },
      counts,
      colonies: {
        activeAir: generateColoniesForPoint('activeAir', counts.activeAir, 'skin-flora-creamy', 'Micrococcus luteus'),
        settle: generateColoniesForPoint('settle', counts.settle, 'skin-flora-creamy', 'Micrococcus spp.'),
        rodac: generateColoniesForPoint('rodac', counts.rodac, 'skin-flora-creamy', 'Staphylococcus hominis'),
        glove: generateColoniesForPoint('glove', counts.glove, 'skin-flora-creamy', 'S. epidermidis'),
      },
      monthlyPositiveSamples: pos,
      monthlyTotalSamples: total,
      crrPercent,
      identifiedFlora: {
        ar: 'Micrococcus luteus (7 CFU/m³) — أعلى من حد التنبيه (5) ولكن ضمن حد العمل (≤ 10) ومعدل CRR < 5%.',
        en: 'Micrococcus luteus (7 CFU/m³) — above Alert Level (5) but below Action Limit (≤ 10) with CRR < 5%.',
      },
      expectedBreachedPoints: evalRes.breachedPoints,
      expectedAlertPoints: evalRes.alertPoints,
      expectedVerdict: evalRes.expectedVerdict,
      capaGuidance: {
        ar: 'تجاوز حد التنبيه فقط: يُسجّل في تحليل الاتجاهات وتُكثّف المراقبة وتدقيق حركة الأفراد دون إيقاف فوري للخط.',
        en: 'Alert Level reached: document in trend log, intensify air monitoring, and review personnel traffic before an Action Limit breach occurs.',
      },
    };
  }

  // air-sporeformer-excursion
  const counts: Record<EmSamplingPointId, number> =
    zoneId === 'grade-a'
      ? { activeAir: 2, settle: 1, rodac: 0, glove: 0 }
      : { activeAir: 14, settle: 7, rodac: 1, glove: 0 };
  const pos = zoneId === 'grade-a' ? 4 : 11;
  const total = 120;
  const crrPercent = calculateCrrPercent(pos, total);
  const evalRes = evaluateEmCompliance(zoneId, counts, crrPercent);
  return {
    scenarioId: resolvedScenario,
    zoneId,
    label: {
      ar: 'تجاوز هوائي بـ أبواغ وفطريات (Bacillus spp. & Aspergillus)',
      en: 'Airborne Sporeformer & Mold Excursion (Bacillus & Aspergillus)',
    },
    counts,
    colonies: {
      activeAir: generateColoniesForPoint('activeAir', counts.activeAir, 'bacillus-wrinkled', 'Bacillus subtilis (Sporeformer)'),
      settle: generateColoniesForPoint('settle', counts.settle, 'mold-fuzzy', 'Aspergillus brasiliensis (Mold)'),
      rodac: generateColoniesForPoint('rodac', counts.rodac, 'bacillus-wrinkled', 'Bacillus spp.'),
      glove: [],
    },
    monthlyPositiveSamples: pos,
    monthlyTotalSamples: total,
    crrPercent,
    identifiedFlora: {
      ar: 'أبواغ Bacillus spp. وعفن Aspergillus — مقاومة لـ 70% IPA، تشير إلى فجوة في التعقيم بالمبيدات البوغية (Sporicide) أو فحص مرشح HEPA.',
      en: 'Bacillus spp. sporeformers & Aspergillus mold — resistant to 70% IPA, indicating a sporicidal sanitization gap or HEPA/material-transfer breach.',
    },
    expectedBreachedPoints: evalRes.breachedPoints,
    expectedAlertPoints: evalRes.alertPoints,
    expectedVerdict: evalRes.expectedVerdict,
    capaGuidance: {
      ar: 'تجاوز حرج بالأبواغ! أوقف الخط وافتح انحرافاً فورياً، نفّذ فحص سلامة مرشحات HEPA، وطبّق تعقيماً شاملاً بمبيد بوغي (Sporicidal Agent مثل H₂O₂/PAA).',
      en: 'Critical Sporeformer Excursion! Halt filling, initiate Deviation, verify HEPA integrity, and execute full sporicidal decontamination (e.g., H₂O₂ / Peracetic Acid).',
    },
  };
}

// ============================================================================
// SCENE 1 STATE MACHINE — ACTIVE AIR SAMPLER (1 m³) & SETTLE PLATE (4 h)
// ============================================================================

export interface EmScene1State {
  samplerHeadOpen: boolean;
  activePlateUncapped: boolean;
  activePlateSeated: boolean;
  samplerHeadLocked: boolean;
  airSampleVolumeL: number; // 0..1000 L
  airSampleDone: boolean;
  activePlateRemoved: boolean;
  activePlateRecapped: boolean;

  settlePlatePlaced: boolean;
  settleLidOpened: boolean;
  settleExposureHours: number; // 0..4
  settleRecapped: boolean;

  firstAirViolations: number;
  completed: boolean;
}

export function createInitialEmScene1State(): EmScene1State {
  return {
    samplerHeadOpen: false,
    activePlateUncapped: false,
    activePlateSeated: false,
    samplerHeadLocked: false,
    airSampleVolumeL: 0,
    airSampleDone: false,
    activePlateRemoved: false,
    activePlateRecapped: false,

    settlePlatePlaced: false,
    settleLidOpened: false,
    settleExposureHours: 0,
    settleRecapped: false,

    firstAirViolations: 0,
    completed: false,
  };
}

export function toggleSamplerHead(
  state: EmScene1State,
  open: boolean
): { state: EmScene1State; alert?: 'seat-plate-first' | 'ok' } {
  if (open) {
    return {
      state: { ...state, samplerHeadOpen: true, samplerHeadLocked: false },
      alert: 'ok',
    };
  }
  if (!state.activePlateSeated && !state.airSampleDone) {
    return { state, alert: 'seat-plate-first' };
  }
  return {
    state: {
      ...state,
      samplerHeadOpen: false,
      samplerHeadLocked: state.activePlateSeated && !state.airSampleDone,
    },
    alert: 'ok',
  };
}

export function uncapActiveAirPlate(state: EmScene1State): EmScene1State {
  if (state.activePlateUncapped || state.airSampleDone) return state;
  return { ...state, activePlateUncapped: true };
}

export function seatActiveAirPlate(
  state: EmScene1State
): { state: EmScene1State; alert: 'open-head-first' | 'uncap-first' | 'ok' } {
  if (!state.samplerHeadOpen) return { state, alert: 'open-head-first' };
  if (!state.activePlateUncapped) return { state, alert: 'uncap-first' };
  return {
    state: { ...state, activePlateSeated: true },
    alert: 'ok',
  };
}

export function advanceActiveAirSampling(
  state: EmScene1State,
  deltaLiters: number
): { state: EmScene1State; alert?: 'not-ready' | 'done' } {
  if (!state.activePlateSeated || !state.samplerHeadLocked || state.airSampleDone) {
    return { state, alert: state.airSampleDone ? undefined : 'not-ready' };
  }
  const nextVol = Math.min(1000, Math.round(state.airSampleVolumeL + deltaLiters));
  const done = nextVol >= 1000;
  return {
    state: {
      ...state,
      airSampleVolumeL: nextVol,
      airSampleDone: done,
    },
    alert: done ? 'done' : undefined,
  };
}

export function removeActiveAirPlate(
  state: EmScene1State
): { state: EmScene1State; alert: 'open-head-first' | 'sample-first' | 'ok' } {
  if (!state.airSampleDone) return { state, alert: 'sample-first' };
  if (!state.samplerHeadOpen) return { state, alert: 'open-head-first' };
  return {
    state: {
      ...state,
      activePlateSeated: false,
      activePlateRemoved: true,
    },
    alert: 'ok',
  };
}

export function recapActiveAirPlate(state: EmScene1State): EmScene1State {
  if (!state.activePlateRemoved) return state;
  const completed = state.settleRecapped;
  return { ...state, activePlateRecapped: true, completed };
}

export function recordFirstAirViolation(state: EmScene1State): EmScene1State {
  return { ...state, firstAirViolations: state.firstAirViolations + 1 };
}

export function placeSettlePlate(state: EmScene1State): EmScene1State {
  if (state.settlePlatePlaced) return state;
  return { ...state, settlePlatePlaced: true };
}

export function openSettlePlateLid(state: EmScene1State): EmScene1State {
  if (!state.settlePlatePlaced || state.settleLidOpened) return state;
  return { ...state, settleLidOpened: true };
}

export function advanceSettleExposure(
  state: EmScene1State,
  deltaHours: number
): { state: EmScene1State; doneNow: boolean } {
  if (!state.settleLidOpened || state.settleExposureHours >= 4) {
    return { state, doneNow: false };
  }
  const nextHours = Math.min(4, Number((state.settleExposureHours + deltaHours).toFixed(2)));
  return {
    state: { ...state, settleExposureHours: nextHours },
    doneNow: nextHours >= 4,
  };
}

export function recapSettlePlate(state: EmScene1State): EmScene1State {
  if (state.settleExposureHours < 4) return state;
  const completed = state.activePlateRecapped;
  return { ...state, settleRecapped: true, completed };
}

// ============================================================================
// SCENE 2 STATE MACHINE — RODAC, 70% IPA WIPE, 5-FINGER GLOVE & DUAL INCUBATOR
// ============================================================================

export type DualIncubationPhase = 'idle' | 'bacteria-30-35' | 'fungi-20-25' | 'done';

export interface EmScene2State {
  rodacUncapped: boolean;
  rodacPlaced: boolean;
  rodacPressPct: number; // 0..100 steady straight-down hold
  rodacSampled: boolean;
  rodacRecapped: boolean;
  rodacSmearViolations: number;

  ipaWipePct: number; // 0..100 mandatory back-and-forth scrub after RODAC
  ipaWipeDone: boolean;
  missedIpaViolations: number;

  glovePlateUncapped: boolean;
  fingersPrinted: Record<FingerId, boolean>;
  glovePlateRecapped: boolean;

  incubatedPlates: Record<EmSamplingPointId, boolean>;
  incubationPhase: DualIncubationPhase;
  incubationPct: number; // 0..100
  completed: boolean;
}

export function createInitialEmScene2State(): EmScene2State {
  return {
    rodacUncapped: false,
    rodacPlaced: false,
    rodacPressPct: 0,
    rodacSampled: false,
    rodacRecapped: false,
    rodacSmearViolations: 0,

    ipaWipePct: 0,
    ipaWipeDone: false,
    missedIpaViolations: 0,

    glovePlateUncapped: false,
    fingersPrinted: {
      thumb: false,
      index: false,
      middle: false,
      ring: false,
      little: false,
    },
    glovePlateRecapped: false,

    incubatedPlates: {
      activeAir: false,
      settle: false,
      rodac: false,
      glove: false,
    },
    incubationPhase: 'idle',
    incubationPct: 0,
    completed: false,
  };
}

export function uncapRodacPlate(state: EmScene2State): EmScene2State {
  if (state.rodacUncapped) return state;
  return { ...state, rodacUncapped: true };
}

export function placeRodacOnSurface(
  state: EmScene2State
): { state: EmScene2State; alert: 'uncap-first' | 'ok' } {
  if (!state.rodacUncapped) return { state, alert: 'uncap-first' };
  return { state: { ...state, rodacPlaced: true }, alert: 'ok' };
}

export function pressRodacStraight(
  state: EmScene2State,
  deltaPct: number,
  lateralDriftSvg: number
): { state: EmScene2State; alert?: 'smear-violation' | 'done' } {
  if (!state.rodacPlaced || state.rodacSampled) return { state };
  if (lateralDriftSvg > 15) {
    return {
      state: {
        ...state,
        rodacPressPct: 0,
        rodacSmearViolations: state.rodacSmearViolations + 1,
      },
      alert: 'smear-violation',
    };
  }
  const nextPct = Math.min(100, Math.round(state.rodacPressPct + deltaPct));
  const done = nextPct >= 100;
  return {
    state: {
      ...state,
      rodacPressPct: nextPct,
      rodacSampled: done,
    },
    alert: done ? 'done' : undefined,
  };
}

export function recapRodacPlate(state: EmScene2State): EmScene2State {
  if (!state.rodacSampled) return state;
  return { ...state, rodacRecapped: true };
}

export function scrubIpaWipe(
  state: EmScene2State,
  deltaPct: number
): { state: EmScene2State; alert?: 'sample-rodac-first' | 'done' } {
  if (!state.rodacSampled) {
    return { state, alert: 'sample-rodac-first' };
  }
  if (state.ipaWipeDone) return { state };
  const nextPct = Math.min(100, Math.round(state.ipaWipePct + deltaPct));
  const done = nextPct >= 100;
  return {
    state: {
      ...state,
      ipaWipePct: nextPct,
      ipaWipeDone: done,
    },
    alert: done ? 'done' : undefined,
  };
}

export function uncapGlovePlate(state: EmScene2State): EmScene2State {
  if (state.glovePlateUncapped) return state;
  return { ...state, glovePlateUncapped: true };
}

export function printGloveFinger(
  state: EmScene2State,
  finger: FingerId
): { state: EmScene2State; alert?: 'uncap-first' | 'all-five-done' | 'ok' } {
  if (!state.glovePlateUncapped) return { state, alert: 'uncap-first' };
  if (state.fingersPrinted[finger]) return { state };
  const nextFingers = { ...state.fingersPrinted, [finger]: true };
  const allDone = FINGER_ORDER.every((f) => nextFingers[f]);
  return {
    state: { ...state, fingersPrinted: nextFingers },
    alert: allDone ? 'all-five-done' : 'ok',
  };
}

export function recapGlovePlate(state: EmScene2State): EmScene2State {
  const allFive = FINGER_ORDER.every((f) => state.fingersPrinted[f]);
  if (!allFive) return state;
  return { ...state, glovePlateRecapped: true };
}

export function loadPlateIntoIncubator(
  state: EmScene2State,
  plate: EmSamplingPointId
): {
  state: EmScene2State;
  alert: 'plate-not-ready' | 'missing-ipa-wipe' | 'all-loaded' | 'ok';
} {
  if (state.incubatedPlates[plate]) return { state, alert: 'ok' };
  if (plate === 'rodac' && !state.rodacRecapped) {
    return { state, alert: 'plate-not-ready' };
  }
  if (plate === 'rodac' && !state.ipaWipeDone) {
    return {
      state: { ...state, missedIpaViolations: state.missedIpaViolations + 1 },
      alert: 'missing-ipa-wipe',
    };
  }
  if (plate === 'glove' && !state.glovePlateRecapped) {
    return { state, alert: 'plate-not-ready' };
  }

  const nextInc = { ...state.incubatedPlates, [plate]: true };
  const allLoaded = SAMPLING_POINT_ORDER.every((p) => nextInc[p]);
  if (allLoaded && !state.ipaWipeDone) {
    return {
      state: { ...state, missedIpaViolations: state.missedIpaViolations + 1 },
      alert: 'missing-ipa-wipe',
    };
  }
  return {
    state: {
      ...state,
      incubatedPlates: nextInc,
      incubationPhase: allLoaded ? 'bacteria-30-35' : state.incubationPhase,
    },
    alert: allLoaded ? 'all-loaded' : 'ok',
  };
}

export function advanceDualIncubation(
  state: EmScene2State,
  deltaPct: number
): { state: EmScene2State; doneNow: boolean } {
  if (state.incubationPhase === 'idle' || state.incubationPhase === 'done') {
    return { state, doneNow: false };
  }
  const nextPct = Math.min(100, Math.round(state.incubationPct + deltaPct));
  const phase: DualIncubationPhase =
    nextPct >= 100
      ? 'done'
      : nextPct >= 50
        ? 'fungi-20-25'
        : 'bacteria-30-35';
  return {
    state: {
      ...state,
      incubationPct: nextPct,
      incubationPhase: phase,
      completed: phase === 'done',
    },
    doneNow: phase === 'done',
  };
}

// ============================================================================
// FINAL EVALUATION & DEBRIEF SCORING
// ============================================================================

export interface EmDebriefResult {
  passed: boolean;
  score: number;
  xpEarned: number;
  verdictCorrect: boolean;
  breachedPointsCorrect: boolean;
  expectedVerdict: EmVerdictId;
  expectedBreachedPoints: EmSamplingPointId[];
  deductions: Array<{ code: string; penalty: number; label: LocalizedText }>;
  headline: LocalizedText;
  summary: LocalizedText;
}

export function evaluateCleanroomEmFinal(input: {
  scenario: EmScenarioInstance;
  scene1: EmScene1State;
  scene2: EmScene2State;
  selectedBreachedPoints: EmSamplingPointId[];
  selectedAllCompliant: boolean;
  selectedVerdict: EmVerdictId | null;
}): EmDebriefResult {
  const { scenario, scene1, scene2, selectedBreachedPoints, selectedAllCompliant, selectedVerdict } =
    input;

  let score = 100;
  const deductions: Array<{ code: string; penalty: number; label: LocalizedText }> = [];

  // Compare breached/alert flagged points
  const expectedFlagged =
    scenario.expectedBreachedPoints.length > 0
      ? [...scenario.expectedBreachedPoints].sort()
      : [...scenario.expectedAlertPoints].sort();

  const chosenFlagged = selectedAllCompliant
    ? []
    : [...selectedBreachedPoints].sort();

  const breachedPointsCorrect =
    expectedFlagged.length === chosenFlagged.length &&
    expectedFlagged.every((pt, idx) => pt === chosenFlagged[idx]);

  if (!breachedPointsCorrect) {
    score -= 22;
    deductions.push({
      code: 'wrong-points',
      penalty: 22,
      label: {
        ar: 'تحديد غير دقيق لنقاط العينات التي تجاوزت حدود EU GMP Annex 1.',
        en: 'Inaccurate identification of the sampling point(s) exceeding EU GMP Annex 1 limits.',
      },
    });
  }

  const verdictCorrect = selectedVerdict === scenario.expectedVerdict;
  if (!verdictCorrect) {
    score -= 35;
    deductions.push({
      code: 'wrong-verdict',
      penalty: 35,
      label: {
        ar: 'قرار مراقبة الجودة و CAPA لا يطابق حدود EU GMP Annex 1 ومعدل استرداد USP <1116> (CRR%).',
        en: 'QA & CAPA verdict does not match EU GMP Annex 1 Action/Alert limits and USP <1116> CRR%.',
      },
    });
  }

  if (scene1.firstAirViolations > 0) {
    const pen = Math.min(12, scene1.firstAirViolations * 6);
    score -= pen;
    deductions.push({
      code: 'first-air',
      penalty: pen,
      label: {
        ar: `تم قطع مسار الهواء الأولي (First Air) فوق القوارير المفتوحة (${scene1.firstAirViolations}×).`,
        en: `Interrupted First Air laminar protection directly over open sterile vials (${scene1.firstAirViolations}×).`,
      },
    });
  }

  if (scene2.rodacSmearViolations > 0) {
    const pen = Math.min(10, scene2.rodacSmearViolations * 5);
    score -= pen;
    deductions.push({
      code: 'rodac-smear',
      penalty: pen,
      label: {
        ar: `تم تحريك طبق RODAC جانبياً أثناء الضغط مما شوه الآغار المحدّب (${scene2.rodacSmearViolations}×).`,
        en: `Slid or twisted the convex RODAC plate during contact press, smearing the agar (${scene2.rodacSmearViolations}×).`,
      },
    });
  }

  if (scene2.missedIpaViolations > 0) {
    const pen = Math.min(10, scene2.missedIpaViolations * 5);
    score -= pen;
    deductions.push({
      code: 'missed-ipa',
      penalty: pen,
      label: {
        ar: 'محاولة المتابعة قبل مسح بقايا آغار RODAC بكحول 70% IPA العقيم.',
        en: 'Attempted to proceed before wiping residual RODAC agar nutrients with sterile 70% IPA.',
      },
    });
  }

  score = Math.max(0, Math.min(100, score));
  const passed = verdictCorrect && score >= 70;

  return {
    passed,
    score,
    xpEarned: passed ? 640 : 0,
    verdictCorrect,
    breachedPointsCorrect,
    expectedVerdict: scenario.expectedVerdict,
    expectedBreachedPoints: expectedFlagged,
    deductions,
    headline: passed
      ? {
          ar: 'اعتماد تقرير المراقبة البيئية (USP <1116>)',
          en: 'Cleanroom EM Report Approved (USP <1116>)',
        }
      : {
          ar: 'يحتاج تقييم المراقبة البيئية و CAPA إلى مراجعة',
          en: 'Cleanroom EM Assessment Needs Review',
        },
    summary: scenario.capaGuidance,
  };
}

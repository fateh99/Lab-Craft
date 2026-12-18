import type { LocalizedText } from '../../types/lab';
import type { LabMistakeEntry, LabRunMode } from '../../types/labDiagnostics';

/* -------------------------------------------------------------------------- */
/* Stoichiometric & Kinetic Constants                                         */
/* -------------------------------------------------------------------------- */

export const STOCK_KI_M = 0.200; // mol/L
export const STOCK_S2O8_M = 0.100; // mol/L
export const STOCK_S2O3_M = 0.0040; // mol/L (limiting clock reagent)

export const TARGET_TOTAL_VOLUME_ML = 50.0;
export const TARGET_STARCH_ML = 2.0;
export const TARGET_S2O3_ML = 5.0;

export const T_REF_C = 25.0;
export const T_REF_K = 298.15;
export const K_REF_25C = 0.01250; // M^-1 s^-1
export const TRUE_EA_KJ_MOL = 52.00; // kJ/mol
export const TRUE_EA_J_MOL = 52000; // J/mol
export const R_GAS_J_MOL_K = 8.314; // J / (mol * K)

export const TRUE_ORDER_M = 1; // in [I-]
export const TRUE_ORDER_N = 1; // in [S2O8^2-]

export const KINETICS_QC_TOLERANCE_PCT = 6.0;
export const STOPWATCH_ERROR_THRESHOLD_SEC = 0.8;
export const POOR_SWIRL_THRESHOLD_PCT = 55;
export const POOR_SWIRL_LAG_SEC = 1.2;
export const NO_THIOSULFATE_FLASH_SEC = 0.25;

export type KineticsSceneId = 'scene1' | 'scene2' | 'scene3' | 'scene4';
export type KineticsRunId = 'run1' | 'run2' | 'run3' | 'run4' | 'run5';

export type KineticsMistakeCode =
  | 'FORGOT_THIOSULFATE'
  | 'FORGOT_STARCH'
  | 'WRONG_TOTAL_VOLUME'
  | 'STOPWATCH_TIMING_ERROR'
  | 'POOR_SWIRLING_LAG'
  | 'SKIPPED_EQUILIBRATION'
  | 'WRONG_ORDER_M'
  | 'WRONG_ORDER_N'
  | 'K_VALUE_OFF_SPEC'
  | 'EA_VALUE_OFF_SPEC';

export interface KineticsAutopsyFinding extends LabMistakeEntry {
  code: KineticsMistakeCode;
  impactPct: number;
  title: LocalizedText;
}

export interface RunRecipe {
  id: KineticsRunId;
  label: LocalizedText;
  shortLabel: string;
  targetTempC: number;
  kiMl: number;
  s2o8Ml: number;
  s2o3Ml: number;
  starchMl: number;
  waterMl: number;
}

export const RUN_RECIPES: Readonly<Record<KineticsRunId, RunRecipe>> = {
  run1: {
    id: 'run1',
    label: { ar: 'التشغيل 1 (أساسي · 25.0 °C)', en: 'Run 1 (Baseline · 25.0 °C)' },
    shortLabel: 'Run 1',
    targetTempC: 25.0,
    kiMl: 10,
    s2o8Ml: 10,
    s2o3Ml: 5,
    starchMl: 2,
    waterMl: 23,
  },
  run2: {
    id: 'run2',
    label: { ar: 'التشغيل 2 (2× [I⁻] · 25.0 °C)', en: 'Run 2 (2× [I⁻] · 25.0 °C)' },
    shortLabel: 'Run 2',
    targetTempC: 25.0,
    kiMl: 20,
    s2o8Ml: 10,
    s2o3Ml: 5,
    starchMl: 2,
    waterMl: 13,
  },
  run3: {
    id: 'run3',
    label: { ar: 'التشغيل 3 (2× [S₂O₈²⁻] · 25.0 °C)', en: 'Run 3 (2× [S₂O₈²⁻] · 25.0 °C)' },
    shortLabel: 'Run 3',
    targetTempC: 25.0,
    kiMl: 10,
    s2o8Ml: 20,
    s2o3Ml: 5,
    starchMl: 2,
    waterMl: 13,
  },
  run4: {
    id: 'run4',
    label: { ar: 'التشغيل 4 (35.0 °C)', en: 'Run 4 (35.0 °C)' },
    shortLabel: '35°C',
    targetTempC: 35.0,
    kiMl: 10,
    s2o8Ml: 10,
    s2o3Ml: 5,
    starchMl: 2,
    waterMl: 23,
  },
  run5: {
    id: 'run5',
    label: { ar: 'التشغيل 5 (45.0 °C)', en: 'Run 5 (45.0 °C)' },
    shortLabel: '45°C',
    targetTempC: 45.0,
    kiMl: 10,
    s2o8Ml: 10,
    s2o3Ml: 5,
    starchMl: 2,
    waterMl: 23,
  },
};

export interface KineticsFlaskVolumes {
  kiMl: number;
  s2o8Ml: number;
  s2o3Ml: number;
  starchMl: number;
  waterMl: number;
}

export interface KineticsComputedRun {
  totalVolumeMl: number;
  concIodideM: number;
  concPersulfateM: number;
  concThiosulfateM: number;
  deltaPersulfateM: number;
  trueRateConstant: number;
  tempK: number;
  idealFlashTimeSec: number;
  actualFlashTimeSec: number;
  instantFlashNoThiosulfate: boolean;
  missingStarch: boolean;
  swirlLagSec: number;
}

export interface RecordedRunTrial {
  runId: KineticsRunId;
  volumes: KineticsFlaskVolumes;
  targetTempC: number;
  actualTempC: number;
  totalVolumeMl: number;
  concIodideM: number;
  concPersulfateM: number;
  concThiosulfateM: number;
  trueFlashTimeSec: number;
  recordedTimeSec: number;
  timingDeltaSec: number; // recordedTimeSec - trueFlashTimeSec
  measuredRateMps: number;
  measuredK: number;
  stirPct: number;
  forgotStarch: boolean;
  forgotThiosulfate: boolean;
  equilibrated: boolean;
}

export interface ArrheniusPoint {
  runId: KineticsRunId;
  tempC: number;
  tempK: number;
  invT1000: number; // 1000 / T(K)
  k: number;
  lnK: number;
}

export interface ArrheniusRegression {
  points: ArrheniusPoint[];
  slope: number; // -Ea / (R * 1000)
  intercept: number;
  rSquared: number;
  eaKjMol: number;
}

export interface KineticsSubmission {
  orderM: number | null;
  orderN: number | null;
  k25InputStr: string;
  eaInputStr: string;
}

export interface KineticsEvaluationResult {
  apparentOrderM: number | null;
  apparentOrderN: number | null;
  expK25: number | null;
  expEaKjMol: number | null;
  kErrorPct: number | null;
  eaErrorPct: number | null;
  studentK25: number | null;
  studentEaKjMol: number | null;
  studentKErrorPct: number | null;
  studentEaErrorPct: number | null;
  passed: boolean;
  score: number;
  arrhenius: ArrheniusRegression;
  findings: KineticsAutopsyFinding[];
}

/* -------------------------------------------------------------------------- */
/* Pure Physics & Stoichiometry Helpers                                       */
/* -------------------------------------------------------------------------- */

export function celsiusToKelvin(tempC: number): number {
  return tempC + 273.15;
}

export function computeTrueRateConstant(tempC: number): number {
  const tempK = celsiusToKelvin(tempC);
  const exponent =
    -(TRUE_EA_J_MOL / R_GAS_J_MOL_K) * (1 / tempK - 1 / T_REF_K);
  return K_REF_25C * Math.exp(exponent);
}

export function computeTotalVolumeMl(volumes: KineticsFlaskVolumes): number {
  return (
    Math.max(0, volumes.kiMl) +
    Math.max(0, volumes.s2o8Ml) +
    Math.max(0, volumes.s2o3Ml) +
    Math.max(0, volumes.starchMl) +
    Math.max(0, volumes.waterMl)
  );
}

export function computeRunPhysics(
  volumes: KineticsFlaskVolumes,
  actualTempC: number,
  stirPct = 100
): KineticsComputedRun {
  const totalVolumeMl = computeTotalVolumeMl(volumes);
  const safeVol = totalVolumeMl > 0 ? totalVolumeMl : TARGET_TOTAL_VOLUME_ML;
  const concIodideM = (STOCK_KI_M * Math.max(0, volumes.kiMl)) / safeVol;
  const concPersulfateM = (STOCK_S2O8_M * Math.max(0, volumes.s2o8Ml)) / safeVol;
  const concThiosulfateM = (STOCK_S2O3_M * Math.max(0, volumes.s2o3Ml)) / safeVol;
  const deltaPersulfateM = 0.5 * concThiosulfateM;
  const tempK = celsiusToKelvin(actualTempC);
  const trueRateConstant = computeTrueRateConstant(actualTempC);

  const missingStarch = volumes.starchMl <= 0.1;
  const instantFlashNoThiosulfate = volumes.s2o3Ml <= 0.1;
  const swirlLagSec =
    stirPct < POOR_SWIRL_THRESHOLD_PCT && !instantFlashNoThiosulfate
      ? POOR_SWIRL_LAG_SEC
      : 0;

  let idealFlashTimeSec = 0;
  if (instantFlashNoThiosulfate) {
    idealFlashTimeSec = NO_THIOSULFATE_FLASH_SEC;
  } else if (concIodideM > 0 && concPersulfateM > 0 && trueRateConstant > 0) {
    idealFlashTimeSec =
      deltaPersulfateM / (trueRateConstant * concIodideM * concPersulfateM);
  } else {
    idealFlashTimeSec = Number.POSITIVE_INFINITY;
  }

  const actualFlashTimeSec = Number.isFinite(idealFlashTimeSec)
    ? idealFlashTimeSec + swirlLagSec
    : idealFlashTimeSec;

  return {
    totalVolumeMl,
    concIodideM,
    concPersulfateM,
    concThiosulfateM,
    deltaPersulfateM,
    trueRateConstant,
    tempK,
    idealFlashTimeSec,
    actualFlashTimeSec,
    instantFlashNoThiosulfate,
    missingStarch,
    swirlLagSec,
  };
}

export function buildRecordedTrial(
  runId: KineticsRunId,
  volumes: KineticsFlaskVolumes,
  actualTempC: number,
  recordedTimeSec: number,
  stirPct: number,
  equilibrated: boolean
): RecordedRunTrial {
  const recipe = RUN_RECIPES[runId];
  const physics = computeRunPhysics(volumes, actualTempC, stirPct);
  const safeTime = Math.max(0.15, recordedTimeSec);
  const nominalDeltaPersulfate =
    volumes.s2o3Ml > 0.1
      ? physics.deltaPersulfateM
      : (0.5 * STOCK_S2O3_M * TARGET_S2O3_ML) / TARGET_TOTAL_VOLUME_ML;
  const measuredRateMps = nominalDeltaPersulfate / safeTime;
  const denom = physics.concIodideM * physics.concPersulfateM;
  const measuredK = denom > 0 ? measuredRateMps / denom : 0;

  return {
    runId,
    volumes: { ...volumes },
    targetTempC: recipe.targetTempC,
    actualTempC,
    totalVolumeMl: physics.totalVolumeMl,
    concIodideM: physics.concIodideM,
    concPersulfateM: physics.concPersulfateM,
    concThiosulfateM: physics.concThiosulfateM,
    trueFlashTimeSec: Number.isFinite(physics.actualFlashTimeSec)
      ? physics.actualFlashTimeSec
      : 0,
    recordedTimeSec: safeTime,
    timingDeltaSec: Number.isFinite(physics.actualFlashTimeSec)
      ? safeTime - physics.actualFlashTimeSec
      : 0,
    measuredRateMps,
    measuredK,
    stirPct,
    forgotStarch: physics.missingStarch,
    forgotThiosulfate: physics.instantFlashNoThiosulfate,
    equilibrated,
  };
}

export function computeApparentOrder(
  baseTrial: RecordedRunTrial | undefined,
  doubledTrial: RecordedRunTrial | undefined,
  concSelector: (t: RecordedRunTrial) => number
): number | null {
  if (!baseTrial || !doubledTrial) return null;
  const c1 = concSelector(baseTrial);
  const c2 = concSelector(doubledTrial);
  const r1 = baseTrial.measuredRateMps;
  const r2 = doubledTrial.measuredRateMps;
  if (c1 <= 0 || c2 <= 0 || r1 <= 0 || r2 <= 0 || Math.abs(c2 - c1) < 1e-6) {
    return null;
  }
  return Math.log(r2 / r1) / Math.log(c2 / c1);
}

/**
 * Ordinary least-squares regression of ln(k) vs. (1000 / T_K).
 * Slope = -Ea / (R * 1000), so Ea (kJ/mol) = -slope * R_GAS_J_MOL_K.
 */
export function computeArrheniusRegression(
  trials: Partial<Record<KineticsRunId, RecordedRunTrial>>
): ArrheniusRegression {
  const orderedIds: KineticsRunId[] = ['run1', 'run4', 'run5'];
  const points: ArrheniusPoint[] = [];

  for (const id of orderedIds) {
    const tr = trials[id];
    if (!tr || tr.measuredK <= 0) continue;
    const tempK = celsiusToKelvin(tr.targetTempC);
    points.push({
      runId: id,
      tempC: tr.targetTempC,
      tempK,
      invT1000: 1000 / tempK,
      k: tr.measuredK,
      lnK: Math.log(tr.measuredK),
    });
  }

  if (points.length < 2) {
    return { points, slope: 0, intercept: 0, rSquared: 0, eaKjMol: 0 };
  }

  const n = points.length;
  const sumX = points.reduce((acc, p) => acc + p.invT1000, 0);
  const sumY = points.reduce((acc, p) => acc + p.lnK, 0);
  const sumXY = points.reduce((acc, p) => acc + p.invT1000 * p.lnK, 0);
  const sumXX = points.reduce((acc, p) => acc + p.invT1000 * p.invT1000, 0);

  const meanX = sumX / n;
  const meanY = sumY / n;
  const denom = sumXX - n * meanX * meanX;
  if (Math.abs(denom) < 1e-12) {
    return { points, slope: 0, intercept: meanY, rSquared: 0, eaKjMol: 0 };
  }

  const slope = (sumXY - n * meanX * meanY) / denom;
  const intercept = meanY - slope * meanX;

  let ssTot = 0;
  let ssRes = 0;
  for (const p of points) {
    const yHat = slope * p.invT1000 + intercept;
    ssTot += (p.lnK - meanY) ** 2;
    ssRes += (p.lnK - yHat) ** 2;
  }
  const rSquared = ssTot > 1e-12 ? Math.max(0, 1 - ssRes / ssTot) : 1;
  // Since x = 1000 / T, d(ln k)/d(1000/T) = -Ea_J / (1000 * R) = -Ea_kJ / R
  const eaKjMol = -slope * R_GAS_J_MOL_K;

  return { points, slope, intercept, rSquared, eaKjMol };
}

/**
 * Evaluates full Experiment + Student Submission + Exam Mode Mistake Autopsy.
 */
export function evaluateKineticsExperiment(
  trials: Partial<Record<KineticsRunId, RecordedRunTrial>>,
  submission: KineticsSubmission,
  _mode: LabRunMode = 'guided'
): KineticsEvaluationResult {
  const findings: KineticsAutopsyFinding[] = [];
  let seq = 1;
  const addFinding = (
    code: KineticsMistakeCode,
    severity: LabMistakeEntry['severity'],
    impactPct: number,
    title: LocalizedText,
    whatWentWrong: LocalizedText,
    whyThisHappened: LocalizedText,
    whatIsCorrect: LocalizedText
  ) => {
    findings.push({
      id: `kin-${code}-${seq++}`,
      code,
      severity,
      impactPct,
      title,
      whatWentWrong,
      whyThisHappened,
      whatIsCorrect,
    });
  };

  const r1 = trials.run1;
  const r2 = trials.run2;
  const r3 = trials.run3;
  const arrhenius = computeArrheniusRegression(trials);

  const apparentOrderM = computeApparentOrder(r1, r2, (t) => t.concIodideM);
  const apparentOrderN = computeApparentOrder(r1, r3, (t) => t.concPersulfateM);

  const expK25 = r1?.measuredK ?? null;
  const expEaKjMol = arrhenius.points.length >= 2 ? arrhenius.eaKjMol : null;

  const kErrorPct =
    expK25 !== null ? ((expK25 - K_REF_25C) / K_REF_25C) * 100 : null;
  const eaErrorPct =
    expEaKjMol !== null
      ? ((expEaKjMol - TRUE_EA_KJ_MOL) / TRUE_EA_KJ_MOL) * 100
      : null;

  const studentK25 = parsePositiveNumber(submission.k25InputStr);
  const studentEaKjMol = parsePositiveNumber(submission.eaInputStr);
  const studentKErrorPct =
    studentK25 !== null ? ((studentK25 - K_REF_25C) / K_REF_25C) * 100 : null;
  const studentEaErrorPct =
    studentEaKjMol !== null
      ? ((studentEaKjMol - TRUE_EA_KJ_MOL) / TRUE_EA_KJ_MOL) * 100
      : null;

  // Per-run procedural & physical errors
  const allRuns = (['run1', 'run2', 'run3', 'run4', 'run5'] as KineticsRunId[])
    .map((id) => trials[id])
    .filter((t): t is RecordedRunTrial => Boolean(t));

  for (const tr of allRuns) {
    const labelAr = RUN_RECIPES[tr.runId].label.ar;
    const labelEn = RUN_RECIPES[tr.runId].label.en;

    if (tr.forgotThiosulfate) {
      addFinding(
        'FORGOT_THIOSULFATE',
        'critical',
        -98,
        {
          ar: `نسيان Na₂S₂O₃ في ${labelAr}`,
          en: `Omitted Na₂S₂O₃ in ${labelEn}`,
        },
        {
          ar: `لم يُضَف محلول ثيوكبريتات الصوديوم المحدّد للوقت، فوميض المحلول إلى الأزرق الداكن فوراً خلال ${tr.recordedTimeSec.toFixed(2)} s.`,
          en: `Sodium thiosulfate was omitted, triggering an immediate blue-black flash in ${tr.recordedTimeSec.toFixed(2)} s.`,
        },
        {
          ar: 'دون S₂O₃²⁻ يتفاعل أول أثر من I₂ مباشرة مع النشا مشكلاً المعقد الأزرق-الأسود، فلا يتكوّن أي تأخير زمني قابل للقياس.',
          en: 'Without S₂O₃²⁻ to scavenge initial I₂, starch binds iodine immediately and destroys the measurable clock delay.',
        },
        {
          ar: 'أضف دائماً 5.0 mL بالضبط من 0.0040 M Na₂S₂O₃ إلى الدورق A قبل خلطه مع Na₂S₂O₈.',
          en: 'Always dispense exactly 5.0 mL of 0.0040 M Na₂S₂O₃ into Flask A before mixing.',
        }
      );
    }

    if (tr.forgotStarch) {
      addFinding(
        'FORGOT_STARCH',
        'major',
        Math.abs(tr.timingDeltaSec) > 0.2
          ? (tr.timingDeltaSec / Math.max(1, tr.trueFlashTimeSec)) * 100
          : -15,
        {
          ar: `نسيان كاشف النشا في ${labelAr}`,
          en: `Omitted Starch Indicator in ${labelEn}`,
        },
        {
          ar: 'تم تنفيذ الخلط دون إضافة كاشف النشا (1%)، فظهر تحوّل أصفر باهت غير واضح المعالم.',
          en: 'Mixing proceeded without 1% starch indicator, yielding only a faint amber-yellow endpoint.',
        },
        {
          ar: 'يشكّل أيون ثلاثي اليوديد I₃⁻ معقداً أزرق-أسود شديد الوضوح مع النشا؛ وغيابه يجعل تحديد لحظة النهاية عرضة لخطأ بشري كبير.',
          en: 'Starch forms a sharp deep blue-black triiodide complex; omitting it makes visual endpoint timing ambiguous.',
        },
        {
          ar: 'أضف 2.0 mL من كاشف النشا 1% إلى الدورق A للحصول على وميض لوني فوري وحاد.',
          en: 'Add 2.0 mL of 1% starch indicator to Flask A for an unmistakable instantaneous color snap.',
        }
      );
    }

    if (Math.abs(tr.totalVolumeMl - TARGET_TOTAL_VOLUME_ML) > 0.5) {
      const idealForRecipe = computeRunPhysics(
        {
          kiMl: RUN_RECIPES[tr.runId].kiMl,
          s2o8Ml: RUN_RECIPES[tr.runId].s2o8Ml,
          s2o3Ml: RUN_RECIPES[tr.runId].s2o3Ml,
          starchMl: RUN_RECIPES[tr.runId].starchMl,
          waterMl: RUN_RECIPES[tr.runId].waterMl,
        },
        tr.targetTempC,
        100
      ).idealFlashTimeSec;
      const pctSlowdown =
        ((tr.trueFlashTimeSec - idealForRecipe) / idealForRecipe) * 100;
      addFinding(
        'WRONG_TOTAL_VOLUME',
        'major',
        pctSlowdown,
        {
          ar: `حجم كلي غير ثابت (${tr.totalVolumeMl.toFixed(1)} mL) في ${labelAr}`,
          en: `Wrong Total Volume (${tr.totalVolumeMl.toFixed(1)} mL) in ${labelEn}`,
        },
        {
          ar: `بلغ الحجم الكلي ${tr.totalVolumeMl.toFixed(1)} mL بدلاً من 50.0 mL، فتغيّر زمن الوميض من ${idealForRecipe.toFixed(2)} s إلى ${tr.trueFlashTimeSec.toFixed(2)} s.`,
          en: `Total volume was ${tr.totalVolumeMl.toFixed(1)} mL instead of 50.0 mL, shifting true flash time from ${idealForRecipe.toFixed(2)} s to ${tr.trueFlashTimeSec.toFixed(2)} s.`,
        },
        {
          ar: 'تغيير الحجم الكلي يخفّف أو يركّز جميع المتفاعلات معاً، ما يشوّه المقارنة في طريقة السرعات الابتدائية ويحرّف الرتب الظاهرية m وn.',
          en: 'Changing V_total simultaneously alters all reagent concentrations, corrupting Initial Rates order comparisons (m & n).',
        },
        {
          ar: 'خفّض حجم الماء المقطّر من 23.0 mL إلى 13.0 mL عند مضاعفة KI أو Na₂S₂O₈ ليبقى V_total = 50.0 mL ثابتاً.',
          en: 'Reduce distilled water from 23.0 mL to 13.0 mL whenever doubling KI or Na₂S₂O₈ so V_total stays 50.0 mL.',
        }
      );
    }

    if (
      !tr.forgotThiosulfate &&
      Math.abs(tr.timingDeltaSec) > STOPWATCH_ERROR_THRESHOLD_SEC
    ) {
      const kImpact =
        ((tr.trueFlashTimeSec / tr.recordedTimeSec) - 1) * 100;
      addFinding(
        'STOPWATCH_TIMING_ERROR',
        'major',
        kImpact,
        {
          ar: `خطأ توقيت ساعة الإيقاف في ${labelAr}`,
          en: `Stopwatch Timing Delta in ${labelEn}`,
        },
        {
          ar: `أوقفت الساعة ${tr.timingDeltaSec > 0 ? 'متأخراً' : 'مبكراً'} بمقدار ${Math.abs(tr.timingDeltaSec).toFixed(2)} s (${tr.recordedTimeSec.toFixed(2)} s مقابل ${tr.trueFlashTimeSec.toFixed(2)} s).`,
          en: `Stopwatch was stopped ${Math.abs(tr.timingDeltaSec).toFixed(2)} s ${tr.timingDeltaSec > 0 ? 'late' : 'early'} (${tr.recordedTimeSec.toFixed(2)} s vs true ${tr.trueFlashTimeSec.toFixed(2)} s).`,
        },
        {
          ar: 'بما أن السرعة الابتدائية تتناسب عكسياً مع الزمن (Rate ∝ 1/t)، فإن أي تأخير في إيقاف الساعة يخفض قيمة k المحسوبة ويُضعف ميل أرينيوس.',
          en: 'Because initial rate is inversely proportional to flash time (Rate ∝ 1/t), late stops directly underestimate k(T) and skew Ea.',
        },
        {
          ar: 'ابدأ الساعة لحظة السكب مباشرة وتابع الدورق حتى لحظة التحوّل الأزرق-الأسود الحاد لتسجيل زمن ضمن ±0.8 s.',
          en: 'Start the timer at exact pouring contact and stop immediately on the sharp blue-black snap (within ±0.8 s).',
        }
      );
    }

    if (tr.stirPct < POOR_SWIRL_THRESHOLD_PCT && !tr.forgotThiosulfate) {
      addFinding(
        'POOR_SWIRLING_LAG',
        'minor',
        (POOR_SWIRL_LAG_SEC / Math.max(1, tr.trueFlashTimeSec)) * 100,
        {
          ar: `تحريك غير كافٍ (${Math.round(tr.stirPct)}%) في ${labelAr}`,
          en: `Insufficient Swirling (${Math.round(tr.stirPct)}%) in ${labelEn}`,
        },
        {
          ar: `لم يُجانَس الدورق بشكل كافٍ، ما سبّب تأخر خلط بمقدار +${POOR_SWIRL_LAG_SEC.toFixed(1)} s وبقعاً غير متجانسة.`,
          en: `Inadequate swirling left concentration gradients and added a +${POOR_SWIRL_LAG_SEC.toFixed(1)} s mixing lag.`,
        },
        {
          ar: 'التجانس الضعيف يبطئ التقاء أيونات I⁻ وS₂O₈²⁻ موضعياً ويؤخّر استهلاك S₂O₃²⁻ في كامل المحلول.',
          en: 'Poor mixing slows reactant collisions and creates localized early streaks before bulk flash equilibrium.',
        },
        {
          ar: 'حرّك الدورق A بحركة دائرية مستمرة بعد السكب مباشرة حتى يصل مؤشر التجانس إلى ≥ 55%.',
          en: 'Swirl Flask A smoothly in circular motions immediately after pouring until homogeneity reaches ≥ 55%.',
        }
      );
    }

    if (
      (tr.runId === 'run4' || tr.runId === 'run5') &&
      Math.abs(tr.actualTempC - tr.targetTempC) > 0.8
    ) {
      const idealT = computeRunPhysics(tr.volumes, tr.targetTempC, 100).idealFlashTimeSec;
      const errPct = ((tr.trueFlashTimeSec - idealT) / idealT) * 100;
      addFinding(
        'SKIPPED_EQUILIBRATION',
        'major',
        errPct,
        {
          ar: `عدم إتمام الاتزان الحراري في ${labelAr}`,
          en: `Skipped Thermal Equilibration in ${labelEn}`,
        },
        {
          ar: `خُلطت المحاليل عند ${tr.actualTempC.toFixed(1)} °C بدلاً من حرارة الحمام المستهدفة ${tr.targetTempC.toFixed(1)} °C.`,
          en: `Reactants were mixed at ${tr.actualTempC.toFixed(1)} °C instead of equilibrated bath temperature ${tr.targetTempC.toFixed(1)} °C.`,
        },
        {
          ar: 'انخفاض الحرارة الفعلي يقلل طاقة التصادمات الفعّالة ويبطئ التفاعل، مما يُخفض ميل منحنى ln k مقابل 1000/T وقيمة E_a.',
          en: 'Lower actual temperature reduces effective collision frequency, slowing the reaction and depressing the Arrhenius slope.',
        },
        {
          ar: 'ضع الدورقين A وB داخل الحمام المائي وانتظر حتى يطابق الميزان الحراري الرقمي درجة الحرارة المستهدفة.',
          en: 'Dock both Flask A and Flask B in the water bath and wait until the digital thermometer stabilizes at the setpoint.',
        }
      );
    }
  }

  // Student Submission Checks
  if (submission.orderM !== TRUE_ORDER_M) {
    addFinding(
      'WRONG_ORDER_M',
      'critical',
      0,
      { ar: 'رتبة التفاعل m غير صحيحة', en: 'Incorrect Order m in [I⁻]' },
      {
        ar: `تم اختيار m = ${submission.orderM ?? '—'} بدلاً من الرتبة الأولى الصحيحة (m = 1).`,
        en: `Selected m = ${submission.orderM ?? '—'} instead of first-order (m = 1).`,
      },
      {
        ar: 'مضاعفة [I⁻] مع ثبات [S₂O₈²⁻] والحجم الكلي تضاعف السرعة الابتدائية (2¹ = 2) وتنصف الزمن من 20 s إلى 10 s.',
        en: 'Doubling [I⁻] at constant V_total doubles initial rate (2¹ = 2) and halves flash time (20 s → 10 s).',
      },
      {
        ar: 'استخدم المعادلة log(Rate₂/Rate₁) / log([I⁻]₂/[I⁻]₁) ≈ 1 ⇒ m = 1.',
        en: 'Apply m = log(Rate₂/Rate₁) / log([I⁻]₂/[I⁻]₁) ≈ 1 ⇒ m = 1.',
      }
    );
  }

  if (submission.orderN !== TRUE_ORDER_N) {
    addFinding(
      'WRONG_ORDER_N',
      'critical',
      0,
      { ar: 'رتبة التفاعل n غير صحيحة', en: 'Incorrect Order n in [S₂O₈²⁻]' },
      {
        ar: `تم اختيار n = ${submission.orderN ?? '—'} بدلاً من الرتبة الأولى الصحيحة (n = 1).`,
        en: `Selected n = ${submission.orderN ?? '—'} instead of first-order (n = 1).`,
      },
      {
        ar: 'مضاعفة [S₂O₈²⁻] تضاعف السرعة الابتدائية بمقدار 2× مما يثبت أنها من الرتبة الأولى.',
        en: 'Doubling [S₂O₈²⁻] doubles initial rate by 2×, confirming first-order dependence.',
      },
      {
        ar: 'طبّق قانون الرتب: n = log(Rate₃/Rate₁) / log([S₂O₈²⁻]₃/[S₂O₈²⁻]₁) = 1.',
        en: 'Compute n = log(Rate₃/Rate₁) / log([S₂O₈²⁻]₃/[S₂O₈²⁻]₁) = 1.',
      }
    );
  }

  if (
    studentKErrorPct === null ||
    Math.abs(studentKErrorPct) > KINETICS_QC_TOLERANCE_PCT
  ) {
    addFinding(
      'K_VALUE_OFF_SPEC',
      'major',
      studentKErrorPct ?? -100,
      {
        ar: 'ثابت السرعة k(25 °C) خارج حدود الجودة (±6.0%)',
        en: 'Rate Constant k(25 °C) Out of Spec (±6.0%)',
      },
      {
        ar: `القيمة المُدخلة (${submission.k25InputStr || '—'} M⁻¹s⁻¹) تنحرف عن المرجع النظري 0.01250 M⁻¹s⁻¹.`,
        en: `Submitted k = ${submission.k25InputStr || '—'} M⁻¹s⁻¹ falls outside ±6.0% of true 0.01250 M⁻¹s⁻¹.`,
      },
      {
        ar: 'ثابت السرعة k يُحسب من قسمة السرعة الابتدائية على جداء التراكيز: k = Rate / ([I⁻]·[S₂O₈²⁻]).',
        en: 'The second-order rate constant equals Rate divided by [I⁻]·[S₂O₈²⁻].',
      },
      {
        ar: 'تحقق من استعمال Δ[S₂O₈²⁻] = 2.00 × 10⁻⁴ M (نصف [S₂O₃²⁻]₀) ومقسومة على الزمن المقيس بالثواني.',
        en: 'Use Δ[S₂O₈²⁻] = 0.5 × [S₂O₃²⁻]₀ = 2.00 × 10⁻⁴ M divided by t_flash.',
      }
    );
  }

  if (
    studentEaErrorPct === null ||
    Math.abs(studentEaErrorPct) > KINETICS_QC_TOLERANCE_PCT
  ) {
    addFinding(
      'EA_VALUE_OFF_SPEC',
      'major',
      studentEaErrorPct ?? -100,
      {
        ar: 'طاقة التنشيط E_a خارج حدود الجودة (±6.0%)',
        en: 'Activation Energy E_a Out of Spec (±6.0%)',
      },
      {
        ar: `القيمة المُدخلة (${submission.eaInputStr || '—'} kJ/mol) تنحرف عن المرجع 52.00 kJ/mol بأكثر من ±6.0%.`,
        en: `Submitted E_a = ${submission.eaInputStr || '—'} kJ/mol exceeds ±6.0% tolerance from 52.00 kJ/mol.`,
      },
      {
        ar: 'تعتمد E_a على ميل خط الانحدار الخطي لمنحنى ln k مقابل 1000/T مضروباً بثابت الغازات R = 8.314.',
        en: 'E_a derives directly from the Arrhenius slope of ln k vs 1000/T: E_a = -slope × 8.314 J/(mol·K).',
      },
      {
        ar: 'اضرب القيمة المطلقة لميل الخط المستقيم في 8.314 للحصول على E_a بوحدة kJ/mol.',
        en: 'Multiply the negative slope of ln k vs (1000/T) by 8.314 to obtain E_a in kJ/mol.',
      }
    );
  }

  const passed =
    submission.orderM === TRUE_ORDER_M &&
    submission.orderN === TRUE_ORDER_N &&
    studentKErrorPct !== null &&
    Math.abs(studentKErrorPct) <= KINETICS_QC_TOLERANCE_PCT &&
    studentEaErrorPct !== null &&
    Math.abs(studentEaErrorPct) <= KINETICS_QC_TOLERANCE_PCT &&
    allRuns.length >= 5 &&
    findings.filter((f) => f.severity === 'critical').length === 0;

  // Score calculation (0..100)
  let score = 100;
  for (const f of findings) {
    if (f.severity === 'critical') score -= 22;
    else if (f.severity === 'major') score -= 12;
    else score -= 5;
  }
  if (allRuns.length < 5) {
    score -= (5 - allRuns.length) * 10;
  }
  score = Math.max(0, Math.min(100, Math.round(score)));

  return {
    apparentOrderM,
    apparentOrderN,
    expK25,
    expEaKjMol,
    kErrorPct,
    eaErrorPct,
    studentK25,
    studentEaKjMol,
    studentKErrorPct,
    studentEaErrorPct,
    passed,
    score,
    arrhenius,
    findings,
  };
}

function parsePositiveNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned) return null;
  const val = Number(cleaned);
  return Number.isFinite(val) && val > 0 ? val : null;
}

export function formatSciRate(rateMps: number): string {
  if (!Number.isFinite(rateMps) || rateMps <= 0) return '0.00';
  return `${(rateMps * 1e5).toFixed(2)}×10⁻⁵`;
}

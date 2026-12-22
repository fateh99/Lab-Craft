export type HplcVialKind = 'std' | 'smp';

export type HplcColumnId = 'C18' | 'C8' | 'PFP' | 'HILIC' | 'CN';

export type HplcColumnMode = 'RP-HPLC' | 'HILIC' | 'NP-HPLC';

export type HplcColumnCompatibility = 'optimal' | 'acceptable' | 'mismatch';

export interface HplcColumnSpec {
  id: HplcColumnId;
  label: string;
  mode: HplcColumnMode;
  dimensions: string;
  nominalPressureBar: number;
  maxPressureBar: number;
  rtMin: number;
  compatibility: HplcColumnCompatibility;
  composition: { ar: string; en: string };
  whyUsed: { ar: string; en: string };
  whenToPick: { ar: string; en: string };
}

export const HPLC_COLUMNS: readonly HplcColumnSpec[] = [
  {
    id: 'C18',
    label: 'C18 (ODS)',
    mode: 'RP-HPLC',
    dimensions: '150 × 4.6 mm, 5 µm',
    nominalPressureBar: 142,
    maxPressureBar: 400,
    rtMin: 4.2,
    compatibility: 'optimal',
    composition: {
      ar: 'سيليكا مرتبطة بسلاسل أوكتاديسيل كربونية \u2066(C18H37)\u2069 غير قطبية ومغطاة النهايات (End-capped).',
      en: 'End-capped silica bonded with non-polar octadecyl (C18) alkyl chains.',
    },
    whyUsed: {
      ar: 'العمود القياسي الأكثر ثباتاً وتكرارية لمعظم المعايرات الدوائية في \u2066RP-HPLC\u2069.',
      en: 'Workhorse reversed-phase column offering strong retention and reproducibility for pharma assays.',
    },
    whenToPick: {
      ar: 'الخيار الأول للأدوية متوسطة القطبية أو المحبة للدهون مثل \u2066Paracetamol\u2069 في أطوار مائية/ميثانولية.',
      en: 'First choice for moderately polar to lipophilic small-molecule APIs (including Paracetamol).',
    },
  },
  {
    id: 'C8',
    label: 'C8 (Octyl)',
    mode: 'RP-HPLC',
    dimensions: '150 × 4.6 mm, 5 µm',
    nominalPressureBar: 122,
    maxPressureBar: 400,
    rtMin: 3.1,
    compatibility: 'acceptable',
    composition: {
      ar: 'سيليكا مرتبطة بسلاسل أوكتيل كربونية أقصر \u2066(C8H17)\u2069 ذات كراهية مائية أقل من \u2066C18\u2069.',
      en: 'Silica bonded with shorter octyl (C8) alkyl chains, slightly less hydrophobic than C18.',
    },
    whyUsed: {
      ar: 'يقلل زمن الاستبقاء \u2066(tR)\u2069 والضغط الخلفي عند تحليل مركبات شديدة الكراهية للماء.',
      en: 'Reduces retention time (tR) and backpressure for strongly hydrophobic analytes.',
    },
    whenToPick: {
      ar: 'مناسب كبديل أسرع في \u2066RP-HPLC\u2069 أو للمركبات التي تتأخر كثيراً على \u2066C18\u2069.',
      en: 'Pick for faster RP-HPLC runs or very lipophilic APIs/peptides that retain too strongly on C18.',
    },
  },
  {
    id: 'PFP',
    label: 'PFP',
    mode: 'RP-HPLC',
    dimensions: '150 × 4.6 mm, 3.5 µm',
    nominalPressureBar: 158,
    maxPressureBar: 380,
    rtMin: 3.8,
    compatibility: 'acceptable',
    composition: {
      ar: 'سيليكا مرتبطة بمجموعات خماسي فلوروفينيل \u2066(Pentafluorophenyl)\u2069 تجمع التفاعل \u2066π–π\u2069 والقطبية.',
      en: 'Pentafluorophenyl-bonded silica providing dipole, π–π, and shape selectivity.',
    },
    whyUsed: {
      ar: 'يفصل المتماكبات الموضعية والمركبات العطرية والمهلجنة بدقة انتقائية أعلى.',
      en: 'Separates positional isomers, aromatic rings, and halogenated drugs with orthogonal selectivity.',
    },
    whenToPick: {
      ar: 'يُستخدم عند فشل \u2066C18\u2069 في فصل قمم متقاربة لمركبات عطرية أو أمينية قطبية.',
      en: 'Select when C18 cannot resolve closely eluting aromatic isomers or basic polar impurities.',
    },
  },
  {
    id: 'HILIC',
    label: 'HILIC',
    mode: 'HILIC',
    dimensions: '150 × 4.6 mm, 3 µm',
    nominalPressureBar: 168,
    maxPressureBar: 350,
    rtMin: 2.3,
    compatibility: 'mismatch',
    composition: {
      ar: 'طور ثابت قطبي محب للماء (سيليكا غير معدّلة أو أميد/زويتريون) يحتجز طبقة مائية سطحية.',
      en: 'Polar hydrophilic stationary phase (bare silica, amide, or zwitterionic) with a water-rich surface layer.',
    },
    whyUsed: {
      ar: 'يحتجز الجزيئات شديدة القطبية التي تخرج مبكراً مع الفراغ في \u2066RP-HPLC\u2069 باستخدام نسبة عضوية عالية \u2066(ACN > 70%)\u2069.',
      en: 'Retains highly polar, ionic analytes that elute near the void volume in RP-HPLC using high-organic mobile phases.',
    },
    whenToPick: {
      ar: 'للأحماض الأمينية والسكريات والأدوية شديدة القطبية؛ غير متوافق مع طور مائي غني في مقايسة \u2066Paracetamol\u2069.',
      en: 'Pick for very polar bases, sugars, or metabolites; mismatched for aqueous methanol Paracetamol assay.',
    },
  },
  {
    id: 'CN',
    label: 'CN (NP)',
    mode: 'NP-HPLC',
    dimensions: '150 × 4.6 mm, 5 µm',
    nominalPressureBar: 112,
    maxPressureBar: 300,
    rtMin: 1.9,
    compatibility: 'mismatch',
    composition: {
      ar: 'سيليكا مرتبطة بمجموعات سيانوبروبيل \u2066(–CN)\u2069 متوسطة القطبية، تُستخدم غالباً في الطور العادي \u2066NP-HPLC\u2069.',
      en: 'Cyanopropyl-bonded silica with polar dipole character, commonly run in Normal-Phase mode.',
    },
    whyUsed: {
      ar: 'يمتاز بالانتقائية للمركبات القطبية في مذيبات عضوية غير قطبية (هكسان/إيزوبروبانول) لكنه حساس للرطوبة.',
      en: 'Offers dipole selectivity in non-aqueous organic solvents (hexane/IPA) but is moisture-sensitive.',
    },
    whenToPick: {
      ar: 'للشوائب القابلة للذوبان في الدهون والفيتامينات أو المتماكبات الفراغية؛ غير ملائم للمعايرة المائية الحالية.',
      en: 'Pick for lipid-soluble vitamins or chiral/isomer normal-phase separations; mismatched for this aqueous assay.',
    },
  },
] as const;

export function getHplcColumnSpec(id: HplcColumnId = 'C18'): HplcColumnSpec {
  return HPLC_COLUMNS.find((col) => col.id === id) ?? HPLC_COLUMNS[0];
}

export interface HplcPrepTrack {
  kind: HplcVialKind;
  /** Only required for 'smp' (Paracetamol 500 mg tablet crushed in mortar) */
  tabletPlacedInMortar: boolean;
  /** 0..100 grinding progress in mortar & pestle */
  crushProgress: number;
  /** Whether the analytical balance was tared before weighing */
  balanceTared: boolean;
  /** Mass weighed onto the weighing boat in mg (target 50.0 mg ± 2%) */
  weighedMg: number;
  /** Transferred weighed powder into 100 mL volumetric flask */
  powderInFlask: boolean;
  /** Added diluent (MeOH:H2O) to the calibration mark */
  solventAdded: boolean;
  /** Completed 5-min ultrasonic bath dissolution/degassing cycle */
  sonicated: boolean;
  /** Passed through 0.45 µm syringe filter into HPLC vial (optional; skipping causes overpressure) */
  filtered: boolean;
  /** HPLC vial filled and ready for autosampler tray */
  vialFilled: boolean;
}

export interface HplcWorkflowLog {
  std: HplcPrepTrack;
  smp: HplcPrepTrack;
  airPurged: boolean;
  stdLoadedInTray: boolean;
  smpLoadedInTray: boolean;
  flowRateMlMin: number;
  wavelengthNm: number;
  columnId?: HplcColumnId;
}

export interface ChromatogramPoint {
  timeMin: number;
  stdMau: number;
  smpMau: number;
}

export type HplcFaultCode =
  | 'overpressure_unfiltered'
  | 'air_in_lines'
  | 'incomplete_dissolution'
  | 'oos_over_weighed'
  | 'oos_under_weighed'
  | 'std_weighing_error'
  | 'column_mismatch';

export interface HplcEvaluateOptions {
  /** In Exam mode (realistic), column mismatches log a non-blocking violation & fail suitability. */
  isExamMode?: boolean;
}

export interface HplcEvaluationResult {
  passed: boolean;
  overpressureTriggered: boolean;
  peakPressureBar: number;
  retentionTimeMin: number;
  stdPeakArea: number;
  smpPeakArea: number;
  /** USP/BP calculated % Potency (Acceptance Criteria: 95.0% – 105.0%) */
  assayPercent: number;
  /** USP Tailing Factor (ideal ~1.08; > 2.0 fails USP <621> symmetry / indicates tailing) */
  tailingFactor: number;
  /** Baseline noise mAU peak-to-peak */
  baselineNoiseMau: number;
  /** Selected column metadata & limit check */
  columnId: HplcColumnId;
  columnMaxPressureBar: number;
  columnCompatibility: HplcColumnCompatibility;
  columnMismatch: boolean;
  faults: HplcFaultCode[];
  primaryFault: HplcFaultCode | null;
  chromatogram: ChromatogramPoint[];
}

export const HPLC_TARGET_WEIGHT_MG = 50.0;
export const HPLC_ACCEPTABLE_WEIGHT_MIN_MG = 47.5; // -5% -> 95% assay floor
export const HPLC_ACCEPTABLE_WEIGHT_MAX_MG = 52.5; // +5% -> 105% assay ceiling
export const HPLC_IDEAL_WEIGHT_MIN_MG = 49.0; // ±2% compendial target
export const HPLC_IDEAL_WEIGHT_MAX_MG = 51.0;
export const HPLC_TARGET_RT_MIN = 4.2;
export const HPLC_RUN_DURATION_MIN = 8.0;
export const HPLC_NORMAL_PRESSURE_BAR = 142;
export const HPLC_OVERPRESSURE_THRESHOLD_BAR = 400;
export const HPLC_CLOGGED_PRESSURE_BAR = 438;

export function createInitialPrepTrack(kind: HplcVialKind): HplcPrepTrack {
  return {
    kind,
    tabletPlacedInMortar: kind === 'std',
    crushProgress: kind === 'std' ? 100 : 0,
    balanceTared: false,
    weighedMg: 0,
    powderInFlask: false,
    solventAdded: false,
    sonicated: false,
    filtered: false,
    vialFilled: false,
  };
}

export function createInitialHplcWorkflow(): HplcWorkflowLog {
  return {
    std: createInitialPrepTrack('std'),
    smp: createInitialPrepTrack('smp'),
    airPurged: false,
    stdLoadedInTray: false,
    smpLoadedInTray: false,
    flowRateMlMin: 1.0,
    wavelengthNm: 254,
    columnId: 'C18',
  };
}

/**
 * Classifies weighed mass against USP/BP 50.0 mg target.
 */
export function classifyWeighedMass(
  weighedMg: number
): 'empty' | 'under' | 'ideal' | 'borderline' | 'over' {
  if (weighedMg <= 0.05) return 'empty';
  if (weighedMg < HPLC_ACCEPTABLE_WEIGHT_MIN_MG) return 'under';
  if (weighedMg > HPLC_ACCEPTABLE_WEIGHT_MAX_MG) return 'over';
  if (
    weighedMg >= HPLC_IDEAL_WEIGHT_MIN_MG &&
    weighedMg <= HPLC_IDEAL_WEIGHT_MAX_MG
  ) {
    return 'ideal';
  }
  return 'borderline';
}

/**
 * Computes realistic balance digital display in grams (0.0001 g resolution).
 * If user forgot to TARE, an empty weighing boat (~0.4125 g) offset appears.
 */
export function getBalanceReadoutGrams(track: HplcPrepTrack): number {
  const boatOffsetG = track.balanceTared ? 0 : 0.4125;
  return Number((boatOffsetG + track.weighedMg / 1000).toFixed(4));
}

/**
 * Computes an asymmetric EMG-like chromatographic peak shape at time t.
 * Higher tailingStrength stretches the right flank to visualize incomplete dissolution.
 */
function computePeakResponse(
  t: number,
  rt: number,
  heightMau: number,
  sigmaLeft: number,
  sigmaRight: number
): number {
  const dt = t - rt;
  const sigma = dt < 0 ? sigmaLeft : sigmaRight;
  return heightMau * Math.exp(-0.5 * (dt / sigma) ** 2);
}

/**
 * Deterministic pseudo-noise for skipped air-purge baseline oscillations and air spikes.
 */
function computeAirBubbleNoise(t: number, channelShift: number): number {
  const drift =
    18 * Math.sin(t * 2.9 + channelShift) +
    11 * Math.cos(t * 6.7 + channelShift * 1.4);
  const ripple = 7 * Math.sin(t * 19.3 + channelShift * 2.1);

  // Sharp air-bubble spikes at deterministic retention instants
  const spikes = [1.35, 2.75, 4.95, 6.4];
  let spikeSum = 0;
  for (let i = 0; i < spikes.length; i++) {
    const center = spikes[i] + channelShift * 0.12;
    const dist = t - center;
    spikeSum += (i % 2 === 0 ? 58 : -42) * Math.exp(-((dist / 0.055) ** 2));
  }
  return drift + ripple + spikeSum;
}

/**
 * Generates full 0..8 min live chromatogram series for STD and SMP channels.
 */
export function generateChromatogramSeries(
  workflow: HplcWorkflowLog,
  steps = 160
): ChromatogramPoint[] {
  const points: ChromatogramPoint[] = [];
  const columnSpec = getHplcColumnSpec(workflow.columnId);
  const mismatchBroaden = columnSpec.compatibility === 'mismatch' ? 1.45 : 1.0;

  const stdWeightRatio = Math.max(0.1, workflow.std.weighedMg / HPLC_TARGET_WEIGHT_MG);
  const smpWeightRatio = Math.max(0.1, workflow.smp.weighedMg / HPLC_TARGET_WEIGHT_MG);

  const stdDissolution = workflow.std.sonicated ? 1.0 : 0.84;
  const smpDissolution = workflow.smp.sonicated ? 1.0 : 0.76;

  // Base peak height ~ 280 mAU at 50.0 mg Paracetamol standard
  const stdHeight = 280 * stdWeightRatio * stdDissolution;
  const smpHeight = 280 * smpWeightRatio * smpDissolution;

  const stdSigmaLeft = 0.14 * mismatchBroaden;
  const stdSigmaRight = (workflow.std.sonicated ? 0.155 : 0.34) * mismatchBroaden;

  const smpSigmaLeft = 0.14 * mismatchBroaden;
  const smpSigmaRight = (workflow.smp.sonicated ? 0.155 : 0.42) * mismatchBroaden;

  for (let i = 0; i <= steps; i++) {
    const t = Number(((i / steps) * HPLC_RUN_DURATION_MIN).toFixed(3));
    const microNoiseStd = 0.6 * Math.sin(t * 17.1) + 0.4 * Math.cos(t * 31.3);
    const microNoiseSmp = 0.6 * Math.cos(t * 15.7) + 0.4 * Math.sin(t * 29.1);

    const airNoiseStd = workflow.airPurged ? 0 : computeAirBubbleNoise(t, 0.3);
    const airNoiseSmp = workflow.airPurged ? 0 : computeAirBubbleNoise(t, 1.1);

    // Slight Rt shift when air bubbles disrupt pump flow consistency
    const rtShiftStd = workflow.airPurged ? 0 : -0.18;
    const rtShiftSmp = workflow.airPurged ? 0 : 0.24;

    const stdPeak = computePeakResponse(
      t,
      columnSpec.rtMin + rtShiftStd,
      stdHeight,
      stdSigmaLeft,
      stdSigmaRight
    );
    const smpPeak = computePeakResponse(
      t,
      columnSpec.rtMin + rtShiftSmp,
      smpHeight,
      smpSigmaLeft,
      smpSigmaRight
    );

    points.push({
      timeMin: t,
      stdMau: Number((4 + stdPeak + microNoiseStd + airNoiseStd).toFixed(2)),
      smpMau: Number((4 + smpPeak + microNoiseSmp + airNoiseSmp).toFixed(2)),
    });
  }

  return points;
}

/**
 * Evaluates a completed (or aborted) HPLC injection from the silent workflow log.
 */
export function evaluateHplcRun(
  workflow: HplcWorkflowLog,
  options?: HplcEvaluateOptions
): HplcEvaluationResult {
  const columnSpec = getHplcColumnSpec(workflow.columnId);
  const columnMismatch = columnSpec.compatibility === 'mismatch';
  const isExamMode = Boolean(options?.isExamMode);
  const faults: HplcFaultCode[] = [];
  const unfiltered = !workflow.std.filtered || !workflow.smp.filtered;

  if (unfiltered) {
    faults.push('overpressure_unfiltered');
    if (columnMismatch && isExamMode) {
      faults.push('column_mismatch');
    }
    const cloggedPressureBar =
      columnSpec.id === 'C18'
        ? HPLC_CLOGGED_PRESSURE_BAR
        : columnSpec.maxPressureBar + 38;
    return {
      passed: false,
      overpressureTriggered: true,
      peakPressureBar: cloggedPressureBar,
      retentionTimeMin: 0,
      stdPeakArea: 0,
      smpPeakArea: 0,
      assayPercent: 0,
      tailingFactor: 0,
      baselineNoiseMau: 1.4,
      columnId: columnSpec.id,
      columnMaxPressureBar: columnSpec.maxPressureBar,
      columnCompatibility: columnSpec.compatibility,
      columnMismatch,
      faults,
      primaryFault: 'overpressure_unfiltered',
      chromatogram: generateChromatogramSeries(workflow),
    };
  }

  if (!workflow.airPurged) {
    faults.push('air_in_lines');
  }

  if (!workflow.smp.sonicated || !workflow.std.sonicated) {
    faults.push('incomplete_dissolution');
  }

  // Compendial assay potency calculation relative to nominal 50.0 mg target
  // If user over-weighs SMP (> 52.5 mg), peak area scales up -> Assay > 105%
  // If user under-weighs SMP (< 47.5 mg), peak area scales down -> Assay < 95%
  const stdNominalMass = Math.max(1, workflow.std.weighedMg);
  const smpNominalMass = Math.max(1, workflow.smp.weighedMg);

  const stdDissolution = workflow.std.sonicated ? 1.0 : 0.88;
  const smpDissolution = workflow.smp.sonicated ? 1.0 : 0.81;

  // Integrate realistic area in mAU·s
  const baseAreaPer50Mg = 4820;
  const airDistortion = workflow.airPurged ? 1.0 : 0.91;

  const stdPeakArea = Math.round(
    baseAreaPer50Mg * (stdNominalMass / HPLC_TARGET_WEIGHT_MG) * stdDissolution
  );
  const smpPeakArea = Math.round(
    baseAreaPer50Mg *
      (smpNominalMass / HPLC_TARGET_WEIGHT_MG) *
      smpDissolution *
      airDistortion
  );

  // Calculated Potency % assuming compendial nominal 50.0 mg basis (USP/BP assay check)
  const assayPercent = Number(
    ((smpPeakArea / Math.max(1, stdPeakArea)) * 100).toFixed(1)
  );

  // Check STD weighing accuracy separately if STD was way off
  if (
    workflow.std.weighedMg < HPLC_ACCEPTABLE_WEIGHT_MIN_MG ||
    workflow.std.weighedMg > HPLC_ACCEPTABLE_WEIGHT_MAX_MG
  ) {
    faults.push('std_weighing_error');
  }

  if (assayPercent > 105.0) {
    faults.push('oos_over_weighed');
  } else if (assayPercent < 95.0) {
    // Distinguish under-weighing vs incomplete dissolution cleanly
    if (workflow.smp.weighedMg < HPLC_ACCEPTABLE_WEIGHT_MIN_MG) {
      faults.push('oos_under_weighed');
    } else if (!faults.includes('incomplete_dissolution')) {
      faults.push('oos_under_weighed');
    }
  }

  // In Exam mode, mismatched column chemistry records a non-blocking violation
  if (columnMismatch && isExamMode) {
    faults.push('column_mismatch');
  }

  const tailingFactor =
    workflow.smp.sonicated && workflow.std.sonicated
      ? columnMismatch
        ? 1.72
        : 1.08
      : 2.34;
  const baselineNoiseMau = workflow.airPurged ? 1.2 : 46.5;

  const passed =
    faults.length === 0 && assayPercent >= 95.0 && assayPercent <= 105.0;

  return {
    passed,
    overpressureTriggered: false,
    peakPressureBar: workflow.airPurged
      ? columnSpec.nominalPressureBar
      : columnSpec.nominalPressureBar + 26,
    retentionTimeMin: workflow.airPurged
      ? columnSpec.rtMin
      : Number((columnSpec.rtMin + 0.24).toFixed(2)),
    stdPeakArea,
    smpPeakArea,
    assayPercent,
    tailingFactor,
    baselineNoiseMau,
    columnId: columnSpec.id,
    columnMaxPressureBar: columnSpec.maxPressureBar,
    columnCompatibility: columnSpec.compatibility,
    columnMismatch,
    faults,
    primaryFault: faults[0] ?? null,
    chromatogram: generateChromatogramSeries(workflow),
  };
}

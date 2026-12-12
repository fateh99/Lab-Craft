import type { CompendialReferenceInfo } from '../components/studio/StudioResultModal';

export type LalTubeId = 'nc' | 'pc' | 's';
export type LalSourceId = 'lrw' | 'cse' | 'sample' | 'lal';
export type LalSceneId = 'setup' | 'incubate' | 'read';
export type LalVerdictId = 'pass' | 'fail' | 'invalid';

export interface LalTubeState {
  id: LalTubeId;
  /** Which primary 100 µL solution was dispensed into this tube */
  baseSource: Exclude<LalSourceId, 'lal'> | null;
  /** Whether 100 µL of LAL Reagent has been added */
  lalAdded: boolean;
  /** True if a contaminated tip (carrying CSE) entered this tube */
  crossContaminated: boolean;
  /** Smooth inversion angle from 0° (upright) to 180° (inverted) */
  inversionAngleDeg: number;
  /** True once user smoothly inverted tube to >= 165° to observe gel/liquid */
  invertedRead: boolean;
}

export interface LalPipetteState {
  hasTip: boolean;
  /** Currently aspirated 100 µL reagent inside the tip */
  loadedSource: LalSourceId | null;
  /** Sources or tubes the current tip has already contacted (tracks cross-contamination) */
  tipContactHistory: Array<LalSourceId | LalTubeId>;
  /** Total fresh pyrogen-free tips consumed */
  tipsUsedCount: number;
}

export interface LalEndotoxinState {
  scene: LalSceneId;
  /** Ground-truth status randomized per run (true = endotoxin contaminated >= 2λ, false = pyrogen-free) */
  sampleContaminated: boolean;
  /** Reagent sensitivity λ in EU/mL (standard 0.03 EU/mL gel-clot lysate) */
  lambdaEuMl: number;
  /** Endotoxin Limit for the injectable product in EU/mL */
  endotoxinLimitEuMl: number;
  /** Applied Maximum Valid Dilution (MVD = EL / λ) */
  appliedDilution: number;
  pipette: LalPipetteState;
  tubes: Record<LalTubeId, LalTubeState>;
  /** Count of times user reused an already-used tip on a different source/tube */
  tipReuseMistakes: number;
  /** True once the 3-tube rack has been placed in the 37 °C dry-block incubator */
  rackInIncubator: boolean;
  /** Incubation progress in simulated minutes (0..60) */
  incubationMinutes: number;
  incubationRunning: boolean;
  incubationComplete: boolean;
  /** Number of times the incubator was tapped/shaken during active incubation */
  vibrationCount: number;
  /** True if vibration disrupted the fragile coagulin gel-clot matrix */
  vibrationDisrupted: boolean;
  /** User-selected QC release verdict */
  selectedVerdict: LalVerdictId | null;
}

export interface LalPhysicalClotResults {
  nc: boolean;
  pc: boolean;
  s: boolean;
}

export interface LalActionOutcome {
  ok: boolean;
  code:
    | 'ok'
    | 'need_tip'
    | 'tip_empty'
    | 'already_has_base'
    | 'already_has_lal'
    | 'cross_contamination'
    | 'wrong_base_warning';
  nextState: LalEndotoxinState;
}

export interface LalEvaluationResult {
  accuracyScore: number;
  passed: boolean;
  expectedVerdict: LalVerdictId;
  userVerdict: LalVerdictId | null;
  clots: LalPhysicalClotResults;
  controlsValid: boolean;
  ncValid: boolean;
  pcValid: boolean;
  verdictCorrect: boolean;
  tipHygieneClean: boolean;
  vibrationFree: boolean;
  allTubesInverted: boolean;
  diagnoses: Array<{
    id: string;
    severity: 'success' | 'warning' | 'error';
    title: { ar: string; en: string };
    body: { ar: string; en: string };
  }>;
}

export const LAL_TARGET_TEMP_C = 37.0;
export const LAL_INCUBATION_TARGET_MIN = 60;
export const LAL_LAMBDA_EU_ML = 0.03;
export const LAL_PRODUCT_EL_EU_ML = 0.25;

export const LAL_COMPENDIAL_REFERENCE: CompendialReferenceInfo = {
  standardCode: 'USP <85> / EP 2.6.14',
  standardTitle: {
    ar: 'اختبار السموم الداخلية البكتيرية — طريقة الجلطة الهلامية (LAL Gel-Clot)',
    en: 'Bacterial Endotoxins Test — Gel-Clot Limit Method (USP <85> / EP 2.6.14)',
  },
  summary: {
    ar: 'يعتمد الدستور الأمريكي USP <85> والدستور الأوروبي EP 2.6.14 طريقة الجلطة الهلامية كطريقة مرجعية للكشف عن عديد السكاريد الدهني (LPS) عبر تفاعل الإنزيمات المتسلسل في خلاصة أميبوسيت سرطان حدوة الحصان عند 37 °C ± 1 °C لمدة 60 دقيقة دون اهتزاز، ثم قلب الأنبوب 180° لتأكيد ثبات الجلطة.',
    en: 'USP <85> and European Pharmacopoeia 2.6.14 designate the Gel-Clot technique as the referee method for detecting Gram-negative lipopolysaccharide (LPS) endotoxins via limulus amebocyte lysate coagulation at 37 °C ± 1 °C for 60 undisturbed minutes, verified by a smooth 180° inversion.',
  },
  whyWeTest: {
    ar: 'السموم الداخلية (Endotoxins) هي جزيئات حرارية مستقرة من جدار البكتيريا سالبة غرام تنجو من التعقيم بالبخار (Autoclaving) والترشيح البكتيري؛ دخولها مجرى الدم عبر الحقن يسبب حمى شديدة (Pyrogenic reaction)، هبوط ضغط حاد، أو صدمة إنتانية مهددة للحياة، لذا يُعد الفحص خط الدفاع الحرج لسلامة المريض.',
    en: 'Bacterial endotoxins are heat-stable lipopolysaccharides from Gram-negative cell walls that survive steam autoclaving and sterile filtration. If injected into the bloodstream or cerebrospinal fluid, even picograms can trigger severe fever, coagulopathy, or fatal endotoxic shock.',
  },
  industries: {
    ar: 'الصناعات الدوائية الحقنية (Parenterals & Injectables)، اللقاحات والمستحضرات الحيوية (Biologics)، المحاليل الوريدية (IV Fluids)، مياه الحقن (Water for Injection — WFI)، الأجهزة الطبية القابلة للزرع، ومحاليل غسيل الكلى.',
    en: 'Injectable Pharmaceuticals (Parenterals), Vaccines & Biologics, Intravenous (IV) Fluids, Water for Injection (WFI) systems, Implantable Medical Devices, and Hemodialysis Solutions.',
  },
};

function createEmptyTube(id: LalTubeId): LalTubeState {
  return {
    id,
    baseSource: null,
    lalAdded: false,
    crossContaminated: false,
    inversionAngleDeg: 0,
    invertedRead: false,
  };
}

export function createInitialLalState(
  sampleContaminated?: boolean
): LalEndotoxinState {
  const isContaminated =
    typeof sampleContaminated === 'boolean'
      ? sampleContaminated
      : Math.random() < 0.5;

  return {
    scene: 'setup',
    sampleContaminated: isContaminated,
    lambdaEuMl: LAL_LAMBDA_EU_ML,
    endotoxinLimitEuMl: LAL_PRODUCT_EL_EU_ML,
    appliedDilution: 8, // <= MVD = floor(0.25 / 0.03) = 8
    pipette: {
      hasTip: false,
      loadedSource: null,
      tipContactHistory: [],
      tipsUsedCount: 0,
    },
    tubes: {
      nc: createEmptyTube('nc'),
      pc: createEmptyTube('pc'),
      s: createEmptyTube('s'),
    },
    tipReuseMistakes: 0,
    rackInIncubator: false,
    incubationMinutes: 0,
    incubationRunning: false,
    incubationComplete: false,
    vibrationCount: 0,
    vibrationDisrupted: false,
    selectedVerdict: null,
  };
}

export function attachPyrogenFreeTip(
  state: LalEndotoxinState
): LalEndotoxinState {
  return {
    ...state,
    pipette: {
      hasTip: true,
      loadedSource: null,
      tipContactHistory: [],
      tipsUsedCount: state.pipette.tipsUsedCount + 1,
    },
  };
}

export function ejectPipetteTip(
  state: LalEndotoxinState
): LalEndotoxinState {
  return {
    ...state,
    pipette: {
      ...state.pipette,
      hasTip: false,
      loadedSource: null,
      tipContactHistory: [],
    },
  };
}

export function aspirateLalSource(
  state: LalEndotoxinState,
  sourceId: LalSourceId
): LalActionOutcome {
  if (!state.pipette.hasTip) {
    return { ok: false, code: 'need_tip', nextState: state };
  }

  const prevHistory = state.pipette.tipContactHistory;
  const reusedDifferentSource =
    prevHistory.length > 0 &&
    prevHistory.some((item) => item !== sourceId);

  const nextHistory = prevHistory.includes(sourceId)
    ? prevHistory
    : [...prevHistory, sourceId];

  const nextState: LalEndotoxinState = {
    ...state,
    tipReuseMistakes: state.tipReuseMistakes + (reusedDifferentSource ? 1 : 0),
    pipette: {
      ...state.pipette,
      loadedSource: sourceId,
      tipContactHistory: nextHistory,
    },
  };

  return {
    ok: true,
    code: reusedDifferentSource ? 'cross_contamination' : 'ok',
    nextState,
  };
}

export function dispenseIntoLalTube(
  state: LalEndotoxinState,
  tubeId: LalTubeId
): LalActionOutcome {
  if (!state.pipette.hasTip) {
    return { ok: false, code: 'need_tip', nextState: state };
  }
  const source = state.pipette.loadedSource;
  if (!source) {
    return { ok: false, code: 'tip_empty', nextState: state };
  }

  const targetTube = state.tubes[tubeId];
  const prevHistory = state.pipette.tipContactHistory;

  // Check if tip was previously used on a DIFFERENT tube or carried CSE into NC/S
  const prevTubesTouched = prevHistory.filter(
    (x): x is LalTubeId => x === 'nc' || x === 'pc' || x === 's'
  );
  const reusedAcrossTubes = prevTubesTouched.some((t) => t !== tubeId);
  const carriesForeignEndotoxin =
    prevHistory.includes('cse') ||
    prevHistory.includes('pc') ||
    (tubeId !== 's' &&
      state.sampleContaminated &&
      (prevHistory.includes('sample') || prevHistory.includes('s')));

  // Adding LAL Reagent (100 µL)
  if (source === 'lal') {
    if (targetTube.lalAdded) {
      return { ok: false, code: 'already_has_lal', nextState: state };
    }
    const crossContaminatedNow =
      targetTube.crossContaminated ||
      (carriesForeignEndotoxin && tubeId !== 'pc');

    const nextHistory = prevHistory.includes(tubeId)
      ? prevHistory
      : [...prevHistory, tubeId];

    const nextState: LalEndotoxinState = {
      ...state,
      tipReuseMistakes: state.tipReuseMistakes + (reusedAcrossTubes ? 1 : 0),
      pipette: {
        ...state.pipette,
        loadedSource: null,
        tipContactHistory: nextHistory,
      },
      tubes: {
        ...state.tubes,
        [tubeId]: {
          ...targetTube,
          lalAdded: true,
          crossContaminated: crossContaminatedNow,
        },
      },
    };

    return {
      ok: true,
      code: crossContaminatedNow ? 'cross_contamination' : 'ok',
      nextState,
    };
  }

  // Adding primary 100 µL solution (LRW, CSE, or Sample)
  if (targetTube.baseSource !== null) {
    return { ok: false, code: 'already_has_base', nextState: state };
  }

  const expectedSourceByTube: Record<LalTubeId, Exclude<LalSourceId, 'lal'>> = {
    nc: 'lrw',
    pc: 'cse',
    s: 'sample',
  };

  const crossContaminatedNow =
    targetTube.crossContaminated ||
    (tubeId !== 'pc' && (source === 'cse' || carriesForeignEndotoxin));

  const nextHistory = prevHistory.includes(tubeId)
    ? prevHistory
    : [...prevHistory, tubeId];

  const wrongBase = expectedSourceByTube[tubeId] !== source;

  const nextState: LalEndotoxinState = {
    ...state,
    tipReuseMistakes: state.tipReuseMistakes + (reusedAcrossTubes ? 1 : 0),
    pipette: {
      ...state.pipette,
      loadedSource: null,
      tipContactHistory: nextHistory,
    },
    tubes: {
      ...state.tubes,
      [tubeId]: {
        ...targetTube,
        baseSource: source,
        crossContaminated: crossContaminatedNow,
      },
    },
  };

  return {
    ok: true,
    code: crossContaminatedNow
      ? 'cross_contamination'
      : wrongBase
        ? 'wrong_base_warning'
        : 'ok',
    nextState,
  };
}

export function areAllLalTubesPrepared(state: LalEndotoxinState): boolean {
  return (['nc', 'pc', 's'] as const).every(
    (id) => state.tubes[id].baseSource !== null && state.tubes[id].lalAdded
  );
}

export function placeRackInDryBlock(
  state: LalEndotoxinState
): LalEndotoxinState {
  return {
    ...state,
    scene: 'incubate',
    rackInIncubator: true,
    incubationRunning: true,
  };
}

export function applyIncubationVibration(
  state: LalEndotoxinState
): LalEndotoxinState {
  if (!state.rackInIncubator || state.incubationComplete) {
    return state;
  }
  return {
    ...state,
    vibrationCount: state.vibrationCount + 1,
    vibrationDisrupted: true,
  };
}

export function advanceIncubationMinutes(
  state: LalEndotoxinState,
  nextMinutes: number
): LalEndotoxinState {
  const clamped = Math.max(0, Math.min(LAL_INCUBATION_TARGET_MIN, nextMinutes));
  const done = clamped >= LAL_INCUBATION_TARGET_MIN;
  return {
    ...state,
    incubationMinutes: clamped,
    incubationRunning: !done && state.rackInIncubator,
    incubationComplete: done,
  };
}

export function setTubeInversionAngle(
  state: LalEndotoxinState,
  tubeId: LalTubeId,
  angleDeg: number
): LalEndotoxinState {
  const clamped = Math.max(0, Math.min(180, Math.round(angleDeg)));
  const tube = state.tubes[tubeId];
  return {
    ...state,
    tubes: {
      ...state.tubes,
      [tubeId]: {
        ...tube,
        inversionAngleDeg: clamped,
        invertedRead: tube.invertedRead || clamped >= 165,
      },
    },
  };
}

export function areAllLalTubesInverted(state: LalEndotoxinState): boolean {
  return (['nc', 'pc', 's'] as const).every((id) => state.tubes[id].invertedRead);
}

/**
 * Pure biological & physical gel-clot outcome calculation per USP <85> / EP 2.6.14:
 * - Requires LAL reagent + 60 min @ 37 °C incubation without vibration disruption.
 * - Vibration breaks the fragile coagulin gel matrix -> false negative (`false`).
 * - Cross-contamination with CSE makes NC (or S) form a firm gel clot (`true`).
 */
export function computePhysicalTubeClots(
  state: LalEndotoxinState
): LalPhysicalClotResults {
  const canClotPhysically = state.incubationComplete && !state.vibrationDisrupted;

  const ncHasEndotoxin =
    state.tubes.nc.baseSource === 'cse' ||
    state.tubes.nc.crossContaminated ||
    (state.tubes.nc.baseSource === 'sample' && state.sampleContaminated);

  const pcHasEndotoxin =
    state.tubes.pc.baseSource === 'cse' ||
    state.tubes.pc.crossContaminated;

  const sHasEndotoxin =
    state.tubes.s.baseSource === 'cse' ||
    state.tubes.s.crossContaminated ||
    (state.tubes.s.baseSource === 'sample' && state.sampleContaminated);

  return {
    nc: canClotPhysically && state.tubes.nc.lalAdded && ncHasEndotoxin,
    pc: canClotPhysically && state.tubes.pc.lalAdded && pcHasEndotoxin,
    s: canClotPhysically && state.tubes.s.lalAdded && sHasEndotoxin,
  };
}

export function computeExpectedLalVerdict(
  state: LalEndotoxinState
): LalVerdictId {
  const clots = computePhysicalTubeClots(state);
  // Compendial validity criteria: NC MUST be negative (-), PC MUST be positive (+)
  if (clots.nc || !clots.pc) {
    return 'invalid';
  }
  return clots.s ? 'fail' : 'pass';
}

export function computeMvd(endotoxinLimitEuMl: number, lambdaEuMl: number): number {
  if (lambdaEuMl <= 0) return 0;
  return Math.floor((endotoxinLimitEuMl / lambdaEuMl) * 100) / 100;
}

export function evaluateLalRun(
  state: LalEndotoxinState,
  userVerdict: LalVerdictId | null
): LalEvaluationResult {
  const clots = computePhysicalTubeClots(state);
  const expectedVerdict = computeExpectedLalVerdict(state);
  const ncValid = !clots.nc;
  const pcValid = clots.pc;
  const controlsValid = ncValid && pcValid;
  const verdictCorrect = userVerdict === expectedVerdict;
  const tipHygieneClean =
    state.tipReuseMistakes === 0 &&
    !state.tubes.nc.crossContaminated &&
    !state.tubes.s.crossContaminated;
  const vibrationFree = !state.vibrationDisrupted;
  const allTubesInverted = areAllLalTubesInverted(state);
  const properBases =
    state.tubes.nc.baseSource === 'lrw' &&
    state.tubes.pc.baseSource === 'cse' &&
    state.tubes.s.baseSource === 'sample';

  let score = 0;
  if (properBases && areAllLalTubesPrepared(state)) score += 25;
  if (tipHygieneClean) score += 20;
  if (state.incubationComplete && vibrationFree) score += 20;
  if (allTubesInverted) score += 10;
  if (verdictCorrect) score += 25;

  // Cap score if controls failed (test invalid) even if user correctly diagnosed INVALID
  if (!controlsValid && score > 70) {
    score = 68;
  }

  const accuracyScore = Math.max(0, Math.min(100, Math.round(score)));
  const passed = controlsValid && verdictCorrect && accuracyScore >= 80;

  const diagnoses: LalEvaluationResult['diagnoses'] = [];

  if (passed) {
    diagnoses.push({
      id: 'lal-textbook-pass',
      severity: 'success',
      title: {
        ar: 'تنفيذ دستوري مطابق لـ USP <85> / EP 2.6.14',
        en: 'Compendial USP <85> / EP 2.6.14 Execution',
      },
      body: {
        ar:
          expectedVerdict === 'pass'
            ? 'جميع الضوابط صالحة (NC سالب و PC موجب) ولم تتشكل جلطة في العينة الحقنية — الدفعة مطابقة وخالية من السموم الداخلية.'
            : 'جميع الضوابط صالحة (NC سالب و PC موجب) وتم رصد جلطة هلامية متماسكة في العينة الحقنية — قرار رفض الدفعة الملوثة صحيح ومطابق لمعايير السلامة.',
        en:
          expectedVerdict === 'pass'
            ? 'Controls are valid (NC negative, PC positive) and no gel clot formed in the injectable sample — batch passes pyrogen-free release criteria.'
            : 'Controls are valid (NC negative, PC positive) and a firm gel clot was accurately identified in the injectable sample — OOS batch rejection is correct.',
      },
    });
  }

  if (!tipHygieneClean || state.tubes.nc.crossContaminated) {
    diagnoses.push({
      id: 'lal-cross-contamination',
      severity: 'error',
      title: {
        ar: 'تلوث متبادل بإعادة استخدام طرف الماصة (Cross-Contamination)',
        en: 'Pipette Tip Cross-Contamination Detected',
      },
      body: {
        ar: 'إعادة استخدام طرف ماصة لامس الشاهد الموجب (CSE) أدى لتلويث الشاهد السالب (NC) أو العينة بالسموم الداخلية؛ يجب طرد الطرف واستخدام طرف معقّم خالٍ من البيروجينات لكل سائل وأنبوب.',
        en: 'Reusing a tip that contacted Positive Control (CSE) carried endotoxin into NC or Sample. Always eject and mount a fresh pyrogen-free tip between reagents and tubes.',
      },
    });
  }

  if (!vibrationFree) {
    diagnoses.push({
      id: 'lal-vibration-disruption',
      severity: 'error',
      title: {
        ar: 'تكسّر الجلطة الهلامية بسبب الاهتزاز أثناء الحضن',
        en: 'Gel-Clot Matrix Disrupted by Vibration',
      },
      body: {
        ar: 'اهتزاز الحاضنة الجافة عند 37 °C عطّل تكوّن شبكة الكواغولين الهلامية الهشّة وأعطى نتيجة سلبية كاذبة في الشاهد الموجب (PC)، مما جعل الاختبار غير صالح.',
        en: 'Shaking or bumping the 37 °C dry-block disrupted fragile coagulin polymerization, causing a false-negative Positive Control (PC) and invalidating the assay.',
      },
    });
  }

  if (!verdictCorrect) {
    const expectedLabelAr =
      expectedVerdict === 'pass'
        ? 'مطابق (خالٍ من السموم)'
        : expectedVerdict === 'fail'
          ? 'مرفوض (ملوث بالسموم)'
          : 'فحص غير صالح (INVALID)';
    const expectedLabelEn =
      expectedVerdict === 'pass'
        ? 'PASS (Pyrogen-Free)'
        : expectedVerdict === 'fail'
          ? 'FAIL (Endotoxin-Contaminated)'
          : 'INVALID TEST';

    diagnoses.push({
      id: 'lal-wrong-verdict',
      severity: 'warning',
      title: {
        ar: 'تعارض في القرار النهائي لمراقبة الجودة',
        en: 'QC Release Verdict Mismatch',
      },
      body: {
        ar: `النتيجة الفيزيائية للأنابيب بعد القلب 180° (NC: ${clots.nc ? '+' : '−'}، PC: ${clots.pc ? '+' : '−'}، S: ${clots.s ? '+' : '−'}) تستوجب القرار: ${expectedLabelAr}.`,
        en: `Observed 180° inversion results (NC: ${clots.nc ? '+' : '−'}, PC: ${clots.pc ? '+' : '−'}, S: ${clots.s ? '+' : '−'}) require the verdict: ${expectedLabelEn}.`,
      },
    });
  }

  return {
    accuracyScore,
    passed,
    expectedVerdict,
    userVerdict,
    clots,
    controlsValid,
    ncValid,
    pcValid,
    verdictCorrect,
    tipHygieneClean,
    vibrationFree,
    allTubesInverted,
    diagnoses,
  };
}

/**
 * Pure Stoichiometry, Synthesis Kinetics, Crystallization, FeCl₃ Colorimetry,
 * Melting-Point Physics & Error Autopsy Engine
 * Aspirin Synthesis, Recrystallization & Melting Point Lab — Roadmap #11
 *
 * Reaction:
 *   Salicylic acid (C₇H₆O₃, MW 138.12) + Acetic anhydride ((CH₃CO)₂O, MW 102.09, d 1.08 g/mL)
 *     --[85% H₃PO₄, 70–85 °C]--> Aspirin (C₉H₈O₄, MW 180.16) + CH₃COOH
 */

export type AspirinStage = 'react' | 'filter' | 'recryst' | 'purity' | 'mp';
export type AspirinMode = 'training' | 'exam';
export type AspirinPurityVerdict = 'pure' | 'impure_recryst' | 'failed_hydrolyzed';
export type AspirinLimitingChoice = 'salicylic_acid' | 'acetic_anhydride' | 'h3po4';
export type AspirinTubeId = 'blank' | 'salicylic' | 'product';

export const ASPIRIN_CONSTANTS = {
  mwSalicylic: 138.12, // g/mol
  mwAceticAnhydride: 102.09, // g/mol
  densityAceticAnhydride: 1.08, // g/mL
  mwAspirin: 180.16, // g/mol
  pureAspirinMpLowC: 135.0,
  pureAspirinMpHighC: 136.0,
  pureSalicylicMpLowC: 158.0,
  pureSalicylicMpHighC: 160.0,
  defaultTargetSaG: 2.0,
  targetAaMl: 5.0,
  targetCatalystDrops: 5,
  targetBathMinC: 70,
  targetBathMaxC: 85,
  targetHeatMin: 15,
  ovenSafeMinC: 50,
  ovenSafeMaxC: 65,
  fastRampThresholdCPerMin: 5.0,
  boatTareMassG: 1.245, // Realistic aluminum/plastic weigh boat mass
} as const;

export interface StoichiometryResult {
  molesSalicylic: number;
  massAceticAnhydrideG: number;
  molesAceticAnhydride: number;
  excessFactor: number;
  limitingReagent: 'salicylic_acid' | 'acetic_anhydride';
  theoreticalYieldG: number;
}

/** Pure stoichiometry & limiting-reagent calculator (also used by unit tests!) */
export function computeAspirinStoichiometry(
  salicylicMassG: number,
  aceticAnhydrideMl: number
): StoichiometryResult {
  const safeSa = Math.max(0, salicylicMassG);
  const safeAaMl = Math.max(0, aceticAnhydrideMl);
  const molesSa = safeSa / ASPIRIN_CONSTANTS.mwSalicylic;
  const massAaG = safeAaMl * ASPIRIN_CONSTANTS.densityAceticAnhydride;
  const molesAa = massAaG / ASPIRIN_CONSTANTS.mwAceticAnhydride;
  const limitingReagent: 'salicylic_acid' | 'acetic_anhydride' =
    molesSa <= molesAa ? 'salicylic_acid' : 'acetic_anhydride';
  const limitingMoles = Math.min(molesSa, molesAa);
  const theoreticalYieldG = limitingMoles * ASPIRIN_CONSTANTS.mwAspirin;
  const excessFactor = molesSa > 0 ? molesAa / molesSa : 0;

  return {
    molesSalicylic: Number(molesSa.toFixed(5)),
    massAceticAnhydrideG: Number(massAaG.toFixed(3)),
    molesAceticAnhydride: Number(molesAa.toFixed(5)),
    excessFactor: Number(excessFactor.toFixed(2)),
    limitingReagent,
    theoreticalYieldG: Number(theoreticalYieldG.toFixed(3)),
  };
}

/** Compute percent yield safely */
export function computePercentYield(actualDryG: number, theoreticalYieldG: number): number {
  if (!Number.isFinite(actualDryG) || !Number.isFinite(theoreticalYieldG) || theoreticalYieldG <= 0) {
    return 0;
  }
  return Number(((actualDryG / theoreticalYieldG) * 100).toFixed(1));
}

export interface AspirinExamCase {
  id: string;
  targetSaG: number;
  seedImpurityOffset: number; // subtle extra residual SA (0..0.18)
  seedYieldFactor: number; // base recovery efficiency (0.72..0.82)
}

const EXAM_CASES: readonly AspirinExamCase[] = [
  { id: 'exam-a', targetSaG: 1.85, seedImpurityOffset: 0.0, seedYieldFactor: 0.78 },
  { id: 'exam-b', targetSaG: 2.20, seedImpurityOffset: 0.06, seedYieldFactor: 0.75 },
  { id: 'exam-c', targetSaG: 2.40, seedImpurityOffset: 0.0, seedYieldFactor: 0.80 },
  { id: 'exam-d', targetSaG: 2.05, seedImpurityOffset: 0.14, seedYieldFactor: 0.73 },
];

export function pickRandomAspirinExamCase(seed?: number): AspirinExamCase {
  const n = seed !== undefined ? Math.abs(Math.floor(seed)) : Math.floor(Math.random() * 10000);
  return EXAM_CASES[n % EXAM_CASES.length];
}

export interface AspirinState {
  mode: AspirinMode;
  stage: AspirinStage;
  targetSaG: number;
  seedImpurityOffset: number;
  seedYieldFactor: number;

  // Stage 1 — Safety, Weighing (Standard A) & Acetylation (Standard B)
  glovesOn: boolean;
  gogglesOn: boolean;
  sashSafe: boolean;
  saBalanceTared: boolean;
  saSkippedTareError: boolean;
  saBoatMassG: number; // mass placed on weigh boat (displayed +boatTareMassG if not tared!)
  saTransferredToFlask: boolean;
  aaBottleCapped: boolean;
  aaVolumeMl: number;
  aaLeftOpenVaporError: boolean;
  catalystDrops: number;
  flaskInBath: boolean;
  bathTempC: number;
  reactionTimeMin: number; // 0..20
  reactionSpeed: 1 | 5;
  overheatedHydrolysis: boolean;
  incompleteHeatError: boolean;

  // Stage 2 — Quench, Ice Bath & Crude Büchner Vacuum Filtration
  quenchWaterMl: number; // target 2.0 mL slow
  quenchSputterError: boolean;
  coldDiluteWaterMl: number; // target 20.0 mL
  flaskInIceBath: boolean;
  scratchedWallNucleated: boolean;
  crystalsPrecipitatedPct: number; // 0..100
  buchnerPaperSeated: boolean;
  buchnerPaperMoistened: boolean;
  paperDryLeakError: boolean;
  vacuumOn: boolean;
  slurryPouredToBuchner: boolean;
  iceWashMl: number; // target 10.0 mL (2 x 5 mL)
  hotWashMl: number; // CRITICAL TRAP! Hot water dissolves aspirin!
  hotWaterWashError: boolean;
  vacuumHoseDisconnectedBeforeOff: boolean;
  vacuumSuckBackError: boolean;
  crudeFiltered: boolean;

  // Stage 3 — Recrystallization (Ethanol / Warm Water) & Drying
  crudeTransferredToBeaker: boolean;
  ethanolMl: number; // minimal warm 95% EtOH ~5–8 mL
  warmWaterMl: number; // ~15–20 mL
  slowCooledRoomTemp: boolean;
  shockChilledError: boolean;
  recrystIceChilled: boolean;
  recrystFiltered: boolean;
  ovenTempC: number;
  ovenDriedMinutes: number; // target >= 10 min at 50–65 °C
  ovenOverheatedError: boolean;
  productIsWetError: boolean;

  // Stage 4 — Final Balance Weighing (Standard A), Yield Math & FeCl₃ Test
  finalBalanceTared: boolean;
  finalSkippedTareError: boolean;
  finalBoatLoaded: boolean;
  fecl3DropsAdded: Record<AspirinTubeId, number>;
  compareCrudeInTube: boolean;
  userLimitingChoice: AspirinLimitingChoice | null;
  userTheoYieldInput: string;
  userPctYieldInput: string;

  // Stage 5 — Capillary Packing, Melting Point Apparatus & Verdict
  capillaryPackedMm: number; // target 2–3 mm
  mpInserted: boolean;
  mpTempC: number;
  mpRampRateCPerMin: number; // 1–2 optimal; >5 causes thermal lag!
  mpRunning: boolean;
  mpFastRampError: boolean;
  userOnsetInputC: string;
  userClearInputC: string;
  userPurityVerdict: AspirinPurityVerdict | null;
  submitted: boolean;
}

export function createInitialAspirinState(
  mode: AspirinMode,
  examCase?: AspirinExamCase
): AspirinState {
  const chosen =
    examCase ??
    (mode === 'exam'
      ? pickRandomAspirinExamCase()
      : {
          id: 'training',
          targetSaG: ASPIRIN_CONSTANTS.defaultTargetSaG,
          seedImpurityOffset: 0,
          seedYieldFactor: 0.78,
        });

  return {
    mode,
    stage: 'react',
    targetSaG: chosen.targetSaG,
    seedImpurityOffset: chosen.seedImpurityOffset,
    seedYieldFactor: chosen.seedYieldFactor,

    glovesOn: false,
    gogglesOn: false,
    sashSafe: true,
    saBalanceTared: false,
    saSkippedTareError: false,
    saBoatMassG: 0,
    saTransferredToFlask: false,
    aaBottleCapped: true,
    aaVolumeMl: 0,
    aaLeftOpenVaporError: false,
    catalystDrops: 0,
    flaskInBath: false,
    bathTempC: 25,
    reactionTimeMin: 0,
    reactionSpeed: 1,
    overheatedHydrolysis: false,
    incompleteHeatError: false,

    quenchWaterMl: 0,
    quenchSputterError: false,
    coldDiluteWaterMl: 0,
    flaskInIceBath: false,
    scratchedWallNucleated: false,
    crystalsPrecipitatedPct: 0,
    buchnerPaperSeated: false,
    buchnerPaperMoistened: false,
    paperDryLeakError: false,
    vacuumOn: false,
    slurryPouredToBuchner: false,
    iceWashMl: 0,
    hotWashMl: 0,
    hotWaterWashError: false,
    vacuumHoseDisconnectedBeforeOff: false,
    vacuumSuckBackError: false,
    crudeFiltered: false,

    crudeTransferredToBeaker: false,
    ethanolMl: 0,
    warmWaterMl: 0,
    slowCooledRoomTemp: false,
    shockChilledError: false,
    recrystIceChilled: false,
    recrystFiltered: false,
    ovenTempC: 55,
    ovenDriedMinutes: 0,
    ovenOverheatedError: false,
    productIsWetError: false,

    finalBalanceTared: false,
    finalSkippedTareError: false,
    finalBoatLoaded: false,
    fecl3DropsAdded: { blank: 0, salicylic: 0, product: 0 },
    compareCrudeInTube: false,
    userLimitingChoice: null,
    userTheoYieldInput: '',
    userPctYieldInput: '',

    capillaryPackedMm: 0,
    mpInserted: false,
    mpTempC: 25,
    mpRampRateCPerMin: 2.0,
    mpRunning: false,
    mpFastRampError: false,
    userOnsetInputC: '',
    userClearInputC: '',
    userPurityVerdict: null,
    submitted: false,
  };
}

/**
 * Computes physical product outcome from every real step/error the student performed.
 * Returns dry mass (g), wet/measured mass (g), residual Salicylic acid impurity fraction (0..1),
 * FeCl₃ color hex, and true melting range [onsetC, clearC].
 */
export function computeProductOutcome(state: AspirinState): {
  stoich: StoichiometryResult;
  trueDryYieldG: number;
  measuredProductMassG: number; // inflated if wet / undried!
  truePctYield: number;
  measuredPctYield: number;
  residualImpurityFrac: number; // 0.02 = very pure; >0.25 = impure violet FeCl₃
  fecl3Hex: string;
  crudeFecl3Hex: string;
  trueOnsetC: number;
  trueClearC: number;
  observedOnsetC: number; // includes fast-ramp thermal lag!
  observedClearC: number;
  expectedVerdict: AspirinPurityVerdict;
} {
  const effectiveSaG = state.saBoatMassG > 0 ? state.saBoatMassG : state.targetSaG;
  const effectiveAaMl = state.aaVolumeMl > 0 ? state.aaVolumeMl : ASPIRIN_CONSTANTS.targetAaMl;
  const stoich = computeAspirinStoichiometry(effectiveSaG, effectiveAaMl);

  // Yield efficiency starts from realistic recrystallized baseline (~75–80%)
  let yieldFactor = state.seedYieldFactor;
  let impurity = 0.02 + state.seedImpurityOffset;

  // Catalyst check
  if (state.catalystDrops < 2) {
    yieldFactor *= 0.22;
    impurity += 0.65;
  } else if (state.catalystDrops < 4) {
    yieldFactor *= 0.68;
    impurity += 0.24;
  }

  // Bath temperature & time kinetics
  if (state.overheatedHydrolysis || state.bathTempC > 92) {
    yieldFactor *= 0.64;
    impurity += 0.32; // thermal hydrolysis back to Salicylic acid!
  } else if (state.reactionTimeMin > 0 && state.reactionTimeMin < 10) {
    yieldFactor *= 0.62;
    impurity += 0.28;
  } else if (state.bathTempC > 25 && state.bathTempC < 60) {
    yieldFactor *= 0.58;
    impurity += 0.30;
  }

  // Dry / unseated filter paper leak
  if (state.paperDryLeakError) {
    yieldFactor *= 0.78;
  }

  // CRITICAL TRAP: Washing Aspirin cake with HOT water (~70 °C) dissolves crystals!
  if (state.hotWashMl > 0 || state.hotWaterWashError) {
    const washLoss = Math.min(0.62, 0.28 + state.hotWashMl * 0.035);
    yieldFactor *= 1 - washLoss;
  }

  // Excess Ethanol during recrystallization keeps Aspirin dissolved
  if (state.ethanolMl > 10.5) {
    yieldFactor *= Math.max(0.55, 1 - (state.ethanolMl - 10) * 0.045);
  }

  // Shock-chilling straight on ice traps impurities inside amorphous clumps
  if (state.shockChilledError) {
    impurity += 0.20;
  }

  // Oven overheating (> 100 °C) degrades / melts Aspirin
  if (state.ovenOverheatedError || state.ovenTempC > 100) {
    yieldFactor *= 0.72;
    impurity += 0.35;
  }

  const clampedImpurity = Math.max(0.01, Math.min(0.95, impurity));
  const trueDryYieldG = Number(Math.max(0.05, stoich.theoreticalYieldG * Math.max(0.08, yieldFactor)).toFixed(3));

  // Un-dried / wet product inflates measured mass (classic false % yield > 100% trap!)
  const isWet = state.productIsWetError || (state.recrystFiltered && state.ovenDriedMinutes < 6);
  const measuredProductMassG = Number(
    (isWet ? Math.max(trueDryYieldG * 1.48, stoich.theoreticalYieldG * 1.07) : trueDryYieldG).toFixed(3)
  );

  const truePctYield = computePercentYield(trueDryYieldG, stoich.theoreticalYieldG);
  const measuredPctYield = computePercentYield(measuredProductMassG, stoich.theoreticalYieldG);

  // FeCl₃ colorimetric shift (pale yellow -> muted rose -> deep violet!)
  const interpolateFeCl3 = (imp: number): string => {
    if (imp < 0.08) return '#EAB308'; // Pale golden yellow — negative / pure!
    if (imp < 0.18) return '#C084FC'; // Light lavender-violet — trace phenolic -OH
    if (imp < 0.35) return '#9333EA'; // Medium violet — impure!
    return '#581C87'; // Deep purple — strong Salicylic acid!
  };
  const fecl3Hex = interpolateFeCl3(clampedImpurity);
  const crudeFecl3Hex = interpolateFeCl3(Math.min(0.95, clampedImpurity + 0.34));

  // Melting-point depression & broadening physics
  const depressionC = clampedImpurity * 24 + (isWet ? 6.5 : 0);
  const broadeningC = 1.0 + clampedImpurity * 18 + (isWet ? 4.0 : 0);
  const trueClearC = Number(Math.max(116, ASPIRIN_CONSTANTS.pureAspirinMpHighC - depressionC * 0.45).toFixed(1));
  const trueOnsetC = Number(Math.max(110, trueClearC - broadeningC).toFixed(1));

  // Fast ramp thermal lag (> 5 °C/min reads artificially high/broad!)
  const lagC =
    state.mpFastRampError || state.mpRampRateCPerMin > ASPIRIN_CONSTANTS.fastRampThresholdCPerMin
      ? Math.min(9.5, (state.mpRampRateCPerMin - 2.0) * 1.15)
      : 0;
  const observedOnsetC = Number((trueOnsetC + lagC * 0.6).toFixed(1));
  const observedClearC = Number((trueClearC + lagC).toFixed(1));

  const expectedVerdict: AspirinPurityVerdict =
    clampedImpurity < 0.1 && !isWet
      ? 'pure'
      : clampedImpurity < 0.38
      ? 'impure_recryst'
      : 'failed_hydrolyzed';

  return {
    stoich,
    trueDryYieldG,
    measuredProductMassG,
    truePctYield,
    measuredPctYield,
    residualImpurityFrac: Number(clampedImpurity.toFixed(3)),
    fecl3Hex,
    crudeFecl3Hex,
    trueOnsetC,
    trueClearC,
    observedOnsetC,
    observedClearC,
    expectedVerdict,
  };
}

export type AspirinTrapCode =
  | 'SAFETY_PPE_MISSING'
  | 'SKIPPED_TARE'
  | 'MISSING_CATALYST'
  | 'AA_LEFT_OPEN'
  | 'INCOMPLETE_HEATING'
  | 'OVERHEATED_HYDROLYSIS'
  | 'EXOTHERMIC_SPUTTER'
  | 'DRY_FILTER_PAPER'
  | 'HOT_WATER_WASH'
  | 'VACUUM_SUCK_BACK'
  | 'SHOCK_CHILL_RECRYST'
  | 'OVEN_OVERHEAT_OR_WET'
  | 'FAST_MP_RAMP';

export interface AspirinAutopsyIssue {
  code: AspirinTrapCode;
  severity: 'critical' | 'major' | 'minor';
  penalty: number;
  title: { ar: string; en: string };
  consequence: { ar: string; en: string };
  fix: { ar: string; en: string };
}

export interface AspirinEvaluationResult {
  score: number;
  maxScore: 100;
  passed: boolean;
  outcome: ReturnType<typeof computeProductOutcome>;
  limitingOk: boolean;
  theoYieldOk: boolean;
  pctYieldOk: boolean;
  verdictOk: boolean;
  issues: AspirinAutopsyIssue[];
  stageBreakdown: {
    react: number;
    filter: number;
    recryst: number;
    purity: number;
    mp: number;
  };
}

/** Full synthesis run grading & Error Autopsy generator */
export function evaluateAspirinRun(state: AspirinState): AspirinEvaluationResult {
  const outcome = computeProductOutcome(state);
  const issues: AspirinAutopsyIssue[] = [];

  let reactScore = 25;
  let filterScore = 20;
  let recrystScore = 20;
  let purityScore = 20;
  let mpScore = 15;

  if (!state.glovesOn || !state.gogglesOn || !state.sashSafe) {
    reactScore -= 4;
    issues.push({
      code: 'SAFETY_PPE_MISSING',
      severity: 'minor',
      penalty: 4,
      title: { ar: 'نقص معدات الوقاية أو زجاج الخزانة', en: 'Missing PPE or unsafe fume-hood sash' },
      consequence: {
        ar: 'مخاطرة بالتعرض لأبخرة أنهيدريد الأسيتيك المهيّجة وحمض الفوسفوريك المركز.',
        en: 'Risk of exposure to corrosive 85% H₃PO₄ and lachrymatory acetic anhydride vapors.',
      },
      fix: {
        ar: 'ارتدِ القفازات والنظارات الواقية وأبقِ زجاج خزانة الأبخرة في الوضع الآمن قبل العمل.',
        en: 'Always wear gloves, goggles, and keep the fume-hood sash lowered before handling reagents.',
      },
    });
  }

  if (state.saSkippedTareError || state.finalSkippedTareError) {
    reactScore -= 7;
    issues.push({
      code: 'SKIPPED_TARE',
      severity: 'major',
      penalty: 7,
      title: { ar: 'تخطّي تصفير الميزان (TARE) قبل الوزن', en: 'Skipped TARE on analytical balance' },
      consequence: {
        ar: `أُضيف وزن طبق الوزن (+${ASPIRIN_CONSTANTS.boatTareMassG.toFixed(3)} g) خطأً إلى القراءة.`,
        en: `Weigh boat mass (+${ASPIRIN_CONSTANTS.boatTareMassG.toFixed(3)} g) biased the recorded sample mass.`,
      },
      fix: {
        ar: 'اضغط مفتاح TARE الفيزيائي بعد وضع طبق الوزن الفارغ وقبل إضافة البلورات.',
        en: 'Press the hardware TARE button with the empty weigh boat seated before scooping powder.',
      },
    });
  }

  if (state.catalystDrops < 2) {
    reactScore -= 10;
    issues.push({
      code: 'MISSING_CATALYST',
      severity: 'critical',
      penalty: 10,
      title: { ar: 'عدم إضافة حفّاز حمض الفوسفوريك 85% H₃PO₄', en: 'Missing 85% H₃PO₄ acid catalyst' },
      consequence: {
        ar: 'انخفض المردود بشكل حاد وبقي حمض الساليسيليك غير متفاعل (لون بنفسجي غامق في FeCl₃).',
        en: 'Reaction stalled with negligible yield and deep violet FeCl₃ result from unreacted salicylic acid.',
      },
      fix: {
        ar: 'أضف 5 قطرات من حمض الفوسفوريك المركز 85% H₃PO₄ لتنشيط انهيدريد الأسيتيك.',
        en: 'Add 5 drops of concentrated 85% H₃PO₄ to catalyze acetylation cleanly.',
      },
    });
  }

  if (state.aaLeftOpenVaporError) {
    reactScore -= 3;
    issues.push({
      code: 'AA_LEFT_OPEN',
      severity: 'minor',
      penalty: 3,
      title: { ar: 'ترك قنينة أنهيدريد الأسيتيك مفتوحة', en: 'Acetic anhydride bottle left uncapped' },
      consequence: {
        ar: 'تسرّبت أبخرة مهيّجة للعينين وتحلّل الكاشف برطوبة الجو.',
        en: 'Lachrymatory vapors escaped and atmospheric moisture began hydrolyzing the reagent.',
      },
      fix: {
        ar: 'أعد إغلاق غطاء قنينة أنهيدريد الأسيتيك فوراً بعد السكب داخل خزانة الأبخرة.',
        en: 'Recap acetic anhydride immediately after pouring inside the fume hood.',
      },
    });
  }

  if (state.overheatedHydrolysis || state.bathTempC > 92) {
    reactScore -= 8;
    issues.push({
      code: 'OVERHEATED_HYDROLYSIS',
      severity: 'major',
      penalty: 8,
      title: { ar: 'فرط التسخين في حمام الماء (> 92 °C)', en: 'Overheated water bath (> 92 °C)' },
      consequence: {
        ar: 'أدى فرط الحرارة إلى تحلّل الأسبرين عكسياً لحمض الساليسيليك وتغير اللون.',
        en: 'Thermal hydrolysis regenerated salicylic acid impurity and lowered product purity.',
      },
      fix: {
        ar: 'اضبط القرص الدوار لحمام الماء بين 70–85 °C لمدة 15 دقيقة فقط.',
        en: 'Hold the rotary water-bath dial steadily between 70–85 °C for 15 minutes.',
      },
    });
  } else if (state.incompleteHeatError || (state.reactionTimeMin > 0 && state.reactionTimeMin < 10)) {
    reactScore -= 6;
    issues.push({
      code: 'INCOMPLETE_HEATING',
      severity: 'major',
      penalty: 6,
      title: { ar: 'تسخين غير مكتمل أو درجة حرارة منخفضة', en: 'Incomplete heating time or temperature' },
      consequence: {
        ar: 'لم يكتمل تحويل حمض الساليسيليك إلى أسبرين فانخفض المردود وازدادت الشائبة.',
        en: 'Incomplete acetylation left unreacted salicylic acid, lowering yield and purity.',
      },
      fix: {
        ar: 'سخّن عند 70–85 °C لمدة 15 دقيقة كاملة مع التحريك اللطيف.',
        en: 'Heat at 70–85 °C for a full 15 minutes with gentle swirling.',
      },
    });
  }

  if (state.quenchSputterError) {
    filterScore -= 3;
    issues.push({
      code: 'EXOTHERMIC_SPUTTER',
      severity: 'minor',
      penalty: 3,
      title: { ar: 'إضافة ماء الإخماد بسرعة زائدة', en: 'Quench water added too rapidly' },
      consequence: {
        ar: 'سبّب التفاعل الطارد للحرارة تطاير بخار ورذاذ حامضي خفيف.',
        en: 'Rapid exothermic hydrolysis of excess anhydride sputtered warm acidic vapor.',
      },
      fix: {
        ar: 'أضف 2.0 mL من الماء المقطر البارد ببطء شديد وبالتقطير التدريجي داخل الخزانة.',
        en: 'Add 2.0 mL cold DI water dropwise and slowly inside the fume hood.',
      },
    });
  }

  if (state.paperDryLeakError) {
    filterScore -= 5;
    issues.push({
      code: 'DRY_FILTER_PAPER',
      severity: 'minor',
      penalty: 5,
      title: { ar: 'ورقة ترشيح بوشنر جافة أو غير محكمة', en: 'Dry unsealed Büchner filter paper' },
      consequence: {
        ar: 'تسرّب جزء من البلورات الدقيقة أسفل الورقة إلى الرشاحة.',
        en: 'Fine crystals slipped underneath the dry paper edge into the filtrate.',
      },
      fix: {
        ar: 'بلّل ورقة الترشيح بقطرات ماء بارد لإحكام التصاقها قبل سكب المعلّق.',
        en: 'Moisten the seated filter paper with cold DI water before vacuum filtration.',
      },
    });
  }

  if (state.hotWaterWashError || state.hotWashMl > 0) {
    filterScore -= 12;
    issues.push({
      code: 'HOT_WATER_WASH',
      severity: 'critical',
      penalty: 12,
      title: { ar: 'غسل بلورات الأسبرين بالماء الساخن (~70 °C)', en: 'Aspirin cake washed with HOT water (~70 °C)' },
      consequence: {
        ar: 'ذاب جزء كبير من الأسبرين عبر قمع بوشنر مما هوى بالمردود النهائي بشدة!',
        en: 'Hot water dissolved recrystallized aspirin straight through the Büchner funnel, slashing yield!',
      },
      fix: {
        ar: 'اغسل الكعكة حصراً بـ 2 × 5 mL ماء مقطر مثلّج (0–4 °C).',
        en: 'Rinse the filter cake strictly with 2 × 5 mL ICE-COLD DI water (0–4 °C).',
      },
    });
  }

  if (state.vacuumSuckBackError) {
    filterScore -= 4;
    issues.push({
      code: 'VACUUM_SUCK_BACK',
      severity: 'minor',
      penalty: 4,
      title: { ar: 'إطفاء الشفط قبل فصل خرطوم التفريغ', en: 'Vacuum turned off before venting hose' },
      consequence: {
        ar: 'خطر ارتداد الماء العكسي (Suck-back) إلى دورق الرشاحة.',
        en: 'Water back-flow / suck-back risk into the vacuum flask.',
      },
      fix: {
        ar: 'افصل خرطوم الذراع الجانبي أو افتح صمام التنفيس قبل إطفاء المضخة.',
        en: 'Disconnect the side-arm vacuum hose or vent the trap before switching off vacuum.',
      },
    });
  }

  if (state.shockChilledError) {
    recrystScore -= 6;
    issues.push({
      code: 'SHOCK_CHILL_RECRYST',
      severity: 'major',
      penalty: 6,
      title: { ar: 'التبريد الصادم بالثلج مباشرة', en: 'Shock-chilling directly in ice bath' },
      consequence: {
        ar: 'أدى الترسيب السريع إلى احتجاز الشوائب داخل كتل غير متبلورة.',
        en: 'Rapid precipitation occluded salicylic acid impurities inside amorphous clumps.',
      },
      fix: {
        ar: 'دع المحلول يبرد ببطء إلى حرارة الغرفة لتكوين إبر بلورية نقية قبل حمام الثلج.',
        en: 'Cool slowly to room temperature for clean needle nucleation before ice chilling.',
      },
    });
  }

  if (state.ovenOverheatedError || state.ovenTempC > 100 || state.productIsWetError) {
    recrystScore -= state.productIsWetError ? 8 : 9;
    issues.push({
      code: 'OVEN_OVERHEAT_OR_WET',
      severity: 'major',
      penalty: state.productIsWetError ? 8 : 9,
      title: {
        ar: state.productIsWetError
          ? 'تخطّي التجفيف — ناتج رطب (> 100% مردود زائف!)'
          : 'فرط حرارة فرن التجفيف (> 100 °C)',
        en: state.productIsWetError
          ? 'Skipped drying — wet crystals (false > 100% yield!)'
          : 'Drying oven overheated (> 100 °C)',
      },
      consequence: {
        ar: state.productIsWetError
          ? 'تسببت الرطوبة المتبقية في تضخيم الكتلة (> 100%) وخفض نقطة الانصهار.'
          : 'تسببت الحرارة الزائدة في تليين/تحلّل البلورات النقية.',
        en: state.productIsWetError
          ? 'Trapped moisture inflated weighed mass (false > 100% yield) and depressed M.P.'
          : 'Excess oven heat melted and partially decomposed pure aspirin needles.',
      },
      fix: {
        ar: 'جفّف البلورات بين 50–60 °C (أو في مجفّف زجاجي) حتى ثبات الكتلة تماماً.',
        en: 'Dry pure filter cake gently at 50–60 °C (or in a desiccator) to constant mass.',
      },
    });
  }

  if (state.mpFastRampError || state.mpRampRateCPerMin > ASPIRIN_CONSTANTS.fastRampThresholdCPerMin) {
    mpScore -= 6;
    issues.push({
      code: 'FAST_MP_RAMP',
      severity: 'major',
      penalty: 6,
      title: { ar: 'معدل تسخين سريع جداً في جهاز الانصهار (> 5 °C/min)', en: 'Melting-point heating rate too fast (> 5 °C/min)' },
      consequence: {
        ar: 'حدث تأخّر حراري (Thermal Lag) فأعطى الجهاز قراءة انصهار أعلى وأعرض من الحقيقة.',
        en: 'Thermal lag pushed apparent onset/clear temperatures artificially high and broad.',
      },
      fix: {
        ar: 'اضبط الرفع السريع حتى ~115 °C ثم خفّض المعدل إلى 1–2 °C/min حول نقطة الانصهار.',
        en: 'Pre-heat quickly to ~115 °C, then slow the dial to 1–2 °C/min through melting.',
      },
    });
  }

  // Quantitative Stage 4 checks
  const limitingOk = state.userLimitingChoice === outcome.stoich.limitingReagent;
  if (!limitingOk) purityScore -= 5;

  const parsedTheo = parseFloat(state.userTheoYieldInput);
  const theoYieldOk =
    Number.isFinite(parsedTheo) && Math.abs(parsedTheo - outcome.stoich.theoreticalYieldG) <= 0.15;
  if (!theoYieldOk) purityScore -= 5;

  const parsedPct = parseFloat(state.userPctYieldInput);
  const pctYieldOk =
    Number.isFinite(parsedPct) && Math.abs(parsedPct - outcome.measuredPctYield) <= 4.5;
  if (!pctYieldOk) purityScore -= 5;

  // Stage 5 purity verdict check
  const verdictOk = state.userPurityVerdict === outcome.expectedVerdict;
  if (!verdictOk) mpScore -= 5;

  const stageBreakdown = {
    react: Math.max(0, Math.min(25, reactScore)),
    filter: Math.max(0, Math.min(20, filterScore)),
    recryst: Math.max(0, Math.min(20, recrystScore)),
    purity: Math.max(0, Math.min(20, purityScore)),
    mp: Math.max(0, Math.min(15, mpScore)),
  };

  const score =
    stageBreakdown.react +
    stageBreakdown.filter +
    stageBreakdown.recryst +
    stageBreakdown.purity +
    stageBreakdown.mp;

  const hasCritical = issues.some((i) => i.code === 'MISSING_CATALYST' || i.code === 'HOT_WATER_WASH');

  return {
    score,
    maxScore: 100,
    passed: score >= 70 && !hasCritical,
    outcome,
    limitingOk,
    theoYieldOk,
    pctYieldOk,
    verdictOk,
    issues,
    stageBreakdown,
  };
}

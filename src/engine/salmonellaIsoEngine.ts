import { LocalizedText } from '../types/lab';

export type SalmonellaMatrixId = 'raw-poultry' | 'milk-powder' | 'egg-product';
export type SalmonellaProfileId =
  | 'salmonella-positive'
  | 'coliform-ecoli'
  | 'proteus-mimic';
export type SalmonellaSceneId = 'setup' | 1 | 2 | 3;
export type XldMorphologyChoice = 'red-black' | 'yellow-colonies' | 'no-typical';
export type SalmonellaVerdictChoice = 'absent-pass' | 'detected-fail';
export type LoopThermalStatus = 'cold' | 'red-hot' | 'cooled-sterile' | 'loaded';

export const SALMONELLA_XP_REWARD = 560;
export const TARGET_SAMPLE_WEIGHT_G = 25.0;
export const WEIGHT_TOLERANCE_G = 0.5;
export const BPW_VOLUME_ML = 225;

export interface SalmonellaMatrixSpec {
  id: SalmonellaMatrixId;
  badge: LocalizedText;
  title: LocalizedText;
  subtitle: LocalizedText;
  sampleColor: string;
  sampleGranuleColor: string;
  riskNote: LocalizedText;
}

export const SALMONELLA_MATRICES: Record<SalmonellaMatrixId, SalmonellaMatrixSpec> = {
  'raw-poultry': {
    id: 'raw-poultry',
    badge: { ar: 'دواجن ولحوم نيئة', en: 'Raw Poultry / Meat' },
    title: { ar: 'عينة دواجن / لحوم نيئة (25 g)', en: 'Raw Poultry / Meat Sample (25 g)' },
    subtitle: {
      ar: 'مصفوفة عالية الفلورا المرافقة — تتطلب انتقائية مزدوجة بوسطي RVS و MKTTn',
      en: 'High competing flora matrix — requires dual RVS + MKTTn selective enrichment',
    },
    sampleColor: '#f5b8a8',
    sampleGranuleColor: '#d97762',
    riskNote: {
      ar: 'معيار السلامة الغذائية الصارم: غياب السالمونيلا في 25 غرام (n = 5, c = 0)',
      en: 'Strict food safety criterion: Salmonella Absent in 25 g (n = 5, c = 0)',
    },
  },
  'milk-powder': {
    id: 'milk-powder',
    badge: { ar: 'حليب مجفف وألبان', en: 'Milk Powder / Dairy' },
    title: { ar: 'عينة حليب مجفف / ألبان (25 g)', en: 'Milk Powder / Dairy Sample (25 g)' },
    subtitle: {
      ar: 'خلايا السالمونيلا المجهدة حرارياً وجفافياً تحتاج إنعاشاً غير انتقائي في BPW لمدة 18 ساعة',
      en: 'Desiccated, sub-lethally injured Salmonella cells require 18 h BPW resuscitation',
    },
    sampleColor: '#fef9c3',
    sampleGranuleColor: '#eab308',
    riskNote: {
      ar: 'حساس للغاية في حليب الأطفال ومنتجات الألبان المجففة — قاعدة الغياب التام في 25 g',
      en: 'Critical for infant formula & dried dairy — zero-tolerance Absent in 25 g',
    },
  },
  'egg-product': {
    id: 'egg-product',
    badge: { ar: 'منتجات البيض', en: 'Egg Product' },
    title: { ar: 'عينة منتجات البيض (25 g)', en: 'Egg Product Sample (25 g)' },
    subtitle: {
      ar: 'مصفوفة غنية بالبروتينات — تتطلب تجانساً كاملاً بنسبة 1:10 مع ماء الببتون المنظم BPW',
      en: 'Protein-rich matrix — requires thorough 1:10 homogenization in Buffered Peptone Water',
    },
    sampleColor: '#fde047',
    sampleGranuleColor: '#ca8a04',
    riskNote: {
      ar: 'السالمونيلا الملهبة للأمعاء خطر رئيسي في البيض ومنتجاته — الغياب التام في 25 g إلزامي',
      en: 'Salmonella enterica is a primary hazard in egg products — Absent in 25 g mandatory',
    },
  },
};

export interface BiochemicalConfirmationProfile {
  tsi: {
    code: string;
    slantColor: string;
    buttColor: string;
    hasBlackH2S: boolean;
    hasGas: boolean;
    label: LocalizedText;
  };
  urea: {
    positive: boolean;
    color: string;
    label: LocalizedText;
  };
  ldc: {
    positive: boolean;
    color: string;
    label: LocalizedText;
  };
}

export interface SalmonellaProfileSpec {
  id: SalmonellaProfileId;
  organismName: string;
  atccRef: string;
  expectedMorphologies: XldMorphologyChoice[];
  primaryMorphology: XldMorphologyChoice;
  expectedVerdict: SalmonellaVerdictChoice;
  requiresConfirmation: boolean;
  xldSummary: LocalizedText;
  confirmation: BiochemicalConfirmationProfile;
  debriefSummary: LocalizedText;
}

export const SALMONELLA_PROFILES: Record<SalmonellaProfileId, SalmonellaProfileSpec> = {
  'salmonella-positive': {
    id: 'salmonella-positive',
    organismName: 'Salmonella enterica',
    atccRef: 'ATCC 14028',
    expectedMorphologies: ['red-black'],
    primaryMorphology: 'red-black',
    expectedVerdict: 'detected-fail',
    requiresConfirmation: true,
    xldSummary: {
      ar: 'مستعمرات حمراء/وردية شفافة بمركز أسود لامع مميز (نَزع كربوكسيل اللايسين + ترسيب H₂S)',
      en: 'Smooth translucent red/pink colonies with distinct shiny jet-black centers (Lysine decarboxylation + H₂S)',
    },
    confirmation: {
      tsi: {
        code: 'K/A, H₂S +',
        slantColor: '#dc2626',
        buttColor: '#facc15',
        hasBlackH2S: true,
        hasGas: true,
        label: { ar: 'سطح قلوي أحمر / قعر حمضي أصفر + راسب H₂S أسود', en: 'Red Alkaline Slant / Yellow Acid Butt + Black H₂S' },
      },
      urea: {
        positive: false,
        color: '#facc15',
        label: { ar: 'سالب (−) أصفر — لا يُحلّل اليوريا', en: 'Negative (−) Yellow — Urease negative' },
      },
      ldc: {
        positive: true,
        color: '#7e22ce',
        label: { ar: 'موجب (+) بنفسجي — نزع كربوكسيل اللايسين', en: 'Positive (+) Purple — Lysine decarboxylase positive' },
      },
    },
    debriefSummary: {
      ar: 'تأكّد وجود Salmonella enterica (ATCC 14028) في 25 g: خمّرت الزيلوز ثم رفعت الـ pH بنزع كربوكسيل اللايسين فأعادت اللون الأحمر على XLD مع مركز أسود لامع (FeS)، وتطابقت مع TSI (K/A, H₂S+) و Urea (−) و LDC (+). القرار الإلزامي: رفض وسحب الدُفعة.',
      en: 'Confirmed Salmonella enterica (ATCC 14028) in 25 g: fermented xylose then reverted XLD alkaline red via lysine decarboxylation with shiny black FeS centers, confirmed by TSI (K/A, H₂S+), Urea (−), and LDC (+). Mandatory ISO 6579-1 disposition: FAIL / RECALL.',
    },
  },
  'coliform-ecoli': {
    id: 'coliform-ecoli',
    organismName: 'Escherichia coli',
    atccRef: 'ATCC 8739',
    expectedMorphologies: ['yellow-colonies'],
    primaryMorphology: 'yellow-colonies',
    expectedVerdict: 'absent-pass',
    requiresConfirmation: false,
    xldSummary: {
      ar: 'مستعمرات صفراء معتمة محاطة بهالة صفراء في الآغار (تخمير شديد لللاكتوز والسكروز والزيلوز دون H₂S)',
      en: 'Opaque yellow colonies with a bright yellow agar zone (strong lactose/sucrose/xylose acid, no H₂S)',
    },
    confirmation: {
      tsi: {
        code: 'A/A, Gas +, H₂S −',
        slantColor: '#facc15',
        buttColor: '#eab308',
        hasBlackH2S: false,
        hasGas: true,
        label: { ar: 'سطح أصفر / قعر أصفر + غاز، بدون H₂S', en: 'Yellow Slant / Yellow Butt + Gas, H₂S negative' },
      },
      urea: {
        positive: false,
        color: '#facc15',
        label: { ar: 'سالب (−) أصفر', en: 'Negative (−) Yellow' },
      },
      ldc: {
        positive: true,
        color: '#7e22ce',
        label: { ar: 'موجب (+) بنفسجي', en: 'Positive (+) Purple' },
      },
    },
    debriefSummary: {
      ar: 'السالمونيلا غائبة في 25 g (مطابق): ظهرت فلورا قولونية (E. coli ATCC 8739) بمستعمرات صفراء وهالة صفراء على XLD نتيجة تخمير اللاكتوز والسكروز الحمضي المستمر دون إنتاج H₂S، ولا توجد أي مستعمرات نموذجية للسالمونيلا.',
      en: 'Salmonella Absent in 25 g (PASS): background coliform flora (E. coli ATCC 8739) produced opaque yellow colonies with a yellow zone on XLD from continuous lactose/sucrose acid production without H₂S. No typical Salmonella detected.',
    },
  },
  'proteus-mimic': {
    id: 'proteus-mimic',
    organismName: 'Proteus mirabilis',
    atccRef: 'H₂S+ Competitor',
    expectedMorphologies: ['red-black', 'no-typical'],
    primaryMorphology: 'red-black',
    expectedVerdict: 'absent-pass',
    requiresConfirmation: true,
    xldSummary: {
      ar: 'مستعمرات صفراء إلى محمرّة بمركز أسود خفيف مشتبه به على XLD — تُستبعد بالتأكيد الكيميائي الحيوي',
      en: 'Yellowish-to-reddish colonies with slight black centers mimicking Salmonella on XLD — ruled out biochemically',
    },
    confirmation: {
      tsi: {
        code: 'K/A, H₂S +',
        slantColor: '#dc2626',
        buttColor: '#facc15',
        hasBlackH2S: true,
        hasGas: true,
        label: { ar: 'مشابه للسالمونيلا على TSI (K/A, H₂S+) — انتبه لاختبار اليوريا!', en: 'Mimics Salmonella on TSI (K/A, H₂S+) — check Urea!' },
      },
      urea: {
        positive: true,
        color: '#ec4899',
        label: { ar: 'موجب (+) وردي فاقع/أرجواني — يُثبت Proteus ويستبعد السالمونيلا!', en: 'Positive (+) Bright Magenta — rules OUT Salmonella (Proteus)!' },
      },
      ldc: {
        positive: false,
        color: '#facc15',
        label: { ar: 'سالب (−) أصفر — لا ينزع كربوكسيل اللايسين', en: 'Negative (−) Yellow — Lysine decarboxylase negative' },
      },
    },
    debriefSummary: {
      ar: 'أحسنت! استُبعدت النتيجة الإيجابية الكاذبة (Proteus mirabilis): رغم إنتاج H₂S ومظهره المشتبه على XLD و TSI، فإن تفاعل اليوريا الموجب الفاقع (Urea +) وسلبية اللايسين (LDC −) يثبتان أنها بكتيريا Proteus وليست السالمونيلا — العينة مطابقة (غياب في 25 g).',
      en: 'Excellent catch! False-positive mimic (Proteus mirabilis) ruled out: despite H₂S blackening on XLD and TSI, bright magenta Urease (+) and negative LDC (−) conclusively exclude Salmonella — Batch PASS (Absent in 25 g).',
    },
  },
};

export interface SalmonellaViolation {
  code: string;
  points: number;
  label: LocalizedText;
}

export interface SalmonellaState {
  scene: SalmonellaSceneId;
  matrixId: SalmonellaMatrixId;
  profileId: SalmonellaProfileId;

  // Scene 1: Non-Selective Pre-Enrichment (25 g + 225 mL BPW @ 37 °C)
  bagOnBalance: boolean;
  balanceTared: boolean;
  sampleWeightGrams: number;
  weightConfirmed: boolean;
  homogenizePct: number;
  homogenized: boolean;
  bpwIncubated: boolean;

  // Scene 2: Dual Selective Enrichment (0.1 mL -> RVS @ 41.5 °C & 1.0 mL -> MKTTn @ 37 °C)
  pipetteVolumeMl: 0.1 | 1.0;
  tipAttached: boolean;
  tipContaminated: boolean;
  pipetteLoadedMl: 0 | 0.1 | 1.0;
  rvsInoculated: boolean;
  mkttnInoculated: boolean;
  mkttnSwirlPct: number;
  mkttnSwirled: boolean;
  rvsInIncubator: boolean;
  mkttnInIncubator: boolean;
  rvsIncubatedTempC?: 41.5 | 37;
  mkttnIncubatedTempC?: 41.5 | 37;
  selectiveIncubated: boolean;
  examOutOfRangeWeight?: boolean;

  // Scene 3: XLD Agar Streaking, Magnified Inspector, Confirmation Strip & Verdict
  burnerLit: boolean;
  loopStatus: LoopThermalStatus;
  loopSource: 'none' | 'rvs' | 'mkttn';
  xldStreakPct: number;
  xldStreaked: boolean;
  xldIncubated: boolean;
  plateInspected: boolean;
  confirmationRun: boolean;
  selectedMorphology: XldMorphologyChoice | null;
  selectedVerdict: SalmonellaVerdictChoice | null;
  submitted: boolean;

  // Violations
  violations: SalmonellaViolation[];
}

export interface SalmonellaEvaluation {
  score: number;
  passed: boolean;
  morphologyCorrect: boolean;
  verdictCorrect: boolean;
  confirmationChecked: boolean;
  expectedMorphology: XldMorphologyChoice;
  expectedVerdict: SalmonellaVerdictChoice;
  penalties: SalmonellaViolation[];
}

export interface XldColonyDot {
  id: string;
  /** Normalized plate coordinate (-0.78..0.78) */
  nx: number;
  ny: number;
  radiusPx: number;
  quadrant: 1 | 2 | 3 | 4;
  kind: 'salmonella' | 'coliform' | 'proteus';
}

export function pickRandomSalmonellaProfile(rng = Math.random): SalmonellaProfileId {
  const list: SalmonellaProfileId[] = [
    'salmonella-positive',
    'coliform-ecoli',
    'proteus-mimic',
  ];
  const idx = Math.floor(rng() * list.length) % list.length;
  return list[idx];
}

export function parseMatrixOverride(raw: string | null): SalmonellaMatrixId | null {
  if (raw === 'raw-poultry' || raw === 'milk-powder' || raw === 'egg-product') {
    return raw;
  }
  return null;
}

export function parseProfileOverride(raw: string | null): SalmonellaProfileId | null {
  if (
    raw === 'salmonella-positive' ||
    raw === 'coliform-ecoli' ||
    raw === 'proteus-mimic'
  ) {
    return raw;
  }
  return null;
}

export function parseSceneOverride(raw: string | null): SalmonellaSceneId | null {
  if (raw === '1') return 1;
  if (raw === '2') return 2;
  if (raw === '3') return 3;
  if (raw === 'setup') return 'setup';
  return null;
}

export function createInitialSalmonellaState(
  matrixId: SalmonellaMatrixId = 'raw-poultry',
  scene: SalmonellaSceneId = 'setup',
  profileOverride?: SalmonellaProfileId | null
): SalmonellaState {
  const profileId = profileOverride ?? pickRandomSalmonellaProfile();
  const base: SalmonellaState = {
    scene,
    matrixId,
    profileId,

    bagOnBalance: false,
    balanceTared: false,
    sampleWeightGrams: 0,
    weightConfirmed: false,
    homogenizePct: 0,
    homogenized: false,
    bpwIncubated: false,

    pipetteVolumeMl: 0.1,
    tipAttached: false,
    tipContaminated: false,
    pipetteLoadedMl: 0,
    rvsInoculated: false,
    mkttnInoculated: false,
    mkttnSwirlPct: 0,
    mkttnSwirled: false,
    rvsInIncubator: false,
    mkttnInIncubator: false,
    selectiveIncubated: false,

    burnerLit: false,
    loopStatus: 'cold',
    loopSource: 'none',
    xldStreakPct: 0,
    xldStreaked: false,
    xldIncubated: false,
    plateInspected: false,
    confirmationRun: false,
    selectedMorphology: null,
    selectedVerdict: null,
    submitted: false,

    violations: [],
  };

  if (scene === 2) {
    return {
      ...base,
      bagOnBalance: true,
      balanceTared: true,
      sampleWeightGrams: 25.0,
      weightConfirmed: true,
      homogenizePct: 100,
      homogenized: true,
      bpwIncubated: true,
    };
  }
  if (scene === 3) {
    return {
      ...base,
      bagOnBalance: true,
      balanceTared: true,
      sampleWeightGrams: 25.0,
      weightConfirmed: true,
      homogenizePct: 100,
      homogenized: true,
      bpwIncubated: true,
      rvsInoculated: true,
      mkttnInoculated: true,
      mkttnSwirlPct: 100,
      mkttnSwirled: true,
      rvsInIncubator: true,
      mkttnInIncubator: true,
      selectiveIncubated: true,
    };
  }
  return base;
}

function addViolationOnce(
  violations: SalmonellaViolation[],
  v: SalmonellaViolation
): SalmonellaViolation[] {
  if (violations.some((item) => item.code === v.code)) return violations;
  return [...violations, v];
}

export function startSalmonellaRun(
  matrixId: SalmonellaMatrixId,
  profileOverride?: SalmonellaProfileId | null
): SalmonellaState {
  return createInitialSalmonellaState(matrixId, 1, profileOverride);
}

// ============================================================================
// SCENE 1 — NON-SELECTIVE PRE-ENRICHMENT (25 g + 225 mL BPW @ 37 °C)
// ============================================================================

export function placeBpwBagOnBalance(state: SalmonellaState): {
  next: SalmonellaState;
  changed: boolean;
} {
  if (state.bagOnBalance) return { next: state, changed: false };
  return {
    next: { ...state, bagOnBalance: true },
    changed: true,
  };
}

export function tareAnalyticalBalance(state: SalmonellaState): {
  next: SalmonellaState;
  changed: boolean;
  reason?: 'no_bag';
} {
  if (!state.bagOnBalance) {
    return { next: state, changed: false, reason: 'no_bag' };
  }
  if (state.balanceTared) return { next: state, changed: false };
  return {
    next: { ...state, balanceTared: true, sampleWeightGrams: 0 },
    changed: true,
  };
}

export function dispenseSampleScoop(
  state: SalmonellaState,
  gramsDelta = 5.0,
  opts?: { allowOutOfRange?: boolean }
): {
  next: SalmonellaState;
  changed: boolean;
  reason?: 'no_bag' | 'not_tared' | 'already_weighed' | 'target_reached' | 'out_of_range';
} {
  if (!state.bagOnBalance) {
    return { next: state, changed: false, reason: 'no_bag' };
  }
  if (!state.balanceTared) {
    const violations = addViolationOnce(state.violations, {
      code: 'WEIGH_WITHOUT_TARE',
      points: 8,
      label: {
        ar: 'محاولة وزن العينة قبل تصفير الميزان (TARE) مع كيس BPW',
        en: 'Attempted to weigh sample before taring the 225 mL BPW bag',
      },
    });
    return {
      next: { ...state, violations },
      changed: false,
      reason: 'not_tared',
    };
  }
  const allowOutOfRange = Boolean(opts?.allowOutOfRange);
  if (!allowOutOfRange && state.weightConfirmed) {
    return { next: state, changed: false, reason: 'already_weighed' };
  }

  const ceiling = allowOutOfRange ? 40.0 : 25.0;
  const nextGrams = Math.min(
    ceiling,
    Number((state.sampleWeightGrams + gramsDelta).toFixed(1))
  );
  const inSpec =
    nextGrams >= TARGET_SAMPLE_WEIGHT_G - WEIGHT_TOLERANCE_G &&
    nextGrams <= TARGET_SAMPLE_WEIGHT_G + WEIGHT_TOLERANCE_G;
  const overWeighed = allowOutOfRange && nextGrams > TARGET_SAMPLE_WEIGHT_G + WEIGHT_TOLERANCE_G;

  let violations = state.violations;
  if (overWeighed) {
    violations = addViolationOnce(violations, {
      code: 'WEIGH_OUT_OF_RANGE',
      points: 8,
      label: {
        ar: `الوزن (${nextGrams.toFixed(1)} g) خارج النطاق القياسي (25.0 g ± 0.5 g) بنسبة 1:10`,
        en: `Sample weight (${nextGrams.toFixed(1)} g) exceeds the ISO 6579-1 target (25.0 g ± 0.5 g)`,
      },
    });
  }

  return {
    next: {
      ...state,
      sampleWeightGrams: nextGrams,
      weightConfirmed: inSpec || overWeighed,
      examOutOfRangeWeight: overWeighed || state.examOutOfRangeWeight,
      violations,
    },
    changed: nextGrams !== state.sampleWeightGrams,
    reason: overWeighed ? 'out_of_range' : inSpec ? 'target_reached' : undefined,
  };
}

export function homogenizeBpwBag(
  state: SalmonellaState,
  deltaPct: number
): {
  next: SalmonellaState;
  completedNow: boolean;
  reason?: 'need_25g';
} {
  if (!state.weightConfirmed) {
    return { next: state, completedNow: false, reason: 'need_25g' };
  }
  if (state.homogenized) return { next: state, completedNow: false };
  const pct = Math.min(100, Math.max(0, Math.round(state.homogenizePct + deltaPct)));
  const done = pct >= 100;
  return {
    next: {
      ...state,
      homogenizePct: pct,
      homogenized: done,
    },
    completedNow: done,
  };
}

export function incubateBpwPreEnrichment(state: SalmonellaState): {
  next: SalmonellaState;
  changed: boolean;
  reason?: 'not_homogenized';
} {
  if (!state.homogenized) {
    return { next: state, changed: false, reason: 'not_homogenized' };
  }
  if (state.bpwIncubated) return { next: state, changed: false };
  return {
    next: { ...state, bpwIncubated: true },
    changed: true,
  };
}

export function advanceToSelectiveScene(state: SalmonellaState): SalmonellaState {
  if (!state.bpwIncubated) return state;
  return { ...state, scene: 2 };
}

// ============================================================================
// SCENE 2 — DUAL SELECTIVE ENRICHMENT (RVS 0.1 mL @ 41.5 °C & MKTTn 1.0 mL @ 37 °C)
// ============================================================================

export function setPipetteVolumeDial(
  state: SalmonellaState,
  volumeMl: 0.1 | 1.0
): SalmonellaState {
  // Changing volume while holding liquid resets loaded liquid cleanly
  return {
    ...state,
    pipetteVolumeMl: volumeMl,
    pipetteLoadedMl: state.pipetteLoadedMl > 0 ? 0 : state.pipetteLoadedMl,
  };
}

export function attachSelectiveTip(state: SalmonellaState): {
  next: SalmonellaState;
  changed: boolean;
} {
  if (state.tipAttached) return { next: state, changed: false };
  return {
    next: { ...state, tipAttached: true, tipContaminated: false },
    changed: true,
  };
}

export function ejectSelectiveTip(state: SalmonellaState): {
  next: SalmonellaState;
  changed: boolean;
} {
  if (!state.tipAttached) return { next: state, changed: false };
  return {
    next: {
      ...state,
      tipAttached: false,
      tipContaminated: false,
      pipetteLoadedMl: 0,
    },
    changed: true,
  };
}

export function aspirateFromBpw(state: SalmonellaState): {
  next: SalmonellaState;
  changed: boolean;
  reason?: 'no_tip' | 'tip_used' | 'already_loaded';
} {
  if (!state.tipAttached) {
    return { next: state, changed: false, reason: 'no_tip' };
  }
  if (state.tipContaminated) {
    const violations = addViolationOnce(state.violations, {
      code: 'REUSED_PIPETTE_TIP',
      points: 10,
      label: {
        ar: 'إعادة استخدام طرف الماصة بين أنبوبي RVS و MKTTn دون تغييره',
        en: 'Attempted to reuse a pipette tip across RVS and MKTTn transfers',
      },
    });
    return { next: { ...state, violations }, changed: false, reason: 'tip_used' };
  }
  if (state.pipetteLoadedMl > 0) {
    return { next: state, changed: false, reason: 'already_loaded' };
  }
  return {
    next: { ...state, pipetteLoadedMl: state.pipetteVolumeMl },
    changed: true,
  };
}

export function dispenseIntoSelectiveTube(
  state: SalmonellaState,
  target: 'rvs' | 'mkttn'
): {
  next: SalmonellaState;
  changed: boolean;
  reason?:
    | 'not_loaded'
    | 'already_done'
    | 'rvs_excess_volume'
    | 'mkttn_wrong_volume';
} {
  if (state.pipetteLoadedMl === 0) {
    return { next: state, changed: false, reason: 'not_loaded' };
  }
  if (target === 'rvs') {
    if (state.rvsInoculated) return { next: state, changed: false, reason: 'already_done' };
    if (state.pipetteLoadedMl !== 0.1) {
      const violations = addViolationOnce(state.violations, {
        code: 'RVS_VOLUME_OVERLOAD',
        points: 12,
        label: {
          ar: 'الكمية الزائدة (1.0 mL) تضعف انتقائية وسط RVS — الحد الصحيح 0.1 mL فقط وفق ISO 6579-1',
          en: 'Excess volume (1.0 mL) into RVS compromises selectivity — ISO 6579-1 requires strictly 0.1 mL',
        },
      });
      return {
        next: { ...state, violations },
        changed: false,
        reason: 'rvs_excess_volume',
      };
    }
    return {
      next: {
        ...state,
        rvsInoculated: true,
        pipetteLoadedMl: 0,
        tipContaminated: true,
      },
      changed: true,
    };
  }

  // target === 'mkttn'
  if (state.mkttnInoculated) return { next: state, changed: false, reason: 'already_done' };
  if (state.pipetteLoadedMl !== 1.0) {
    const violations = addViolationOnce(state.violations, {
      code: 'MKTTN_VOLUME_UNDERLOAD',
      points: 10,
      label: {
        ar: 'وسط MKTTn يتطلب لقاح 1.0 mL (وليس 0.1 mL) وفق ISO 6579-1',
        en: 'MKTTn enrichment requires 1.0 mL inoculum (not 0.1 mL) per ISO 6579-1',
      },
    });
    return {
      next: { ...state, violations },
      changed: false,
      reason: 'mkttn_wrong_volume',
    };
  }
  return {
    next: {
      ...state,
      mkttnInoculated: true,
      pipetteLoadedMl: 0,
      tipContaminated: true,
    },
    changed: true,
  };
}

export function swirlMkttnTube(
  state: SalmonellaState,
  deltaPct: number
): {
  next: SalmonellaState;
  completedNow: boolean;
  reason?: 'not_inoculated';
} {
  if (!state.mkttnInoculated) {
    return { next: state, completedNow: false, reason: 'not_inoculated' };
  }
  if (state.mkttnSwirled) return { next: state, completedNow: false };
  const pct = Math.min(100, Math.max(0, Math.round(state.mkttnSwirlPct + deltaPct)));
  const done = pct >= 100;
  return {
    next: {
      ...state,
      mkttnSwirlPct: pct,
      mkttnSwirled: done,
    },
    completedNow: done,
  };
}

export function placeSelectiveTubeInIncubator(
  state: SalmonellaState,
  tube: 'rvs' | 'mkttn',
  chamberTempC: 41.5 | 37,
  opts?: { allowWrongTempPlacement?: boolean }
): {
  next: SalmonellaState;
  changed: boolean;
  bothLoaded: boolean;
  reason?: 'not_inoculated' | 'mkttn_not_swirled' | 'wrong_temp' | 'already_loaded';
} {
  const allowWrongTemp = Boolean(opts?.allowWrongTempPlacement);

  if (tube === 'rvs') {
    if (!state.rvsInoculated) {
      return { next: state, changed: false, bothLoaded: false, reason: 'not_inoculated' };
    }
    if (state.rvsInIncubator) {
      return { next: state, changed: false, bothLoaded: false, reason: 'already_loaded' };
    }
    if (chamberTempC !== 41.5) {
      const violations = addViolationOnce(state.violations, {
        code: 'RVS_WRONG_TEMP',
        points: 14,
        label: {
          ar: 'خطأ حراري (ISO 6579-1): يجب حضن أنبوب RVS عند 41.5 °C وليس 37 °C لتثبيط الفلورا المرافقة',
          en: 'ISO 6579-1 Temperature Mismatch: RVS must be incubated at 41.5 °C (not 37 °C) to suppress competitors',
        },
      });
      if (allowWrongTemp) {
        const next: SalmonellaState = {
          ...state,
          violations,
          rvsInIncubator: true,
          rvsIncubatedTempC: chamberTempC,
        };
        return {
          next,
          changed: true,
          bothLoaded: next.rvsInIncubator && next.mkttnInIncubator,
          reason: 'wrong_temp',
        };
      }
      return {
        next: { ...state, violations },
        changed: false,
        bothLoaded: false,
        reason: 'wrong_temp',
      };
    }
    const next: SalmonellaState = {
      ...state,
      rvsInIncubator: true,
      rvsIncubatedTempC: 41.5,
    };
    return {
      next,
      changed: true,
      bothLoaded: next.rvsInIncubator && next.mkttnInIncubator,
    };
  }

  // tube === 'mkttn'
  if (!state.mkttnInoculated) {
    return { next: state, changed: false, bothLoaded: false, reason: 'not_inoculated' };
  }
  if (!state.mkttnSwirled && !allowWrongTemp) {
    return { next: state, changed: false, bothLoaded: false, reason: 'mkttn_not_swirled' };
  }
  if (state.mkttnInIncubator) {
    return { next: state, changed: false, bothLoaded: false, reason: 'already_loaded' };
  }
  if (chamberTempC !== 37) {
    const violations = addViolationOnce(state.violations, {
      code: 'MKTTN_WRONG_TEMP',
      points: 14,
      label: {
        ar: 'خطأ حراري (ISO 6579-1): يجب حضن أنبوب MKTTn عند 37 °C وليس 41.5 °C لحماية السلالات الحساسة للحرارة',
        en: 'ISO 6579-1 Temperature Mismatch: MKTTn must be incubated at 37 °C (not 41.5 °C) to protect heat-sensitive serovars',
      },
    });
    if (allowWrongTemp) {
      const next: SalmonellaState = {
        ...state,
        violations,
        mkttnInIncubator: true,
        mkttnIncubatedTempC: chamberTempC,
      };
      return {
        next,
        changed: true,
        bothLoaded: next.rvsInIncubator && next.mkttnInIncubator,
        reason: 'wrong_temp',
      };
    }
    return {
      next: { ...state, violations },
      changed: false,
      bothLoaded: false,
      reason: 'wrong_temp',
    };
  }
  const next: SalmonellaState = {
    ...state,
    mkttnInIncubator: true,
    mkttnIncubatedTempC: 37,
  };
  return {
    next,
    changed: true,
    bothLoaded: next.rvsInIncubator && next.mkttnInIncubator,
  };
}

export function completeSelectiveIncubation(state: SalmonellaState): {
  next: SalmonellaState;
  changed: boolean;
} {
  if (!state.rvsInIncubator || !state.mkttnInIncubator || state.selectiveIncubated) {
    return { next: state, changed: false };
  }
  return { next: { ...state, selectiveIncubated: true }, changed: true };
}

export function advanceToXldScene(state: SalmonellaState): SalmonellaState {
  if (!state.selectiveIncubated) return state;
  return { ...state, scene: 3 };
}

// ============================================================================
// SCENE 3 — XLD STREAKING, MAGNIFIED LENS, CONFIRMATION & VERDICT
// ============================================================================

export function toggleBunsenBurner(state: SalmonellaState): SalmonellaState {
  return { ...state, burnerLit: !state.burnerLit };
}

export function flameLoopInBurner(state: SalmonellaState): {
  next: SalmonellaState;
  changed: boolean;
  reason?: 'burner_off';
} {
  if (!state.burnerLit) {
    return { next: state, changed: false, reason: 'burner_off' };
  }
  if (state.loopStatus === 'red-hot') return { next: state, changed: false };
  return {
    next: { ...state, loopStatus: 'red-hot', loopSource: 'none' },
    changed: true,
  };
}

export function coolFlamedLoop(state: SalmonellaState): {
  next: SalmonellaState;
  changed: boolean;
} {
  if (state.loopStatus !== 'red-hot') return { next: state, changed: false };
  return {
    next: { ...state, loopStatus: 'cooled-sterile' },
    changed: true,
  };
}

export function dipLoopInEnrichedBroth(
  state: SalmonellaState,
  source: 'rvs' | 'mkttn'
): {
  next: SalmonellaState;
  changed: boolean;
  reason?: 'not_flamed' | 'too_hot';
} {
  if (state.loopStatus === 'cold') {
    const violations = addViolationOnce(state.violations, {
      code: 'UNSTERILE_LOOP_DIP',
      points: 10,
      label: {
        ar: 'غمس العروة في المرق دون تعقيمها باللهب أولاً',
        en: 'Dipped inoculating loop into broth before flame sterilization',
      },
    });
    return { next: { ...state, violations }, changed: false, reason: 'not_flamed' };
  }
  if (state.loopStatus === 'red-hot') {
    const violations = addViolationOnce(state.violations, {
      code: 'HOT_LOOP_SIZZLE',
      points: 8,
      label: {
        ar: 'غمس العروة وهي حمراء ساخنة يؤدي لقتل خلايا السالمونيلا — يجب تبريدها أولاً',
        en: 'Dipped red-hot loop into broth (thermal kill) — cool briefly before sampling',
      },
    });
    return { next: { ...state, violations }, changed: false, reason: 'too_hot' };
  }
  return {
    next: { ...state, loopStatus: 'loaded', loopSource: source },
    changed: true,
  };
}

export function recordXldStreak(
  state: SalmonellaState,
  deltaPct: number
): {
  next: SalmonellaState;
  completedNow: boolean;
  reason?: 'not_loaded';
} {
  if (state.loopStatus !== 'loaded') {
    return { next: state, completedNow: false, reason: 'not_loaded' };
  }
  if (state.xldStreaked) return { next: state, completedNow: false };
  const pct = Math.min(100, Math.max(0, Math.round(state.xldStreakPct + deltaPct)));
  const done = pct >= 100;
  return {
    next: {
      ...state,
      xldStreakPct: pct,
      xldStreaked: done,
    },
    completedNow: done,
  };
}

export function incubateXldPlate(state: SalmonellaState): {
  next: SalmonellaState;
  changed: boolean;
  reason?: 'not_streaked';
} {
  if (!state.xldStreaked) {
    return { next: state, changed: false, reason: 'not_streaked' };
  }
  if (state.xldIncubated) return { next: state, changed: false };
  return {
    next: { ...state, xldIncubated: true },
    changed: true,
  };
}

export function markXldPlateInspected(state: SalmonellaState): SalmonellaState {
  if (!state.xldIncubated || state.plateInspected) return state;
  return { ...state, plateInspected: true };
}

export function runBiochemicalConfirmation(state: SalmonellaState): {
  next: SalmonellaState;
  changed: boolean;
} {
  if (!state.xldIncubated || state.confirmationRun) {
    return { next: state, changed: false };
  }
  return {
    next: { ...state, plateInspected: true, confirmationRun: true },
    changed: true,
  };
}

export function selectXldMorphology(
  state: SalmonellaState,
  morphology: XldMorphologyChoice
): SalmonellaState {
  return { ...state, selectedMorphology: morphology };
}

export function selectSalmonellaVerdict(
  state: SalmonellaState,
  verdict: SalmonellaVerdictChoice
): SalmonellaState {
  return { ...state, selectedVerdict: verdict };
}

/**
 * Deterministic generator for realistic 4-quadrant isolated colonies on coral-red XLD agar.
 * When thermal mismatch occurred in Exam Mode, renders realistic competitor overgrowth or reduced recovery.
 */
export function generateXldColonies(
  profileId: SalmonellaProfileId,
  opts?: { rvsWrongTemp?: boolean; mkttnWrongTemp?: boolean }
): XldColonyDot[] {
  const kind: XldColonyDot['kind'] =
    profileId === 'salmonella-positive'
      ? 'salmonella'
      : profileId === 'coliform-ecoli'
      ? 'coliform'
      : 'proteus';

  const specs: Array<{ nx: number; ny: number; r: number; q: 1 | 2 | 3 | 4 }> = [
    // Q1 dense zone (top-left)
    { nx: -0.48, ny: -0.44, r: 4.0, q: 1 },
    { nx: -0.34, ny: -0.52, r: 3.8, q: 1 },
    { nx: -0.22, ny: -0.42, r: 4.1, q: 1 },
    { nx: -0.44, ny: -0.26, r: 3.7, q: 1 },
    { nx: -0.26, ny: -0.24, r: 4.2, q: 1 },
    { nx: -0.56, ny: -0.18, r: 3.6, q: 1 },
    // Q2 moderate zone (top-right)
    { nx: 0.14, ny: -0.54, r: 4.6, q: 2 },
    { nx: 0.32, ny: -0.46, r: 4.8, q: 2 },
    { nx: 0.48, ny: -0.32, r: 4.5, q: 2 },
    { nx: 0.22, ny: -0.28, r: 4.9, q: 2 },
    { nx: 0.44, ny: -0.14, r: 4.6, q: 2 },
    // Q3 sparse zone (bottom-right)
    { nx: 0.46, ny: 0.16, r: 5.4, q: 3 },
    { nx: 0.26, ny: 0.28, r: 5.6, q: 3 },
    { nx: 0.38, ny: 0.46, r: 5.2, q: 3 },
    { nx: 0.12, ny: 0.42, r: 5.5, q: 3 },
    // Q4 well-isolated target colonies (bottom-left — ideal for picking!)
    { nx: -0.18, ny: 0.48, r: 6.4, q: 4 },
    { nx: -0.42, ny: 0.34, r: 6.8, q: 4 },
    { nx: -0.24, ny: 0.14, r: 6.2, q: 4 },
    { nx: -0.52, ny: 0.12, r: 6.0, q: 4 },
  ];

  // Impaired recovery from MKTTn overheated at 41.5 °C: smaller sparse colonies
  const radiusScale = opts?.mkttnWrongTemp ? 0.72 : 1;
  const base: XldColonyDot[] = specs.map((s, idx) => ({
    id: `xld-col-${idx + 1}`,
    nx: s.nx,
    ny: s.ny,
    radiusPx: Number((s.r * radiusScale).toFixed(2)),
    quadrant: s.q,
    kind,
  }));

  // Competitor overgrowth when RVS was incubated at 37 °C instead of 41.5 °C
  if (opts?.rvsWrongTemp) {
    const competitors: XldColonyDot[] = [
      { id: 'xld-ov-1', nx: 0.04, ny: -0.18, radiusPx: 5.2, quadrant: 2, kind: 'coliform' },
      { id: 'xld-ov-2', nx: -0.06, ny: 0.28, radiusPx: 4.8, quadrant: 4, kind: 'coliform' },
      { id: 'xld-ov-3', nx: 0.32, ny: -0.02, radiusPx: 5.0, quadrant: 3, kind: 'coliform' },
      { id: 'xld-ov-4', nx: -0.34, ny: 0.02, radiusPx: 4.6, quadrant: 1, kind: 'coliform' },
      { id: 'xld-ov-5', nx: 0.18, ny: 0.56, radiusPx: 4.9, quadrant: 3, kind: 'coliform' },
    ];
    return [...base, ...competitors];
  }

  return base;
}

export function evaluateSalmonellaRun(state: SalmonellaState): SalmonellaEvaluation {
  const profile = SALMONELLA_PROFILES[state.profileId];
  const penalties: SalmonellaViolation[] = [...state.violations];

  const morphologyCorrect =
    state.selectedMorphology !== null &&
    profile.expectedMorphologies.includes(state.selectedMorphology);

  const verdictCorrect = state.selectedVerdict === profile.expectedVerdict;

  const confirmationChecked = !profile.requiresConfirmation || state.confirmationRun;

  if (!morphologyCorrect) {
    penalties.push({
      code: 'WRONG_XLD_MORPHOLOGY',
      points: 15,
      label: {
        ar: 'وصف شكل مستعمرات XLD لا يتطابق مع الطبق المكبّر',
        en: 'Recorded XLD colony morphology does not match the magnified plate',
      },
    });
  }

  if (!confirmationChecked) {
    penalties.push({
      code: 'SKIPPED_CONFIRMATION',
      points: 18,
      label: {
        ar: 'لم يُنفّذ شريط التأكيد (TSI + Urea + LDC) على المستعمرات المشتبه بها لاستبعاد Proteus',
        en: 'Skipped mandatory TSI + Urea + LDC confirmation on suspicious colonies (required to rule out Proteus)',
      },
    });
  }

  if (!verdictCorrect) {
    penalties.push({
      code: 'WRONG_ISO6579_VERDICT',
      points: 35,
      label: {
        ar: 'قرار السلامة الغذائية (ISO 6579-1) غير صحيح بالنسبة لنتيجة العينة',
        en: 'ISO 6579-1 food safety verdict does not match the confirmed microbiological profile',
      },
    });
  }

  const totalDeduction = penalties.reduce((sum, p) => sum + p.points, 0);
  const score = Math.max(0, 100 - totalDeduction);
  const passed = verdictCorrect && morphologyCorrect && confirmationChecked && score >= 70;

  return {
    score,
    passed,
    morphologyCorrect,
    verdictCorrect,
    confirmationChecked,
    expectedMorphology: profile.primaryMorphology,
    expectedVerdict: profile.expectedVerdict,
    penalties,
  };
}

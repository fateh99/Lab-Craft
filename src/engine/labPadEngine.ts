import {
  CatalogSubCategory,
  EvaluationResult,
  LabChecklistStep,
  LabDiscipline,
  LabQuizQuestion,
  Language,
  LocalizedText,
  MissionCategory,
  MissionDefinition,
  QuadrantNumber,
  SimulationLevel,
  StreakStroke,
  WorkflowEvent,
} from '../types/lab';
import { getMediumSpec } from '../data/missions';
import { getLabById, type LabDomain } from '../data/labRegistry';

export interface SubCategoryOption {
  id: CatalogSubCategory | 'all';
  label: LocalizedText;
}

const ALL_SUB_CATEGORY_OPTION: SubCategoryOption = {
  id: 'all',
  label: { ar: 'الكل', en: 'All' },
};

/**
 * Dynamic level-adaptive sub-category taxonomy for the Interactive Lab Catalog.
 * Each level exposes focused, domain-specific pills directly below the 4-level segmented bar.
 */
export const LEVEL_SUB_CATEGORIES: Record<
  SimulationLevel | 'all',
  readonly SubCategoryOption[]
> = {
  all: [
    ALL_SUB_CATEGORY_OPTION,
    { id: 'microbiology', label: { ar: 'الأحياء الدقيقة', en: 'Microbiology' } },
    {
      id: 'analytical-chemistry',
      label: { ar: 'الكيمياء التحليلية', en: 'Analytical Chemistry' },
    },
    {
      id: 'biochem-immunology',
      label: { ar: 'الكيمياء الحيوية والمناعة', en: 'Biochem & Immunology' },
    },
    { id: 'pharma-qc', label: { ar: 'ضبط الجودة الدوائي', en: 'Pharma QC' } },
    { id: 'water-food', label: { ar: 'المياه والأغذية', en: 'Water & Food' } },
  ],
  beginner: [
    ALL_SUB_CATEGORY_OPTION,
    {
      id: 'safety-basics',
      label: { ar: 'أساسيات السلامة والأدوات', en: 'Safety & Basics' },
    },
    {
      id: 'basic-microscopy',
      label: { ar: 'المجهر والصبغات', en: 'Basic Microscopy' },
    },
    { id: 'titration', label: { ar: 'المعايرة الكيميائية', en: 'Titration' } },
  ],
  university: [
    ALL_SUB_CATEGORY_OPTION,
    { id: 'microbiology', label: { ar: 'الأحياء الدقيقة', en: 'Microbiology' } },
    {
      id: 'analytical-chemistry',
      label: { ar: 'الكيمياء التحليلية', en: 'Analytical Chemistry' },
    },
    {
      id: 'molecular-biology',
      label: { ar: 'البيولوجيا الجزيئية', en: 'Molecular Biology' },
    },
    {
      id: 'immunology-biochem',
      label: { ar: 'المناعة والكيمياء الحيوية', en: 'Immunology & Biochem' },
    },
  ],
  professional: [
    ALL_SUB_CATEGORY_OPTION,
    {
      id: 'pharma-qc',
      label: { ar: 'الصناعات الدوائية', en: 'Pharma QC (USP/EP)' },
    },
    {
      id: 'clinical-medical',
      label: { ar: 'المخابر الطبية', en: 'Clinical & Medical' },
    },
    {
      id: 'water-environment',
      label: { ar: 'المياه والبيئة', en: 'Water & Environment' },
    },
    {
      id: 'food-dairy',
      label: { ar: 'الصناعات الغذائية', en: 'Food & Dairy' },
    },
  ],
};

export function getSubCategoriesForLevel(
  level: SimulationLevel | 'all'
): readonly SubCategoryOption[] {
  return LEVEL_SUB_CATEGORIES[level];
}

/**
 * Returns the dynamic sub-category pills for a given category + level,
 * always keeping 'all' and automatically hiding any sub-category pill that has
 * 0 matching simulations so the catalog never shows dead/empty tabs.
 */
export function getVisibleSubCategories(
  missions: MissionDefinition[],
  category: MissionCategory | 'all',
  level: SimulationLevel | 'all'
): SubCategoryOption[] {
  const scoped = missions.filter((m) => {
    if (category !== 'all' && m.category !== category) return false;
    if (
      level !== 'all' &&
      m.level !== level &&
      !m.secondaryLevels?.includes(level)
    ) {
      return false;
    }
    return true;
  });

  const defined = LEVEL_SUB_CATEGORIES[level];
  return defined.filter((option) => {
    if (option.id === 'all') return true;
    return scoped.some((m) =>
      m.subCategories?.includes(option.id as CatalogSubCategory)
    );
  });
}

export interface CatalogFilterParams {
  category?: MissionCategory | 'all';
  discipline?: LabDiscipline | 'all';
  domain?: LabDomain | 'all';
  subCategory?: CatalogSubCategory | 'all';
  level: SimulationLevel | 'all';
  query: string;
  lang: Language;
}

/**
 * Pure filter for the Interactive Lab Catalog.
 * Matches top-level category (tests / instruments), level, dynamic sub-category (or legacy discipline), and bilingual search query.
 */
export function filterSimulations(
  missions: MissionDefinition[],
  params: CatalogFilterParams
): MissionDefinition[] {
  const normalizedQuery = params.query.trim().toLowerCase();

  return missions.filter((mission) => {
    if (
      params.category &&
      params.category !== 'all' &&
      mission.category !== params.category
    ) {
      return false;
    }

    if (
      params.discipline &&
      params.discipline !== 'all' &&
      mission.discipline !== params.discipline &&
      !mission.secondaryDisciplines?.includes(params.discipline)
    ) {
      return false;
    }

    if (
      params.subCategory &&
      params.subCategory !== 'all' &&
      !mission.subCategories?.includes(params.subCategory)
    ) {
      return false;
    }

    if (
      params.level !== 'all' &&
      mission.level !== params.level &&
      !mission.secondaryLevels?.includes(params.level)
    ) {
      return false;
    }

    const registryEntry = getLabById(mission.id);

    if (
      params.domain &&
      params.domain !== 'all' &&
      registryEntry?.domain !== params.domain
    ) {
      return false;
    }

    if (!normalizedQuery) return true;

    const searchableFields = [
      registryEntry?.title.ar ?? mission.title.ar,
      registryEntry?.title.en ?? mission.title.en,
      mission.title.ar,
      mission.title.en,
      mission.subtitle.ar,
      mission.subtitle.en,
      mission.scientificBrief.ar,
      mission.scientificBrief.en,
      ...(registryEntry?.standards ?? []),
      ...mission.techniques.flatMap((tech) => [tech.ar, tech.en]),
    ];

    return searchableFields.some((field) =>
      field.toLowerCase().includes(normalizedQuery)
    );
  });
}

export interface MissionChecklistSummary {
  steps: LabChecklistStep[];
  completedStepIds: string[];
  progressPct: number;
  liveScore: number;
}

/**
 * Derives the live LabPad Mission checklist, completion percentage (0..100),
 * and live running score directly from hands-on workbench events and strokes.
 */
export function computeMissionChecklist(
  mission: MissionDefinition,
  workflowEvents: WorkflowEvent[],
  strokes: StreakStroke[],
  evaluation: EvaluationResult | null
): MissionChecklistSummary {
  const hasEvent = (type: WorkflowEvent['type']) =>
    workflowEvents.some((e) => e.type === type);

  const expectedMedium = mission.expectedMedium ?? 'tsa';
  const expectedSource = mission.source ?? mission.expectedSource ?? 'tsb-broth';
  const isSwabMission = expectedSource === 'clinical-swab';
  const isSlantMission = expectedSource === 'slant-agar';
  const isMasterMission = expectedSource === 'master-plate';

  const sourceSelector = isSwabMission
    ? '[data-testid="source-swab"]'
    : isSlantMission
      ? '[data-testid="source-slant"]'
      : isMasterMission
        ? '[data-testid="source-master-plate"]'
        : '[data-testid="source-tsb"]';

  const placedPlate = hasEvent('placedPlate');
  const burnerLit = hasEvent('ignitedBurner');
  const flamedAndCooled =
    hasEvent('flamedLoop') &&
    (hasEvent('cooledLoop') || hasEvent('cooledOnEdge'));
  const pickedInoculum = isSwabMission
    ? hasEvent('swabbedQ1')
    : hasEvent('dippedTSB') ||
      hasEvent('pickedSlantGrowth') ||
      hasEvent('pickedColony');

  const streakedQuads = new Set<QuadrantNumber>(strokes.map((s) => s.quadrant));
  const q1Done = streakedQuads.has(1);
  const q2ToQ4Done =
    streakedQuads.has(2) && streakedQuads.has(3) && streakedQuads.has(4);

  const preIncubationReady =
    hasEvent('closedTargetLid') ||
    hasEvent('invertedPlate') ||
    hasEvent('incubatedPlate');
  const incubated = hasEvent('incubatedPlate') || Boolean(evaluation);

  const mediumCode = getMediumSpec(expectedMedium).code;

  const steps: LabChecklistStep[] = [
    {
      id: 'place-dish',
      label: {
        ar: `وضع طبق ${mediumCode} في منطقة العمل`,
        en: `Place ${mediumCode} dish on working mat`,
      },
      done: placedPlate,
      selector: `[data-testid="shelf-dish-${expectedMedium}"]`,
      hintDesc: {
        ar: `اسحب طبق ${mediumCode} من الرف وأفلته في منتصف الطاولة.`,
        en: `Drag the ${mediumCode} Petri dish from the shelf to the center mat.`,
      },
      weight: 15,
    },
    {
      id: 'ignite-burner',
      label: {
        ar: 'إشعال موقد بنزن (اللهب الأزرق)',
        en: 'Ignite the Bunsen burner',
      },
      done: burnerLit,
      selector: '[data-testid="burner-valve-btn"]',
      hintDesc: {
        ar: 'اضغط صمام موقد بنزن لتشغيل اللهب الأزرق العقيم.',
        en: 'Tap the Bunsen burner valve to light the sterilizing flame.',
      },
      weight: 10,
    },
    ...(isSwabMission
      ? [
          {
            id: 'swab-q1',
            label: {
              ar: 'مسح الربع الأول Q1 بالمسحة والتخلص منها',
              en: 'Roll swab on Q1 & dispose in Biohazard bin',
            },
            done: q1Done && hasEvent('disposedSwab'),
            selector: q1Done
              ? '[data-testid="biohazard-zone"]'
              : '[data-testid="source-swab"]',
            hintDesc: q1Done
              ? {
                  ar: 'اسحب المسحة المستعملة وأفلتها في حاوية النفايات الحيوية.',
                  en: 'Drag the used swab into the Biohazard bin.',
                }
              : {
                  ar: 'اسحب المسحة القطنية ومرّرها على الربع الأول Q1 من الطبق.',
                  en: 'Drag the sterile cotton swab across Quadrant 1 of the dish.',
                },
            weight: 25,
          } satisfies LabChecklistStep,
        ]
      : [
          {
            id: 'sterilize-loop',
            label: {
              ar: 'تعقيم عروة التلقيح باللهب وتبريدها',
              en: 'Flame-sterilize & cool the loop',
            },
            done: flamedAndCooled,
            selector: '[data-testid="loop-handle"]',
            hintDesc: {
              ar: 'اسحب إبرة التلقيح داخل اللهب حتى الاحمرار ثم أخرجها لتبرد.',
              en: 'Hold the inoculating loop in the flame until red-hot, then pull out to cool.',
            },
            weight: 15,
          } satisfies LabChecklistStep,
          {
            id: 'pick-inoculum',
            label: {
              ar: 'التقاط العينة بطريقة عقيمة',
              en: 'Pick inoculum aseptically',
            },
            done: pickedInoculum,
            selector: sourceSelector,
            hintDesc: isMasterMission
              ? {
                  ar: 'افتح غطاء الطبق الرئيسي قليلاً، برّد الإبرة على الحافة ثم المس مستعمرة.',
                  en: 'Tilt the master plate lid, cool loop on blank edge, then touch one colony.',
                }
              : {
                  ar: 'افتح غطاء الأنبوب، مرّر فوهته على اللهب، ثم اغمس الإبرة المبرّدة.',
                  en: 'Uncap the tube, pass its neck through the flame, then dip the cooled loop.',
                },
            weight: 15,
          } satisfies LabChecklistStep,
        ]),
    {
      id: 'streak-q1',
      label: {
        ar: 'تخطيط الربع الأول (Q1)',
        en: 'Streak Quadrant 1 (Q1)',
      },
      done: q1Done,
      selector: '[data-testid="working-zone"]',
      hintDesc: {
        ar: 'اسحب الإبرة بنعومة ذهاباً وإياباً داخل الربع الأول (Q1).',
        en: 'Glide the loop gently back and forth inside Quadrant 1.',
      },
      weight: 10,
    },
    {
      id: 'streak-q2-q4',
      label: {
        ar: 'التخفيف عبر الأرباع Q2 إلى Q4 مع إعادة التعقيم',
        en: 'Dilute across Q2–Q4 (re-sterilizing between)',
      },
      done: q2ToQ4Done,
      selector: '[data-testid="working-zone"]',
      hintDesc: {
        ar: 'عقّم الإبرة وبرّدها ثم اسحب من طرف كل ربع إلى الربع التالي حتى Q4.',
        en: 'Re-flame and cool the loop, then pull 2–3 strokes into Q2, Q3, and Q4.',
      },
      weight: 15,
    },
    {
      id: 'close-invert',
      label: {
        ar: 'إغلاق الغطاء وقلب الطبق (الآجار للأعلى)',
        en: 'Close lid & invert plate (agar side up)',
      },
      done: preIncubationReady,
      selector: '[data-testid="target-invert-btn"]',
      hintDesc: {
        ar: 'اضغط زر قلب الطبق لإغلاق الغطاء وتوجيه الآجار للأعلى قبل التحضين.',
        en: 'Tap Invert Plate to close the lid and orient agar side up before incubation.',
      },
      weight: 10,
    },
    {
      id: 'incubate-plate',
      label: {
        ar: 'نقل الطبق إلى الحاضنة الرقمية وتشغيلها',
        en: 'Transfer plate to Digital Incubator',
      },
      done: incubated,
      selector: '[data-testid="incubator-zone"]',
      hintDesc: {
        ar: 'اضغط الحاضنة الرقمية أو اسحب الطبق إليها لبدء التحضين.',
        en: 'Click the Digital Incubator or drag the plate onto it to start incubation.',
      },
      weight: 10,
    },
  ];

  // Normalize weights to 100
  const totalWeight = steps.reduce((sum, s) => sum + s.weight, 0);
  const doneWeight = steps.reduce((sum, s) => sum + (s.done ? s.weight : 0), 0);
  const completedStepIds = steps.filter((s) => s.done).map((s) => s.id);

  let progressPct =
    totalWeight > 0 ? Math.round((doneWeight / totalWeight) * 100) : 0;
  if (evaluation) {
    progressPct = 100;
  }

  // Live score: starts from evaluation score when finished, otherwise reflects live aseptic precision + completed progress
  const sizzlePenalties =
    workflowEvents.filter(
      (e) =>
        e.type === 'sizzleTSB' ||
        e.type === 'sizzleSlant' ||
        e.type === 'sizzleMasterPlate' ||
        e.type === 'scorchedAgar'
    ).length * 8;
  const benchBonus = hasEvent('disinfectedBench') ? 5 : 0;
  const liveScore = evaluation
    ? evaluation.overallScore
    : Math.max(0, Math.min(100, progressPct + benchBonus - sizzlePenalties));

  return {
    steps,
    completedStepIds,
    progressPct,
    liveScore,
  };
}

/**
 * Returns the first uncompleted checklist step for driver.js visual spotlight hints.
 */
export function getNextHintStep(
  steps: LabChecklistStep[]
): LabChecklistStep | null {
  return steps.find((step) => !step.done) ?? null;
}

/**
 * Determines whether a LabPad quiz question is unlocked based on live workbench completion %.
 */
export function isQuizQuestionUnlocked(
  question: LabQuizQuestion,
  progressPct: number,
  hasEvaluation: boolean
): boolean {
  if (hasEvaluation) return true;
  return progressPct >= question.unlockAtPct;
}

export interface GrowthCurvePoint {
  hourLabel: string;
  hour: number;
  optimalLogCfu: number;
  suboptimalLogCfu: number;
}

/**
 * Generates realistic microbial logistic growth curve data (Log10 CFU/mL vs Hours)
 * for Recharts inside the LabPad Theory tab.
 */
export function buildGrowthCurveData(
  mission: MissionDefinition
): GrowthCurvePoint[] {
  const isFungus = mission.organismType === 'fungus';
  const maxHours = isFungus ? 144 : 36;
  const stepHours = isFungus ? 24 : 6;
  const lagEnd = isFungus ? 28 : 4;
  const kOptimal = isFungus ? 0.065 : 0.34;
  const kSuboptimal = isFungus ? 0.025 : 0.11;

  const points: GrowthCurvePoint[] = [];
  for (let h = 0; h <= maxHours; h += stepHours) {
    const optLogistic =
      2.0 + 7.2 / (1 + Math.exp(-kOptimal * (h - (lagEnd + maxHours * 0.28))));
    const subLogistic =
      2.0 +
      3.8 / (1 + Math.exp(-kSuboptimal * (h - (lagEnd + maxHours * 0.45))));

    points.push({
      hour: h,
      hourLabel: isFungus ? `${Math.round(h / 24)}d` : `${h}h`,
      optimalLogCfu: Number(optLogistic.toFixed(2)),
      suboptimalLogCfu: Number(subLogistic.toFixed(2)),
    });
  }
  return points;
}

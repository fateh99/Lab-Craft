import test from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS, isInDevelopmentMission } from '../data/missions';
import {
  buildGrowthCurveData,
  computeMissionChecklist,
  filterSimulations,
  getNextHintStep,
  getSubCategoriesForLevel,
  getVisibleSubCategories,
  isQuizQuestionUnlocked,
} from './labPadEngine';
import { StreakStroke, WorkflowEvent } from '../types/lab';

test('filterSimulations filters accurately by Labster discipline, level, and bilingual search query', () => {
  const all = filterSimulations(MISSIONS, {
    discipline: 'all',
    level: 'all',
    query: '',
    lang: 'en',
  });
  assert.equal(all.length, MISSIONS.length);
  assert.ok(all.length >= 9);

  const micro = filterSimulations(MISSIONS, {
    discipline: 'microbiology',
    level: 'all',
    query: '',
    lang: 'en',
  });
  assert.ok(micro.length >= 1);
  assert.ok(
    micro.every(
      (m) =>
        m.discipline === 'microbiology' ||
        m.secondaryDisciplines?.includes('microbiology')
    )
  );
  assert.ok(micro.some((m) => m.id === 'micro-isolation-identification'));

  const analytical = filterSimulations(MISSIONS, {
    discipline: 'analytical-chemistry',
    level: 'all',
    query: '',
    lang: 'en',
  });
  assert.ok(analytical.length >= 2);

  const beginnerOnly = filterSimulations(MISSIONS, {
    discipline: 'all',
    level: 'beginner',
    query: '',
    lang: 'en',
  });
  assert.ok(beginnerOnly.length >= 1);
  assert.ok(beginnerOnly.every((m) => m.level === 'beginner'));

  // Search by English technique tag
  const hplcSearch = filterSimulations(MISSIONS, {
    discipline: 'all',
    level: 'all',
    query: 'HPLC',
    lang: 'en',
  });
  assert.ok(hplcSearch.length >= 2);

  // Search by Arabic differential medium term
  const arabicSearch = filterSimulations(MISSIONS, {
    discipline: 'all',
    level: 'all',
    query: 'التفريقية',
    lang: 'ar',
  });
  assert.ok(arabicSearch.some((m) => m.id === 'micro-isolation-identification'));
});

test('computeMissionChecklist auto-checks manual bench actions and advances driver.js next hint target', () => {
  const mission = MISSIONS.find((m) => m.id === 'micro-isolation-identification')!;
  assert.ok(mission);
  const emptySummary = computeMissionChecklist(mission, [], [], null);
  assert.equal(emptySummary.progressPct, 0);
  const firstHint = getNextHintStep(emptySummary.steps);
  assert.equal(firstHint?.id, 'place-dish');
  assert.equal(firstHint?.selector, '[data-testid="shelf-dish-tsa"]');

  // Place dish + ignite burner
  const eventsStep2: WorkflowEvent[] = [
    { type: 'placedPlate', t: 100, detail: 'tsa' },
    { type: 'ignitedBurner', t: 200 },
  ];
  const midSummary = computeMissionChecklist(mission, eventsStep2, [], null);
  assert.ok(midSummary.progressPct > 20 && midSummary.progressPct < 50);
  assert.equal(getNextHintStep(midSummary.steps)?.id, 'sterilize-loop');
  assert.equal(
    getNextHintStep(midSummary.steps)?.selector,
    '[data-testid="loop-handle"]'
  );

  // Complete full streaking + incubation
  const fullEvents: WorkflowEvent[] = [
    ...eventsStep2,
    { type: 'disinfectedBench', t: 250 },
    { type: 'flamedLoop', t: 300 },
    { type: 'cooledLoop', t: 400 },
    { type: 'dippedTSB', t: 500 },
    { type: 'closedTargetLid', t: 900 },
    { type: 'invertedPlate', t: 950 },
    { type: 'incubatedPlate', t: 1000 },
  ];
  const fullStrokes: StreakStroke[] = ([1, 2, 3, 4] as const).map((q) => ({
    id: `s-${q}`,
    quadrant: q,
    tool: 'loop',
    points: [
      { x: 0.1, y: 0.1, t: 1 },
      { x: 0.2, y: 0.2, t: 2 },
    ],
    bacterialLoad: 1 / q,
    sterilizedBeforeQuadrant: true,
    gouged: false,
    hasInoculum: true,
  }));

  const doneSummary = computeMissionChecklist(
    mission,
    fullEvents,
    fullStrokes,
    null
  );
  assert.equal(doneSummary.progressPct, 100);
  assert.equal(getNextHintStep(doneSummary.steps), null);
});

test('isQuizQuestionUnlocked unlocks progressively and buildGrowthCurveData generates valid series', () => {
  const mission = MISSIONS.find((m) => m.id === 'micro-isolation-identification')!;
  assert.ok(mission.quizQuestions && mission.quizQuestions.length === 3);

  const q1 = mission.quizQuestions[0];
  const q3 = mission.quizQuestions[2];
  assert.equal(isQuizQuestionUnlocked(q1, 10, false), false);
  assert.equal(isQuizQuestionUnlocked(q1, 30, false), true);
  assert.equal(isQuizQuestionUnlocked(q3, 50, false), false);
  assert.equal(isQuizQuestionUnlocked(q3, 50, true), true);

  const curve = buildGrowthCurveData(mission);
  assert.ok(curve.length >= 6);
  assert.ok(curve[curve.length - 1].optimalLogCfu > curve[0].optimalLogCfu);
  assert.ok(
    curve[curve.length - 1].optimalLogCfu >
      curve[curve.length - 1].suboptimalLogCfu
  );
});

test('filterSimulations separates Lab Tests and Instruments categories cleanly with unique sequential order', () => {
  const testsOnly = filterSimulations(MISSIONS, {
    category: 'tests',
    discipline: 'all',
    level: 'all',
    query: '',
    lang: 'ar',
  });
  const instrumentsOnly = filterSimulations(MISSIONS, {
    category: 'instruments',
    discipline: 'all',
    level: 'all',
    query: '',
    lang: 'ar',
  });

  // Duplicate locked titration card is removed
  assert.equal(
    MISSIONS.some((m) => m.id === 'chem-acid-base-titration'),
    false
  );

  // Unique ascending ordering across all active missions
  const orders = MISSIONS.map((m) => m.order).sort((a, b) => a - b);
  assert.equal(new Set(orders).size, MISSIONS.length);
  assert.ok(orders.every((n) => Number.isInteger(n) && n >= 1));

  assert.ok(testsOnly.length >= 6);
  assert.ok(testsOnly.every((m) => m.category === 'tests'));
  const microTests = testsOnly.filter((m) => m.discipline === 'microbiology');
  assert.deepEqual(
    microTests.map((m) => m.id),
    [
      'micro-isolation-identification',
      'micro-gram-stain',
      'lal-gel-clot',
      'rapid-biochem-id',
      'kirby-bauer-ast',
      'imvic-tsi-id',
      'ziehl-neelsen-afb',
      'urine-culture-cled',
      'mic-broth-microdilution',
    ]
  );
  assert.ok(testsOnly.some((m) => m.id === 'micro-gram-stain' && m.isFree));
  assert.ok(testsOnly.some((m) => m.id === 'lal-gel-clot' && m.isFree));
  assert.ok(testsOnly.some((m) => m.id === 'rapid-biochem-id' && m.isFree));
  assert.ok(testsOnly.some((m) => m.id === 'kirby-bauer-ast' && m.isFree));
  assert.ok(testsOnly.some((m) => m.id === 'imvic-tsi-id' && m.isFree));
  assert.ok(testsOnly.some((m) => m.id === 'ziehl-neelsen-afb' && m.isFree));
  const industrialTests = filterSimulations(MISSIONS, {
    category: 'tests',
    discipline: 'industrial',
    level: 'all',
    query: '',
    lang: 'ar',
  });
  assert.deepEqual(
    industrialTests.map((m) => m.id),
    [
      'sterility-membrane-filtration',
      'water-membrane-filtration',
      'rapid-biochem-id',
      'food-plate-count',
      'kirby-bauer-ast',
      'usp81-well-diffusion',
      'imvic-tsi-id',
      'ziehl-neelsen-afb',
      'growth-promotion-test',
      'antimicrobial-effectiveness-test',
      'mpn-coliform-detection',
      'surface-hygiene-swabbing',
      'salmonella-detection',
      'urine-culture-cled',
      'mic-broth-microdilution',
      'cosmetics-iso11930-challenge',
      'cleanroom-em-usp1116',
      'cosmetics-iso21149-enumeration',
      'bod5-water-demand',
      'disinfectant-efficacy-en1276',
      'legionella-iso11731',
    ]
  );
  // Sandwich ELISA is dual-tagged under both Industrial/Clinical and Academic Biochemistry
  const biochemTests = filterSimulations(MISSIONS, {
    category: 'tests',
    discipline: 'biochemistry',
    level: 'all',
    query: '',
    lang: 'en',
  });
  assert.ok(biochemTests.some((m) => m.id === 'clinical-elisa-diagnostics' && m.isFree));
  assert.ok(biochemTests.some((m) => m.id === 'clinical-pcr-electrophoresis' && m.isFree));
  assert.ok(
    testsOnly.some(
      (m) => m.id === 'sterility-membrane-filtration' && m.isFree
    )
  );
  assert.ok(
    testsOnly.some(
      (m) => m.id === 'water-membrane-filtration' && m.isFree
    )
  );
  assert.ok(
    testsOnly.some((m) => m.id === 'chem-hplc-paracetamol-assay' && m.isFree)
  );
  assert.ok(testsOnly.some((m) => m.id === 'acid-base-titration' && m.isFree));
  assert.ok(testsOnly.some((m) => m.id === 'bio-mitosis-microscopy' && m.isFree));

  // Placeholder PRO cards are guarded against Petri dish fallback
  assert.equal(isInDevelopmentMission('anatomy-cardiac-ecg'), true);
  assert.equal(isInDevelopmentMission('clinical-elisa-diagnostics'), false);
  assert.equal(isInDevelopmentMission('clinical-pcr-electrophoresis'), false);
  assert.equal(isInDevelopmentMission('bio-mitosis-microscopy'), false);
  assert.equal(isInDevelopmentMission('micro-gram-stain'), false);
  assert.equal(isInDevelopmentMission('lal-gel-clot'), false);
  assert.equal(isInDevelopmentMission('sterility-membrane-filtration'), false);
  assert.equal(isInDevelopmentMission('water-membrane-filtration'), false);
  assert.equal(isInDevelopmentMission('chem-hplc-paracetamol-assay'), false);

  assert.ok(instrumentsOnly.length >= 3);
  assert.ok(instrumentsOnly.every((m) => m.category === 'instruments'));
  const uvVis = instrumentsOnly.find((m) => m.id === 'physics-uv-vis-optics');
  assert.ok(uvVis && uvVis.isFree && uvVis.comingSoonPreview);
  assert.ok(
    instrumentsOnly.some(
      (m) => m.id === 'troubleshoot-hplc-gc' && !m.isFree
    )
  );
  assert.equal(testsOnly.length + instrumentsOnly.length, MISSIONS.length);
});

test('dynamic level-adaptive sub-categories expose exact bilingual labels, hide empty pills, and filter accurately', () => {
  // Exact taxonomy definitions for all 4 levels
  const allDefs = getSubCategoriesForLevel('all');
  assert.deepEqual(
    allDefs.map((o) => o.id),
    [
      'all',
      'microbiology',
      'analytical-chemistry',
      'biochem-immunology',
      'pharma-qc',
      'water-food',
    ]
  );
  assert.equal(allDefs[0].label.ar, 'الكل');
  assert.equal(allDefs[0].label.en, 'All');

  assert.deepEqual(
    getSubCategoriesForLevel('beginner').map((o) => o.id),
    ['all', 'safety-basics', 'basic-microscopy', 'titration']
  );
  assert.deepEqual(
    getSubCategoriesForLevel('university').map((o) => o.id),
    [
      'all',
      'microbiology',
      'analytical-chemistry',
      'molecular-biology',
      'immunology-biochem',
    ]
  );
  assert.deepEqual(
    getSubCategoriesForLevel('professional').map((o) => o.id),
    ['all', 'pharma-qc', 'clinical-medical', 'water-environment', 'food-dairy']
  );

  // Every mission must declare at least one subCategory tag
  for (const m of MISSIONS) {
    assert.ok(
      m.subCategories && m.subCategories.length >= 1,
      `Mission ${m.id} must declare subCategories`
    );
  }

  // Visible sub-categories hide empty pills (0 matching simulations) across all levels for tests
  for (const lvl of ['all', 'beginner', 'university', 'professional'] as const) {
    const visible = getVisibleSubCategories(MISSIONS, 'tests', lvl);
    assert.equal(visible[0].id, 'all');
    for (const pill of visible.slice(1)) {
      const matched = filterSimulations(MISSIONS, {
        category: 'tests',
        level: lvl,
        subCategory: pill.id,
        query: '',
        lang: 'en',
      });
      assert.ok(
        matched.length >= 1,
        `Visible pill ${pill.id} under level=${lvl} must match at least 1 test`
      );
    }
  }

  // Verify Beginner tests: basic-microscopy & titration visible, safety-basics hidden (0 sims)
  const beginnerVisibleIds = getVisibleSubCategories(
    MISSIONS,
    'tests',
    'beginner'
  ).map((o) => o.id);
  assert.deepEqual(beginnerVisibleIds, ['all', 'basic-microscopy', 'titration']);

  const beginnerMicroscopy = filterSimulations(MISSIONS, {
    category: 'tests',
    level: 'beginner',
    subCategory: 'basic-microscopy',
    query: '',
    lang: 'ar',
  });
  assert.deepEqual(
    beginnerMicroscopy.map((m) => m.id),
    ['micro-gram-stain', 'bio-mitosis-microscopy']
  );

  const beginnerTitration = filterSimulations(MISSIONS, {
    category: 'tests',
    level: 'beginner',
    subCategory: 'titration',
    query: '',
    lang: 'en',
  });
  assert.deepEqual(
    beginnerTitration.map((m) => m.id),
    ['acid-base-titration']
  );

  // Verify University tests cover all 4 academic sub-categories
  const universityVisibleIds = getVisibleSubCategories(
    MISSIONS,
    'tests',
    'university'
  ).map((o) => o.id);
  assert.deepEqual(universityVisibleIds, [
    'all',
    'microbiology',
    'analytical-chemistry',
    'molecular-biology',
    'immunology-biochem',
  ]);

  // Verify Professional tests cover all 4 industrial sectors (Pharma QC, Clinical & Medical, Water & Environment, Food & Dairy)
  const proVisibleIds = getVisibleSubCategories(
    MISSIONS,
    'tests',
    'professional'
  ).map((o) => o.id);
  assert.deepEqual(proVisibleIds, [
    'all',
    'pharma-qc',
    'clinical-medical',
    'water-environment',
    'food-dairy',
  ]);

  const proClinical = filterSimulations(MISSIONS, {
    category: 'tests',
    level: 'professional',
    subCategory: 'clinical-medical',
    query: '',
    lang: 'en',
  });
  assert.ok(proClinical.some((m) => m.id === 'rapid-biochem-id'));

  const uniMicro = filterSimulations(MISSIONS, {
    category: 'tests',
    level: 'university',
    subCategory: 'microbiology',
    query: '',
    lang: 'en',
  });
  assert.ok(uniMicro.some((m) => m.id === 'rapid-biochem-id'));
  assert.ok(uniMicro.some((m) => m.id === 'food-plate-count'));

  const proFood = filterSimulations(MISSIONS, {
    category: 'tests',
    level: 'professional',
    subCategory: 'food-dairy',
    query: '',
    lang: 'en',
  });
  assert.ok(proFood.some((m) => m.id === 'food-plate-count'));

  const proWater = filterSimulations(MISSIONS, {
    category: 'tests',
    level: 'professional',
    subCategory: 'water-environment',
    query: '',
    lang: 'en',
  });
  assert.deepEqual(
    proWater.map((m) => m.id),
    ['water-membrane-filtration', 'mpn-coliform-detection', 'bod5-water-demand', 'legionella-iso11731']
  );

  // Verify All-Levels cross-level roll-up includes beginner, university, and professional labs
  const allMicro = filterSimulations(MISSIONS, {
    category: 'tests',
    level: 'all',
    subCategory: 'microbiology',
    query: '',
    lang: 'en',
  });
  assert.ok(allMicro.some((m) => m.id === 'micro-isolation-identification'));
  assert.ok(allMicro.some((m) => m.id === 'micro-gram-stain'));
  assert.ok(allMicro.some((m) => m.id === 'lal-gel-clot'));
  assert.ok(allMicro.some((m) => m.id === 'sterility-membrane-filtration'));
});


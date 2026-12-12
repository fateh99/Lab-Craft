/**
 * Pure simulation engine for LabCraft:
 * Enterobacteriaceae Biochemical Identification — IMViC Series & TSI Agar
 * Aligned with USP <62>, ISO 21528, ISO 6579, and FDA BAM.
 * 100% pure TypeScript — zero DOM/React dependencies, fully unit-tested via node:test.
 */

export type ImvicOrganismId = 'e_coli' | 'salmonella' | 'e_aerogenes';
export type ImvicSign = '+' | '-';
export type TsiSlantButtCode = 'A/A' | 'K/A' | 'K/K';
export type ImvicTubeId = 'tryptone' | 'mr' | 'vp' | 'citrate' | 'tsi';
export type ImvicToolId = 'loop' | 'needle';
export type ImvicReagentId = 'kovacs' | 'methyl_red' | 'barritts_a' | 'barritts_b';
export type ImvicSceneId = 'inoculation' | 'reagents' | 'reading';

export interface ImvicOrganismProfile {
  id: ImvicOrganismId;
  nameEn: string;
  nameAr: string;
  shortName: string;
  atccStrain: string;
  standardRef: string;
  sampleCode: string;
  imvic: {
    I: ImvicSign;
    M: ImvicSign;
    Vi: ImvicSign;
    C: ImvicSign;
  };
  imvicCode: string;
  tsi: {
    slantButt: TsiSlantButtCode;
    gas: ImvicSign;
    h2s: ImvicSign;
  };
  tsiCode: string;
  clinicalNoteAr: string;
  clinicalNoteEn: string;
}

export const IMVIC_ORGANISM_PROFILES: Readonly<Record<ImvicOrganismId, ImvicOrganismProfile>> = {
  e_coli: {
    id: 'e_coli',
    nameEn: 'Escherichia coli',
    nameAr: 'الإشريكية القولونية (Escherichia coli)',
    shortName: 'E. coli',
    atccStrain: 'ATCC 8739',
    standardRef: 'USP <62>',
    sampleCode: 'ENT-62-104',
    imvic: { I: '+', M: '+', Vi: '-', C: '-' },
    imvicCode: '+ + - -',
    tsi: { slantButt: 'A/A', gas: '+', h2s: '-' },
    tsiCode: 'A/A, Gas +, H₂S −',
    clinicalNoteAr:
      'تُنتج الإندول من التريبتوفان وتُجري تخميراً حمضياً مختلطاً (MR +) وتخمّر اللاكتوز/السكروز/الغلوكوز مع إطلاق غاز (A/A, Gas +) دون إنتاج H₂S أو استهلاك السترات.',
    clinicalNoteEn:
      'Produces indole from tryptophan, performs mixed-acid fermentation (MR +), and ferments lactose/sucrose/glucose with gas production (A/A, Gas +), without H₂S or citrate utilization.',
  },
  salmonella: {
    id: 'salmonella',
    nameEn: 'Salmonella enterica',
    nameAr: 'السالمونيلا المعوية (Salmonella enterica)',
    shortName: 'S. enterica',
    atccStrain: 'ATCC 14028',
    standardRef: 'USP <62> / ISO 6579',
    sampleCode: 'ENT-65-208',
    imvic: { I: '-', M: '+', Vi: '-', C: '+' },
    imvicCode: '- + - +',
    tsi: { slantButt: 'K/A', gas: '+', h2s: '+' },
    tsiCode: 'K/A, Gas +, H₂S +',
    clinicalNoteAr:
      'غير مخمّرة للاكتوز فتُظهر سطحاً قلوياً أحمر وقعراً حمضياً أصفر (K/A) مع راسب FeS أسود كثيف (H₂S +) وغاز، وتستهلك السترات (+ Citrate) بينما الإندول و VP سلبيان.',
    clinicalNoteEn:
      'Non-lactose fermenter producing an alkaline red slant over an acid yellow butt (K/A) with heavy black FeS precipitate (H₂S +) and gas; MR + and Citrate +, Indole − and VP −.',
  },
  e_aerogenes: {
    id: 'e_aerogenes',
    nameEn: 'Enterobacter aerogenes',
    nameAr: 'الأمعائية الهوائية (Enterobacter aerogenes)',
    shortName: 'E. aerogenes',
    atccStrain: 'ATCC 13048',
    standardRef: 'ISO 21528 / FDA BAM',
    sampleCode: 'ENT-28-315',
    imvic: { I: '-', M: '-', Vi: '+', C: '+' },
    imvicCode: '- - + +',
    tsi: { slantButt: 'A/A', gas: '+', h2s: '-' },
    tsiCode: 'A/A, Gas +, H₂S −',
    clinicalNoteAr:
      'تسلك مسار بوتانيديول لإنتاج الأسيتوين (VP + بحلقة قرمزية) وتستهلك السترات (Citrate + بأزرق بروسي)، وتخمّر اللاكتوز والغلوكوز بقوة مع غاز (A/A, Gas +) دون إندول أو H₂S.',
    clinicalNoteEn:
      'Uses the 2,3-butanediol pathway producing acetoin (VP + crimson-pink top layer), utilizes Simmons citrate (Prussian blue +), and ferments lactose/glucose with gas (A/A, Gas +), Indole − and H₂S −.',
  },
};

export const IMVIC_ORGANISM_LIST: readonly ImvicOrganismProfile[] = [
  IMVIC_ORGANISM_PROFILES.e_coli,
  IMVIC_ORGANISM_PROFILES.salmonella,
  IMVIC_ORGANISM_PROFILES.e_aerogenes,
];

export const REQUIRED_REAGENT_DROPS = 5;
export const WIRE_SAFE_TEMP_C = 65;
export const WIRE_RED_HOT_TEMP_C = 850;
export const WIRE_AMBIENT_TEMP_C = 25;

export interface ToolThermalState {
  sterile: boolean;
  flameProgress: number; // 0..100
  tempC: number; // 25..850
  loadedWithColony: boolean;
}

export interface ImvicTsiState {
  scene: ImvicSceneId;
  targetOrganism: ImvicOrganismId;

  // Scene 1: Aseptic Inoculation & Incubation
  burnerOn: boolean;
  tools: Record<ImvicToolId, ToolThermalState>;
  tryptoneSwirlPct: number; // 0..100
  tryptoneInoculated: boolean;
  mrSwirlPct: number;
  mrInoculated: boolean;
  vpSwirlPct: number;
  vpInoculated: boolean;
  citrateStreakPct: number;
  citrateInoculated: boolean;
  tsiStabDepthPct: number; // 0..100 (>= 85 counts as deep anaerobic butt stab)
  tsiStabbed: boolean;
  tsiStreakPct: number;
  tsiStreaked: boolean;
  rackInIncubator: boolean;
  incubationComplete: boolean;

  // Scene 1 mistake physics
  asepticViolations: number;
  hotKillCount: number;
  citrateStabMistakes: number;
  wrongToolMistakes: number;

  // Scene 2: Chemical Reagents & VP Aeration
  kovacsDrops: number; // 0..5
  mrDrops: number; // 0..5
  barrittsADrops: number; // 0..5
  barrittsBDrops: number; // 0..5
  vpAerationPct: number; // 0..100
  vpAerated: boolean;
  reagentOrderViolations: number;
  wrongTubeViolations: number;

  // Scene 3: Tube Reading & Final Verdict
  inspectedTube: ImvicTubeId | null;
  recordedImvic: {
    I: ImvicSign | null;
    M: ImvicSign | null;
    Vi: ImvicSign | null;
    C: ImvicSign | null;
  };
  recordedTsiSlantButt: TsiSlantButtCode | null;
  recordedTsiGas: ImvicSign | null;
  recordedTsiH2s: ImvicSign | null;
  selectedOrganism: ImvicOrganismId | null;
  submitted: boolean;
}

export interface ImvicTsiEvaluation {
  score: number;
  passed: boolean;
  xpEarned: number;
  scene1Points: number;
  scene2Points: number;
  imvicPoints: number;
  tsiPoints: number;
  organismPoints: number;
  imvicChecks: {
    I: boolean;
    M: boolean;
    Vi: boolean;
    C: boolean;
  };
  imvicAllOk: boolean;
  tsiChecks: {
    slantButt: boolean;
    gas: boolean;
    h2s: boolean;
  };
  tsiAllOk: boolean;
  organismOk: boolean;
  totalMistakes: number;
}

export const IMVIC_COMPENDIAL_REFERENCE = {
  standardCode: 'USP <62> · ISO 21528 · FDA BAM',
  standardTitle: {
    ar: 'الكشف الميكروبيولوجي والتعريف الكيميائي الحيوي لعائلة الأمعائيات (Enterobacteriaceae)',
    en: 'Microbiological Examination & Biochemical Differentiation of Enterobacteriaceae',
  },
  summary: {
    ar: 'تجمع سلسلة IMViC (الإندول، أحمر الميثيل، فوغس-بروسكاور، سترات سيمونز) مع وسط الحديد ثلاثي السكر (TSI Agar) بين 7 خصائص استقلابية حاسمة للتفريق الدستوري بين الإشريكية القولونية والسالمونيلا والأمعائية في مختبرات الجودة الدوائية والغذائية والسريرية.',
    en: 'Combining the 4-test IMViC battery (Indole, Methyl Red, Voges-Proskauer, Simmons Citrate) with Triple Sugar Iron (TSI) agar resolves 7 diagnostic metabolic traits to differentiate E. coli, Salmonella enterica, and Enterobacter aerogenes in pharmaceutical, food, and clinical QC.',
  },
  whyWeTest: {
    ar: 'يُعد غياب E. coli و Salmonella spp. شرطاً دستورياً إلزامياً في USP <62> و ISO 6579 و ISO 21528 قبل الإفراج عن المستحضرات الصيدلانية والأغذية، وتمنع التفاعلات الكيميائية الحيوية المزدوجة أي التباس بين العصيات السالبة لغرام.',
    en: 'Absence of E. coli and Salmonella spp. is mandatory under USP <62>, ISO 6579, and ISO 21528 prior to pharmaceutical or food batch release; paired IMViC + TSI profiling prevents misidentification among enteric Gram-negative rods.',
  },
  industries: {
    ar: ['ضبط الجودة الدوائي USP <62>', 'سلامة الغذاء ISO 21528 / ISO 6579', 'المختبرات السريرية والجامعية'],
    en: ['Pharmaceutical QC (USP <62>)', 'Food Safety (ISO 21528 / ISO 6579)', 'Clinical & University Microbiology'],
  },
} as const;

export function pickRandomImvicOrganism(rng: () => number = Math.random): ImvicOrganismId {
  const ids: readonly ImvicOrganismId[] = ['e_coli', 'salmonella', 'e_aerogenes'];
  const raw = Math.floor(Math.max(0, Math.min(0.999999, rng())) * ids.length);
  return ids[raw] ?? 'e_coli';
}

export function getImvicOrganismProfile(id: ImvicOrganismId): ImvicOrganismProfile {
  return IMVIC_ORGANISM_PROFILES[id];
}

function makeFreshTool(): ToolThermalState {
  return {
    sterile: false,
    flameProgress: 0,
    tempC: WIRE_AMBIENT_TEMP_C,
    loadedWithColony: false,
  };
}

export function createInitialImvicTsiState(
  organismOverride?: ImvicOrganismId,
  rng: () => number = Math.random
): ImvicTsiState {
  const targetOrganism = organismOverride ?? pickRandomImvicOrganism(rng);
  return {
    scene: 'inoculation',
    targetOrganism,

    burnerOn: false,
    tools: {
      loop: makeFreshTool(),
      needle: makeFreshTool(),
    },
    tryptoneSwirlPct: 0,
    tryptoneInoculated: false,
    mrSwirlPct: 0,
    mrInoculated: false,
    vpSwirlPct: 0,
    vpInoculated: false,
    citrateStreakPct: 0,
    citrateInoculated: false,
    tsiStabDepthPct: 0,
    tsiStabbed: false,
    tsiStreakPct: 0,
    tsiStreaked: false,
    rackInIncubator: false,
    incubationComplete: false,

    asepticViolations: 0,
    hotKillCount: 0,
    citrateStabMistakes: 0,
    wrongToolMistakes: 0,

    kovacsDrops: 0,
    mrDrops: 0,
    barrittsADrops: 0,
    barrittsBDrops: 0,
    vpAerationPct: 0,
    vpAerated: false,
    reagentOrderViolations: 0,
    wrongTubeViolations: 0,

    inspectedTube: 'tsi',
    recordedImvic: { I: null, M: null, Vi: null, C: null },
    recordedTsiSlantButt: null,
    recordedTsiGas: null,
    recordedTsiH2s: null,
    selectedOrganism: null,
    submitted: false,
  };
}

// ==================== SCENE 1: ASEPTIC INOCULATION & INCUBATION ====================

export function toggleBunsenBurner(state: ImvicTsiState): ImvicTsiState {
  return { ...state, burnerOn: !state.burnerOn };
}

export function heatToolInFlame(
  state: ImvicTsiState,
  toolId: ImvicToolId,
  deltaProgress: number
): { nextState: ImvicTsiState; status: 'heating' | 'sterilized' | 'burner-off' } {
  if (!state.burnerOn) {
    return { nextState: state, status: 'burner-off' };
  }
  const tool = state.tools[toolId];
  const nextProg = Math.min(100, Math.max(0, tool.flameProgress + deltaProgress));
  const nextTemp = Math.min(
    WIRE_RED_HOT_TEMP_C,
    Math.round(WIRE_AMBIENT_TEMP_C + (WIRE_RED_HOT_TEMP_C - WIRE_AMBIENT_TEMP_C) * (nextProg / 100))
  );
  const becameSterile = nextProg >= 100;
  const nextTool: ToolThermalState = {
    sterile: tool.sterile || becameSterile,
    flameProgress: nextProg,
    tempC: nextTemp,
    loadedWithColony: false, // Flame incinerates any previous colony
  };
  return {
    nextState: {
      ...state,
      tools: { ...state.tools, [toolId]: nextTool },
    },
    status: becameSterile ? 'sterilized' : 'heating',
  };
}

export function coolToolInAir(
  state: ImvicTsiState,
  toolId: ImvicToolId,
  deltaTempC: number
): ImvicTsiState {
  const tool = state.tools[toolId];
  if (tool.tempC <= WIRE_AMBIENT_TEMP_C) return state;
  const nextTemp = Math.max(WIRE_AMBIENT_TEMP_C, tool.tempC - Math.abs(deltaTempC));
  return {
    ...state,
    tools: {
      ...state.tools,
      [toolId]: { ...tool, tempC: nextTemp },
    },
  };
}

export function isToolReadyForColony(tool: ToolThermalState): boolean {
  return tool.sterile && tool.tempC <= WIRE_SAFE_TEMP_C;
}

export function pickColonyWithTool(
  state: ImvicTsiState,
  toolId: ImvicToolId
): {
  nextState: ImvicTsiState;
  status: 'picked' | 'hot-killed' | 'unsterile' | 'already-loaded';
} {
  const tool = state.tools[toolId];
  if (tool.loadedWithColony) {
    return { nextState: state, status: 'already-loaded' };
  }
  if (tool.tempC > WIRE_SAFE_TEMP_C) {
    return {
      nextState: {
        ...state,
        hotKillCount: state.hotKillCount + 1,
      },
      status: 'hot-killed',
    };
  }
  if (!tool.sterile) {
    return {
      nextState: {
        ...state,
        asepticViolations: state.asepticViolations + 1,
        tools: {
          ...state.tools,
          [toolId]: { ...tool, loadedWithColony: true },
        },
      },
      status: 'unsterile',
    };
  }
  return {
    nextState: {
      ...state,
      tools: {
        ...state.tools,
        [toolId]: { ...tool, loadedWithColony: true },
      },
    },
    status: 'picked',
  };
}

export function swirlBrothTube(
  state: ImvicTsiState,
  tube: 'tryptone' | 'mr' | 'vp',
  toolId: ImvicToolId,
  deltaProgress: number
): {
  nextState: ImvicTsiState;
  status: 'swirling' | 'inoculated' | 'need-loop' | 'no-colony' | 'hot-wire' | 'already-done';
} {
  if (toolId !== 'loop') {
    return {
      nextState: { ...state, wrongToolMistakes: state.wrongToolMistakes + 1 },
      status: 'need-loop',
    };
  }
  const doneFlag =
    tube === 'tryptone'
      ? state.tryptoneInoculated
      : tube === 'mr'
        ? state.mrInoculated
        : state.vpInoculated;
  if (doneFlag) return { nextState: state, status: 'already-done' };

  const tool = state.tools.loop;
  if (tool.tempC > WIRE_SAFE_TEMP_C) {
    return { nextState: state, status: 'hot-wire' };
  }
  if (!tool.loadedWithColony) {
    return { nextState: state, status: 'no-colony' };
  }

  const prevPct =
    tube === 'tryptone'
      ? state.tryptoneSwirlPct
      : tube === 'mr'
        ? state.mrSwirlPct
        : state.vpSwirlPct;
  const nextPct = Math.min(100, prevPct + Math.max(0, deltaProgress));
  const finished = nextPct >= 100;

  const updatedTool: ToolThermalState = finished
    ? { ...tool, loadedWithColony: false }
    : tool;

  const nextState: ImvicTsiState = {
    ...state,
    tools: { ...state.tools, loop: updatedTool },
    ...(tube === 'tryptone'
      ? { tryptoneSwirlPct: nextPct, tryptoneInoculated: finished }
      : tube === 'mr'
        ? { mrSwirlPct: nextPct, mrInoculated: finished }
        : { vpSwirlPct: nextPct, vpInoculated: finished }),
  };

  return { nextState, status: finished ? 'inoculated' : 'swirling' };
}

export function streakCitrateSlant(
  state: ImvicTsiState,
  toolId: ImvicToolId,
  deltaProgress: number,
  isInButtZone: boolean
): {
  nextState: ImvicTsiState;
  status:
    | 'streaking'
    | 'inoculated'
    | 'stab-mistake'
    | 'need-needle'
    | 'no-colony'
    | 'already-done';
} {
  if (toolId !== 'needle') {
    return {
      nextState: { ...state, wrongToolMistakes: state.wrongToolMistakes + 1 },
      status: 'need-needle',
    };
  }
  if (state.citrateInoculated) return { nextState: state, status: 'already-done' };
  const tool = state.tools.needle;
  if (!tool.loadedWithColony) {
    return { nextState: state, status: 'no-colony' };
  }
  if (isInButtZone) {
    return {
      nextState: { ...state, citrateStabMistakes: state.citrateStabMistakes + 1 },
      status: 'stab-mistake',
    };
  }

  const nextPct = Math.min(100, state.citrateStreakPct + Math.max(0, deltaProgress));
  const finished = nextPct >= 100;
  return {
    nextState: {
      ...state,
      citrateStreakPct: nextPct,
      citrateInoculated: finished,
      tools: {
        ...state.tools,
        needle: finished ? { ...tool, loadedWithColony: false } : tool,
      },
    },
    status: finished ? 'inoculated' : 'streaking',
  };
}

export function inoculateTsiTube(
  state: ImvicTsiState,
  toolId: ImvicToolId,
  action: { kind: 'stab'; depthPct: number } | { kind: 'streak'; deltaProgress: number }
): {
  nextState: ImvicTsiState;
  status:
    | 'stabbing'
    | 'stabbed'
    | 'streaking'
    | 'complete'
    | 'stab-first'
    | 'need-needle'
    | 'no-colony'
    | 'already-done';
} {
  if (toolId !== 'needle') {
    return {
      nextState: { ...state, wrongToolMistakes: state.wrongToolMistakes + 1 },
      status: 'need-needle',
    };
  }
  if (state.tsiStabbed && state.tsiStreaked) {
    return { nextState: state, status: 'already-done' };
  }
  const tool = state.tools.needle;
  if (!tool.loadedWithColony) {
    return { nextState: state, status: 'no-colony' };
  }

  if (action.kind === 'stab') {
    if (state.tsiStabbed) return { nextState: state, status: 'stabbed' };
    const nextDepth = Math.min(100, Math.max(state.tsiStabDepthPct, action.depthPct));
    const reachedButt = nextDepth >= 85;
    return {
      nextState: {
        ...state,
        tsiStabDepthPct: nextDepth,
        tsiStabbed: reachedButt,
      },
      status: reachedButt ? 'stabbed' : 'stabbing',
    };
  }

  // Fishtail streak across the slanted aerobic surface
  if (!state.tsiStabbed) {
    return { nextState: state, status: 'stab-first' };
  }
  const nextStreak = Math.min(100, state.tsiStreakPct + Math.max(0, action.deltaProgress));
  const finished = nextStreak >= 100;
  return {
    nextState: {
      ...state,
      tsiStreakPct: nextStreak,
      tsiStreaked: finished,
      tools: {
        ...state.tools,
        needle: finished ? { ...tool, loadedWithColony: false } : tool,
      },
    },
    status: finished ? 'complete' : 'streaking',
  };
}

export function areAllFiveTubesInoculated(state: ImvicTsiState): boolean {
  return (
    state.tryptoneInoculated &&
    state.mrInoculated &&
    state.vpInoculated &&
    state.citrateInoculated &&
    state.tsiStabbed &&
    state.tsiStreaked
  );
}

export function countInoculatedTubes(state: ImvicTsiState): number {
  let n = 0;
  if (state.tryptoneInoculated) n += 1;
  if (state.mrInoculated) n += 1;
  if (state.vpInoculated) n += 1;
  if (state.citrateInoculated) n += 1;
  if (state.tsiStabbed && state.tsiStreaked) n += 1;
  return n;
}

export function incubateRack(state: ImvicTsiState): {
  nextState: ImvicTsiState;
  status: 'incubated' | 'incomplete-tubes' | 'already-incubated';
} {
  if (state.incubationComplete) {
    return { nextState: state, status: 'already-incubated' };
  }
  if (!areAllFiveTubesInoculated(state)) {
    return { nextState: state, status: 'incomplete-tubes' };
  }
  return {
    nextState: {
      ...state,
      rackInIncubator: true,
      incubationComplete: true,
      burnerOn: false,
    },
    status: 'incubated',
  };
}

export function advanceToReagentsScene(state: ImvicTsiState): ImvicTsiState {
  if (!state.incubationComplete) return state;
  return { ...state, scene: 'reagents' };
}

// ==================== SCENE 2: CHEMICAL REAGENTS & VP AERATION ====================

export function dispenseReagentDrop(
  state: ImvicTsiState,
  reagent: ImvicReagentId,
  targetTube: ImvicTubeId
): {
  nextState: ImvicTsiState;
  status: 'drop-added' | 'reagent-complete' | 'order-error' | 'wrong-tube' | 'already-full';
} {
  // Verify reagent matches the intended tube
  const expectedTube: Record<ImvicReagentId, ImvicTubeId> = {
    kovacs: 'tryptone',
    methyl_red: 'mr',
    barritts_a: 'vp',
    barritts_b: 'vp',
  };

  if (expectedTube[reagent] !== targetTube) {
    return {
      nextState: {
        ...state,
        wrongTubeViolations: state.wrongTubeViolations + 1,
      },
      status: 'wrong-tube',
    };
  }

  // Enforce strict Voges-Proskauer reagent order: Barritt's A (α-naphthol) MUST precede Barritt's B (40% KOH)!
  if (reagent === 'barritts_b' && state.barrittsADrops < REQUIRED_REAGENT_DROPS) {
    return {
      nextState: {
        ...state,
        reagentOrderViolations: state.reagentOrderViolations + 1,
      },
      status: 'order-error',
    };
  }

  if (reagent === 'kovacs') {
    if (state.kovacsDrops >= REQUIRED_REAGENT_DROPS) {
      return { nextState: state, status: 'already-full' };
    }
    const nextDrops = Math.min(REQUIRED_REAGENT_DROPS, state.kovacsDrops + 1);
    return {
      nextState: { ...state, kovacsDrops: nextDrops },
      status: nextDrops >= REQUIRED_REAGENT_DROPS ? 'reagent-complete' : 'drop-added',
    };
  }

  if (reagent === 'methyl_red') {
    if (state.mrDrops >= REQUIRED_REAGENT_DROPS) {
      return { nextState: state, status: 'already-full' };
    }
    const nextDrops = Math.min(REQUIRED_REAGENT_DROPS, state.mrDrops + 1);
    return {
      nextState: { ...state, mrDrops: nextDrops },
      status: nextDrops >= REQUIRED_REAGENT_DROPS ? 'reagent-complete' : 'drop-added',
    };
  }

  if (reagent === 'barritts_a') {
    if (state.barrittsADrops >= REQUIRED_REAGENT_DROPS) {
      return { nextState: state, status: 'already-full' };
    }
    const nextDrops = Math.min(REQUIRED_REAGENT_DROPS, state.barrittsADrops + 1);
    return {
      nextState: { ...state, barrittsADrops: nextDrops },
      status: nextDrops >= REQUIRED_REAGENT_DROPS ? 'reagent-complete' : 'drop-added',
    };
  }

  // barritts_b
  if (state.barrittsBDrops >= REQUIRED_REAGENT_DROPS) {
    return { nextState: state, status: 'already-full' };
  }
  const nextDrops = Math.min(REQUIRED_REAGENT_DROPS, state.barrittsBDrops + 1);
  return {
    nextState: { ...state, barrittsBDrops: nextDrops },
    status: nextDrops >= REQUIRED_REAGENT_DROPS ? 'reagent-complete' : 'drop-added',
  };
}

export function aerateVpTube(
  state: ImvicTsiState,
  deltaProgress: number
): { nextState: ImvicTsiState; status: 'aerating' | 'aerated' | 'need-reagents' | 'already-done' } {
  if (state.vpAerated) return { nextState: state, status: 'already-done' };
  if (
    state.barrittsADrops < REQUIRED_REAGENT_DROPS ||
    state.barrittsBDrops < REQUIRED_REAGENT_DROPS
  ) {
    return { nextState: state, status: 'need-reagents' };
  }
  const nextPct = Math.min(100, state.vpAerationPct + Math.max(0, deltaProgress));
  const done = nextPct >= 100;
  return {
    nextState: {
      ...state,
      vpAerationPct: nextPct,
      vpAerated: done,
    },
    status: done ? 'aerated' : 'aerating',
  };
}

export function areAllReagentsComplete(state: ImvicTsiState): boolean {
  return (
    state.kovacsDrops >= REQUIRED_REAGENT_DROPS &&
    state.mrDrops >= REQUIRED_REAGENT_DROPS &&
    state.barrittsADrops >= REQUIRED_REAGENT_DROPS &&
    state.barrittsBDrops >= REQUIRED_REAGENT_DROPS &&
    state.vpAerated
  );
}

export function advanceToReadingScene(state: ImvicTsiState): ImvicTsiState {
  if (!areAllReagentsComplete(state)) return state;
  return { ...state, scene: 'reading', inspectedTube: 'tsi' };
}

// ==================== SCENE 3: RECORDING & EVALUATION ====================

export function setInspectedTube(state: ImvicTsiState, tube: ImvicTubeId): ImvicTsiState {
  return { ...state, inspectedTube: tube };
}

export function recordImvicSign(
  state: ImvicTsiState,
  key: 'I' | 'M' | 'Vi' | 'C',
  sign: ImvicSign
): ImvicTsiState {
  return {
    ...state,
    recordedImvic: { ...state.recordedImvic, [key]: sign },
  };
}

export function recordTsiSlantButt(
  state: ImvicTsiState,
  code: TsiSlantButtCode
): ImvicTsiState {
  return { ...state, recordedTsiSlantButt: code };
}

export function recordTsiGas(state: ImvicTsiState, sign: ImvicSign): ImvicTsiState {
  return { ...state, recordedTsiGas: sign };
}

export function recordTsiH2s(state: ImvicTsiState, sign: ImvicSign): ImvicTsiState {
  return { ...state, recordedTsiH2s: sign };
}

export function selectImvicOrganism(
  state: ImvicTsiState,
  organism: ImvicOrganismId
): ImvicTsiState {
  return { ...state, selectedOrganism: organism };
}

export function isReadyToSubmitImvicTsi(state: ImvicTsiState): boolean {
  return (
    state.recordedImvic.I !== null &&
    state.recordedImvic.M !== null &&
    state.recordedImvic.Vi !== null &&
    state.recordedImvic.C !== null &&
    state.recordedTsiSlantButt !== null &&
    state.recordedTsiGas !== null &&
    state.recordedTsiH2s !== null &&
    state.selectedOrganism !== null
  );
}

export function evaluateImvicTsiRun(state: ImvicTsiState): ImvicTsiEvaluation {
  const profile = getImvicOrganismProfile(state.targetOrganism);

  // Scene 1: 30 points (aseptic inoculation + TSI stab/streak + incubation)
  let scene1Points = areAllFiveTubesInoculated(state) && state.incubationComplete ? 30 : 0;
  scene1Points = Math.max(
    0,
    scene1Points -
      state.asepticViolations * 6 -
      state.hotKillCount * 4 -
      state.citrateStabMistakes * 5
  );

  // Scene 2: 20 points (reagents + Barritt's A->B order + VP aeration)
  let scene2Points = areAllReagentsComplete(state) ? 20 : 0;
  scene2Points = Math.max(
    0,
    scene2Points - state.reagentOrderViolations * 6 - state.wrongTubeViolations * 4
  );

  // Scene 3: IMViC (20 pts = 5 each)
  const imvicChecks = {
    I: state.recordedImvic.I === profile.imvic.I,
    M: state.recordedImvic.M === profile.imvic.M,
    Vi: state.recordedImvic.Vi === profile.imvic.Vi,
    C: state.recordedImvic.C === profile.imvic.C,
  };
  const imvicPoints =
    (imvicChecks.I ? 5 : 0) +
    (imvicChecks.M ? 5 : 0) +
    (imvicChecks.Vi ? 5 : 0) +
    (imvicChecks.C ? 5 : 0);
  const imvicAllOk = imvicChecks.I && imvicChecks.M && imvicChecks.Vi && imvicChecks.C;

  // Scene 3: TSI (20 pts = 10 Slant/Butt + 5 Gas + 5 H2S)
  const tsiChecks = {
    slantButt: state.recordedTsiSlantButt === profile.tsi.slantButt,
    gas: state.recordedTsiGas === profile.tsi.gas,
    h2s: state.recordedTsiH2s === profile.tsi.h2s,
  };
  const tsiPoints =
    (tsiChecks.slantButt ? 10 : 0) + (tsiChecks.gas ? 5 : 0) + (tsiChecks.h2s ? 5 : 0);
  const tsiAllOk = tsiChecks.slantButt && tsiChecks.gas && tsiChecks.h2s;

  // Scene 3: Organism Verdict (10 pts)
  const organismOk = state.selectedOrganism === state.targetOrganism;
  const organismPoints = organismOk ? 10 : 0;

  const score = Math.max(
    0,
    Math.min(100, scene1Points + scene2Points + imvicPoints + tsiPoints + organismPoints)
  );
  const passed = score >= 80 && organismOk && imvicAllOk && tsiAllOk;
  const xpEarned = passed ? 440 : Math.round((score / 100) * 200);
  const totalMistakes =
    state.asepticViolations +
    state.hotKillCount +
    state.citrateStabMistakes +
    state.reagentOrderViolations +
    state.wrongTubeViolations;

  return {
    score,
    passed,
    xpEarned,
    scene1Points,
    scene2Points,
    imvicPoints,
    tsiPoints,
    organismPoints,
    imvicChecks,
    imvicAllOk,
    tsiChecks,
    tsiAllOk,
    organismOk,
    totalMistakes,
  };
}

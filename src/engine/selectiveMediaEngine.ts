import { LocalizedText } from '../types/lab';

export type SmOrganismId = 's_aureus' | 'e_coli' | 's_enterica' | 's_epidermidis';

export type SmPlateId = 'mac' | 'msa' | 'blood';

export type SmSampleSourceId = 'tsb' | 'master';

export type SmSceneId = 1 | 2 | 3;

export type SmLoopState = 'unsterile' | 'heating' | 'hot' | 'cooled' | 'loaded';

export type SmMacObservation = 'no_growth' | 'pink_lac_pos' | 'colorless_lac_neg';

export type SmMsaObservation = 'no_growth' | 'yellow_man_pos' | 'pink_man_neg';

export type SmBloodObservation = 'beta' | 'alpha' | 'gamma';

export interface SmOrganismProfile {
  id: SmOrganismId;
  name: LocalizedText;
  shortName: string;
  atcc: string;
  gramReaction: LocalizedText;
  expectedMac: SmMacObservation;
  expectedMsa: SmMsaObservation;
  expectedBlood: SmBloodObservation;
  macGrowth: boolean;
  msaGrowth: boolean;
  bloodGrowth: boolean;
  clinicalNote: LocalizedText;
}

export const SM_ORGANISMS: Record<SmOrganismId, SmOrganismProfile> = {
  s_aureus: {
    id: 's_aureus',
    name: {
      ar: 'المكورات العنقودية الذهبية (Staphylococcus aureus)',
      en: 'Staphylococcus aureus',
    },
    shortName: 'S. aureus',
    atcc: 'ATCC 6538',
    gramReaction: { ar: 'مكورات موجبة لغرام', en: 'Gram-positive cocci' },
    expectedMac: 'no_growth',
    expectedMsa: 'yellow_man_pos',
    expectedBlood: 'beta',
    macGrowth: false,
    msaGrowth: true,
    bloodGrowth: true,
    clinicalNote: {
      ar: 'تُثبَّط S. aureus على MacConkey بأملاح الصفراء والبنفسج البلوري، لكنها تتحمل 7.5% NaCl على MSA وتخمّر المانيتول فتحوّل أحمر الفينول إلى الأصفر الساطع، وتُحدث تحللاً دموياً بيتا (β) شفافاً واضحاً حول مستعمراتها على آغار الدم.',
      en: 'S. aureus is inhibited on MacConkey by bile salts & crystal violet, thrives on 7.5% NaCl MSA fermenting mannitol (bright yellow phenol red shift), and produces unmistakable clear β-hemolysis zones on 5% Sheep Blood Agar.',
    },
  },
  e_coli: {
    id: 'e_coli',
    name: {
      ar: 'الإشريكية القولونية (Escherichia coli)',
      en: 'Escherichia coli',
    },
    shortName: 'E. coli',
    atcc: 'ATCC 8739',
    gramReaction: { ar: 'عصيّات سالبة لغرام', en: 'Gram-negative rods' },
    expectedMac: 'pink_lac_pos',
    expectedMsa: 'no_growth',
    expectedBlood: 'gamma',
    macGrowth: true,
    msaGrowth: false,
    bloodGrowth: true,
    clinicalNote: {
      ar: 'تنمو E. coli بغزارة على MacConkey وتخمّر اللاكتوز معطيةً مستعمرات وردية–حمراء ساطعة مع ترسّب أملاح الصفراء حولها، وتُثبَّط تماماً بالملوحة العالية (7.5% NaCl) على MSA، وتنمو على آغار الدم بمستعمرات رمادية غير محلّلة (γ).',
      en: 'E. coli grows robustly on MacConkey fermenting lactose into bright pink-red colonies with bile salt precipitation, is completely inhibited by 7.5% NaCl on MSA, and shows greyish non-hemolytic (γ) colonies on Blood Agar.',
    },
  },
  s_enterica: {
    id: 's_enterica',
    name: {
      ar: 'السالمونيلا المعوية (Salmonella enterica)',
      en: 'Salmonella enterica',
    },
    shortName: 'S. enterica',
    atcc: 'ATCC 14028',
    gramReaction: { ar: 'عصيّات سالبة لغرام', en: 'Gram-negative rods' },
    expectedMac: 'colorless_lac_neg',
    expectedMsa: 'no_growth',
    expectedBlood: 'gamma',
    macGrowth: true,
    msaGrowth: false,
    bloodGrowth: true,
    clinicalNote: {
      ar: 'تنمو Salmonella enterica على MacConkey دون تخمير اللاكتوز فتظهر مستعمراتها شفافة شاحبة (عديمة اللون)، وتُثبَّط على MSA بتركيز الملح المرتفع (7.5% NaCl)، وتظهر غير محلّلة للدم (γ) على آغار الدم.',
      en: 'Salmonella enterica grows on MacConkey as pale, colorless translucent non-lactose-fermenting colonies, is inhibited by 7.5% NaCl on MSA, and produces non-hemolytic (γ) colonies on 5% Sheep Blood Agar.',
    },
  },
  s_epidermidis: {
    id: 's_epidermidis',
    name: {
      ar: 'المكورات العنقودية البشروية (Staphylococcus epidermidis)',
      en: 'Staphylococcus epidermidis',
    },
    shortName: 'S. epidermidis',
    atcc: 'ATCC 12228',
    gramReaction: { ar: 'مكورات موجبة لغرام', en: 'Gram-positive cocci' },
    expectedMac: 'no_growth',
    expectedMsa: 'pink_man_neg',
    expectedBlood: 'gamma',
    macGrowth: false,
    msaGrowth: true,
    bloodGrowth: true,
    clinicalNote: {
      ar: 'تُثبَّط S. epidermidis على MacConkey كسائر الموجبات لغرام، وتتحمل 7.5% NaCl على MSA لكنها لا تخمّر المانيتول فيبقى الآغار وردياً–أحمر، وتنمو على آغار الدم بمستعمرات بيضاء دون تحلل دموي (γ).',
      en: 'S. epidermidis is inhibited on MacConkey, tolerates 7.5% NaCl on MSA without fermenting mannitol (agar stays pink-red), and forms porcelain-white non-hemolytic (γ) colonies on Blood Agar.',
    },
  },
};

export const SM_ORGANISM_LIST: SmOrganismId[] = [
  's_aureus',
  'e_coli',
  's_enterica',
  's_epidermidis',
];

export const SM_PLATE_LIST: SmPlateId[] = ['mac', 'msa', 'blood'];

export interface SmPlateMeta {
  id: SmPlateId;
  shortCode: string;
  name: LocalizedText;
  selectiveAgent: LocalizedText;
  indicator: LocalizedText;
  agarBaseHex: string;
  agarRimHex: string;
}

export const SM_PLATES_META: Record<SmPlateId, SmPlateMeta> = {
  mac: {
    id: 'mac',
    shortCode: 'MAC',
    name: { ar: 'آغار ماكونكي (MacConkey)', en: 'MacConkey Agar (MAC)' },
    selectiveAgent: {
      ar: 'أملاح الصفراء والبنفسج البلوري (تثبط الموجبة لغرام)',
      en: 'Bile salts & Crystal Violet (inhibit Gram-positive)',
    },
    indicator: {
      ar: 'أحمر متعادل + لاكتوز (وردي Lac+ / شفاف Lac−)',
      en: 'Neutral Red + Lactose (Pink Lac+ / Colorless Lac−)',
    },
    agarBaseHex: '#b84a6b',
    agarRimHex: '#882b48',
  },
  msa: {
    id: 'msa',
    shortCode: 'MSA',
    name: { ar: 'آغار ملح المانيتول (MSA 7.5% NaCl)', en: 'Mannitol Salt Agar (7.5% NaCl)' },
    selectiveAgent: {
      ar: 'كلوريد الصوديوم 7.5% (ينتقي المكورات العنقودية المحبة للملح)',
      en: '7.5% NaCl (selects halotolerant Staphylococci)',
    },
    indicator: {
      ar: 'أحمر الفينول + مانيتول (أصفر Man+ / وردي Man−)',
      en: 'Phenol Red + Mannitol (Yellow Man+ / Pink Man−)',
    },
    agarBaseHex: '#e05375',
    agarRimHex: '#b43456',
  },
  blood: {
    id: 'blood',
    shortCode: 'SBA',
    name: { ar: 'آغار دم الغنم 5% (Blood Agar)', en: '5% Sheep Blood Agar' },
    selectiveAgent: {
      ar: 'وسط غني غير انتقائي (ينمّي معظم البكتيريا السريرية)',
      en: 'Enriched non-selective medium (supports fastidious flora)',
    },
    indicator: {
      ar: 'كريات دم حمراء 5% (تحلل بيتا β / ألفا α / غاما γ)',
      en: '5% Sheep RBCs (β clear / α green / γ no hemolysis)',
    },
    agarBaseHex: '#a51c24',
    agarRimHex: '#781018',
  },
};

export interface SmPlateProgress {
  streakPct: number;
  inoculated: boolean;
  contaminated: boolean;
}

export interface SmLogEntry {
  id: string;
  scene: SmSceneId;
  severity: 'info' | 'success' | 'warning';
  text: LocalizedText;
}

export interface SmState {
  organismId: SmOrganismId;
  activeScene: SmSceneId;

  // Scene 1: Aseptic Streaking & Incubation
  burnerOn: boolean;
  sampleSource: SmSampleSourceId;
  activePlate: SmPlateId;
  loopState: SmLoopState;
  loopHeatPct: number;
  loopTempC: number;
  plates: Record<SmPlateId, SmPlateProgress>;
  incubated: boolean;
  hotKillCount: number;
  contaminationCount: number;

  // Scene 2: Backlit Transilluminator Inspection
  lightBoxPlate: SmPlateId | null;
  backlightOn: boolean;
  inspectedPlates: Record<SmPlateId, boolean>;
  bloodInspectedWithBacklight: boolean;

  // Scene 3: Differential Matrix & Organism Verdict
  recordedMac: SmMacObservation | null;
  recordedMsa: SmMsaObservation | null;
  recordedBlood: SmBloodObservation | null;
  selectedOrganism: SmOrganismId | null;
  submitted: boolean;

  logs: SmLogEntry[];
}

export interface SmEvaluationResult {
  passed: boolean;
  accuracyScore: number;
  xpEarned: number;
  macCorrect: boolean;
  msaCorrect: boolean;
  bloodCorrect: boolean;
  organismCorrect: boolean;
  rows: Array<{
    label: LocalizedText;
    target: LocalizedText;
    yours: LocalizedText;
    inSpec: boolean;
  }>;
  diagnoses: Array<{
    severity: 'success' | 'warning' | 'error';
    title: LocalizedText;
    body: LocalizedText;
  }>;
}

export const SM_XP_REWARD = 460;

export function parseSmOrganismOverride(raw?: string | null): SmOrganismId | null {
  if (!raw) return null;
  const v = raw.trim().toLowerCase();
  if (v === 's_aureus' || v === 'e_coli' || v === 's_enterica' || v === 's_epidermidis') {
    return v;
  }
  return null;
}

export function pickRandomSmOrganism(override?: string | null): SmOrganismId {
  const parsed = parseSmOrganismOverride(override);
  if (parsed) return parsed;
  const idx = Math.floor(Math.random() * SM_ORGANISM_LIST.length);
  return SM_ORGANISM_LIST[idx];
}

export function createInitialSmState(organismId?: SmOrganismId): SmState {
  const chosen = organismId ?? pickRandomSmOrganism();
  return {
    organismId: chosen,
    activeScene: 1,
    burnerOn: false,
    sampleSource: 'tsb',
    activePlate: 'mac',
    loopState: 'unsterile',
    loopHeatPct: 0,
    loopTempC: 25,
    plates: {
      mac: { streakPct: 0, inoculated: false, contaminated: false },
      msa: { streakPct: 0, inoculated: false, contaminated: false },
      blood: { streakPct: 0, inoculated: false, contaminated: false },
    },
    incubated: false,
    hotKillCount: 0,
    contaminationCount: 0,

    lightBoxPlate: null,
    backlightOn: false,
    inspectedPlates: { mac: false, msa: false, blood: false },
    bloodInspectedWithBacklight: false,

    recordedMac: null,
    recordedMsa: null,
    recordedBlood: null,
    selectedOrganism: null,
    submitted: false,

    logs: [
      {
        id: 'sm-init',
        scene: 1,
        severity: 'info',
        text: {
          ar: 'بدء فحص الأوساط الانتقائية والتفريقية (MacConkey و MSA و Blood Agar) وفق USP <62> و ISO 11133.',
          en: 'Started Selective & Differential Media assay (MAC, MSA, 5% Sheep Blood Agar) per USP <62> / ISO 11133.',
        },
      },
    ],
  };
}

function appendLog(
  logs: SmLogEntry[],
  scene: SmSceneId,
  severity: SmLogEntry['severity'],
  text: LocalizedText
): SmLogEntry[] {
  return [
    ...logs.slice(-24),
    {
      id: `sm-log-${logs.length + 1}`,
      scene,
      severity,
      text,
    },
  ];
}

// ---------------------------------------------------------------------------
// Scene 1: Aseptic Streaking & Incubation
// ---------------------------------------------------------------------------

export function toggleSmBurner(state: SmState): SmState {
  const nextOn = !state.burnerOn;
  return {
    ...state,
    burnerOn: nextOn,
    logs: appendLog(state.logs, 1, 'info', {
      ar: nextOn ? 'تم إشعال موقد بنزن لتعقيم عروة التلقيح باللهب.' : 'تم إطفاء موقد بنزن.',
      en: nextOn
        ? 'Ignited Bunsen burner for aseptic loop flame sterilization.'
        : 'Extinguished Bunsen burner.',
    }),
  };
}

export function selectSmSampleSource(state: SmState, source: SmSampleSourceId): SmState {
  if (state.sampleSource === source) return state;
  return {
    ...state,
    sampleSource: source,
    logs: appendLog(state.logs, 1, 'info', {
      ar:
        source === 'tsb'
          ? 'تم اختيار أنبوب مرق TSB كمصدر للعزلة المجهولة.'
          : 'تم اختيار طبق المستعمرات الأم كمصدر للعزلة المجهولة.',
      en:
        source === 'tsb'
          ? 'Selected TSB Broth Tube as unknown isolate source.'
          : 'Selected Master Agar Plate as unknown isolate source.',
    }),
  };
}

export function selectSmActivePlate(state: SmState, plate: SmPlateId): SmState {
  return { ...state, activePlate: plate };
}

export function heatSmLoopInFlame(
  state: SmState,
  deltaPct: number
): { state: SmState; event: 'burner-off' | 'heating' | 'red-hot' } {
  if (!state.burnerOn) {
    return { state, event: 'burner-off' };
  }
  const nextHeat = Math.min(100, state.loopHeatPct + Math.max(0, deltaPct));
  const nextTemp = Math.min(850, Math.round(25 + (nextHeat / 100) * 825));
  const becameHot = state.loopState !== 'hot' && nextHeat >= 100;
  return {
    state: {
      ...state,
      loopHeatPct: nextHeat,
      loopTempC: nextTemp,
      loopState: nextHeat >= 100 ? 'hot' : 'heating',
      logs: becameHot
        ? appendLog(state.logs, 1, 'success', {
            ar: 'تم تعقيم عروة التلقيح حتى الاحمرار (850°م) — اتركها تبرد قليلاً في الهواء.',
            en: 'Inoculating loop flamed red-hot (850 °C) — pause briefly in air to cool.',
          })
        : state.logs,
    },
    event: becameHot ? 'red-hot' : 'heating',
  };
}

export function coolSmLoopInAir(
  state: SmState,
  deltaTempC: number
): { state: SmState; event: 'cooling' | 'cooled' | 'idle' } {
  if (state.loopState !== 'hot' && state.loopState !== 'heating') {
    return { state, event: 'idle' };
  }
  const nextTemp = Math.max(25, Math.round(state.loopTempC - Math.max(0, deltaTempC)));
  const wasRedHot = state.loopState === 'hot';
  if (wasRedHot && nextTemp <= 55) {
    return {
      state: {
        ...state,
        loopTempC: nextTemp,
        loopHeatPct: 0,
        loopState: 'cooled',
        logs: appendLog(state.logs, 1, 'success', {
          ar: 'بردت العروة العقيمة — التقط الآن عينة من مصدر العزلة المجهولة.',
          en: 'Sterile loop cooled — collect inoculum from the unknown sample source.',
        }),
      },
      event: 'cooled',
    };
  }
  return {
    state: {
      ...state,
      loopTempC: nextTemp,
      loopHeatPct: wasRedHot ? state.loopHeatPct : Math.max(0, state.loopHeatPct - 15),
    },
    event: 'cooling',
  };
}

export function pickSmSample(state: SmState): {
  state: SmState;
  event: 'picked' | 'hot-kill' | 'unsterile' | 'already-loaded';
} {
  if (state.loopState === 'loaded') return { state, event: 'already-loaded' };
  if (state.loopState === 'hot' || (state.loopState === 'heating' && state.loopTempC > 120)) {
    return {
      state: {
        ...state,
        hotKillCount: state.hotKillCount + 1,
        loopTempC: 45,
        loopHeatPct: 0,
        loopState: 'cooled',
        logs: appendLog(state.logs, 1, 'warning', {
          ar: 'أزيز حراري! لمس العينة بالعروة الساخنة يقتل الجراثيم — انتظر تبريد العروة دائماً.',
          en: 'Thermal sizzle! Touching the sample with a red-hot loop kills cells — always cool first.',
        }),
      },
      event: 'hot-kill',
    };
  }
  if (state.loopState === 'unsterile' || state.loopState === 'heating') {
    return {
      state: {
        ...state,
        contaminationCount: state.contaminationCount + 1,
        loopState: 'loaded',
        logs: appendLog(state.logs, 1, 'warning', {
          ar: 'تحذير تعقيم: التقاط العينة بعروة غير معقّمة باللهب يعرّض الطبق للتلوث المتقاطع!',
          en: 'Aseptic warning: Collecting inoculum with an unflamed loop risks cross-contamination!',
        }),
      },
      event: 'unsterile',
    };
  }

  return {
    state: {
      ...state,
      loopState: 'loaded',
      logs: appendLog(state.logs, 1, 'info', {
        ar:
          state.sampleSource === 'tsb'
            ? 'تم التقاط اللقاح من مرق TSB بالعروة المعقّمة والمبرّدة.'
            : 'تم التقاط مستعمرة من الطبق الأم بالعروة المعقّمة والمبرّدة.',
        en:
          state.sampleSource === 'tsb'
            ? 'Collected inoculum from TSB broth on sterile cooled loop.'
            : 'Picked isolated colony from Master Plate on sterile cooled loop.',
      }),
    },
    event: 'picked',
  };
}

export function streakSmPlate(
  state: SmState,
  plateId: SmPlateId,
  deltaPct: number
): {
  state: SmState;
  event: 'progress' | 'completed' | 'needs-sample' | 'hot-kill' | 'unsterile-streak' | 'already-done';
} {
  const current = state.plates[plateId];
  if (current.inoculated) return { state, event: 'already-done' };

  if (state.loopState === 'hot') {
    return {
      state: {
        ...state,
        hotKillCount: state.hotKillCount + 1,
        loopTempC: 45,
        loopHeatPct: 0,
        loopState: 'cooled',
        logs: appendLog(state.logs, 1, 'warning', {
          ar: 'العروة ساخنة جداً! تبريد العروة ضروري قبل ملامسة سطح الآغار أو العينة.',
          en: 'Loop is red-hot! Cool the loop before touching sample or agar surface.',
        }),
      },
      event: 'hot-kill',
    };
  }

  if (state.loopState === 'unsterile' || state.loopState === 'heating') {
    return {
      state: {
        ...state,
        contaminationCount: state.contaminationCount + 1,
        plates: {
          ...state.plates,
          [plateId]: { ...current, contaminated: true },
        },
        logs: appendLog(state.logs, 1, 'warning', {
          ar: `تحذير تلوث: عقّم العروة في اللهب أولاً ثم التقط العينة قبل تخطيط ${SM_PLATES_META[plateId].shortCode}.`,
          en: `Contamination alert: Flame loop and collect fresh sample before streaking ${SM_PLATES_META[plateId].shortCode}.`,
        }),
      },
      event: 'unsterile-streak',
    };
  }

  if (state.loopState !== 'loaded') {
    return { state, event: 'needs-sample' };
  }

  const nextPct = Math.min(100, current.streakPct + Math.max(0, deltaPct));
  const completedNow = nextPct >= 100;
  const nextPlates: Record<SmPlateId, SmPlateProgress> = {
    ...state.plates,
    [plateId]: {
      ...current,
      streakPct: nextPct,
      inoculated: completedNow,
    },
  };

  // Auto-select next uninoculated plate when finished for smooth flow
  let nextActive = state.activePlate;
  if (completedNow) {
    const remaining = SM_PLATE_LIST.find((id) => !nextPlates[id].inoculated);
    if (remaining) nextActive = remaining;
  }

  return {
    state: {
      ...state,
      plates: nextPlates,
      activePlate: nextActive,
      // Require re-flaming between plates
      loopState: completedNow ? 'unsterile' : 'loaded',
      logs: completedNow
        ? appendLog(state.logs, 1, 'success', {
            ar: `اكتمل التخطيط المتعرج على طبق ${SM_PLATES_META[plateId].name.ar} (100%) — أعد تعقيم العروة قبل الطبق التالي.`,
            en: `Completed zigzag streaking on ${SM_PLATES_META[plateId].name.en} (100%) — re-flame loop before next plate.`,
          })
        : state.logs,
    },
    event: completedNow ? 'completed' : 'progress',
  };
}

export function areAllSmPlatesInoculated(state: SmState): boolean {
  return SM_PLATE_LIST.every((id) => state.plates[id].inoculated);
}

export function countInoculatedSmPlates(state: SmState): number {
  return SM_PLATE_LIST.filter((id) => state.plates[id].inoculated).length;
}

export function incubateSmPlates(state: SmState): {
  state: SmState;
  event: 'incubated' | 'incomplete-plates' | 'already-incubated';
} {
  if (state.incubated) return { state, event: 'already-incubated' };
  if (!areAllSmPlatesInoculated(state)) return { state, event: 'incomplete-plates' };
  return {
    state: {
      ...state,
      incubated: true,
      burnerOn: false,
      logs: appendLog(state.logs, 1, 'success', {
        ar: 'اكتمل حضن الأطباق الثلاثة في الحاضنة عند 35–37°م لمدة 18–24 ساعة — جاهزة للفحص الضوئي.',
        en: 'Incubated all 3 agar plates at 35–37 °C for 18–24 h — ready for backlit inspection.',
      }),
    },
    event: 'incubated',
  };
}

// ---------------------------------------------------------------------------
// Scene 2: Transilluminator Light Box & Hemolysis Reading
// ---------------------------------------------------------------------------

export function placeSmPlateOnLightBox(state: SmState, plateId: SmPlateId): SmState {
  const alreadyInspected = state.inspectedPlates[plateId];
  const bloodWithLight =
    state.bloodInspectedWithBacklight || (plateId === 'blood' && state.backlightOn);

  return {
    ...state,
    lightBoxPlate: plateId,
    inspectedPlates: {
      ...state.inspectedPlates,
      [plateId]: true,
    },
    bloodInspectedWithBacklight: bloodWithLight,
    logs: !alreadyInspected
      ? appendLog(state.logs, 2, 'info', {
          ar: `تم وضع طبق ${SM_PLATES_META[plateId].name.ar} على صندوق الإضاءة الخلفية للفحص.`,
          en: `Placed ${SM_PLATES_META[plateId].name.en} onto the Transilluminator Light Box for inspection.`,
        })
      : state.logs,
  };
}

export function toggleSmBacklight(state: SmState): SmState {
  const nextOn = !state.backlightOn;
  const newlyReadBlood =
    nextOn && state.lightBoxPlate === 'blood' && !state.bloodInspectedWithBacklight;

  return {
    ...state,
    backlightOn: nextOn,
    bloodInspectedWithBacklight:
      state.bloodInspectedWithBacklight || (nextOn && state.lightBoxPlate === 'blood'),
    logs: newlyReadBlood
      ? appendLog(state.logs, 2, 'success', {
          ar: 'تم تفعيل الإضاءة الخلفية أسفل آغار الدم 5% — فحص شفافية هالات التحلل الدموي واضح تماماً.',
          en: 'Activated Transilluminator backlight beneath 5% Sheep Blood Agar — hemolysis clarity revealed.',
        })
      : state.logs,
  };
}

export function countInspectedSmPlates(state: SmState): number {
  return SM_PLATE_LIST.filter((id) => state.inspectedPlates[id]).length;
}

export function isSmScene2Ready(state: SmState): boolean {
  return SM_PLATE_LIST.every((id) => state.inspectedPlates[id]);
}

// ---------------------------------------------------------------------------
// Scene 3: Differential Matrix & Organism Verdict
// ---------------------------------------------------------------------------

export function recordSmMac(state: SmState, obs: SmMacObservation): SmState {
  return { ...state, recordedMac: obs };
}

export function recordSmMsa(state: SmState, obs: SmMsaObservation): SmState {
  return { ...state, recordedMsa: obs };
}

export function recordSmBlood(state: SmState, obs: SmBloodObservation): SmState {
  return { ...state, recordedBlood: obs };
}

export function selectSmOrganism(state: SmState, org: SmOrganismId): SmState {
  return { ...state, selectedOrganism: org };
}

export function isSmReadyToSubmit(state: SmState): boolean {
  return (
    state.recordedMac !== null &&
    state.recordedMsa !== null &&
    state.recordedBlood !== null &&
    state.selectedOrganism !== null
  );
}

const MAC_LABELS: Record<SmMacObservation, LocalizedText> = {
  no_growth: { ar: 'لا نمو (مثبّط)', en: 'No Growth (Inhibited)' },
  pink_lac_pos: { ar: 'وردي/أحمر (لاكتوز +)', en: 'Pink/Red (Lactose +)' },
  colorless_lac_neg: { ar: 'عديم اللون (لاكتوز −)', en: 'Colorless (Lactose −)' },
};

const MSA_LABELS: Record<SmMsaObservation, LocalizedText> = {
  no_growth: { ar: 'لا نمو (مثبّط بـ 7.5% NaCl)', en: 'No Growth (7.5% NaCl Inhibited)' },
  yellow_man_pos: { ar: 'أصفر ساطع (مانيتول +)', en: 'Bright Yellow (Mannitol +)' },
  pink_man_neg: { ar: 'وردي/أحمر (مانيتول −)', en: 'Pink/Red (Mannitol −)' },
};

const BLOOD_LABELS: Record<SmBloodObservation, LocalizedText> = {
  beta: { ar: 'تحلل بيتا (β — شفاف واضح)', en: 'β-Hemolysis (Clear Zone)' },
  alpha: { ar: 'تحلل ألفا (α — أخضر داكن)', en: 'α-Hemolysis (Greenish)' },
  gamma: { ar: 'تحلل غاما (γ — لا تحلل)', en: 'γ-Hemolysis (No Hemolysis)' },
};

export function evaluateSelectiveMediaRun(state: SmState): SmEvaluationResult {
  const profile = SM_ORGANISMS[state.organismId];
  const macCorrect = state.recordedMac === profile.expectedMac;
  const msaCorrect = state.recordedMsa === profile.expectedMsa;
  const bloodCorrect = state.recordedBlood === profile.expectedBlood;
  const organismCorrect = state.selectedOrganism === state.organismId;

  let score = 100;
  if (!organismCorrect) score -= 35;
  if (!macCorrect) score -= 15;
  if (!msaCorrect) score -= 15;
  if (!bloodCorrect) score -= 15;
  score -= Math.min(12, state.hotKillCount * 6);
  score -= Math.min(12, state.contaminationCount * 6);
  if (!state.bloodInspectedWithBacklight) score -= 5;

  score = Math.max(0, score);
  const passed =
    organismCorrect && macCorrect && msaCorrect && bloodCorrect && score >= 75;

  const chosenOrg = state.selectedOrganism ? SM_ORGANISMS[state.selectedOrganism] : null;

  const rows: SmEvaluationResult['rows'] = [
    {
      label: { ar: 'آغار ماكونكي (MacConkey)', en: 'MacConkey Agar (MAC)' },
      target: MAC_LABELS[profile.expectedMac],
      yours: state.recordedMac ? MAC_LABELS[state.recordedMac] : { ar: '—', en: '—' },
      inSpec: macCorrect,
    },
    {
      label: { ar: 'آغار ملح المانيتول (MSA 7.5%)', en: 'Mannitol Salt Agar (MSA)' },
      target: MSA_LABELS[profile.expectedMsa],
      yours: state.recordedMsa ? MSA_LABELS[state.recordedMsa] : { ar: '—', en: '—' },
      inSpec: msaCorrect,
    },
    {
      label: { ar: 'آغار دم الغنم 5% (التحلل الدموي)', en: '5% Sheep Blood Agar (Hemolysis)' },
      target: BLOOD_LABELS[profile.expectedBlood],
      yours: state.recordedBlood ? BLOOD_LABELS[state.recordedBlood] : { ar: '—', en: '—' },
      inSpec: bloodCorrect,
    },
    {
      label: { ar: 'التعريف النهائي للعزلة (ATCC)', en: 'Final Organism Identification' },
      target: {
        ar: `${profile.shortName} (${profile.atcc})`,
        en: `${profile.shortName} (${profile.atcc})`,
      },
      yours: chosenOrg
        ? { ar: `${chosenOrg.shortName} (${chosenOrg.atcc})`, en: `${chosenOrg.shortName} (${chosenOrg.atcc})` }
        : { ar: '—', en: '—' },
      inSpec: organismCorrect,
    },
    {
      label: { ar: 'التعقيم باللهب والتبريد الهوائي', en: 'Aseptic Flaming & Cooling' },
      target: { ar: '0 مخالفات', en: '0 violations' },
      yours: {
        ar: `${state.hotKillCount + state.contaminationCount} تنبيهات`,
        en: `${state.hotKillCount + state.contaminationCount} alerts`,
      },
      inSpec: state.hotKillCount === 0 && state.contaminationCount === 0,
    },
    {
      label: { ar: 'الفحص بالإضاءة الخلفية لآغار الدم', en: 'Blood Agar Backlit Reading' },
      target: { ar: 'مُفحوص بالإضاءة الخلفية', en: 'Backlight ON verified' },
      yours: state.bloodInspectedWithBacklight
        ? { ar: 'تم الفحص ✓', en: 'Verified ✓' }
        : { ar: 'لم تُشغَّل الإضاءة', en: 'Backlight skipped' },
      inSpec: state.bloodInspectedWithBacklight,
    },
  ];

  const diagnoses: SmEvaluationResult['diagnoses'] = [
    {
      severity: passed ? 'success' : 'error',
      title: {
        ar: `الأساس العلمي للتفريق الدستوري — ${profile.shortName} (${profile.atcc})`,
        en: `Compendial Differential Basis — ${profile.shortName} (${profile.atcc})`,
      },
      body: profile.clinicalNote,
    },
  ];

  if (state.hotKillCount > 0 || state.contaminationCount > 0) {
    diagnoses.push({
      severity: 'warning',
      title: { ar: 'ملاحظة التقنية العقيمة', en: 'Aseptic Technique SOP Note' },
      body: {
        ar: 'عقّم العروة حتى الاحمرار بين كل طبق وآخر ثم انتظر تبريدها هوائياً قبل ملامسة العينة لضمان عدم قتل الخلايا ومنع التلوث المتقاطع.',
        en: 'Flame the loop red-hot between every plate and allow air cooling before collecting sample to avoid killing cells or cross-contaminating media.',
      },
    });
  }

  if (!state.bloodInspectedWithBacklight) {
    diagnoses.push({
      severity: 'warning',
      title: { ar: 'أهمية الإضاءة الخلفية للتحلل الدموي', en: 'Transilluminator Backlight SOP' },
      body: {
        ar: 'آغار الدم 5% معتم بطبيعته؛ لذا يجب دائماً تفعيل الإضاءة الخلفية (Transilluminator) للتمييز المؤكد بين التحلل بيتا (β) الشفاف والغاما (γ) المعتم.',
        en: '5% Sheep Blood Agar is naturally opaque; always switch the transilluminator backlight ON to distinguish crystal-clear β-hemolysis from opaque γ-hemolysis.',
      },
    });
  }

  return {
    passed,
    accuracyScore: score,
    xpEarned: passed ? SM_XP_REWARD : 0,
    macCorrect,
    msaCorrect,
    bloodCorrect,
    organismCorrect,
    rows,
    diagnoses,
  };
}

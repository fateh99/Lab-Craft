import type { LocalizedText } from '../../types/lab';
import type { LabMode } from '../../types/labDiagnostics';
import type { AutopsyFindingLike } from './ChemPrimitives';

export type BiomoleculeReagentId = 'benedict' | 'biuret' | 'lugol' | 'sudan';
export type BiomoleculeTubeId = 't1' | 't2' | 't3' | 't4';
export type BiomoleculeSceneId = 'scene1' | 'scene2' | 'scene3' | 'scene4';

export type BenedictReading = '-' | '+' | '++' | '+++';
export type BinaryReading = '+' | '-';

export type BiomoleculeSpecimenId =
  | 'whole-milk'
  | 'glucose-solution'
  | 'egg-albumin'
  | 'potato-starch'
  | 'vegetable-oil-emulsion'
  | 'corn-syrup-starch'
  | 'non-reducing-control';

export interface BiomoleculeSpecimen {
  id: BiomoleculeSpecimenId;
  name: LocalizedText;
  shortDesc: LocalizedText;
  keyNote: LocalizedText;
  expected: {
    benedict: BenedictReading;
    biuret: BinaryReading;
    lugol: BinaryReading;
    sudan: BinaryReading;
  };
  /** Visual signature tuple string for unambiguous uniqueness tests */
  signature: string;
}

export const TUBE_EXPECTED_REAGENT: Record<BiomoleculeTubeId, BiomoleculeReagentId> = {
  t1: 'benedict',
  t2: 'biuret',
  t3: 'lugol',
  t4: 'sudan',
};

export const TUBE_ORDER: readonly BiomoleculeTubeId[] = ['t1', 't2', 't3', 't4'];

export const REAGENT_META: Record<
  BiomoleculeReagentId,
  {
    id: BiomoleculeReagentId;
    tubeId: BiomoleculeTubeId;
    label: string;
    shortAr: string;
    collarColor: string;
    liquidColor: string;
    amberGlass?: boolean;
    targetMolecule: LocalizedText;
    principle: LocalizedText;
    needsBoil: boolean;
    mixKind: 'boil' | 'swirl' | 'shake';
  }
> = {
  benedict: {
    id: 'benedict',
    tubeId: 't1',
    label: 'Benedict',
    shortAr: 'بندكت',
    collarColor: '#0284C7',
    liquidColor: '#38BDF8',
    targetMolecule: {
      ar: 'السكريات المرجِعة (غلوكوز / لاكتوز)',
      en: 'Reducing sugars (glucose / lactose)',
    },
    principle: {
      ar: 'تختزل مجموعة الألدهيد/الكيتون الحرة أيونات Cu²⁺ الزرقاء إلى راسب Cu₂O أحمر قرميدي عند الغليان (85–100 °C) لمدة 2–3 دقائق. السكروز غير مرجع فيبقى أزرق!',
      en: 'Free aldehyde/ketone groups reduce blue Cu²⁺ ions to brick-red Cu₂O precipitate when boiled (85–100 °C) for 2–3 min. Non-reducing sucrose stays blue!',
    },
    needsBoil: true,
    mixKind: 'boil',
  },
  biuret: {
    id: 'biuret',
    tubeId: 't2',
    label: 'Biuret',
    shortAr: 'بيوريت',
    collarColor: '#7C3AED',
    liquidColor: '#60A5FA',
    targetMolecule: {
      ar: 'البروتينات والبيبتيدات (≥ 2 رابطة ببتيدية)',
      en: 'Proteins & peptides (≥ 2 peptide bonds)',
    },
    principle: {
      ar: 'يشكّل CuSO₄ في وسط قلوي (NaOH) معقداً تناسقياً بنفسجياً مع ذرات النيتروجين في الروابط الببتيدية عند حرارة الغرفة (دون غليان). الأحماض الأمينية الحرة تبقى زرقاء.',
      en: 'Alkaline CuSO₄ (NaOH) coordinates with ≥ 2 peptide bond nitrogens at room temperature (NO boiling) to produce a lilac/violet complex. Free amino acids stay blue.',
    },
    needsBoil: false,
    mixKind: 'swirl',
  },
  lugol: {
    id: 'lugol',
    tubeId: 't3',
    label: 'Lugol',
    shortAr: 'لوغول',
    collarColor: '#78350F',
    liquidColor: '#B45309',
    amberGlass: true,
    targetMolecule: {
      ar: 'النشاء / الأميلوز (I₂/KI)',
      en: 'Starch / amylose (I₂/KI)',
    },
    principle: {
      ar: 'تنحشر أيونات ثلاثي اليوديد I₃⁻ داخل الحلزون اللولبي للأميلوز فتعطي لوناً أزرق-أسود داكناً عند حرارة الغرفة. التسخين يفكك الحلزون عكسياً فيبهت اللون إلى الكهرماني!',
      en: 'Triiodide (I₃⁻) slides inside the amylose helix at room temperature, giving a deep blue-black color. Heating unwinds the helix reversibly, fading the color back to amber!',
    },
    needsBoil: false,
    mixKind: 'swirl',
  },
  sudan: {
    id: 'sudan',
    tubeId: 't4',
    label: 'Sudan III',
    shortAr: 'سودان III',
    collarColor: '#DC2626',
    liquidColor: '#EA580C',
    targetMolecule: {
      ar: 'الليبيدات والدهون غير القطبية',
      en: 'Nonpolar lipids & fats',
    },
    principle: {
      ar: 'صبغة آزو محبة للدهون (Lipophilic) تنتقل عند الرجّ القوي للأنبوب المسدود لتتركّز في حلقة علوية حمراء-برتقالية وقطيرات زيتية ملونة فوق الطور المائي.',
      en: 'Lipophilic azo dye partitions into nonpolar oil droplets upon vigorous shaking in a stoppered tube, forming a bright red-orange floating lipid ring above water.',
    },
    needsBoil: false,
    mixKind: 'shake',
  },
};

/** 7 distinct, scientifically unambiguous specimen profiles (zero duplicate 4-test signatures!). */
export const BIOMOLECULE_SPECIMENS: readonly BiomoleculeSpecimen[] = [
  {
    id: 'whole-milk',
    name: { ar: 'حليب كامل الدسم', en: 'Whole Milk' },
    shortDesc: {
      ar: 'لاكتوز مرجع + بروتين كازين + دهون الحليب',
      en: 'Reducing lactose + casein protein + milk fat',
    },
    keyNote: {
      ar: 'إيجابي لـ Benedict (أصفر-برتقالي)، Biuret (بنفسجي)، Sudan III (حلقة دهنية) وسلبي لـ Lugol.',
      en: 'Positive Benedict (yellow-orange), Biuret (violet), Sudan III (lipid ring), negative Lugol.',
    },
    expected: { benedict: '++', biuret: '+', lugol: '-', sudan: '+' },
    signature: '++|+|-|+',
  },
  {
    id: 'glucose-solution',
    name: { ar: 'محلول غلوكوز 2%', en: '2% Glucose Solution' },
    shortDesc: {
      ar: 'سكر أحادي مرجع نقي فقط',
      en: 'Pure reducing monosaccharide only',
    },
    keyNote: {
      ar: 'راسب Cu₂O أحمر قرميدي كثيف في Benedict، وسلبي في باقي الكواشف الثلاثة.',
      en: 'Heavy brick-red Cu₂O precipitate in Benedict; negative in Biuret, Lugol, and Sudan III.',
    },
    expected: { benedict: '+++', biuret: '-', lugol: '-', sudan: '-' },
    signature: '+++|-|-|-',
  },
  {
    id: 'egg-albumin',
    name: { ar: 'زلال البيض', en: 'Egg Albumin' },
    shortDesc: {
      ar: 'بروتين نقي غني بالروابط الببتيدية',
      en: 'Protein-rich solution with abundant peptide bonds',
    },
    keyNote: {
      ar: 'معقد Biuret بنفسجي داكن فقط عند حرارة الغرفة دون أي إشارة في باقي الأنابيب.',
      en: 'Deep violet Biuret complex at room temperature; negative across all other tests.',
    },
    expected: { benedict: '-', biuret: '+', lugol: '-', sudan: '-' },
    signature: '-|+|-|-',
  },
  {
    id: 'potato-starch',
    name: { ar: 'معلّق نشاء البطاطا', en: 'Potato Starch Suspension' },
    shortDesc: {
      ar: 'عديد سكاريد لولبي غني بالأميلوز',
      en: 'Amylose-rich helical polysaccharide suspension',
    },
    keyNote: {
      ar: 'لون أزرق-أسود فوري مع Lugol فقط؛ تذكّر عدم تسخينه كي لا يبهت اللون!',
      en: 'Instant deep blue-black with Lugol only; do not heat or the helix unfolds and fades!',
    },
    expected: { benedict: '-', biuret: '-', lugol: '+', sudan: '-' },
    signature: '-|-|+|-',
  },
  {
    id: 'vegetable-oil-emulsion',
    name: { ar: 'مستحلب زيت نباتي', en: 'Vegetable Oil Emulsion' },
    shortDesc: {
      ar: 'غليسيريدات ثلاثية غير قطبية',
      en: 'Nonpolar triglycerides emulsion',
    },
    keyNote: {
      ar: 'حلقة علوية حمراء-برتقالية وقطيرات زيتية واضحة مع Sudan III بعد الرجّ القوي.',
      en: 'Bright red-orange floating lipid ring and stained droplets with Sudan III after shaking.',
    },
    expected: { benedict: '-', biuret: '-', lugol: '-', sudan: '+' },
    signature: '-|-|-|+',
  },
  {
    id: 'corn-syrup-starch',
    name: { ar: 'شراب غلوكوز + نشاء', en: 'Glucose Syrup + Starch' },
    shortDesc: {
      ar: 'خليط سكر مرجع ونشاء غذائي',
      en: 'Combined reducing sugar and starch mixture',
    },
    keyNote: {
      ar: 'راسب أحمر قرميدي في Benedict مع لون أزرق-أسود عميق في Lugol.',
      en: 'Brick-red Benedict precipitate paired with deep blue-black Lugol complex.',
    },
    expected: { benedict: '+++', biuret: '-', lugol: '+', sudan: '-' },
    signature: '+++|-|+|-',
  },
  {
    id: 'non-reducing-control',
    name: { ar: 'محلول سكروز غير مرجع', en: 'Non-Reducing Sucrose Control' },
    shortDesc: {
      ar: 'سكر ثنائي مرتبط دون مجموعة ألدهيد حرة',
      en: 'Disaccharide with locked glycosidic carbons (classic trap)',
    },
    keyNote: {
      ar: 'فخ Benedict الشهير: السكروز يبقى أزرق رغم الغليان لغياب المجموعة المرجِعة الحرة.',
      en: 'Classic Benedict trap: sucrose stays sky blue even after 3 min boiling!',
    },
    expected: { benedict: '-', biuret: '-', lugol: '-', sudan: '-' },
    signature: '-|-|-|-',
  },
];

export const TRAINING_DEFAULT_SPECIMEN_ID: BiomoleculeSpecimenId = 'whole-milk';
export const REQUIRED_SAMPLE_ML = 2.0;
export const MAX_SAMPLE_CAPACITY_ML = 3.8;
export const SAMPLE_UNDERFILL_ML = 1.6;
export const SAMPLE_OVERFILL_ML = 2.5;
export const REQUIRED_REAGENT_ML = 1.5;
export const MAX_REAGENT_CAPACITY_ML = 3.0;
export const REQUIRED_BENEDICT_BOIL_SECONDS = 120; // >= 2:00 min required
export const IDEAL_BENEDICT_BOIL_SECONDS = 180; // 3:00 min ideal

export function getSpecimenById(id: BiomoleculeSpecimenId): BiomoleculeSpecimen {
  return BIOMOLECULE_SPECIMENS.find((s) => s.id === id) ?? BIOMOLECULE_SPECIMENS[0];
}

export function selectRandomSpecimenId(
  excludeId?: BiomoleculeSpecimenId | string,
  rng: () => number = Math.random
): BiomoleculeSpecimenId {
  const pool = excludeId
    ? BIOMOLECULE_SPECIMENS.filter((s) => s.id !== excludeId)
    : BIOMOLECULE_SPECIMENS;
  const activePool = pool.length > 0 ? pool : BIOMOLECULE_SPECIMENS;
  const raw = Math.max(0, Math.min(0.999999999, rng()));
  const idx = Math.floor(raw * activePool.length);
  return activePool[idx].id;
}

/** Pick a uniformly random biomolecule specimen, never repeating `excludeId` immediately. */
export function pickRandomBiomoleculeSample(
  excludeId?: BiomoleculeSpecimenId | string,
  rng: () => number = Math.random
): BiomoleculeSpecimen {
  return getSpecimenById(selectRandomSpecimenId(excludeId, rng));
}

/** Non-mutating Fisher–Yates shuffle so choice order is randomized once per round. */
export function shuffleBiomoleculeOptions<T>(
  items: readonly T[],
  rng: () => number = Math.random
): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const raw = Math.max(0, Math.min(0.999999999, rng()));
    const j = Math.floor(raw * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export interface AssayTubeState {
  id: BiomoleculeTubeId;
  sampleMl: number; // 0..3.8 (target 2.0 mL)
  /** Continuous dispensed reagent volume (0..3.0, target 1.5 mL) */
  reagentMl?: number;
  addedReagents: BiomoleculeReagentId[];
  dropsAdded: number;
  boilSeconds: number; // 0..180
  swirlProgress: number; // 0..100
  shakeProgress: number; // 0..100
  inBath: boolean;
  heatedWithoutClamp: boolean;
  removedWithoutClamp: boolean;
  wasHeated: boolean;
  /** True if user dragged tube into boiling bath when it shouldn't be heated (Lugol/Biuret/Sudan) */
  overheatedWrongTube: boolean;
}

export interface BiomoleculesState {
  mode: LabMode;
  scene: BiomoleculeSceneId;
  specimenId: BiomoleculeSpecimenId;
  tubes: Record<BiomoleculeTubeId, AssayTubeState>;
  clampAttachedTo: BiomoleculeTubeId | null;
  bathRunning: boolean;
  bathTempC: number;
  showNegativeRef: boolean;
  recorded: {
    benedict: BenedictReading | null;
    biuret: BinaryReading | null;
    lugol: BinaryReading | null;
    sudan: BinaryReading | null;
  };
  selectedSpecimenGuess: BiomoleculeSpecimenId | null;
  submitted: boolean;
  errorsLog: string[];
}

export function createInitialBiomoleculesState(
  mode: LabMode = 'training',
  specimenId?: BiomoleculeSpecimenId,
  excludeSpecimenId?: BiomoleculeSpecimenId
): BiomoleculesState {
  const chosenId = specimenId ?? selectRandomSpecimenId(excludeSpecimenId);
  const makeTube = (id: BiomoleculeTubeId): AssayTubeState => ({
    id,
    sampleMl: 0,
    reagentMl: 0,
    addedReagents: [],
    dropsAdded: 0,
    boilSeconds: 0,
    swirlProgress: 0,
    shakeProgress: 0,
    inBath: false,
    heatedWithoutClamp: false,
    removedWithoutClamp: false,
    wasHeated: false,
    overheatedWrongTube: false,
  });

  return {
    mode,
    scene: 'scene1',
    specimenId: chosenId,
    tubes: {
      t1: makeTube('t1'),
      t2: makeTube('t2'),
      t3: makeTube('t3'),
      t4: makeTube('t4'),
    },
    clampAttachedTo: null,
    bathRunning: false,
    bathTempC: 95.0,
    showNegativeRef: false,
    recorded: {
      benedict: null,
      biuret: null,
      lugol: null,
      sudan: null,
    },
    selectedSpecimenGuess: null,
    submitted: false,
    errorsLog: [],
  };
}

export interface TubeVisualAppearance {
  liquidColor: string;
  bottomPrecipitateColor: string | null;
  precipitateHeight: number; // 0..10 SVG units
  topRingColor: string | null;
  lipidRingActive: boolean;
  oilDroplets: boolean;
  /** Cross-reagent interference / muddy turbidity */
  contaminated: boolean;
  /** Lugol reversible heat fade */
  lugolHeatFaded: boolean;
  /** Incomplete boiling / unmixed visual hint */
  unmixedTopOnly: boolean;
  /** True when over-filled sample (> 2.5 mL) or under-filled reagent weakens signal */
  dilutedSignal?: boolean;
  statusCode: 'empty' | 'sample-only' | 'reagent-only' | 'pending' | 'ready' | 'contaminated';
  labelAr: string;
  labelEn: string;
}

/**
 * Pure authentic biochemical color resolver for each of the 4 qualitative tubes.
 * Models reducing sugar kinetics (Cu²⁺ → Cu₂O), peptide violet complex,
 * heat-reversible amylose I₃⁻ fading, Sudan III lipid partitioning, and cross-reagent contamination.
 */
export function resolveTubeVisual(
  tube: AssayTubeState,
  specimen: BiomoleculeSpecimen
): TubeVisualAppearance {
  const expectedReagent = TUBE_EXPECTED_REAGENT[tube.id];
  const hasVisibleSample = tube.sampleMl >= 0.08;
  const hasSample = tube.sampleMl >= 1.0;
  const hasAnyReagent = tube.addedReagents.length > 0;
  const hasExpected = tube.addedReagents.includes(expectedReagent);
  const hasWrongReagent = tube.addedReagents.some((r) => r !== expectedReagent);
  const isDiluted =
    tube.sampleMl > SAMPLE_OVERFILL_ML ||
    (tube.sampleMl > 0 && tube.sampleMl < SAMPLE_UNDERFILL_ML);

  if (!hasVisibleSample && !hasAnyReagent) {
    return {
      liquidColor: 'rgba(226,232,240,0.08)',
      bottomPrecipitateColor: null,
      precipitateHeight: 0,
      topRingColor: null,
      lipidRingActive: false,
      oilDroplets: false,
      contaminated: false,
      lugolHeatFaded: false,
      unmixedTopOnly: false,
      statusCode: 'empty',
      labelAr: 'فارغ',
      labelEn: 'Empty',
    };
  }

  if (hasVisibleSample && !hasAnyReagent) {
    return {
      liquidColor: '#BAE6FD',
      bottomPrecipitateColor: null,
      precipitateHeight: 0,
      topRingColor: null,
      lipidRingActive: false,
      oilDroplets: false,
      contaminated: false,
      lugolHeatFaded: false,
      unmixedTopOnly: false,
      dilutedSignal: isDiluted,
      statusCode: 'sample-only',
      labelAr: `${tube.sampleMl.toFixed(1)} mL`,
      labelEn: `${tube.sampleMl.toFixed(1)} mL`,
    };
  }

  // Cross-reagent contamination: muddy brown/olive-teal interference
  if (hasWrongReagent || tube.addedReagents.length > 1) {
    return {
      liquidColor: '#6B705C',
      bottomPrecipitateColor: '#4A4E3F',
      precipitateHeight: 4,
      topRingColor: '#58624D',
      lipidRingActive: false,
      oilDroplets: false,
      contaminated: true,
      lugolHeatFaded: false,
      unmixedTopOnly: false,
      statusCode: 'contaminated',
      labelAr: 'تلوّث كواشف',
      labelEn: 'Cross-mix',
    };
  }

  const r = hasExpected ? expectedReagent : tube.addedReagents[0];

  // Reagent-only tube (skipped sample!) → shows unreacted baseline color
  if (!hasSample) {
    const baseColor =
      r === 'benedict'
        ? '#0284C7'
        : r === 'biuret'
          ? '#60A5FA'
          : r === 'lugol'
            ? '#B45309'
            : '#FB923C';
    return {
      liquidColor: baseColor,
      bottomPrecipitateColor: null,
      precipitateHeight: 0,
      topRingColor: null,
      lipidRingActive: false,
      oilDroplets: false,
      contaminated: false,
      lugolHeatFaded: false,
      unmixedTopOnly: false,
      statusCode: 'reagent-only',
      labelAr: 'دون عيّنة',
      labelEn: 'No sample',
    };
  }

  // Compute biochemical appearance, then tag `dilutedSignal` consistently for over/under-filled tubes
  const finish = (res: TubeVisualAppearance): TubeVisualAppearance =>
    isDiluted ? { ...res, dilutedSignal: true } : res;

  // 1. BENEDICT (Reducing sugars — requires boiling >= 2:00 min!)
  if (r === 'benedict') {
    const exp = specimen.expected.benedict;
    const t = tube.boilSeconds;
    if (exp === '-' || t < 30) {
      return finish({
        liquidColor: '#0284C7',
        bottomPrecipitateColor: null,
        precipitateHeight: 0,
        topRingColor: null,
        lipidRingActive: false,
        oilDroplets: false,
        contaminated: false,
        lugolHeatFaded: false,
        unmixedTopOnly: false,
        statusCode: t >= REQUIRED_BENEDICT_BOIL_SECONDS || exp === '-' ? 'ready' : 'pending',
        labelAr: t >= REQUIRED_BENEDICT_BOIL_SECONDS ? 'أزرق (−)' : t > 0 ? 'غليان ناقص' : 'بانتظار الغليان',
        labelEn: t >= REQUIRED_BENEDICT_BOIL_SECONDS ? 'Blue (−)' : t > 0 ? 'Under-boiled' : 'Needs boil',
      });
    }

    // Dynamic progressive transition during boiling: blue -> green -> yellow -> orange -> brick-red Cu2O
    if (t < 75) {
      return finish({
        liquidColor: '#16A34A',
        bottomPrecipitateColor: '#15803D',
        precipitateHeight: 2,
        topRingColor: null,
        lipidRingActive: false,
        oilDroplets: false,
        contaminated: false,
        lugolHeatFaded: false,
        unmixedTopOnly: false,
        statusCode: 'pending',
        labelAr: 'أخضر (ناقص)',
        labelEn: 'Green (short)',
      });
    }
    if (t < REQUIRED_BENEDICT_BOIL_SECONDS) {
      return finish({
        liquidColor: exp === '+' ? '#22C55E' : '#EAB308',
        bottomPrecipitateColor: exp === '+' ? '#15803D' : '#CA8A04',
        precipitateHeight: 3.5,
        topRingColor: null,
        lipidRingActive: false,
        oilDroplets: false,
        contaminated: false,
        lugolHeatFaded: false,
        unmixedTopOnly: false,
        statusCode: 'pending',
        labelAr: 'أصفر (تابع)',
        labelEn: 'Yellow (keep boiling)',
      });
    }

    if (exp === '+') {
      return finish({
        liquidColor: '#16A34A',
        bottomPrecipitateColor: '#15803D',
        precipitateHeight: 4,
        topRingColor: null,
        lipidRingActive: false,
        oilDroplets: false,
        contaminated: false,
        lugolHeatFaded: false,
        unmixedTopOnly: false,
        statusCode: 'ready',
        labelAr: 'أخضر (+)',
        labelEn: 'Green (+)',
      });
    }
    if (exp === '++') {
      return finish({
        liquidColor: t >= 155 ? '#EA580C' : '#EAB308',
        bottomPrecipitateColor: t >= 155 ? '#C2410C' : '#CA8A04',
        precipitateHeight: t >= 155 ? 6.5 : 5,
        topRingColor: null,
        lipidRingActive: false,
        oilDroplets: false,
        contaminated: false,
        lugolHeatFaded: false,
        unmixedTopOnly: false,
        statusCode: 'ready',
        labelAr: 'برتقالي (++)',
        labelEn: 'Orange (++)',
      });
    }
    // +++ brick-red Cu2O precipitate settled at rounded bottom!
    return finish({
      liquidColor: '#DC2626',
      bottomPrecipitateColor: '#991B1B',
      precipitateHeight: 9.5,
      topRingColor: null,
      lipidRingActive: false,
      oilDroplets: false,
      contaminated: false,
      lugolHeatFaded: false,
      unmixedTopOnly: false,
      statusCode: 'ready',
      labelAr: 'أحمر قرميدي',
      labelEn: 'Brick-red Cu₂O',
    });
  }

  // 2. BIURET (Proteins — room temperature violet coordination complex)
  if (r === 'biuret') {
    const pos = specimen.expected.biuret === '+';
    const mixed = tube.swirlProgress >= 60;
    if (!pos) {
      return finish({
        liquidColor: '#60A5FA',
        bottomPrecipitateColor: null,
        precipitateHeight: 0,
        topRingColor: null,
        lipidRingActive: false,
        oilDroplets: false,
        contaminated: false,
        lugolHeatFaded: false,
        unmixedTopOnly: false,
        statusCode: mixed ? 'ready' : 'pending',
        labelAr: mixed ? 'أزرق (−)' : 'دوّر للخلط',
        labelEn: mixed ? 'Blue (−)' : 'Swirl',
      });
    }
    if (!mixed) {
      return finish({
        liquidColor: '#60A5FA',
        bottomPrecipitateColor: null,
        precipitateHeight: 0,
        topRingColor: '#7C3AED',
        lipidRingActive: false,
        oilDroplets: false,
        contaminated: false,
        lugolHeatFaded: false,
        unmixedTopOnly: true,
        statusCode: 'pending',
        labelAr: 'حلقة علوية',
        labelEn: 'Top ring only',
      });
    }
    return finish({
      liquidColor: '#7C3AED',
      bottomPrecipitateColor: null,
      precipitateHeight: 0,
      topRingColor: '#6D28D9',
      lipidRingActive: false,
      oilDroplets: false,
      contaminated: false,
      lugolHeatFaded: false,
      unmixedTopOnly: false,
      statusCode: 'ready',
      labelAr: 'بنفسجي (+)',
      labelEn: 'Violet (+)',
    });
  }

  // 3. LUGOL (Starch / Amylose — reversible fade if mistakenly boiled!)
  if (r === 'lugol') {
    const pos = specimen.expected.lugol === '+';
    const mixed = tube.swirlProgress >= 60;
    if (pos && tube.wasHeated) {
      return finish({
        liquidColor: '#D97706',
        bottomPrecipitateColor: null,
        precipitateHeight: 0,
        topRingColor: '#B45309',
        lipidRingActive: false,
        oilDroplets: false,
        contaminated: false,
        lugolHeatFaded: true,
        unmixedTopOnly: false,
        statusCode: 'ready',
        labelAr: 'بهت بالحرارة!',
        labelEn: 'Heat-faded!',
      });
    }
    if (!pos) {
      return finish({
        liquidColor: '#B45309',
        bottomPrecipitateColor: null,
        precipitateHeight: 0,
        topRingColor: null,
        lipidRingActive: false,
        oilDroplets: false,
        contaminated: false,
        lugolHeatFaded: false,
        unmixedTopOnly: false,
        statusCode: mixed ? 'ready' : 'pending',
        labelAr: mixed ? 'كهرماني (−)' : 'دوّر للخلط',
        labelEn: mixed ? 'Amber (−)' : 'Swirl',
      });
    }
    if (!mixed) {
      return finish({
        liquidColor: '#92400E',
        bottomPrecipitateColor: null,
        precipitateHeight: 0,
        topRingColor: '#1E1B4B',
        lipidRingActive: false,
        oilDroplets: false,
        contaminated: false,
        lugolHeatFaded: false,
        unmixedTopOnly: true,
        statusCode: 'pending',
        labelAr: 'غير مخلوط',
        labelEn: 'Unmixed',
      });
    }
    return finish({
      liquidColor: '#1E1B4B',
      bottomPrecipitateColor: null,
      precipitateHeight: 0,
      topRingColor: '#0F172A',
      lipidRingActive: false,
      oilDroplets: false,
      contaminated: false,
      lugolHeatFaded: false,
      unmixedTopOnly: false,
      statusCode: 'ready',
      labelAr: 'أزرق-أسود (+)',
      labelEn: 'Blue-black (+)',
    });
  }

  // 4. SUDAN III (Nonpolar lipids — requires vigorous shake to partition red-orange upper layer)
  const lipidPos = specimen.expected.sudan === '+';
  const shaken = tube.shakeProgress >= 75;
  if (!lipidPos) {
    return finish({
      liquidColor: shaken ? 'rgba(251,146,60,0.48)' : 'rgba(251,146,60,0.34)',
      bottomPrecipitateColor: null,
      precipitateHeight: 0,
      topRingColor: null,
      lipidRingActive: false,
      oilDroplets: false,
      contaminated: false,
      lugolHeatFaded: false,
      unmixedTopOnly: false,
      statusCode: shaken ? 'ready' : 'pending',
      labelAr: shaken ? 'برتقالي باهت (−)' : 'رجّ الأنبوب',
      labelEn: shaken ? 'Uniform (−)' : 'Shake tube',
    });
  }
  if (!shaken) {
    return finish({
      liquidColor: 'rgba(251,146,60,0.42)',
      bottomPrecipitateColor: null,
      precipitateHeight: 0,
      topRingColor: 'rgba(234,88,12,0.4)',
      lipidRingActive: false,
      oilDroplets: false,
      contaminated: false,
      lugolHeatFaded: false,
      unmixedTopOnly: true,
      statusCode: 'pending',
      labelAr: 'يحتاج رجّ',
      labelEn: 'Needs shake',
    });
  }
  return finish({
    liquidColor: 'rgba(254,215,170,0.48)',
    bottomPrecipitateColor: null,
    precipitateHeight: 0,
    topRingColor: '#DC2626',
    lipidRingActive: true,
    oilDroplets: true,
    contaminated: false,
    lugolHeatFaded: false,
    unmixedTopOnly: false,
    statusCode: 'ready',
    labelAr: 'حلقة دهنية (+)',
    labelEn: 'Lipid ring (+)',
  });
}

export interface BiomoleculesEvaluation {
  passed: boolean;
  score: number;
  specimen: BiomoleculeSpecimen;
  readingsCorrect: number;
  specimenCorrect: boolean;
  benedictBoilSeconds: number;
  findings: AutopsyFindingLike[];
  errorsLog: string[];
}

export function evaluateBiomoleculesLab(state: BiomoleculesState): BiomoleculesEvaluation {
  const specimen = getSpecimenById(state.specimenId);
  const findings: AutopsyFindingLike[] = [];
  const errorsLog: string[] = [...state.errorsLog];

  const t1 = state.tubes.t1;
  const t2 = state.tubes.t2;
  const t3 = state.tubes.t3;
  const t4 = state.tubes.t4;

  const pushFinding = (f: AutopsyFindingLike) => {
    findings.push(f);
    if (!errorsLog.includes(f.code)) errorsLog.push(f.code);
  };

  // 1. Cross-reagent contamination check
  for (const tid of TUBE_ORDER) {
    const t = state.tubes[tid];
    const exp = TUBE_EXPECTED_REAGENT[tid];
    if (t.addedReagents.some((r) => r !== exp) || t.addedReagents.length > 1) {
      pushFinding({
        id: `cross-${tid}`,
        code: 'CROSS_REAGENT_CONTAMINATION',
        impactPct: -18,
        title: {
          ar: `خلط كواشف غير متوافقة في الأنبوب ${tid.toUpperCase()}`,
          en: `Cross-Reagent Contamination in ${tid.toUpperCase()}`,
        },
        whatWentWrong: {
          ar: `أُضيف كاشف خاطئ أو أكثر من كاشف داخل أنبوب ${REAGENT_META[exp].label}.`,
          en: `Wrong or multiple reagents were dispensed into the ${REAGENT_META[exp].label} tube.`,
        },
        whyThisHappened: {
          ar: 'تداخل الأيونات والأصباغ ينتج عكارة بنية/زيتونية تفسد قراءة الكشف النوعي.',
          en: 'Overlapping ions and dyes create turbid brown/olive interference masking the real signal.',
        },
        whatIsCorrect: {
          ar: `خصّص كاشف ${REAGENT_META[exp].label} وحده للأنبوب ${tid.toUpperCase()}.`,
          en: `Add only ${REAGENT_META[exp].label} reagent into tube ${tid.toUpperCase()}.`,
        },
      });
    }
    if (t.sampleMl < 1.0 && t.addedReagents.length > 0) {
      pushFinding({
        id: `nosample-${tid}`,
        code: 'SKIPPED_SAMPLE_DISPENSE',
        impactPct: -15,
        title: {
          ar: `إغفال إضافة العيّنة إلى الأنبوب ${tid.toUpperCase()}`,
          en: `Skipped Sample in Tube ${tid.toUpperCase()}`,
        },
        whatWentWrong: {
          ar: 'أُضيف الكاشف وحده دون محلول العيّنة المجهولة.',
          en: 'Reagent was added to an empty tube with no unknown sample.',
        },
        whyThisHappened: {
          ar: 'غياب المادة المحلَّلة يعطي نتيجة سلبية كاذبة في كل الحالات.',
          en: 'Without the analyte, every reagent displays its unreacted baseline color (false negative).',
        },
        whatIsCorrect: {
          ar: 'املأ كل أنبوب بـ 2.0 mL من العيّنة المجهولة قبل إضافة الكواشف.',
          en: 'Dispense 2.0 mL of unknown sample into every tube before adding reagents.',
        },
      });
    } else if (t.sampleMl >= 1.0 && t.sampleMl < SAMPLE_UNDERFILL_ML) {
      pushFinding({
        id: `underfill-${tid}`,
        code: 'UNDERFILLED_SAMPLE_VOLUME',
        impactPct: -6,
        title: {
          ar: `نقص حجم العيّنة في ${tid.toUpperCase()} (${t.sampleMl.toFixed(1)} mL)`,
          en: `Under-filled Sample in ${tid.toUpperCase()} (${t.sampleMl.toFixed(1)} mL)`,
        },
        whatWentWrong: {
          ar: `تم صب ${t.sampleMl.toFixed(1)} mL فقط في ${tid.toUpperCase()} بدلاً من 2.0 mL.`,
          en: `Only ${t.sampleMl.toFixed(1)} mL was poured into ${tid.toUpperCase()} instead of 2.0 mL.`,
        },
        whyThisHappened: {
          ar: 'الكمية الأقل من 1.6 mL تُضعف تركيز الجزيئات المتفاعلة وقد تُخفي الإشارة الإيجابية الضعيفة.',
          en: 'Volumes below 1.6 mL lower analyte concentration and can weaken faint positive signals.',
        },
        whatIsCorrect: {
          ar: 'اسكب 2.0 mL من العيّنة المجهولة في كل أنبوب (المدى المقبول 1.6–2.5 mL).',
          en: 'Pour 2.0 mL of unknown sample into each tube (acceptable window: 1.6–2.5 mL).',
        },
      });
    } else if (t.sampleMl > SAMPLE_OVERFILL_ML) {
      pushFinding({
        id: `overfill-${tid}`,
        code: 'OVERFILLED_SAMPLE_VOLUME',
        impactPct: -6,
        title: {
          ar: `زيادة حجم العيّنة وتخفيف اللون في ${tid.toUpperCase()} (${t.sampleMl.toFixed(1)} mL)`,
          en: `Over-filled Sample Dilution in ${tid.toUpperCase()} (${t.sampleMl.toFixed(1)} mL)`,
        },
        whatWentWrong: {
          ar: `تم صب ${t.sampleMl.toFixed(1)} mL في ${tid.toUpperCase()} متجاوزاً الحد القياسي 2.0 mL.`,
          en: `${t.sampleMl.toFixed(1)} mL was dispensed into ${tid.toUpperCase()}, exceeding the 2.0 mL protocol target.`,
        },
        whyThisHappened: {
          ar: 'الزيادة فوق 2.5 mL تخفف تركيز الكاشف فتبهت شدة اللون أو الراسب المتوقّع.',
          en: 'Volumes above 2.5 mL dilute the reagent ratio, visibly weakening color intensity.',
        },
        whatIsCorrect: {
          ar: 'أوقف السكب فور بلوغ خط 2.0 mL (دون تجاوز 2.5 mL).',
          en: 'Stop pouring at the 2.0 mL mark (stay within 1.6–2.5 mL).',
        },
      });
    }
  }

  // 2. Insufficient Benedict boiling (< 2:00 min)
  if (t1.boilSeconds < REQUIRED_BENEDICT_BOIL_SECONDS) {
    pushFinding({
      id: 'benedict-underboil',
      code: 'INSUFFICIENT_BENEDICT_BOIL',
      impactPct: specimen.expected.benedict === '-' ? -8 : -22,
      title: {
        ar: 'نقص زمن غليان أنبوب Benedict',
        en: 'Insufficient Benedict Boiling Time',
      },
      whatWentWrong: {
        ar: `سُخّن أنبوب Benedict لمدة ${formatTimerClock(t1.boilSeconds)} فقط بدلاً من دقيقتين على الأقل (المثالي 3:00 د).`,
        en: `Benedict tube was boiled for only ${formatTimerClock(t1.boilSeconds)} instead of ≥ 2:00 min (ideal 3:00 min).`,
      },
      whyThisHappened: {
        ar: 'اختزال Cu²⁺ إلى راسب Cu₂O يتطلب طاقة تنشيط حرارية عالية (85–100 °C)؛ إخراجه مبكراً يُبقيه أزرق أو أخضر باهتاً.',
        en: 'Reducing Cu²⁺ to brick-red Cu₂O requires sustained boiling energy (85–100 °C); early removal yields a false negative.',
      },
      whatIsCorrect: {
        ar: 'اغلي أنبوب Benedict في الحمام المائي عند 95.0 °C لمدة 3:00 دقائق كاملة.',
        en: 'Boil the Benedict tube at 95.0 °C for the full 3:00 min cycle.',
      },
    });
  }

  // 3. Thermal Safety Error (missing wooden clamp!)
  if (t1.heatedWithoutClamp || t1.removedWithoutClamp) {
    pushFinding({
      id: 'thermal-safety-no-clamp',
      code: 'MISSING_TUBE_CLAMP',
      impactPct: -10,
      title: {
        ar: 'مخالفة سلامة حرارية: غياب ملقط الأنابيب',
        en: 'Thermal Safety Error: No Test-Tube Clamp',
      },
      whatWentWrong: {
        ar: 'نُقل أنبوب Benedict إلى/من الحمام المائي الساخن (95.0 °C) دون استخدام الملقط الخشبي.',
        en: 'Benedict tube was moved into/out of the 95.0 °C bath without attaching the test-tube clamp.',
      },
      whyThisHappened: {
        ar: 'اللمس المباشر لأنبوب مغلي يسبب حروقاً حرارية أو انسكاب محلول قلوي ساخن.',
        en: 'Handling boiling glassware bare-handed risks severe burns and alkaline reagent spills.',
      },
      whatIsCorrect: {
        ar: 'ثبّت ملقط الأنابيب حول عنق الأنبوب قبل وضعه أو رفعه من الحمام المائي.',
        en: 'Attach the test-tube clamp securely around the neck before moving into or out of the bath.',
      },
    });
  }

  // 4. Heated Lugol error (reversible amylose helix fade!)
  if (t3.wasHeated) {
    pushFinding({
      id: 'lugol-heated',
      code: 'HEATED_LUGOL_REVERSIBLE_FADE',
      impactPct: specimen.expected.lugol === '+' ? -20 : -8,
      title: {
        ar: 'خطأ تسخين أنبوب Lugol في الحمام المائي',
        en: 'Lugol Tube Mistakenly Heated',
      },
      whatWentWrong: {
        ar: 'أُدخل أنبوب اليود (Lugol) إلى الحمام المائي المغلي رغم أنه يُجرى عند حرارة الغرفة.',
        en: 'Lugol iodine tube was placed in the boiling water bath instead of staying at room temperature.',
      },
      whyThisHappened: {
        ar: 'تفكك الحرارةُ البنية الحلزونية للأميلوز عكسياً فتخرج أيونات I₃⁻ ويبهت اللون الأزرق-الأسود إلى الكهرماني.',
        en: 'Heat reversibly uncoils the amylose helix, expelling I₃⁻ ions and fading positive blue-black to pale amber.',
      },
      whatIsCorrect: {
        ar: 'نفّذ اختبار Lugol عند حرارة الغرفة فقط بتدوير لطيف.',
        en: 'Run Lugol’s iodine strictly at room temperature with gentle swirling.',
      },
    });
  }

  // 5. Skipped Biuret/Lugol swirling
  if (t2.addedReagents.includes('biuret') && t2.sampleMl >= 1 && t2.swirlProgress < 60) {
    pushFinding({
      id: 'biuret-unmixed',
      code: 'SKIPPED_BIURET_SWIRL',
      impactPct: -6,
      title: {
        ar: 'عدم مزج أنبوب Biuret بالتدوير',
        en: 'Skipped Biuret Swirling',
      },
      whatWentWrong: {
        ar: 'لم يُمزج محلول Biuret جيداً لتوزيع المعقد البنفسجي في كامل الأنبوب.',
        en: 'Biuret tube was not swirled to disperse the violet coordination complex.',
      },
      whyThisHappened: {
        ar: 'يظهر لون بنفسجي جزئي كحلقة علوية فقط عند التلامس السطحي دون تجانس.',
        en: 'Unmixed alkaline CuSO₄ yields only a thin surface ring instead of uniform violet color.',
      },
      whatIsCorrect: {
        ar: 'اسحب أفقياً فوق أنبوب Biuret لتدوير المحلول بلطف عند حرارة الغرفة.',
        en: 'Swirl the Biuret tube horizontally at room temperature for a uniform reading.',
      },
    });
  }

  if (t3.addedReagents.includes('lugol') && t3.sampleMl >= 1 && t3.swirlProgress < 60 && !t3.wasHeated) {
    pushFinding({
      id: 'lugol-unmixed',
      code: 'SKIPPED_LUGOL_SWIRL',
      impactPct: -6,
      title: {
        ar: 'عدم مزج أنبوب Lugol بالتدوير',
        en: 'Skipped Lugol Swirling',
      },
      whatWentWrong: {
        ar: 'بقي كاشف اليود غير متجانس مع معلّق العيّنة.',
        en: 'Lugol iodine remained unmixed above the specimen suspension.',
      },
      whyThisHappened: {
        ar: 'يتطلب انتشار I₃⁻ داخل النشاء تدوير الأنبوب بلطف.',
        en: 'Gentle swirling brings I₃⁻ evenly into contact with suspended amylose helices.',
      },
      whatIsCorrect: {
        ar: 'دوّر أنبوب Lugol بلطف عند حرارة الغرفة دون تسخين.',
        en: 'Swirl Lugol gently at room temperature without heating.',
      },
    });
  }

  // 6. Skipped Sudan III shaking
  if (t4.addedReagents.includes('sudan') && t4.sampleMl >= 1 && t4.shakeProgress < 75) {
    pushFinding({
      id: 'sudan-unshaken',
      code: 'SKIPPED_SUDAN_SHAKE',
      impactPct: specimen.expected.sudan === '+' ? -18 : -6,
      title: {
        ar: 'إغفال الرجّ القوي لأنبوب Sudan III',
        en: 'Skipped Vigorous Sudan III Shaking',
      },
      whatWentWrong: {
        ar: 'لم يُرجّ أنبوب Sudan III المسدود بقوة كافية لفصل الحلقة الدهنية.',
        en: 'Stoppered Sudan III tube was not shaken vigorously enough to partition the dye.',
      },
      whyThisHappened: {
        ar: 'الصبغة محبة للدهون وتحتاج تشتتاً ميكانيكياً كي تتجمع في قطيرات زيتية وحلقة علوية حمراء-برتقالية.',
        en: 'The lipophilic dye requires vigorous shaking to concentrate inside oil droplets and form a clear red-orange lipid ring.',
      },
      whatIsCorrect: {
        ar: 'رجّ أنبوب Sudan III المسدود عمودياً/جانبياً حتى تظهر الحلقة الحمراء-البرتقالية أو يتأكد غيابها.',
        en: 'Shake the stoppered Sudan III tube vigorously until the lipid layer separates cleanly.',
      },
    });
  }

  // 7. Readings & Identification accuracy
  let readingsCorrect = 0;
  if (state.recorded.benedict === specimen.expected.benedict) readingsCorrect += 1;
  if (state.recorded.biuret === specimen.expected.biuret) readingsCorrect += 1;
  if (state.recorded.lugol === specimen.expected.lugol) readingsCorrect += 1;
  if (state.recorded.sudan === specimen.expected.sudan) readingsCorrect += 1;

  const specimenCorrect = state.selectedSpecimenGuess === specimen.id;

  const readingPenalty = (4 - readingsCorrect) * 10;
  const idPenalty = specimenCorrect ? 0 : 25;
  const findingPenalty = findings.reduce((sum, f) => sum + Math.abs(f.impactPct) * 0.6, 0);
  const rawScore = Math.max(0, Math.min(100, Math.round(100 - readingPenalty - idPenalty - findingPenalty)));
  const passed = specimenCorrect && readingsCorrect >= 3 && rawScore >= 70 && !findings.some((f) => f.code === 'CROSS_REAGENT_CONTAMINATION');

  return {
    passed,
    score: passed ? Math.max(70, rawScore) : rawScore,
    specimen,
    readingsCorrect,
    specimenCorrect,
    benedictBoilSeconds: Math.round(t1.boilSeconds),
    findings,
    errorsLog,
  };
}

export function formatTimerClock(seconds: number): string {
  const s = Math.max(0, Math.min(180, Math.floor(seconds)));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export type AtlasImageStatus = 'loading' | 'loaded' | 'missing';

export interface BiomoleculesAtlasSlot {
  id: 'benedict' | 'biuret' | 'lugol-sudan';
  src: string;
  filename: string;
  title: LocalizedText;
  caption: LocalizedText;
  credit: string;
}

/** Exact 3 expected local real-photo filenames under public/images/atlas/. */
export const BIOMOLECULES_ATLAS_SLOTS: readonly BiomoleculesAtlasSlot[] = [
  {
    id: 'benedict',
    src: '/images/atlas/benedict-color-gradient.webp',
    filename: 'benedict-color-gradient.webp',
    title: {
      ar: 'تدرّج ألوان كاشف Benedict',
      en: 'Benedict Reagent Color Gradient',
    },
    caption: {
      ar: 'من الأزرق السلبي (0% سكر مرجع) إلى الأخضر فالأصفر فالبرتقالي وحتى راسب Cu₂O الأحمر القرميدي.',
      en: 'From negative blue (0% reducing sugar) through green, yellow, orange, to brick-red Cu₂O precipitate.',
    },
    credit: 'Open Educational Chemistry Atlas',
  },
  {
    id: 'biuret',
    src: '/images/atlas/biuret-violet-complex.webp',
    filename: 'biuret-violet-complex.webp',
    title: {
      ar: 'معقد Biuret البنفسجي للبروتينات',
      en: 'Biuret Violet Protein Complex',
    },
    caption: {
      ar: 'الأنبوب الأزرق الفاتح (شاهد سالب أو أحماض أمينية حرة) مقابل البنفسجي الواضح (≥ 2 رابطة ببتيدية).',
      en: 'Pale blue negative control (or free amino acids) beside deep violet positive (≥ 2 peptide bonds).',
    },
    credit: 'Open Educational Chemistry Atlas',
  },
  {
    id: 'lugol-sudan',
    src: '/images/atlas/lugol-starch-sudan-lipid.webp',
    filename: 'lugol-starch-sudan-lipid.webp',
    title: {
      ar: 'معقد Lugol للنشاء وحلقة Sudan III للدهون',
      en: 'Lugol Starch Complex & Sudan III Lipid Ring',
    },
    caption: {
      ar: 'أزرق-أسود داكن مع I₂/KI (يفكك بالحرارة) وحلقة حمراء-برتقالية طافية لقطيرات الزيت مع Sudan III.',
      en: 'Deep blue-black amylose–I₃⁻ complex (heat-reversible) and floating red-orange Sudan III lipid layer.',
    },
    credit: 'Open Educational Chemistry Atlas',
  },
];

/** Honest attribution guard: NEVER display real-photo credits when image is missing or loading! */
export function shouldShowAtlasAttribution(status: AtlasImageStatus): boolean {
  return status === 'loaded';
}

export interface BiomoleculesCueStep {
  stepId: string;
  instruction: string;
  from: { x: number; y: number };
  to: { x: number; y: number };
  actionType: 'drag' | 'tap' | 'swirl';
  targetLabel?: string;
}

export interface Scene1Anchors {
  sampleBottle: { x: number; y: number };
  tubes: Record<BiomoleculeTubeId, { x: number; y: number }>;
  reagents: Record<BiomoleculeReagentId, { x: number; y: number }>;
}

export interface Scene2Anchors {
  clamp: { x: number; y: number };
  bathSlot: { x: number; y: number };
  bathPower: { x: number; y: number };
  tubes: Record<BiomoleculeTubeId, { x: number; y: number }>;
}

/**
 * Single-source-of-truth ordered reactive cue calculator for GhostDragCue.
 * Strictly returns null in Exam Mode or once all steps in the current scene are done!
 */
export function computeBiomoleculesCue(
  state: BiomoleculesState,
  s1Anchors: Scene1Anchors,
  s2Anchors: Scene2Anchors,
  isAr: boolean
): BiomoleculesCueStep | null {
  if (state.mode === 'exam') return null;

  if (state.scene === 'scene1') {
    // 1. Fill all 4 tubes with 2.0 mL unknown sample
    const emptyTube = TUBE_ORDER.find((tid) => state.tubes[tid].sampleMl < REQUIRED_SAMPLE_ML - 0.1);
    if (emptyTube) {
      return {
        stepId: `s1-fill-${emptyTube}`,
        instruction: isAr
          ? `اسحب زجاجة العيّنة المجهولة فوق الأنبوب ${emptyTube.toUpperCase()} لصب 2.0 mL`
          : `Drag Unknown Sample over ${emptyTube.toUpperCase()} to pour 2.0 mL`,
        from: s1Anchors.sampleBottle,
        to: s1Anchors.tubes[emptyTube],
        actionType: 'drag',
        targetLabel: '2.0 mL',
      };
    }

    // 2. Add each reagent dropper to its matching tube
    for (const tid of TUBE_ORDER) {
      const reagentId = TUBE_EXPECTED_REAGENT[tid];
      if (!state.tubes[tid].addedReagents.includes(reagentId)) {
        const meta = REAGENT_META[reagentId];
        return {
          stepId: `s1-reagent-${reagentId}`,
          instruction: isAr
            ? `اسحب قطّارة ${meta.label} (${meta.shortAr}) فوق الأنبوب ${tid.toUpperCase()}`
            : `Drag ${meta.label} dropper over tube ${tid.toUpperCase()}`,
          from: s1Anchors.reagents[reagentId],
          to: s1Anchors.tubes[tid],
          actionType: 'drag',
          targetLabel: meta.label,
        };
      }
    }

    return null;
  }

  if (state.scene === 'scene2') {
    const t1 = state.tubes.t1;
    const t2 = state.tubes.t2;
    const t3 = state.tubes.t3;
    const t4 = state.tubes.t4;

    // 1. Clamp T1 (Benedict) before moving into boiling bath
    if (!t1.inBath && t1.boilSeconds < REQUIRED_BENEDICT_BOIL_SECONDS && state.clampAttachedTo !== 't1') {
      return {
        stepId: 's2-clamp-t1',
        instruction: isAr
          ? 'اسحب ملقط الأنابيب إلى عنق الأنبوب T1 (Benedict) للسلامة الحرارية'
          : 'Drag test-tube clamp onto T1 (Benedict) neck for thermal safety',
        from: s2Anchors.clamp,
        to: { x: s2Anchors.tubes.t1.x, y: s2Anchors.tubes.t1.y - 36 },
        actionType: 'drag',
        targetLabel: isAr ? 'ملقط' : 'Clamp',
      };
    }

    // 2. Lower clamped T1 into 95.0 °C boiling water bath
    if (!t1.inBath && t1.boilSeconds < REQUIRED_BENEDICT_BOIL_SECONDS && state.clampAttachedTo === 't1') {
      return {
        stepId: 's2-t1-to-bath',
        instruction: isAr
          ? 'انقل الأنبوب T1 بالملقط إلى الحمام المائي (95.0 °C)'
          : 'Carry clamped T1 into the 95.0 °C boiling water bath',
        from: s2Anchors.tubes.t1,
        to: s2Anchors.bathSlot,
        actionType: 'drag',
        targetLabel: '95.0 °C',
      };
    }

    // 3. Start the bath power/timer pad directly on the device fascia
    if (t1.inBath && !state.bathRunning && t1.boilSeconds < IDEAL_BENEDICT_BOIL_SECONDS) {
      return {
        stepId: 's2-bath-start',
        instruction: isAr
          ? 'اضغط زر START على واجهة الحمام المائي لبدء الغليان (3 دقائق)'
          : 'Tap on-device START pad to boil for 3:00 min',
        from: s2Anchors.bathPower,
        to: s2Anchors.bathPower,
        actionType: 'tap',
        targetLabel: 'START',
      };
    }

    // 4. While T1 boils (or after), swirl T2 (Biuret)
    if (t2.swirlProgress < 60) {
      return {
        stepId: 's2-swirl-t2',
        instruction: isAr
          ? 'حرّك أفقياً على أنبوب T2 (Biuret) لمزجه عند حرارة الغرفة'
          : 'Swipe horizontally on T2 (Biuret) to swirl at room temp',
        from: s2Anchors.tubes.t2,
        to: s2Anchors.tubes.t2,
        actionType: 'swirl',
        targetLabel: isAr ? 'تدوير' : 'Swirl',
      };
    }

    // 5. Swirl T3 (Lugol) at room temperature (NO boiling!)
    if (t3.swirlProgress < 60) {
      return {
        stepId: 's2-swirl-t3',
        instruction: isAr
          ? 'حرّك أفقياً على أنبوب T3 (Lugol) — لا تسخّنه!'
          : 'Swirl T3 (Lugol) at room temp — do NOT heat!',
        from: s2Anchors.tubes.t3,
        to: s2Anchors.tubes.t3,
        actionType: 'swirl',
        targetLabel: isAr ? 'تدوير' : 'Swirl',
      };
    }

    // 6. Vigorously shake stoppered T4 (Sudan III)
    if (t4.shakeProgress < 75) {
      return {
        stepId: 's2-shake-t4',
        instruction: isAr
          ? 'رجّ أنبوب T4 (Sudan III) المسدود بقوة لفصل الحلقة الدهنية'
          : 'Shake stoppered T4 (Sudan III) vigorously to form lipid ring',
        from: s2Anchors.tubes.t4,
        to: s2Anchors.tubes.t4,
        actionType: 'swirl',
        targetLabel: isAr ? 'رجّ!' : 'Shake!',
      };
    }

    // 7. Lift clamped T1 back to rack once timer finishes
    if (t1.inBath && t1.boilSeconds >= IDEAL_BENEDICT_BOIL_SECONDS - 1) {
      return {
        stepId: 's2-lift-t1',
        instruction: isAr
          ? 'انتهى الغليان (3:00 د)! اسحب الأنبوب T1 بالملقط لإعادته للحامل'
          : 'Boiling done (3:00 min)! Lift clamped T1 back to rack',
        from: s2Anchors.bathSlot,
        to: s2Anchors.tubes.t1,
        actionType: 'drag',
        targetLabel: isAr ? 'للحامل' : 'To rack',
      };
    }

    return null;
  }

  return null;
}

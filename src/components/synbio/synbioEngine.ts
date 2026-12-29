/**
 * Pure Synthetic Biology & Genetic Circuits Compiler Engine (Zero React!).
 * Models authentic SBOL-inspired DNA parts, strand polarity (5'->3' / 3'<-5'),
 * ligation efficiency, transcriptional read-through, basal leakiness (~2–8%),
 * NOT inverter repression (TetR/pTet), AND Split-GFP complementation (GFP1-10 + GFP11),
 * selective agar plating, UV 365 nm fluorescence, and strict Exam Mode redaction.
 */

export type SynbioLabMode = 'training' | 'exam';
export type SynbioSceneId = 'scene1' | 'scene2' | 'scene3' | 'scene4';
export type SynbioMissionId = 'hello-gfp' | 'not-inverter' | 'and-split-gfp';

export type DnaPartId =
  | 'pLac'
  | 'pBAD'
  | 'pTet'
  | 'pConst'
  | 'RBS'
  | 'GFP'
  | 'TetR'
  | 'GFP1-10'
  | 'GFP11'
  | 'T'
  | 'ori'
  | 'AmpR'
  | 'KanR';

export type DnaPartRole = 'promoter' | 'rbs' | 'cds' | 'terminator' | 'ori' | 'marker';
export type StrandPolarity = 'forward' | 'reverse';
export type AgarPlateId = 'lb' | 'lb-amp' | 'lb-kan';

export interface BilingualText {
  ar: string;
  en: string;
}

export interface DnaPartDefinition {
  id: DnaPartId;
  code: string;
  role: DnaPartRole;
  sizeBp: number;
  color: string;
  stroke: string;
  badgeBg: string;
  leftOverhang: 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
  rightOverhang: 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
  shortName: BilingualText;
  roleLabel: BilingualText;
  analogy: BilingualText;
  tooltip: BilingualText;
}

export const BACKBONE_SPACER_BP = 1000;

export const OVERHANG_COLORS: Readonly<Record<'A' | 'B' | 'C' | 'D' | 'E' | 'F', string>> = {
  A: '#0ea5e9',
  B: '#f59e0b',
  C: '#10b981',
  D: '#ef4444',
  E: '#8b5cf6',
  F: '#14b8a6',
};

export const DNA_PARTS: Readonly<Record<DnaPartId, DnaPartDefinition>> = {
  pLac: {
    id: 'pLac',
    code: 'pLac',
    role: 'promoter',
    sizeBp: 100,
    color: '#0284c7',
    stroke: '#0369a1',
    badgeBg: '#e0f2fe',
    leftOverhang: 'A',
    rightOverhang: 'B',
    shortName: { ar: 'محفّز pLac', en: 'pLac Promoter' },
    roleLabel: { ar: 'مفتاح تشغيل (IPTG)', en: 'Inducible Switch (IPTG)' },
    analogy: {
      ar: 'مفتاح تشغيل محجوب بمثبّط LacI؛ إضافة IPTG تزيح المثبّط فيبدأ النسخ.',
      en: 'Switch blocked by LacI repressor; adding IPTG releases it to start transcription.',
    },
    tooltip: {
      ar: 'يعمل عند وجود IPTG (~100 bp) مع تسرّب قاعدي طفيف ~5%.',
      en: 'Turns ON with IPTG (~100 bp) with ~5% basal leakiness.',
    },
  },
  pBAD: {
    id: 'pBAD',
    code: 'pBAD',
    role: 'promoter',
    sizeBp: 1200,
    color: '#d97706',
    stroke: '#b45309',
    badgeBg: '#fef3c7',
    leftOverhang: 'A',
    rightOverhang: 'B',
    shortName: { ar: 'محفّز pBAD', en: 'pBAD Promoter' },
    roleLabel: { ar: 'مفتاح تشغيل (Arabinose)', en: 'Inducible Switch (Arabinose)' },
    analogy: {
      ar: 'مفتاح مضبوط بمنظّم AraC؛ لا يُفعَّل إلا بوجود سكر Arabinose.',
      en: 'Regulated by AraC; tightly OFF until Arabinose sugar is supplied.',
    },
    tooltip: {
      ar: 'شديد الإحكام (~1200 bp) بتسرّب قاعدي ~3% فقط.',
      en: 'Tightly repressed (~1200 bp) with only ~3% basal leak.',
    },
  },
  pTet: {
    id: 'pTet',
    code: 'pTet',
    role: 'promoter',
    sizeBp: 75,
    color: '#e11d48',
    stroke: '#be123c',
    badgeBg: '#ffe4e6',
    leftOverhang: 'A',
    rightOverhang: 'B',
    shortName: { ar: 'محفّز pTet', en: 'pTet Promoter' },
    roleLabel: { ar: 'مفتاح مُثبَّط بـ TetR', en: 'Repressible Switch (TetR)' },
    analogy: {
      ar: 'يعمل افتراضياً (ON) ويُغلق فوراً عندما يلتصق به بروتين TetR.',
      en: 'ON by default, snapped OFF whenever TetR repressor binds it.',
    },
    tooltip: {
      ar: 'مكوّن جوهري في عاكس الإشارة NOT (~75 bp).',
      en: 'Core switch for the NOT genetic inverter (~75 bp).',
    },
  },
  pConst: {
    id: 'pConst',
    code: 'pConst',
    role: 'promoter',
    sizeBp: 60,
    color: '#4f46e5',
    stroke: '#4338ca',
    badgeBg: '#e0e7ff',
    leftOverhang: 'A',
    rightOverhang: 'B',
    shortName: { ar: 'محفّز pConst', en: 'pConst Promoter' },
    roleLabel: { ar: 'مفتاح دائم التشغيل', en: 'Constitutive Switch' },
    analogy: {
      ar: 'يعمل باستمرار دون انتظار أي محفّز خارجي (ON دائماً).',
      en: 'Continuously active regardless of external inducers.',
    },
    tooltip: {
      ar: 'محفّز ثابت (~60 bp) يعبّر باستمرار ويرفع العبء الأيضي.',
      en: 'Always-ON promoter (~60 bp) — continuous expression.',
    },
  },
  RBS: {
    id: 'RBS',
    code: 'RBS',
    role: 'rbs',
    sizeBp: 30,
    color: '#f59e0b',
    stroke: '#b45309',
    badgeBg: '#fef3c7',
    leftOverhang: 'B',
    rightOverhang: 'C',
    shortName: { ar: 'موقع RBS', en: 'RBS Site' },
    roleLabel: { ar: 'منصة رسوّ الريبوسوم', en: 'Ribosome Landing Pad' },
    analogy: {
      ar: 'بدون موقع RBS يخرج شريط mRNA لكن الريبوسوم يرتدّ عنه دون تصنيع بروتين.',
      en: 'Without RBS, mRNA is made but ribosomes bounce off without translation.',
    },
    tooltip: {
      ar: 'مفتاح بدء الترجمة (~30 bp)؛ يجب توجيهه 5\'→3\'.',
      en: 'Translation initiation site (~30 bp); must face 5\'→3\'.',
    },
  },
  GFP: {
    id: 'GFP',
    code: 'GFP',
    role: 'cds',
    sizeBp: 720,
    color: '#10b981',
    stroke: '#047857',
    badgeBg: '#d1fae5',
    leftOverhang: 'C',
    rightOverhang: 'D',
    shortName: { ar: 'جين GFP', en: 'GFP Reporter' },
    roleLabel: { ar: 'مصباح أخضر متفلور', en: 'Green Fluorescent Reporter' },
    analogy: {
      ar: 'ينتج البروتين الأخضر المتفلور الذي يضيء عند 509 nm تحت أشعة 365 nm UV.',
      en: 'Encodes full GFP emitting 509 nm neon green under 365 nm UV.',
    },
    tooltip: {
      ar: 'وحدة ترميز كاملة (~720 bp) للرصد البصري والكمّي.',
      en: 'Complete reporter CDS (~720 bp) for optical readout.',
    },
  },
  TetR: {
    id: 'TetR',
    code: 'TetR',
    role: 'cds',
    sizeBp: 625,
    color: '#dc2626',
    stroke: '#991b1b',
    badgeBg: '#fee2e2',
    leftOverhang: 'C',
    rightOverhang: 'D',
    shortName: { ar: 'مثبّط TetR', en: 'TetR Repressor' },
    roleLabel: { ar: 'قاطع يُغلق محفّز pTet', en: 'Represses pTet (NOT)' },
    analogy: {
      ar: 'بروتين قاطع يطير ليلتصق بموقع pTet ويمنع نسخ GFP — قلب الإشارة إلى عكسها!',
      en: 'Repressor protein that locks pTet shut to invert the signal.',
    },
    tooltip: {
      ar: 'ينفّذ عملية العكس المنطقي NOT (~625 bp).',
      en: 'Executes logical NOT inversion (~625 bp).',
    },
  },
  'GFP1-10': {
    id: 'GFP1-10',
    code: 'GFP1-10',
    role: 'cds',
    sizeBp: 645,
    color: '#059669',
    stroke: '#065f46',
    badgeBg: '#d1fae5',
    leftOverhang: 'C',
    rightOverhang: 'D',
    shortName: { ar: 'شظية GFP1-10', en: 'GFP1-10 Fragment' },
    roleLabel: { ar: 'النصف الكبير (لا يضيء وحده)', en: 'Large Half (Dark Alone)' },
    analogy: {
      ar: 'الجزء الأكبر من GFP لكنه يبقى مظلماً حتى يلتقي بشريكه القصير GFP11.',
      en: 'Non-fluorescent scaffold that lights up only after binding GFP11.',
    },
    tooltip: {
      ar: 'نصف بوابة AND الثنائية (~645 bp).',
      en: 'Large complementation partner for AND gate (~645 bp).',
    },
  },
  GFP11: {
    id: 'GFP11',
    code: 'GFP11',
    role: 'cds',
    sizeBp: 50,
    color: '#34d399',
    stroke: '#059669',
    badgeBg: '#ecfdf5',
    leftOverhang: 'C',
    rightOverhang: 'D',
    shortName: { ar: 'ببتيد GFP11', en: 'GFP11 Peptide' },
    roleLabel: { ar: 'النصف المكمل القصير', en: 'Short Complementation Tag' },
    analogy: {
      ar: 'قطعة قصيرة جداً (16 حمضاً أمينياً) تلتحم ذاتياً بـ GFP1-10 فيكتمل التوهّج.',
      en: 'Tiny 16-aa strand that self-assembles with GFP1-10 to glow green.',
    },
    tooltip: {
      ar: 'لا يضيء وحده (~50 bp)؛ يحتاج وجود GFP1-10 معاً.',
      en: 'Dark alone (~50 bp); requires GFP1-10 to fluoresce.',
    },
  },
  T: {
    id: 'T',
    code: 'T',
    role: 'terminator',
    sizeBp: 130,
    color: '#ef4444',
    stroke: '#b91c1c',
    badgeBg: '#fee2e2',
    leftOverhang: 'D',
    rightOverhang: 'E',
    shortName: { ar: 'مُنهي rrnB T1', en: 'rrnB T1 Terminator' },
    roleLabel: { ar: 'جدار إيقاف النسخ', en: 'Transcription Stop Wall' },
    analogy: {
      ar: 'يُنهي النسخ بنظافة؛ حذفه يسبّب تسرّب RNAP حول البلازميد وعبئاً أيضياً يخفض المستعمرات 55%.',
      en: 'Stops RNAP cleanly; missing it causes read-through burden (-55% colonies).',
    },
    tooltip: {
      ar: 'مُنهٍ مستقل عن Rho (~130 bp) يمنع تداخل الوحدات.',
      en: 'Rho-independent terminator (~130 bp) preventing read-through.',
    },
  },
  ori: {
    id: 'ori',
    code: 'ori',
    role: 'ori',
    sizeBp: 600,
    color: '#7c3aed',
    stroke: '#5b21b6',
    badgeBg: '#ede9fe',
    leftOverhang: 'E',
    rightOverhang: 'F',
    shortName: { ar: 'منشأ ori (pMB1)', en: 'pMB1 ori' },
    roleLabel: { ar: 'محرّك مضاعفة البلازميد', en: 'Replication Engine' },
    analogy: {
      ar: 'يأمر الخلية بمضاعفة البلازميد قبل كل انقسام؛ دونه تولد الخلايا البنات فارغة (0 مستعمرات).',
      en: 'Copies the plasmid each division; missing it yields plasmid-free cells (0 colonies).',
    },
    tooltip: {
      ar: 'منشأ pMB1 عالي النسخ (~600 bp).',
      en: 'High-copy pMB1 replication origin (~600 bp).',
    },
  },
  AmpR: {
    id: 'AmpR',
    code: 'AmpR',
    role: 'marker',
    sizeBp: 860,
    color: '#0891b2',
    stroke: '#0e7490',
    badgeBg: '#cffafe',
    leftOverhang: 'F',
    rightOverhang: 'A',
    shortName: { ar: 'واسم AmpR', en: 'AmpR (bla)' },
    roleLabel: { ar: 'مقاومة الأمبيسيلين', en: 'Ampicillin Resistance' },
    analogy: {
      ar: 'يشفّر إنزيم β-lactamase؛ هو تذكرة النجاة الوحيدة على أطباق LB + Amp.',
      en: 'Encodes β-lactamase; essential survival ticket on LB + Amp plates.',
    },
    tooltip: {
      ar: 'تذكرة البقاء على LB + Amp (~860 bp).',
      en: 'Selection marker for LB + Amp (~860 bp).',
    },
  },
  KanR: {
    id: 'KanR',
    code: 'KanR',
    role: 'marker',
    sizeBp: 810,
    color: '#6366f1',
    stroke: '#4338ca',
    badgeBg: '#e0e7ff',
    leftOverhang: 'F',
    rightOverhang: 'A',
    shortName: { ar: 'واسم KanR', en: 'KanR Marker' },
    roleLabel: { ar: 'مقاومة الكانامايسين', en: 'Kanamycin Resistance' },
    analogy: {
      ar: 'يحمي البكتيريا من Kanamycin فقط؛ يموت تماماً على طبق LB + Amp!',
      en: 'Protects only against Kanamycin; yields 0 colonies on LB + Amp!',
    },
    tooltip: {
      ar: 'تذكرة البقاء على LB + Kan (~810 bp).',
      en: 'Selection marker for LB + Kan (~810 bp).',
    },
  },
};

export interface PlasmidSlotDef {
  id: string;
  cassette: 1 | 2 | 'backbone';
  role: DnaPartRole;
  expectedPart: DnaPartId;
  label: BilingualText;
  leftOverhang: 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
  rightOverhang: 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
}

export interface PlacedDnaPart {
  partId: DnaPartId;
  polarity: StrandPolarity;
}

export interface TruthTableRowSpec {
  id: string;
  iptg: boolean;
  ara: boolean;
  label: string;
  expectedOn: boolean;
  expectedRfuRange: [number, number];
  note: BilingualText;
}

export interface SynbioMissionDef {
  id: SynbioMissionId;
  order: number;
  name: BilingualText;
  shortTag: string;
  designBrief: BilingualText;
  targetPlate: AgarPlateId;
  requiresAra: boolean;
  slots: PlasmidSlotDef[];
  trayParts: DnaPartId[];
  specHeader: string;
  truthTable: TruthTableRowSpec[];
  targetSummary: string;
  logicGate: 'IPTG-Inducible' | 'NOT' | 'AND';
  subtitle: BilingualText;
}

export const SYNBIO_MISSIONS: Readonly<Record<SynbioMissionId, SynbioMissionDef>> = {
  'hello-gfp': {
    id: 'hello-gfp',
    order: 1,
    name: { ar: 'أول برنامج خلوي', en: 'Hello GFP' },
    shortTag: '1. Hello GFP',
    designBrief: {
      ar: 'صمّم خلية تتوهّج بالأخضر فقط عند وجود IPTG وتُطفأ بغيابه — على وسط LB + Amp.',
      en: 'Design a cell that glows green ONLY when IPTG is present and stays dark without it — on LB + Amp.',
    },
    targetPlate: 'lb-amp',
    requiresAra: false,
    slots: [
      {
        id: 'c1_prom',
        cassette: 1,
        role: 'promoter',
        expectedPart: 'pLac',
        label: { ar: 'محفّز', en: 'Promoter' },
        leftOverhang: 'A',
        rightOverhang: 'B',
      },
      {
        id: 'c1_rbs',
        cassette: 1,
        role: 'rbs',
        expectedPart: 'RBS',
        label: { ar: 'RBS', en: 'RBS' },
        leftOverhang: 'B',
        rightOverhang: 'C',
      },
      {
        id: 'c1_cds',
        cassette: 1,
        role: 'cds',
        expectedPart: 'GFP',
        label: { ar: 'جين', en: 'CDS' },
        leftOverhang: 'C',
        rightOverhang: 'D',
      },
      {
        id: 'c1_term',
        cassette: 1,
        role: 'terminator',
        expectedPart: 'T',
        label: { ar: 'مُنهي', en: 'Term' },
        leftOverhang: 'D',
        rightOverhang: 'E',
      },
      {
        id: 'bb_ori',
        cassette: 'backbone',
        role: 'ori',
        expectedPart: 'ori',
        label: { ar: 'ori', en: 'ori' },
        leftOverhang: 'E',
        rightOverhang: 'F',
      },
      {
        id: 'bb_marker',
        cassette: 'backbone',
        role: 'marker',
        expectedPart: 'AmpR',
        label: { ar: 'واسم', en: 'Marker' },
        leftOverhang: 'F',
        rightOverhang: 'A',
      },
    ],
    trayParts: ['pLac', 'pConst', 'RBS', 'GFP', 'T', 'ori', 'AmpR', 'KanR'],
    specHeader: 'pLC-GFP',
    truthTable: [
      {
        id: 'none',
        iptg: false,
        ara: false,
        label: '-',
        expectedOn: false,
        expectedRfuRange: [3, 10],
        note: { ar: 'مطفأ عملياً • تسرّب قاعدي طفيف', en: 'OFF • slight basal leak' },
      },
      {
        id: 'iptg',
        iptg: true,
        ara: false,
        label: '+IPTG',
        expectedOn: true,
        expectedRfuRange: [88, 100],
        note: { ar: 'توهّج أخضر ساطع', en: 'Bright neon green ON' },
      },
    ],
    targetSummary: 'IPTG → GFP ON',
    logicGate: 'IPTG-Inducible',
    subtitle: { ar: 'محفّز بـ IPTG', en: 'IPTG-Inducible' },
  },
  'not-inverter': {
    id: 'not-inverter',
    order: 2,
    name: { ar: 'عاكس الإشارة NOT', en: 'NOT Inverter' },
    shortTag: '2. NOT',
    designBrief: {
      ar: 'صمّم عاكس إشارة يتوهّج بالأخضر عند غياب IPTG وينطفئ عند إضافته — على وسط LB + Amp.',
      en: 'Build a genetic NOT inverter: glows green WITHOUT IPTG and turns DARK with IPTG — on LB + Amp.',
    },
    targetPlate: 'lb-amp',
    requiresAra: false,
    slots: [
      {
        id: 'c1_prom',
        cassette: 1,
        role: 'promoter',
        expectedPart: 'pLac',
        label: { ar: 'محفّز 1', en: 'Prom 1' },
        leftOverhang: 'A',
        rightOverhang: 'B',
      },
      {
        id: 'c1_rbs',
        cassette: 1,
        role: 'rbs',
        expectedPart: 'RBS',
        label: { ar: 'RBS 1', en: 'RBS 1' },
        leftOverhang: 'B',
        rightOverhang: 'C',
      },
      {
        id: 'c1_cds',
        cassette: 1,
        role: 'cds',
        expectedPart: 'TetR',
        label: { ar: 'قاطع', en: 'CDS 1' },
        leftOverhang: 'C',
        rightOverhang: 'D',
      },
      {
        id: 'c1_term',
        cassette: 1,
        role: 'terminator',
        expectedPart: 'T',
        label: { ar: 'مُنهي 1', en: 'Term 1' },
        leftOverhang: 'D',
        rightOverhang: 'E',
      },
      {
        id: 'c2_prom',
        cassette: 2,
        role: 'promoter',
        expectedPart: 'pTet',
        label: { ar: 'محفّز 2', en: 'Prom 2' },
        leftOverhang: 'A',
        rightOverhang: 'B',
      },
      {
        id: 'c2_rbs',
        cassette: 2,
        role: 'rbs',
        expectedPart: 'RBS',
        label: { ar: 'RBS 2', en: 'RBS 2' },
        leftOverhang: 'B',
        rightOverhang: 'C',
      },
      {
        id: 'c2_cds',
        cassette: 2,
        role: 'cds',
        expectedPart: 'GFP',
        label: { ar: 'مصباح', en: 'CDS 2' },
        leftOverhang: 'C',
        rightOverhang: 'D',
      },
      {
        id: 'c2_term',
        cassette: 2,
        role: 'terminator',
        expectedPart: 'T',
        label: { ar: 'مُنهي 2', en: 'Term 2' },
        leftOverhang: 'D',
        rightOverhang: 'E',
      },
      {
        id: 'bb_ori',
        cassette: 'backbone',
        role: 'ori',
        expectedPart: 'ori',
        label: { ar: 'ori', en: 'ori' },
        leftOverhang: 'E',
        rightOverhang: 'F',
      },
      {
        id: 'bb_marker',
        cassette: 'backbone',
        role: 'marker',
        expectedPart: 'AmpR',
        label: { ar: 'واسم', en: 'Marker' },
        leftOverhang: 'F',
        rightOverhang: 'A',
      },
    ],
    trayParts: ['pLac', 'pTet', 'RBS', 'TetR', 'GFP', 'T', 'ori', 'AmpR', 'KanR'],
    specHeader: 'pLC-NOT',
    truthTable: [
      {
        id: 'none',
        iptg: false,
        ara: false,
        label: '-',
        expectedOn: true,
        expectedRfuRange: [88, 100],
        note: { ar: 'لا يوجد TetR ← pTet يعمل (ON)', en: 'No TetR → pTet ON' },
      },
      {
        id: 'iptg',
        iptg: true,
        ara: false,
        label: '+IPTG',
        expectedOn: false,
        expectedRfuRange: [3, 12],
        note: { ar: 'TetR يُغلق pTet ← إطفاء (OFF)', en: 'TetR represses pTet → OFF' },
      },
    ],
    targetSummary: 'NOT(IPTG) → GFP',
    logicGate: 'NOT',
    subtitle: { ar: 'عاكس منطقي NOT', en: 'NOT Inverter' },
  },
  'and-split-gfp': {
    id: 'and-split-gfp',
    order: 3,
    name: { ar: 'بوابة AND المزدوجة (Split-GFP)', en: 'AND Split-GFP Gate' },
    shortTag: '3. AND',
    designBrief: {
      ar: 'صمّم مستشعراً يتوهّج فقط عند وجود IPTG و Arabinose معاً (Split-GFP) — على وسط LB + Amp.',
      en: 'Build a Split-GFP biosensor that glows ONLY when BOTH IPTG and Arabinose are present — on LB + Amp.',
    },
    targetPlate: 'lb-amp',
    requiresAra: true,
    slots: [
      {
        id: 'c1_prom',
        cassette: 1,
        role: 'promoter',
        expectedPart: 'pLac',
        label: { ar: 'محفّز 1', en: 'Prom 1' },
        leftOverhang: 'A',
        rightOverhang: 'B',
      },
      {
        id: 'c1_rbs',
        cassette: 1,
        role: 'rbs',
        expectedPart: 'RBS',
        label: { ar: 'RBS 1', en: 'RBS 1' },
        leftOverhang: 'B',
        rightOverhang: 'C',
      },
      {
        id: 'c1_cds',
        cassette: 1,
        role: 'cds',
        expectedPart: 'GFP1-10',
        label: { ar: 'شظية 1', en: 'CDS 1' },
        leftOverhang: 'C',
        rightOverhang: 'D',
      },
      {
        id: 'c1_term',
        cassette: 1,
        role: 'terminator',
        expectedPart: 'T',
        label: { ar: 'مُنهي 1', en: 'Term 1' },
        leftOverhang: 'D',
        rightOverhang: 'E',
      },
      {
        id: 'c2_prom',
        cassette: 2,
        role: 'promoter',
        expectedPart: 'pBAD',
        label: { ar: 'محفّز 2', en: 'Prom 2' },
        leftOverhang: 'A',
        rightOverhang: 'B',
      },
      {
        id: 'c2_rbs',
        cassette: 2,
        role: 'rbs',
        expectedPart: 'RBS',
        label: { ar: 'RBS 2', en: 'RBS 2' },
        leftOverhang: 'B',
        rightOverhang: 'C',
      },
      {
        id: 'c2_cds',
        cassette: 2,
        role: 'cds',
        expectedPart: 'GFP11',
        label: { ar: 'شظية 2', en: 'CDS 2' },
        leftOverhang: 'C',
        rightOverhang: 'D',
      },
      {
        id: 'c2_term',
        cassette: 2,
        role: 'terminator',
        expectedPart: 'T',
        label: { ar: 'مُنهي 2', en: 'Term 2' },
        leftOverhang: 'D',
        rightOverhang: 'E',
      },
      {
        id: 'bb_ori',
        cassette: 'backbone',
        role: 'ori',
        expectedPart: 'ori',
        label: { ar: 'ori', en: 'ori' },
        leftOverhang: 'E',
        rightOverhang: 'F',
      },
      {
        id: 'bb_marker',
        cassette: 'backbone',
        role: 'marker',
        expectedPart: 'AmpR',
        label: { ar: 'واسم', en: 'Marker' },
        leftOverhang: 'F',
        rightOverhang: 'A',
      },
    ],
    trayParts: ['pLac', 'pBAD', 'RBS', 'GFP1-10', 'GFP11', 'T', 'ori', 'AmpR', 'KanR'],
    specHeader: 'pLC-AND',
    truthTable: [
      {
        id: '00',
        iptg: false,
        ara: false,
        label: '-/-',
        expectedOn: false,
        expectedRfuRange: [1, 6],
        note: { ar: 'لا نصف متاح ← إطفاء', en: 'Neither half expressed → OFF' },
      },
      {
        id: '10',
        iptg: true,
        ara: false,
        label: '+IPTG',
        expectedOn: false,
        expectedRfuRange: [1, 8],
        note: { ar: 'GFP1-10 وحده لا يضيء', en: 'GFP1-10 alone is dark' },
      },
      {
        id: '01',
        iptg: false,
        ara: true,
        label: '+Ara',
        expectedOn: false,
        expectedRfuRange: [1, 8],
        note: { ar: 'GFP11 وحده لا يضيء', en: 'GFP11 alone is dark' },
      },
      {
        id: '11',
        iptg: true,
        ara: true,
        label: '+Both',
        expectedOn: true,
        expectedRfuRange: [88, 100],
        note: { ar: 'التحام الشظيتين ← GFP ساطع!', en: 'Halves snap together → GFP ON!' },
      },
    ],
    targetSummary: 'IPTG ∧ Ara → GFP',
    logicGate: 'AND',
    subtitle: { ar: 'بوابة AND • Split-GFP', en: 'AND • Split-GFP' },
  },
};

export interface TestWellState {
  id: string;
  iptg: boolean;
  ara: boolean;
  tested: boolean;
  /** True if learner poured an unneeded inducer into a well (e.g. Ara on hello-gfp) */
  wrongInducerAdded: boolean;
}

export interface AgarPlateState {
  id: AgarPlateId;
  iptgSupplemented: boolean;
  araSupplemented: boolean;
  inoculated: boolean;
  spreadProgress: number; // 0..1 via real reversal drags
  spreadStrokes: number;
  incubated: boolean;
  incubationHours: number; // 0..16
  onUv: boolean;
}

export interface SynbioLabState {
  mode: SynbioLabMode;
  scene: SynbioSceneId;
  missionId: SynbioMissionId;
  slots: Record<string, PlacedDnaPart | null>;
  ligated: boolean;
  /** Optional flag for testing/representing direct single-promoter operon fusion */
  operonFused?: boolean;
  /** Training self-challenge mode hides slot ghost silhouettes */
  hideSilhouettes: boolean;
  activeCassetteView: 1 | 2;
  selectedPartId: DnaPartId | null;
  selectedWellId: string;
  wells: Record<string, TestWellState>;
  plates: Record<AgarPlateId, AgarPlateState>;
  tipLoaded: boolean;
  tipHasCulture: boolean;
  usedTipsCount: number;
  uvLampOn: boolean;
  placedPartsCount: number;
  submitted: boolean;
  quizAnswerIndex: number | null;
  /** Optional last plate chosen for UV inspection */
  uvPlateId: AgarPlateId | null;
}

export function createInitialWells(missionId: SynbioMissionId): Record<string, TestWellState> {
  if (missionId === 'and-split-gfp') {
    return {
      '00': { id: '00', iptg: false, ara: false, tested: false, wrongInducerAdded: false },
      '10': { id: '10', iptg: false, ara: false, tested: false, wrongInducerAdded: false },
      '01': { id: '01', iptg: false, ara: false, tested: false, wrongInducerAdded: false },
      '11': { id: '11', iptg: false, ara: false, tested: false, wrongInducerAdded: false },
    };
  }
  return {
    none: { id: 'none', iptg: false, ara: false, tested: false, wrongInducerAdded: false },
    iptg: { id: 'iptg', iptg: false, ara: false, tested: false, wrongInducerAdded: false },
  };
}

export function createInitialPlates(): Record<AgarPlateId, AgarPlateState> {
  return {
    lb: {
      id: 'lb',
      iptgSupplemented: false,
      araSupplemented: false,
      inoculated: false,
      spreadProgress: 0,
      spreadStrokes: 0,
      incubated: false,
      incubationHours: 0,
      onUv: false,
    },
    'lb-amp': {
      id: 'lb-amp',
      iptgSupplemented: false,
      araSupplemented: false,
      inoculated: false,
      spreadProgress: 0,
      spreadStrokes: 0,
      incubated: false,
      incubationHours: 0,
      onUv: false,
    },
    'lb-kan': {
      id: 'lb-kan',
      iptgSupplemented: false,
      araSupplemented: false,
      inoculated: false,
      spreadProgress: 0,
      spreadStrokes: 0,
      incubated: false,
      incubationHours: 0,
      onUv: false,
    },
  };
}

export function createInitialSynbioState(
  missionId: SynbioMissionId = 'hello-gfp',
  mode: SynbioLabMode = 'training'
): SynbioLabState {
  const mission = SYNBIO_MISSIONS[missionId];
  const slots: Record<string, PlacedDnaPart | null> = {};
  for (const s of mission.slots) {
    slots[s.id] = null;
  }
  const wells = createInitialWells(missionId);
  const firstWellId = Object.keys(wells)[0];
  return {
    mode,
    scene: 'scene1',
    missionId,
    slots,
    ligated: false,
    operonFused: false,
    hideSilhouettes: false,
    activeCassetteView: 1,
    selectedPartId: null,
    selectedWellId: firstWellId,
    wells,
    plates: createInitialPlates(),
    tipLoaded: false,
    tipHasCulture: false,
    usedTipsCount: 0,
    uvLampOn: false,
    placedPartsCount: 0,
    submitted: false,
    quizAnswerIndex: null,
    uvPlateId: null,
  };
}

export function buildPerfectSlots(missionId: SynbioMissionId): Record<string, PlacedDnaPart | null> {
  const mission = SYNBIO_MISSIONS[missionId];
  const slots: Record<string, PlacedDnaPart | null> = {};
  for (const s of mission.slots) {
    slots[s.id] = { partId: s.expectedPart, polarity: 'forward' };
  }
  return slots;
}

export interface ConditionEvalResult {
  iptg: boolean;
  ara: boolean;
  rfu: number; // 0..100
  isOn: boolean;
  gfpLevel: number; // 0..1
  tetRLevel: number; // 0..1
  gfp1_10Level: number; // 0..1
  gfp11Level: number; // 0..1
  c1Status: 'active' | 'off-basal' | 'no-promoter' | 'inverted-promoter' | 'no-rbs' | 'inverted-rbs' | 'inverted-cds' | 'read-through' | 'wrong-inducer';
  c2Status?: 'active' | 'off-basal' | 'no-promoter' | 'inverted-promoter' | 'no-rbs' | 'inverted-rbs' | 'inverted-cds' | 'read-through' | 'repressed-by-tetr' | 'wrong-inducer';
  readThrough: boolean;
  plasmidLost: boolean;
}

export type CompilerIssueCode =
  | 'missing_promoter'
  | 'inverted_promoter'
  | 'missing_rbs'
  | 'inverted_rbs'
  | 'missing_cds'
  | 'inverted_cds'
  | 'missing_terminator'
  | 'unligated_plasmid'
  | 'missing_ori'
  | 'missing_marker'
  | 'wrong_marker'
  | 'non_selective_plate'
  | 'wrong_inducer'
  | 'accidental_operon'
  | 'wrong_part_logic'
  | 'plate_not_spread'
  | 'plate_not_incubated';

export interface CompilerIssue {
  code: CompilerIssueCode;
  severity: 'critical' | 'major' | 'minor';
  penalty: number;
  title: BilingualText;
  explanation: BilingualText;
  howToFix: BilingualText;
  metricLabel?: string;
}

export interface PlateVerificationResult {
  plateId: AgarPlateId;
  outcome: 'not-tested' | 'no-growth' | 'confluent-lawn' | 'nicked-few' | 'colonies-dark' | 'colonies-green' | 'colonies-dim-readthrough';
  colonyCount: number;
  fluorescesUnderUv: boolean;
  uvGlowIntensity: number; // 0..1
}

export interface TruthRowCompiled extends TruthTableRowSpec {
  evalResult: ConditionEvalResult;
  matchesExpected: boolean;
}

export interface CompiledPlasmidResult {
  missionId: SynbioMissionId;
  totalBp: number;
  totalKb: string;
  sbolSpec: string;
  hasOri: boolean;
  markerId: DnaPartId | null;
  hasReadThrough: boolean;
  accidentalOperon: boolean;
  ligated: boolean;
  assemblyComplete: boolean;
  truthRows: TruthRowCompiled[];
  truthTablePassed: boolean;
  colonyMultiplier: number;
  plates: Record<AgarPlateId, PlateVerificationResult>;
  issues: CompilerIssue[];
  score: number;
  passed: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function promoterActivity(
  part: PlacedDnaPart | null,
  iptg: boolean,
  ara: boolean,
  tetRLevel: number
): { activity: number; status: 'active' | 'off-basal' | 'no-promoter' | 'inverted-promoter' | 'repressed-by-tetr' | 'wrong-inducer' } {
  if (!part) return { activity: 0.01, status: 'no-promoter' };
  if (part.polarity === 'reverse') return { activity: 0.01, status: 'inverted-promoter' };

  switch (part.partId) {
    case 'pLac':
      if (iptg) return { activity: 0.95, status: 'active' };
      if (ara) return { activity: 0.05, status: 'wrong-inducer' };
      return { activity: 0.05, status: 'off-basal' };
    case 'pBAD':
      if (ara) return { activity: 0.94, status: 'active' };
      if (iptg) return { activity: 0.03, status: 'wrong-inducer' };
      return { activity: 0.03, status: 'off-basal' };
    case 'pTet':
      if (tetRLevel > 0.35) return { activity: 0.06, status: 'repressed-by-tetr' };
      return { activity: 0.95, status: 'active' };
    case 'pConst':
      return { activity: 0.98, status: 'active' };
    default:
      return { activity: 0.01, status: 'no-promoter' };
  }
}

function rbsEfficiency(part: PlacedDnaPart | null): { eff: number; issue?: 'no-rbs' | 'inverted-rbs' } {
  if (!part || part.partId !== 'RBS') return { eff: 0.01, issue: 'no-rbs' };
  if (part.polarity === 'reverse') return { eff: 0.01, issue: 'inverted-rbs' };
  return { eff: 1 };
}

function cdsExpression(
  part: PlacedDnaPart | null,
  tx: number,
  tl: number
): { amount: number; cdsId: DnaPartId | null; inverted: boolean } {
  if (!part) return { amount: 0, cdsId: null, inverted: false };
  if (part.polarity === 'reverse') return { amount: 0.01, cdsId: part.partId, inverted: true };
  return { amount: clamp(tx * tl, 0, 1), cdsId: part.partId, inverted: false };
}

function formatPartToken(part: PlacedDnaPart | null): string {
  if (!part) return '___';
  return part.polarity === 'reverse' ? `<${part.partId}` : part.partId;
}

export function isAccidentalAndOperon(state: SynbioLabState): boolean {
  if (state.missionId !== 'and-split-gfp') return false;
  if (state.operonFused) return true;
  const p1 = state.slots.c1_prom;
  const p2 = state.slots.c2_prom;
  const cds1 = state.slots.c1_cds?.partId;
  const cds2 = state.slots.c2_cds?.partId;
  const hasBothHalves =
    (cds1 === 'GFP1-10' && cds2 === 'GFP11') || (cds1 === 'GFP11' && cds2 === 'GFP1-10');
  if (!hasBothHalves) return false;
  // Same forward promoter driving both halves (e.g., pLac + pLac, or pConst on either)
  if (
    p1 &&
    p2 &&
    p1.polarity === 'forward' &&
    p2.polarity === 'forward' &&
    (p1.partId === p2.partId || p1.partId === 'pConst' || p2.partId === 'pConst')
  ) {
    return true;
  }
  return false;
}

export function evaluateCircuitAtCondition(
  state: SynbioLabState,
  iptg: boolean,
  ara: boolean
): ConditionEvalResult {
  const mission = SYNBIO_MISSIONS[state.missionId];
  const hasOri = state.slots.bb_ori?.partId === 'ori' && state.slots.bb_ori?.polarity === 'forward';
  const hasTwoCassettes = mission.slots.some((s) => s.cassette === 2);

  const c1Prom = state.slots.c1_prom ?? null;
  const c1Rbs = state.slots.c1_rbs ?? null;
  const c1Cds = state.slots.c1_cds ?? null;
  const c1Term = state.slots.c1_term ?? null;

  const c1TermOk = c1Term?.partId === 'T' && c1Term?.polarity === 'forward';
  const p1Eval = promoterActivity(c1Prom, iptg, ara, 0);
  const r1Eval = rbsEfficiency(c1Rbs);
  const c1Prot = cdsExpression(c1Cds, p1Eval.activity, r1Eval.eff);

  let c1Status: ConditionEvalResult['c1Status'] = p1Eval.status === 'repressed-by-tetr' ? 'active' : p1Eval.status;
  if (c1Status === 'active' || c1Status === 'off-basal') {
    if (r1Eval.issue) c1Status = r1Eval.issue;
    else if (c1Prot.inverted) c1Status = 'inverted-cds';
    else if (!c1TermOk && p1Eval.activity > 0.3) c1Status = 'read-through';
  }

  let tetRLevel = c1Prot.cdsId === 'TetR' ? c1Prot.amount : 0;
  let gfpLevel = c1Prot.cdsId === 'GFP' ? c1Prot.amount : 0;
  let gfp1_10Level = c1Prot.cdsId === 'GFP1-10' ? c1Prot.amount : 0;
  let gfp11Level = c1Prot.cdsId === 'GFP11' ? c1Prot.amount : 0;
  let c2Status: ConditionEvalResult['c2Status'];
  let readThrough = !c1TermOk;

  if (hasTwoCassettes) {
    const c2Prom = state.slots.c2_prom ?? null;
    const c2Rbs = state.slots.c2_rbs ?? null;
    const c2Cds = state.slots.c2_cds ?? null;
    const c2Term = state.slots.c2_term ?? null;
    const c2TermOk = c2Term?.partId === 'T' && c2Term?.polarity === 'forward';
    if (!c2TermOk) readThrough = true;

    const accidentalOperon = isAccidentalAndOperon(state);
    // Read-through from missing C1 terminator bleeds small leaky signal into C2
    const bleed = !c1TermOk && p1Eval.activity > 0.3 ? 0.12 : 0;
    const p2Eval = promoterActivity(
      c2Prom,
      iptg,
      ara,
      tetRLevel
    );
    const effectiveP2Tx = clamp(
      (accidentalOperon && state.operonFused ? p1Eval.activity : p2Eval.activity) + bleed,
      0,
      1
    );
    const r2Eval = rbsEfficiency(c2Rbs);
    const c2Prot = cdsExpression(c2Cds, effectiveP2Tx, r2Eval.eff);

    c2Status = p2Eval.status;
    if (c2Status === 'active' || c2Status === 'off-basal') {
      if (r2Eval.issue) c2Status = r2Eval.issue;
      else if (c2Prot.inverted) c2Status = 'inverted-cds';
      else if (!c2TermOk && effectiveP2Tx > 0.3) c2Status = 'read-through';
    }

    if (c2Prot.cdsId === 'TetR') tetRLevel = Math.max(tetRLevel, c2Prot.amount);
    if (c2Prot.cdsId === 'GFP') gfpLevel = Math.max(gfpLevel, c2Prot.amount);
    if (c2Prot.cdsId === 'GFP1-10') gfp1_10Level = Math.max(gfp1_10Level, c2Prot.amount);
    if (c2Prot.cdsId === 'GFP11') gfp11Level = Math.max(gfp11Level, c2Prot.amount);

    // Direct accidental single-promoter operon override for GFP1-10 + GFP11 driven by pLac
    if (state.operonFused && state.missionId === 'and-split-gfp') {
      const opTx = p1Eval.activity;
      const opTl = r1Eval.eff;
      gfp1_10Level = opTx * opTl;
      gfp11Level = opTx * opTl;
    }
  }

  // Split-GFP complementation: fluoresces ONLY when BOTH halves are present
  if (state.missionId === 'and-split-gfp' && gfpLevel < 0.05) {
    const complement = Math.min(gfp1_10Level, gfp11Level);
    const basalNoise = Math.max(gfp1_10Level, gfp11Level) * 0.03;
    gfpLevel = clamp(complement > 0.2 ? complement : Math.max(complement, basalNoise), 0.01, 1);
  }

  // Subtle realistic cell loss penalty preview when missing ori
  const effectiveGfp = hasOri ? gfpLevel : Math.min(gfpLevel, 0.08);
  const rfu = Math.round(clamp(effectiveGfp * 100, 1, 100));

  return {
    iptg,
    ara,
    rfu,
    isOn: rfu >= 50,
    gfpLevel: clamp(effectiveGfp, 0, 1),
    tetRLevel: clamp(tetRLevel, 0, 1),
    gfp1_10Level: clamp(gfp1_10Level, 0, 1),
    gfp11Level: clamp(gfp11Level, 0, 1),
    c1Status,
    c2Status,
    readThrough,
    plasmidLost: !hasOri,
  };
}

export function compilePlasmid(state: SynbioLabState): CompiledPlasmidResult {
  const mission = SYNBIO_MISSIONS[state.missionId];
  const issues: CompilerIssue[] = [];

  // 1. Total plasmid length (bp)
  let partsBp = 0;
  let filledCount = 0;
  for (const s of mission.slots) {
    const placed = state.slots[s.id];
    if (placed) {
      partsBp += DNA_PARTS[placed.partId].sizeBp;
      filledCount += 1;
    }
  }
  const totalBp = BACKBONE_SPACER_BP + partsBp;
  const totalKb = (totalBp / 1000).toFixed(2);
  const assemblyComplete = filledCount === mission.slots.length;

  // 2. Build SBOL spec string
  const c1Str = `${formatPartToken(state.slots.c1_prom)}>${formatPartToken(state.slots.c1_rbs)}>${formatPartToken(state.slots.c1_cds)}>${formatPartToken(state.slots.c1_term)}`;
  const hasTwoCassettes = mission.slots.some((s) => s.cassette === 2);
  const c2Str = hasTwoCassettes
    ? ` | ${formatPartToken(state.slots.c2_prom)}>${formatPartToken(state.slots.c2_rbs)}>${formatPartToken(state.slots.c2_cds)}>${formatPartToken(state.slots.c2_term)}`
    : '';
  const oriStr = state.slots.bb_ori ? `ori:${state.slots.bb_ori.partId === 'ori' ? 'pMB1' : state.slots.bb_ori.partId}` : 'ori:NONE';
  const markerPart = state.slots.bb_marker ?? null;
  const markerStr = markerPart ? formatPartToken(markerPart) : 'MARKER:NONE';
  const sbolSpec = `${mission.specHeader} [${c1Str}${c2Str} | ${oriStr} | ${markerStr}]${state.ligated ? '' : ' [NICKED]'}`;

  // 3. Structural diagnostics
  const hasOri = state.slots.bb_ori?.partId === 'ori' && state.slots.bb_ori?.polarity === 'forward';
  const markerId = markerPart?.polarity === 'forward' ? markerPart.partId : null;
  const accidentalOperon = isAccidentalAndOperon(state);

  let hasReadThrough = false;
  let colonyMultiplier = 1;

  const checkCassette = (prefix: 'c1' | 'c2', labelAr: string, labelEn: string) => {
    const prom = state.slots[`${prefix}_prom`] ?? null;
    const rbs = state.slots[`${prefix}_rbs`] ?? null;
    const cds = state.slots[`${prefix}_cds`] ?? null;
    const term = state.slots[`${prefix}_term`] ?? null;

    if (!prom) {
      issues.push({
        code: 'missing_promoter',
        severity: 'critical',
        penalty: 22,
        title: { ar: `غياب المحفّز في ${labelAr}`, en: `Missing promoter in ${labelEn}` },
        explanation: {
          ar: 'لن يتمكّن إنزيم RNAP من البدء بنسخ الوحدة الجينية دون محفّز.',
          en: 'RNAP cannot initiate transcription without a promoter.',
        },
        howToFix: {
          ar: 'ركّب المحفّز المناسب (pLac / pTet / pBAD) موجّهاً باتجاه 5\'→3\'.',
          en: 'Insert the matching promoter (pLac / pTet / pBAD) oriented 5\'→3\'.',
        },
      });
    } else if (prom.polarity === 'reverse') {
      issues.push({
        code: 'inverted_promoter',
        severity: 'critical',
        penalty: 22,
        title: { ar: `انقلاب اتجاه المحفّز ${prom.partId} (3'←5')`, en: `Inverted ${prom.partId} promoter (3'←5')` },
        explanation: {
          ar: 'انقلب المحفّز بالعكس فأطلق RNAP باتجاه الحمض النووي الخلفي بدلاً من الجين!',
          en: 'The promoter faces backward, driving RNAP away from the CDS into backbone DNA!',
        },
        howToFix: {
          ar: 'انقر على المحفّز لقلبه 180° حتى يصبح سهم النسخ 5\'→3\'.',
          en: 'Tap the promoter to flip it 180° into the 5\'→3\' orientation.',
        },
      });
    }

    if (!rbs) {
      issues.push({
        code: 'missing_rbs',
        severity: 'critical',
        penalty: 18,
        title: { ar: `غياب موقع RBS في ${labelAr}`, en: `Missing RBS in ${labelEn}` },
        explanation: {
          ar: 'يُنسخ شريط mRNA لكن الريبوسومات ترتدّ عنه دون تصنيع أي بروتين (~1% RFU).',
          en: 'mRNA is transcribed, but ribosomes bounce off with zero protein synthesis (~1% RFU).',
        },
        howToFix: {
          ar: 'أضف قطعة RBS بين المحفّز والوحدة الجينية باتجاه 5\'→3\'.',
          en: 'Insert an RBS between the promoter and CDS oriented 5\'→3\'.',
        },
      });
    } else if (rbs.polarity === 'reverse') {
      issues.push({
        code: 'inverted_rbs',
        severity: 'major',
        penalty: 16,
        title: { ar: `انقلاب موقع RBS في ${labelAr} (3'←5')`, en: `Inverted RBS in ${labelEn} (3'←5')` },
        explanation: {
          ar: 'تسلسل Shine-Dalgarno معكوس فلا يتعرّف عليه الريبوسوم.',
          en: 'The Shine-Dalgarno motif is reversed so ribosomes cannot dock.',
        },
        howToFix: {
          ar: 'اقلب RBS بنقرة واحدة إلى اتجاه 5\'→3\'.',
          en: 'Tap RBS to flip it forward (5\'→3\').',
        },
      });
    }

    if (!cds) {
      issues.push({
        code: 'missing_cds',
        severity: 'critical',
        penalty: 22,
        title: { ar: `غياب الجين في ${labelAr}`, en: `Missing CDS in ${labelEn}` },
        explanation: {
          ar: 'الوحدة الجينية فارغة ولا تشفّر أي بروتين وظيفي.',
          en: 'This cassette lacks a coding sequence to produce protein.',
        },
        howToFix: {
          ar: 'اسحب الجين المطلوب (GFP / TetR / GFP1-10 / GFP11) إلى خانة CDS.',
          en: 'Drag the required CDS (GFP / TetR / GFP1-10 / GFP11) into the slot.',
        },
      });
    } else if (cds.polarity === 'reverse') {
      issues.push({
        code: 'inverted_cds',
        severity: 'critical',
        penalty: 20,
        title: { ar: `انقلاب الجين ${cds.partId} (3'←5')`, en: `Inverted CDS ${cds.partId} (3'←5')` },
        explanation: {
          ar: 'قُرئت السلسلة المقابلة فنتج ببتيد عشوائي غير وظيفي.',
          en: 'The antisense strand is translated into a nonsense peptide.',
        },
        howToFix: {
          ar: 'انقر على الجين لقلبه 180° حتى يشير السهم باتجاه 5\'→3\'.',
          en: 'Tap the CDS to flip it 180° into 5\'→3\'.',
        },
      });
    }

    if (!term || term.partId !== 'T' || term.polarity === 'reverse') {
      hasReadThrough = true;
      issues.push({
        code: 'missing_terminator',
        severity: 'major',
        penalty: 12,
        title: {
          ar: `تسريب النسخ في ${labelAr} (غياب المُنهي T)`,
          en: `Transcriptional read-through in ${labelEn} (no Terminator)`,
        },
        explanation: {
          ar: 'يتجاوز إنزيم RNAP نهاية الوحدة ويلتف حول البلازميد مسبباً عبئاً أيضياً وانخفاض عدد المستعمرات بنسبة 55%.',
          en: 'RNAP blasts past the cassette end, causing metabolic burden and -55% colony yield.',
        },
        howToFix: {
          ar: 'ضع المُنهي rrnB T1 موجّهاً 5\'→3\' مباشرة بعد الجين.',
          en: 'Place rrnB T1 terminator (5\'→3\') immediately downstream of the CDS.',
        },
        metricLabel: 'Colonies -55%',
      });
    }
  };

  checkCassette('c1', 'الوحدة 1', 'Cassette 1');
  if (hasTwoCassettes) {
    checkCassette('c2', 'الوحدة 2', 'Cassette 2');
  }

  if (hasReadThrough) {
    colonyMultiplier *= 0.45;
  }

  if (!hasOri) {
    issues.push({
      code: 'missing_ori',
      severity: 'critical',
      penalty: 25,
      title: { ar: 'غياب منشأ التضاعف ori (pMB1)', en: 'Missing replication origin ori (pMB1)' },
      explanation: {
        ar: 'يفشل البلازميد في مضاعفة نفسه عند انقسام الخلية فتولد الخلايا البنات فارغة (0 مستعمرات).',
        en: 'Without ori, plasmids cannot replicate during division, producing plasmid-free cells (0 colonies).',
      },
      howToFix: {
        ar: 'أضف قطعة ori (pMB1) في القوس السفلي للهيكل الأساسي.',
        en: 'Install the pMB1 ori part in the lower backbone arc.',
      },
      metricLabel: '0 CFU',
    });
  }

  if (!markerPart) {
    issues.push({
      code: 'missing_marker',
      severity: 'critical',
      penalty: 22,
      title: { ar: 'غياب واسم المقاومة للمضاد الحيوي', en: 'Missing antibiotic resistance marker' },
      explanation: {
        ar: 'تموت جميع البكتيريا على الطبق الانتقائي LB + Amp دون واسم المقاومة.',
        en: 'All cells die on selective LB + Amp agar without a matching resistance marker.',
      },
      howToFix: {
        ar: 'ركّب AmpR (bla) للبقاء على أطباق الأمبيسيلين.',
        en: 'Install AmpR (bla) for survival on Ampicillin plates.',
      },
      metricLabel: '0 CFU',
    });
  } else if (markerId !== 'AmpR') {
    issues.push({
      code: 'wrong_marker',
      severity: 'critical',
      penalty: 20,
      title: {
        ar: `واسم خاطئ (${markerPart.partId}) لمحيط LB + Amp`,
        en: `Wrong marker (${markerPart.partId}) for LB + Amp`,
      },
      explanation: {
        ar: 'مقاومة KanR لا تحمي من الأمبيسيلين — تعطي 0 مستعمرات على طبق LB + Amp!',
        en: 'KanR does not protect against Ampicillin — gives 0 colonies on LB + Amp!',
      },
      howToFix: {
        ar: 'استبدله بواسم AmpR الموجّه 5\'→3\'.',
        en: 'Replace it with a forward-oriented AmpR marker.',
      },
      metricLabel: '0 CFU',
    });
  }

  if (!state.ligated) {
    issues.push({
      code: 'unligated_plasmid',
      severity: 'major',
      penalty: 15,
      title: { ar: 'بلازميد غير ملحوم (شقوق 5\'-P / 3\'-OH)', en: 'Un-ligated nicked plasmid (5\'-P / 3\'-OH)' },
      explanation: {
        ar: 'الحمض النووي المفتوح يتحلل داخل الخلية فتنهار كفاءة التحوّل (0–4 مستعمرات فقط مقابل ~65).',
        en: 'Nicked DNA degrades inside E. coli, crashing yield to 0–4 colonies vs ~65 ligated.',
      },
      howToFix: {
        ar: 'اسحب عبوة إنزيم T4 DNA Ligase فوق حلقة البلازميد لإغلاق الشقوق.',
        en: 'Drag the T4 DNA Ligase vial across the plasmid ring to seal all nicks.',
      },
      metricLabel: '0–4 CFU',
    });
  }

  if (accidentalOperon) {
    issues.push({
      code: 'accidental_operon',
      severity: 'critical',
      penalty: 24,
      title: {
        ar: 'أوبيرون عرضي: الشظيتان تحت محفّز واحد!',
        en: 'Accidental operon: both halves under one promoter!',
      },
      explanation: {
        ar: 'تحكّم محفّز واحد (أو متماثل) في GFP1-10 و GFP11 يجعل البكتيريا تضيء عند (+IPTG) وحده — مما يُفشل بوابة AND!',
        en: 'Driving both GFP1-10 and GFP11 from one/matching promoter makes (1,0) glow bright — failing the AND gate!',
      },
      howToFix: {
        ar: 'افصل الوحدتين بمحفّز pLac للأولى ومحفّز pBAD للثانية مع مُنهي T بينهما.',
        en: 'Drive Cassette 1 with pLac and Cassette 2 with pBAD separated by a Terminator T.',
      },
    });
  }

  // 4. Evaluate truth table rows
  const truthRows: TruthRowCompiled[] = mission.truthTable.map((row) => {
    const evalResult = evaluateCircuitAtCondition(state, row.iptg, row.ara);
    const matchesExpected = row.expectedOn ? evalResult.rfu >= 70 : evalResult.rfu <= 15;
    return { ...row, evalResult, matchesExpected };
  });
  const truthTablePassed = truthRows.every((r) => r.matchesExpected);

  if (!truthTablePassed && issues.every((i) => i.code !== 'accidental_operon' && i.code !== 'missing_promoter' && i.code !== 'inverted_promoter' && i.code !== 'missing_rbs' && i.code !== 'missing_cds' && i.code !== 'inverted_cds')) {
    issues.push({
      code: 'wrong_part_logic',
      severity: 'critical',
      penalty: 20,
      title: { ar: 'منطق الدارة لا يطابق جدول الحقيقة المطلوب', en: 'Circuit logic does not match target truth table' },
      explanation: {
        ar: 'أحد الأجزاء (مثل pConst بدل pLac أو تبديل pTet/pLac) غيّر استجابة الإشارة.',
        en: 'One or more chosen parts (e.g., pConst instead of pLac) altered the logical response.',
      },
      howToFix: {
        ar: 'قارن كل حالة في جدول الحقيقة وأصلح المحفّز أو الجين المسؤول.',
        en: 'Compare each truth-table row and swap in the correct promoter or CDS.',
      },
    });
  }

  // Check if learner dosed any wrong inducer in Scene 2 wells
  const anyWrongInducer = Object.values(state.wells).some((w) => w.wrongInducerAdded);
  if (anyWrongInducer) {
    issues.push({
      code: 'wrong_inducer',
      severity: 'minor',
      penalty: 5,
      title: { ar: 'إضافة محفّز غير مناسب للدارة', en: 'Wrong chemical inducer applied' },
      explanation: {
        ar: 'إضافة Arabinose لدارة pLac وحدها لا تُفعّل المحفّز لأن LacI يتعرف على IPTG فقط.',
        en: 'Arabinose cannot activate pLac because LacI responds specifically to IPTG.',
      },
      howToFix: {
        ar: 'استخدم المحفّز الكيميائي المطابق لنوع المحفّز الجيني (IPTG لـ pLac، و Arabinose لـ pBAD).',
        en: 'Match each inducer to its promoter (IPTG → pLac, Arabinose → pBAD).',
      },
    });
  }

  // 5. Evaluate selective agar plates
  const plateResults = {} as Record<AgarPlateId, PlateVerificationResult>;
  for (const plateId of ['lb', 'lb-amp', 'lb-kan'] as AgarPlateId[]) {
    const p = state.plates[plateId];
    if (!p.inoculated || !p.incubated) {
      plateResults[plateId] = {
        plateId,
        outcome: 'not-tested',
        colonyCount: 0,
        fluorescesUnderUv: false,
        uvGlowIntensity: 0,
      };
      continue;
    }

    if (plateId === 'lb') {
      plateResults[plateId] = {
        plateId,
        outcome: 'confluent-lawn',
        colonyCount: 999,
        fluorescesUnderUv: false,
        uvGlowIntensity: 0,
      };
      issues.push({
        code: 'non_selective_plate',
        severity: 'major',
        penalty: 10,
        title: { ar: 'طبق LB بدون مضاد حيوي: فرشة بكتيرية كثيفة', en: 'Plain LB plate: confluent non-selective lawn' },
        explanation: {
          ar: 'دون مضاد حيوي تنمو البكتيريا غير المحوَّلة أيضاً فتُخفي نجاح التحوّل.',
          en: 'Without antibiotic selection, untransformed cells form a lawn that masks plasmid uptake.',
        },
        howToFix: {
          ar: 'ازرع على الطبق الانتقائي المطابق للواسم (LB + Amp لـ AmpR).',
          en: 'Plate on selective agar matching your marker (LB + Amp for AmpR).',
        },
      });
      continue;
    }

    const plateMatchesMarker =
      (plateId === 'lb-amp' && markerId === 'AmpR') ||
      (plateId === 'lb-kan' && markerId === 'KanR');

    if (!hasOri || !plateMatchesMarker) {
      plateResults[plateId] = {
        plateId,
        outcome: 'no-growth',
        colonyCount: 0,
        fluorescesUnderUv: false,
        uvGlowIntensity: 0,
      };
      continue;
    }

    // Spread completeness subtly influences colony isolation count
    const spreadFactor = p.spreadProgress >= 0.7 ? 1 : 0.4;
    if (!state.ligated) {
      const nickedCount = Math.max(0, Math.round((hasReadThrough ? 1 : 3) * spreadFactor));
      const uvEval = evaluateCircuitAtCondition(state, p.iptgSupplemented, p.araSupplemented);
      plateResults[plateId] = {
        plateId,
        outcome: nickedCount === 0 ? 'no-growth' : 'nicked-few',
        colonyCount: nickedCount,
        fluorescesUnderUv: nickedCount > 0 && uvEval.rfu >= 50,
        uvGlowIntensity: nickedCount > 0 ? uvEval.gfpLevel : 0,
      };
      continue;
    }

    const baseColonies = 68;
    const count = Math.max(4, Math.round(baseColonies * colonyMultiplier * spreadFactor));
    const uvEval = evaluateCircuitAtCondition(state, p.iptgSupplemented, p.araSupplemented);
    const glows = uvEval.rfu >= 50;

    plateResults[plateId] = {
      plateId,
      outcome: glows
        ? hasReadThrough
          ? 'colonies-dim-readthrough'
          : 'colonies-green'
        : 'colonies-dark',
      colonyCount: count,
      fluorescesUnderUv: glows,
      uvGlowIntensity: uvEval.gfpLevel,
    };
  }

  // Compute score (0..100)
  const totalPenalty = issues.reduce((acc, i) => acc + i.penalty, 0);
  const rawScore = clamp(100 - totalPenalty, 0, 100);
  const criticalCount = issues.filter((i) => i.severity === 'critical').length;
  const passed = criticalCount === 0 && truthTablePassed && state.ligated && hasOri && markerId === 'AmpR';

  return {
    missionId: state.missionId,
    totalBp,
    totalKb,
    sbolSpec,
    hasOri,
    markerId,
    hasReadThrough,
    accidentalOperon,
    ligated: state.ligated,
    assemblyComplete,
    truthRows,
    truthTablePassed,
    colonyMultiplier,
    plates: plateResults,
    issues,
    score: Math.round(rawScore),
    passed,
  };
}

export interface SynbioGhostCueSpec {
  stepId: string;
  fromSelector: string;
  toSelector?: string;
  actionType: 'drag' | 'tap';
  label: BilingualText;
}

/**
 * Single-source-of-truth GhostDragCue selector helper.
 * STRICTLY returns null in Exam Mode (`mode === 'exam'`).
 */
export function getSynbioGhostCue(
  state: SynbioLabState,
  mode: SynbioLabMode
): SynbioGhostCueSpec | null {
  if (mode === 'exam') return null;

  const mission = SYNBIO_MISSIONS[state.missionId];

  if (state.scene === 'scene1') {
    // 1. First unfilled slot on the active cassette or backbone
    const nextEmpty = mission.slots.find((s) => !state.slots[s.id]);
    if (nextEmpty) {
      return {
        stepId: `s1-slot-${nextEmpty.id}`,
        fromSelector: `[data-anchor="tray-part-${nextEmpty.expectedPart}"]`,
        toSelector: `[data-anchor="slot-${nextEmpty.id}"]`,
        actionType: 'drag',
        label: {
          ar: `اسحب ${nextEmpty.expectedPart} هنا`,
          en: `Drag ${nextEmpty.expectedPart} here`,
        },
      };
    }

    // 2. Any inverted part
    const flipped = mission.slots.find((s) => state.slots[s.id]?.polarity === 'reverse');
    if (flipped) {
      return {
        stepId: `s1-flip-${flipped.id}`,
        fromSelector: `[data-anchor="slot-${flipped.id}"]`,
        actionType: 'tap',
        label: {
          ar: 'انقر لقلب الاتجاه 5\'→3\'',
          en: 'Tap to flip 5\'→3\'',
        },
      };
    }

    // 3. Seal nicks with T4 DNA Ligase
    if (!state.ligated) {
      return {
        stepId: 's1-ligate',
        fromSelector: '[data-anchor="t4-ligase-vial"]',
        toSelector: '[data-anchor="plasmid-ring-center"]',
        actionType: 'drag',
        label: {
          ar: 'اسحب T4 Ligase لإغلاق الشقوق',
          en: 'Drag T4 Ligase to seal nicks',
        },
      };
    }

    return null;
  }

  if (state.scene === 'scene2') {
    if (state.missionId === 'and-split-gfp') {
      const well10 = state.wells['10'];
      if (well10 && !well10.iptg) {
        return {
          stepId: 's2-iptg-10',
          fromSelector: '[data-anchor="dropper-iptg"]',
          toSelector: '[data-anchor="well-10"]',
          actionType: 'drag',
          label: { ar: 'أضف IPTG للبئر', en: 'Add IPTG to well' },
        };
      }
      const well01 = state.wells['01'];
      if (well01 && !well01.ara) {
        return {
          stepId: 's2-ara-01',
          fromSelector: '[data-anchor="dropper-ara"]',
          toSelector: '[data-anchor="well-01"]',
          actionType: 'drag',
          label: { ar: 'أضف Arabinose', en: 'Add Arabinose' },
        };
      }
      const well11 = state.wells['11'];
      if (well11 && !well11.iptg) {
        return {
          stepId: 's2-iptg-11',
          fromSelector: '[data-anchor="dropper-iptg"]',
          toSelector: '[data-anchor="well-11"]',
          actionType: 'drag',
          label: { ar: 'أضف IPTG للبئر المزدوج', en: 'Add IPTG to +Both' },
        };
      }
      if (well11 && !well11.ara) {
        return {
          stepId: 's2-ara-11',
          fromSelector: '[data-anchor="dropper-ara"]',
          toSelector: '[data-anchor="well-11"]',
          actionType: 'drag',
          label: { ar: 'أضف Arabinose أيضاً', en: 'Add Arabinose too' },
        };
      }
      return null;
    }

    const iptgWell = state.wells.iptg;
    if (iptgWell && !iptgWell.iptg) {
      return {
        stepId: 's2-drop-iptg',
        fromSelector: '[data-anchor="dropper-iptg"]',
        toSelector: '[data-anchor="well-iptg"]',
        actionType: 'drag',
        label: { ar: 'اسحب IPTG فوق البئر', en: 'Hold IPTG over well' },
      };
    }
    return null;
  }

  if (state.scene === 'scene3') {
    const targetPlate = state.plates['lb-amp'];
    if (!targetPlate.inoculated) {
      if (!state.tipLoaded) {
        return {
          stepId: 's3-get-tip',
          fromSelector: '[data-anchor="pipette-handle"]',
          toSelector: '[data-anchor="tip-box"]',
          actionType: 'drag',
          label: { ar: 'ركّب رأساً معقّماً', en: 'Load sterile tip' },
        };
      }
      if (!state.tipHasCulture) {
        return {
          stepId: 's3-aspirate',
          fromSelector: '[data-anchor="pipette-handle"]',
          toSelector: '[data-anchor="culture-tube"]',
          actionType: 'drag',
          label: { ar: 'اسحب 100 µL بكتيريا', en: 'Aspirate 100 µL cells' },
        };
      }
      return {
        stepId: 's3-dispense',
        fromSelector: '[data-anchor="pipette-handle"]',
        toSelector: '[data-anchor="plate-lb-amp"]',
        actionType: 'drag',
        label: { ar: 'وزّع على LB + Amp', en: 'Dispense on LB + Amp' },
      };
    }
    if (targetPlate.spreadProgress < 0.85) {
      return {
        stepId: 's3-spread',
        fromSelector: '[data-anchor="l-spreader"]',
        toSelector: '[data-anchor="plate-lb-amp"]',
        actionType: 'drag',
        label: { ar: 'افرد بالتحريك ذهاباً وإياباً', en: 'Spread back-and-forth' },
      };
    }
    if (!targetPlate.incubated) {
      return {
        stepId: 's3-incubate',
        fromSelector: '[data-anchor="plate-lb-amp"]',
        toSelector: '[data-anchor="incubator-slot"]',
        actionType: 'drag',
        label: { ar: 'أدخل الطبق للحاضنة 37°C', en: 'Place in 37.0 °C incubator' },
      };
    }
    if (!targetPlate.onUv) {
      return {
        stepId: 's3-uv-place',
        fromSelector: '[data-anchor="plate-lb-amp"]',
        toSelector: '[data-anchor="uv-stage"]',
        actionType: 'drag',
        label: { ar: 'ضع الطبق على 365 nm UV', en: 'Place on 365 nm UV stage' },
      };
    }
    if (!state.uvLampOn) {
      return {
        stepId: 's3-uv-switch',
        fromSelector: '[data-anchor="uv-switch"]',
        actionType: 'tap',
        label: { ar: 'شغّل مفتاح UV', en: 'Flip UV ON switch' },
      };
    }
  }

  return null;
}

/**
 * Returns coach hint text strictly in Training Mode; null in Exam Mode.
 */
export function getSynbioCoachHint(
  mode: SynbioLabMode,
  hint: BilingualText
): BilingualText | null {
  if (mode === 'exam') return null;
  return hint;
}

// ---------------------------------------------------------------------------
// Reality Bridge Atlas Configuration (Honest Image Status & Attribution Guard)
// ---------------------------------------------------------------------------

export type AtlasImageStatus = 'loading' | 'loaded' | 'missing';

export interface SynbioAtlasSlot {
  id: 'gfp-uv-colonies' | 'plasmid-map-addgene' | 'genetic-inverter-circuit';
  src: string;
  filename: string;
  title: BilingualText;
  caption: BilingualText;
  realCredit: string;
}

export const SYNBIO_ATLAS_SLOTS: readonly SynbioAtlasSlot[] = [
  {
    id: 'gfp-uv-colonies',
    src: '/images/atlas/gfp-uv-colonies.webp',
    filename: 'gfp-uv-colonies.webp',
    title: {
      ar: 'مستعمرات E. coli المتفلورة بـ GFP تحت 365 nm UV',
      en: 'GFP-Expressing E. coli Colonies Under 365 nm UV',
    },
    caption: {
      ar: 'التحقق البصري الحقيقي: الخلايا الحاملة للبلازميد الفعّال تتوهج بالأخضر النيون (509 nm).',
      en: 'Real-world verification: functional plasmid colonies glow bright neon green (509 nm).',
    },
    realCredit: 'Reference microbiology atlas photo',
  },
  {
    id: 'plasmid-map-addgene',
    src: '/images/atlas/plasmid-map-addgene.webp',
    filename: 'plasmid-map-addgene.webp',
    title: {
      ar: 'خريطة بلازميد دائرية حقيقية (ori • AmpR • GFP)',
      en: 'Real Circular Plasmid Map (ori • AmpR • GFP)',
    },
    caption: {
      ar: 'توضّح الخرائط المخبرية اتجاه النسخ 5\'→3\' والمقاس الدقيق بوحدة bp ومواقع القطع الإنزيمي.',
      en: 'Bench maps label 5\'→3\' strand direction, exact bp length, and restriction sites.',
    },
    realCredit: 'Reference molecular map',
  },
  {
    id: 'genetic-inverter-circuit',
    src: '/images/atlas/genetic-inverter-circuit.webp',
    filename: 'genetic-inverter-circuit.webp',
    title: {
      ar: 'مخطط الدارة العاكسة (NOT) ومنحنى الاستجابة',
      en: 'Genetic Inverter Circuit Schematic & Response Curve',
    },
    caption: {
      ar: 'تُظهر المفاتيح الجينية انتقالاً سيغمويدياً مع تسرّب قاعدي خفيف بدلاً من الصفر الرقمي.',
      en: 'Biological switches follow analog sigmoidal curves with measurable basal leak.',
    },
    realCredit: 'Reference synthetic biology figure',
  },
];

export interface AtlasRenderMeta {
  showPlaceholderBox: boolean;
  showSchematicFallback: boolean;
  footerCaption: BilingualText;
  showExternalCredit: boolean;
}

/**
 * Pure honest-media helper:
 * - When image is missing or loading: collapses any giant grey box, displays crisp SVG schematic,
 *   uses calm "Schematic • reference photo pending" caption, and NEVER displays Wikimedia / CC BY credits.
 */
export function getSynbioAtlasRenderMeta(status: AtlasImageStatus): AtlasRenderMeta {
  if (status === 'loaded') {
    return {
      showPlaceholderBox: false,
      showSchematicFallback: false,
      footerCaption: {
        ar: 'صورة مرجعية حقيقية من أطلس المختبر',
        en: 'Reference wet-lab photograph',
      },
      showExternalCredit: true,
    };
  }
  return {
    showPlaceholderBox: false,
    showSchematicFallback: true,
    footerCaption: {
      ar: 'رسم توضيحي • الصورة المرجعية قيد الإضافة',
      en: 'Schematic illustration • Reference photo coming soon',
    },
    showExternalCredit: false,
  };
}

// ---------------------------------------------------------------------------
// Universal "ليش منستخدما؟" Click-to-Learn Inspector (Strict Exam Mode Redaction)
// ---------------------------------------------------------------------------

export type InspectableSynbioItemKey =
  | DnaPartId
  | 't4-ligase'
  | 'empty-slot'
  | 'nick-junction'
  | 'dropper-iptg'
  | 'dropper-ara'
  | 'dropper-wash'
  | 'well'
  | 'rnap'
  | 'mrna'
  | 'ribosome'
  | 'protein-gfp'
  | 'protein-tetr'
  | 'protein-split-gfp'
  | 'plate-lb'
  | 'plate-lb-amp'
  | 'plate-lb-kan'
  | 'pipette'
  | 'tip-box'
  | 'culture-tube'
  | 'waste-bin'
  | 'l-spreader'
  | 'incubator'
  | 'uv-transilluminator';

export interface SynbioInspectorEntry {
  key: InspectableSynbioItemKey;
  code: string;
  name: BilingualText;
  sizeLabel?: string;
  roleGlyph?: DnaPartRole;
  color: string;
  whyWeUse: BilingualText;
  whatBreaks: BilingualText;
}

export const SYNBIO_INSPECTOR_ITEMS: Readonly<Record<InspectableSynbioItemKey, SynbioInspectorEntry>> = {
  pLac: {
    key: 'pLac',
    code: 'pLac',
    name: { ar: 'محفّز اللاكتوز', en: 'pLac Promoter' },
    sizeLabel: '~100 bp',
    roleGlyph: 'promoter',
    color: '#0284c7',
    whyWeUse: {
      ar: 'مثل جملة if (IPTG) في البرمجة: يوقف نسخ الجين حتى تضيف المحفّز IPTG فيزيح المثبّط LacI.',
      en: 'Just like if (IPTG) in code: blocks gene reading until IPTG removes LacI.',
    },
    whatBreaks: {
      ar: 'إذا نسيناه أو قلبناه (3′←5′) ينطلق إنزيم RNAP بالاتجاه العكسي ويبقى التوهّج مطفأً (~1% RFU).',
      en: 'Missing or inverted (3′←5′) drives RNAP backward, leaving GFP dark (~1% RFU).',
    },
  },
  pBAD: {
    key: 'pBAD',
    code: 'pBAD',
    name: { ar: 'محفّز الأرابينوز', en: 'pBAD Promoter' },
    sizeLabel: '~1200 bp',
    roleGlyph: 'promoter',
    color: '#d97706',
    whyWeUse: {
      ar: 'مفتاح محكم جداً يعمل فقط عند وجود سكر Arabinose (~3% تسرّب فقط) — مثالي للتحكّم المزدوج.',
      en: 'Tightly locked switch triggered only by Arabinose sugar (~3% basal leak).',
    },
    whatBreaks: {
      ar: 'إذا غاب أو انقلب يتوقف تصنيع GFP11 فتفشل بوابة AND في الإضاءة حتى مع وجود IPTG.',
      en: 'Without forward pBAD, GFP11 is never made and the AND gate stays dark.',
    },
  },
  pTet: {
    key: 'pTet',
    code: 'pTet',
    name: { ar: 'محفّز التتراسايكلين', en: 'pTet Promoter' },
    sizeLabel: '~75 bp',
    roleGlyph: 'promoter',
    color: '#e11d48',
    whyWeUse: {
      ar: 'يعمل افتراضياً (ON)، لكنه يُغلق فوراً عندما يرتبط به بروتين TetR — قلب الإشارة في عاكس NOT!',
      en: 'ON by default, instantly shut down when TetR binds — core of the NOT inverter!',
    },
    whatBreaks: {
      ar: 'استبداله بـ pConst يمنع TetR من إطفاء GFP فتبقى الخلية مضاءة دائماً (يفشل NOT).',
      en: 'Replacing it with pConst prevents TetR repression so NOT stays stuck ON.',
    },
  },
  pConst: {
    key: 'pConst',
    code: 'pConst',
    name: { ar: 'محفّز دائم التشغيل', en: 'pConst Promoter' },
    sizeLabel: '~60 bp',
    roleGlyph: 'promoter',
    color: '#4f46e5',
    whyWeUse: {
      ar: 'يعمل باستمرار كإضاءة مفتوحة دائماً (ON) دون انتظار أي إشارة كيميائية خارجية.',
      en: 'Always-ON promoter driving continuous transcription without external inducers.',
    },
    whatBreaks: {
      ar: 'إذا استُخدم بدلاً من pLac أو pBAD تضيع القدرة على التحكم بالدارة ويرتفع العبء الأيضي.',
      en: 'Swapping it in for pLac/pBAD breaks logic switching and adds metabolic burden.',
    },
  },
  RBS: {
    key: 'RBS',
    code: 'RBS',
    name: { ar: 'منصة رسوّ الريبوسوم', en: 'Ribosome Binding Site' },
    sizeLabel: '~30 bp',
    roleGlyph: 'rbs',
    color: '#f59e0b',
    whyWeUse: {
      ar: 'تمثّل نقطة بداية الترجمة (Shine-Dalgarno)؛ تستدعي الريبوسوم لقراءة mRNA وتحويله إلى بروتين.',
      en: 'Acts as the translation docking pad recruiting ribosomes onto mRNA.',
    },
    whatBreaks: {
      ar: 'بدونها (أو مقلوبة) يتكوّن mRNA لكن الريبوسومات ترتدّ عنه ولا يُنتج أي بروتين (~1% RFU).',
      en: 'Missing/flipped RBS lets mRNA form while ribosomes bounce off (~1% RFU).',
    },
  },
  GFP: {
    key: 'GFP',
    code: 'GFP',
    name: { ar: 'جين البروتين الأخضر المتفلور', en: 'Green Fluorescent Protein' },
    sizeLabel: '~720 bp',
    roleGlyph: 'cds',
    color: '#10b981',
    whyWeUse: {
      ar: 'بمثابة «مصباح الخلية»؛ يحوّل طاقة أشعة 365 nm UV إلى توهّج أخضر ساطع عند 509 nm.',
      en: 'Cell output LED converting 365 nm UV light into bright 509 nm green glow.',
    },
    whatBreaks: {
      ar: 'غيابه أو قلبه (3′←5′) ينتج ببتيداً عشوائياً غير مضيء حتى مع عمل المحفّز والـ RBS.',
      en: 'Omitting or flipping GFP produces nonsense peptide with no green fluorescence.',
    },
  },
  TetR: {
    key: 'TetR',
    code: 'TetR',
    name: { ar: 'بروتين المثبّط TetR', en: 'TetR Repressor' },
    sizeLabel: '~625 bp',
    roleGlyph: 'cds',
    color: '#dc2626',
    whyWeUse: {
      ar: 'يعمل كـ «مفتاح قاطع» يرتبط بمحفّز pTet ويطفئه — هو ما يقلب الدارة إلى بوابة NOT العاكسة!',
      en: 'Acts as a molecular off-switch binding pTet to execute logical NOT inversion!',
    },
    whatBreaks: {
      ar: 'دونه لن يُطفأ pTet عند إضافة IPTG وتبقى الخلية مضاءة في الحالتين (فشل عاكس NOT).',
      en: 'Without TetR, pTet never shuts down when IPTG is added (NOT inverter fails).',
    },
  },
  'GFP1-10': {
    key: 'GFP1-10',
    code: 'GFP1-10',
    name: { ar: 'شظية GFP الكبيرة', en: 'Split-GFP Large Half' },
    sizeLabel: '~645 bp',
    roleGlyph: 'cds',
    color: '#059669',
    whyWeUse: {
      ar: 'النصف الأكبر من GFP — لا يضيء وحده أبداً، بل ينتظر التحام GFP11 لتكوين بوابة AND حقيقية.',
      en: 'Dark scaffold half of GFP requiring GFP11 complementation to fluoresce.',
    },
    whatBreaks: {
      ar: 'إذا قادته نفس إشارة GFP11 (مثل pLac معاً) تضيء الخلية عند (+IPTG) وحده وتفشل AND!',
      en: 'Putting both halves under one promoter causes (1,0) glow and fails the AND gate!',
    },
  },
  GFP11: {
    key: 'GFP11',
    code: 'GFP11',
    name: { ar: 'ببتيد GFP11 القصير', en: 'Split-GFP Short Tag' },
    sizeLabel: '~50 bp',
    roleGlyph: 'cds',
    color: '#34d399',
    whyWeUse: {
      ar: 'شريحة قصيرة جداً (16 حمضاً أمينياً) تكمل بنية GFP1-10 تلقائياً ليكتمل التوهّج الأخضر.',
      en: 'Tiny 16-aa peptide that snaps into GFP1-10 to switch fluorescence ON.',
    },
    whatBreaks: {
      ar: 'دونها تبقى شظية GFP1-10 معتمة (~3% RFU) ولا تضيء البكتيريا حتى مع IPTG و Arabinose.',
      en: 'Without GFP11, GFP1-10 stays dark (~3% RFU) even under +Both.',
    },
  },
  T: {
    key: 'T',
    code: 'rrnB T1',
    name: { ar: 'مُنهي النسخ (Terminator)', en: 'rrnB T1 Terminator' },
    sizeLabel: '~130 bp',
    roleGlyph: 'terminator',
    color: '#ef4444',
    whyWeUse: {
      ar: 'مثل قوس الإغلاق } أو أمر return: يوقف إنزيم RNAP بنظافة كي لا يلتف حول البلازميد.',
      en: 'Like a closing brace } / return: halts RNAP cleanly after the coding sequence.',
    },
    whatBreaks: {
      ar: 'حذفه يسبّب تسريب نسخ (Read-through) وعبئاً أيضياً يخفض عدد المستعمرات بنحو 55%!',
      en: 'Omitting it causes read-through burden and drops colony yield by ~55%!',
    },
  },
  ori: {
    key: 'ori',
    code: 'ori',
    name: { ar: 'منشأ التضاعف (pMB1)', en: 'pMB1 Replication Origin' },
    sizeLabel: '~600 bp',
    roleGlyph: 'ori',
    color: '#7c3aed',
    whyWeUse: {
      ar: 'محرّك نسخ البلازميد قبل كل انقسام خلوي حتى ترثه الخلايا البنات كلها (~500 نسخة).',
      en: 'Plasmid copy engine ensuring both daughter cells inherit DNA every division.',
    },
    whatBreaks: {
      ar: 'دونه ترث خلية واحدة فقط البلازميد ويضيع أثناء النمو — النتيجة: 0 مستعمرات!',
      en: 'Without ori, plasmids dilute out upon division — yielding 0 colonies!',
    },
  },
  AmpR: {
    key: 'AmpR',
    code: 'AmpR',
    name: { ar: 'واسم مقاومة الأمبيسيلين', en: 'Ampicillin Resistance Marker' },
    sizeLabel: '~860 bp',
    roleGlyph: 'marker',
    color: '#0891b2',
    whyWeUse: {
      ar: 'يشفّر إنزيم β-lactamase — تذكرة النجاة الوحيدة التي تُبقي البكتيريا حيّة على أطباق LB + Amp.',
      en: 'Encodes β-lactamase — survival ticket for transformed cells on LB + Amp.',
    },
    whatBreaks: {
      ar: 'حذفه أو تبديله بـ KanR يؤدي إلى موت كل الخلايا على وسط LB + Amp (0 مستعمرات).',
      en: 'Missing or swapped for KanR kills all colonies on LB + Amp (0 CFU).',
    },
  },
  KanR: {
    key: 'KanR',
    code: 'KanR',
    name: { ar: 'واسم مقاومة الكانامايسين', en: 'Kanamycin Resistance Marker' },
    sizeLabel: '~810 bp',
    roleGlyph: 'marker',
    color: '#6366f1',
    whyWeUse: {
      ar: 'يوفّر مقاومة لمضاد Kanamycin فقط، ويُستخدم عند الزرع على أطباق LB + Kan الانتقائية.',
      en: 'Confers Kanamycin resistance specifically for LB + Kan selective agar.',
    },
    whatBreaks: {
      ar: 'تركيبه في تجربة تطلب وسط LB + Amp يقتل البكتيريا تماماً (0 مستعمرات)!',
      en: 'Using KanR when plating on LB + Amp yields 0 surviving colonies!',
    },
  },
  't4-ligase': {
    key: 't4-ligase',
    code: 'T4 Ligase',
    name: { ar: 'إنزيم لحام DNA (T4 Ligase)', en: 'T4 DNA Ligase' },
    color: '#0284c7',
    whyWeUse: {
      ar: 'مثل لحام الأسلاك الكهربائية: يغلق شقوق 5′-P / 3′-OH بين الأجزاء لتشكيل حلقة متصلة متينة.',
      en: 'Like soldering wires: seals 5′-P / 3′-OH backbone nicks into one intact ring.',
    },
    whatBreaks: {
      ar: 'تخطّي اللحام يترك DNA مشقوقاً يتحلل داخل E. coli فتنهار الكفاءة إلى 0–4 مستعمرات فقط!',
      en: 'Skipping ligation leaves nicked DNA that degrades (0–4 colonies vs ~65).',
    },
  },
  'empty-slot': {
    key: 'empty-slot',
    code: 'Slot',
    name: { ar: 'خانة تركيب في البلازميد', en: 'Plasmid Assembly Slot' },
    color: '#64748b',
    whyWeUse: {
      ar: 'موضع مخصّص لتركيب قطعة SBOL بالترتيب الصحيح (محفّز ← RBS ← جين ← مُنهي) على الحلقة.',
      en: 'Designated position to snap SBOL parts in order (Promoter → RBS → CDS → Term).',
    },
    whatBreaks: {
      ar: 'ترك أي خانة فارغة يكسر الدارة الجينية ويوقف النسخ أو الترجمة أو التضاعف.',
      en: 'Leaving a slot empty breaks transcription, translation, or replication.',
    },
  },
  'nick-junction': {
    key: 'nick-junction',
    code: "5'-P/3'-OH",
    name: { ar: 'شقوق الهيكل غير الملحومة', en: 'Backbone Nick Junction' },
    color: '#d97706',
    whyWeUse: {
      ar: 'تُظهر موضع الاتصال بين قطعتي DNA قبل لحامهما بإنزيم T4 DNA Ligase.',
      en: 'Marks open phosphodiester junctions awaiting T4 DNA Ligase sealing.',
    },
    whatBreaks: {
      ar: 'إذا بقيت مفتوحة أثناء التحوّل تُمزّقها إنزيمات الخلية وتفشل التجربة.',
      en: 'Unsealed nicks cause plasmid degradation inside E. coli.',
    },
  },
  'dropper-iptg': {
    key: 'dropper-iptg',
    code: 'IPTG',
    name: { ar: 'قطّارة المحفّز IPTG', en: 'IPTG Inducer Dropper' },
    color: '#0d9488',
    whyWeUse: {
      ar: 'مفتاح كيميائي يزيح مثبّط LacI عن محفّز pLac لتشغيل النسخ عند الطلب دون أن تستهلكه البكتيريا.',
      en: 'Non-metabolizable chemical trigger that releases LacI from pLac on demand.',
    },
    whatBreaks: {
      ar: 'دونه يبقى pLac مطفأً (~5% تسرّب) ويبقى عاكس NOT مضاءً.',
      en: 'Without IPTG, pLac stays OFF (~5% leak) and NOT inverter stays ON.',
    },
  },
  'dropper-ara': {
    key: 'dropper-ara',
    code: 'Arabinose',
    name: { ar: 'قطّارة سكر Arabinose', en: 'Arabinose Inducer Dropper' },
    color: '#d97706',
    whyWeUse: {
      ar: 'تُفعّل منظّم AraC على محفّز pBAD لإنتاج الشظية الثانية GFP11 في بوابة AND.',
      en: 'Activates AraC on pBAD to express GFP11 in the Split-GFP AND gate.',
    },
    whatBreaks: {
      ar: 'إضافتها لدارة pLac وحدها لا تُفعّلها لأن LacI لا يستجيب إلا لـ IPTG.',
      en: 'Adding Arabinose to a pLac-only circuit produces zero activation.',
    },
  },
  'dropper-wash': {
    key: 'dropper-wash',
    code: 'Wash',
    name: { ar: 'محلول غسيل طازج', en: 'Fresh Wash Buffer' },
    color: '#64748b',
    whyWeUse: {
      ar: 'يزيل المحفّزات الكيميائية من البئر لإعادة اختبار حالة الصفر (OFF / −) بدقة.',
      en: 'Flushes inducers out of a microfluidic well to re-test the uninduced baseline.',
    },
    whatBreaks: {
      ar: 'تجاهل الغسيل بعد تجربة خاطئة يُبقي أثر المحفّز في البئر ويشوّه قراءة RFU.',
      en: 'Skipping wash leaves residual inducer that skews baseline RFU readings.',
    },
  },
  well: {
    key: 'well',
    code: 'Well',
    name: { ar: 'بئر الاختبار الميكروفلويديكي', en: 'Microfluidic Assay Well' },
    color: '#0284c7',
    whyWeUse: {
      ar: 'يسمح باختبار نفس البكتيريا تحت ظروف كيميائية مختلفة جنباً إلى جنب (مثل − / +IPTG / +Both).',
      en: 'Tests identical transformed cells under distinct input conditions side by side.',
    },
    whatBreaks: {
      ar: 'عدم اختبار جميع الحالات يمنعك من التأكد من عمل جدول الحقيقة كاملاً.',
      en: 'Skipping conditions leaves truth-table rows unverified.',
    },
  },
  rnap: {
    key: 'rnap',
    code: 'RNAP',
    name: { ar: 'إنزيم بوليميراز RNA', en: 'RNA Polymerase (RNAP)' },
    color: '#0284c7',
    whyWeUse: {
      ar: 'آلة النسخ التي تقرأ شيفرة DNA وتنتج شريط mRNA عند انطلاقها من المحفّز.',
      en: 'Molecular reader machine that transcribes DNA into mRNA from an active promoter.',
    },
    whatBreaks: {
      ar: 'إذا انقلب المحفّز يمشي للخلف، وإذا غاب المُنهي يظل يدور مسبباً عبئاً أيضياً.',
      en: 'Runs backward on flipped promoters or loops endlessly when terminators are missing.',
    },
  },
  mrna: {
    key: 'mrna',
    code: 'mRNA',
    name: { ar: 'شريط الحمض النووي الرسول', en: 'Messenger RNA (mRNA)' },
    color: '#0369a1',
    whyWeUse: {
      ar: 'رسالة مؤقتة تنقل التعليمات من البلازميد إلى الريبوسوم لتصنيع البروتين المطلوب.',
      en: 'Temporary transcript carrying genetic instructions from plasmid to ribosome.',
    },
    whatBreaks: {
      ar: 'لا يُنتج mRNA دون محفّز فعّال، ولا يُترجم لبروتين دون موقع RBS.',
      en: 'Never made without an active promoter; never translated without RBS.',
    },
  },
  ribosome: {
    key: 'ribosome',
    code: 'Ribosome',
    name: { ar: 'الريبوسوم', en: 'Ribosome' },
    color: '#f59e0b',
    whyWeUse: {
      ar: 'مصنع البروتينات في الخلية؛ يرسو على RBS ويترجم شريط mRNA إلى GFP أو TetR.',
      en: 'Cellular protein factory docking at RBS to translate mRNA into GFP or TetR.',
    },
    whatBreaks: {
      ar: 'إذا غاب RBS يرتدّ الريبوسوم عن mRNA وتتوقف صناعة البروتين كلياً.',
      en: 'Bounces uselessly off mRNA when RBS is absent or reversed.',
    },
  },
  'protein-gfp': {
    key: 'protein-gfp',
    code: 'GFP',
    name: { ar: 'جزيئات GFP المتفلورة', en: 'GFP Fluorescence Molecules' },
    color: '#10b981',
    whyWeUse: {
      ar: 'المخرَج البصري للدارة: شدّة التوهّج الأخضر (509 nm) تقيس قوة التعبير الجيني (RFU %).',
      en: 'Optical circuit readout whose 509 nm green intensity reports RFU %.',
    },
    whatBreaks: {
      ar: 'التوهّج الضعيف (~3–8%) يعني تسرّباً قاعدياً طبيعياً، وليس فشلاً رقمياً كاملاً.',
      en: 'Faint ~3–8% glow reflects natural basal leakiness in biological switches.',
    },
  },
  'protein-tetr': {
    key: 'protein-tetr',
    code: 'TetR',
    name: { ar: 'أقفال المثبّط TetR', en: 'TetR Repressor Locks' },
    color: '#dc2626',
    whyWeUse: {
      ar: 'تلتصق بمحفّز pTet لإيقاف نسخ GFP، فتنفّذ عملية العكس المنطقي (NOT).',
      en: 'Bind pTet to halt GFP transcription, implementing logical NOT inversion.',
    },
    whatBreaks: {
      ar: 'غيابها يمنع إطفاء الدارة عند إضافة IPTG.',
      en: 'Without TetR, adding IPTG fails to switch GFP OFF.',
    },
  },
  'protein-split-gfp': {
    key: 'protein-split-gfp',
    code: 'GFP1-10+11',
    name: { ar: 'تآلف Split-GFP', en: 'Split-GFP Complementation' },
    color: '#059669',
    whyWeUse: {
      ar: 'الشظيتان لا تضيئان منفردتين؛ تلتحمان معاً فقط عند وجود IPTG و Arabinose لتكوين GFP ساطع.',
      en: 'Both halves stay dark alone and snap together only under +IPTG & +Ara.',
    },
    whatBreaks: {
      ar: 'إذا ظهرت إضاءة عند (+IPTG) وحده فهذا يدل على أوبيرون عرضي خاطئ!',
      en: 'Glowing at (+IPTG) alone indicates an accidental single-promoter operon bug!',
    },
  },
  'plate-lb': {
    key: 'plate-lb',
    code: 'LB',
    name: { ar: 'طبق LB عادي (بدون مضاد)', en: 'Plain LB Agar Plate' },
    color: '#94a3b8',
    whyWeUse: {
      ar: 'يُستخدم كضابط نمو للتأكد من أن البكتيريا حيّة قبل المقارنة بالأطباق الانتقائية.',
      en: 'Positive growth control confirming cell viability prior to selection.',
    },
    whatBreaks: {
      ar: 'لا يصلح لتمييز البكتيريا الحاملة للبلازميد لأنه يشكّل فرشة بكتيرية كثيفة تخفي النتيجة!',
      en: 'Cannot isolate plasmid-bearing cells — grows a confluent untransformed lawn!',
    },
  },
  'plate-lb-amp': {
    key: 'plate-lb-amp',
    code: 'LB + Amp',
    name: { ar: 'طبق LB + Ampicillin', en: 'LB + Ampicillin Selective Agar' },
    color: '#0891b2',
    whyWeUse: {
      ar: 'يسمح بنمو البكتيريا التي استقبلت بلازميداً يحمل AmpR و ori فقط.',
      en: 'Selectively grows ONLY cells carrying a replicating AmpR plasmid.',
    },
    whatBreaks: {
      ar: 'يعطي 0 مستعمرات عند غياب ori أو AmpR أو استخدام KanR بالخطأ.',
      en: 'Yields 0 colonies if ori is missing, AmpR is absent, or KanR is used.',
    },
  },
  'plate-lb-kan': {
    key: 'plate-lb-kan',
    code: 'LB + Kan',
    name: { ar: 'طبق LB + Kanamycin', en: 'LB + Kanamycin Selective Agar' },
    color: '#6366f1',
    whyWeUse: {
      ar: 'وسط انتقائي مخصّص للبلازميدات التي تحمل واسم المقاومة KanR.',
      en: 'Selective agar specifically matching plasmids carrying KanR.',
    },
    whatBreaks: {
      ar: 'بلازميد يحمل AmpR سيموت تماماً على هذا الطبق (0 مستعمرات).',
      en: 'An AmpR-only plasmid dies completely on LB + Kan (0 CFU).',
    },
  },
  pipette: {
    key: 'pipette',
    code: '100 µL',
    name: { ar: 'ماصة دقيقة (100 µL)', en: 'Micropipette (100 µL)' },
    color: '#0284c7',
    whyWeUse: {
      ar: 'تنقل حجماً دقيقاً ومعقّماً من مستنبت E. coli المحوَّل إلى طبق الأجار.',
      en: 'Transfers a precise 100 µL volume of transformed E. coli onto agar.',
    },
    whatBreaks: {
      ar: 'نسيان تركيب رأس معقّم أو إعادة استخدامه يعرّض المستنبت للتلوّث.',
      en: 'Skipping fresh sterile tips risks cross-contamination.',
    },
  },
  'tip-box': {
    key: 'tip-box',
    code: 'Tips',
    name: { ar: 'علبة الرؤوس المعقّمة', en: 'Sterile Tip Box' },
    color: '#d97706',
    whyWeUse: {
      ar: 'تزوّد الماصة برأس معقّم أحادي الاستخدام لضمان نظافة النقل الميكروبي.',
      en: 'Supplies sterile single-use pipette tips for aseptic transfer.',
    },
    whatBreaks: {
      ar: 'بدون رأس لا يمكن سحب البكتيريا داخل الماصة بأمان.',
      en: 'Pipette cannot safely aspirate culture without a mounted tip.',
    },
  },
  'culture-tube': {
    key: 'culture-tube',
    code: 'E. coli',
    name: { ar: 'أنبوب البكتيريا المحوَّلة', en: 'Transformed E. coli Tube' },
    color: '#ca8a04',
    whyWeUse: {
      ar: 'يحتوي على خلايا E. coli التي تم إدخال البلازميد إليها بعد مرحلة التعافي.',
      en: 'Holds recovered E. coli cells carrying your assembled plasmid.',
    },
    whatBreaks: {
      ar: 'تخطّي سحب العيّنة يترك الطبق فارغاً دون مستعمرات.',
      en: 'Skipping aspiration leaves the agar plate uninoculated.',
    },
  },
  'waste-bin': {
    key: 'waste-bin',
    code: 'Waste',
    name: { ar: 'سلة النفايات الحيوية', en: 'Biohazard Tip Waste' },
    color: '#dc2626',
    whyWeUse: {
      ar: 'للتخلص الآمن من الرؤوس المستعملة الملوّثة بالبكتيريا بعد الزرع.',
      en: 'Safe disposal container for used biologically contaminated tips.',
    },
    whatBreaks: {
      ar: 'ترك الرؤوس المستعملة على الطاولة يخالف قواعد السلامة الحيوية.',
      en: 'Leaving used tips on the bench violates biosafety practice.',
    },
  },
  'l-spreader': {
    key: 'l-spreader',
    code: 'Spreader',
    name: { ar: 'موزّع الأجار المعقّم (L)', en: 'Sterile L-Spreader' },
    color: '#0284c7',
    whyWeUse: {
      ar: 'يفرد قطرة البكتيريا بالتساوي ذهاباً وإياباً للحصول على مستعمرات مفردة قابلة للعدّ.',
      en: 'Spreads the 100 µL drop evenly back-and-forth for isolated countable colonies.',
    },
    whatBreaks: {
      ar: 'عدم الفرد يجمع الخلايا في بقعة واحدة متلاصقة ويخفض دقة العزل.',
      en: 'Skipping spreading clumps cells together and reduces isolated colony count.',
    },
  },
  incubator: {
    key: 'incubator',
    code: '37.0 °C',
    name: { ar: 'الحاضنة (37.0 °C)', en: '37.0 °C Incubator' },
    color: '#f59e0b',
    whyWeUse: {
      ar: 'الحرارة المثلى لتكاثر E. coli لمدة 16 ساعة حتى تظهر المستعمرات واضحة بالعين المجردة.',
      en: 'Optimal E. coli growth temperature for 16 h to form visible colonies.',
    },
    whatBreaks: {
      ar: 'دون الحضانة تبقى البكتيريا مجهرية غير مرئية على سطح الأجار.',
      en: 'Without incubation, colonies stay invisible on the agar surface.',
    },
  },
  'uv-transilluminator': {
    key: 'uv-transilluminator',
    code: '365 nm UV',
    name: { ar: 'مصباح الأشعة فوق البنفسجية', en: '365 nm UV Transilluminator' },
    color: '#4f46e5',
    whyWeUse: {
      ar: 'يثير بروتين GFP بأشعة 365 nm فتتوهّج المستعمرات الفعّالة بالأخضر النيون (509 nm)!',
      en: 'Excites GFP at 365 nm so functional colonies burst bright 509 nm neon green!',
    },
    whatBreaks: {
      ar: 'تحت الضوء الأبيض تبدو المستعمرات المضيئة والمطفأة بيضاء متشابهة.',
      en: 'Under white room light, glowing and non-glowing colonies look identical ivory.',
    },
  },
};

export interface InspectorCardView {
  key: InspectableSynbioItemKey;
  code: string;
  name: BilingualText;
  sizeLabel?: string;
  roleGlyph?: DnaPartRole;
  color: string;
  /** STRICTLY null in Exam Mode */
  whyWeUse: BilingualText | null;
  /** STRICTLY null in Exam Mode */
  whatBreaks: BilingualText | null;
  /** True only when inspecting a DNA part in training or neutral view */
  canFlipPolarity: boolean;
  polarity?: StrandPolarity;
  /** STRICTLY null in Exam Mode (never leak right/wrong polarity verdict) */
  polarityLabel: BilingualText | null;
}

/**
 * Pure inspector view builder enforcing strict Exam Mode protection:
 * - Training Mode: shows full "ليش منستخدما؟" explanation, failure consequence, & live polarity status.
 * - Exam Mode: shows ONLY neutral physical name/code/size (ZERO hints, ZERO answers, ZERO verdicts).
 */
export function getInspectableCardContent(
  key: InspectableSynbioItemKey,
  mode: SynbioLabMode,
  polarity?: StrandPolarity
): InspectorCardView {
  const entry = SYNBIO_INSPECTOR_ITEMS[key];
  const isDnaPart = key in DNA_PARTS;

  if (mode === 'exam') {
    return {
      key: entry.key,
      code: entry.code,
      name: entry.name,
      sizeLabel: entry.sizeLabel,
      roleGlyph: entry.roleGlyph,
      color: entry.color,
      whyWeUse: null,
      whatBreaks: null,
      canFlipPolarity: isDnaPart,
      polarity,
      polarityLabel: null,
    };
  }

  return {
    key: entry.key,
    code: entry.code,
    name: entry.name,
    sizeLabel: entry.sizeLabel,
    roleGlyph: entry.roleGlyph,
    color: entry.color,
    whyWeUse: entry.whyWeUse,
    whatBreaks: entry.whatBreaks,
    canFlipPolarity: isDnaPart,
    polarity,
    polarityLabel: isDnaPart && polarity
      ? polarity === 'forward'
        ? { ar: 'اتجاه صحيح: 5′→3′', en: 'Forward: 5′→3′' }
        : { ar: 'مقلوب: 3′←5′', en: 'Flipped: 3′←5′' }
      : null,
  };
}


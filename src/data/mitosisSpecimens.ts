import { LocalizedText } from '../types/lab';

export type MitosisSpecimenId =
  | 'onion-root'
  | 'whitefish-blastula'
  | 'vicia-faba';

export type MitosisPhaseId =
  | 'interphase'
  | 'prophase'
  | 'metaphase'
  | 'anaphase'
  | 'telophase';

export interface MitosisMicrographRef {
  id: string;
  phase: Exclude<MitosisPhaseId, 'interphase'>;
  imageUrl: string;
  title: LocalizedText;
  caption: LocalizedText;
  license: string;
  credit: string;
}

export interface MitosisSpecimenSpec {
  id: MitosisSpecimenId;
  kind: 'plant' | 'animal';
  scientificName: string;
  chromosomeCountLabel: string;
  name: LocalizedText;
  shortTag: LocalizedText;
  description: LocalizedText;
  stainName: LocalizedText;
  stainColorHex: string;
  stainBgHex: string;
  cellWallColorHex: string;
  cytoplasmColorHex: string;
  chromosomeColorHex: string;
  cytokinesisType: LocalizedText;
  expectedMitoticIndexRange: [number, number];
  micrographs: MitosisMicrographRef[];
}

export interface MitosisPhaseInfo {
  id: MitosisPhaseId;
  code: string;
  name: LocalizedText;
  shortName: LocalizedText;
  hallmark: LocalizedText;
  colorClass: string;
  badgeHex: string;
}

export const MITOSIS_PHASES: MitosisPhaseInfo[] = [
  {
    id: 'interphase',
    code: 'I',
    name: { ar: 'الطور البيني (Interphase)', en: 'Interphase' },
    shortName: { ar: 'بيني', en: 'Interphase' },
    hallmark: {
      ar: 'نواة مستديرة واضحة محاطة بغلاف نووي سليم وكروماتين خيطي غير متكثف مع نويّة واضحة.',
      en: 'Intact nuclear envelope, uncondensed chromatin network, and visible nucleolus.',
    },
    colorClass: 'bg-slate-600 text-white border-slate-700',
    badgeHex: '#475569',
  },
  {
    id: 'prophase',
    code: 'P',
    name: { ar: 'الطور التمهيدي (Prophase)', en: 'Prophase' },
    shortName: { ar: 'تمهيدي', en: 'Prophase' },
    hallmark: {
      ar: 'تكثّف الكروماتين إلى كروموسومات خيطية سميكة مرئية وتلاشي الغلاف النووي وتشكّل خيوط المغزل.',
      en: 'Chromatin condenses into distinct thread-like chromosomes as the nuclear envelope dissolves.',
    },
    colorClass: 'bg-violet-600 text-white border-violet-700',
    badgeHex: '#7c3aed',
  },
  {
    id: 'metaphase',
    code: 'M',
    name: { ar: 'الطور الاستوائي (Metaphase)', en: 'Metaphase' },
    shortName: { ar: 'استوائي', en: 'Metaphase' },
    hallmark: {
      ar: 'اصطفاف الكروموسومات المضاعفة بدقة على الصفيحة الاستوائية في منتصف الخلية.',
      en: 'Condensed chromosomes align tightly along the equatorial metaphase plate at cell center.',
    },
    colorClass: 'bg-sky-600 text-white border-sky-700',
    badgeHex: '#0284c7',
  },
  {
    id: 'anaphase',
    code: 'A',
    name: { ar: 'الطور الانفصالي (Anaphase)', en: 'Anaphase' },
    shortName: { ar: 'انفصالي', en: 'Anaphase' },
    hallmark: {
      ar: 'انفصال الكروماتيدات الشقيقة وانسحابها بشكل V نحو القطبين المتقابلين بفعل خيوط المغزل.',
      en: 'Sister chromatids split at centromeres and migrate in V-shapes toward opposite poles.',
    },
    colorClass: 'bg-amber-600 text-white border-amber-700',
    badgeHex: '#d97706',
  },
  {
    id: 'telophase',
    code: 'T',
    name: {
      ar: 'الطور النهائي والانقسام السيتوبلازمي (Telophase)',
      en: 'Telophase & Cytokinesis',
    },
    shortName: { ar: 'نهائي', en: 'Telophase' },
    hallmark: {
      ar: 'تشكّل نواتين بنتين عند القطبين مع تكوّن الصفيحة الخلوية (في النبات) أو أخدود الانقسام (في الحيوان).',
      en: 'Two daughter nuclei re-form at poles with a Cell Plate (plant) or Cleavage Furrow (animal).',
    },
    colorClass: 'bg-emerald-600 text-white border-emerald-700',
    badgeHex: '#059669',
  },
];

export const MITOSIS_SPECIMENS: MitosisSpecimenSpec[] = [
  {
    id: 'onion-root',
    kind: 'plant',
    scientificName: 'Allium cepa',
    chromosomeCountLabel: '2n = 16',
    name: {
      ar: 'قمة جذر البصل (Allium cepa)',
      en: 'Onion Root Tip (Allium cepa)',
    },
    shortTag: {
      ar: 'خلية نباتية · أسيتوكارمين',
      en: 'Plant Cell · Acetocarmine',
    },
    description: {
      ar: 'خلايا نباتية مستطيلة ذات جدار خلوي صلب ومعدل انقسام مرتفع في القمة النامية (1–2 مم)، تُصبغ بصبغة الأسيتوكارمين وتُظهر الصفيحة الخلوية في الطور النهائي.',
      en: 'Rectangular plant cells with rigid cell walls in the 1–2 mm apical meristem, stained with Acetocarmine and forming a Cell Plate during Telophase.',
    },
    stainName: {
      ar: 'صبغة الأسيتوكارمين (Acetocarmine)',
      en: 'Acetocarmine Stain',
    },
    stainColorHex: '#9d174d',
    stainBgHex: '#fdf2f8',
    cellWallColorHex: '#9f4a6b',
    cytoplasmColorHex: '#f8dbe8',
    chromosomeColorHex: '#6b0f35',
    cytokinesisType: {
      ar: 'تكوّن الصفيحة الخلوية (Cell Plate)',
      en: 'Cell Plate Formation',
    },
    expectedMitoticIndexRange: [28, 46],
    micrographs: [
      {
        id: 'onion-prophase',
        phase: 'prophase',
        imageUrl:
          'https://upload.wikimedia.org/wikipedia/commons/5/5c/Mitosis_%28261_14%29_Pressed%3B_root_meristem_of_onion_%28cells_in_prophase%2C_anaphase%29.jpg',
        title: { ar: 'الطور التمهيدي — قمة جذر البصل', en: 'Prophase — Allium cepa Root Meristem' },
        caption: {
          ar: 'تكثّف واضح لخيوط الكروماتين داخل النواة في نسيج الميريستيم القمي لبصل Allium cepa.',
          en: 'Condensed chromosome threads inside rectangular meristematic cells of Allium cepa.',
        },
        license: 'CC BY-SA 3.0',
        credit: 'Wikimedia Commons · Doc. RNDr. Josef Reischig, CSc.',
      },
      {
        id: 'onion-metaphase',
        phase: 'metaphase',
        imageUrl:
          'https://upload.wikimedia.org/wikipedia/commons/1/18/Metaphase_%28261_06%29_Pressed%3B_meristem_of_root%3B_onion.jpg',
        title: { ar: 'الطور الاستوائي — قمة جذر البصل', en: 'Metaphase — Allium cepa Root Meristem' },
        caption: {
          ar: 'اصطفاف الكروموسومات المصبوغة في خط الاستواء بمنتصف الخلية النباتية.',
          en: 'Stained chromosomes aligned sharply across the equatorial metaphase plate.',
        },
        license: 'CC BY-SA 3.0',
        credit: 'Wikimedia Commons · Doc. RNDr. Josef Reischig, CSc.',
      },
      {
        id: 'onion-anaphase',
        phase: 'anaphase',
        imageUrl:
          'https://upload.wikimedia.org/wikipedia/commons/5/58/Allium-Mitose06-DM100x_BL28.jpg',
        title: { ar: 'الطور الانفصالي — قمة جذر البصل', en: 'Anaphase — Allium cepa (100x Brightfield)' },
        caption: {
          ar: 'انفصال مجموعتي الكروماتيدات الشقيقة واتجاههما نحو القطبين المتقابلين.',
          en: 'Sister chromatid sets pulling cleanly toward opposite poles of the plant cell.',
        },
        license: 'CC BY-SA 3.0',
        credit: 'Wikimedia Commons · Allium Mitose Series',
      },
      {
        id: 'onion-telophase',
        phase: 'telophase',
        imageUrl:
          'https://upload.wikimedia.org/wikipedia/commons/8/87/Allium-Mitose10-DM100x_BL28.jpg',
        title: { ar: 'الطور النهائي والصفيحة الخلوية — البصل', en: 'Telophase & Cell Plate — Allium cepa' },
        caption: {
          ar: 'تشكّل نواتين بنتين وظهور الصفيحة الخلوية (Cell Plate) الفاصلة بين الخليتين.',
          en: 'Two daughter nuclei re-forming with the new Cell Plate dividing the plant cell.',
        },
        license: 'CC BY-SA 3.0',
        credit: 'Wikimedia Commons · Allium Mitose Series',
      },
    ],
  },
  {
    id: 'whitefish-blastula',
    kind: 'animal',
    scientificName: 'Coregonus sp. Blastula',
    chromosomeCountLabel: 'Animal Embryo',
    name: {
      ar: 'أريمة سمك الوايت فيش (Whitefish Blastula)',
      en: 'Whitefish Blastula (Animal Cell)',
    },
    shortTag: {
      ar: 'خلية حيوانية · صبغة H&E',
      en: 'Animal Cell · H&E Stain',
    },
    description: {
      ar: 'خلايا جنينية حيوانية مستديرة بدون جدار خلوي، مصبوغة بصبغة الهيماتوكسيلين والإيوزين (H&E)، تُظهر المريكزات والخيوط النجمية بوضوح وتنقسم عبر أخدود الانقسام.',
      en: 'Round animal blastomere cells without cell walls, stained with Hematoxylin-Eosin (H&E), displaying prominent Centrioles, Spindle Asters, and Cleavage Furrow cytokinesis.',
    },
    stainName: {
      ar: 'صبغة هيماتوكسيلين وإيوزين (H&E)',
      en: 'Hematoxylin-Eosin (H&E) Stain',
    },
    stainColorHex: '#5b21b6',
    stainBgHex: '#f5f3ff',
    cellWallColorHex: '#b47eb3',
    cytoplasmColorHex: '#f4d9eb',
    chromosomeColorHex: '#311b63',
    cytokinesisType: {
      ar: 'تخصّر أخدود الانقسام (Cleavage Furrow)',
      en: 'Cleavage Furrow Cytokinesis',
    },
    expectedMitoticIndexRange: [34, 54],
    micrographs: [
      {
        id: 'animal-prophase',
        phase: 'prophase',
        imageUrl:
          'https://upload.wikimedia.org/wikipedia/commons/e/ec/Mitosis-AscarisEggcs400x2.jpg',
        title: { ar: 'الطور التمهيدي والمغزل — خلية حيوانية', en: 'Prophase & Spindle — Animal Embryo (400x)' },
        caption: {
          ar: 'خلايا جنينية حيوانية مستديرة تُظهر تكثّف الكروموسومات وبداية تشكّل الخيوط النجمية عند المريكزات.',
          en: 'Round animal embryonic cells showing chromosome condensation and emerging aster rays.',
        },
        license: 'CC BY-SA 4.0',
        credit: 'Wikimedia Commons · Brightfield 400x Animal Cleavage',
      },
      {
        id: 'animal-metaphase',
        phase: 'metaphase',
        imageUrl:
          'https://upload.wikimedia.org/wikipedia/commons/7/72/Mitotic_LLC-PK1_cells%2C_fluorescence_microscopy_%2823700644352%29.jpg',
        title: { ar: 'الطور الاستوائي والمريكزات — خلية حيوانية', en: 'Metaphase Spindle & Asters — Animal Cell' },
        caption: {
          ar: 'المغزل الحيواني الثنائي القطب مع الخيوط النجمية واصطفاف الكروموسومات في المنتصف.',
          en: 'Bipolar animal mitotic spindle with asters aligning chromosomes on the metaphase plate.',
        },
        license: 'CC BY 2.0',
        credit: 'Wikimedia Commons · Mitotic Animal Cells Microscopy',
      },
      {
        id: 'animal-anaphase',
        phase: 'anaphase',
        imageUrl:
          'https://upload.wikimedia.org/wikipedia/commons/b/bd/0300_Flourescence_Stained.jpg',
        title: { ar: 'الطور الانفصالي — انقسام خلية حيوانية', en: 'Anaphase Separation — Animal Cell' },
        caption: {
          ar: 'انسحاب الكروماتيدات الشقيقة نحو القطبين بمحاذاة المريكزات والخيوط النجمية.',
          en: 'Chromatids pulled symmetrically toward opposite centriole poles during anaphase.',
        },
        license: 'CC BY 4.0',
        credit: 'Wikimedia Commons · Animal Mitosis Microscopy',
      },
      {
        id: 'animal-telophase',
        phase: 'telophase',
        imageUrl:
          'https://upload.wikimedia.org/wikipedia/commons/c/c8/Cell_cycle_%285_stages_of_mitotic_cell_life%29.jpg',
        title: { ar: 'الطور النهائي وأخدود الانقسام — خلية حيوانية', en: 'Telophase & Cleavage Furrow — Animal Cell' },
        caption: {
          ar: 'مراحل دورة الانقسام الحيوانية كاملة وصولاً لتخصّر الغشاء البلازمي (أخدود الانقسام).',
          en: 'Animal mitotic progression culminating in plasma membrane pinching (cleavage furrow).',
        },
        license: 'CC BY-SA 4.0',
        credit: 'Wikimedia Commons · Cell Cycle Microscopy',
      },
    ],
  },
  {
    id: 'vicia-faba',
    kind: 'plant',
    scientificName: 'Vicia faba',
    chromosomeCountLabel: '2n = 12 (Large)',
    name: {
      ar: 'قمة جذر الفول العريض (Vicia faba)',
      en: 'Broad Bean Root Tip (Vicia faba)',
    },
    shortTag: {
      ar: 'خلية نباتية · أسيتوأورسين',
      en: 'Plant Cell · Aceto-orcein',
    },
    description: {
      ar: 'نموذج قياسي في الوراثة الخلوية يمتلك 12 كروموسوماً كبيراً وواضح التباين عند صبغه بأسيتوأورسين (Aceto-orcein)، مما يجعل فصل الكروماتيدات في الطور الانفصالي بالغ الوضوح.',
      en: 'Classic cytogenetics specimen featuring 12 extra-large chromosomes stained intensely with Aceto-orcein for razor-sharp chromatid separation.',
    },
    stainName: {
      ar: 'صبغة الأسيتوأورسين (Aceto-orcein)',
      en: 'Aceto-orcein Stain',
    },
    stainColorHex: '#7c2d12',
    stainBgHex: '#fff7ed',
    cellWallColorHex: '#92400e',
    cytoplasmColorHex: '#fae8d4',
    chromosomeColorHex: '#4c1129',
    cytokinesisType: {
      ar: 'تكوّن الصفيحة الخلوية (Cell Plate)',
      en: 'Cell Plate Formation',
    },
    expectedMitoticIndexRange: [26, 44],
    micrographs: [
      {
        id: 'vicia-prophase',
        phase: 'prophase',
        imageUrl:
          'https://upload.wikimedia.org/wikipedia/commons/b/bf/Mitosis_%28261_02%29_Pressed%3B_root_meristem_of_Vicia_faba_%28cells_in_prophase%29.jpg',
        title: { ar: 'الطور التمهيدي — قمة جذر الفول Vicia faba', en: 'Prophase — Vicia faba Root Meristem' },
        caption: {
          ar: 'كروموسومات Vicia faba الطويلة والسميكة تبدأ بالتكثّف بوضوح فائق.',
          en: 'Large, thick Vicia faba chromosomes condensing prominently in early prophase.',
        },
        license: 'CC BY-SA 3.0',
        credit: 'Wikimedia Commons · Doc. RNDr. Josef Reischig, CSc.',
      },
      {
        id: 'vicia-metaphase',
        phase: 'metaphase',
        imageUrl:
          'https://upload.wikimedia.org/wikipedia/commons/3/3f/Allium-Mitose03-DM100x_BL28.jpg',
        title: { ar: 'الطور الاستوائي — قمة جذر نباتية (100x)', en: 'Metaphase Plate — Plant Root Meristem' },
        caption: {
          ar: 'اصطفاف الكروموسومات الكبيرة في منتصف الخلية النباتية قبل انفصال السنترومير.',
          en: 'Condensed plant chromosomes aligned across the equatorial plane prior to separation.',
        },
        license: 'CC BY-SA 3.0',
        credit: 'Wikimedia Commons · Plant Root Meristem Mitosis',
      },
      {
        id: 'vicia-anaphase',
        phase: 'anaphase',
        imageUrl:
          'https://upload.wikimedia.org/wikipedia/commons/0/0c/Mitosis_%28261_11%29_Pressed%3B_root_meristem_of_Vicia_faba_%28cells_in_anaphase%2C_prophase%29.jpg',
        title: { ar: 'الطور الانفصالي — Vicia faba', en: 'Anaphase — Vicia faba Root Meristem' },
        caption: {
          ar: 'انفصال الكروماتيدات الكبيرة لـ Vicia faba بوضوح مثالي نحو القطبين.',
          en: 'Crisp separation of giant Vicia faba chromatid arms toward opposite poles.',
        },
        license: 'CC BY-SA 3.0',
        credit: 'Wikimedia Commons · Doc. RNDr. Josef Reischig, CSc.',
      },
      {
        id: 'vicia-telophase',
        phase: 'telophase',
        imageUrl:
          'https://upload.wikimedia.org/wikipedia/commons/7/72/Mitosis_%28261_09%29_Pressed%3B_root_meristem_of_Vicia_faba_%28cells_in_telophase%29.jpg',
        title: { ar: 'الطور النهائي — Vicia faba', en: 'Telophase — Vicia faba Root Meristem' },
        caption: {
          ar: 'اكتمال انقسام النواتين البنتين وتشكّل الجدار الخلوي الفاصل في قمة جذر الفول.',
          en: 'Re-forming daughter nuclei and equatorial cell plate in Vicia faba meristem.',
        },
        license: 'CC BY-SA 3.0',
        credit: 'Wikimedia Commons · Doc. RNDr. Josef Reischig, CSc.',
      },
    ],
  },
];

export function getMitosisSpecimen(id: MitosisSpecimenId): MitosisSpecimenSpec {
  return MITOSIS_SPECIMENS.find((s) => s.id === id) ?? MITOSIS_SPECIMENS[0];
}

export function getMitosisPhaseInfo(id: MitosisPhaseId): MitosisPhaseInfo {
  return MITOSIS_PHASES.find((p) => p.id === id) ?? MITOSIS_PHASES[0];
}

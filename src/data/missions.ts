import {
  CultureMediumId,
  CultureMediumSpec,
  InoculumSourceId,
  InoculumSourceSpec,
  LabTrack,
  LocalizedText,
  MissionDefinition,
} from '../types/lab';
import { resolveLabId } from './labRegistry';
import {
  LEGACY_MICRO_MISSION_ALIASES,
  MICRO_PROTOCOL_PRESETS,
  UNIFIED_MICRO_MISSION_ID,
  buildMicroProtocolMission,
} from './microProtocols';

export const TRACK_LABELS: Record<LabTrack | 'all', LocalizedText> = {
  all: { ar: 'جميع المسارات', en: 'All Tracks' },
  microbiology: { ar: 'الأحياء الدقيقة', en: 'Microbiology' },
  'pharma-qc': { ar: 'ضبط الجودة الدوائية', en: 'Pharma QC' },
  medical: { ar: 'التحاليل الطبية', en: 'Clinical & Hormonal' },
  'food-safety': { ar: 'سلامة الغذاء', en: 'Food Safety' },
};

export const SOURCE_CATALOG: InoculumSourceSpec[] = [
  {
    id: 'tsb-broth',
    code: 'TSB',
    name: {
      ar: 'أنبوب مرق الصويا التريبتوني (TSB)',
      en: 'TSB Liquid Broth Tube',
    },
    shortDesc: {
      ar: 'مزرعة سائلة عالية الكثافة لعزل سلالة بكتيرية نقية.',
      en: 'Turbid liquid suspension ideal for isolating a pure strain.',
    },
    asepticRule: {
      ar: 'عقّم الإبرة حتى الاحمرار، انتظر لتبرد، افتح الأنبوب، مرّر الفوهة على اللهب، اغمس الإبرة، مرّر الفوهة ثانيةً ثم أغلق الأنبوب.',
      en: 'Flame loop until red-hot, let it cool, uncap tube, flame neck, dip loop, flame neck again, then recap.',
    },
  },
  {
    id: 'slant-agar',
    code: 'SLANT',
    name: {
      ar: 'أنبوب آجار مائل (Slant Tube)',
      en: 'Slant Agar Tube',
    },
    shortDesc: {
      ar: 'مزرعة نقية محفوظة على سطح آجار مائل تتطلب تعقيم فوهة الأنبوب قبل وبعد الالتقاط.',
      en: 'Pure stock culture on slanted agar requiring tube neck flaming before and after pickup.',
    },
    asepticRule: {
      ar: 'افتح الغطاء، مرّر فوهة الأنبوب على اللهب، التقط جزءاً صغيراً بإبرة مبرّدة دون خدش الآجار، مرّر الفوهة ثانيةً ثم أغلق الأنبوب.',
      en: 'Uncap tube, flame neck, gently touch cooled loop to surface growth, flame neck again, then recap.',
    },
  },
  {
    id: 'master-plate',
    code: 'PLATE',
    name: {
      ar: 'طبق بتري رئيسي (مزرعة مختلطة)',
      en: 'Master Agar Plate (Mixed Culture)',
    },
    shortDesc: {
      ar: 'طبق آجار يحتوي على مستعمرات مختلطة تتطلب انتقاء مستعمرة مفردة.',
      en: 'Pre-grown agar plate with mixed colonies requiring single-colony pickup.',
    },
    asepticRule: {
      ar: 'عقّم الإبرة، برّدها بلمس حافة فارغة من الآجار قبل لمس مستعمرة واحدة، وإلا ستحترق البكتيريا.',
      en: 'Flame loop, touch a blank agar edge to cool it, then pick one isolated colony to avoid incineration.',
    },
  },
  {
    id: 'clinical-swab',
    code: 'SWAB',
    name: {
      ar: 'مسحة قطنية سريرية معقمة',
      en: 'Sterile Clinical Cotton Swab',
    },
    shortDesc: {
      ar: 'عينة سريرية تحتوي على بكتيريا معوية سالبة لصبغة غرام.',
      en: 'Clinical specimen containing enteric Gram-negative flora.',
    },
    asepticRule: {
      ar: 'مرّر المسحة مباشرة على الربع الأول، تخلّص منها في حاوية النفايات الحيوية، ثم استخدم الإبرة المعقمة للأرباع 2–4.',
      en: 'Roll swab directly onto Quadrant 1, discard in Biohazard bin, then switch to the sterile loop for Q2–Q4.',
    },
  },
];

export const MEDIA_CATALOG: CultureMediumSpec[] = [
  {
    id: 'tsa',
    code: 'TSA',
    name: {
      ar: 'وسط تريبتيك سوي آجار (TSA)',
      en: 'Tryptic Soy Agar (TSA)',
    },
    category: {
      ar: 'وسط عام غير انتقائي',
      en: 'General-Purpose Non-Selective',
    },
    agarColor: '#F3E3B4',
    agarRimColor: '#DEC98B',
    agarHighlight: '#FBF3D9',
    description: {
      ar: 'وسط غني بالمغذيات يدعم نمو معظم البكتيريا غير الصعبة لدراسة شكل المستعمرات النقية.',
      en: 'Nutrient-rich general medium supporting wide bacterial growth for single-colony morphology.',
    },
    selectiveAgent: {
      ar: 'لا يوجد (يدعم نمو البكتيريا الموجبة والسالبة لغرام)',
      en: 'None (supports both Gram-positive and Gram-negative bacteria)',
    },
    differentialIndicator: {
      ar: 'شكل وحجم ولون المستعمرة الطبيعي',
      en: 'Native colony morphology, elevation, and pigmentation',
    },
  },
  {
    id: 'msa',
    code: 'MSA',
    name: {
      ar: 'وسط مانيتول سولت آجار (MSA)',
      en: 'Mannitol Salt Agar (MSA)',
    },
    category: {
      ar: 'وسط انتقائي وتفريقي',
      en: 'Selective & Differential',
    },
    agarColor: '#E87373',
    agarRimColor: '#CC5454',
    agarHighlight: '#F59E9E',
    description: {
      ar: 'يحتوي على 7.5% ملح NaCl لتثبيط معظم البكتيريا عدا المكورات العنقودية، والمانيتول للتفريق اللوني.',
      en: 'High 7.5% NaCl selects for halotolerant Staphylococci; mannitol + phenol red differentiates S. aureus.',
    },
    selectiveAgent: {
      ar: 'كلوريد الصوديوم 7.5% NaCl (يثبط معظم سالبة غرام)',
      en: '7.5% NaCl (inhibits most non-halotolerant & Gram-negative bacteria)',
    },
    differentialIndicator: {
      ar: 'أحمر الفينول يتحول للأصفر عند تخمير المانيتول (S. aureus)',
      en: 'Phenol red turns bright yellow on mannitol fermentation (S. aureus)',
    },
  },
  {
    id: 'macconkey',
    code: 'MAC',
    name: {
      ar: 'وسط ماكونكي آجار (MacConkey)',
      en: 'MacConkey Agar',
    },
    category: {
      ar: 'وسط انتقائي وتفريقي لسالبة غرام',
      en: 'Gram-Negative Selective & Differential',
    },
    agarColor: '#D67F9E',
    agarRimColor: '#B85D7E',
    agarHighlight: '#EBAEC3',
    description: {
      ar: 'يثبط البكتيريا الموجبة لصبغة غرام ويفرّق بين المخمّرة للاكتوز (وردي) وغير المخمّرة (شفاف).',
      en: 'Inhibits Gram-positive bacteria and distinguishes lactose fermenters (pink) from non-fermenters (colorless).',
    },
    selectiveAgent: {
      ar: 'أملاح الصفراء والبنفسج البلوري (تثبط موجبة غرام)',
      en: 'Bile salts & crystal violet (inhibit Gram-positive organisms)',
    },
    differentialIndicator: {
      ar: 'أحمر متعادل + لاكتوز: E. coli وردية فاقعة، Salmonella عديمة اللون',
      en: 'Neutral red + lactose: E. coli forms vibrant pink colonies; Salmonella remains colorless',
    },
  },
  {
    id: 'xld',
    code: 'XLD',
    name: {
      ar: 'وسط زايلوز لايسين ديوكسي كولات (XLD)',
      en: 'Xylose Lysine Deoxycholate Agar (XLD)',
    },
    category: {
      ar: 'وسط انتقائي وتفريقي للسالمونيلا',
      en: 'Salmonella Selective & Differential',
    },
    agarColor: '#DC5A5A',
    agarRimColor: '#B83B3B',
    agarHighlight: '#ED7E7E',
    description: {
      ar: 'وسط انتقائي وتفريقي وفق USP <62> و ISO 6579 يكشف Salmonella (حمراء بمركز H₂S أسود) ويميّزها عن E. coli الصفراء.',
      en: 'USP <62> / ISO 6579 selective agar yielding red black-centered (H₂S+) Salmonella vs. yellow lactose/xylose-fermenting E. coli.',
    },
    selectiveAgent: {
      ar: 'ديوكسي كولات الصوديوم (يثبّط البكتيريا الموجبة لصبغة غرام)',
      en: 'Sodium deoxycholate (inhibits Gram-positive bacteria)',
    },
    differentialIndicator: {
      ar: 'أحمر الفينول + ثيوكبريتات/حديد: Salmonella حمراء بمركز أسود (FeS)، E. coli صفراء',
      en: 'Phenol red + thiosulfate/ferric citrate: red black-centered Salmonella (FeS), yellow E. coli',
    },
  },
  {
    id: 'cetrimide',
    code: 'CET',
    name: {
      ar: 'وسط سيتريميد آجار (Cetrimide Agar)',
      en: 'Cetrimide Agar',
    },
    category: {
      ar: 'وسط انتقائي للزائفة الزنجارية',
      en: 'P. aeruginosa Selective & Pigment Medium',
    },
    agarColor: '#D9E7C1',
    agarRimColor: '#B4CA94',
    agarHighlight: '#EEF5DF',
    description: {
      ar: 'وسط انتقائي وفق USP <62> و ISO 16266 يثبّط الفلورا المنافسة ويحفّز إنتاج صبغة البيوسيانين الزرقاء المخضرّة لـ P. aeruginosa.',
      en: 'USP <62> / ISO 16266 selective medium inhibiting competing flora while enhancing blue-green pyocyanin pigment in P. aeruginosa.',
    },
    selectiveAgent: {
      ar: 'سيتريميد 0.03% (مركب أمونيوم رباعي يثبّط معظم البكتيريا غير الزائفة)',
      en: '0.03% Cetrimide (quaternary ammonium detergent inhibiting non-Pseudomonas flora)',
    },
    differentialIndicator: {
      ar: 'أملاح MgCl₂ و K₂SO₄ تحفّز صبغة البيوسيانين الزرقاء المخضرّة والتألق الفلوري',
      en: 'MgCl₂ & K₂SO₄ stimulate blue-green pyocyanin pigment & yellow-green UV fluorescence',
    },
  },
  {
    id: 'sda',
    code: 'SDA',
    name: {
      ar: 'وسط سابورود ديكستروز آجار (SDA)',
      en: 'Sabouraud Dextrose Agar (SDA)',
    },
    category: {
      ar: 'وسط عزل الخمائر والفطريات',
      en: 'Fungal & Yeast Isolation Medium',
    },
    agarColor: '#F6E7C1',
    agarRimColor: '#DEC88E',
    agarHighlight: '#FDF6E2',
    description: {
      ar: 'وسط حمضي (pH 5.6) غني بالديكستروز يدعم نمو الخمائر والفطريات ويثبّط معظم البكتيريا.',
      en: 'Acidic (pH 5.6) high-dextrose medium favoring yeasts and fungi while suppressing most bacteria.',
    },
    selectiveAgent: {
      ar: 'درجة حموضة منخفضة pH 5.6 مع ديكستروز 4% (تحد من نمو أغلب البكتيريا)',
      en: 'Acidic pH 5.6 with 4% dextrose (suppresses most competing bacteria)',
    },
    differentialIndicator: {
      ar: 'مستعمرات خمائرية كريمية أو فطرية وبرية على حرارة 20–25°C',
      en: 'Creamy yeast or fuzzy mycelial fungal colonies at 20–25°C',
    },
  },
];

export const MISSIONS: MissionDefinition[] = [
  {
    id: UNIFIED_MICRO_MISSION_ID,
    category: 'tests',
    track: 'microbiology',
    discipline: 'microbiology',
    subCategories: ['microbiology'],
    level: 'university',
    thumbnailKey: 'micro-streak',
    techniques: [
      { ar: 'TSA · SDA · MSA · MacConkey · XLD · Cetrimide', en: '6 Compendial Media (General & Differential)' },
      { ar: 'التخطيط الرباعي والصبغ اليدوي', en: '4-Quadrant Streaking & Staining' },
      { ar: 'المجهر الضوئي 3D', en: '3D Optical Microscopy' },
    ],
    order: 1,
    title: {
      ar: 'العزل الميكروبي والتشخيص التفريقي',
      en: 'Microbial Isolation & Differential Identification',
    },
    subtitle: {
      ar: 'الزرع والتخطيط على الأوساط العامة والتفريقية (TSA, MSA, MacConkey, XLD, SDA)، الصبغ اليدوي، والفحص بالمجهر الضوئي 3D',
      en: 'Streaking on general & differential media (TSA, MSA, MacConkey, XLD, SDA), hands-on staining, and 3D optical microscopy',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 380,
    estimatedMinutes: 6,
    storyCase: MICRO_PROTOCOL_PRESETS.tsa.storyCase,
    scientificBrief: {
      ar: 'مختبر أحياء دقيقة متكامل يجمع العزل العام (TSA, SDA) والتشخيص التفريقي والانتقائي (MSA, MacConkey, XLD, Cetrimide) وفق USP <61>/<62> و EP 2.6.12/13 و ISO: اختر الكائن والوسط الغذائي، نفّذ التخطيط الرباعي بالعروة وموقد بنزن، حضّن الطبق، ثم انتقل لصبغة غرام أو LPCB والفحص بالمجهر الضوئي 3D.',
      en: 'Unified compendial microbiology lab combining General Isolation (TSA, SDA) and Selective/Differential Identification (MSA, MacConkey, XLD, Cetrimide) per USP <61>/<62>, EP 2.6.12/13 & ISO: select organism & medium, perform 4-quadrant loop streaking with Bunsen sterilization, incubate, then proceed to hands-on Gram/LPCB staining and 3D optical microscopy.',
    },
    source: MICRO_PROTOCOL_PRESETS.tsa.defaultSource,
    expectedSource: MICRO_PROTOCOL_PRESETS.tsa.defaultSource,
    expectedMedium: 'tsa',
    organism: MICRO_PROTOCOL_PRESETS.tsa.organism,
    organismType: 'bacteria',
    incubation: MICRO_PROTOCOL_PRESETS.tsa.incubation,
    mode: 'guided',
    passScore: 70,
    optimalTempC: MICRO_PROTOCOL_PRESETS.tsa.incubation.tempC,
    optimalHours: MICRO_PROTOCOL_PRESETS.tsa.incubation.hours,
    learningObjectives: MICRO_PROTOCOL_PRESETS.tsa.learningObjectives,
    quizQuestions: MICRO_PROTOCOL_PRESETS.tsa.quizQuestions,
    subculturingGuide: MICRO_PROTOCOL_PRESETS.tsa.subculturingGuide,
  },
  {
    id: 'micro-gram-stain',
    category: 'tests',
    track: 'microbiology',
    discipline: 'microbiology',
    subCategories: ['basic-microscopy', 'microbiology'],
    level: 'beginner',
    thumbnailKey: 'bio-physics',
    techniques: [
      { ar: 'صبغة غرام و LPCB اليدوية', en: 'Hands-On Gram & LPCB Staining' },
      { ar: 'المجهر الضوئي 3D (4×–100×)', en: '3D Optical Microscope (4×–100×)' },
      { ar: 'العدسة الزيتية والتبئير الدقيق', en: 'Oil Immersion & Fine Focus' },
    ],
    order: 2,
    title: {
      ar: 'صبغة غرام والمجهر الضوئي ثلاثي الأبعاد',
      en: 'Gram Staining & 3D Optical Microscopy',
    },
    subtitle: {
      ar: 'تثبيت الشريحة بالحرارة، التلوين التفريقي اليدوي، وضبط المكثف والعدسات 4× حتى 100× الزيتية',
      en: 'Heat-fixation, manual Gram/LPCB differential staining, and 3D brightfield focusing up to 100× oil',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 360,
    estimatedMinutes: 6,
    storyCase: {
      ar: 'بعد عزل مستعمرة نقية، يطلب مخبر الأحياء الدقيقة تنفيذ صبغة غرام يدوياً وفحص الشكل الخلوي والتجمع تحت المجهر الضوئي ثلاثي الأبعاد بالعدسة الزيتية 100×.',
      en: 'Following pure colony isolation, perform hands-on Gram or LPCB staining and inspect cellular morphology under the 3D compound optical microscope up to 100× oil immersion.',
    },
    scientificBrief: {
      ar: 'جهّز الشريحة وثبّتها باللهب، أضف بنفسج الكريستال واليود والغسل بالكحول 95% والصفراء (السفرانين) بالتوقيت الدقيق، ثم ضع الشريحة على مسرح المجهر الضوئي 3D واضبط الإضاءة والمكثف والعدسات الشيئية حتى 100× مع زيت الغمر.',
      en: 'Prepare and heat-fix the smear, apply Crystal Violet, Gram Iodine, 95% Ethanol decolorizer, and Safranin with precise timing, then mount the slide on the 3D optical microscope stage and focus through 4×, 10×, 40×, and 100× oil immersion.',
    },
    learningObjectives: [
      {
        ar: 'تنفيذ خطوات صبغة غرام بالتسلسل الصحيح وتجنب الإفراط في إزالة اللون بالكحول',
        en: 'Execute Gram staining in exact sequence while avoiding ethanol over-decolorization',
      },
      {
        ar: 'ضبط الإضاءة والمكثف ومقابض التبئير الخشن والدقيق دون كسر الشريحة',
        en: 'Calibrate illumination, condenser aperture, and coarse/fine focus safely',
      },
      {
        ar: 'تطبيق زيت الغمر على العدسة 100× وتمييز البكتيريا الموجبة والسالبة لغرام والفطريات',
        en: 'Apply immersion oil at 100× and distinguish Gram-positive, Gram-negative, and fungal cells',
      },
    ],
  },
  {
    id: 'chem-hplc-paracetamol-assay',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'analytical-chemistry',
    subCategories: ['analytical-chemistry', 'pharma-qc'],
    level: 'university',
    thumbnailKey: 'analytical-hplc',
    techniques: [
      { ar: 'الوزن التحليلي الدقيق', en: 'Analytical Weighing' },
      { ar: 'الترشيح 0.45 µm وتحضير الفيال', en: '0.45 µm Filtration & Vial Prep' },
      { ar: 'كروماتوغرافيا HPLC ومنحنى USP', en: 'HPLC Assay & USP Suitability' },
    ],
    order: 3,
    title: {
      ar: 'فحص HPLC الكمي للباراسيتامول',
      en: 'Quantitative HPLC Assay (Paracetamol)',
    },
    subtitle: {
      ar: 'وزن المسحوق على الميزان الحساس، الإذابة والترشيح، والحقن في جهاز HPLC لتحليل القمة وزمن الاحتجاز',
      en: 'Precision analytical weighing, volumetric dissolution, 0.45 µm filtration, and live HPLC peak integration',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 420,
    estimatedMinutes: 7,
    storyCase: {
      ar: 'يطلب قسم ضبط الجودة الدوائية إجراء فحص كمي (Assay) لمضغوطات الباراسيتامول بتقنية HPLC بدءاً من الوزن التحليلي والترشيح حتى الحقن وقراءة الكروماتوغرام وفق USP.',
      en: 'Pharmaceutical QC requires a quantitative HPLC potency assay of Paracetamol from precision weighing and 0.45 µm filtration through automated injection and USP chromatogram evaluation.',
    },
    scientificBrief: {
      ar: 'صفّر الميزان التحليلي وزن 50.0 mg من مسحوق الباراسيتامول بدقة، أذب العينة ورشّحها عبر ورقة الترشيح المطوية لتجنب ارتفاع ضغط العمود، املأ فيال الحقن وشغّل الفصل الكروماتوغرافي لتحليل زمن الاحتجاز ومساحة القمة.',
      en: 'Tare the analytical balance and weigh 50.0 mg of Paracetamol powder, dissolve and filter through folded filter paper to prevent column overpressure, fill the HPLC vial, and run the separation to validate retention time and peak area.',
    },
    learningObjectives: [
      {
        ar: 'استخدام الميزان التحليلي وتصفير ورقة الوزن لوزن 50.0 mg بدقة عالية',
        en: 'Tare weighing foil and weigh 50.0 mg accurately on an analytical balance',
      },
      {
        ar: 'تطبيق الترشيح المخبري قبل الحقن لحماية عمود C18 من الانسداد وارتفاع الضغط',
        en: 'Filter sample extracts prior to injection to protect the C18 column from overpressure',
      },
      {
        ar: 'تفسير زمن الاحتجاز (RT) ومساحة القمة ومعايير ملاءمة النظام USP',
        en: 'Interpret retention time (RT), peak area, and USP System Suitability criteria',
      },
    ],
  },
  {
    id: 'chem-mobile-phase-prep',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'analytical-chemistry',
    subCategories: ['analytical-chemistry', 'pharma-qc'],
    level: 'university',
    thumbnailKey: 'mobile-phase',
    techniques: [
      { ar: 'الطور المتحرك HPLC', en: 'HPLC Mobile Phase' },
      { ar: 'التحريك المغناطيسي', en: 'Magnetic Stirring' },
      { ar: 'معايرة pH 6.8', en: 'pH 6.8 Buffer Tuning' },
    ],
    order: 4,
    title: {
      ar: 'تحضير الطور المتحرك والمحلول المنظم',
      en: 'Mobile Phase & Buffer Preparation',
    },
    subtitle: {
      ar: '60 mL ميثانول + 40 mL ماء فائق النقاء + محلول منظم عند pH 6.8 ± 0.1',
      en: '60 mL Methanol + 40 mL Ultrapure Water + Buffer to pH 6.8 ± 0.1',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 340,
    estimatedMinutes: 4,
    storyCase: {
      ar: 'قبل تشغيل معايرة HPLC الدوائية، يحتاج المختبر تحضير 100 mL من الطور المتحرك بدقة حجمية ومزج متجانس بدون فقاعات هواء وضبط pH على 6.8 ± 0.1.',
      en: 'Before running pharmaceutical HPLC assays, prepare 100 mL of mobile phase with exact volumetric dosing, bubble-free magnetic homogenization, and pH 6.8 ± 0.1 tuning.',
    },
    scientificBrief: {
      ar: 'اسكب 60 mL ميثانول و40 mL ماء فائق النقاء عبر فوهات الضغط المستمر، أسقط قطعة التحريك المغناطيسية PTFE داخل الكأس، أدر قرص سرعة المحرك المغناطيسي لمزج المحلول دون تجاوز 1000 RPM، ثم اغمس قطب الـ pH الرقمي واضبط المحلول المنظم حتى pH 6.8 ± 0.1.',
      en: 'Dispense 60 mL Methanol and 40 mL Ultrapure Water using hold-to-pour nozzles, drop the PTFE magnetic stir bar into the borosilicate beaker, dial the magnetic stirrer RPM smoothly without exceeding 1000 RPM, and dip the digital pH electrode while fine-tuning buffer to pH 6.8 ± 0.1.',
    },
    learningObjectives: [
      {
        ar: 'تحضير 100 mL طور متحرك بنسبة 60:40 ميثانول إلى ماء فائق النقاء بدقة',
        en: 'Accurately dispense a 60:40 Methanol-to-Ultrapure Water mobile phase (100 mL)',
      },
      {
        ar: 'استخدام قطعة التحريك المغناطيسية وضبط RPM للمزج المتجانس دون إحداث فقاعات هواء (>1000 RPM)',
        en: 'Blend homogeneously with a PTFE magnetic stir bar while avoiding >1000 RPM cavitation bubbles',
      },
      {
        ar: 'قياس pH بالقطب الرقمي بعد المزج وضبطه بدقة ضمن النطاق 6.8 ± 0.1',
        en: 'Measure post-mixing pH with a digital electrode and buffer accurately to pH 6.8 ± 0.1',
      },
    ],
  },
  {
    id: 'usp-dissolution-paddle',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'analytical-chemistry',
    subCategories: ['analytical-chemistry', 'pharma-qc'],
    level: 'university',
    thumbnailKey: 'usp-dissolution',
    techniques: [
      { ar: 'السلة (App. 1) والمجداف (App. 2)', en: 'Basket (App. 1) & Paddle (App. 2)' },
      { ar: 'نزع الغازات و37.0 °C', en: 'Deaeration & 37.0 °C Bath' },
      { ar: 'توجيه UV-Vis مقابل HPLC', en: 'UV-Vis vs. HPLC Quantification' },
    ],
    order: 6,
    title: {
      ar: 'فحص الانحلال الدوائي — السلة والمجداف (USP <711>) والتحليل الكمي',
      en: 'USP <711> Dissolution (Basket & Paddle) & Analytical Routing',
    },
    subtitle: {
      ar: 'اختيار Apparatus 1/2 لمضغوطة أو كبسولة (مادة واحدة أو مادتين) مع القياس العملي عبر UV-Vis أو HPLC',
      en: 'Apparatus 1 Basket vs. Apparatus 2 Paddle for Single/Multi-API Formulations with UV-Vis & HPLC Assay',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 400,
    estimatedMinutes: 7,
    storyCase: {
      ar: 'يطلب قسم ضبط الجودة الفيزيائي والغالينوسي تنفيذ فحص الانحلال USP <711> باختيار الجهاز المناسب (السلة للكبسولات الطافية أو المجداف للمضغوطات)، ثم توجيه العينة المرشحة للمطياف UV-Vis أو للفصل بالـ HPLC حسب عدد المواد الفعالة.',
      en: 'Physical & Galenic QC requires executing USP <711> dissolution with the right apparatus (Basket for capsules, Paddle for tablets) and routing the filtered aliquot to UV-Vis or HPLC based on single vs. multi-API composition.',
    },
    scientificBrief: {
      ar: 'حدّد الجهاز والشكل الصيدلاني وعدد المواد الفعالة، حضّر 900 mL وسط فوسفات منزوع الغازات عند 37.0 °C، شغّل الانحلال واسحب عينة 10 mL، ثم قرّر الجهاز التحليلي الصحيح (UV-Vis للمادة الواحدة أو HPLC لتجنب تداخل أطياف المادتين) لتقييم منحنى USP <711>.',
      en: 'Configure Apparatus 1 (Basket) or 2 (Paddle) and Single vs. Multi-API formulation, prepare 900 mL degassed pH 5.8 media at 37.0 °C, run dissolution and pull a 10 mL aliquot, then route to hands-on UV-Vis cuvette assay or dual-peak HPLC separation.',
    },
    learningObjectives: [
      {
        ar: 'التمييز العملي بين جهاز السلة (Apparatus 1 · 100 RPM للكبسولات) وجهاز المجداف (Apparatus 2 · 50 RPM للمضغوطات)',
        en: 'Select USP Apparatus 1 (Basket, 100 RPM for capsules) vs. Apparatus 2 (Paddle, 50 RPM for tablets)',
      },
      {
        ar: 'توجيه عينة الانحلال تحليلياً: UV-Vis (قانون بير-لامبرت) للمادة الواحدة مقابل HPLC لمنع تداخل الأطياف في المركبات المتعددة',
        en: 'Route dissolution aliquots scientifically: UV-Vis (Beer-Lambert) for Single API vs. HPLC for Multi-API separation',
      },
      {
        ar: 'تطبيق نظافة كيوفيت الكوارتز وتصفير الشاهد في UV-Vis أو فصل القمتين في HPLC وتقييم معيار USP <711> (Q = 80%)',
        en: 'Execute quartz cuvette wiping/zeroing in UV-Vis or dual-peak HPLC assay against USP <711> (Q = 80%)',
      },
    ],
  },
  {
    id: 'acid-base-titration',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'analytical-chemistry',
    subCategories: ['titration', 'analytical-chemistry'],
    level: 'beginner',
    thumbnailKey: 'acid-base-titration',
    techniques: [
      { ar: 'السحاحة وطرد الفقاعة وعدسة العين', en: 'Burette Conditioning & Parallax Loupe' },
      { ar: 'معايرة مقياس pH ثنائي النقطة', en: '2-Point pH Calibration (7.00 / 4.00)' },
      { ar: 'منحنى pH والمشتقة الأولى ΔpH/ΔV', en: 'Live pH Curve & ΔpH/ΔV Derivative' },
    ],
    order: 7,
    title: {
      ar: 'المعايرة الحمضية-القاعدية ومقياس pH',
      en: 'Acid-Base Titration & pH Meter',
    },
    subtitle: {
      ar: 'سحاحة Class A مع طرد فقاعة الهواء، معايرة pH 7.00/4.00، مشعر الفينولفثالين، ومنحنى ΔpH/ΔV',
      en: 'Class A Burette, Air-Bubble Purge, 2-Point pH Calibration, Phenolphthalein & ΔpH/ΔV Curve',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 420,
    estimatedMinutes: 6,
    storyCase: {
      ar: 'يطلب مخبر الجودة تحديد التركيز المولاري المجهول لمحلول HCl (25.00 mL) بدقة ±1.5% عبر سحاحة 50.00 mL ومقياس pH رقمي مُعاير.',
      en: 'Analytical QC requires quantifying unknown 25.00 mL HCl within ±1.5% using a 50.00 mL Class A burette and a calibrated digital pH meter.',
    },
    scientificBrief: {
      ar: 'اشطف السحاحة بـ NaOH، اطرد الفقاعة الهوائية من الطرف، أزل القمع وأقفل القراءة الابتدائية بمستوى العين، عاير قطب pH عند pH 7.00 و pH 4.00، أضف 3 قطرات فينولفثالين مع التحريك المغناطيسي، وتوقف عند أول وردي باهت ثم حلّل منحنى المعايرة والمشتقة الأولى ΔpH/ΔV.',
      en: 'Condition the burette with NaOH, purge the tip air bubble, remove the funnel, lock V_i at eye level, calibrate the glass pH probe at pH 7.00 & 4.00, add 3 phenolphthalein drops with magnetic stirring, stop at the first faint pale pink endpoint, and inspect ΔpH/ΔV.',
    },
    learningObjectives: [
      {
        ar: 'تلافي أخطاء شطف السحاحة والفقاعة الهوائية واختلاف المنظر (Parallax)',
        en: 'Prevent burette rinse dilution, tip air bubble bias, and meniscus parallax errors',
      },
      {
        ar: 'معايرة قطب pH ثنائي النقطة وفق ميل نيرنست (pH 7.00 / 4.00)',
        en: 'Perform 2-point Nernst pH calibration with dH₂O rinsing between buffers',
      },
      {
        ar: 'التمييز بين الوردي الباهت الصحيح والفوشي الزائد وحساب [HCl] بدقة ±1.5%',
        en: 'Distinguish faint pale pink endpoint from fuchsia overshoot and quantify [HCl] within ±1.5%',
      },
    ],
  },
  {
    id: 'pharma-hplc-assay',
    category: 'instruments',
    track: 'pharma-qc',
    discipline: 'analytical-chemistry',
    subCategories: ['pharma-qc', 'analytical-chemistry'],
    level: 'professional',
    thumbnailKey: 'analytical-hplc',
    techniques: [
      { ar: 'كروماتوغرافيا HPLC', en: 'HPLC Assay' },
      { ar: 'الطور المتحرك', en: 'Mobile Phase' },
      { ar: 'ملاءمة النظام USP', en: 'USP Suitability' },
    ],
    order: 10,
    title: {
      ar: 'تشغيل جهاز HPLC ومعايرة الطور المتحرك',
      en: 'HPLC Operation & Mobile Phase Assay',
    },
    subtitle: {
      ar: 'تحضير الطور المتحرك وضبط زمن الاحتجاز وتحليل القمم الكروماتوغرافية',
      en: 'Mobile Phase Degassing, Retention Time & Chromatogram Peak Integration',
    },
    difficulty: 'advanced',
    isFree: false,
    xpReward: 450,
    estimatedMinutes: 8,
    scientificBrief: {
      ar: 'قم بتحضير الطور المتحرك لقياس تركيز الباراسيتامول، واضبط معدل التدفق وضغط العمود، وحلّل ملاءمة النظام (System Suitability).',
      en: 'Configure mobile phase ratios for Paracetamol potency assay, stabilize column pressure, and validate USP System Suitability metrics.',
    },
    learningObjectives: [
      { ar: 'ضبط نسبة المذيب العضوي ومعدل التدفق في جهاز HPLC', en: 'Configure organic mobile-phase ratios and flow rate' },
      { ar: 'حساب زمن الاحتجاز ومساحة القمة للباراسيتامول', en: 'Measure retention time and peak area for potency assay' },
      { ar: 'التحقق من معايير USP مثل %RSD وعامل التذييل', en: 'Validate USP System Suitability (%RSD and tailing factor)' },
    ],
    proPreviewHighlights: [
      {
        ar: 'منحنى كروماتوغرافي حي يتأثر بنسبة المذيب العضوي ودرجة حرارة العمود ومعدل التدفق',
        en: 'Live chromatogram responding to organic solvent ratio, column temperature, and flow rate',
      },
      {
        ar: 'حساب تلقائي لـ %RSD و Tailing Factor و Theoretical Plates وفق دستور الأدوية USP',
        en: 'Automated USP System Suitability checks (%RSD, tailing factor, theoretical plates)',
      },
    ],
  },
  {
    id: 'bio-mitosis-microscopy',
    category: 'tests',
    track: 'medical',
    discipline: 'biology',
    subCategories: ['basic-microscopy', 'microbiology'],
    level: 'beginner',
    thumbnailKey: 'bio-physics',
    techniques: [
      { ar: 'تحضير شريحة السحق (Squash)', en: 'Root Tip Squash Prep' },
      { ar: 'المجهر الضوئي 3D', en: '3D Optical Microscopy' },
      { ar: 'حساب المؤشر الانقسامي MI', en: 'Mitotic Index (MI)' },
    ],
    order: 9,
    title: {
      ar: 'رصد مراحل الانقسام المتساوي بالمجهر الضوئي',
      en: 'Observing Mitosis Phases Under the Optical Microscope',
    },
    subtitle: {
      ar: 'قمة جذر البصل، أريمة سمك الوايت فيش، وقمة جذر الفول — تحضير يدوي، مجهر 3D، ووسم الأطوار الخمسة',
      en: 'Onion Root Tip, Whitefish Blastula & Broad Bean — hands-on slide prep, 3D microscopy & 5-phase tagging',
    },
    difficulty: 'beginner',
    isFree: true,
    xpReward: 240,
    estimatedMinutes: 6,
    scientificBrief: {
      ar: 'اختر بين 3 عينات بيولوجية (نباتية وحيوانية)، حضّر الشريحة يدوياً بالقطع والصبغ والسحق، اضبط المجهر الضوئي 3D، ووسّم الخلايا لحساب المؤشر الانقسامي ومقارنتها بصور مجهرية حقيقية.',
      en: 'Choose from 3 plant and animal specimens, prepare slides hands-on via excision, staining, and monolayer squash, focus the 3D optical microscope, tag all 5 phases to compute the Mitotic Index, and compare with real optical micrographs.',
    },
    learningObjectives: [
      { ar: 'تنفيذ تحضير شريحة القمة النامية (1–2 مم، HCl، صبغ، وسحق أحادي الطبقة) أو مقطع الأريمة الحيوانية', en: 'Execute apical meristem squash prep (1–2 mm cut, HCl, stain, monolayer squash) or animal H&E blastula mount' },
      { ar: 'تمييز أطوار الانقسام الخمسة والفارق بين الصفيحة الخلوية النباتية وأخدود الانقسام الحيواني', en: 'Distinguish all 5 cell cycle phases plus plant Cell Plate vs. animal Centrioles & Cleavage Furrow' },
      { ar: 'حساب المؤشر الانقسامي MI = (P+M+A+T)/Total × 100% من الحقل المجهري', en: 'Compute the Mitotic Index MI = (P+M+A+T)/Total × 100% directly from tagged ocular fields' },
    ],
  },
  {
    id: 'uv-vis-calibration-curve',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'analytical-chemistry',
    subCategories: ['analytical-chemistry', 'pharma-qc'],
    level: 'university',
    thumbnailKey: 'bio-physics',
    techniques: [
      { ar: 'قانون بير-لامبرت A = εbc', en: 'Beer-Lambert Law A = εbc' },
      { ar: 'المطيافية الضوئية UV-Vis', en: 'UV-Vis Spectrophotometry' },
      { ar: 'منحنى المعايرة (R² ≥ 0.995)', en: 'Calibration Curve (R² ≥ 0.995)' },
    ],
    order: 15,
    title: {
      ar: 'التحليل الطيفي بالـ UV-Vis ومنحنى المعايرة',
      en: 'UV-Vis Spectrophotometry & Calibration Curve',
    },
    subtitle: {
      ar: 'ضبط λmax (243 nm)، مسح الكيوفيت، التصفير (Blank)، وبناء منحنى معايرة الباراسيتامول لتقدير عينة مجهولة',
      en: 'Set λmax (243 nm), wipe quartz cuvettes, zero Blank, and build a Paracetamol calibration curve to quantify an unknown',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 340,
    estimatedMinutes: 7,
    scientificBrief: {
      ar: 'اضبط الطول الموجي على 243 nm، امسح الأوجه الشفافة لكيوفيت الكوارتز، صفّر المرجع (Blank)، وقس 4 محاليل قياسية (5–20 µg/mL) لبناء منحنى معايرة خطي وحساب تركيز عينة الباراسيتامول المجهولة.',
      en: 'Tune to λmax = 243 nm, wipe clear quartz cuvette faces with lens tissue, zero the Blank, measure 4 Paracetamol standards (5–20 µg/mL), and quantify a randomized unknown sample from your Beer-Lambert curve.',
    },
    learningObjectives: [
      { ar: 'ضبط الطول الموجي الأعظم λmax = 243 nm وتجنب أخطاء البصمات والضوء الشارد المحيطي', en: 'Calibrate λmax = 243 nm and avoid fingerprint scattering and ambient stray light errors' },
      { ar: 'إجراء التصفير المرجعي (ZERO / BLANK = 0.000 Abs) وبناء منحنى معايرة خطي (R² ≥ 0.995)', en: 'Zero the baseline (0.000 Abs) and construct a linear calibration curve (R² ≥ 0.995)' },
      { ar: 'تقدير تركيز العينة المجهولة بدقة عبر C = (A − b) / m ضمن خطأ ≤ 5%', en: 'Quantify the randomized unknown concentration via C = (A − b) / m within ≤ 5% error' },
    ],
  },
  {
    id: 'lal-gel-clot',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'microbiology',
    subCategories: ['pharma-qc', 'microbiology'],
    level: 'professional',
    thumbnailKey: 'micro-streak',
    techniques: [
      { ar: 'السموم الداخلية USP <85>', en: 'USP <85> Endotoxins' },
      { ar: 'حضن 37 °C بلا اهتزاز', en: 'Vibration-Free 37 °C' },
      { ar: 'اختبار القلب 180°', en: '180° Gel-Clot Inversion' },
    ],
    order: 16,
    title: {
      ar: 'اختبار السموم الداخلية البكتيرية — طريقة الجلطة الهلامية (LAL Gel-Clot)',
      en: 'Bacterial Endotoxins Test — LAL Gel-Clot Method (USP <85>)',
    },
    subtitle: {
      ar: 'تحضير NC وPC وعينة حقنية بأطراف خالية من البيروجينات، الحضن 60 دقيقة عند 37 °C، واختبار القلب 180°',
      en: 'Depyrogenated NC/PC/Sample prep, undisturbed 60 min incubation at 37 °C & tactile 180° gel-clot inversion',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 360,
    estimatedMinutes: 6,
    storyCase: {
      ar: 'قبل الإفراج عن دفعة دوائية حقنية، يطلب مختبر الميكروبيولوجيا الدوائية التحقق من خلوها من السموم الداخلية البكتيرية (Endotoxins) وفق دستور الأدوية USP <85> و EP 2.6.14.',
      en: 'Prior to parenteral batch release, Pharmaceutical Microbiology QC must verify that an injectable drug lot is free of heat-stable Gram-negative endotoxins per USP <85> and EP 2.6.14.',
    },
    scientificBrief: {
      ar: 'ركّب أطرافاً معقّمة خالية من البيروجينات وتجنّب إعادة استخدامها لمنع التلوث المتبادل، انقل 100 µL من ماء LRW وCSE (2λ) والعينة الحقنية مع 100 µL من كاشف LAL إلى الأنابيب الثلاثة، احضن الحامل 60 دقيقة عند 37 °C دون أي اهتزاز، ثم اقلب كل أنبوب 180° لإصدار قرار مراقبة الجودة.',
      en: 'Mount fresh pyrogen-free tips without cross-contaminating controls, dispense 100 µL of LRW (NC), CSE 2λ (PC), Injectable Sample (S), and 100 µL LAL Reagent into each depyrogenated tube, incubate undisturbed for 60 min at 37 °C, and invert each tube 180° to issue the QC release verdict.',
    },
    learningObjectives: [
      { ar: 'تطبيق تقنية السحب الخالي من البيروجينات وتبديل الأطراف لمنع تلوث الشاهد السالب (NC)', en: 'Practice pyrogen-free micropipetting and tip changes to prevent Negative Control cross-contamination' },
      { ar: 'تنفيذ الحضن الدستوري عند 37.0 °C ± 1.0 °C لمدة 60 دقيقة دون اهتزاز يحطم شبكة الكواغولين', en: 'Execute undisturbed 37.0 °C ± 1.0 °C incubation for 60 min to protect fragile coagulin gel formation' },
      { ar: 'قراءة اختبار القلب 180° وتطبيق معايير صلاحية USP <85> (NC سالب و PC موجب) لإصدار القرار النهائي', en: 'Read 180° tube inversions and apply USP <85> control validity (NC −, PC +) for final QC release' },
    ],
  },
  {
    id: 'sterility-membrane-filtration',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'industrial',
    subCategories: ['pharma-qc', 'microbiology'],
    level: 'professional',
    thumbnailKey: 'sterility-filtration',
    techniques: [
      { ar: 'ترشيح غشائي 0.45 µm', en: '0.45 µm Filtration' },
      { ar: 'شطف معادل Fluid A', en: 'Fluid A Rinse' },
      { ar: 'حضن FTM/TSB لـ 14 يوماً', en: '14-Day FTM/TSB' },
    ],
    order: 17,
    title: {
      ar: 'اختبار العقامة الدوائي — الترشيح الغشائي (USP <71> / EP 2.6.1)',
      en: 'Sterility Testing — Membrane Filtration Method (USP <71>)',
    },
    subtitle: {
      ar: 'تعقيم 70% IPA، الترشيح الفراغي عبر 0.45 µm وشطف Fluid A، شطر الغشاء لوسطي FTM وTSB، وقراءة العكارة بعد 14 يوماً',
      en: '70% IPA disinfection, 0.45 µm vacuum filtration & Fluid A rinse, aseptic membrane bisection into FTM/TSB & 14-day turbidity inspection',
    },
    difficulty: 'advanced',
    isFree: true,
    xpReward: 380,
    estimatedMinutes: 7,
    storyCase: {
      ar: 'قبل الإفراج عن دفعة قوارير حقنية معقّمة، يتعيّن على مختبر مراقبة الجودة الميكروبيولوجية الدوائية إجراء اختبار العقامة بالترشيح الغشائي وفق دستور الأدوية USP <71> و EP 2.6.1 للتأكد من خلو المنتج من الجراثيم الهوائية واللاهوائية والفطريات.',
      en: 'Before releasing a sterile parenteral vial batch, Pharmaceutical Microbiology QC must perform Membrane Filtration Sterility Testing per USP <71> and EP 2.6.1 to verify absence of aerobic, anaerobic, and fungal contaminants.',
    },
    scientificBrief: {
      ar: 'عقّم سدادة القارورة بمسحة 70% IPA، رشّح العينة عبر غشاء 0.45 µm بمضخة التفريغ، ثم اشطف الغشاء بمحلول Fluid A لإزالة بقايا المواد المثبّطة. ارفع الغشاء بملقط معقّم واشطره بمقص معقّم إلى نصفين لتلقيح وسط FTM (30–35 °C) ووسط TSB (20–25 °C) لمدة 14 يوماً مع الفحص البصري للعكارة أمام لوحة التباين السوداء/البيضاء.',
      en: 'Swab the vial septum with 70% IPA, vacuum-filter the injectable sample through a 0.45 µm membrane, and neutralize antimicrobial residues with a Fluid A rinse. Aseptically transfer and bisect the membrane with sterile forceps and scissors into FTM (30–35 °C) and TSB (20–25 °C), incubate 14 days, and inspect turbidity against a black/white contrast card.',
    },
    learningObjectives: [
      { ar: 'تنفيذ التحضير المعقّم بـ 70% IPA وشطف Fluid A لمنع النتائج الإيجابية والسلبية الكاذبة', en: 'Execute 70% IPA septum disinfection and Fluid A rinsing to prevent false-positive and false-negative errors' },
      { ar: 'شطر غشاء 0.45 µm وتلقيح وسطي FTM (30–35 °C) وTSB (20–25 °C) بحرارة حضن دستورية دقيقة', en: 'Bisect the 0.45 µm membrane into FTM (30–35 °C) and TSB (20–25 °C) at exact compendial temperatures' },
      { ar: 'تقييم صفاء أو عكارة الأوساط على مدار 14 يوماً مقابل الشاهد السالب وإصدار قرار مطابقة الدفعة وفق USP <71>', en: 'Evaluate 14-day broth clarity and turbidity against the negative control to issue a USP <71> PASS/FAIL verdict' },
    ],
  },
  {
    id: 'water-membrane-filtration',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'industrial',
    subCategories: ['water-environment', 'water-food', 'pharma-qc'],
    level: 'professional',
    thumbnailKey: 'water-membrane-filtration',
    techniques: [
      { ar: 'ترشيح 100 mL عبر 0.45 µm', en: '100 mL / 0.45 µm Filter' },
      { ar: 'وسط R2A (5 أيام)', en: '5-Day R2A Agar' },
      { ar: 'عدّ الشبكة USP <1231>', en: 'USP <1231> Grid Count' },
    ],
    order: 18,
    title: {
      ar: 'الترشيح الغشائي للمياه الدوائية المنقاة ومياه الحقن (PW/WFI — USP <1231>)',
      en: 'Pharmaceutical Water Membrane Filtration (PW/WFI — USP <1231>)',
    },
    subtitle: {
      ar: 'ترشيح 100 mL مياه حقن عبر غشاء 0.45 µm شبكي، نقل بلا فقاعات على R2A، حضن 5 أيام، وعدّ المستعمرات (WFI ≤ 10 CFU/100 mL)',
      en: '100 mL WFI vacuum filtration via 0.45 µm gridded filter, bubble-free R2A rolling, 5-day incubation & USP <1231> colony counting',
    },
    difficulty: 'advanced',
    isFree: true,
    xpReward: 390,
    estimatedMinutes: 6,
    storyCase: {
      ar: 'يطلب قسم مراقبة الجودة الميكروبيولوجية فحص عينة 100 mL من شبكة مياه الحقن (WFI) بالترشيح الغشائي عبر 0.45 µm ووسط R2A وفق USP <1231> و ISO 9308-1 قبل استخدام المياه في التصنيع العقيم.',
      en: 'Pharmaceutical Water QC must test a 100 mL Water for Injection (WFI) loop sample via 0.45 µm membrane filtration and R2A agar per USP <1231> and ISO 9308-1 prior to sterile manufacturing.',
    },
    scientificBrief: {
      ar: 'عقّم حافة القمع الزجاجي، اسكب 100 mL من عينة WFI وشغّل مضخة التفريغ، ثم أطفئ المضخة قبل فتح المشبك. التقط غشاء 0.45 µm الشبكي بملقط مسطّح ودحرجه بنعومة دون فقاعات على وسط R2A، احضنه 5 أيام عند 30–35 °C، وعدّ المستعمرات مقارنة بحد WFI (≤ 10 CFU/100 mL).',
      en: 'Sanitize the funnel rim, pour 100 mL WFI sample and run vacuum filtration, switch the pump OFF before releasing the clamp, roll the 0.45 µm gridded membrane bubble-free onto R2A agar using flat-tip forceps, incubate 5 days at 30–35 °C, and enumerate colonies against the WFI limit (≤ 10 CFU/100 mL).',
    },
    learningObjectives: [
      { ar: 'تنفيذ الترشيح بالتفريغ لحجم 100 mL وإطفاء مضخة التفريغ قبل فتح مشبك القمع لحماية الغشاء', en: 'Execute 100 mL vacuum filtration and switch vacuum OFF prior to releasing the clamp to protect the filter' },
      { ar: 'نقل غشاء 0.45 µm بملقط مسطّح معقّم ودحرجته بدون فقاعات على وسط R2A منخفض المغذيات', en: 'Transfer the 0.45 µm gridded filter with flat-tip forceps using a bubble-free roll onto low-nutrient R2A agar' },
      { ar: 'عدّ المستعمرات على الشبكة بعد حضن 5 أيام عند 30–35 °C وتطبيق حد USP <1231> (WFI ≤ 10 CFU/100 mL)', en: 'Count colonies directly on the gridded membrane after 5-day 30–35 °C incubation and apply USP <1231> WFI limits' },
    ],
  },
  {
    id: 'physics-uv-vis-optics',
    category: 'instruments',
    track: 'pharma-qc',
    discipline: 'physics',
    subCategories: ['analytical-chemistry'],
    level: 'university',
    thumbnailKey: 'bio-physics',
    techniques: [
      { ar: 'قانون بير-لامبرت', en: 'Beer-Lambert Law' },
      { ar: 'المطيافية UV-Vis', en: 'UV-Vis Spectrophotometry' },
      { ar: 'تصفير العينة المرجعية', en: 'Blank Calibration' },
    ],
    order: 11,
    title: {
      ar: 'مطياف الأشعة فوق البنفسجية UV-Vis',
      en: 'UV-Vis Spectrophotometer',
    },
    subtitle: {
      ar: 'مسح الطول الموجي λmax وتصفير الكيوفيت ورسم الخط الخطي للامتصاصية',
      en: 'λmax Wavelength Scan, Cuvette Blanking & Linear Absorbance',
    },
    difficulty: 'intermediate',
    isFree: true,
    comingSoonPreview: true,
    xpReward: 310,
    estimatedMinutes: 6,
    scientificBrief: {
      ar: 'اضبط المطياف الضوئي باستخدام الكيوفيت المرجعي، وحدد الطول الموجي الأعظم للامتصاص، واستنتج التركيز عبر العلاقة الخطية.',
      en: 'Zero the spectrophotometer with a blank cuvette, identify λmax, and verify Beer-Lambert linearity across serial dilutions.',
    },
    learningObjectives: [
      { ar: 'إجراء التصفير المرجعي (Blanking) وتوجيه الكيوفيت الصحيح', en: 'Perform blank calibration with proper cuvette orientation' },
      { ar: 'تحديد الطول الموجي الأعظم λmax للطيف', en: 'Identify peak absorbance wavelength λmax from spectrum' },
      { ar: 'تطبيق قانون A = εlc لحساب التركيز المجهول', en: 'Apply A = εlc to determine unknown molar concentration' },
    ],
  },
  {
    id: 'anatomy-cardiac-ecg',
    category: 'instruments',
    track: 'medical',
    discipline: 'anatomy-physiology',
    subCategories: ['immunology-biochem', 'biochem-immunology', 'clinical-medical'],
    level: 'university',
    thumbnailKey: 'biochem-elisa',
    techniques: [
      { ar: 'تخطيط القلب ECG', en: '12-Lead ECG' },
      { ar: 'الدورة القلبية', en: 'Cardiac Cycle' },
      { ar: 'تفسير موجات P-QRS-T', en: 'P-QRS-T Analysis' },
    ],
    order: 12,
    title: {
      ar: 'فسيولوجيا القلب وتفسير تخطيط ECG',
      en: 'Cardiovascular Physiology & ECG Tracing',
    },
    subtitle: {
      ar: 'توصيل الأقطاب وقياس فترة PR ومعدل النبض واستجابة الجهد',
      en: 'Electrode Placement, PR Interval & Exercise Heart-Rate Response',
    },
    difficulty: 'intermediate',
    isFree: false,
    xpReward: 340,
    estimatedMinutes: 6,
    scientificBrief: {
      ar: 'ضع أقطاب التخطيط الكهربائي في مواضعها التشريحية الدقيقة وحلّل موجات P و QRS و T أثناء الراحة والجهد.',
      en: 'Place surface electrodes anatomically and analyze P-QRS-T intervals at rest and under sympathetic workload.',
    },
    learningObjectives: [
      { ar: 'تحديد مواضع أقطاب تخطيط القلب القياسية', en: 'Position standard ECG limb electrodes accurately' },
      { ar: 'ربط موجات P و QRS و T بالانقباض الأذيني والبطيني', en: 'Map P, QRS, and T waves to atrial/ventricular events' },
      { ar: 'رصد تغير معدل النبض وحجم الضربة أثناء الجهد', en: 'Compare heart rate and cardiac output under exertion' },
    ],
  },
  {
    id: 'troubleshoot-hplc-gc',
    category: 'instruments',
    track: 'pharma-qc',
    discipline: 'instrument-troubleshooting',
    subCategories: ['pharma-qc', 'analytical-chemistry'],
    level: 'professional',
    thumbnailKey: 'analytical-hplc',
    techniques: [
      { ar: 'تشخيص أعطال HPLC', en: 'HPLC Diagnostics' },
      { ar: 'ارتفاع الضغط', en: 'Backpressure Spikes' },
      { ar: 'إزالة فقاعات الهواء', en: 'Pump Purging' },
    ],
    order: 13,
    title: {
      ar: 'تشخيص أعطال جهاز HPLC',
      en: 'HPLC Troubleshooting',
    },
    subtitle: {
      ar: 'عزل انسداد العمود وفقاعات المضخة واستعادة توازن خط الأساس',
      en: 'Isolating Column Clogs, Pump Air Bubbles & Baseline Drift',
    },
    difficulty: 'advanced',
    isFree: false,
    xpReward: 460,
    estimatedMinutes: 7,
    scientificBrief: {
      ar: 'توقف خط تحليل دوائي بسبب تذبذب الضغط وتشوّه القمم؛ افحص المسار الهيدروليكي وأصلح العطل دون إتلاف العمود.',
      en: 'A QC release run halted due to pressure oscillation and peak splitting; isolate the hydraulic fault and restore baseline stability.',
    },
    learningObjectives: [
      { ar: 'تمييز فقاعات المضخة عن انسداد الفلتر أو العمود', en: 'Differentiate pump air bubbles from frit or column clogs' },
      { ar: 'تنفيذ تفريغ صمام التنفيس (Purge Valve) بأمان', en: 'Execute pump purge procedures without column shock' },
      { ar: 'استعادة تناسق القمم وتقليل Tailing Factor', en: 'Restore peak symmetry and reduce tailing factor' },
    ],
  },
  {
    id: 'rapid-biochem-id',
    category: 'tests',
    track: 'microbiology',
    discipline: 'microbiology',
    secondaryDisciplines: ['industrial'],
    subCategories: [
      'microbiology',
      'clinical-medical',
      'pharma-qc',
      'food-dairy',
      'water-food',
    ],
    level: 'university',
    secondaryLevels: ['professional'],
    thumbnailKey: 'rapid-biochem-bench',
    techniques: [
      { ar: 'الكاتالاز (3% H₂O₂)', en: 'Catalase (3% H₂O₂)' },
      { ar: 'الأوكسيداز (شريط TMPD)', en: 'Oxidase (TMPD Strip)' },
      { ar: 'الكوأغيولاز (بلازما الأرانب)', en: 'Slide Coagulase (Plasma)' },
    ],
    order: 19,
    title: {
      ar: 'منضدة الاختبارات الكيميائية الحيوية السريعة — الكاتالاز والأوكسيداز والكوأغيولاز',
      en: 'Rapid Biochemical Identification Bench — Catalase, Oxidase & Coagulase',
    },
    subtitle: {
      ar: 'فحص عزلة بكتيرية مجهولة خلال دقائق بـ 3% H₂O₂ وشريط TMPD وبلازما الأرانب وفق CLSI M35-A2 و USP <1113>',
      en: 'Identify a randomized unknown bacterial isolate in minutes with 3% H₂O₂, TMPD strip & Rabbit Plasma per CLSI M35-A2 / USP <1113>',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 410,
    estimatedMinutes: 6,
    storyCase: {
      ar: 'وصلت عزلة بكتيرية مجهولة من المختبر السريري وضبط الجودة الميكروبيولوجي؛ نفّذ اختبارات الكاتالاز والأوكسيداز والكوأغيولاز السريعة وفق CLSI M35-A2 و USP <1113> للتفريق بين المكورات العنقودية والعقديات والزوائف.',
      en: 'An unknown bacterial isolate arrived from clinical and QC microbiology; execute rapid Catalase, Oxidase, and Slide Coagulase tests per CLSI M35-A2 and USP <1113> to identify the organism.',
    },
    scientificBrief: {
      ar: 'انقل مستعمرة مجهولة بعود خشبي معقّم وأضف 3% H₂O₂ لرصد فوران الأوكسجين (الكاتالاز)، امسح مستعمرة جديدة بعروة بلاستيكية غير معدنية على شريط TMPD مع مؤقّت 10 ثوانٍ (الأوكسيداز)، ثم استحلِب مستعمرة في قطرة بلازما الأرانب وهزّ الشريحة 10 ثوانٍ لرصد التكتّل الحبيبي (الكوأغيولاز) وإصدار التشخيص النهائي.',
      en: 'Transfer an unknown colony with a sterile wooden stick and add 3% H₂O₂ for O₂ effervescence (Catalase), smear a fresh colony with a non-metal plastic loop onto a TMPD strip with a 10 s timer (Oxidase), emulsify a colony in Rabbit Plasma and rock for 10 s to detect clumping (Coagulase), and submit your final organism ID.',
    },
    learningObjectives: [
      { ar: 'تنفيذ اختبار الكاتالاز بـ 3% H₂O₂ وتمييز فوران فقاعات O₂ الفوري عن التفاعل السلبي الصافي', en: 'Perform the 3% H₂O₂ Catalase test and distinguish immediate O₂ effervescence from a clear negative drop' },
      { ar: 'تطبيق اختبار الأوكسيداز بعروة بلاستيكية معقّمة وتجنّب العروة المعدنية المسببة للإيجابية الكاذبة خلال 10 ثوانٍ', en: 'Perform the TMPD Oxidase strip test using a non-metal loop to avoid iron-catalyzed false positives within 10 seconds' },
      { ar: 'إجراء اختبار الكوأغيولاز ببلازما الأرانب وهزّ الشريحة لرصد التكتّل الحبيبي وتطبيق مصفوفة التشخيص السريع', en: 'Execute Slide Coagulase with Rabbit Plasma rocking to detect agglutination and identify S. aureus, S. pyogenes, or P. aeruginosa' },
    ],
  },
  {
    id: 'food-plate-count',
    category: 'tests',
    track: 'food-safety',
    discipline: 'industrial',
    secondaryDisciplines: ['microbiology'],
    subCategories: [
      'food-dairy',
      'water-food',
      'microbiology',
      'pharma-qc',
    ],
    level: 'professional',
    secondaryLevels: ['university'],
    thumbnailKey: 'food-plate-count',
    techniques: [
      { ar: 'التجانس المجدافي 1:10 (ISO 6887)', en: '1:10 Paddle Homogenization' },
      { ar: 'التخفيفات العشرية 10⁻¹→10⁻⁴', en: '10-Fold Serial Dilutions' },
      { ar: 'الصب على PCA وعدّ 30–300 CFU', en: 'PCA Pour-Plate & 30–300 CFU' },
    ],
    order: 20,
    title: {
      ar: 'التجانس والتخفيفات العشرية والتعداد الميكروبي للأغذية (ISO 6887 / ISO 4833-1)',
      en: 'Food Homogenization, Serial Dilution & Plate Count (ISO 6887 / ISO 4833-1)',
    },
    subtitle: {
      ar: 'توزين 25 g ومجانستها في 225 mL BPW ثم تخفيفات عشرية وصب PCA وحساب CFU/g وفق ISO 4833-1 و USP <61>',
      en: 'Aseptic 25 g weighing in 225 mL BPW, 10⁻¹→10⁻⁴ serial dilutions, 45 °C PCA pour-plate & 30–300 CFU/g verdict per ISO 4833-1 / USP <61>',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 430,
    estimatedMinutes: 7,
    storyCase: {
      ar: 'وصلت عينة غذائية من خط الإنتاج إلى مختبر ضبط الجودة؛ حضّر المعلّق الابتدائي 10⁻¹ بالمجانس المجدافي، نفّذ التخفيفات العشرية وصب وسط PCA، ثم احسب CFU/g وأصدر قرار المطابقة مقابل حد 1.0 × 10⁵ CFU/g.',
      en: 'A production food lot arrived at QC microbiology; prepare the 1:10 primary homogenate, run 10-fold serial dilutions with PCA pour-plates, and calculate CFU/g against the ≤ 1.0 × 10⁵ CFU/g limit.',
    },
    scientificBrief: {
      ar: 'صفّر الميزان التحليلي، وزّن 25.0 g من العينة وأضف 225 mL BPW ثم جانِسها 60 ثانية في المجانس المجدافي. أنجز التخفيفات العشرية 10⁻² حتى 10⁻⁴ بأطراف عقيمة جديدة مع الـ Vortex، صبّ آغار PCA (45 °C) ودوّره بشكل 8 واحضنه 72 ساعة عند 30 °C، ثم اختر الطبق الصالح (30–300 CFU) واحسب CFU/g.',
      en: 'Tare the analytical balance, weigh 25.0 g into 225 mL BPW, and blend for 60 s in the paddle homogenizer. Perform 10⁻² to 10⁻⁴ serial dilutions with fresh tips and vortexing, pour 45 °C PCA with figure-8 swirling, incubate 72 h at 30 °C, select the 30–300 CFU plate, and compute CFU/g.',
    },
    learningObjectives: [
      { ar: 'تطبيق تصفير الميزان ونسبة التخفيف الابتدائي 1:10 (25.0 g + 225 mL BPW) وفق ISO 6887-1', en: 'Apply balance taring and exact 1:10 primary homogenization (25.0 g + 225 mL BPW) per ISO 6887-1' },
      { ar: 'تنفيذ التخفيفات العشرية 10⁻¹ إلى 10⁻⁴ بتبديل الأطراف العقيمة لمنع التلوث المرحّل وصب وسط PCA', en: 'Execute 10⁻¹ to 10⁻⁴ serial dilutions with fresh sterile tips to prevent carryover and pour-plate in 45 °C PCA' },
      { ar: 'تمييز الطبق الصالح إحصائياً (30–300 CFU) عن TNTC و TFTC وحساب CFU/g بدقة وفق ISO 4833-1 و USP <61>', en: 'Distinguish valid 30–300 CFU plates from TNTC/TFTC and calculate CFU/g per ISO 4833-1 and USP <61>' },
    ],
  },
  {
    id: 'kirby-bauer-ast',
    category: 'tests',
    track: 'microbiology',
    discipline: 'microbiology',
    secondaryDisciplines: ['industrial'],
    subCategories: ['microbiology', 'clinical-medical', 'pharma-qc'],
    level: 'university',
    secondaryLevels: ['professional'],
    thumbnailKey: 'kirby-bauer-ast',
    techniques: [
      { ar: 'معيار 0.5 McFarland و MHA', en: '0.5 McFarland & MHA' },
      { ar: 'أقراص ≥ 24 مم (CLSI M02)', en: '≥ 24 mm Disc Spacing' },
      { ar: 'مسطرة مم و S/I/R (CLSI M100)', en: 'Zone Ruler & S/I/R' },
    ],
    order: 21,
    title: {
      ar: 'اختبار حساسية المضادات الحيوية — طريقة انتشار الأقراص (كيربي-باور CLSI M02 / M100)',
      en: 'Antibiotic Susceptibility Testing — Kirby-Bauer Disk Diffusion (CLSI M02 / M100)',
    },
    subtitle: {
      ar: 'تخطيط طبقة بكتيرية بـ 0.5 McFarland عبر 3 تمريرات 60°، توزيع الأقراص بتباعد ≥ 24 مم، حضن 35 °C، وقياس هالات التثبيط لتصنيف S / I / R',
      en: '0.5 McFarland 3-pass 60° lawn streaking on MHA, sterile forceps disc placement (≥ 24 mm), 35 °C incubation & millimeter ruler S / I / R classification',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 420,
    estimatedMinutes: 7,
    storyCase: {
      ar: 'عُزلت سلالة سريرية من بكتيريا E. coli من مريض مصاب بعدوى بكتيرية حادة؛ يطلب المختبر الميكروبيولوجي إجراء اختبار كيربي-باور لانتشار الأقراص وفق معايير CLSI M02 و M100 لاختيار المضاد الحيوي الأنسب للعلاج.',
      en: 'A clinical E. coli isolate was recovered from a patient with an acute bacterial infection; run Kirby-Bauer Disk Diffusion AST per CLSI M02 / M100 to identify the optimal targeted antibiotic therapy.',
    },
    scientificBrief: {
      ar: 'اغمس المسحة العقيمة في معلّق 0.5 McFarland واعصرها على جدار الأنبوب الداخلي، خطّط طبق مولر-هنتون (MHA) عبر 3 تمريرات مع تدوير الطبق 60° في كل مرة، ضع الأقراص الأربعة (AMP 10، CIP 5، GEN 10، CRO 30) بالملقط بتباعد ≥ 24 مم و ≥ 15 مم عن الحافة وثبّتها بلطف، احضن الطبق 18 ساعة عند 35 °C، ثم قِس كل هالة تثبيط بالمسطرة المليمترية وصنّفها (S / I / R).',
      en: 'Dip the sterile swab in 0.5 McFarland suspension and express excess broth on the inner tube wall, streak a confluent lawn on Mueller-Hinton Agar (MHA) in 3 passes rotating 60° each pass, place AMP 10, CIP 5, GEN 10, and CRO 30 with sterile forceps (≥ 24 mm spacing, ≥ 15 mm rim) and press flat, incubate 18 h at 35 °C, then measure zones with the millimeter ruler and classify S / I / R.',
    },
    learningObjectives: [
      { ar: 'تطبيق معيار العكارة 0.5 McFarland وعصر المسحة وتخطيط الطبقة البكتيرية عبر 3 زوايا 60° على وسط MHA', en: 'Apply the 0.5 McFarland standard, tube-wall swab squeezing, and 3-pass 60° lawn streaking on 4 mm MHA' },
      { ar: 'احترام مسافات توزيع أقراص المضادات الحيوية (≥ 24 مم بين المراكز و ≥ 15 مم عن الحافة) وتثبيتها بلطف قبل حضن 35 °C', en: 'Enforce CLSI M02 disc spacing (≥ 24 mm center-to-center, ≥ 15 mm from rim) and flat agar seating before 35 °C incubation' },
      { ar: 'قياس أقطار هالات التثبيط بدقة ±1 مم باستخدام المسطرة المليمترية وتفسير النتائج (S / I / R) وفق CLSI M100', en: 'Measure inhibition zone diameters within ±1 mm using a millimeter ruler and classify S / I / R per CLSI M100 breakpoints' },
    ],
  },
  {
    id: 'usp81-well-diffusion',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'industrial',
    secondaryDisciplines: ['microbiology'],
    subCategories: ['pharma-qc', 'microbiology'],
    level: 'professional',
    secondaryLevels: ['university'],
    thumbnailKey: 'usp81-well-diffusion',
    techniques: [
      { ar: 'حفر آبار Ø 8 مم (2+2)', en: 'Ø 8 mm Wells (2+2)' },
      { ar: 'ماصة 100 µL وحضن مستوٍ', en: '100 µL Dosing & Flat Incubation' },
      { ar: 'معادلة 2+2 و % الفعالية', en: '2+2 Parallel-Line % Potency' },
    ],
    order: 22,
    title: {
      ar: 'المعايرة الميكروبيولوجية للمضادات الحيوية والفطرية — آبار الآغار (Ph. Eur. 2.7.2 / USP <81>)',
      en: 'Microbiological Assay of Antibiotics & Antifungals — Agar Wells (Ph. Eur. 2.7.2 / USP <81>)',
    },
    subtitle: {
      ar: 'وزن مصحّح للفعالية/الرطوبة، توزيع متوازن 2+2 (S1, S2, U1, U2 · 100 µL)، حضن مستوٍ، قياس بدقة 0.1 mm، وحساب الفعالية',
      en: 'RS-corrected weighing, balanced 2+2 (S1, S2, U1, U2 · 100 µL) dosing, flat upright incubation, 0.1 mm zone reads & % potency',
    },
    difficulty: 'advanced',
    isFree: true,
    xpReward: 460,
    estimatedMinutes: 8,
    storyCase: {
      ar: 'وصلت دُفعة إنتاج دوائي جديدة إلى مختبر ضبط الجودة؛ اختر مسار المعايرة (جنتاميسين أو نيستاتين) ونفّذ مقايسة آبار الآغار 2+2 (المعتمدة في Ph. Eur. 2.7.2؛ بينما يعتمد USP <81> رسمياً على الأسطوانات).',
      en: 'A freshly manufactured pharmaceutical batch arrived at QC microbiology; run the balanced 2+2 agar-well assay (Ph. Eur. 2.7.2; note USP <81> formally uses cylinders) to verify potency.',
    },
    scientificBrief: {
      ar: 'برّد الآغار المطعّم إلى 48–50 °C واحفر 4 آبار متناظرة (Ø 8 مم)، ثم املأ كل بئر بـ 100 µL من القياسي (S1: 10، S2: 20 µg/mL) والعينة (U1: 10، U2: 20 µg/mL مصرحاً، R = 2) مع تبديل الطرف العقيم، احضن الطبق مسطّحاً مستوياً (غير مقلوب)، قِس الأقطار بدقة 0.1 mm، وطبّق معادلة الخطوط المتوازية 2+2 لإصدار حكم PASS أو OOS FAIL.',
      en: 'Cool seeded agar to 48–50 °C and punch 4 diagonal Ø 8 mm wells, load 100 µL of standards (S1: 10, S2: 20 µg/mL) and sample (U1: 10, U2: 20 µg/mL labeled, R = 2) swapping sterile tips, incubate flat upright (non-inverted), measure zones to 0.1 mm, and apply the 2+2 parallel-line equation for PASS or OOS FAIL.',
    },
    learningObjectives: [
      { ar: 'تحضير المحلول الأم بتصحيح الفعالية المعتمدة ومحتوى الرطوبة (LOD) للمعيار المرجعي وحفر آبار Ø 8 مم بتباعد دستوري', en: 'Correct RS mass for certified potency & moisture (LOD), prepare stock solution, and punch properly spaced Ø 8 mm wells' },
      { ar: 'توزيع محاليل 2+2 (100 µL) مع تبديل الأطراف المعقمة وحضن الطبق مسطّحاً مستوياً (Upright) لمنع انسكاب الآبار', en: 'Dose 2+2 wells (100 µL) with fresh sterile tips and incubate strictly flat upright to prevent liquid-well spills' },
      { ar: 'قياس الهالات بدقة 0.1 mm وتطبيق معادلة الخطوط المتوازية 2+2 (Ph. Eur. 2.7.2) مع التمييز عن أسطوانات USP <81>', en: 'Measure zones to 0.1 mm, compute % Potency via Ph. Eur. 2.7.2 2+2 equations, and distinguish wells from USP <81> cylinders' },
    ],
  },
  {
    id: 'imvic-tsi-id',
    category: 'tests',
    track: 'microbiology',
    discipline: 'microbiology',
    secondaryDisciplines: ['industrial'],
    subCategories: ['microbiology', 'pharma-qc', 'food-dairy', 'clinical-medical'],
    level: 'university',
    secondaryLevels: ['professional'],
    thumbnailKey: 'imvic-tsi-id',
    techniques: [
      { ar: 'التعقيم باللهب ووخز TSI', en: 'Flame Loop & TSI Stab-Streak' },
      { ar: "كواشف Kovac's و MR و Barritt's", en: "Kovac's, MR & Barritt's A/B" },
      { ar: 'سلسلة IMViC + TSI (USP <62>)', en: 'IMViC + TSI ID (USP <62>)' },
    ],
    order: 23,
    title: {
      ar: 'التعريف الكيميائي الحيوي للأمعائيات — سلسلة IMViC ووسط TSI ثلاثي السكر (USP <62> / ISO 21528)',
      en: 'Enterobacteriaceae Biochemical Identification — IMViC Series & TSI Agar (USP <62> / ISO 21528)',
    },
    subtitle: {
      ar: 'تلقيح 5 أنابيب بالتعقيم الحراري ووخز ومسح TSI، تقطير كواشف Kovac’s و MR و Barritt’s A→B مع تهوية VP، وتشخيص E. coli أو Salmonella أو E. aerogenes',
      en: 'Aseptic 5-tube inoculation & TSI stab-and-streak, Kovac’s / MR / Barritt’s A→B reagent dosing with VP aeration, and E. coli / Salmonella / E. aerogenes ID',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 440,
    estimatedMinutes: 8,
    storyCase: {
      ar: 'عُزلت عصيّات سالبة لغرام مجهولة من فحص ضبط الجودة الميكروبيولوجي؛ نفّذ سلسلة IMViC ووسط TSI ثلاثي السكر وفق USP <62> و ISO 21528 و FDA BAM للتفريق الدقيق بين E. coli و Salmonella enterica و Enterobacter aerogenes.',
      en: 'An unknown Gram-negative enteric rod was isolated during QC screening; run the IMViC battery and Triple Sugar Iron (TSI) agar per USP <62>, ISO 21528, and FDA BAM to distinguish E. coli, Salmonella enterica, and Enterobacter aerogenes.',
    },
    scientificBrief: {
      ar: 'أشعل موقد بنزن وعقّم العروة والإبرة باللهب ثم برّدهما هوائياً، لقّح أنابيب المرق (Tryptone و MR و VP) بالعروة، وامسح سطح Simmons Citrate بالإبرة دون وخز القعر، واغرز قعر TSI وامسح سطحه المائل، ثم احضن الحامل عند 35–37 °C لمدة 18–24 h. أضف كواشف Kovac’s و Methyl Red و Barritt’s A ثم B مع رجّ VP للتهوية، وافحص كل أنبوب بالتكبير ثم قارن نمطك بمفتاح الاستنتاج المرجعي في LabPad قبل إرسال التشخيص.',
      en: 'Ignite the Bunsen burner, flame and air-cool the loop and needle, inoculate Tryptone, MR, and VP broths with the loop, fishtail-streak Simmons Citrate slant only, stab-and-streak TSI agar, and incubate at 35–37 °C for 18–24 h. Dispense Kovac’s, Methyl Red, and Barritt’s A strictly before B with physical VP shaking, inspect every tube magnified, and compare your recorded IMViC + TSI pattern against the LabPad elimination key before submitting.',
    },
    learningObjectives: [
      { ar: 'تطبيق تقنية التعقيم باللهب والتبريد الهوائي، وتمييز مسحة Citrate الهوائية عن وخز ومسح وسط TSI المزدوج', en: 'Master flame sterilization, air cooling, aerobic Citrate slant streaking, and deep TSI butt stab plus fishtail slant streaking' },
      { ar: 'تنفيذ إضافة كواشف Kovac’s و Methyl Red و Barritt’s A قبل B بالترتيب الصارم مع تهوية أنبوب VP بالرجّ الفيزيائي', en: 'Execute Kovac’s, Methyl Red, and strict Barritt’s A-before-B dosing followed by physical VP tube aeration shaking' },
      { ar: 'قراءة إشارات IMViC وتفاعلات TSI (A/A، K/A، K/K، الغاز، وراسب FeS الأسود كقعر حمضي A) ومطابقتها مع مفتاح الاستنتاج في LabPad قبل التسليم', en: 'Interpret IMViC signs and TSI reactions (A/A, K/A, K/K, Gas, black FeS = acid A butt) and cross-check the LabPad elimination key before submitting' },
    ],
  },
  {
    id: 'ziehl-neelsen-afb',
    category: 'tests',
    track: 'microbiology',
    discipline: 'microbiology',
    secondaryDisciplines: ['industrial'],
    subCategories: ['microbiology', 'clinical-medical', 'pharma-qc'],
    level: 'university',
    secondaryLevels: ['professional'],
    thumbnailKey: 'ziehl-neelsen-afb',
    techniques: [
      { ar: 'التثبيت باللهب والتسخين اللطيف', en: 'Flame Fix & Hot Steaming' },
      { ar: 'كاربول فوكسين وحمض–كحول 3%', en: 'Carbol Fuchsin & 3% Acid-Alcohol' },
      { ar: 'مجهر زيتي 100× وتصنيف WHO', en: '100× Oil Microscopy & WHO Grade' },
    ],
    order: 24,
    title: {
      ar: 'صبغة تسيل–نيلسن للعصيات المقاومة للحمض — Ziehl-Neelsen AFB (WHO / CLSI M48)',
      en: 'Ziehl-Neelsen Acid-Fast Staining — AFB Microscopy (WHO / CLSI M48)',
    },
    subtitle: {
      ar: 'فرد مسحة البلغم وتثبيتها باللهب، التلوين الساخن بكاربول فوكسين (60–70°م دون غليان)، إزالة اللون بحمض–كحول 3%، التلوين المضاد، والفحص بالعدسة الزيتية 100× وتصنيف WHO',
      en: 'Sputum smear & 3-pass flame fixation, gentle hot Carbol Fuchsin steaming (60–70 °C), 3% Acid-Alcohol decolorization, Methylene Blue counterstain, and 100× oil WHO grading',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 450,
    estimatedMinutes: 8,
    storyCase: {
      ar: 'وصلت عينة بلغم سريرية إلى مختبر الأحياء الدقيقة التشخيصي للاشتباه بالسل الرئوي؛ نفّذ بروتوكول صبغة تسيل–نيلسن الساخنة وفق WHO و CLSI M48 وحدّد وجود العصيات المقاومة للحمض ودرجة الكثافة بدقة.',
      en: 'A clinical sputum specimen arrived at the diagnostic microbiology lab for suspected pulmonary tuberculosis; execute the hot Ziehl-Neelsen protocol per WHO / CLSI M48 to detect Acid-Fast Bacilli and assign the exact WHO smear grade.',
    },
    scientificBrief: {
      ar: 'التقط الجزء القيحي بالحلقة العقيمة وافرده بمسحة بيضاوية (2 × 1 سم)، ثبّت الشريحة بـ 3 تمريرات فوق اللهب دون احتراق، اغمرها بصبغة كاربول فوكسين 1% ومرّر اللهب اليدوي بلطف أسفلها للتبخير عند 60–70°م دون غليان، أزِل اللون بـ 3% حمض–كحول (15–30 ث) ولوّن بأزرق الميثيلين، ثم افحص بالعدسة الزيتية 100× وسجّل تصنيف WHO / IUATLD.',
      en: 'Spread a 2 × 1 cm oval sputum smear with a sterile loop, heat-fix with 3 smooth flame passes, flood with 1% Carbol Fuchsin and sweep the handheld flame underneath for gentle steaming (60–70 °C without boiling), decolorize with 3% Acid-Alcohol (15–30 s), counterstain with 0.3% Methylene Blue, and inspect under 100× oil immersion to issue the WHO / IUATLD smear grade.',
    },
    learningObjectives: [
      { ar: 'تحضير مسحة بلغم متجانسة وتثبيتها حرارياً بـ 3 تمريرات سلسة عبر اللهب دون إحراق الخلايا', en: 'Prepare an even 2 × 1 cm oval sputum smear and heat-fix with 3 smooth flame passes without scorching' },
      { ar: 'إتقان التسخين اللطيف لصبغة كاربول فوكسين (60–70°م) لتليين أحماض الميكوليك دون غليان، وإزالة اللون بدقة في نافذة 15–30 ثانية', en: 'Master gentle hot Carbol Fuchsin steaming (60–70 °C) to penetrate mycolic acids without boiling, plus timed 15–30 s 3% Acid-Alcohol decolorization' },
      { ar: 'استخدام زيت الغمر والضابط الدقيق عند 100× لتمييز العصيات القرمزية المسبحية عن الخلفية الزرقاء وإصدار درجة WHO / IUATLD الصحيحة', en: 'Operate 100× oil-immersion focusing and field scanning to identify beaded magenta AFB against blue flora and grade accurately per WHO / IUATLD' },
    ],
  },
  {
    id: 'growth-promotion-test',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'industrial',
    secondaryDisciplines: ['microbiology'],
    subCategories: ['pharma-qc', 'microbiology'],
    level: 'professional',
    secondaryLevels: ['university'],
    thumbnailKey: 'growth-promotion-test',
    techniques: [
      { ar: 'تلقيح ≤ 100 CFU ونشر بناشر L', en: '≤ 100 CFU Inoculation & L-Spreader' },
      { ar: 'عدّاد كيبيك المكبّر والشاهد السالب', en: 'Quebec Counter & Neg Control' },
      { ar: 'نسبة الاسترداد (50%–200%) وقرار الدفعة', en: '50%–200% Recovery & QC Release' },
    ],
    order: 25,
    title: {
      ar: 'اختبار إنماء الأوساط الغذائية — Growth Promotion Test (GPT · USP <61> / ISO 11133)',
      en: 'Growth Promotion Test of Culture Media — GPT (USP <61> / USP <71> / ISO 11133)',
    },
    subtitle: {
      ar: 'تأهيل دفعات أوساط TSA و SDA الجديدة بلقاح معياري (≤ 100 CFU / 0.1 mL) من سلالات ATCC المرجعية، النشر بالناشر المعقّم، العدّ على عدّاد كيبيك، والتحقق من استرداد 50%–200% وعقامة الشاهد السالب',
      en: 'Qualify new TSA & SDA media lots with ≤ 100 CFU / 0.1 mL ATCC challenge strains, sterile L-spreader distribution, Quebec colony counting, 50%–200% recovery math, and 0 CFU negative control verification',
    },
    difficulty: 'advanced',
    isFree: true,
    xpReward: 480,
    estimatedMinutes: 8,
    storyCase: {
      ar: 'وصلت دفعة جديدة من أوساط TSA أو SDA إلى مختبر مراقبة الجودة الدوائية قبل استخدامها في فحوصات USP <61> و USP <71>؛ نفّذ اختبار إنماء الأوساط (GPT) وقارنها بالدفعة المرجعية المعتمدة والشاهد السالب لاتخاذ قرار الإفراج أو الرفض.',
      en: 'A freshly autoclaved TSA or SDA media batch arrived at Pharmaceutical QC prior to USP <61> / <71> testing; run the Growth Promotion Test against an approved reference lot and negative control to release or reject the batch.',
    },
    scientificBrief: {
      ar: 'اختر مسار TSA (S. aureus ATCC 6538 عند 30–35°م) أو SDA (C. albicans ATCC 10231 عند 20–25°م)، لقّح الدفعة الجديدة والمرجعية بـ 0.1 mL (≤ 100 CFU) بأقماع معقّمة منفصلة دون لمس الشاهد السالب، انشر اللقاح بناشر L معقّم واحضن الأطباق الثلاثة، ثم عدّ المستعمرات على عدّاد كيبيك واحسب نسبة الاسترداد للتحقق من مجال 50%–200% وعقامة الشاهد السالب (0 CFU).',
      en: 'Select TSA (S. aureus ATCC 6538 at 30–35 °C) or SDA (C. albicans ATCC 10231 at 20–25 °C), pipette 0.1 mL (≤ 100 CFU) onto Test and Control plates with fresh sterile tips while keeping Negative Control uninoculated, spread with sterile L-spreaders, incubate all 3 plates, tally on the Quebec Colony Counter, and verify 50%–200% recovery plus 0 CFU sterility to issue the QC verdict.',
    },
    learningObjectives: [
      { ar: 'تنفيذ تقنية التلقيح الدقيق بحجم 0.1 mL (≤ 100 CFU) وتبديل الأقماع والنشر الدائري المتجانس بناشر L مع حماية الشاهد السالب', en: 'Perform aseptic 0.1 mL (≤ 100 CFU) pipetting with fresh tip discipline, uniform circular L-spreading, and strict protection of the uninoculated Negative Control' },
      { ar: 'استخدام عدّاد كيبيك المكبّر بالحقل المظلم لعدّ مستعمرات الدفعة الجديدة والمرجعية وفحص الشاهد السالب بصرياً', en: 'Operate the dark-field Quebec Colony Counter to tally Test and Control batches and visually verify Negative Control sterility' },
      { ar: 'تطبيق معادلة نسبة الاسترداد الرسمية USP <61> (50%–200%) وإصدار قرار الإفراج (PASS) أو الرفض (FAIL) عند انخفاض الاسترداد أو التلوث', en: 'Apply the official USP <61> / ISO 11133 % Recovery formula (50%–200%) and decide Batch Release (PASS) vs Rejection (FAIL) when recovery fails or contamination appears' },
    ],
  },
  {
    id: 'antimicrobial-effectiveness-test',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'industrial',
    secondaryDisciplines: ['microbiology'],
    subCategories: ['pharma-qc', 'microbiology'],
    level: 'professional',
    secondaryLevels: ['university'],
    thumbnailKey: 'antimicrobial-effectiveness-test',
    techniques: [
      { ar: 'تلقيح تحدٍّ ≤ 1% (10⁵–10⁶ CFU/mL)', en: '≤ 1% Challenge Inoculum (10⁵–10⁶)' },
      { ar: 'معادلة المادة الحافظة بمرق D/E Broth', en: 'D/E Broth Neutralization (28d)' },
      { ar: 'منحنى الاختزال اللوغاريتمي USP <51>', en: 'Log₁₀ Reduction & USP <51> Verdict' },
    ],
    order: 26,
    title: {
      ar: 'اختبار فعالية المواد الحافظة الدوائية — Antimicrobial Effectiveness Testing (AET · USP <51>)',
      en: 'Antimicrobial Effectiveness Testing — Preservative Efficacy (AET · USP <51>)',
    },
    subtitle: {
      ar: 'اختبار تحدٍّ لـ 28 يوماً على القطرات العينية (الفئة 1) والشراب الفموي (الفئة 3) بـ 5 سلالات ATCC، معادلة المادة الحافظة في مرق D/E Broth قبل الزرع، وحساب الاختزال اللوغاريتمي (Log₁₀ Reduction)',
      en: '28-day USP <51> challenge test for Category 1 Ophthalmic Drops & Category 3 Oral Syrups across 5 ATCC strains, mandatory D/E Broth preservative neutralization, and Log₁₀ Reduction evaluation',
    },
    difficulty: 'advanced',
    isFree: true,
    xpReward: 500,
    estimatedMinutes: 9,
    storyCase: {
      ar: 'قبل اعتماد تركيبة قطرة عينية متعددة الجرعات أو شراب فموي دوائي، يتعيّن على مختبر مراقبة الجودة الدوائية إثبات كفاءة النظام الحافظ على مدار 28 يوماً وفق دستور الأدوية USP <51> ضد السلالات الخمس المرجعية.',
      en: 'Before releasing a multi-dose ophthalmic drop or oral syrup formulation, Pharmaceutical QC must prove its preservative system maintains antimicrobial efficacy over 28 days per USP <51> against the 5 compendial ATCC strains.',
    },
    scientificBrief: {
      ar: 'اختر فئة المستحضر (الفئة 1: قطرة عينية أو الفئة 3: شراب فموي)، لقّح عبوتي المنتج (20 mL) بحجم 0.1 mL (≤ 1%) من سلالتي P. aeruginosa ATCC 9027 و C. albicans ATCC 10231 بأقماع منفصلة ثم رجّ العبوتين للمجانسة. على مدار 28 يوماً (الأيام 0 و7 و14 و28 عند 20–25°م)، اسحب 1.0 mL وعادِل المادة الحافظة في مرق D/E Broth بالتحريك الدائري قبل الزرع على أطباق TSA/SDA، ثم حلّل منحنى البقاء واحسب الاختزال اللوغاريتمي لإصدار قرار USP <51>.',
      en: 'Choose Category 1 (Ophthalmic Drops) or Category 3 (Oral Syrup), challenge two 20 mL product bottles with 0.1 mL (≤ 1% inoculum volume) of P. aeruginosa ATCC 9027 and C. albicans ATCC 10231 using fresh tips, and shake to homogenize. Across Days 0, 7, 14, and 28 at 20–25 °C, transfer 1.0 mL into D/E Neutralizing Broth and swirl before plating onto TSA/SDA agar, then evaluate Log₁₀ reduction and No Increase (NI) rules to issue the USP <51> verdict.',
    },
    learningObjectives: [
      { ar: 'تطبيق قاعدة حجم اللقاح الدستورية (≤ 1% من حجم المنتج) للوصول إلى تركيز تحدٍّ 10⁵–10⁶ CFU/mL دون تخفيف المادة الحافظة', en: 'Apply the USP <51> ≤ 1% inoculum volume limit to achieve 10⁵–10⁶ CFU/mL challenge without diluting the preservative' },
      { ar: 'تنفيذ معادلة المادة الحافظة في مرق D/E Neutralizing Broth قبل الزرع على الآغار لمنع النتائج السلبية الكاذبة الناتجة عن ترحيل المادة الحافظة', en: 'Execute mandatory D/E Neutralizing Broth transfer and swirling prior to agar plating to prevent preservative carryover false-negatives' },
      { ar: 'تحليل منحنيات البقاء على مدار 28 يوماً وحساب الاختزال اللوغاريتمي Log₁₀(N₀) − Log₁₀(Nₜ) وتطبيق شرط عدم الزيادة (NI ≤ +0.5 log₁₀) وفق USP <51>', en: 'Analyze 28-day survival curves, calculate Log₁₀(N₀) − Log₁₀(Nₜ) reduction, and apply Category 1/3 NI (≤ +0.5 log₁₀) acceptance criteria' },
    ],
  },
  {
    id: 'mpn-coliform-detection',
    category: 'tests',
    track: 'food-safety',
    discipline: 'industrial',
    secondaryDisciplines: ['microbiology'],
    subCategories: ['food-dairy', 'water-food', 'water-environment', 'microbiology'],
    level: 'professional',
    secondaryLevels: ['university'],
    thumbnailKey: 'mpn-coliform-detection',
    techniques: [
      { ar: 'تخفيف 3×3 و LST (2× / 1×)', en: '3×3 Serial Dilution & LST' },
      { ar: 'فحص غاز درهام ≥ 10%', en: 'Durham Tube Gas ≥ 10%' },
      { ar: 'تأكيد BGLB 2% وجدول MPN', en: 'BGLB 2% & MPN Index' },
    ],
    order: 27,
    title: {
      ar: 'كشف القولونيات بطريقة العدد الأكثر احتمالاً — تخفيف 3×3 وأنابيب درهام (MPN · ISO 4831 / APHA 9221)',
      en: 'Most Probable Number (MPN) Coliform Detection — 3×3 Serial Dilution & Durham Tubes (ISO 4831 / APHA 9221)',
    },
    subtitle: {
      ar: 'تخفيف 3×3 لمياه الشرب (APHA 9221) والحليب المبستر (ISO 4831 / FDA BAM)، طرد فقاعة درهام المسبقة، التأكيد المعقّم باللهب في مرق BGLB 2%، وحساب دليل MPN مع فاصل الثقة 95%',
      en: '3×3 serial dilution for Potable Water (APHA 9221) & Pasteurized Milk (ISO 4831 / FDA BAM), pre-existing Durham bubble expulsion, flame-sterilized BGLB 2% confirmation & official 3-tube MPN table lookup',
    },
    difficulty: 'advanced',
    isFree: true,
    xpReward: 520,
    estimatedMinutes: 9,
    storyCase: {
      ar: 'وردت عينة مياه شرب أو حليب مبستر إلى مختبر مراقبة جودة المياه والأغذية؛ نفّذ اختبار العدد الأكثر احتمالاً (MPN 3×3) في مرق LST مع أنابيب درهام ثم أكّد الأنابيب الموجبة في BGLB 2% لاستبعاد الغاز الكاذب وإصدار قرار المطابقة.',
      en: 'A potable water or pasteurized dairy sample arrived at Food & Water QC; run the 3×3 MPN assay in LST broth with inverted Durham tubes, confirm gas-positive tubes in selective BGLB 2% to eliminate Gram-positive false positives, and issue a compliance verdict.',
    },
    scientificBrief: {
      ar: 'اختر مسار العينة (مياه الشرب APHA 9221 أو الحليب المبستر ISO 4831)، اطرد الفقاعة المسبقة من أنبوب درهام قبل التلقيح، لقّح 3 مجموعات تخفيف × 3 مكررات بأقماع معقّمة منفصلة مع الالتزام بوسط 2× LST لعينة 10 mL، ثم احضن عند 35°م. افحص كل أنبوب بعدسة التكبير، عقّم العروة بلهب بنزن وانقل الأنابيب الموجبة للغاز إلى مرق BGLB 2% الأخضر، ثم استخرج الرمز الثلاثي وقيمة MPN وفاصل الثقة 95% لإصدار قرار PASS أو FAIL.',
      en: 'Select Potable Water (APHA 9221) or Pasteurized Milk (ISO 4831 / FDA BAM), expel the pre-existing Durham tube air bubble, inoculate 3 dilution sets × 3 replicates with fresh tips honoring the 2× LST double-strength rule for 10 mL water, and incubate at 35 °C. Inspect Durham gas (≥ 10%) under the tiltable lens, flame-sterilize the loop to transfer Presumptive+ tubes into emerald BGLB 2%, then read the confirmed 3-digit code against the official FDA BAM / APHA table to issue PASS or FAIL.',
    },
    learningObjectives: [
      { ar: 'تطبيق قاعدة طرد فقاعات الهواء المسبقة من أنابيب درهام المقلوبة واستخدام مرق 2× LST لحجم 10 mL ماء لمنع التخفيف المفرط للوسط', en: 'Enforce pre-inoculation Durham air-bubble expulsion and 2× Double-Strength LST broth for 10 mL potable water aliquots' },
      { ar: 'التمييز البصري بين العكارة وحدها وبين العكارة المصحوبة بغاز ≥ 10% داخل أنبوب درهام، وإجراء النقل المعقّم باللهب إلى مرق BGLB 2%', en: 'Differentiate turbidity-only negatives from ≥ 10% trapped Durham gas positives and perform flame-sterilized BGLB 2% confirmation' },
      { ar: 'استخراج الرمز الثلاثي المؤكَّد بعد تثبيط النتائج الكاذبة في BGLB 2% وحساب دليل MPN وفاصل الثقة 95% وفق ISO 4831 و APHA 9221', en: 'Derive the confirmed 3-digit BGLB code after excluding false-positive Gram-positive gas producers and determine the MPN Index & 95% CI' },
    ],
  },
  {
    id: 'surface-hygiene-swabbing',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'industrial',
    secondaryDisciplines: ['microbiology'],
    subCategories: ['pharma-qc', 'food-dairy', 'water-food', 'microbiology'],
    level: 'professional',
    secondaryLevels: ['university'],
    thumbnailKey: 'surface-hygiene-swabbing',
    techniques: [
      { ar: 'إطار 10×10 سم ومسح ثلاثي الاتجاهات', en: '10×10 cm Frame & 3-Pass Swab' },
      { ar: 'صمام ATP وجهاز Luminometer (RLU)', en: 'ATP Snap-Valve & Luminometer' },
      { ar: 'مرق تعادل D/E وحساب CFU/100 cm²', en: 'D/E Neutralizer & CFU/100 cm²' },
    ],
    order: 28,
    title: {
      ar: 'مسح نظافة أسطح خطوط الإنتاج — التوهّج الحيوي ATP والزرع السطحي (ISO 18593)',
      en: 'Production Line Surface Hygiene Swabbing — ISO 18593 & ATP Bioluminescence',
    },
    subtitle: {
      ar: 'تحديد مساحة 10×10 سم على أسطح الفولاذ 316L/304، المسح المتقاطع ثلاثي الاتجاهات، التحقق الفوري بجهاز ATP (15 ثانية / RLU) أو الزرع بمرق التعادل D/E وحساب CFU/100 cm² وقرار CAPA',
      en: '10×10 cm template placement on 316L/304 stainless steel, 3-pass ISO 18593 cross-hatch swabbing, instant 15 s ATP Luminometer (RLU) or D/E neutralized culture (CFU/100 cm²), and line-release CAPA',
    },
    difficulty: 'advanced',
    isFree: true,
    xpReward: 540,
    estimatedMinutes: 9,
    storyCase: {
      ar: 'انتهت دورة التنظيف والتعقيم (CIP) على خط إنتاج دوائي (فولاذ 316L) أو خط ألبان وأغذية (فولاذ 304)؛ تحقّق ميدانياً من نظافة السطح باستخدام إطار 10×10 سم واختر بين قياس ATP الفوري أو الزرع الكمي ISO 18593 لإصدار قرار الإفراج عن الخط أو إيقافه.',
      en: 'A CIP cleaning cycle just finished on a Pharmaceutical GMP (316L) or Food/Dairy HACCP (304) production line; verify surface hygiene using a 10×10 cm template and either Instant ATP Bioluminescence or ISO 18593 Culture before clearing the line for startup.',
    },
    scientificBrief: {
      ar: 'اختر القطاع (دوائي GMP أو أغذية HACCP) وطريقة التحقق (ATP أو ISO 18593). ثبّت إطار 10×10 سم (100 cm²) وامسح بثلاثة مسارات متقاطعة (أفقي ← عمودي ← قطري) بزاوية 30°. في مسار ATP اكسر صمام Luciferin–Luciferase واعصره ورجّه 5 ثوانٍ ثم قِس RLU خلال 15 ثانية؛ وفي مسار الزرع فرّغ المسحة في 10 mL مرق تعادل D/E لإبطال المطهرات، ازرع 1.0 mL بالناشر المعقّم، عدّ المستعمرات بالحقل المظلم، واحسب CFU/100 cm² لإصدار قرار CAPA.',
      en: 'Select Industry (Pharma GMP 316L or Food HACCP 304) and Method (Instant ATP or ISO 18593 Culture). Seat the 10×10 cm (100 cm²) template and scrub in 3 directional passes (Horizontal → Vertical → Diagonal) at 30°. For ATP, snap the Luciferin–Luciferase valve, squeeze, shake 5 s, and read RLU in 15 s; for Culture, elute into 10 mL D/E/Letheen neutralizer, spread 1.0 mL on TSA/PCA, tally on the Dark-Field Counter, and compute CFU/100 cm² for your CAPA decision.',
    },
    learningObjectives: [
      { ar: 'إتقان تثبيت إطار 10×10 سم (100 cm²) والمسح الثلاثي المتقاطع بزاوية 30° وفق ISO 18593 مع منع تجاوز الحدود', en: 'Master sterile 10×10 cm (100 cm²) template seating and 3-pass cross-hatch swabbing at 30° per ISO 18593 without straying outside bounds' },
      { ar: 'تشغيل مسحة صمام الكسر (Snap-Valve) وجهاز ATP Luminometer لقراءة RLU خلال 15 ثانية، ومقارنتها بالزرع الميكروبي في مرق التعادل D/E / Letheen', en: 'Operate an ATP Snap-Valve swab and Handheld Luminometer for 15 s RLU readouts, and contrast with D/E / Letheen neutralized culture plating' },
      { ar: 'تطبيق معادلة ISO 18593 (CFU/100 cm² و CFU/cm²) وتقييم حدود Pharma GMP و Food HACCP لإصدار قرار الإفراج أو التحذير أو إيقاف الخط (CAPA)', en: 'Apply ISO 18593 CFU/100 cm² & CFU/cm² formulas and evaluate Pharma GMP vs Food HACCP limits to issue Release, Caution, or Hold & Re-Clean (CAPA)' },
    ],
  },
  {
    id: 'salmonella-detection',
    category: 'tests',
    track: 'food-safety',
    discipline: 'industrial',
    secondaryDisciplines: ['microbiology'],
    subCategories: ['food-dairy', 'water-food', 'microbiology'],
    level: 'professional',
    secondaryLevels: ['university'],
    thumbnailKey: 'salmonella-detection',
    techniques: [
      { ar: 'إثراء أولي BPW (25 g + 225 mL)', en: 'BPW 1:10 Pre-Enrichment' },
      { ar: 'إثراء انتقائي RVS 41.5°C و MKTTn 37°C', en: 'Dual RVS 41.5°C & MKTTn 37°C' },
      { ar: 'آغار XLD وتأكيد TSI / Urea / LDC', en: 'XLD Agar & TSI / Urea / LDC' },
    ],
    order: 29,
    title: {
      ar: 'كشف بكتيريا السالمونيلا — البروتوكول القياسي (ISO 6579-1 / USP <62>)',
      en: 'Detection of Salmonella spp. — Horizontal Method (ISO 6579-1 / USP <62>)',
    },
    subtitle: {
      ar: 'توزين 25 g في 225 mL BPW، الإثراء الانتقائي المزدوج في RVS (0.1 mL @ 41.5 °C) و MKTTn (1.0 mL @ 37 °C)، التخطيط على XLD، شريط TSI / Urea / LDC، وقرار الصفر تسامح (Absent / 25 g)',
      en: '25 g + 225 mL BPW pre-enrichment, dual selective enrichment in RVS (0.1 mL @ 41.5 °C) & MKTTn (1.0 mL @ 37 °C), XLD streaking, TSI / Urea / LDC confirmation & Absent / 25 g verdict',
    },
    difficulty: 'advanced',
    isFree: true,
    xpReward: 560,
    estimatedMinutes: 10,
    storyCase: {
      ar: 'وصلت دُفعة غذائية عالية الخطورة (دواجن نيئة، حليب مجفف، أو منتج بيض) إلى مختبر سلامة الأغذية؛ طبّق البروتوكول الأفقي ISO 6579-1 و USP <62> للكشف النوعي عن السالمونيلا وفق سياسة الصفر تسامح (غياب في 25 غرام) وتمييزها عن المشابه الإيجابي الكاذب Proteus mirabilis.',
      en: 'A high-risk food lot (raw poultry, milk powder, or egg product) arrived at the Food Safety QC laboratory; execute the horizontal ISO 6579-1 / USP <62> protocol under strict zero-tolerance (Absent / 25 g) and rule out H₂S-positive Proteus mirabilis mimics.',
    },
    scientificBrief: {
      ar: 'صفّر الميزان التحليلي، وزّن 25.0 g من العينة في 225 mL BPW (نسبة 1:10) وجانِسها واحضنها 18 ساعة عند 37 °C. انقل 0.1 mL بدقة إلى وسط RVS الأزرق (41.5 °C) و 1.0 mL إلى وسط MKTTn مع تعليق راسب CaCO₃ (37 °C). لهّب العروة وخطّط وسط XLD الأحمر المرجاني، افحص المستعمرات بالعدسة المكبّرة (1× / 2×) وشغّل شريط التأكيد (TSI + Urea + LDC) لإصدار قرار الغياب أو السحب (FAIL / RECALL).',
      en: 'Tare the balance, weigh 25.0 g into 225 mL BPW (1:10), homogenize, and incubate 18 h at 37 °C. Transfer strictly 0.1 mL into cobalt-blue RVS (41.5 °C) and 1.0 mL into MKTTn after suspending CaCO₃ sediment (37 °C). Flame-sterilize the loop, streak coral-red XLD Agar, inspect under the 1×/2× Magnified Colony Lens, run TSI + Urea + LDC confirmation, and issue your zero-tolerance Absent / 25 g verdict.',
    },
    learningObjectives: [
      { ar: 'تنفيذ الإثراء الأولي غير الانتقائي بنسبة 1:10 (25.0 g + 225 mL BPW @ 37 °C) لإنعاش خلايا السالمونيلا المجهدة', en: 'Execute non-selective 1:10 BPW pre-enrichment (25.0 g + 225 mL @ 37 °C) to resuscitate sub-lethally injured Salmonella cells' },
      { ar: 'تطبيق الإثراء الانتقائي المزدوج بدقة: 0.1 mL في RVS عند 41.5 °C و 1.0 mL في MKTTn عند 37 °C مع تعليق CaCO₃ ومنع أخطاء الحجم والحرارة', en: 'Execute dual selective enrichment strictly: 0.1 mL in RVS at 41.5 °C and 1.0 mL in MKTTn at 37 °C with CaCO₃ suspension, preventing volume/temperature deviations' },
      { ar: 'تمييز المستعمرات الحمراء ذات المركز الأسود H₂S على XLD وإجراء التأكيد الكيميائي الحيوي (TSI K/A H₂S+, Urea −, LDC +) لاستبعاد Proteus وإصدار قرار ISO 6579-1', en: 'Identify red colonies with black H₂S centers on XLD and run TSI / Urea / LDC confirmation to rule out Urease-positive Proteus before issuing the ISO 6579-1 verdict' },
    ],
  },
  {
    id: 'urine-culture-cled',
    category: 'tests',
    track: 'medical',
    discipline: 'microbiology',
    secondaryDisciplines: ['industrial'],
    subCategories: ['clinical-medical', 'microbiology'],
    level: 'professional',
    secondaryLevels: ['university'],
    thumbnailKey: 'urine-culture-cled',
    techniques: [
      { ar: 'لوب معايَر 1 µL و 10 µL', en: 'Calibrated Loop (1 µL / 10 µL)' },
      { ar: 'التخطيط الكمي على CLED Agar', en: 'CLED Quantitative Streaking' },
      { ar: 'حساب CFU/mL ومعايير Kass', en: 'CFU/mL Math & Kass Criteria' },
    ],
    order: 30,
    title: {
      ar: 'زرع البول الكمي باللوب المعايَر على وسط CLED Agar (ASM / UK SMI B 41)',
      en: 'Quantitative Urine Culture — Calibrated Loop on CLED Agar (ASM / UK SMI B 41)',
    },
    subtitle: {
      ar: 'مزج العينة والغمس العمودي 90° باللوب المعايَر (1 µL ×1,000 أو 10 µL ×100)، التخطيط الكمي (خط مركزي ← تعامد كثيف ← تدوير 90°)، عدّ المستعمرات على CLED المضاد للزحف، وحساب CFU/mL والتقرير السريري',
      en: 'Specimen homogenization, vertical 90° calibrated-loop dip (1 µL ×1,000 or 10 µL ×100), quantitative CLED cross-streaking with 90° rotation, non-swarming colony counting, CFU/mL math & clinical report',
    },
    difficulty: 'advanced',
    isFree: true,
    xpReward: 580,
    estimatedMinutes: 9,
    storyCase: {
      ar: 'وصلت عينة بول سريرية (بول منتصف التبول للبالغين أو عينة قثطرة/أطفال) إلى مختبر الأحياء الدقيقة السريرية؛ نفّذ الزرع الكمي باللوب المعايَر على وسط CLED Agar للتمييز الحاسم بين الإنتان البولي الحقيقي (E. coli أو Proteus mirabilis دون زحف) وبين التلوث المختلط أو النمو غير المهم.',
      en: 'A clinical urine specimen (clean-catch midstream or catheterized/pediatric) arrived at the Clinical Microbiology laboratory; execute quantitative calibrated-loop culture on CLED Agar to distinguish true UTI (E. coli or non-swarming Proteus mirabilis) from mixed contamination or insignificant growth.',
    },
    scientificBrief: {
      ar: 'اختر طلب العينة السريري (1 µL ×1,000 لمنتصف التبول أو 10 µL ×100 للقثطرة والأطفال). حرّك الكوب المغلق لإعادة تعليق الجراثيم ثم افتح الغطاء واغمس اللوب عمودياً بزاوية 90° تحت السطح مباشرةً دون إغراق الساق. ارسم خطاً عمودياً مركزياً على CLED، خطّط عرضياً بكثافة، أدِر الطبق 90° بيدك ثم مرّر تمريرة نهائية واحضنه 18–24 ساعة عند 35–37 °C. افتح عدّاد المستعمرات المكبّر واحسب CFU/mL وأصدِر التقرير السريري.',
      en: 'Select the clinical urine order (1 µL ×1,000 midstream or 10 µL ×100 catheter/pediatric). Homogenize the closed cup, uncap, and dip the calibrated loop vertically (90°) just beneath the meniscus without plunging the shank. Streak a vertical center line on CLED Agar, cross-streak densely, physically rotate the plate 90°, make a final spread pass, incubate 18–24 h at 35–37 °C, count under the magnified grid, calculate CFU/mL, and issue the clinical report.',
    },
    learningObjectives: [
      { ar: 'إتقان مزج البول غير المثفّل وتقنية الغمس العمودي (90°) تحت السطح مباشرةً باللوب المعايَر 1 µL أو 10 µL لمنع تضخيم الحجم', en: 'Master uncentrifuged urine homogenization and vertical 90° shallow meniscus dipping with 1 µL or 10 µL calibrated loops to prevent volume overestimation' },
      { ar: 'تنفيذ التخطيط الكمي السريري الأصيل على CLED Agar (خط مركزي ← تعامد كثيف ← تدوير 90° ← تمريرة نهائية) بدلاً من التخطيط الرباعي', en: 'Execute authentic quantitative urine streaking on CLED Agar (center diameter line → dense cross-streak → 90° plate rotation → final spread pass)' },
      { ar: 'حساب CFU/mL بدقة (N×1,000 أو N×100)، وفهم منع زحف Proteus على CLED، وإصدار التقرير السريري وفق معايير ASM CMPH و UK SMI B 41', en: 'Calculate CFU/mL accurately (N×1,000 or N×100), recognize CLED anti-swarming of Proteus mirabilis, and issue clinical reports per ASM CMPH & UK SMI B 41' },
    ],
  },
  {
    id: 'mic-broth-microdilution',
    category: 'tests',
    track: 'medical',
    discipline: 'microbiology',
    secondaryDisciplines: ['industrial'],
    subCategories: ['clinical-medical', 'microbiology'],
    level: 'professional',
    secondaryLevels: ['university'],
    thumbnailKey: 'mic-broth-microdilution',
    techniques: [
      { ar: 'تخفيف متسلسل 1:2 في صفيحة 96 بئراً', en: '96-Well 1:2 Serial Dilution' },
      { ar: 'لقاح معايَر 5×10⁵ CFU/mL في CAMHB', en: '5×10⁵ CFU/mL CAMHB Inoculum' },
      { ar: 'مرآة القراءة السفلية ونقاط قطع CLSI M100', en: 'Dark-Field Mirror & CLSI M100' },
    ],
    order: 31,
    title: {
      ar: 'التركيز المثبّط الأصغري MIC — التخفيف الميكروي في صفيحة 96 بئراً (CLSI M07 / M100)',
      en: 'Minimum Inhibitory Concentration (MIC) — 96-Well Broth Microdilution (CLSI M07 / M100)',
    },
    subtitle: {
      ar: 'تحضير وسط CAMHB والتخفيف المتسلسل 1:2 (32 ← 0.06 µg/mL) مع مزج 3 مرات والتخلص من آخر 50 µL، التلقيح بـ 5×10⁵ CFU/mL والختم والحضن عند 35 °C، وقراءة الأزرار الجرثومية بمرآة القراءة السفلية',
      en: 'CAMHB setup, 1:2 serial dilution (32 → 0.06 µg/mL) with 3× mixing & final 50 µL waste discard, 5×10⁵ CFU/mL inoculation, sealing, 35 °C incubation & dark-field mirror CLSI M100 interpretation',
    },
    difficulty: 'advanced',
    isFree: true,
    xpReward: 600,
    estimatedMinutes: 11,
    storyCase: {
      ar: 'استقبل مختبر الأحياء الدقيقة السريرية عزلة حرجة تتطلب تحديداً كمياً دقيقاً للتركيز المثبّط الأصغري MIC وفق CLSI M07 و CLSI M100 — إما S. aureus مع Vancomycin لكشف VISA/VRSA أو E. coli مع Meropenem لكشف CRE؛ نفّذ التخفيف المتسلسل وضبط الشواهد (GC و SC) وأصدر التقرير المعتمد.',
      en: 'The Clinical Microbiology laboratory received a critical isolate requiring exact quantitative MIC determination per CLSI M07 & M100 — either S. aureus vs. Vancomycin (VISA/VRSA screening) or E. coli vs. Meropenem (CRE screening); execute serial microdilution, verify GC/SC controls, and issue the clinical verdict.',
    },
    scientificBrief: {
      ar: 'اختر المسار السريري (S. aureus / Vancomycin أو E. coli / Meropenem). عبّئ CAMHB (50 µL في A2–A11 و 100 µL في A12 SC)، بدّل الطرف وأضف 100 µL من المضاد 2× (64 µg/mL) إلى A1، ثم أجرِ التخفيف 1:2 (A1 ← A10) مع 3 ضخّات مزج وتخلّص من آخر 50 µL من A10 في النفايات دون المساس بـ A11 GC. أضف 50 µL لقاح معايَر إلى A11 و A10 ← A1 (تجنّب A12 SC)، اختم الصفيحة واحضنها عند 35 °C، ثم افحص قاع الآبار بمرآة القراءة السفلية وحدّد بئر MIC وتصنيف S / I / R أو Invalid QC.',
      en: 'Choose the clinical pairing (S. aureus / Vancomycin or E. coli / Meropenem). Dispense CAMHB (50 µL into A2–A11, 100 µL into A12 SC), change tips and load 100 µL of 2× antibiotic stock (64 µg/mL) into A1, perform 1:2 serial dilution (A1 → A10) with 3 vertical mixing pumps, and discard the final 50 µL from A10 to biohazard waste (never into A11 GC). Inoculate A11 & A10 → A1 with 50 µL standardized suspension (keep A12 SC sterile), seal and incubate at 35 °C, inspect bottoms with the angled dark-field mirror, and report the exact MIC well & CLSI M100 verdict.',
    },
    learningObjectives: [
      { ar: 'تنفيذ التخفيف المتسلسل الثنائي 1:2 بدقة في صفيحة 96 بئراً مع 3 ضخّات مزج والتخلص الإلزامي من آخر 50 µL من A10 في النفايات لحماية بئر الشاهد الإيجابي A11 GC', en: 'Execute precise 1:2 serial broth microdilution in a 96-well plate with 3 vertical mixing pumps and mandatory discard of the final 50 µL from A10 to biohazard waste' },
      { ar: 'توحيد اللقاح إلى 5×10⁵ CFU/mL (بإضافة 50 µL من 1×10⁶ CFU/mL إلى 50 µL مضاد 2× لتخفيض التركيز إلى النصف) وختم الصفيحة ضد التبخّر قبل الحضن الهوائي عند 35 °C', en: 'Standardize final inoculum to 5×10⁵ CFU/mL (adding 50 µL of 1×10⁶ CFU/mL to 50 µL 2× drug, halving drug concentration) and seal the plate before 35 °C ambient-air incubation' },
      { ar: 'التحقق من شواهد الجودة (A11 GC + و A12 SC −)، تحديد أقل بئر رائق (MIC) عبر مرآة القراءة السفلية، وتطبيق نقاط قطع CLSI M100 والتمييز بين MIC و MBC', en: 'Validate Growth (A11 GC +) and Sterility (A12 SC −) controls, locate the lowest crystal-clear MIC well under the dark-field mirror, apply CLSI M100 breakpoints, and distinguish MIC from MBC' },
    ],
  },
  {
    id: 'cosmetics-iso11930-challenge',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'industrial',
    secondaryDisciplines: ['microbiology'],
    subCategories: ['pharma-qc', 'microbiology'],
    level: 'professional',
    secondaryLevels: ['university'],
    thumbnailKey: 'cosmetics-iso11930-challenge',
    techniques: [
      { ar: 'ISO 11930:2019', en: 'ISO 11930:2019' },
      { ar: 'Eugon LT 100', en: 'Eugon LT 100' },
      { ar: 'المعيار A و B', en: 'Criterion A vs. B' },
      { ar: 'تحدّي 28 يوماً', en: '28-Day Challenge' },
    ],
    order: 32,
    title: {
      ar: 'اختبار فعالية الحفظ لمستحضرات التجميل — اختبار التحدّي (ISO 11930:2019)',
      en: 'Cosmetics Preservative Efficacy / Challenge Test (ISO 11930:2019)',
    },
    subtitle: {
      ar: 'تلقيح مستحضرات التجميل (≤ 1%) بـ P. aeruginosa و C. albicans و A. brasiliensis، التجانس بالملوق أو الإمالة، التحييد الإلزامي في Eugon LT 100 مع الخرز الزجاجي عبر T0–T28، وتقييم المعيار A مقابل المعيار B وعبوات Airless',
      en: 'Inoculate cosmetics (≤ 1%) with P. aeruginosa, C. albicans & A. brasiliensis, homogenize cream/shampoo, neutralize in Eugon LT 100 with glass beads across T0–T28, and evaluate Criterion A vs. Criterion B Airless packaging',
    },
    difficulty: 'advanced',
    isFree: true,
    xpReward: 620,
    estimatedMinutes: 12,
    storyCase: {
      ar: 'تستعد شركة مستحضرات تجميل لإطلاق كريم وجه مرطّب وشامبو نباتي خالٍ من الكبريتات. بصفتك أخصائي ضبط جودة ميكروبيولوجية، نفّذ اختبار التحدّي القياسي وفق ISO 11930:2019 لمدة 28 يوماً لتحديد ما إذا كانت التركيبة تستوفي المعيار A أم تتطلب تغليفاً واقياً خالياً من الهواء (المعيار B) أم إعادة صياغة.',
      en: 'A cosmetics manufacturer is releasing a new O/W moisturizing face cream and a sulfate-free botanical shampoo. As QC Microbiologist, execute the 28-day ISO 11930:2019 Challenge Test hands-on to decide whether the formula passes Criterion A, requires protective Airless Pump packaging (Criterion B), or fails and must be reformulated.',
    },
    scientificBrief: {
      ar: 'اختر المستحضر التجميلي (كريم مرطّب 20 g أو شامبو نباتي 20 mL). افتح أغطية العبوات وأضف 200 µL (≤ 1%) من سلالات التحدّي الثلاث (مع تبديل الأطراف المعقّمة)، ثم جانس الكريم بملوق معقّم بحركة رقم 8 أو أمل قارورة الشامبو بلطف دون إرغاء مفرط. عند T0 و T7 و T14 و T28 انقل 1 g إلى 9 mL Eugon LT 100 ورجّه بالخرز الزجاجي لتحييد المواد الحافظة قبل الزرع على TSA/SDA، أدر قرص حاضنة 22.5 °C، ثم احسب التخفيض اللوغاريتمي وأصدر قرار المعيار A أو B أو إعادة الصياغة.',
      en: 'Select a cosmetic matrix (20 g O/W Face Cream or 20 mL Botanical Shampoo). Twist open lids, inoculate ≤ 1% (200 µL) of each representative strain with sterile tip swaps, and homogenize (sterile spatula figure-8 for cream; gentle controlled tilt for shampoo without foaming). Across T0, T7, T14 & T28, neutralize 1 g in 9 mL Eugon LT 100 with glass-bead shaking before spread-plating onto TSA/SDA, rotate the 22.5 °C 28-day incubator dial, calculate Log Reduction, and issue the ISO 11930 Criterion A / Criterion B / Fail verdict.',
    },
    learningObjectives: [
      { ar: 'تنفيذ التلقيح المعقّم للمستحضرات التجميلية بنسبة ≤ 1% مع التفريق بين مستويات لقاح البكتيريا (10⁵–10⁶ CFU/g) والفطريات (10⁴–10⁵ CFU/g) ومنع التلوث المتبادل والإرغاء المفرط', en: 'Execute aseptic cosmetic inoculation at ≤ 1% w/w distinguishing bacterial (10⁵–10⁶ CFU/g) vs. fungal (10⁴–10⁵ CFU/g) inocula while preventing cross-contamination and surfactant foaming' },
      { ar: 'تطبيق التحييد الإلزامي للمواد الحافظة في وسط Eugon LT 100 (Polysorbate 80 + Lecithin + خرز زجاجي) قبل الزرع على TSA/SDA لتجنب النتائج السلبية الكاذبة', en: 'Perform mandatory preservative neutralization in Eugon LT 100 (Polysorbate 80, Lecithin & glass beads) prior to TSA/SDA spread plating to prevent false-negative bacteriostasis' },
      { ar: 'حساب التخفيض اللوغاريتمي Rx = log10(N0) − log10(Nx) وتطبيق جدول ISO 11930:2019 للتمييز بين المعيار A والمعيار B (تحليل المخاطر وعبوات Airless Pump) ومقارنته بمعيار USP <51>', en: 'Calculate Log Reduction Rx = log10(N0) − log10(Nx) and apply ISO 11930:2019 Table 1 to distinguish Criterion A, Criterion B (Risk Analysis & Airless Pump packaging), and USP <51>' },
    ],
  },
  {
    id: 'cleanroom-em-usp1116',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'industrial',
    secondaryDisciplines: ['microbiology'],
    subCategories: ['pharma-qc', 'microbiology'],
    level: 'professional',
    secondaryLevels: ['university'],
    thumbnailKey: 'cleanroom-em-usp1116',
    techniques: [
      { ar: 'USP <1116>', en: 'USP <1116>' },
      { ar: 'EU GMP Annex 1', en: 'EU GMP Annex 1' },
      { ar: 'RODAC + 70% IPA', en: 'RODAC + 70% IPA' },
      { ar: 'First Air & CRR%', en: 'First Air & CRR%' },
    ],
    order: 33,
    title: {
      ar: 'المراقبة البيئية للغرف النظيفة العقيمة (USP <1116> / EU GMP Annex 1)',
      en: 'Cleanroom Environmental Monitoring (USP <1116> / EU GMP Annex 1 / ISO 14644-1)',
    },
    subtitle: {
      ar: 'سحب الهواء النشط (1000 L / 1 m³)، الأطباق الترسيبية (4 ساعات) وحماية الهواء الأولي First Air، أطباق RODAC المحدّبة ومسح 70% IPA، بصمة القفازات (5 أصابع)، الحضن ثنائي الحرارة، وعدّ المستعمرات وقرار CRR% و CAPA',
      en: 'Impaction Active Air Sampling (1000 L / 1 m³), 4 h Settle Plates respecting First Air, Convex RODAC with mandatory 70% IPA wipe, 5-Finger Glove Print, Dual-Temp Incubation, Dark-Field Counting, USP <1116> CRR% & CAPA Verdict',
    },
    difficulty: 'advanced',
    isFree: true,
    xpReward: 640,
    estimatedMinutes: 13,
    storyCase: {
      ar: 'تستعد وحدة تعبئة الحقن العقيمة لإجراء جولة المراقبة البيئية الروتينية داخل منطقة التدفق الصفحي ISO 5 / Grade A والغرفة الخلفية ISO 7 / Grade B. بصفتك أخصائي ضبط جودة عقيم، نفّذ طرق المراقبة الأربع باللمس المباشر وأصدر قرار CAPA المعتمد.',
      en: 'A sterile injectable fill-finish suite is conducting routine viable Environmental Monitoring across ISO 5 / EU GMP Grade A LAF and ISO 7 / Grade B background rooms. As Aseptic QC Microbiologist, execute all four hands-on sampling methods and issue the official CAPA verdict.',
    },
    scientificBrief: {
      ar: 'اختر تصنيف الغرفة النظيفة (ISO 5 / Grade A أو ISO 7 / Grade B). افتح الرأس المثقّب (300 ثقب) لساحبة الهواء النشط وركّب طبق TSA لسحب 1000 L، وضع الطبق الترسيبي بجوار القوارير المفتوحة دون قطع الهواء الأولي First Air. بعدها اضغط طبق RODAC المحدّب عمودياً بثبات دون تحريكه جانبياً ثم امسح بقايا الآغار فوراً بـ 70% IPA، ونفّذ بصمة الأصابع الخمسة قبل المعقّم، ثم احضن الأطباق الأربعة على مرحلتين وافحصها بالعدّاد المظلم لحساب CRR% وإصدار قرار CAPA.',
      en: 'Select ISO 5 / Grade A or ISO 7 / Grade B. Open the 300-hole perforated air sampler head, seat a 90 mm TSA plate to draw 1000 L (1 m³), and expose a 4 h Settle Plate beside open sterile vials without interrupting First Air. Press a convex 55 mm RODAC contact plate straight down steadily (no smearing), immediately scrub residual agar with sterile 70% IPA, complete a 5-finger glove print before sanitizing, incubate sequentially (30–35 °C → 20–25 °C), inspect under the dark-field counter, evaluate USP <1116> CRR% & Annex 1 limits, and issue your CAPA decision.',
    },
    learningObjectives: [
      { ar: 'تنفيذ مراقبة الهواء النشط (1000 L) والأطباق الترسيبية (4 h) مع احترام قاعدة الهواء الأولي (First Air) وفرق الضغط الموجب (+15 Pa)', en: 'Execute Active Air (1000 L) and passive Settle Plate (4 h) monitoring while protecting unidirectional First Air and +15 Pa pressure cascades' },
      { ar: 'تطبيق ضغط طبق التلامس المحدّب RODAC عمودياً دون تشويه الآغار متبوعاً بمسح 70% IPA الإلزامي وتنفيذ بصمة القفازات ذات الأصابع الخمسة قبل المعقّم', en: 'Perform steady vertical convex RODAC surface pressing without smearing, mandatory post-RODAC 70% IPA wiping, and 5-finger glove printing prior to hand sanitization' },
      { ar: 'تحليل نتائج الأطباق الأربعة وحساب معدل الاسترداد USP <1116> CRR% ومقارنته بحدود EU GMP Annex 1 للتمييز بين الفلورا الجلدية والأبواغ وإصدار قرار CAPA الصحيح', en: 'Evaluate incubated plates, calculate USP <1116> CRR% vs. EU GMP Annex 1 limits, differentiate human skin flora from sporeformers, and issue the correct CAPA verdict' },
    ],
  },
  {
    id: 'cosmetics-iso21149-enumeration',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'industrial',
    secondaryDisciplines: ['microbiology'],
    subCategories: ['pharma-qc', 'microbiology'],
    level: 'professional',
    secondaryLevels: ['university'],
    thumbnailKey: 'cosmetics-iso21149-enumeration',
    techniques: [
      { ar: 'ISO 21149 (TAMC)', en: 'ISO 21149 (TAMC)' },
      { ar: 'ISO 16212 (TYMC)', en: 'ISO 16212 (TYMC)' },
      { ar: 'ISO 17516 Limits', en: 'ISO 17516 Limits' },
      { ar: '45 °C Pour-Plate', en: '45 °C Pour-Plate' },
    ],
    order: 34,
    title: {
      ar: 'العدّ الميكروبي لمستحضرات التجميل — الجراثيم الهوائية (ISO 21149) والخمائر والأعفان (ISO 16212) وحدود ISO 17516',
      en: 'Cosmetics Microbial Enumeration — Aerobic Bacteria (ISO 21149) & Yeast/Mold (ISO 16212) with ISO 17516 Limits',
    },
    subtitle: {
      ar: 'تحييد المواد الحافظة بمرق Eugon LT 100 والكريات الزجاجية، الصب المصهور عند 45 °C بوسط TSA + Neutralizers و SDA + Chloramphenicol، التدوير برقم 8 (∞)، الحضن المزدوج (32.5 °C / 25 °C)، وعدّ المستعمرات وقرار الإفراج للفئتين 1 و 2',
      en: 'Eugon LT 100 + glass-bead preservative neutralization, 45 °C tempered Pour-Plate on TSA + Neutralizers & SDA + Chloramphenicol, gentle figure-8 swirling, dual incubation (32.5 °C / 25 °C), dark-field colony counting & ISO 17516 Category 1/2 release decision',
    },
    difficulty: 'advanced',
    isFree: true,
    xpReward: 620,
    estimatedMinutes: 12,
    storyCase: {
      ar: 'يستعد مختبر ضبط الجودة الميكروبيولوجي في مصنع مستحضرات التجميل لفحص دفعة جديدة من كريم محيط العين (الفئة 1) أو لوشن البشرة العام (الفئة 2) قبل الإفراج التجاري. نفّذ الفحص الكمي المزدوج يدوياً وفق ISO 21149 و ISO 16212 وأصدر قرار المطابقة لـ ISO 17516.',
      en: 'A cosmetics GMP QC microbiology laboratory must release or reject a new batch of Eye Area Contour Cream (Category 1) or General Body Lotion (Category 2). Execute the complete hands-on ISO 21149 & ISO 16212 pour-plate enumeration and issue the official ISO 17516 release verdict.',
    },
    scientificBrief: {
      ar: 'اختر فئة المستحضر التجميلي (الفئة 1 ≤ 10² CFU/g أو الفئة 2 ≤ 10³ CFU/g). زن 1.0 g بدقة في 9 mL مرق Eugon LT 100 المزوّد بالكريات الزجاجية ورجّه لتشتيت الكريم وتحييد المواد الحافظة، ثم حضّر التخفيف العشري 10⁻². انقل 1.0 mL إلى الأطباق الأربعة الفارغة، خفّض حرارة الحمام المائي من 58 °C إلى 45 °C (منعاً للصدمة الحرارية)، صبّ آغار TSA و SDA + Chloramphenicol، حرّك برفق بحركة رقم 8 (∞)، واحضن عند 32.5 °C و 25 °C ثم احسب TAMC و TYMC وأصدر قرار ISO 17516.',
      en: 'Select ISO 17516 Category 1 (≤ 10² CFU/g) or Category 2 (≤ 10³ CFU/g). Weigh 1.0 g into 9 mL Eugon LT 100 with sterile glass beads, vortex to disperse the emulsion and neutralize preservatives, and prepare the 10⁻² dilution. Pipette 1.0 mL aliquots into 4 empty Petri dishes, cool the water bath from 58 °C to 44–46 °C to prevent thermal shock, pour molten TSA + Neutralizers & SDA + Chloramphenicol, swirl gently in figure-8s, dual-incubate at 32.5 °C / 25 °C, count dark-field colonies, and issue the ISO 17516 verdict.',
    },
    learningObjectives: [
      { ar: 'تحضير التخفيف الأولي 1:10 وتحييد المواد الحافظة بمرق Eugon LT 100 والكريات الزجاجية (Polysorbate 80 + Lecithin) متبوعاً بالتخفيف العشري 10⁻² دون تلوث متبادل', en: 'Prepare a 1:10 homogenized emulsion in Eugon LT 100 (Polysorbate 80 + Lecithin + glass beads) to neutralize preservatives, followed by aseptic 10⁻² serial dilution' },
      { ar: 'تطبيق تقنية الصب المصهور (Pour-Plate) بعد ضبط حرارة الآغار عند 44–46 °C، والتمييز بين وسط TSA (32.5 °C / 72 h) ووسط SDA + Chloramphenicol (25 °C / 3–5 d) مع التدوير اللطيف برقم 8', en: 'Execute 44–46 °C tempered Pour-Plate technique distinguishing TSA + Neutralizers (32.5 °C / 72 h) from SDA + Chloramphenicol (25 °C / 3–5 d) with gentle figure-8 mixing' },
      { ar: 'حساب N = C / (V × d) لـ TAMC و TYMC وتطبيق قاعدة < 10 CFU/g وجمع المجموع لمقارنته بحدود ISO 17516 (الفئة 1 ≤ 10² مقابل الفئة 2 ≤ 10³) مع استيعاب الممرضات الأربع الممنوعة', en: 'Calculate N = C / (V × d) for TAMC and TYMC, apply the < 10 CFU/g detection limit, compare TAMC + TYMC against ISO 17516 Category 1 vs. Category 2 limits, and recall the 4 specified pathogens' },
    ],
  },
  {
    id: 'bod5-water-demand',
    category: 'tests',
    track: 'food-safety',
    discipline: 'industrial',
    secondaryDisciplines: ['analytical-chemistry'],
    subCategories: ['water-environment', 'water-food', 'analytical-chemistry'],
    level: 'professional',
    secondaryLevels: ['university'],
    thumbnailKey: 'bod5-water-demand',
    techniques: [
      { ar: 'APHA 5210B', en: 'APHA 5210B' },
      { ar: 'ISO 5815-1', en: 'ISO 5815-1' },
      { ar: 'DO₁ & DO₅ Probe', en: 'DO₁ & DO₅ Probe' },
      { ar: '20 °C Dark 5-Day', en: '20 °C Dark 5-Day' },
    ],
    order: 35,
    title: {
      ar: 'الطلب البيوكيميائي للأكسجين لمدة 5 أيام (BOD₅) — APHA 5210B / ISO 5815-1',
      en: '5-Day Biochemical Oxygen Demand (BOD₅) — APHA 5210B / ISO 5815-1',
    },
    subtitle: {
      ar: 'معادلة pH إلى 7.0 ± 0.3، ملء قوارير 300 mL بماء تخفيف مُهوّى دون فقاعات، قياس DO₁، الختم المائي في الطوق المتسع، الحضن المظلم 5 أيام عند 20 °C، وقياس DO₅ وتدقيق شروط الصلاحية الثلاثة',
      en: 'pH adjustment to 7.0 ± 0.3, bubble-free 300 mL aerated dilution filling, initial DO₁ reading, flared-collar water seal, 5-day dark 20 °C incubation, final DO₅, and 3-gate APHA 5210B validity auditing',
    },
    difficulty: 'advanced',
    isFree: true,
    xpReward: 640,
    estimatedMinutes: 12,
    storyCase: {
      ar: 'أرسلت محطة معالجة المياه ومنشأة صناعية عينات مياه إلى مختبر ضبط جودة البيئة والمياه للتحقق من مطابقتها لمعيار التصريف البيئي (BOD₅ ≤ 30 mg/L). نفّذ الفحص الكمي يدوياً وفق APHA 5210B وأصدر قرارك البيئي.',
      en: 'An environmental water quality laboratory received treated effluent and raw industrial wastewater samples to audit compliance against the BOD₅ ≤ 30 mg/L discharge limit. Execute the complete tactile APHA 5210B protocol and issue your official QC verdict.',
    },
    scientificBrief: {
      ar: 'اختر مصفوفة المياه (مياه معالَجة/نهرية بمعامل تخفيف P = 0.20 أو صرف صناعي بمعامل P = 0.02). افحص وعادِل pH العينة إلى 7.0 ± 0.3، وزّع حجم العينة Vₛ داخل قارورة Sample فقط، واملأ قارورتي العينة والشاهد بماء التخفيف المُهوّى دون أي فقاعة هواء. قِس DO₁ بمجس الأكسجين المذاب، املأ الختم المائي حول السدادة وضع أغطية التبخر، احضن في الظلام التام (0 lux) عند 20 °C لمدة 5 أيام، ثم قِس DO₅ ودقّق الشروط الثلاثة واحسب BOD₅ = (DO₁ − DO₅) / P.',
      en: 'Select a water matrix (treated effluent at P = 0.20 or industrial wastewater at P = 0.02). Measure and neutralize sample pH to 7.0 ± 0.3, dispense Vₛ into the Sample bottle only, and fill both 300 mL BOD bottles bubble-free with aerated dilution water. Lock initial DO₁, fill the flared-collar water seal with evaporation caps, incubate 5 days in total darkness (0 lux) at 20 °C, measure DO₅, audit all 3 validity gates, and calculate BOD₅ = (DO₁ − DO₅) / P.',
    },
    learningObjectives: [
      {
        ar: 'تنفيذ تحضير عينات BOD₅ وفق APHA 5210B: معادلة pH إلى 7.0 ± 0.3 وتجنب فقاعات الهواء المحصورة أسفل السدادة الزجاجية',
        en: 'Execute APHA 5210B sample preparation: pH neutralization to 7.0 ± 0.3 and bubble-free aerated dilution filling',
      },
      {
        ar: 'تطبيق الختم المائي في الطوق الزجاجي المتسع وأغطية منع التبخر والحضن المظلم (0 lux) عند 20 °C لمدة 5 أيام لمنع تسرب O₂ والبناء الضوئي',
        en: 'Apply the flared-collar water seal, evaporation over-caps, and light-tight 20 °C 5-day dark incubation to prevent atmospheric O₂ ingress and algal photosynthesis',
      },
      {
        ar: 'تدقيق بوابات الصلاحية الثلاثة (ΔBlank ≤ 0.20، نقص العينة ≥ 2.0، المتبقي DO₅ ≥ 1.0 mg/L) وحساب BOD₅ = (DO₁ − DO₅) / P وإصدار قرار المطابقة البيئية',
        en: 'Audit all 3 APHA 5210B validity gates (blank ≤ 0.20, sample depletion ≥ 2.0, residual DO₅ ≥ 1.0 mg/L), calculate BOD₅ = (DO₁ − DO₅) / P, and issue the environmental compliance verdict',
      },
    ],
  },
  {
    id: 'disinfectant-efficacy-en1276',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'industrial',
    secondaryDisciplines: ['microbiology'],
    subCategories: ['pharma-qc', 'microbiology'],
    level: 'professional',
    secondaryLevels: ['university'],
    thumbnailKey: 'disinfectant-efficacy-en1276',
    techniques: [
      {
        ar: 'اختبار التعليق EN 1276 & أسطح 316L',
        en: 'EN 1276 Suspension & 316L Carrier',
      },
      {
        ar: 'المعادلة الكيميائية D/E & حساب Log₁₀ R',
        en: 'D/E Neutralization & Log₁₀ Reduction',
      },
    ],
    order: 36,
    title: {
      ar: 'كفاءة المطهّرات والمعقّمات (EN 1276 & EN 13697 / USP <1072>)',
      en: 'Disinfectant Efficacy Testing (EN 1276 & EN 13697 / USP <1072>)',
    },
    subtitle: {
      ar: 'تحدي البكتيريا بتلوث BSA، التلامس 5 دقائق، المعادلة الإلزامية في D/E، والخفض اللوغاريتمي',
      en: 'BSA soil challenge, 5-min contact window, mandatory D/E neutralization & Log₁₀ reduction QC',
    },
    difficulty: 'advanced',
    isFree: true,
    xpReward: 660,
    estimatedMinutes: 14,
    scientificBrief: {
      ar: 'محاكاة مخبرية لمسية متكاملة لاختبار فعالية المطهّرات في المختبرات الدوائية والصناعية وفق EN 1276 (≥ 5.0 Log₁₀) و EN 13697 / USP <1072> على أقراص الفولاذ المقاوم للصدأ 316L (≥ 4.0 / ≥ 3.0 Log₁₀) تحت ظروف نظيفة (0.3 g/L BSA) وملوثة (3.0 g/L BSA) مع التحقق من سمّية مرق التعادل D/E.',
      en: 'Hands-on tactile simulation for qualifying disinfectants per EN 1276 (≥ 5.0 Log₁₀) and EN 13697 / USP <1072> on 316L stainless-steel coupons (≥ 4.0 / ≥ 3.0 Log₁₀) under clean (0.3 g/L BSA) & dirty (3.0 g/L BSA) loads with D/E neutralizer toxicity validation.',
    },
    learningObjectives: [
      {
        ar: 'تطبيق المادة المتداخلة BSA (0.3 g/L Clean أو 3.0 g/L Dirty) وتلقيح سلالات ATCC المرجعية مع الحفاظ على شاهد الماء الصلب دون مطهّر',
        en: 'Apply Clean (0.3 g/L) vs. Dirty (3.0 g/L) BSA interfering soil and ATCC challenge inoculum while keeping the Hard Water Control strictly untreated',
      },
      {
        ar: 'إتقان نافذة التلامس الدقيقة 5:00 min وتنفيذ المعادلة الكيميائية الإلزامية في مرق D/E والخرز الزجاجي لمنع ترحيل بقايا المطهّر إلى TSA',
        en: 'Control the exact 5:00 min contact window and execute mandatory D/E Broth chemical neutralization + glass-bead shaking to prevent carryover killing on TSA',
      },
      {
        ar: 'عدّ مستعمرات N₀ و Nₐ بالمكبّر (1×/2×)، تدقيق شاهد سمّية المعادل (≥ 50%)، وحساب Log₁₀ R = Log₁₀(N₀) − Log₁₀(Nₐ)',
        en: 'Inspect magnified 1×/2× plates for N₀ & Nₐ, audit Neutralizer Toxicity Control (≥ 50%), and calculate Log₁₀ R = Log₁₀(N₀) − Log₁₀(Nₐ)',
      },
    ],
  },
  {
    id: 'legionella-iso11731',
    category: 'tests',
    track: 'food-safety',
    discipline: 'industrial',
    secondaryDisciplines: ['microbiology'],
    subCategories: ['water-environment', 'microbiology', 'water-food'],
    level: 'professional',
    secondaryLevels: ['university'],
    thumbnailKey: 'legionella-iso11731',
    techniques: [
      { ar: 'ISO 11731 (0.2 µm)', en: 'ISO 11731 (0.2 µm)' },
      { ar: 'Heat 50 °C / Acid pH 2.2', en: 'Heat 50 °C / Acid pH 2.2' },
      { ar: 'BCYE vs BCYE-Cys', en: 'BCYE vs BCYE-Cys' },
      { ar: 'GVPC & Oblique Light', en: 'GVPC & Oblique Light' },
    ],
    order: 37,
    title: {
      ar: 'الكشف والعدّ الكمي لبكتيريا الليجيونيلا (ISO 11731) — الترشيح الغشائي وتأكيد BCYE / GVPC',
      en: 'Legionella Detection & Enumeration (ISO 11731) — Membrane Filtration, Heat/Acid & BCYE / GVPC Confirmation',
    },
    subtitle: {
      ar: 'ترشيح 100–1000 mL عبر غشاء 0.2 µm، الإذابة في 10 mL Page’s Saline، المعالجة الحرارية (50 °C) والحمضية (pH 2.2)، الإضاءة المائلة وتأكيد L-Cysteine وحساب CFU/L',
      en: '0.2 µm membrane concentration into 10 mL Page’s Saline, 50 °C heat & pH 2.2 acid pretreatment on BCYE/GVPC, oblique ground-glass inspection, L-cysteine split confirmation & CFU/L risk action',
    },
    difficulty: 'advanced',
    isFree: true,
    xpReward: 680,
    estimatedMinutes: 14,
    storyCase: {
      ar: 'وصلت عينات من حلقة المياه الساخنة في جناح العناية المركزة بمستشفى (Matrix B) وحوض برج تبريد صناعي (Matrix C) للتحري عن بكتيريا الليجيونيلا المسببة لداء الفيالقة. نفّذ الفحص المخبري كاملاً وفق ISO 11731 وأصدر قرار الصحة العامة.',
      en: 'Environmental QC received samples from a Hospital ICU Hot Water Loop (Matrix B) and an Industrial Cooling Tower Basin (Matrix C) to screen for Legionella pneumophila. Execute the full ISO 11731 workflow and issue the public health action verdict.',
    },
    scientificBrief: {
      ar: 'رشّح 1000 mL أو 100 mL عبر غشاء 0.2 µm وأذب الخلايا في 10 mL محلول Page’s Saline بالرجّ الميكانيكي. وزّع المستخلص على 3 أنابيب: دون معالجة، معالجة حرارية 50 °C لمدة 30 دقيقة، وصدمة حمضية HCl–KCl (pH 2.2) لمدة 5 دقائق، ثم ازرع 0.1 mL على BCYE و GVPC الفحمية السوداء واحضن في صندوق رطب 36 °C. اختبر اعتمادية L-Cysteine على الطبق المقسوم BCYE (+Cys / −Cys) واحسب CFU/L.',
      en: 'Filter 1000 mL or 100 mL through a 0.2 µm membrane and elute into 10 mL Page’s Saline. Run parallel Untreated, 50 °C Heat (30 min), and HCl–KCl pH 2.2 Acid (5 min) pretreatments plated onto jet-black BCYE & GVPC charcoal agar in a humidified 36 °C chamber. Confirm ground-glass colonies via BCYE (+Cys vs. −Cys) split plating and calculate confirmed CFU/L.',
    },
    learningObjectives: [
      {
        ar: 'تنفيذ الترشيح الغشائي عبر 0.2 µm بضغط التفريغ وإعادة تعليق البكتيريا في 10 mL محلول Page’s Saline وتطبيق معاملات الحجم لمصفوفتي Matrix B و Matrix C',
        en: 'Execute 0.2 µm vacuum membrane concentration into 10 mL Page’s Saline and apply Matrix B (1000 mL) vs. Matrix C (100 mL) concentration factors',
      },
      {
        ar: 'تثبيط الفلورا المرافقة السريعة عبر الصدمة الحرارية (50 °C / 30 min) والحمضية (HCl–KCl pH 2.2 / 5 min) مع تجنب قتل الليجيونيلا نفسها',
        en: 'Suppress interfering non-Legionella flora via controlled 50 °C heat and pH 2.2 acid pretreatments without thermal or acid over-exposure',
      },
      {
        ar: 'تمييز مظهر الزجاج المصنفر بالإضاءة المائلة وإثبات اعتمادية L-Cysteine الإلزامية على BCYE (+Cys / −Cys) وإصدار قرار التدخل وفق ISO 11731',
        en: 'Identify ground-glass colonies under oblique illumination, prove mandatory L-cysteine dependency on BCYE(+Cys/-Cys), and issue ISO 11731 remediation verdicts',
      },
    ],
  },
  {
    id: 'standard-solution-dilution',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'analytical-chemistry',
    subCategories: ['analytical-chemistry', 'pharma-qc'],
    level: 'university',
    secondaryLevels: ['professional'],
    thumbnailKey: 'standard-solution-dilution',
    techniques: [
      { ar: 'الميزان التحليلي 0.1 mg & TARE', en: '4-Decimal Balance & TARE' },
      { ar: 'ضبط التقعّر وزاوية المنظر', en: 'Meniscus Loupe & Parallax' },
      { ar: 'التخفيف الكمي C₁V₁ = C₂V₂', en: 'C₁V₁ = C₂V₂ Quantitative Dilution' },
    ],
    order: 38,
    title: {
      ar: 'تحضير المحاليل القياسية والتخفيف الكمي (CuSO₄·5H₂O)',
      en: 'Standard Solutions Preparation & Quantitative Dilution',
    },
    subtitle: {
      ar: 'وزن 6.2420 g لتحضير 0.1000 M، الشطف الكمي 2×، قراءة التقعّر بالعدسة، والتخفيف إلى 0.0200 M',
      en: 'Weigh 6.2420 g for 0.1000 M stock, 2× quantitative rinse, meniscus loupe leveling & 0.0200 M dilution',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 540,
    estimatedMinutes: 10,
    storyCase: {
      ar: 'يطلب مختبر التحليل الآلي تحضير محلول مرجعي أولي من كبريتات النحاس بتركيز 0.1000 M وتخفيفه إلى 0.0200 M لمعايرة مطياف الامتصاص. نفّذ الخطوات بدقة وزنية وحجمية ضمن ±1.5%.',
      en: 'The analytical QC bench needs a 0.1000 M CuSO₄·5H₂O primary stock and an exact 0.0200 M working dilution for Beer-Lambert calibration within ±1.5% tolerance.',
    },
    scientificBrief: {
      ar: 'تجربة تفاعلية متكاملة عبر 4 مراحل: الحساب المولي وتصفير الميزان التحليلي (0.0000 g)، الإذابة والشطف الكمي المزدوج (2×)، ضبط قاع السطح المقعر بالعدسة المكبرة ومزلق زاوية العين (0°)، ثم التخفيف بالماصة الحجمية 20.00 mL وفق C₁V₁ = C₂V₂ ومقارنة شدة اللون.',
      en: 'Four-scene tactile analytical chemistry lab: calculate & weigh 6.2420 g on a 4-decimal draft-shielded balance, dissolve & 2× rinse into a 250 mL Class-A flask, level the concave meniscus under a 3.5× parallax loupe & invert 10×, then execute a 20.00 mL C₁V₁ = C₂V₂ dilution into 100.0 mL.',
    },
    learningObjectives: [
      {
        ar: 'إتقان حساب الكتلة القياسية (m = C × V × M) وتصفير قارب الوزن وإغلاق حاجز الهواء الزجاجي قبل تثبيت الكتلة',
        en: 'Compute gravimetric primary standard mass (m = C·V·M), tare the weighing boat, and shut draft shields before recording mass',
      },
      {
        ar: 'تنفيذ النقل الكمي والشطف المزدوج (2×) وتجنب خطأ اختلاف المنظر (Parallax) وتجاوز العلامة المعايرة',
        en: 'Perform 2× quantitative beaker/funnel rinsing and avoid meniscus parallax bias or calibration mark overshoot',
      },
      {
        ar: 'تطبيق معادلة التخفيف C₁V₁ = C₂V₂ والمجانسة 10× وقراءة التشريح الكمي للأخطاء بنسبة % Error',
        en: 'Execute C₁V₁ = C₂V₂ volumetric pipetting, 10× flask inversions, and analyze % Error stoichiometry impact',
      },
    ],
  },
  {
    id: 'calorimetry-thermochemistry',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'analytical-chemistry',
    subCategories: ['analytical-chemistry', 'pharma-qc'],
    level: 'university',
    secondaryLevels: ['professional'],
    thumbnailKey: 'calorimetry-thermochemistry',
    techniques: [
      { ar: 'معايرة المسعر C_cal', en: 'Calorimeter Calibration (C_cal)' },
      { ar: 'التفاعل الطارد والماص للحرارة', en: 'Exo / Endo Enthalpy (ΔH)' },
      { ar: 'الاستيفاء العكسي لتبريد نيوتن', en: 'Newtonian Back-Extrapolation' },
    ],
    order: 39,
    title: {
      ar: 'المسعرات والكيمياء الحرارية (ΔH)',
      en: 'Calorimetry & Thermochemistry (ΔH)',
    },
    subtitle: {
      ar: 'معايرة السعة الحرارية C_cal، تعادل HCl/NaOH الطارد (-57.30 kJ/mol)، إذابة NH₄NO₃ الماصة (+25.70 kJ/mol)، والاستيفاء العكسي',
      en: 'Calibrate C_cal, measure HCl/NaOH neutralization (-57.30 kJ/mol), NH₄NO₃ dissolution (+25.70 kJ/mol) & back-extrapolate ΔT',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 560,
    estimatedMinutes: 12,
    storyCase: {
      ar: 'يطلب قسم الكيمياء التحليلية تحديد حرارة التعادل القياسية وإذابة نترات الأمونيوم باستخدام مسعر الأكواب المزدوجة مع تصحيح السعة الحرارية وفقدان الحرارة النيوتوني ضمن دقة ±3.0%.',
      en: 'The analytical chemistry bench requires standard enthalpies for strong acid-base neutralization and NH₄NO₃ dissolution using a calibrated double-cup calorimeter within ±3.0% accuracy.',
    },
    scientificBrief: {
      ar: 'تجربة تفاعلية عبر 4 مراحل: تجميع الأكواب المزدوجة ومعايرة C_cal بخلط الماء البارد والساخن (22.00 °C و62.00 °C)، تعادل HCl/NaOH الطارد مع رصد التوهج الحراري، إذابة 8.0040 g من NH₄NO₃ الماص مع التكاثف البارد، ثم الاستيفاء العكسي لتبريد نيوتن وإدخال قيم ΔH بإشاراتها.',
      en: 'Four-scene tactile thermochemistry lab: nest double polystyrene cups to calibrate C_cal with 22.00 °C & 62.00 °C water, track exothermic HCl/NaOH neutralization, weigh & dissolve 8.0040 g NH₄NO₃ endothermically, and drag tail anchors to back-extrapolate ΔT₀ and signed ΔH.',
    },
    learningObjectives: [
      {
        ar: 'تحديد السعة الحرارية للمسعر C_cal وتطبيق قانون حفظ الطاقة q_rxn = -(m·c + C_cal)·ΔT',
        en: 'Calibrate calorimeter heat capacity C_cal and apply q_rxn = -(m·c + C_cal)·ΔT energy balance',
      },
      {
        ar: 'التمييز العملي بين التفاعل الطارد للحرارة (ΔH < 0) والماص للحرارة (ΔH > 0) وتأثير العزل والغطاء',
        en: 'Distinguish exothermic (ΔH < 0) from endothermic (ΔH > 0) enthalpy changes and lid/cup insulation loss',
      },
      {
        ar: 'استخدام الاستيفاء العكسي لتبريد نيوتن عند لحظة الخلط t₀ وتشخيص أخطاء TARE وC_cal وملامسة الجدار',
        en: 'Perform Newtonian cooling back-extrapolation at t₀ and diagnose TARE, C_cal, and probe-wall bias errors',
      },
    ],
  },
  {
    id: 'iodine-clock-kinetics',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'analytical-chemistry',
    subCategories: ['analytical-chemistry', 'pharma-qc'],
    level: 'university',
    secondaryLevels: ['professional'],
    thumbnailKey: 'iodine-clock-kinetics',
    techniques: [
      { ar: 'طريقة السرعات الابتدائية', en: 'Method of Initial Rates' },
      { ar: 'وميض ساعة اليود الأزرق-الأسود', en: 'Starch–Triiodide Clock Flash' },
      { ar: 'معادلة أرينيوس وطاقة التنشيط E_a', en: 'Arrhenius Plot & E_a' },
    ],
    order: 40,
    title: {
      ar: 'تفاعل ساعة اليود وحركية التفاعل الكيميائي',
      en: 'Iodine Clock Reaction & Chemical Kinetics',
    },
    subtitle: {
      ar: 'تحديد رتب التفاعل (m=1, n=1)، ثابت السرعة k(25 °C) = 0.01250 M⁻¹s⁻¹، وطاقة التنشيط E_a = 52.00 kJ/mol',
      en: 'Determine orders (m=1, n=1), k(25 °C) = 0.01250 M⁻¹s⁻¹, and E_a = 52.00 kJ/mol via Arrhenius plot',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 580,
    estimatedMinutes: 14,
    storyCase: {
      ar: 'يطلب مخبر الحركية الكيميائية التحقق من قانون السرعة وطاقة التنشيط لتفاعل أكسدة اليوديد بالبيروكسوديكبريتات (S₂O₈²⁻ + 2I⁻) عبر 5 تشغيلات مضبوطة الحجم والحرارة ضمن دقة ±6.0%.',
      en: 'The kinetics QC bench requires verifying the rate law orders, second-order rate constant k(25 °C), and activation energy E_a for the persulfate–iodide clock reaction across 5 runs within ±6.0% tolerance.',
    },
    scientificBrief: {
      ar: 'تجربة تفاعلية من 4 مراحل: تشغيل أساسي عند 25.0 °C (وميض 20.00 s)، طريقة السرعات الابتدائية بمضاعفة [I⁻] و[S₂O₈²⁻] مع ثبات V_total = 50.0 mL، حمام مائي حراري عند 35.0 °C و45.0 °C، ثم رسم منحنى أرينيوس وإدخال الرتب وk وE_a.',
      en: 'Four-scene tactile kinetics lab: baseline run at 25.0 °C (20.00 s flash), initial-rates doubling of [I⁻] and [S₂O₈²⁻] at constant 50.0 mL, thermostatic water bath equilibration at 35.0 °C & 45.0 °C, and Arrhenius regression QC analysis.',
    },
    learningObjectives: [
      {
        ar: 'تفسير آلية الوميض المفاجئ للنشا–ثلاثي اليوديد ودور الثيوكبريتات S₂O₃²⁻ المحدِّد للزمن',
        en: 'Explain the sudden starch–triiodide blue-black snap and the limiting role of S₂O₃²⁻',
      },
      {
        ar: 'تطبيق طريقة السرعات الابتدائية مع ثبات الحجم الكلي لتحديد الرتبتين m وn وثابت السرعة k',
        en: 'Apply Method of Initial Rates at constant V_total to determine reaction orders m, n, and rate constant k',
      },
      {
        ar: 'استخراج طاقة التنشيط E_a من ميل منحنى أرينيوس (ln k مقابل 1000/T) وتقييم أخطاء التوقيت والحرارة',
        en: 'Extract activation energy E_a from the Arrhenius slope (ln k vs. 1000/T) and diagnose timing/thermal errors',
      },
    ],
  },
  {
    id: 'equilibrium-ksp-qualitative',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'analytical-chemistry',
    subCategories: ['analytical-chemistry', 'pharma-qc'],
    level: 'university',
    secondaryLevels: ['professional'],
    thumbnailKey: 'equilibrium-ksp-qualitative',
    techniques: [
      { ar: 'مبدأ لو شاتيليه وإزاحة الاتزان', en: 'Le Chatelier Equilibrium Shifts' },
      { ar: 'الترسيب الانتقائي وفق K_sp', en: 'Selective K_sp Precipitation' },
      { ar: 'الطرد المركزي والتحليل النوعي للكاتيونات', en: 'Centrifugation & Cation ID' },
    ],
    order: 41,
    title: {
      ar: 'الاتزان الكيميائي وثابت K_sp والتحليل النوعي للكاتيونات',
      en: 'Chemical Equilibrium, K_sp & Qualitative Cation Analysis',
    },
    subtitle: {
      ar: 'اتزان الكوبالت [Co(H₂O)₆]²⁺ ⇌ [CoCl₄]²⁻ وفصل وتشخيص Ag⁺ وPb²⁺ وCu²⁺ وFe³⁺',
      en: 'Cobalt [Co(H₂O)₆]²⁺ ⇌ [CoCl₄]²⁻ equilibrium & selective ID of Ag⁺, Pb²⁺, Cu²⁺, and Fe³⁺',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 600,
    estimatedMinutes: 15,
    storyCase: {
      ar: 'يكلفك مخبر الكيمياء التحليلية بدراسة إزاحة اتزان الكوبالت بالتركيز والحرارة، ثم فصل وتشخيص عينة مجهولة تحتوي على كاتيونات من {Ag⁺, Pb²⁺, Cu²⁺, Fe³⁺} باستخدام الترسيب الانتقائي والطرد المركزي المتوازن.',
      en: 'Your analytical bench assigns a two-part investigation: map Le Chatelier concentration/thermal shifts on cobalt complexes, then separate and identify an unknown containing cations from {Ag⁺, Pb²⁺, Cu²⁺, Fe³⁺} via selective K_sp precipitation and balanced centrifugation.',
    },
    scientificBrief: {
      ar: 'تجربة لمسية خالصة من 4 مراحل بدون أزرار إضافة كواشف: إزاحة اتزان الكوبالت الوردي↔الأزرق، فصل المجموعة الأولى (AgCl, PbCl₂) بالحمام الساخن (85 °C) وKI وNH₃/HNO₃، فصل Cu²⁺ وFe³⁺ بقياس pH وفائض الأمونيا وKSCN، ثم التقرير التشخيصي وتشريح الأخطاء.',
      en: 'Four-scene tactile drag-and-pour workbench with zero button shortcuts: cobalt pink↔blue Le Chatelier shifts, Group I (AgCl, PbCl₂) separation at 85 °C with KI & NH₃/HNO₃, Cu²⁺/Fe³⁺ separation with pH strip, excess NH₃ & KSCN, and final diagnostic autopsy.',
    },
    learningObjectives: [
      {
        ar: 'تحديد أثر التركيز والأيون المشترك ودرجة الحرارة على إزاحة الاتزان الكيميائي (ΔH > 0)',
        en: 'Predict equilibrium shifts from concentration, common-ion removal, and temperature stress (ΔH > 0)',
      },
      {
        ar: 'تطبيق شرط Q > K_sp والذائبية التفاضلية بالحمام الساخن (85 °C) لفصل Ag⁺ عن Pb²⁺',
        en: 'Apply Q > K_sp and differential solubility at 85 °C to separate Ag⁺ from Pb²⁺',
      },
      {
        ar: 'إتقان موازنة جهاز الطرد المركزي والتحكم بـ pH لفصل Cu²⁺ ([Cu(NH₃)₄]²⁺) وFe³⁺ ([Fe(SCN)]²⁺)',
        en: 'Execute balanced centrifugation and pH control to confirm sapphire [Cu(NH₃)₄]²⁺ and blood-red [Fe(SCN)]²⁺',
      },
    ],
  },
  {
    id: 'redox-titration',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'analytical-chemistry',
    subCategories: ['analytical-chemistry', 'pharma-qc'],
    level: 'university',
    secondaryLevels: ['professional'],
    thumbnailKey: 'redox-titration',
    techniques: [
      { ar: 'معايرة البرمنغنات الذاتية (KMnO₄)', en: 'Permanganometry (Self-Indicated)' },
      { ar: 'معايرة اليود وكاشف النشاء المتأخر', en: 'Iodometry & Delayed Starch' },
      { ar: 'قراءة السحاحة وضبط مستوى العين', en: 'Burette Top/Bottom Meniscus' },
    ],
    order: 42,
    title: {
      ar: 'معايرة الأكسدة والاختزال: البرمنغنات واليودية',
      en: 'Redox Titration: Permanganometry & Iodometry',
    },
    subtitle: {
      ar: 'تقييس KMnO₄ بالأوكسالات الساخنة، تقدير Fe²⁺ المجهول، والمعايرة اليودية بـ Na₂S₂O₃',
      en: 'KMnO₄ standardization with hot oxalate, Fe²⁺ assay & iodometry with Na₂S₂O₃',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 650,
    estimatedMinutes: 16,
    storyCase: {
      ar: 'يطلب منك قسم ضبط الجودة تقييس محلول KMnO₄ القياسي بالأوكسالات المسخّنة إلى 60–70 °C، ثم تقدير تركيز أيون الحديدوز Fe²⁺ المجهول، وأخيراً تنفيذ معايرة يودية باستخدام Na₂S₂O₃ 0.1000 M وكاشف النشاء.',
      en: 'Your QC lab asks you to standardize KMnO₄ against heated oxalate (60–70 °C), assay an unknown Fe²⁺ sample, and execute an iodometric titration using 0.1000 M Na₂S₂O₃ with delayed starch indication.',
    },
    scientificBrief: {
      ar: 'منصة لمسية خالصة من شاشة واحدة بدون أزرار إضافة: املأ السحاحة، أخرج فقاعة الهواء، حمّض بـ H₂SO₄، سخّن الدورق على السخّان، أدر صنبور السحاحة وحرّك الدورق دائرياً حتى نقطة التكافؤ الدقيقة، ثم افتح التقرير وتشريح الأخطاء وجسر الواقع.',
      en: 'Zero-scroll tactile workbench with pure drag/rotate gestures: fill burette, bleed tip air bubble, acidify with H₂SO₄, heat oxalate on hotplate, rotate the SVG stopcock while swirling to endpoint, and review QC autopsy & Reality Bridge.',
    },
    learningObjectives: [
      {
        ar: 'تفسير ضرورة التحميض بـ 1 M H₂SO₄ لتفادي ترسب MnO₂ البني وتأكسد Cl⁻ من HCl',
        en: 'Explain why 1 M H₂SO₄ prevents brown MnO₂ precipitation and HCl Cl₂ side-reaction',
      },
      {
        ar: 'إتقان قراءة الحافة العليا للمحاليل المعتمة (KMnO₄) وقاع التقعّر للمحاليل الشفافة (Na₂S₂O₃)',
        en: 'Distinguish top-of-meniscus reading for opaque KMnO₄ from bottom-of-meniscus for clear Na₂S₂O₃',
      },
      {
        ar: 'تأخير إضافة كاشف النشاء 1% حتى الأصفر القشّي الباهت لمنع خطأ الاحتجاز (+4.5%)',
        en: 'Delay 1% starch addition until pale straw yellow to avoid iodine-trapping overshoot (+4.5%)',
      },
    ],
  },
  {
    id: 'uv-vis-beer-lambert',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'analytical-chemistry',
    subCategories: ['analytical-chemistry', 'pharma-qc'],
    level: 'university',
    secondaryLevels: ['professional'],
    thumbnailKey: 'uv-vis-beer-lambert',
    techniques: [
      { ar: 'مطيافية الأشعة المرئية وفوق البنفسجية (\u2066UV-Vis\u2069)', en: 'UV-Vis Spectrophotometry' },
      { ar: 'تعيين \u2066λ_max\u2069 ومنحنى معايرة بير–لامبرت', en: 'λ_max Scan & Beer-Lambert Curve' },
      { ar: 'تخفيف العينات فوق الحد الخطي (\u20661:2 DF=2\u2069)', en: 'High-Absorbance 1:2 Dilution' },
    ],
    order: 47,
    title: {
      ar: 'مطيافية UV-Vis وقانون بير–لامبرت (برمنغنات البوتاسيوم)',
      en: 'UV-Vis Spectrophotometry & Beer-Lambert Law (KMnO₄)',
    },
    subtitle: {
      ar: 'تصفير الكوفيت الضوئي، مسح طيف KMnO₄ عند 525 nm، منحنى المعايرة وتخفيف المجهول B (1:2)',
      en: 'Optical cuvette blanking, KMnO₄ 525 nm λ_max scan, calibration curve & 1:2 dilution of Unknown B',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 650,
    estimatedMinutes: 16,
    storyCase: {
      ar: 'يطلب قسم ضبط الجودة التحليلي تحديد تركيز عينتين مجهولتين من \u2066KMnO₄\u2069 باستخدام مطياف \u2066UV-Vis\u2069 أحادي الحزمة. يجب تصفير المحلول الفارغ وتنظيف الأوجه الشفافة وإخراج فقاعات الهواء وتوجيه الكوفيت الصحيح، ثم تخفيف العينة B المركزّة بنسبة \u20661:2\u2069 لإرجاعها إلى النطاق الخطي لقانون بير–لامبرت.',
      en: 'Analytical QC requests quantification of two unknown KMnO₄ samples using a single-beam UV-Vis spectrophotometer. Zero the blank, clean optical faces, remove bubbles, orient clear windows along the beam, and dilute concentrated Unknown B (1:2) back into the Beer-Lambert linear range.',
    },
    scientificBrief: {
      ar: 'منصة لمسية خالصة من شاشة واحدة دون أزرار إضافة: اسحب ورق العدسات لمسح البصمات، انقر على الفقاعات لإخراجها، أدر الكوفيت لتوجيه الوجه الشفاف، افتح الغطاء واسحب الكوفيت للحجرة، حرّك مقبض الطول الموجي لتحديد \u2066525 nm\u2069، وخفّف العينة B بنسبة \u20661:2\u2069 قبل إصدار التقرير وجسر الواقع.',
      en: 'Zero-scroll tactile workbench with pure pointer gestures: wipe smudges with lens tissue, tap to pop air bubbles, rotate frosted faces, slide the lid & drop cuvettes in, sweep the wavelength dial to 525 nm, and dilute Unknown B 1:2 before reviewing the QC autopsy & Reality Bridge.',
    },
    learningObjectives: [
      {
        ar: 'تحديد \u2066λ_max = 525 nm\u2069 لمحلول \u2066KMnO₄\u2069 وتفسير العلاقة اللونية التكميلية بين الضوء الأخضر الممتص واللون البنفسجي المرئي',
        en: 'Identify λ_max = 525 nm for KMnO₄ and explain complementary green absorption versus purple transmission',
      },
      {
        ar: 'تشخيص أخطاء التحضير البصري (نسيان التصفير، البصمة، فقاعة الهواء، الوجه المعتم، الغطاء المفتوح) وقياس أثرها الكمي على الامتصاصية',
        en: 'Diagnose optical preparation errors (no blank, smudge, bubble, frosted face, open lid) and their ΔA biases',
      },
      {
        ar: 'تطبيق قانون بير–لامبرت وتخفيف \u20661:2\u2069 (\u2066DF = 2\u2069) عند تجاوز \u2066A > 1.0\u2069 لتفادي انحراف الضوء الشارد وتحقيق دقة \u2066±3.0%\u2069',
        en: 'Apply Beer-Lambert regression and 1:2 dilution (DF = 2) when A > 1.0 to avoid stray-light nonlinearity within ±3.0%',
      },
    ],
  },
  {
    id: 'biomolecules-qualitative-tests',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'biochemistry',
    subCategories: ['analytical-chemistry', 'immunology-biochem'],
    level: 'university',
    secondaryLevels: ['beginner', 'professional'],
    thumbnailKey: 'biomolecules-qualitative-tests',
    techniques: [
      { ar: 'كاشف \u2066Benedict\u2069 والحمام المائي (\u206695 °C\u2069)', en: 'Benedict Assay & Boiling Bath (95 °C)' },
      { ar: 'معقد \u2066Biuret\u2069 واختبار \u2066Lugol\u2069 لليود', en: 'Biuret Complex & Lugol Iodine Test' },
      { ar: 'صبغة \u2066Sudan III\u2069 لليبيدات والعيّنة المجهولة', en: 'Sudan III Lipid Ring & Unknown ID' },
    ],
    order: 48,
    title: {
      ar: 'الكشف النوعي عن الجزيئات الحيوية (بندكت، بيوريت، لوغول وسودان)',
      en: 'Qualitative Biomolecules Assay (Benedict, Biuret, Lugol & Sudan III)',
    },
    subtitle: {
      ar: 'كشف السكريات المرجِعة والبروتينات والنشاء والدهون في عيّنة مجهولة مع مصفوفة الاستدلال',
      en: 'Screen reducing sugars, proteins, starch & lipids in an unknown sample with deduction matrix',
    },
    difficulty: 'beginner',
    isFree: true,
    xpReward: 600,
    estimatedMinutes: 12,
    storyCase: {
      ar: 'أرسل مختبر الكيمياء الحيوية عيّنة غذائية مجهولة لتحديد محتواها النوعي من الكربوهيدرات المرجِعة والبروتينات والنشاء والليبيدات عبر أربعة كواشف قياسية (\u2066Benedict, Biuret, Lugol, Sudan III\u2069). احرص على تثبيت الملقط الخشبي عند غليان \u2066Benedict\u2069 وعدم تسخين أنبوب \u2066Lugol\u2069.',
      en: 'The biochemistry lab received an unknown food specimen requiring qualitative screening for reducing sugars, proteins, starch, and lipids using Benedict, Biuret, Lugol, and Sudan III reagents. Clamp T1 before boiling and keep Lugol at room temperature.',
    },
    scientificBrief: {
      ar: 'منضدة لمسية خالصة من 4 مراحل بدون أزرار تنفيذ مخبرية في التحضير والتفاعل: اسحب العيّنة (\u20662.0 mL\u2069) والكواشف الأربعة، ثبّت الملقط وانقل \u2066T1\u2069 إلى الحمام المائي (\u206695.0 °C • 3:00 د\u2069)، دوّر \u2066Biuret\u2069 و\u2066Lugol\u2069 ورجّ \u2066Sudan III\u2069 المسدود، ثم طابق القراءات لتحديد العيّنة المجهولة.',
      en: 'Four-scene tactile workbench with zero button-based lab actions in Scenes 1–2: pour 2.0 mL unknown sample and dispense 4 reagents, clamp & boil Benedict at 95.0 °C for 3:00 min, swirl Biuret/Lugol, vigorously shake stoppered Sudan III, then match the profile to identify the unknown.',
    },
    learningObjectives: [
      {
        ar: 'تمييز السكريات المرجِعة عن السكروز غير المرجع باستخدام كاشف \u2066Benedict\u2069 عند الغليان (\u206685–100 °C\u2069 لمدة \u20662–3\u2069 دقائق)',
        en: 'Distinguish reducing sugars from non-reducing sucrose with boiled Benedict reagent (85–100 °C, 2–3 min)',
      },
      {
        ar: 'تفسير شرط الرابطتَين الببتيديتَين (\u2066≥ 2\u2069) في \u2066Biuret\u2069 وانحسار لون \u2066Lugol\u2069 العكسي بالحرارة',
        en: 'Explain the ≥ 2 peptide-bond requirement in Biuret and heat-reversible fading of Lugol starch complex',
      },
      {
        ar: 'تشخيص أخطاء التحضير (نقص الغليان، غياب الملقط، تسخين \u2066Lugol\u2069، خلط الكواشف، إغفال رجّ \u2066Sudan III\u2069)',
        en: 'Diagnose under-boiling, missing tube clamp, heated Lugol, cross-reagent mix, and unshaken Sudan III errors',
      },
    ],
  },
  {
    id: 'bradford-protein-assay',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'biochemistry',
    subCategories: ['analytical-chemistry', 'immunology-biochem'],
    level: 'university',
    secondaryLevels: ['beginner', 'professional'],
    thumbnailKey: 'bradford-protein-assay',
    techniques: [
      { ar: 'تحضير قياسيات \u2066BSA (0.20–1.00 mg/mL)\u2069 وصبغ \u2066Coomassie G-250\u2069', en: 'BSA Standards (0.20–1.00 mg/mL) & Coomassie G-250' },
      { ar: 'التصفير على فراغ الكاشف \u2066S0\u2069 عند \u2066595 nm\u2069', en: 'Reagent Blank (S0) Zeroing at 595 nm' },
      { ar: 'كشف استنزاف الصبغ وتخفيف \u2066Unknown B (1:2)\u2069', en: 'Dye-Depletion Detection & 1:2 Dilution' },
    ],
    order: 49,
    title: {
      ar: 'فحص برادفورد للبروتين (منحنى معايرة BSA عند 595 nm)',
      en: 'Bradford Protein Assay (BSA Calibration Curve at 595 nm)',
    },
    subtitle: {
      ar: 'قياس تركيز البروتين الكلي باستخدام Coomassie G-250 وتفادي فخاخ التصفير والخلايا واستنزاف الصبغ',
      en: 'Quantify total protein with Coomassie G-250 while avoiding blanking, cuvette, and over-range traps',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 650,
    estimatedMinutes: 15,
    storyCase: {
      ar: 'أرسل قسم تنقية البروتين عيّنتين مجهولتين (\u2066Unknown A\u2069 و\u2066Unknown B\u2069) لقياس التركيز الكلي بطريقة برادفورد. استخدم قياسيات \u2066BSA\u2069، صفّر على فراغ الكاشف \u2066S0\u2069 (وليس الماء المقطر)، واختر خلايا \u20661.00 cm\u2069 مطابقة.',
      en: 'The protein purification team sent Unknown A and Unknown B for total protein quantification by Bradford assay. Build a BSA curve, zero on reagent blank S0 (not dH₂O), and use matched 1.00 cm cuvettes.',
    },
    scientificBrief: {
      ar: 'أربع مراحل لمسية كاملة بدون أزرار تنفيذ مخبرية: حضّر قياسيات \u2066S0–S5\u2069 مع تغيير الرؤوس وأضف \u2066Coomassie G-250\u2069، صفّر عند \u2066595 nm\u2069، اقرأ \u2066Unknown A/B\u2069 وخفّف \u2066B (1:2)\u2069، ثم سلّم حسابات الانحدار الخطي.',
      en: 'Four-scene tactile assay with zero action buttons in Scenes 1–3: pipette S0–S5 with tip changes, pour Coomassie G-250, incubate 5:00 min, zero on S0 at 595 nm, read Unknown A/B and dilute B 1:2, then submit regression calculations.',
    },
    learningObjectives: [
      {
        ar: 'تفسير انزياح الامتصاص من \u2066465 nm\u2069 (بني محمر) إلى \u2066595 nm\u2069 (أزرق أنيوني) عند ارتباط \u2066Coomassie G-250\u2069 بالبروتين',
        en: 'Explain the 465 nm (reddish-brown) to 595 nm (anionic blue) shift upon Coomassie G-250 binding',
      },
      {
        ar: 'التمييز بين التصفير على فراغ الكاشف \u2066S0\u2069 والتصفير الخاطئ على \u2066dH₂O (+0.450 A)\u2069',
        en: 'Distinguish proper S0 reagent blank zeroing from dH₂O zeroing (+0.450 A offset)',
      },
      {
        ar: 'معالجة القراءات فوق الحد الخطي (\u2066> 1.00 mg/mL\u2069) عبر التخفيف \u20661:2\u2069 والضرب بمعامل \u2066DF = 2\u2069',
        en: 'Correct over-range readings (> 1.00 mg/mL) with 1:2 dilution and DF = 2 multiplication',
      },
    ],
  },
  {
    id: 'tlc-rf-chromatography',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'analytical-chemistry',
    subCategories: ['analytical-chemistry', 'pharma-qc'],
    level: 'university',
    secondaryLevels: ['beginner', 'professional'],
    thumbnailKey: 'tlc-rf-chromatography',
    techniques: [
      { ar: 'طور متحرك \u2066EtOAc : n-Hexane : AcOH (70:28:2)\u2069 وإشباع البخار', en: 'Mobile Phase EtOAc : n-Hexane : AcOH (70:28:2) & Vapor Saturation' },
      { ar: 'تنقيط \u2066Silica Gel 60 F₂₅₄\u2069 بأنبوب شعري جديد لكل قنينة', en: 'Silica Gel 60 F₂₅₄ Spotting with Fresh Capillaries' },
      { ar: 'الكشف بـ \u2066UV 254 / 365 nm\u2069 وبخار \u2066I₂\u2069 وحساب \u2066Rf\u2069', en: 'UV 254 / 365 nm, I₂ Vapor Detection & Rf Measurement' },
    ],
    order: 50,
    title: {
      ar: 'كروماتوغرافيا الطبقة الرقيقة (TLC) وحساب Rf',
      en: 'Thin-Layer Chromatography (TLC) & Rf Determination',
    },
    subtitle: {
      ar: 'كشف هوية ونقاء مسكنات الألم (الأسبرين، الباراسيتامول، الكافيين وحمض الساليسيليك) وفق USP <621>',
      en: 'Analgesic API identity & salicylic acid impurity limit check per USP <621> / Ph. Eur. 2.2.27',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 620,
    estimatedMinutes: 9,
    storyCase: {
      ar: 'وصلت عيّنة مجهولة \u2066U (10.0 mg/mL)\u2069 لمراقبة جودة أقراص الأسبرين. حضّر الطور المتحرك داخل خزانة الأبخرة، نقّط المعايير \u2066S1–S4\u2069 وحد \u20661% Lim\u2069، طوّر الصفيحة، اكشف البقع، واحسب \u2066Rf\u2069.',
      en: 'An unknown tablet/API extract U (10.0 mg/mL) arrived for QC identity & purity testing. Prepare 70:28:2 eluent in the fume hood, co-spot S1–S4 and 1% Lim, develop, detect under UV/I₂, and calculate Rf.',
    },
    scientificBrief: {
      ar: 'خمس مراحل لمسية: إمالة وسكب المذيبات، التنقيط بالشعري، التطوير وتحديد الجبهة المبللة، الكشف الآمن بـ \u2066UV 254 / 365 nm\u2069 و\u2066I₂\u2069، ثم قياس \u2066Rf\u2069 بالمسطرة الميليمترية.',
      en: 'Five tactile stages: tilt-and-pour chamber saturation, capillary spotting, development & wet-front marking, shielded UV 254/365 nm & I₂ vapor detection, and mm-ruler Rf analysis.',
    },
    learningObjectives: [
      {
        ar: 'شرح مبدأ الطور العادي على \u2066Silica Gel 60 F₂₅₄\u2069 ودور حمض الخليك في منع تذيّل \u2066-COOH\u2069',
        en: 'Explain normal-phase retention on Silica Gel 60 F₂₅₄ and acetic acid -COOH tailing suppression',
      },
      {
        ar: 'التمييز بين إخماد التألق عند \u2066UV 254 nm\u2069 والتألق الأزرق للساليسيليك عند \u2066UV 365 nm\u2069',
        en: 'Distinguish UV 254 nm quenching from bright blue salicylic acid fluorescence at UV 365 nm',
      },
      {
        ar: 'حساب \u2066Rf = d_spot / d_front\u2069 من خط الرصاص والتحقق من حد شائبة \u20661%\u2069',
        en: 'Compute Rf = d_spot / d_front from the pencil origin line and verify the 1% impurity limit',
      },
    ],
  },
  {
    id: 'enzyme-engineering-lab',
    category: 'tests',
    track: 'medical',
    discipline: 'biochemistry',
    subCategories: ['molecular-biology', 'immunology-biochem', 'food-dairy'],
    level: 'university',
    secondaryLevels: ['beginner', 'professional'],
    thumbnailKey: 'enzyme-engineering-lab',
    techniques: [
      { ar: 'استخلاص بارد بـ Standard A (TARE) و Standard B (MagneticStirrerBeaker)', en: 'Cold Extraction: Standard A (TARE) & Standard B (MagneticStirrerBeaker)' },
      { ar: '4 إنزيمات: Catalase · Amylase · Bromelain · Invertase', en: '4 Presets: Catalase · Amylase · Bromelain · Invertase' },
      { ar: 'حركية Michaelis–Menten و Lineweaver–Burk وتحدّي التشخيص المجهول', en: 'Michaelis–Menten, Lineweaver–Burk & Mystery Diagnosis' },
    ],
    order: 52,
    title: {
      ar: 'هندسة الإنزيمات والاستخلاص الاقتصادي والحركية',
      en: 'Enzyme Engineering, Frugal Extraction & Kinetics (#46)',
    },
    subtitle: {
      ar: 'استخلاص بارد، 4 إنزيمات متباينة، 3 أنماط تدريب، ومنحنيات Km و Vmax والتثبيط التنافسي وغير التنافسي',
      en: 'Frugal extraction, 4 contrasting enzymes, 3 training styles, and interactive Km/Vmax & inhibition kinetics',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 760,
    estimatedMinutes: 14,
    storyCase: {
      ar: 'مختبر متعدد المسارات يجمع 4 إنزيمات (الكاتالاز، الأميلاز، البروميلين، الإنفرتاز) عبر الاستخلاص البارد والمقايسة الثلاثية (طازج/مغلي/سالب) ودراسة حركية Km و Vmax وتشخيص عيّنة مجهولة.',
      en: 'A modular lab covering 4 enzymes (Catalase, Amylase, Bromelain, Invertase) across frugal cold extraction, 3-tube assays, #46 kinetics/inhibition, and randomized mystery diagnosis.',
    },
    scientificBrief: {
      ar: 'خمس مراحل تفاعلية: الموقع الفعّال والتلاؤم المستحث، الوزن التحليلي والتحريك المغناطيسي ومعايرة pH، المقايسة الخاصة بكل إنزيم، أقراص الحرارة وpH و[S] ومنحنيي Michaelis–Menten وLineweaver–Burk، ثم التقرير وجسر الواقع.',
      en: 'Five tactile stages: active-site explorer, Standard A balance & Standard B magnetic stirrer extraction, preset-specific dynamic assays, rotary kinetics dials & dual SVG plots, and final report + Reality Bridge.',
    },
    learningObjectives: [
      {
        ar: 'تنفيذ استخلاص بارد سليم وتجنّب التمسّخ الحراري أو تخطّي TARE',
        en: 'Perform cold-chain enzyme extraction avoiding heat denaturation and TARE skips',
      },
      {
        ar: 'حساب تركيز المنظّم والفعالية الحجمية U/mL والفعالية النوعية U/mg',
        en: 'Calculate buffer molarity, volumetric activity (U/mL), and specific activity (U/mg)',
      },
      {
        ar: 'تمييز المثبّط التنافسي عن غير التنافسي على منحنيي Michaelis–Menten و Lineweaver–Burk',
        en: 'Distinguish competitive vs. non-competitive inhibition on Michaelis–Menten and Lineweaver–Burk plots',
      },
    ],
  },
  {
    id: 'distillation-lle',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'analytical-chemistry',
    subCategories: ['analytical-chemistry', 'biochem-immunology'],
    level: 'university',
    secondaryLevels: ['beginner', 'professional'],
    thumbnailKey: 'distillation-lle',
    techniques: [
      { ar: 'التقطير التجزيئي بعمود Vigreux ومنحنى T مقابل V', en: 'Vigreux Fractional Distillation & Live T vs V Curve' },
      { ar: 'قمع الفصل (EtOAc / CH₂Cl₂) وتنفيس CO₂ وكسر المستحلب', en: 'Separatory Funnel (EtOAc / CH₂Cl₂), CO₂ Vent & Brine Rescue' },
      { ar: 'Standard B (MagneticStirrerBeaker) و Standard A (TARE / Na₂SO₄)', en: 'Standard B (MagneticStirrerBeaker) & Standard A (TARE / Na₂SO₄)' },
    ],
    order: 53,
    title: {
      ar: 'التقطير التجزيئي والاستخلاص السائل-السائل',
      en: 'Fractional Distillation & Liquid-Liquid Extraction (#12)',
    },
    subtitle: {
      ar: 'فصل الإيثانول/الماء بعمود Vigreux ثم استخلاص حمض البنزويك بالتوازن الحمضي-القاعدي والتجفيف والوزن التحليلي',
      en: 'Separate ethanol/water on a Vigreux column, extract benzoic acid via acid-base LLE, dry with Na₂SO₄, and weigh % Recovery',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 780,
    estimatedMinutes: 15,
    storyCase: {
      ar: 'مختبر عضوي وتحليلي متكامل يدرّبك على تركيب منظومة التقطير التجزيئي وتجنب أخطاء الغليان والضغط، ثم استخلاص حمض البنزويك بين EtOAc أو CH₂Cl₂ والطور المائي مع كسر المستحلب وتحميضه وترسيبه ووزنه.',
      en: 'An integrated organic & analytical lab teaching safe fractional distillation setup, acid-base LLE across EtOAc/CH₂Cl₂ flips, CO₂ venting, emulsion rescue, HCl crystallization, and anhydrous Na₂SO₄ drying.',
    },
    scientificBrief: {
      ar: 'خمس مراحل تفاعلية: تركيب الحاضنة (أحجار الغليان، بصيلة الترمومتر، خراطيم IN/OUT)، تشغيل التقطير وقرص التسخين الدوّار، قمع الفصل وتنفيس CO₂ واختبار قطرة الماء، التحميض بـ MagneticStirrerBeaker ثم الميزان التحليلي TARE، ثم التقرير وجسر الواقع.',
      en: 'Five tactile stages: fume-hood assembly, live rotary-dial distillation curve, separatory funnel extraction with CO₂ venting & water-drop test, Standard B acidification & Standard A balance weighing, and quantitative report + Reality Bridge.',
    },
    learningObjectives: [
      {
        ar: 'تركيب منظومة التقطير التجزيئي بأمان وتحديد حد نقاوة الأزيوتروب (~95.6% w/w)',
        en: 'Assemble fractional distillation safely and explain the ~95.6% w/w ethanol-water azeotrope limit',
      },
      {
        ar: 'تنفيذ استخلاص حمضي-قاعدي مع تنفيس CO₂ وكسر المستحلب وتحديد الطبقة المائية بالكثافة',
        en: 'Perform acid-base LLE with CO₂ venting, brine rescue, and density-based layer identification',
      },
      {
        ar: 'حساب % Recovery وكفاءة الاستخلاص المتعدد q_n باستخدام معادلة التجزئة K_D',
        en: 'Calculate % Recovery and multi-step extraction efficiency q_n via partition law K_D',
      },
    ],
  },
  {
    id: 'aspirin-synthesis-lab',
    category: 'tests',
    track: 'pharma-qc',
    discipline: 'analytical-chemistry',
    subCategories: ['analytical-chemistry', 'pharma-qc'],
    level: 'university',
    secondaryLevels: ['beginner', 'professional'],
    thumbnailKey: 'aspirin-synthesis-lab',
    techniques: [
      { ar: 'وزن تحليلي بـ \u2066TARE\u2069 وملعقة (\u2066Standard A\u2069) وإمالة سكب المذيبات', en: 'Analytical Weighing w/ TARE & Spatula (Standard A) + Tilt-Pouring' },
      { ar: 'الأستلة، الترشيح التفريغي، وإعادة التبلور بـ \u206695% EtOH / DI\u2069', en: 'Acetylation, Vacuum Filtration & EtOH/Water Recrystallization' },
      { ar: 'اختبار نقاوة \u2066FeCl₃\u2069 ونقطة الانصهار الشعرية \u2066135–136 °C\u2069', en: 'FeCl₃ Purity Test & Capillary Melting Point (135–136 °C)' },
    ],
    order: 51,
    title: {
      ar: 'تخليق الأسبرين وإعادة التبلور ونقطة الانصهار',
      en: 'Aspirin Synthesis, Recrystallization & Melting Point',
    },
    subtitle: {
      ar: 'اصطناع حمض أسيتيل الساليسيليك من حمض الساليسيليك وانهيدريد الأسيتيك، التنقية، التحقق بـ FeCl₃ والانصهار',
      en: 'Synthesize acetylsalicylic acid, recrystallize, quantify % yield, and verify purity by FeCl₃ & capillary M.P.',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 680,
    estimatedMinutes: 12,
    storyCase: {
      ar: 'انطلاقاً من فحص \u2066TLC (#10)\u2069، كلّفك المختبر بتخليق دفعة جديدة من الأسبرين النقي: زن \u2066Salicylic acid\u2069 على الميزان التحليلي، أجرِ الأستلة بالحفّاز \u206685% H₃PO₄\u2069، رشّح وأعد البلورة، ثم أثبت النقاوة عبر \u2066FeCl₃\u2069 ونقطة الانصهار الشعرية.',
      en: 'Bridging from TLC (#10), synthesize a pure Aspirin batch: weigh salicylic acid on the analytical balance, acetylate with 85% H₃PO₄ catalyst, filter & recrystallize, calculate % yield, and verify purity by FeCl₃ & capillary melting point.',
    },
    scientificBrief: {
      ar: 'خمس مراحل تفاعلية حقيقية: وزن تحليلي ومزج حامضي مع تسخين مائي، إخماد بالماء المثلج وترشيح تفريغي، إعادة بلورة بالإيثانول الدافئ والتبريد المتدرج، تجفيف واختبار \u2066FeCl₃\u2069، ثم تعبئة أنبوب شعري ومراقبة الانصهار.',
      en: 'Five tactile stages: analytical weighing & catalyzed acetylation, ice quench & Büchner vacuum filtration, EtOH/water recrystallization, oven drying + dry weighing + FeCl₃ test, and capillary melting point ramp.',
    },
    learningObjectives: [
      {
        ar: 'تحديد الكاشف المحدّ وحساب المردود النظري والنسبة المئوية \u2066% Yield\u2069 بعد تجفيف البلورات',
        en: 'Identify the limiting reagent and compute theoretical yield & % Yield from dried crystals',
      },
      {
        ar: 'تفسير أخطاء إعادة التبلور (الماء الساخن، زيادة الإيثانول، الصدمة الثلجية، الترشيح السطحي)',
        en: 'Diagnose recrystallization traps (hot-water wash loss, excess EtOH, shock-chill occlusion, suck-back)',
      },
      {
        ar: 'استخدام اختبار \u20661% FeCl₃\u2069 ونقطة الانصهار الشعرية (\u2066135–136 °C\u2069) للحكم على نقاوة الأسبرين',
        en: 'Verify product purity using 1% FeCl₃ phenol test and slow-ramp capillary melting point (135–136 °C)',
      },
    ],
  },
  {
    id: 'plasmid-genetic-circuits',
    category: 'tests',
    track: 'medical',
    discipline: 'biochemistry',
    subCategories: ['molecular-biology', 'immunology-biochem'],
    level: 'university',
    secondaryLevels: ['beginner', 'professional'],
    thumbnailKey: 'plasmid-genetic-circuits',
    techniques: [
      { ar: 'تصميم بلازميد \u2066SBOL\u2069 واللحام بإنزيم \u2066T4 DNA Ligase\u2069', en: 'SBOL Plasmid Design & T4 DNA Ligase' },
      { ar: 'بوابات المنطق الحيوي \u2066NOT (TetR)\u2069 و\u2066AND (Split-GFP)\u2069', en: 'NOT (TetR) & AND (Split-GFP) Logic Gates' },
      { ar: 'الزرع الانتقائي \u2066LB + Amp\u2069 والفحص بـ \u2066365 nm UV\u2069', en: 'Selective LB + Amp Plating & 365 nm UV' },
    ],
    order: 50,
    title: {
      ar: 'الدارات الجينية وتصميم البلازميد',
      en: 'Genetic Circuits & Plasmid Design',
    },
    subtitle: {
      ar: 'برمج خلايا E. coli بثلاث دارات حقيقية (Hello GFP • NOT • AND Split-GFP) واختبرها حيّاً وتحت 365 nm UV',
      en: 'Program E. coli with Hello GFP, NOT Inverter & AND Split-GFP circuits and verify under 365 nm UV',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 750,
    estimatedMinutes: 18,
    storyCase: {
      ar: 'صمّم بلازميداً دائرياً متكاملاً يعمل داخل \u2066E. coli\u2069 وفق ثلاث مهام متدرجة: تشغيل \u2066GFP\u2069 بـ \u2066IPTG\u2069، عاكس الإشارة \u2066NOT (TetR/pTet)\u2069، وبوابة \u2066AND\u2069 المزدوجة باستخدام \u2066Split-GFP (GFP1-10 + GFP11)\u2069.',
      en: 'Assemble functional circular plasmids in E. coli across 3 missions: IPTG-inducible Hello GFP, a TetR/pTet NOT inverter, and a bipartite Split-GFP AND gate.',
    },
    scientificBrief: {
      ar: 'أربع مراحل لمسية كاملة: تجميع أجزاء \u2066DNA\u2069 باتجاه \u20665\'→3\'\u2069 وإغلاق الشقوق بـ \u2066T4 Ligase\u2069، محاكاة حية لـ \u2066RNAP\u2069 والريبوسوم داخل الخلية، الزرع الانتقائي على \u2066LB + Amp\u2069 والفحص تحت \u2066365 nm UV\u2069، ثم تشخيص أعطال الدارة وجسر الواقع.',
      en: 'Four tactile scenes: 5\'→3\' plasmid assembly & T4 ligation, live animated E. coli execution, selective LB + Amp agar plating & 365 nm UV inspection, and bio-compiler autopsy + Reality Bridge.',
    },
    learningObjectives: [
      {
        ar: 'تركيب الوحدة الجينية القياسية (\u2066Promoter → RBS → CDS → Terminator\u2069) مع \u2066ori\u2069 و\u2066AmpR\u2069 وتوجيه \u20665\'→3\'\u2069',
        en: 'Assemble complete cassettes (Promoter → RBS → CDS → Terminator) with ori, AmpR, and 5\'→3\' polarity',
      },
      {
        ar: 'بناء عاكس الإشارة \u2066NOT\u2069 عبر \u2066TetR/pTet\u2069 وبوابة \u2066AND\u2069 عبر التكامل البنيوي \u2066GFP1-10 + GFP11\u2069',
        en: 'Implement a NOT inverter via TetR/pTet and an AND gate via Split-GFP (GFP1-10 + GFP11)',
      },
      {
        ar: 'تشخيص أخطاء التصميم الواقعية: التسريب القاعدي، غياب \u2066RBS\u2069، تسريب النسخ \u2066Read-through\u2069، والشقوق غير الملحومة',
        en: 'Diagnose basal leakiness, missing RBS, terminator read-through (-55% colonies), and un-ligated nicks',
      },
    ],
  },
  {
    id: 'clinical-elisa-diagnostics',
    category: 'tests',
    track: 'medical',
    discipline: 'biochemistry',
    subCategories: ['clinical-medical', 'immunology-biochem', 'molecular-biology'],
    level: 'university',
    secondaryLevels: ['professional'],
    thumbnailKey: 'sandwich-elisa',
    techniques: [
      { ar: 'سحب الدم الوريدي واختيار الأنبوب', en: 'Venipuncture & Tube Selection' },
      { ar: 'الطرد المركزي المتوازن', en: 'Balanced Centrifugation' },
      { ar: 'ELISA عند 450 nm واتخاذ القرار السريري', en: '450 nm ELISA & Dual Decision' },
    ],
    order: 43,
    title: {
      ar: 'سحب الدم الوريدي واختبار ELISA السريري التشخيصي (TSH / HBsAg)',
      en: 'Clinical Diagnostic ELISA & Phlebotomy (TSH / HBsAg)',
    },
    subtitle: {
      ar: 'من السحب الوريدي (SST أصفر) والطرد المركزي إلى قراءة OD₄₅₀ والقرار المخبري والسريري',
      en: 'From SST venipuncture and balanced centrifugation to OD₄₅₀ QC & dual clinical decision',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 620,
    estimatedMinutes: 14,
    storyCase: {
      ar: 'تستقبل منضدة التشخيص السريري حالات حقيقية (رضيعة مشتبه بقصور درقية/متلازمة داون، ومريض CML قبل علاج TKI) لإجراء السحب الوريدي وتجهيز المصل وتنفيذ ELISA الكمي والنوعي وإصدار قرار مخبري وسريري مزدوج.',
      en: 'The clinical diagnostics bench receives real patient cases (infant TSH screen ahead of Karyotyping, adult CML pre-TKI HBsAg screen) requiring venipuncture, serum prep, 96-well ELISA, QC verdict, and clinical next-step decision.',
    },
    scientificBrief: {
      ar: 'محاكاة لمسية خالصة من 4 مراحل بدون أزرار تنفيذ مخبرية: تحقق من الباركود واسحب الدم بأنبوب SST الأصفر، افصل المصل في طارد مركزي متوازن، نفّذ ELISA بالماصّة الدقيقة ومشط الغسيل والحاضنة وقارئ 450 nm، ثم احسب S/CO وقدّم القرار المزدوج وراجع جسر الواقع.',
      en: 'Four-scene tactile clinical workflow with zero button-based lab actions: verify ID & draw into Yellow SST, balance-centrifuge serum, execute micropipette/tip-change/wash/incubator/450 nm reader ELISA, then compute S/CO, submit Dual Decision & explore the Reality Bridge.',
    },
    learningObjectives: [
      {
        ar: 'اختيار أنبوب Vacutainer الصحيح (SST للـ ELISA، EDTA للـ PCR، Heparin للـ Karyotyping) وتفادي الانحلال الدموي',
        en: 'Select the proper Vacutainer tube (Yellow SST for ELISA, EDTA for PCR, Heparin for Karyotyping) and avoid hemolysis',
      },
      {
        ar: 'ضبط جودة ELISA عبر تغيير الأطراف المعقّمة والغسيل 3× وإضافة H₂SO₄ قبل القراءة عند 450 nm',
        en: 'Maintain ELISA QC with fresh tips, 3× PBST washing, and H₂SO₄ stop solution prior to 450 nm reading',
      },
      {
        ar: 'تفسير نسبة S/CO وضوابط NC/PC وإصدار حكم مختبر صحيح مع قرار سريري مناسب لكل حالة',
        en: 'Interpret S/CO ratio and NC/PC controls to issue both a valid lab QC verdict and appropriate clinical action',
      },
    ],
  },
  {
    id: 'clinical-pcr-electrophoresis',
    category: 'tests',
    track: 'medical',
    discipline: 'biochemistry',
    subCategories: ['clinical-medical', 'molecular-biology'],
    level: 'university',
    secondaryLevels: ['professional'],
    thumbnailKey: 'pcr-gel',
    techniques: [
      { ar: 'استخلاص DNA بعمود السيليكا وMicro-UV', en: 'Spin-Column DNA & Micro-UV Spec' },
      { ar: 'تفاعل PCR والمبرمج الحراري', en: 'PCR Master Mix & Thermal Cycler' },
      { ar: 'رحلان 1.5% أجاروز وUV', en: '1.5% Agarose Gel & UV Sizing' },
    ],
    order: 44,
    title: {
      ar: 'استخلاص DNA وتضخيم PCR والرحلان الكهربائي (D21S11 / BCR-ABL1)',
      en: 'DNA Extraction, PCR & Agarose Gel Electrophoresis (D21S11 / BCR-ABL1)',
    },
    subtitle: {
      ar: 'من أنبوب EDTA البنفسجي وقياس A₂₆₀/A₂₈₀ إلى 35 دورة PCR وقراءة الحزم تحت UV',
      en: 'From Purple EDTA & A₂₆₀/A₂₈₀ purity to 35-cycle PCR and UV bp band sizing',
    },
    difficulty: 'intermediate',
    isFree: true,
    xpReward: 640,
    estimatedMinutes: 16,
    storyCase: {
      ar: 'تستقبل وحدة التشخيص الجزيئي عينات مرضى CML (BCR-ABL1) ومتلازمة داون (D21S11) والشاهد السليم لتنفيذ السحب بأنبوب EDTA، واستخلاص DNA، وإعداد PCR، والرحلان الكهربائي وقراءة UV وإصدار القرار المزدوج.',
      en: 'The molecular diagnostics bench processes CML (BCR-ABL1), Down syndrome (D21S11), and healthy control specimens through EDTA phlebotomy, spin-column extraction, PCR setup, 1.5% agarose gel electrophoresis, UV sizing, and dual clinical verdict.',
    },
    scientificBrief: {
      ar: 'محاكاة لمسية خالصة من 4 مراحل بدون أزرار تنفيذ مخبرية: اسحب أنبوب EDTA، استخلص DNA وقس A₂₆₀/A₂₈₀، اضبط حرارة الالتحام على 58 °C في المبرمج الحراري، اسحب مشط الهلام وصِل الأقطاب (Run to Red)، ثم قِس الحزم بالمسطّرة تحت UV.',
      en: 'Four-scene tactile molecular workflow with zero button-based lab actions: draw Purple EDTA, extract DNA & read Micro-UV purity, set 58 °C annealing on the cycler, pull gel comb & plug electrodes (Run to Red), and size bands with the draggable bp ruler under UV.',
    },
    learningObjectives: [
      {
        ar: 'تفسير أهمية أنبوب EDTA البنفسجي مقابل تثبيط Heparin لإنزيم Taq وفشل SST في توفير DNA',
        en: 'Explain why Purple EDTA protects DNA while Green Heparin poisons Taq and Yellow SST yields negligible DNA',
      },
      {
        ar: 'ضبط درجة الالتحام المثلى (58 °C) وتغيير أطراف الماصّة لتفادي تلوّث الشاهد السلبي NTC',
        en: 'Dial optimal 58 °C annealing and eject tips to prevent NTC carryover contamination',
      },
      {
        ar: 'تطبيق قاعدة Run to Red (− → +) وتحديد أحجام الحزم بوحدة bp وإصدار قرار مخبري وسريري مزدوج',
        en: 'Apply Run to Red (− → +), measure bands in bp against a 100–1000 bp ladder, and submit a dual verdict',
      },
    ],
  },
  {
    id: 'clinical-karyotyping-cytogenetics',
    category: 'tests',
    track: 'medical',
    discipline: 'biochemistry',
    subCategories: ['clinical-medical', 'molecular-biology'],
    level: 'university',
    secondaryLevels: ['professional'],
    thumbnailKey: 'bio-physics',
    techniques: [
      { ar: 'زراعة RPMI-1640 وPHA', en: 'RPMI-1640 & PHA Lymphocyte Culture' },
      { ar: 'حصاد Colcemid / KCl / G-Banding', en: 'Colcemid, KCl & G-Banding' },
      { ar: 'تنميط 46/47 صبغياً وISCN', en: '46/47-Chromosome Karyogram & ISCN' },
    ],
    order: 45,
    title: {
      ar: 'الوراثة الخلوية والتنميط النووي الكامل (G-Banding)',
      en: 'Cytogenetics & Full Karyotyping (G-Banding)',
    },
    subtitle: {
      ar: 'من أنبوب Heparin الأخضر وزراعة 72 ساعة إلى ترتيب 46/47 صبغياً وقراءة صيغة ISCN',
      en: 'From Green Heparin & 72h culture to full 46/47 pairing and ISCN nomenclature',
    },
    difficulty: 'advanced',
    isFree: true,
    xpReward: 680,
    estimatedMinutes: 18,
    storyCase: {
      ar: 'تستقبل وحدة الوراثة الخلوية عينات ليان (47,XX,+21)، وكريم (46,XY,t(9;22)(q34;q11.2))، وسامي (46,XY) لإجراء زراعة الخلايا اللمفاوية، والحصاد، وتلوين G-Banding، وترتيب كامل الصبغيات، وحساب المؤشر الانقسامي، وإصدار القرار المزدوج.',
      en: 'The cytogenetics bench processes Layan (47,XX,+21), Karim (46,XY,t(9;22)(q34;q11.2)), and Sami (46,XY) through live lymphocyte culture, harvest, G-banding, full 46/47-chromosome pairing, Mitotic Index calculation, and dual clinical decision-making.',
    },
    scientificBrief: {
      ar: 'تجربة لمسية كاملة بدون أزرار تنفيذ مخبرية: اسحب أنبوب Heparin الأخضر، ازرع الخلايا في RPMI-1640 مع PHA، عالجها بـ Colcemid وKCl وCarnoy، أسقط المعلّق من ارتفاع 40–60 cm، لوّن بـ Trypsin + Giemsa، ورتّب المجموعات الثماني (A–G+Sex) بالعدسة 1.8× مع التدوير 180°.',
      en: 'Zero-button tactile cytogenetics workflow: draw Green Sodium Heparin, culture in RPMI-1640 + PHA, arrest & swell with Colcemid/KCl/Carnoy, drop from 40–60 cm onto chilled glass, G-band with Trypsin + Giemsa, and sort all 8 chromosome groups (A–G+Sex) with a 1.8× loupe and tap-to-flip 180°.',
    },
    learningObjectives: [
      {
        ar: 'تفسير ضرورة أنبوب Heparin الأخضر مقابل فشل EDTA وSST في إعطاء أطوار استوائية',
        en: 'Explain why Green Sodium Heparin yields live metaphases while EDTA and SST yield 0 metaphases',
      },
      {
        ar: 'ربط ارتفاع إسقاط الشريحة وتلوين Trypsin + Giemsa بجودة الانتشار وأشرطة G-Bands',
        en: 'Connect slide drop height (40–60 cm) and Trypsin + Giemsa staining to spread clarity and G-banding',
      },
      {
        ar: 'تمييز تثلث الصبغي 21 وانتقال فيلادلفيا der(9)/der(22) وحساب المؤشر الانقسامي وصيغة ISCN',
        en: 'Identify Trisomy 21 and Philadelphia der(9)/der(22), calculate Mitotic Index, and report ISCN nomenclature',
      },
    ],
  },
  {
    id: 'full-patient-diagnostic-journey',
    category: 'tests',
    track: 'medical',
    discipline: 'biochemistry',
    subCategories: ['clinical-medical', 'molecular-biology'],
    level: 'university',
    secondaryLevels: ['professional'],
    thumbnailKey: 'patient-diagnostic-journey',
    techniques: [
      { ar: 'سحب CLSI ثلاثي الأنابيب', en: 'CLSI 3-Tube Order of Draw' },
      { ar: 'ELISA + PCR / Gel + Karyotyping', en: 'ELISA + PCR / Gel + Karyotyping' },
      { ar: 'قرار سريري موحّد', en: 'Unified Hospital Decision' },
    ],
    order: 46,
    title: {
      ar: 'رحلة التشخيص الطبي المتكاملة',
      en: 'Integrated Clinical Diagnostic Journey',
    },
    subtitle: {
      ar: 'حالة مستشفى واحدة تبدأ بسحب CLSI وتصل إلى التقرير التشخيصي الموحّد عبر الغرف الثلاث',
      en: 'One hospital case from a single CLSI 3-tube draw to a unified 3-modality diagnostic report',
    },
    difficulty: 'advanced',
    isFree: true,
    xpReward: 900,
    estimatedMinutes: 25,
    storyCase: {
      ar: 'تابع حالة المريض (ليان أو كريم أو الشاهد السليم) منذ سحب الدم الوريدي الثلاثي بترتيب CLSI عبر غرف ELISA وPCR/Gel والتنميط النووي، وانتهاءً بالتقرير الطبي الموحّد الذي يدمج جميع النتائج في خطة علاجية واحدة.',
      en: 'Follow one patient (Layan, Karim, or Healthy Control) from a single CLSI 3-tube venipuncture through connected ELISA, PCR/Gel, and Karyotyping rooms into a single unified hospital report.',
    },
    scientificBrief: {
      ar: 'مسار تشخيصي متصل ينقل حالة الأنابيب الفعلية (الترتيب CLSI، والانحلال الدموي، وأي تبديل بين الغرف) عبر المحطات الثلاث تلقائياً حتى إصدار القرار السريري الموحّد وكشف أطلس الواقع المدمج.',
      en: 'Connected diagnostic workflow carrying real tube state (CLSI order-of-draw, hemolysis, and room label assignments) directly into ELISA, PCR/Gel, and Karyotyping before the final integrated clinical verdict and combined Reality Bridge atlas.',
    },
    learningObjectives: [
      {
        ar: 'تطبيق ترتيب CLSI الصحيح: الأصفر SST ثم الأخضر Heparin ثم البنفسجي EDTA لمنع التلوث المتبادل',
        en: 'Execute exact CLSI Order of Draw (Yellow SST → Green Heparin → Purple EDTA) to prevent additive carryover',
      },
      {
        ar: 'تتبّع أثر تبديل الأنابيب أو الانحلال الدموي عبر الغرف المخبرية الثلاث المترابطة',
        en: 'Trace how swapped tube assignments or hemolysis propagate into ELISA, PCR/Gel, and Karyotyping rooms',
      },
      {
        ar: 'دمج نتائج S/CO وحزم bp وصيغة ISCN في قرار سريري نهائي موحّد وآمن للمريض',
        en: 'Synthesize S/CO, bp bands, and ISCN nomenclature into one safe unified patient action plan',
      },
    ],
  },
];

/**
 * Placeholder PRO / upcoming simulations that do not yet have a dedicated
 * interactive bench. Opening them (including in Admin Mode) displays the
 * Coming Soon — In Development preview modal instead of falling back to the
 * microbiology Petri dish bench.
 */
export const IN_DEVELOPMENT_MISSION_IDS: ReadonlySet<string> = new Set([
  'anatomy-cardiac-ecg',
]);

export function isInDevelopmentMission(missionId: string): boolean {
  return IN_DEVELOPMENT_MISSION_IDS.has(missionId);
}

export function getMissionById(id: string): MissionDefinition | undefined {
  const normalizedId = resolveLabId(id);
  const direct = MISSIONS.find((m) => m.id === normalizedId);
  if (direct) return direct;

  const legacyMedium = LEGACY_MICRO_MISSION_ALIASES[id];
  if (legacyMedium) {
    const unified = MISSIONS.find((m) => m.id === UNIFIED_MICRO_MISSION_ID);
    if (unified) {
      return buildMicroProtocolMission(unified, legacyMedium);
    }
  }
  return undefined;
}

export function getMediumSpec(id: CultureMediumId): CultureMediumSpec {
  return MEDIA_CATALOG.find((m) => m.id === id) ?? MEDIA_CATALOG[0];
}

export function getSourceSpec(id: InoculumSourceId): InoculumSourceSpec {
  return SOURCE_CATALOG.find((s) => s.id === id) ?? SOURCE_CATALOG[0];
}

import {
  CultureMediumId,
  LocalizedText,
  MissionDefinition,
  OrganismId,
} from '../types/lab';

export type CompendialGroup = 'bacteria' | 'fungi';

export type CompendialOrganismId =
  | 'staph-aureus'
  | 'ecoli'
  | 'pseudomonas-aeruginosa'
  | 'salmonella-enterica'
  | 'bacillus-subtilis'
  | 'candida-albicans'
  | 'aspergillus-brasiliensis';

export type MicroscopeStainType = 'gram' | 'lpcb';

export interface CompendialOrganismSpec {
  id: CompendialOrganismId;
  /** Maps directly to streakEngine OrganismId for colony morphology & selectivity */
  labOrganismId: OrganismId;
  group: CompendialGroup;
  scientificName: string;
  shortName: string;
  arabicName: string;
  pharmacopoeiaRef: string;
  gramOrTypeBadge: LocalizedText;
  preferredStain: MicroscopeStainType;
  /** Best matching culture medium available on the LabCraft bench */
  expectedMedium: CultureMediumId;
  /** Additional compendial selective/differential media notes (e.g., EMB, Cetrimide, XLD) */
  compendialMediaSummary: LocalizedText;
  /** Compendial incubation parameters */
  incubation: {
    tempLabel: string;
    timeLabel: LocalizedText;
    optimalTempC: number;
    minTempC: number;
    maxTempC: number;
    optimalHours: number;
    minHours: number;
    maxHours: number;
  };
  colonyMorphology: LocalizedText;
  microscopicMorphology: LocalizedText;
  labPadTheory: LocalizedText;
  /** Accent swatch used in selectors and ocular badges */
  accentHex: string;
}

/**
 * Compendial QC Microorganism Reference Catalog aligned with:
 * - USP <61> / <62> (Microbiological Examination of Nonsterile Products)
 * - EP 2.6.12 / 2.6.13 (European Pharmacopoeia)
 * - ISO 7218 (Food & Feed Microbiology) & ISO 9308 (Water Quality)
 */
export const COMPENDIAL_ORGANISMS: readonly CompendialOrganismSpec[] = [
  // =========================================================================
  // GROUP 1: PHARMACEUTICAL & WATER QC BACTERIA
  // =========================================================================
  {
    id: 'staph-aureus',
    labOrganismId: 'staph-aureus-mixed',
    group: 'bacteria',
    scientificName: 'Staphylococcus aureus',
    shortName: 'S. aureus',
    arabicName: 'المكورات العنقودية الذهبية',
    pharmacopoeiaRef: 'USP <62> · EP 2.6.13 · ISO 7218',
    gramOrTypeBadge: {
      ar: 'موجبة غرام · مكورات عنقودية',
      en: 'Gram+ · Grape-like Cocci',
    },
    preferredStain: 'gram',
    expectedMedium: 'msa',
    compendialMediaSummary: {
      ar: 'MSA: مستعمرات صفراء بهالة صفراء · TSA: مستعمرات ذهبية صفراء',
      en: 'MSA: yellow colonies & yellow halo · TSA: golden-yellow colonies',
    },
    incubation: {
      tempLabel: '30–35 °C',
      timeLabel: { ar: '18–24 ساعة', en: '18–24 h' },
      optimalTempC: 33,
      minTempC: 30,
      maxTempC: 35,
      optimalHours: 24,
      minHours: 18,
      maxHours: 24,
    },
    colonyMorphology: {
      ar: 'مستعمرات دائرية ذهبية صفراء على TSA، وتخمّر المانيتول محوّلة وسط MSA للأصفر الزاهي.',
      en: 'Golden-yellow convex colonies on TSA; ferments mannitol on MSA turning phenol red bright yellow.',
    },
    microscopicMorphology: {
      ar: 'مكورات كروية موجبة لصبغة غرام (بنفسجية داكنة) مرتبة في عناقيد تشبه العنب.',
      en: 'Deep purple Gram-positive spherical cocci arranged in irregular grape-like clusters.',
    },
    labPadTheory: {
      ar: 'وفق دستور الأدوية USP <62> و EP 2.6.13، يُعد S. aureus مؤشراً حرجاً للتلوث البشري في المستحضرات الموضعية والدوائية. يتحمّل 7.5% NaCl على MSA ويخمّر المانيتول.',
      en: 'Per USP <62> and EP 2.6.13, S. aureus is a specified objectionable organism in pharmaceutical QC. Halotolerant at 7.5% NaCl on MSA with mannitol acid fermentation.',
    },
    accentHex: '#D97706',
  },
  {
    id: 'ecoli',
    labOrganismId: 'ecoli-pure',
    group: 'bacteria',
    scientificName: 'Escherichia coli',
    shortName: 'E. coli',
    arabicName: 'الإشريكية القولونية',
    pharmacopoeiaRef: 'USP <62> · EP 2.6.13 · ISO 9308',
    gramOrTypeBadge: {
      ar: 'سالبة غرام · عصيات قصيرة',
      en: 'Gram− · Short Rods',
    },
    preferredStain: 'gram',
    expectedMedium: 'macconkey',
    compendialMediaSummary: {
      ar: 'MacConkey: مستعمرات وردية مخمّرة للاكتوز · EMB: لمعان أخضر معدني (تُثبّط على MSA)',
      en: 'MacConkey: pink lactose-fermenting colonies · EMB: metallic green sheen (inhibited on MSA)',
    },
    incubation: {
      tempLabel: '30–35 °C',
      timeLabel: { ar: '18–24 ساعة', en: '18–24 h' },
      optimalTempC: 33,
      minTempC: 30,
      maxTempC: 35,
      optimalHours: 24,
      minHours: 18,
      maxHours: 24,
    },
    colonyMorphology: {
      ar: 'مستعمرات وردية فاقعة مخمّرة للاكتوز على MacConkey (ولمعان أخضر معدني على EMB) ولا تنمو على MSA.',
      en: 'Vibrant pink lactose-fermenting colonies on MacConkey (metallic green sheen on EMB); inhibited by 7.5% NaCl on MSA.',
    },
    microscopicMorphology: {
      ar: 'عصيات قصيرة سالبة لصبغة غرام (وردية/حمراء) مفردة أو في أزواج غير مكوّنة للأبواغ.',
      en: 'Pink/red Gram-negative short plump bacilli arranged singly or in pairs without endospores.',
    },
    labPadTheory: {
      ar: 'معيار فحص المياه والأدوية ISO 9308 و USP <62>: يُشترط خلو المستحضرات الفموية والمياه النقية تماماً من E. coli. تخمّر اللاكتوز بقوة على MacConkey وتُثبّط بالملوحة العالية في MSA.',
      en: 'Water & Pharma QC indicator per ISO 9308 and USP <62>: must be absent in oral products and purified water. Ferments lactose on MacConkey and is suppressed on high-salt MSA.',
    },
    accentHex: '#DB2777',
  },
  {
    id: 'pseudomonas-aeruginosa',
    labOrganismId: 'pseudomonas-aeruginosa',
    group: 'bacteria',
    scientificName: 'Pseudomonas aeruginosa',
    shortName: 'P. aeruginosa',
    arabicName: 'الزائفة الزنجارية',
    pharmacopoeiaRef: 'USP <62> · EP 2.6.13 · ISO 16266',
    gramOrTypeBadge: {
      ar: 'سالبة غرام · عصيات رفيعة',
      en: 'Gram− · Slender Rods',
    },
    preferredStain: 'gram',
    expectedMedium: 'cetrimide',
    compendialMediaSummary: {
      ar: 'Cetrimide: مستعمرات بصبغة بيوسيانين زرقاء مخضرّة متألقة · TSA: صبغة زرقاء مخضرّة',
      en: 'Cetrimide: selective blue-green pyocyanin pigment · TSA: diffusible blue-green pigment',
    },
    incubation: {
      tempLabel: '30–35 °C',
      timeLabel: { ar: '18–24 ساعة', en: '18–24 h' },
      optimalTempC: 33,
      minTempC: 30,
      maxTempC: 35,
      optimalHours: 24,
      minHours: 18,
      maxHours: 24,
    },
    colonyMorphology: {
      ar: 'مستعمرات مسطحة ذات صبغة بيوسيانين زرقاء مخضرّة منتشرة في الوسط ورائحة عنبية مميزة.',
      en: 'Spreading colonies producing diffusible blue-green pyocyanin pigment on TSA/Cetrimide with grape-like odor.',
    },
    microscopicMorphology: {
      ar: 'عصيات رفيعة سالبة لصبغة غرام (وردية/حمراء) مستقيمة أو منحنية قليلاً ومتحركة.',
      en: 'Slender pink/red Gram-negative bacilli, straight or slightly curved, occurring singly.',
    },
    labPadTheory: {
      ar: 'بكتيريا حرجة في أنظمة المياه الصيدلانية (PW/WFI) وفق USP <62>. تنتج صبغة البيوسيانين الزرقاء المخضرّة والفلوريسين على Cetrimide و TSA، ولا تخمّر اللاكتوز على MacConkey.',
      en: 'Critical pharmaceutical water-system pathogen under USP <62>. Produces blue-green pyocyanin on Cetrimide/TSA and remains non-lactose-fermenting on MacConkey.',
    },
    accentHex: '#0D9488',
  },
  {
    id: 'salmonella-enterica',
    labOrganismId: 'salmonella-enterica',
    group: 'bacteria',
    scientificName: 'Salmonella enterica',
    shortName: 'S. enterica',
    arabicName: 'السالمونيلا المعوية',
    pharmacopoeiaRef: 'USP <62> · EP 2.6.13 · ISO 6579',
    gramOrTypeBadge: {
      ar: 'سالبة غرام · عصيات معوية',
      en: 'Gram− · Enteric Rods',
    },
    preferredStain: 'gram',
    expectedMedium: 'xld',
    compendialMediaSummary: {
      ar: 'XLD: مستعمرات حمراء بمركز أسود (H₂S) · MacConkey: شفافة غير مخمّرة للاكتوز',
      en: 'XLD: red colonies with black H₂S center · MacConkey: colorless non-lactose fermenter',
    },
    incubation: {
      tempLabel: '30–35 °C',
      timeLabel: { ar: '18–24 ساعة', en: '18–24 h' },
      optimalTempC: 33,
      minTempC: 30,
      maxTempC: 35,
      optimalHours: 24,
      minHours: 18,
      maxHours: 24,
    },
    colonyMorphology: {
      ar: 'مستعمرات شفافة عديمة اللون على MacConkey لعدم تخمير اللاكتوز، وحمراء بمركز H₂S أسود على XLD.',
      en: 'Translucent colorless colonies on MacConkey (lactose negative); red colonies with black H₂S centers on XLD.',
    },
    microscopicMorphology: {
      ar: 'عصيات متوسطة الطول سالبة لصبغة غرام (وردية/حمراء) مفردة ومتحركة بالأسواط المحيطية.',
      en: 'Medium-length pink/red Gram-negative rods arranged singly without spores.',
    },
    labPadTheory: {
      ar: 'وفق USP <62> و ISO 6579 (سلامة الغذاء)، يُشترط الغياب التام للسالمونيلا في 10–25 جم عينة. لا تخمّر اللاكتوز على MacConkey وتنتج كبريتيد الهيدروجين H₂S على XLD.',
      en: 'Zero-tolerance pathogen per USP <62> and ISO 6579 food/pharma standards. Lactose non-fermenting (colorless) on MacConkey and H₂S-positive (black center) on XLD.',
    },
    accentHex: '#E11D48',
  },
  {
    id: 'bacillus-subtilis',
    labOrganismId: 'bacillus-pure',
    group: 'bacteria',
    scientificName: 'Bacillus subtilis',
    shortName: 'B. subtilis',
    arabicName: 'العصوية الرقيقة',
    pharmacopoeiaRef: 'USP <61> · EP 2.6.12 · ISO 7218',
    gramOrTypeBadge: {
      ar: 'موجبة غرام · عصيات مكونة للأبواغ',
      en: 'Gram+ · Spore-Forming Rods',
    },
    preferredStain: 'gram',
    expectedMedium: 'tsa',
    compendialMediaSummary: {
      ar: 'TSA: مستعمرات كبيرة جافة ومجعّدة كريمية (اختبار تعزيز النمو TAMC)',
      en: 'TSA: large dry wrinkled colonies (USP <61> TAMC growth promotion)',
    },
    incubation: {
      tempLabel: '30–35 °C',
      timeLabel: { ar: '18–24 ساعة', en: '18–24 h' },
      optimalTempC: 33,
      minTempC: 30,
      maxTempC: 35,
      optimalHours: 24,
      minHours: 18,
      maxHours: 24,
    },
    colonyMorphology: {
      ar: 'مستعمرات كبيرة مسطحة جافة ذات سطح مجعّد وحواف غير منتظمة على TSA.',
      en: 'Large, dry, opaque, wrinkled cream-white colonies with irregular margins on TSA.',
    },
    microscopicMorphology: {
      ar: 'عصيات سميكة موجبة لصبغة غرام (بنفسجية) في سلاسل مع أبواغ داخلية بيضوية شفافة واضحة.',
      en: 'Thick purple Gram-positive rods in chains containing visible clear oval central endospores.',
    },
    labPadTheory: {
      ar: 'سلالة مرجعية أساسية لاختبار تعزيز نمو الأوساط (GPT) وإحصاء الهوائيات الكلي TAMC وفق USP <61> و EP 2.6.12. تُكوّن أبواغاً داخلية مقاومة للحرارة والجفاف.',
      en: 'Compendial Growth Promotion Test (GPT) reference strain for TAMC under USP <61> and EP 2.6.12. Forms resilient oval endospores inside Gram-positive rods.',
    },
    accentHex: '#7C3AED',
  },

  // =========================================================================
  // GROUP 2: PHARMACEUTICAL, FOOD & WATER FUNGI (YEASTS & MOLDS)
  // =========================================================================
  {
    id: 'candida-albicans',
    labOrganismId: 'candida-yeast',
    group: 'fungi',
    scientificName: 'Candida albicans',
    shortName: 'C. albicans',
    arabicName: 'المبيضة البيضاء (خميرة)',
    pharmacopoeiaRef: 'USP <61>/<62> · EP 2.6.12/13',
    gramOrTypeBadge: {
      ar: 'خميرة · خلايا متبرعمة',
      en: 'Yeast · Budding Blastoconidia',
    },
    preferredStain: 'lpcb',
    expectedMedium: 'sda',
    compendialMediaSummary: {
      ar: 'SDA: مستعمرات كريمية بيضاء ملساء لامعة (يتطلب وسط SDA وحرارة 20–25 °C)',
      en: 'SDA: creamy white smooth colonies (requires SDA at 20–25 °C)',
    },
    incubation: {
      tempLabel: '20–25 °C',
      timeLabel: { ar: '48–72 ساعة', en: '48–72 h' },
      optimalTempC: 23,
      minTempC: 20,
      maxTempC: 25,
      optimalHours: 60,
      minHours: 48,
      maxHours: 72,
    },
    colonyMorphology: {
      ar: 'مستعمرات خمائرية كريمية بيضاء ملساء ومحدبة ذات رائحة خمائرية مميزة على SDA.',
      en: 'Smooth, glossy, creamy-white convex yeast colonies on Sabouraud Dextrose Agar (SDA).',
    },
    microscopicMorphology: {
      ar: 'خلايا خمائرية بيضوية كبيرة متبرعمة (Blastoconidia) مع خيوط كاذبة متفرعة (Pseudohyphae).',
      en: 'Large oval budding yeast cells (blastoconidia) accompanied by elongated branching pseudohyphae.',
    },
    labPadTheory: {
      ar: 'سلالة مرجعية لاختبار إحصاء الخمائر والأعفان TYMC والكشف عن الكائنات المحددة وفق USP <61>/<62>. يتطلب وسط SDA الحمضي (pH 5.6) والتحضين على 20–25 °C لمدة 48–72 ساعة.',
      en: 'Reference yeast for TYMC and specified-microorganism testing per USP <61>/<62>. Requires acidic SDA (pH 5.6) incubated at 20–25 °C for 48–72 hours.',
    },
    accentHex: '#0284C7',
  },
  {
    id: 'aspergillus-brasiliensis',
    labOrganismId: 'aspergillus-mold',
    group: 'fungi',
    scientificName: 'Aspergillus brasiliensis',
    shortName: 'A. brasiliensis',
    arabicName: 'الرشاشية البرازيلية (عفن خيطي)',
    pharmacopoeiaRef: 'USP <61> · EP 2.6.12 · ISO 7218',
    gramOrTypeBadge: {
      ar: 'فطر خيطي · رؤوس كونيدية سوداء',
      en: 'Mold · Black Conidial Heads',
    },
    preferredStain: 'lpcb',
    expectedMedium: 'sda',
    compendialMediaSummary: {
      ar: 'SDA: غزل فطري أبيض مع أبواغ كونيدية سوداء كثيفة (20–25 °C لمدة 5 أيام)',
      en: 'SDA: white mycelium with dense black conidial spores (20–25 °C, 5 days)',
    },
    incubation: {
      tempLabel: '20–25 °C',
      timeLabel: { ar: '5 أيام (120 ساعة)', en: '5 days (120 h)' },
      optimalTempC: 23,
      minTempC: 20,
      maxTempC: 25,
      optimalHours: 120,
      minHours: 96,
      maxHours: 144,
    },
    colonyMorphology: {
      ar: 'غزل فطري قطني أبيض يتوّجه مركز كثيف من الأبواغ الكونيدية السوداء الفحمية على SDA.',
      en: 'Cottony white basal mycelium covered by dense jet-black sporulating conidial heads on SDA.',
    },
    microscopicMorphology: {
      ar: 'خيوط فطرية مقسّمة بحواجز (Septate hyphae) تنتهي بحويصلات كروية تحيط بها رؤوس كونيدية داكنة مشعّة في أزرق اللاكتوفينول.',
      en: 'Septate hyphae terminating in spherical vesicles surrounded by radiating dark conidial chains in Lactophenol Cotton Blue.',
    },
    labPadTheory: {
      ar: 'السلالة المرجعية الدولية لفحص الفطريات الخيطية TYMC وفق USP <61> و EP 2.6.12 و ISO 7218. تتطلب وسط SDA والتحضين عند 20–25 °C حتى 5 أيام لتكوين الرؤوس الكونيدية السوداء.',
      en: 'Compendial filamentous mold reference strain for TYMC per USP <61>, EP 2.6.12, and ISO 7218. Requires SDA at 20–25 °C for 5 days to form dark conidial heads.',
    },
    accentHex: '#334155',
  },
];

export function getCompendialOrganism(
  id: CompendialOrganismId
): CompendialOrganismSpec {
  return (
    COMPENDIAL_ORGANISMS.find((org) => org.id === id) ?? COMPENDIAL_ORGANISMS[0]
  );
}

export function getCompendialOrganismsByGroup(
  group: CompendialGroup
): CompendialOrganismSpec[] {
  return COMPENDIAL_ORGANISMS.filter((org) => org.group === group);
}

export function getCompendialOrganismByLabOrganismId(
  labId: OrganismId | undefined
): CompendialOrganismSpec {
  switch (labId) {
    case 'staph-aureus-mixed':
      return getCompendialOrganism('staph-aureus');
    case 'ecoli-pure':
    case 'ecoli-salmonella-mixed':
      return getCompendialOrganism('ecoli');
    case 'pseudomonas-aeruginosa':
      return getCompendialOrganism('pseudomonas-aeruginosa');
    case 'salmonella-enterica':
      return getCompendialOrganism('salmonella-enterica');
    case 'candida-yeast':
      return getCompendialOrganism('candida-albicans');
    case 'aspergillus-mold':
      return getCompendialOrganism('aspergillus-brasiliensis');
    case 'bacillus-pure':
    default:
      return getCompendialOrganism('bacillus-subtilis');
  }
}

export function getDefaultCompendialOrganismForMission(
  mission: MissionDefinition
): CompendialOrganismSpec {
  return getCompendialOrganismByLabOrganismId(mission.organism);
}

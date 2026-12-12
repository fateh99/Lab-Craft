import {
  CultureMediumId,
  InoculumSourceId,
  LabQuizQuestion,
  LocalizedText,
  MicroWorkflowGroup,
  MissionDefinition,
  OrganismId,
  OrganismType,
} from '../types/lab';
import {
  CompendialOrganismId,
  CompendialOrganismSpec,
} from './compendialOrganisms';

export interface MicroProtocolPreset {
  mediumId: CultureMediumId;
  workflowGroup: MicroWorkflowGroup;
  code: string;
  shortLabel: LocalizedText;
  workflowTitle: LocalizedText;
  compendialBadge: string;
  defaultOrganismId: CompendialOrganismId;
  defaultSource: InoculumSourceId;
  organism: OrganismId;
  organismType: OrganismType;
  incubation: {
    tempC: number;
    hours: number;
    minTempC: number;
    maxTempC: number;
    minHours: number;
    maxHours: number;
  };
  storyCase: LocalizedText;
  scientificBrief: LocalizedText;
  learningObjectives: LocalizedText[];
  quizQuestions: LabQuizQuestion[];
  subculturingGuide: {
    reactionTitle: LocalizedText;
    reactionExplanation: LocalizedText;
    steps: LocalizedText[];
  };
}

export const UNIFIED_MICRO_MISSION_ID = 'micro-isolation-identification';

export const MICRO_WORKFLOW_GROUPS: ReadonlyArray<{
  id: MicroWorkflowGroup;
  label: LocalizedText;
  media: readonly CultureMediumId[];
}> = [
  {
    id: 'general',
    label: { ar: 'العزل العام', en: 'General Isolation' },
    media: ['tsa', 'sda'],
  },
  {
    id: 'differential',
    label: { ar: 'التشخيص التفريقي', en: 'Differential ID' },
    media: ['msa', 'macconkey', 'xld', 'cetrimide'],
  },
];

/**
 * Legacy microbiology mission IDs preserved for backward-compatible deep links
 * (?mission=micro-streak-msa, etc.) and historical player progress records.
 */
export const LEGACY_MICRO_MISSION_ALIASES: Readonly<
  Record<string, CultureMediumId>
> = {
  'micro-streak-tsa': 'tsa',
  'micro-streak-msa': 'msa',
  'micro-streak-mac': 'macconkey',
  'micro-streak-sda-fungus': 'sda',
};

export function getWorkflowGroupForMedium(
  mediumId: CultureMediumId
): MicroWorkflowGroup {
  return mediumId === 'tsa' || mediumId === 'sda' ? 'general' : 'differential';
}

export const MICRO_PROTOCOL_PRESETS: Record<
  CultureMediumId,
  MicroProtocolPreset
> = {
  tsa: {
    mediumId: 'tsa',
    workflowGroup: 'general',
    code: 'TSA',
    shortLabel: { ar: 'TSA · بكتيريا عامة', en: 'TSA · General' },
    workflowTitle: {
      ar: 'العزل العام للمستعمرات النقية على TSA',
      en: 'General Pure Colony Isolation on TSA',
    },
    compendialBadge: 'USP <61> · EP 2.6.12 · TAMC',
    defaultOrganismId: 'bacillus-subtilis',
    defaultSource: 'tsb-broth',
    organism: 'bacillus-pure',
    organismType: 'bacteria',
    incubation: {
      tempC: 33,
      hours: 24,
      minTempC: 30,
      maxTempC: 35,
      minHours: 18,
      maxHours: 48,
    },
    storyCase: {
      ar: 'أرسل خط الإنتاج الدوائي أنبوب مرق TSB عكِر لفحص نقاء سلالة المرجع القياسية (USP <61> TAMC) قبل اعتماد التشغيلة.',
      en: 'Pharmaceutical QC sent a turbid TSB stock tube to verify purity of the USP <61> TAMC reference strain before batch release.',
    },
    scientificBrief: {
      ar: 'نفّذ تقنية التخطيط الرباعي (Quadrant Streaking) من مرق TSB على وسط تريبتيك سوي آجار العام (TSA) مع إعادة تعقيم العروة بين الأرباع لعزل مستعمرات مفردة نقية، ثم انتقل للصبغ اليدوي والفحص بالمجهر الضوئي 3D.',
      en: 'Perform 4-quadrant streaking from TSB broth onto general-purpose Tryptic Soy Agar (TSA), re-sterilizing the loop between quadrants to isolate crisp single colonies, then proceed to hands-on staining and 3D microscopy.',
    },
    learningObjectives: [
      {
        ar: 'تعقيم عروة التلقيح وتبريدها قبل سحب العينة السائلة من مرق TSB',
        en: 'Sterilize and cool the inoculating loop before dipping into TSB broth',
      },
      {
        ar: 'تخفيف الكثافة البكتيرية تدريجياً عبر الأرباع 1 إلى 4 للحصول على مستعمرات مفردة',
        en: 'Dilute bacterial load progressively across Quadrants 1–4 for isolated CFUs',
      },
      {
        ar: 'الانتقال من العزل الظاهري إلى صبغة غرام اليدوية والفحص بالمجهر 3D',
        en: 'Transition from macro colony isolation to hands-on Gram staining and 3D microscopy',
      },
    ],
    quizQuestions: [
      {
        id: 'tsa-q1',
        unlockAtPct: 25,
        question: {
          ar: 'لماذا يجب تمرير فوهة أنبوب TSB على اللهب قبل وبعد الغمس؟',
          en: 'Why must you pass the TSB tube neck through the flame before and after dipping?',
        },
        options: [
          {
            ar: 'لإنشاء تيار هواء صاعد يمنع سقوط الجراثيم المحمولة جواً داخل الأنبوب',
            en: 'To create upward convection currents that keep airborne microbes out',
          },
          {
            ar: 'لغلي المرق السائل داخل الأنبوب',
            en: 'To boil the liquid broth inside the tube',
          },
          {
            ar: 'لتذويب غطاء الأنبوب البلاستيكي',
            en: 'To melt the plastic tube cap tightly',
          },
        ],
        correctIndex: 0,
        explanation: {
          ar: 'التسخين الخفيف لفوهة الزجاج يولّد تياراً حرارياً صاعداً يطرد الملوثات الجوية بعيداً عن المزرعة.',
          en: 'Brief neck flaming generates rising warm air currents that prevent airborne contaminants from entering.',
        },
      },
      {
        id: 'tsa-q2',
        unlockAtPct: 55,
        question: {
          ar: 'ما الهدف الرئيسي من إعادة تعقيم العروة بين الربع الأول والثاني؟',
          en: 'What is the main purpose of re-flaming the loop between Q1 and Q2?',
        },
        options: [
          {
            ar: 'قتل كل الخلايا على الطبق بالكامل',
            en: 'To kill all cells across the entire Petri dish',
          },
          {
            ar: 'تخفيف الحمل البكتيري تدريجياً لعزل مستعمرات مفردة في الربع الرابع',
            en: 'To dilute cell density progressively so single colonies isolate in Q4',
          },
          {
            ar: 'تغيير لون وسط TSA إلى الأصفر',
            en: 'To shift the color of TSA medium to yellow',
          },
        ],
        correctIndex: 1,
        explanation: {
          ar: 'إعادة التعقيم تزيل الفائض من الخلايا حتى تسحب الإبرة عدداً أقل في كل ربع وصولاً إلى مستعمرات مفردة.',
          en: 'Re-sterilization clears excess cells so each quadrant pulls exponentially fewer organisms until isolated CFUs appear.',
        },
      },
      {
        id: 'tsa-q3',
        unlockAtPct: 80,
        question: {
          ar: 'لماذا يُحضّن طبق بتري مقلوباً (الآجار للأعلى)؟',
          en: 'Why are agar Petri dishes incubated inverted (agar side up)?',
        },
        options: [
          {
            ar: 'لمنع تساقط قطرات التكثف من الغطاء على المستعمرات ومنع اختلاطها',
            en: 'To prevent lid condensation from dripping onto and smearing colonies',
          },
          {
            ar: 'لتسريع جفاف الآجار تماماً خلال ساعة',
            en: 'To dry out the agar completely within one hour',
          },
          {
            ar: 'لخفض درجة حرارة الحاضنة تلقائياً',
            en: 'To lower the incubator temperature automatically',
          },
        ],
        correctIndex: 0,
        explanation: {
          ar: 'قلب الطبق يحفظ قطرات البخار على الغطاء السفلي فلا تتساقط فوق سطح الآجار وتفسد العزل.',
          en: 'Inverting traps condensation on the lower lid so droplets cannot fall onto the agar and merge colonies.',
        },
      },
    ],
    subculturingGuide: {
      reactionTitle: {
        ar: 'الأساس العلمي لوسط TSA وتخطيط الأرباع',
        en: 'Scientific Principle of TSA & Quadrant Dilution',
      },
      reactionExplanation: {
        ar: 'يوفر آجار الصويا التريبتوني (TSA) هضم إنزيمي للكازين وفول الصويا لدعم النمو العام. كلما مرّت الإبرة المعقمة عبر طرف الربع السابق، ينخفض عدد الخلايا البكتيرية لوغاريتمياً حتى تستقر خلايا منفردة في الربع الرابع تنقسم لتكوّن مستعمرة نقية (CFU).',
        en: 'Tryptic Soy Agar supplies enzymatic digests of casein and soybean meal for broad recovery. Each flame-sterilized pass across the prior quadrant dilutes cell density exponentially until single cells deposit in Quadrant 4 to form pure clonal colonies (CFU).',
      },
      steps: [
        {
          ar: 'افحص الربع الرابع وحدد مستعمرة دائرية مفردة متجانسة بعيدة عن أي تداخل.',
          en: 'Inspect Quadrant 4 and identify a single, well-isolated uniform colony.',
        },
        {
          ar: 'عقّم إبرة التلقيح باللهب حتى الاحمرار وبرّدها على منطقة فارغة من الطبق.',
          en: 'Flame the loop to red-hot and cool it briefly on a sterile agar margin.',
        },
        {
          ar: 'المس قمة المستعمرة المختارة بلطف وانقلها لشريحة صبغة غرام أو لأنبوب حفظ طازج.',
          en: 'Lightly touch the apex of the chosen colony and transfer to a Gram-stain slide or fresh slant.',
        },
      ],
    },
  },

  sda: {
    mediumId: 'sda',
    workflowGroup: 'general',
    code: 'SDA',
    shortLabel: { ar: 'SDA · فطريات وخمائر', en: 'SDA · Fungi & Yeast' },
    workflowTitle: {
      ar: 'عزل الفطريات والخمائر على SDA',
      en: 'Fungal & Yeast Isolation on SDA',
    },
    compendialBadge: 'USP <61> · EP 2.6.12 · TYMC',
    defaultOrganismId: 'aspergillus-brasiliensis',
    defaultSource: 'slant-agar',
    organism: 'aspergillus-mold',
    organismType: 'fungus',
    incubation: {
      tempC: 25,
      hours: 96,
      minTempC: 20,
      maxTempC: 30,
      minHours: 72,
      maxHours: 168,
    },
    storyCase: {
      ar: 'أظهر فحص المراقبة البيئية في غرفة نظيفة نمواً فطرياً مشتبهاً محفوظاً على أنبوب آجار مائل (Slant) ويحتاج عزلاً نقياً وفق USP <61> TYMC.',
      en: 'Cleanroom environmental monitoring flagged a suspected filamentous mold on an agar slant requiring USP <61> TYMC isolation on fungal media.',
    },
    scientificBrief: {
      ar: 'انقل عينة الفطر أو الخميرة من أنبوب الآجار المائل (Slant) بعد تعقيم فوهته، خطّط الأرباع الأربعة على وسط سابورود ديكستروز آجار (SDA، pH 5.6)، وحضّن على 20–25°C لمدة 3–5 أيام قبل التحضير بصبغة أزرق اللاكتوفينول (LPCB) والفحص المجهري.',
      en: 'Transfer the fungal culture from the Slant tube after flaming its neck, streak all 4 quadrants onto Sabouraud Dextrose Agar (SDA, pH 5.6), and incubate at 20–25°C for 3–5 days before LPCB wet-mount microscopy.',
    },
    learningObjectives: [
      {
        ar: 'تعقيم فوهة أنبوب الآجار المائل قبل وبعد التقاط اللقاح ثم إغلاقه',
        en: 'Flame the Slant tube neck before & after sampling and recap securely',
      },
      {
        ar: 'اختيار وسط SDA الحمضي (pH 5.6) المخصّص للخمائر والفطريات',
        en: 'Select acidic Sabouraud Dextrose Agar (SDA, pH 5.6) for fungal growth',
      },
      {
        ar: 'ضبط حرارة الحاضنة على 20–25°C ولمدة متعددة الأيام ثم الفحص بصبغة LPCB',
        en: 'Configure multi-day 20–25°C incubation and confirm hyphae/spores with LPCB mount',
      },
    ],
    quizQuestions: [
      {
        id: 'sda-q1',
        unlockAtPct: 25,
        question: {
          ar: 'ما خاصية وسط SDA التي تمنح الفطريات والخمائر أفضلية على معظم البكتيريا؟',
          en: 'Which SDA property gives yeasts and molds an advantage over most bacteria?',
        },
        options: [
          {
            ar: 'الحموضة المنخفضة pH 5.6 والتركيز العالي من الديكستروز',
            en: 'Acidic pH 5.6 and high 4% dextrose content',
          },
          {
            ar: 'ملوحة 7.5% NaCl القلوية',
            en: 'Alkaline 7.5% NaCl salinity',
          },
          {
            ar: 'غياب أي مصدر للكربوهيدرات',
            en: 'Complete absence of carbohydrates',
          },
        ],
        correctIndex: 0,
        explanation: {
          ar: 'درجة الحموضة pH 5.6 تثبّط أغلب البكتيريا التنافسية بينما تنمو الفطريات والخمائر بنشاط.',
          en: 'An acidic pH of 5.6 suppresses competing bacteria while rich dextrose fuels fungal growth.',
        },
      },
      {
        id: 'sda-q2',
        unlockAtPct: 55,
        question: {
          ar: 'ما نطاق الحرارة والمدة المثاليان لتحضين الفطريات الخيطية؟',
          en: 'What is the ideal incubation temperature and duration for filamentous molds?',
        },
        options: [
          {
            ar: '20–25°C (حتى 28°C) لمدة 3 إلى 7 أيام (72–168 ساعة)',
            en: '20–25°C (up to 28°C) for 3 to 7 days (72–168 hours)',
          },
          {
            ar: '45°C لمدة 6 ساعات فقط',
            en: '45°C for only 6 hours',
          },
          {
            ar: '37°C لمدة 12 ساعة',
            en: '37°C for 12 hours',
          },
        ],
        correctIndex: 0,
        explanation: {
          ar: 'الفطريات تنمو ببطء وتفضّل حرارة معتدلة 20–25°C، لذا تتطلب عدة أيام لتكوين غزل فطري واضح.',
          en: 'Fungi divide more slowly than bacteria and thrive at 20–25°C over 3–7 days.',
        },
      },
      {
        id: 'sda-q3',
        unlockAtPct: 80,
        question: {
          ar: 'ما الخطأ الذي يؤدي إلى احتراق العينة عند لمس الآجار المائل (Slant)؟',
          en: 'What causes sample death when touching the agar slant surface?',
        },
        options: [
          {
            ar: 'استخدام إبرة التلقيح قبل تبريدها بعد التعقيم باللهب',
            en: 'Touching the slant while the freshly flamed loop is still hot',
          },
          {
            ar: 'تعقيم فوهة الأنبوب قبل السحب',
            en: 'Flaming the tube neck before sampling',
          },
          {
            ar: 'إغلاق غطاء الأنبوب بعد الانتهاء',
            en: 'Recapping the tube after transfer',
          },
        ],
        correctIndex: 0,
        explanation: {
          ar: 'يجب الانتظار حتى تبرد الإبرة تماماً بعد اللهب لتفادي الأزيز الحراري وقتل الأبواغ والخلايا.',
          en: 'Always wait for the loop to cool below safe temperatures before contacting viable fungal growth.',
        },
      },
    ],
    subculturingGuide: {
      reactionTitle: {
        ar: 'الأساس العلمي لعزل الفطريات على سابورود ديكستروز (SDA)',
        en: 'Mycology Principle of Sabouraud Dextrose Agar (SDA)',
      },
      reactionExplanation: {
        ar: 'يحتوي وسط SDA على 4% ديكستروز مع حموضة منخفضة (pH 5.6) تثبّط معظم البكتيريا التنافسية وتوفّر مصدراً كربوهيدراتياً غنياً للفطريات والخمائر. تتطلب الفطريات الخيطية 3–7 أيام عند 20–25°C لتكوين غزل فطري وبري وأبواغ سوداء مميزة.',
        en: 'SDA combines 4% dextrose with acidic pH 5.6 that suppresses competing bacteria while nourishing yeasts and molds. Filamentous fungi require 3–7 days at 20–25°C to form characteristic cottony aerial mycelia and dark spores.',
      },
      steps: [
        {
          ar: 'افحص المستعمرات الوبرية المنعزلة ذات الحافة القطنية البيضاء والمركز الأسود في الربع الرابع.',
          en: 'Inspect isolated fuzzy colonies with white cottony margins and dark spore centers in Quadrant 4.',
        },
        {
          ar: 'قلّل مدة فتح الطبق الفطري للحد من تطاير الأبواغ الكونيدية في الهواء.',
          en: 'Minimize lid-open time when handling sporulating molds to prevent airborne spore dispersal.',
        },
        {
          ar: 'انقل جزءاً صغيراً من الغزل الفطري لشريحة أزرق اللاكتوفينول (LPCB) لفحص الخيوط المقسّمة تحت المجهر.',
          en: 'Mount a small hyphal fragment in Lactophenol Cotton Blue (LPCB) to inspect septate hyphae under the microscope.',
        },
      ],
    },
  },

  msa: {
    mediumId: 'msa',
    workflowGroup: 'differential',
    code: 'MSA',
    shortLabel: { ar: 'MSA · S. aureus', en: 'MSA · S. aureus' },
    workflowTitle: {
      ar: 'التشخيص التفريقي للمكورات العنقودية على MSA',
      en: 'Selective S. aureus Differentiation on MSA',
    },
    compendialBadge: 'USP <62> · EP 2.6.13 · 7.5% NaCl',
    defaultOrganismId: 'staph-aureus',
    defaultSource: 'master-plate',
    organism: 'staph-aureus-mixed',
    organismType: 'bacteria',
    incubation: {
      tempC: 33,
      hours: 24,
      minTempC: 30,
      maxTempC: 35,
      minHours: 18,
      maxHours: 48,
    },
    storyCase: {
      ar: 'اشتبهت وحدة ضبط الجودة الدوائية بوجود تلوث بـ Staphylococcus aureus في مزرعة مختلطة وتحتاج عزلاً تأكيدياً وفق USP <62>.',
      en: 'Pharma QC suspects Staphylococcus aureus contamination in a mixed culture and requires USP <62> selective confirmation on MSA.',
    },
    scientificBrief: {
      ar: 'التقط مستعمرة مفردة بعناية (بعد تبريد العروة على حافة الآجار) وخطّطها على وسط ملح المانيتول (MSA) للتحقق من تحمل 7.5% NaCl وتخمير المانيتول ذي الهالة الصفراء.',
      en: 'Cool your flamed loop on a blank agar edge, pick one colony, and quadrant-streak onto Mannitol Salt Agar (MSA) to confirm 7.5% NaCl halotolerance and yellow mannitol fermentation.',
    },
    learningObjectives: [
      {
        ar: 'تبريد الإبرة على حافة الآجار الفارغة لتفادي حرق المستعمرة',
        en: 'Cool the flamed loop on blank agar to avoid incinerating the colony',
      },
      {
        ar: 'اختيار الوسط الانتقائي التفريقي الصحيح (MSA) المحتوي على 7.5% NaCl',
        en: 'Select the right selective & differential medium (MSA with 7.5% NaCl)',
      },
      {
        ar: 'قراءة الهالة الصفراء لمؤشر أحمر الفينول ثم تأكيد المكورات موجبة غرام تحت المجهر',
        en: 'Interpret yellow phenol-red halos and confirm Gram-positive grape-like cocci microscopically',
      },
    ],
    quizQuestions: [
      {
        id: 'msa-q1',
        unlockAtPct: 25,
        question: {
          ar: 'ما العامل الانتقائي في وسط MSA الذي يثبط معظم البكتيريا غير العنقودية؟',
          en: 'Which selective agent in MSA inhibits most non-Staphylococcal bacteria?',
        },
        options: [
          {
            ar: '7.5% كلوريد الصوديوم (NaCl)',
            en: '7.5% Sodium Chloride (NaCl)',
          },
          {
            ar: 'البنفسج البلوري وأملاح الصفراء',
            en: 'Crystal violet and bile salts',
          },
          { ar: 'مضاد حيوي الأمبيسيلين', en: 'Ampicillin antibiotic' },
        ],
        correctIndex: 0,
        explanation: {
          ar: 'الملوحة العالية 7.5% NaCl تخلق ضغطاً أسموزياً لا تتحمله إلا البكتيريا المحبة للملوحة مثل Staphylococcus.',
          en: '7.5% NaCl creates high osmotic stress tolerated primarily by halotolerant Staphylococci.',
        },
      },
      {
        id: 'msa-q2',
        unlockAtPct: 55,
        question: {
          ar: 'ما سبب تحوّل لون الآجار من الأحمر الوردي إلى الأصفر حول S. aureus؟',
          en: 'Why does the agar turn bright yellow around S. aureus colonies?',
        },
        options: [
          {
            ar: 'تخمير سكر المانيتول وإنتاج أحماض تخفض pH فيتغير مؤشر أحمر الفينول',
            en: 'Mannitol fermentation releases acid, lowering pH and shifting phenol red to yellow',
          },
          { ar: 'تأكسد الحديد الموجود في الآجار', en: 'Oxidation of iron salts in the agar' },
          { ar: 'تبخر الماء أثناء التحضين', en: 'Water evaporation during incubation' },
        ],
        correctIndex: 0,
        explanation: {
          ar: 'أحمر الفينول يكون أحمر عند pH متعادل ويتحول للأصفر عندما يقل pH عن 6.8 بسبب أحماض تخمير المانيتول.',
          en: 'Phenol red is coral-red at neutral pH and turns bright yellow below pH 6.8 from mannitol fermentation acids.',
        },
      },
      {
        id: 'msa-q3',
        unlockAtPct: 80,
        question: {
          ar: 'لماذا يُمنع وضع غطاء الطبق الرئيسي مقلوباً على سطح الطاولة؟',
          en: 'Why should you never place a master plate lid face-down on the bench?',
        },
        options: [
          {
            ar: 'لأنه يلتقط الملوثات من الطاولة وينقلها مباشرة إلى المزرعة عند إغلاقه',
            en: 'It picks up bench contaminants and transfers them onto the culture when closed',
          },
          { ar: 'لأن البلاستيك يلتصق بالخشب', en: 'Because polystyrene permanently glues to the bench' },
          { ar: 'لأنه يمنع نمو المكورات العنقودية', en: 'Because it blocks Staphylococcus growth' },
        ],
        correctIndex: 0,
        explanation: {
          ar: 'الطريقة العقيمة هي إمالة الغطاء بزاوية صدفة (Clamshell) كدرع واقٍ دون وضعه على الطاولة.',
          en: 'Use the clamshell technique—tilt the lid slightly as an overhead shield instead of laying it down.',
        },
      },
    ],
    subculturingGuide: {
      reactionTitle: {
        ar: 'التفاعل الكيميائي الحيوي على آجار ملح المانيتول (MSA)',
        en: 'Biochemical Mechanism on Mannitol Salt Agar (MSA)',
      },
      reactionExplanation: {
        ar: 'التركيز المرتفع من NaCl (7.5%) يثبط معظم البكتيريا الأخرى بينما تخمّر S. aureus سكر المانيتول منتجةً أحماضاً تخفض pH الوسط إلى ما دون 6.8، فيتحول مؤشر أحمر الفينول إلى الأصفر الزاهي حول المستعمرات الذهبية.',
        en: '7.5% NaCl suppresses non-Staphylococcal flora while S. aureus ferments mannitol into organic acids, dropping pH below 6.8 and turning phenol red bright yellow around golden colonies.',
      },
      steps: [
        {
          ar: 'تأكد من وجود مستعمرات ذهبية مفردة محاطة بهالة صفراء واضحة في الربع الرابع.',
          en: 'Confirm discrete golden colonies surrounded by a bright yellow halo in Quadrant 4.',
        },
        {
          ar: 'التقط مستعمرة مفردة لإجراء صبغة غرام (مكورات عنقودية بنفسجية) واختبار الكواجيولاز.',
          en: 'Pick a single isolated colony for Gram staining (purple grape-like cocci) and coagulase confirmation.',
        },
        {
          ar: 'أعد زرعها على وسط TSA خالٍ من الأملاح العالية لحفظ السلالة النقية.',
          en: 'Subculture onto salt-free TSA to restore normal physiology for stock maintenance.',
        },
      ],
    },
  },

  macconkey: {
    mediumId: 'macconkey',
    workflowGroup: 'differential',
    code: 'MAC',
    shortLabel: { ar: 'MAC · E. coli', en: 'MAC · Enterics' },
    workflowTitle: {
      ar: 'التفريق المعوي للاكتوز على MacConkey',
      en: 'Enteric Lactose Differentiation on MacConkey',
    },
    compendialBadge: 'USP <62> · EP 2.6.13 · ISO 9308',
    defaultOrganismId: 'ecoli',
    defaultSource: 'clinical-swab',
    organism: 'ecoli-salmonella-mixed',
    organismType: 'bacteria',
    incubation: {
      tempC: 33,
      hours: 24,
      minTempC: 30,
      maxTempC: 35,
      minHours: 18,
      maxHours: 48,
    },
    storyCase: {
      ar: 'استقبل مختبر التحاليل عينة مشتبهة بالبكتيريا المعوية السالبة لصبغة غرام للتفريق بين E. coli المخمّرة للاكتوز و Salmonella غير المخمّرة.',
      en: 'QC received a suspected enteric specimen requiring MacConkey differentiation between lactose-fermenting E. coli and non-fermenting Salmonella.',
    },
    scientificBrief: {
      ar: 'خطّط العينة على آجار ماكونكي (MacConkey) لعزل البكتيريا سالبة غرام (مع تثبيط موجبة غرام بأملاح الصفراء والبنفسج البلوري) وتمييز مستعمرات E. coli الوردية الفاقعة عن المستعمرات الشفافة.',
      en: 'Streak onto MacConkey Agar to select Gram-negative rods (inhibiting Gram-positives via bile salts & crystal violet) and separate vibrant pink lactose-fermenting E. coli from colorless non-fermenters.',
    },
    learningObjectives: [
      {
        ar: 'تطبيق بروتوكول المسحة أو العروة العقيمة والتخلص الآمن من المسحة في النفايات الحيوية',
        en: 'Execute clinical swab/loop transfer and dispose of single-use swabs in Biohazard waste',
      },
      {
        ar: 'فهم دور أملاح الصفراء والبنفسج البلوري في تثبيط البكتيريا الموجبة لصبغة غرام',
        en: 'Understand how bile salts & crystal violet inhibit Gram-positive flora',
      },
      {
        ar: 'التمييز بين E. coli الوردية (Lac+) و Salmonella الشفافة (Lac−)',
        en: 'Differentiate pink Lac+ E. coli from colorless Lac− Salmonella colonies',
      },
    ],
    quizQuestions: [
      {
        id: 'mac-q1',
        unlockAtPct: 25,
        question: {
          ar: 'ما المجموعة البكتيرية التي يثبطها وسط ماكونكي (MacConkey)؟',
          en: 'Which bacterial group is inhibited by MacConkey Agar?',
        },
        options: [
          { ar: 'البكتيريا الموجبة لصبغة غرام', en: 'Gram-positive bacteria' },
          { ar: 'البكتيريا المعوية السالبة لصبغة غرام', en: 'Enteric Gram-negative rods' },
          { ar: 'جميع بكتيريا E. coli', en: 'All E. coli strains' },
        ],
        correctIndex: 0,
        explanation: {
          ar: 'أملاح الصفراء والبنفسج البلوري تثبط البكتيريا الموجبة لصبغة غرام وتسمح بنمو السالبة لغرام.',
          en: 'Bile salts and crystal violet selectively suppress Gram-positive flora while allowing Gram-negative rods to grow.',
        },
      },
      {
        id: 'mac-q2',
        unlockAtPct: 55,
        question: {
          ar: 'كيف تبدو مستعمرات Salmonella مقارنةً بـ E. coli على وسط ماكونكي؟',
          en: 'How do Salmonella colonies appear compared to E. coli on MacConkey?',
        },
        options: [
          {
            ar: 'Salmonella شفافة عديمة اللون بينما E. coli وردية فاقعة',
            en: 'Salmonella is colorless/translucent while E. coli is bright pink',
          },
          { ar: 'كلاهما ذهبي بهالة صفراء', en: 'Both are golden with a yellow halo' },
          { ar: 'Salmonella وردية داكنة و E. coli خضراء', en: 'Salmonella is dark pink and E. coli is green' },
        ],
        correctIndex: 0,
        explanation: {
          ar: 'E. coli تخمّر اللاكتوز فتتلون بالوردي مع مؤشر الأحمر المتعادل، أما Salmonella فلا تخمّر اللاكتوز فتبقى شفافة.',
          en: 'E. coli ferments lactose to turn neutral red pink; non-fermenting Salmonella stays colorless.',
        },
      },
      {
        id: 'mac-q3',
        unlockAtPct: 80,
        question: {
          ar: 'أين يجب وضع المسحة القطنية السريرية فور الانتهاء من الربع الأول؟',
          en: 'Where should the clinical cotton swab go immediately after streaking Q1?',
        },
        options: [
          { ar: 'مباشرة في حاوية النفايات الحيوية (Biohazard)', en: 'Directly into the Biohazard waste bin' },
          { ar: 'داخل لهب موقد بنزن', en: 'Directly into the Bunsen burner flame' },
          { ar: 'إعادتها إلى رف العينات النظيفة', en: 'Back onto the clean specimen shelf' },
        ],
        correctIndex: 0,
        explanation: {
          ar: 'المسحات القطنية أحادية الاستخدام ولا تُحرق باللهب بل تُلقى فوراً في النفايات الحيوية لتجنب التلوث.',
          en: 'Single-use swabs are never flamed; dispose of them immediately in Biohazard waste.',
        },
      },
    ],
    subculturingGuide: {
      reactionTitle: {
        ar: 'مبدأ التمييز اللوني على آجار ماكونكي (MacConkey)',
        en: 'Differential Lactose Chemistry on MacConkey Agar',
      },
      reactionExplanation: {
        ar: 'تمنع أملاح الصفراء والبنفسج البلوري نمو البكتيريا موجبة غرام. تخمّر E. coli اللاكتوز فينخفض pH وتتلون بالوردي الفاقع مع مؤشر الأحمر المتعادل، بينما تبقى Salmonella شفافة لعدم تخمير اللاكتوز.',
        en: 'Bile salts and crystal violet inhibit Gram-positives. E. coli ferments lactose, turning Neutral Red bright pink, whereas non-fermenting Salmonella remains translucent and colorless.',
      },
      steps: [
        {
          ar: 'حدّد المستعمرات الوردية (E. coli) والمستعمرات الشفافة (Salmonella) في الربع الرابع.',
          en: 'Locate isolated pink (E. coli) and colorless (Salmonella) colonies in Quadrant 4.',
        },
        {
          ar: 'استخدم عروة معقمة منفصلة لكل مستعمرة لتجنّب التلوث المتبادل.',
          en: 'Use a freshly flamed and cooled loop for each morphotype.',
        },
        {
          ar: 'انقل المستعمرة الشفافة إلى آجار XLD لتأكيد إنتاج H₂S الخاص بالسالمونيلا.',
          en: 'Subculture colorless colonies onto XLD agar to confirm Salmonella H₂S production.',
        },
      ],
    },
  },

  xld: {
    mediumId: 'xld',
    workflowGroup: 'differential',
    code: 'XLD',
    shortLabel: { ar: 'XLD · Salmonella', en: 'XLD · Salmonella' },
    workflowTitle: {
      ar: 'الكشف التفريقي عن السالمونيلا على XLD',
      en: 'Salmonella H₂S Differentiation on XLD Agar',
    },
    compendialBadge: 'USP <62> · EP 2.6.13 · ISO 6579',
    defaultOrganismId: 'salmonella-enterica',
    defaultSource: 'tsb-broth',
    organism: 'salmonella-enterica',
    organismType: 'bacteria',
    incubation: {
      tempC: 33,
      hours: 24,
      minTempC: 30,
      maxTempC: 35,
      minHours: 18,
      maxHours: 24,
    },
    storyCase: {
      ar: 'يتطلب فحص سلامة الغذاء والمستحضرات الفموية (USP <62> / ISO 6579) التأكد من غياب Salmonella enterica عبر عزلها على وسط XLD الانتقائي.',
      en: 'USP <62> and ISO 6579 mandate zero-tolerance screening for Salmonella enterica on selective Xylose Lysine Deoxycholate (XLD) agar.',
    },
    scientificBrief: {
      ar: 'خطّط العينة بالتخطيط الرباعي على آجار XLD (زايلوز-لايسين-ديوكسي كولات): تظهر Salmonella كمستعمرات حمراء بمركز أسود (راسب FeS من H₂S)، بينما تظهر E. coli صفراء لتخمير الزايلوز واللاكتوز.',
      en: 'Quadrant-streak onto XLD Agar (Xylose Lysine Deoxycholate): Salmonella yields red colonies with jet-black H₂S (FeS) centers via lysine decarboxylation, whereas E. coli forms yellow acid-fermenting colonies.',
    },
    learningObjectives: [
      {
        ar: 'تثبيط البكتيريا الموجبة لغرام بواسطة ديوكسي كولات الصوديوم على وسط XLD',
        en: 'Inhibit Gram-positive flora using sodium deoxycholate in XLD agar',
      },
      {
        ar: 'تمييز مستعمرات Salmonella الحمراء ذات المركز الأسود (H₂S+) عن E. coli الصفراء',
        en: 'Distinguish red black-centered Salmonella (H₂S+) from yellow E. coli colonies',
      },
      {
        ar: 'تأكيد العصيات السالبة لصبغة غرام عبر صبغة غرام اليدوية والمجهر 3D',
        en: 'Confirm Gram-negative rods via hands-on Gram staining and 3D microscopy',
      },
    ],
    quizQuestions: [
      {
        id: 'xld-q1',
        unlockAtPct: 25,
        question: {
          ar: 'ما سبب ظهور المركز الأسود في مستعمرات Salmonella على وسط XLD؟',
          en: 'What causes the characteristic jet-black center in Salmonella colonies on XLD?',
        },
        options: [
          {
            ar: 'اختزال الثيوكبريتات إلى غاز H₂S وتفاعله مع أملاح الحديد لتكوين راسب FeS الأسود',
            en: 'Reduction of thiosulfate to H₂S reacting with ferric salts to precipitate black FeS',
          },
          {
            ar: 'تراكم صبغة البيوسيانين الخضراء',
            en: 'Accumulation of blue-green pyocyanin pigment',
          },
          {
            ar: 'تخمير المانيتول عند pH منخفض',
            en: 'Mannitol fermentation at acidic pH',
          },
        ],
        correctIndex: 0,
        explanation: {
          ar: 'تختزل السالمونيلا ثيوكبريتات الصوديوم إلى H₂S الذي يتفاعل مع سترات حديد الأمونيوم ليرسّب FeS الأسود.',
          en: 'Salmonella reduces sodium thiosulfate to H₂S, which reacts with ferric ammonium citrate to form insoluble black FeS.',
        },
      },
      {
        id: 'xld-q2',
        unlockAtPct: 55,
        question: {
          ar: 'لماذا تتحول حافة مستعمرة Salmonella إلى الأحمر بينما تبقى E. coli صفراء على XLD؟',
          en: 'Why does Salmonella revert to a red colony margin while E. coli stays yellow on XLD?',
        },
        options: [
          {
            ar: 'السالمونيلا تنزع كربوكسيل اللايسين فترفع الـ pH مجدداً للأحمر، أما E. coli فتخمّر السكريات باستمرار',
            en: 'Salmonella decarboxylates lysine raising pH back to red, whereas E. coli sustains acid yellow',
          },
          {
            ar: 'لأن E. coli لا تنمو على وسط XLD إطلاقاً',
            en: 'Because E. coli cannot grow on XLD at all',
          },
          {
            ar: 'لأن وسط XLD يحتوي على 7.5% ملح NaCl',
            en: 'Because XLD contains 7.5% NaCl salt',
          },
        ],
        correctIndex: 0,
        explanation: {
          ar: 'بعد استهلاك الزايلوز، تقوم السالمونيلا بنزع كربوكسيل اللايسين فتقلوّن الوسط ويعود الفينول الأحمر إلى اللون الأحمر.',
          en: 'Once xylose is exhausted, Salmonella decarboxylates lysine, shifting pH alkaline so phenol red reverts to red.',
        },
      },
      {
        id: 'xld-q3',
        unlockAtPct: 80,
        question: {
          ar: 'ما المعيار الدوائي والغذائي المعتمد للكشف عن Salmonella على XLD؟',
          en: 'Which compendial standards govern Salmonella detection on XLD?',
        },
        options: [
          { ar: 'USP <62> و EP 2.6.13 و ISO 6579', en: 'USP <62>, EP 2.6.13 & ISO 6579' },
          { ar: 'USP <711> فقط', en: 'USP <711> only' },
          { ar: 'معيار SDA الفطري فقط', en: 'SDA fungal standard only' },
        ],
        correctIndex: 0,
        explanation: {
          ar: 'تشترط مواصفات USP <62> و EP 2.6.13 و ISO 6579 الغياب التام للسالمونيلا وتعتمد XLD كوسط تأكيدي أساسي.',
          en: 'USP <62>, EP 2.6.13, and ISO 6579 mandate absence of Salmonella with XLD as the primary selective agar.',
        },
      },
    ],
    subculturingGuide: {
      reactionTitle: {
        ar: 'التفاعل الثلاثي على آجار XLD (زايلوز · لايسين · H₂S)',
        en: 'Triple Differential Chemistry on XLD Agar (Xylose · Lysine · H₂S)',
      },
      reactionExplanation: {
        ar: 'يثبّط ديوكسي كولات الصوديوم البكتيريا موجبة غرام. تخمّر السالمونيلا الزايلوز أولاً ثم تنزع كربوكسيل اللايسين ليعود لون المستعمرة أحمر، مع اختزال الثيوكبريتات لإنتاج H₂S وتكوين مركز FeS أسود فحمي يميزها عن القولونيات الصفراء.',
        en: 'Sodium deoxycholate inhibits Gram-positives. Salmonella depletes xylose then decarboxylates lysine to restore alkaline red margins while reducing thiosulfate into H₂S, precipitating a jet-black FeS center distinct from yellow coliforms.',
      },
      steps: [
        {
          ar: 'رصد المستعمرات الحمراء الشفافة ذات المركز الأسود الواضح (FeS) في الربع الرابع.',
          en: 'Confirm translucent red colonies with crisp black FeS centers in Quadrant 4.',
        },
        {
          ar: 'نقل مستعمرة مفردة إلى أنبوب TSI وإجراء صبغة غرام لتأكيد العصيات السالبة لغرام.',
          en: 'Subculture a single colony to TSI agar and Gram-stain to confirm Gram-negative rods.',
        },
        {
          ar: 'إجراء الاختبار المصلي التأكيدي وفق بروتوكول ISO 6579 / USP <62>.',
          en: 'Perform serological confirmation per ISO 6579 / USP <62> batch release guidelines.',
        },
      ],
    },
  },

  cetrimide: {
    mediumId: 'cetrimide',
    workflowGroup: 'differential',
    code: 'CET',
    shortLabel: { ar: 'Cetrimide · P. aeruginosa', en: 'Cetrimide · P. aeruginosa' },
    workflowTitle: {
      ar: 'عزل وتمييز الزائفة الزنجارية على Cetrimide',
      en: 'Selective P. aeruginosa Isolation on Cetrimide Agar',
    },
    compendialBadge: 'USP <62> · EP 2.6.13 · ISO 16266',
    defaultOrganismId: 'pseudomonas-aeruginosa',
    defaultSource: 'tsb-broth',
    organism: 'pseudomonas-aeruginosa',
    organismType: 'bacteria',
    incubation: {
      tempC: 33,
      hours: 24,
      minTempC: 30,
      maxTempC: 35,
      minHours: 18,
      maxHours: 48,
    },
    storyCase: {
      ar: 'يطلب فحص حلقة المياه الدوائية المنقّاة (PW/WFI) التحقق من خلو النظام من Pseudomonas aeruginosa باستخدام آجار السيتريميد الانتقائي وفق USP <62>.',
      en: 'Pharmaceutical purified-water (PW/WFI) monitoring requires USP <62> selective screening for Pseudomonas aeruginosa on Cetrimide Agar.',
    },
    scientificBrief: {
      ar: 'خطّط العينة على وسط سيتريميد آجار (Cetrimide 0.03%) الذي يثبّط البكتيريا المنافسة ويحفّز P. aeruginosa على إفراز صبغة البيوسيانين الزرقاء المخضرّة المميزة، ثم افحص العصيات السالبة لغرام بالمجهر 3D.',
      en: 'Quadrant-streak onto Cetrimide Agar (0.03% cetrimide), which suppresses competing flora and stimulates blue-green pyocyanin pigment in P. aeruginosa, then confirm slender Gram-negative rods under the 3D microscope.',
    },
    learningObjectives: [
      {
        ar: 'فهم آلية تثبيط البكتيريا غير الزائفة بواسطة 0.03% سيتريميد',
        en: 'Understand how 0.03% cetrimide detergent inhibits non-Pseudomonas flora',
      },
      {
        ar: 'تمييز مستعمرات P. aeruginosa ذات الصبغة الزرقاء المخضرّة (البيوسيانين)',
        en: 'Identify P. aeruginosa colonies by diffusible blue-green pyocyanin pigment',
      },
      {
        ar: 'ربط الفحص بمتطلبات المياه الدوائية (USP <62> و ISO 16266)',
        en: 'Connect results to pharmaceutical water QC requirements (USP <62> / ISO 16266)',
      },
    ],
    quizQuestions: [
      {
        id: 'cet-q1',
        unlockAtPct: 25,
        question: {
          ar: 'ما الصبغة المميزة التي تنتجها Pseudomonas aeruginosa على وسط السيتريميد؟',
          en: 'Which signature pigment does Pseudomonas aeruginosa produce on Cetrimide Agar?',
        },
        options: [
          {
            ar: 'البيوسيانين (Pyocyanin) ذات اللون الأزرق المخضرّ',
            en: 'Blue-green Pyocyanin pigment (and fluorescent Pyoverdine)',
          },
          {
            ar: 'راسب FeS الأسود',
            en: 'Black FeS precipitate',
          },
          {
            ar: 'صبغة حمراء قرمزية من تخمير اللاكتوز',
            en: 'Crimson pigment from lactose fermentation',
          },
        ],
        correctIndex: 0,
        explanation: {
          ar: 'تحفّز أملاح MgCl₂ و K₂SO₄ في وسط السيتريميد إنتاج البيوسيانين الأزرق المخضر والفلوريسين المتألق.',
          en: 'MgCl₂ and K₂SO₄ in Cetrimide Agar enhance biosynthesis of blue-green pyocyanin and yellow-green fluorescein.',
        },
      },
      {
        id: 'cet-q2',
        unlockAtPct: 55,
        question: {
          ar: 'ما دور مادة السيتريميد (Cetrimide 0.03%) في هذا الوسط؟',
          en: 'What is the role of 0.03% Cetrimide in this medium?',
        },
        options: [
          {
            ar: 'مركب أمونيوم رباعي يثبّط معظم البكتيريا المنافسة ويسمح بنمو P. aeruginosa',
            en: 'A quaternary ammonium detergent that inhibits competing bacteria while selecting P. aeruginosa',
          },
          {
            ar: 'مؤشر pH يتحول للأصفر مع المانيتول',
            en: 'A pH indicator turning yellow with mannitol',
          },
          {
            ar: 'مصدر كربون خاص بالفطريات فقط',
            en: 'A carbon source exclusively for molds',
          },
        ],
        correctIndex: 0,
        explanation: {
          ar: 'يعمل السيتريميد كعامل انتقائي يخرّب أغشية البكتيريا المنافسة بينما تقاومه الزائفة الزنجارية.',
          en: 'Cetrimide disrupts membranes of competing flora while P. aeruginosa resists it via efflux and outer-membrane permeability.',
        },
      },
      {
        id: 'cet-q3',
        unlockAtPct: 80,
        question: {
          ar: 'ما نتيجة صبغة غرام المتوقعة لمستعمرة معزولة من وسط السيتريميد؟',
          en: 'What Gram stain morphology is expected from an isolated Cetrimide colony?',
        },
        options: [
          { ar: 'عصيات رفيعة سالبة لصبغة غرام (وردية/حمراء)', en: 'Slender pink/red Gram-negative rods' },
          { ar: 'مكورات عنقودية موجبة لغرام (بنفسجية)', en: 'Purple Gram-positive grape-like cocci' },
          { ar: 'خيوط فطرية مقسّمة بحواجز', en: 'Septate fungal hyphae' },
        ],
        correctIndex: 0,
        explanation: {
          ar: 'الزائفة الزنجارية عصيات هوائية رفيعة سالبة لصبغة غرام وموجبة لاختبار الأوكسيداز.',
          en: 'P. aeruginosa consists of aerobic, oxidase-positive, slender Gram-negative bacilli.',
        },
      },
    ],
    subculturingGuide: {
      reactionTitle: {
        ar: 'الأساس الانتقائي لآجار السيتريميد وصبغة البيوسيانين',
        en: 'Selective Cetrimide Principle & Pyocyanin Production',
      },
      reactionExplanation: {
        ar: 'يحتوي وسط Cetrimide Agar على 0.03% سيتريميد لتثبيط معظم البكتيريا الأخرى، مع كلوريد المغنيسيوم وكبريتات البوتاسيوم اللذين يحفزان P. aeruginosa على إفراز صبغة البيوسيانين الزرقاء المخضرّة والفلوريسين المتألق تحت UV (365 nm).',
        en: 'Cetrimide (0.03%) suppresses competing flora while magnesium chloride and potassium sulfate stimulate P. aeruginosa to secrete diffusible blue-green pyocyanin and UV-fluorescent pyoverdine.',
      },
      steps: [
        {
          ar: 'تحقّق من الهالة الزرقاء المخضرّة والرائحة العنبية المميزة حول المستعمرات المنعزلة في الربع الرابع.',
          en: 'Confirm blue-green pigmented halos and characteristic grape-like aroma around isolated Q4 colonies.',
        },
        {
          ar: 'أجرِ اختبار الأوكسيداز (موجب سريع) وصبغة غرام اليدوية لتأكيد العصيات السالبة لغرام.',
          en: 'Perform a rapid oxidase check (positive) and hands-on Gram stain to confirm Gram-negative bacilli.',
        },
        {
          ar: 'وثّق النتيجة في سجل مراقبة المياه الدوائية وفق USP <62> / EP 2.6.13.',
          en: 'Document the finding in the pharmaceutical water QC log per USP <62> / EP 2.6.13.',
        },
      ],
    },
  },
};

/**
 * Builds a complete, live MissionDefinition synced to the active medium workflow preset
 * and (optionally) the currently selected compendial microorganism so LabPad, quizzes,
 * incubation targets, and debrief cards dynamically match the user's mode choice.
 */
export function buildMicroProtocolMission(
  baseMission: MissionDefinition,
  mediumId: CultureMediumId,
  organismSpec?: CompendialOrganismSpec
): MissionDefinition {
  const preset = MICRO_PROTOCOL_PRESETS[mediumId] ?? MICRO_PROTOCOL_PRESETS.tsa;
  const isFungal =
    organismSpec ? organismSpec.group === 'fungi' : preset.organismType === 'fungus';

  return {
    ...baseMission,
    expectedMedium: mediumId,
    source: preset.defaultSource,
    expectedSource: preset.defaultSource,
    organism: organismSpec?.labOrganismId ?? preset.organism,
    organismType: isFungal ? 'fungus' : 'bacteria',
    incubation: organismSpec
      ? {
          tempC: organismSpec.incubation.optimalTempC,
          hours: organismSpec.incubation.optimalHours,
          minTempC: organismSpec.incubation.minTempC,
          maxTempC: organismSpec.incubation.maxTempC,
          minHours: organismSpec.incubation.minHours,
          maxHours: organismSpec.incubation.maxHours,
        }
      : { ...preset.incubation },
    optimalTempC: organismSpec?.incubation.optimalTempC ?? preset.incubation.tempC,
    optimalHours: organismSpec?.incubation.optimalHours ?? preset.incubation.hours,
    storyCase: preset.storyCase,
    scientificBrief: preset.scientificBrief,
    learningObjectives: preset.learningObjectives,
    quizQuestions: preset.quizQuestions,
    subculturingGuide: preset.subculturingGuide,
  };
}

import {
  getSafeLocalStorage,
  safeStorageGetJson,
  safeStorageSetJson,
} from '../utils/safeStorage';
import type { StorageLike } from '../engine/welcomeSplashState';

export type TestStartGuideId =
  | 'micro-isolation-identification'
  | 'micro-gram-stain'
  | 'bio-mitosis-microscopy'
  | 'chem-mobile-phase-prep'
  | 'chem-hplc-paracetamol-assay'
  | 'pcr-gel-electrophoresis'
  | 'usp-dissolution-paddle'
  | 'acid-base-titration'
  | 'uv-vis-calibration-curve'
  | 'standard-solution-dilution'
  | 'calorimetry-thermochemistry'
  | 'iodine-clock-kinetics'
  | 'equilibrium-ksp-qualitative'
  | 'redox-titration';

export type GuideStepIconId =
  | 'flame'
  | 'drag'
  | 'flask'
  | 'microscope'
  | 'gauge'
  | 'dropper'
  | 'pipette'
  | 'chart'
  | 'check';

export type GuideControlGestureId =
  | 'drag-drop'
  | 'press-hold'
  | 'tap-equip'
  | 'tap-arrows'
  | 'swipe-wipe'
  | 'tap-tag';

export interface TestStartGuideStep {
  icon: GuideStepIconId;
  ar: string;
  en: string;
}

export interface TestStartGuideControl {
  id: GuideControlGestureId;
  ar: string;
  en: string;
}

export interface TestStartGuideDefinition {
  id: TestStartGuideId;
  title: { ar: string; en: string };
  objective: { ar: string; en: string };
  steps: readonly TestStartGuideStep[];
  controls: readonly TestStartGuideControl[];
  labTip: { ar: string; en: string };
}

export const TEST_START_GUIDES: Readonly<
  Record<TestStartGuideId, TestStartGuideDefinition>
> = {
  'micro-isolation-identification': {
    id: 'micro-isolation-identification',
    title: {
      ar: 'التخطيط الرباعي والعزل الميكروبي',
      en: '4-Quadrant Streak Plate & Microbial Isolation',
    },
    objective: {
      ar: 'عزل مستعمرات بكتيرية أو فطرية منفردة على وسط الآغار المناسب باستخدام تقنية التخطيط الرباعي المعقّم.',
      en: 'Isolate discrete bacterial or fungal colonies on the appropriate agar medium using aseptic 4-quadrant streaking.',
    },
    steps: [
      {
        icon: 'drag',
        ar: 'اسحب طبق الآغار المناسب (TSA أو MSA أو MacConkey أو SDA) وضعه في منتصف طاولة العمل.',
        en: 'Drag the target agar plate (TSA, MSA, MacConkey, or SDA) onto the center work zone.',
      },
      {
        icon: 'flame',
        ar: 'أشعل الموقد واسحب العروة إلى اللهب حتى الاحمرار للتعقيم ثم اتركها تبرد قبل أخذ العينة.',
        en: 'Light the burner, flame the inoculating loop until red-hot, and allow it to cool before sampling.',
      },
      {
        icon: 'drag',
        ar: 'خطّط الأرباع الأربعة بالتتابع (Q1 ← Q4) مع إعادة تعقيم العروة وتبريدها بين كل ربع وآخر.',
        en: 'Streak Quadrants 1 to 4 sequentially, re-flaming and cooling the loop between every quadrant.',
      },
      {
        icon: 'check',
        ar: 'أغلق الطبق واقلبه رأساً على عقب ثم اسحبه إلى الحاضنة واضبط الحرارة والزمن لتحليل المستعمرات.',
        en: 'Close and invert the plate, move it into the incubator, and set temperature and time to evaluate growth.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب وأفلت', en: 'Drag & Drop' },
      { id: 'press-hold', ar: 'اضغط مطولاً للتعقيم', en: 'Press & Hold to Flame' },
      { id: 'tap-equip', ar: 'انقر للتجهيز والفتح', en: 'Tap to Equip & Toggle' },
    ],
    labTip: {
      ar: 'لا تنسَ تعقيم العروة وتبريدها بين الأرباع؛ نسيان التعقيم يسبب نمواً كثيفاً متداخلاً، والعروة الساخنة تقتل الميكروب.',
      en: 'Always flame and cool the loop between quadrants—skipping sterilization causes lawn overgrowth, while a hot loop kills cells.',
    },
  },

  'micro-gram-stain': {
    id: 'micro-gram-stain',
    title: {
      ar: 'صبغ غرام والفطريات بالمجهر الضوئي 3D',
      en: 'Gram / LPCB Staining & 3D Optical Microscopy',
    },
    objective: {
      ar: 'تحضير شريحة ميكروبية مصبوغة بدقة وفحصها عبر المجهر الضوئي ثلاثي الأبعاد حتى عدسة الغمر الزيتي 100x.',
      en: 'Prepare a properly stained microbial slide and inspect morphology on the 3D optical microscope up to 100x oil immersion.',
    },
    steps: [
      {
        icon: 'flame',
        ar: 'ثبّت المسحة البكتيرية بالحرارة برفق فوق اللهب (أو حضّر غطاء 45° لصبغة LPCB الفطرية).',
        en: 'Gently heat-fix the bacterial smear over the flame (or mount a 45° coverslip for fungal LPCB).',
      },
      {
        icon: 'dropper',
        ar: 'اسحب قطارات الصبغات بالترتيب: الكريستال البنفسجي، اليود، مزيل اللون الكحولي (≤ 20 ثانية)، ثم السفرانين.',
        en: 'Apply reagents in sequence: Crystal Violet, Iodine, Alcohol decolorizer (≤ 20 s), and Safranin counterstain.',
      },
      {
        icon: 'microscope',
        ar: 'انتقل للمجهر 3D، ثبّت الشريحة، شغّل الإضاءة، ودرّج العدسات (4x ← 10x ← 40x ← 100x مع زيت الغمر).',
        en: 'Mount the slide on the 3D stage, power on illumination, and step objectives (4x → 10x → 40x → 100x with immersion oil).',
      },
      {
        icon: 'check',
        ar: 'اضبط البؤرة بالضابط الكبير والدقيق ثم وسّم النتيجة (موجبة/سالبة غرام والشكل المجهري).',
        en: 'Sharpen focus with Coarse & Fine arrows, then classify Gram reaction and cellular morphology.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب القطارات والزيت', en: 'Drag Droppers & Oil' },
      { id: 'tap-arrows', ar: 'أسهم الضبط ▲▼◀▶', en: 'Focus & Stage Arrows' },
      { id: 'tap-equip', ar: 'انقر على أجزاء 3D', en: 'Tap 3D Parts' },
    ],
    labTip: {
      ar: 'تجاوز 20 ثانية بمزيل اللون الكحولي يزيل صبغة البكتيريا موجبة غرام ويعطي نتيجة سالبة كاذبة.',
      en: 'Over-decolorizing beyond 20 seconds strips Crystal Violet from Gram-positive walls, causing a false Gram-negative result.',
    },
  },

  'bio-mitosis-microscopy': {
    id: 'bio-mitosis-microscopy',
    title: {
      ar: 'رصد مراحل الانقسام المتساوي بالمجهر الضوئي',
      en: 'Observing Mitosis Phases Under the Optical Microscope',
    },
    objective: {
      ar: 'تحضير شريحة نباتية أو حيوانية يدوياً، فحصها بالمجهر الضوئي 3D، ووسم الأطوار الخمسة لحساب المؤشر الانقسامي MI.',
      en: 'Prepare a plant squash or animal blastula slide hands-on, focus the 3D microscope, and tag all 5 phases to compute the Mitotic Index.',
    },
    steps: [
      {
        icon: 'drag',
        ar: 'اختر العينة (قمة جذر البصل، أريمة الوايت فيش، أو الفول) واقطع 1–2 مم من الميريستيم القمي بالمشرط.',
        en: 'Choose a specimen (Onion Root, Whitefish Blastula, or Broad Bean) and slice the 1–2 mm apical meristem with the scalpel.',
      },
      {
        icon: 'dropper',
        ar: 'طبّق التحلل بـ 1M HCl والشطف والصبغ، ثم اسحب الغطاء بزاوية 45° واضغط مطولاً للسحق الأحادي الطبقة.',
        en: 'Apply 1M HCl hydrolysis, water rinse, and chromosome stain, mount the 45° coverslip, and press-and-hold to form a monolayer.',
      },
      {
        icon: 'microscope',
        ar: 'ركّب الشريحة على المجهر 3D، شغّل الإضاءة، ارفع التكبير إلى 40x واضبط البؤرة بأسهم ▲ / ▼.',
        en: 'Mount the slide on the 3D microscope, switch power ON, rotate to 40x, and focus sharply with ▲ / ▼ arrows.',
      },
      {
        icon: 'check',
        ar: 'كبّر العدسة العينية وانقر مباشرة على الخلايا لوسم الأطوار الخمسة وقارنها بالصور المجهرية الحقيقية.',
        en: 'Expand the ocular view, tap cells directly to tag all 5 mitosis phases, and compare with real optical micrographs.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب المشرط والصبغات', en: 'Drag Scalpel & Stains' },
      { id: 'press-hold', ar: 'اضغط مطولاً للسحق', en: 'Press & Hold Squash' },
      { id: 'tap-tag', ar: 'انقر على الخلايا للوسم', en: 'Tap Cells to Tag' },
    ],
    labTip: {
      ar: 'القطع بعيداً عن أول 1–2 مم يقلل الخلايا المنقسمة، والضغط الزائد فوق 78% يهشّم الخلايا والكروموسومات.',
      en: 'Slicing beyond the 1–2 mm meristem yields fewer dividing cells, while pressing above 78% crushes the cell walls.',
    },
  },

  'chem-mobile-phase-prep': {
    id: 'chem-mobile-phase-prep',
    title: {
      ar: 'تحضير الطور المتحرك وضبط pH للمحلول المنظم',
      en: 'HPLC Mobile Phase & Buffer pH Preparation',
    },
    objective: {
      ar: 'تحضير محلول منظم فوسفاتي بدقة وزنية ومزج الطور المتحرك وضبط درجة الحموضة pH على القيمة المستهدفة.',
      en: 'Weigh phosphate buffer salt accurately, dissolve on the magnetic stirrer, and adjust mobile phase pH to specification.',
    },
    steps: [
      {
        icon: 'gauge',
        ar: 'صفّر الميزان التحليلي (Tare) ثم زن كمية الملح المطلوبة بدقة وانقلها إلى الدورق الزجاجي.',
        en: 'Tare the analytical balance, weigh the exact buffer salt mass, and transfer it to the beaker.',
      },
      {
        icon: 'flask',
        ar: 'أضف الماء المقطّر وضع القضيب المغناطيسي وشغّل محرك التقليب حتى الذوبان الكامل.',
        en: 'Add purified water, drop in the magnetic stir bar, and run the magnetic stirrer until fully dissolved.',
      },
      {
        icon: 'dropper',
        ar: 'اغمر قطب مقياس pH وأضف قطرات الحمض/القاعدة ببطء حتى تستقر القراءة ضمن النطاق المطلوب.',
        en: 'Immerse the pH electrode and titrate acid/base drops carefully until pH stabilizes inside the target window.',
      },
      {
        icon: 'check',
        ar: 'أكمل الحجم بالمذيب العضوي (الميثانول/الأسيتونيتريل) واعرض تقرير التقييم النهائي.',
        en: 'Complete the aqueous-organic mixture ratio and review your accuracy debrief.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب الأدوات والمحاليل', en: 'Drag Labware & Reagents' },
      { id: 'press-hold', ar: 'اضغط مطولاً للتنقيط', en: 'Press & Hold Dosing' },
      { id: 'tap-equip', ar: 'انقر لتشغيل الأجهزة', en: 'Tap Controls' },
    ],
    labTip: {
      ar: 'تجاهل تصفير الميزان (Tare) أو تجاوز قيمة pH المستهدفة يسبب انزياح زمن الاحتجاز وتشوه القمم في جهاز HPLC.',
      en: 'Skipping balance Tare or overshooting target pH shifts retention time and ruins chromatographic peak shape.',
    },
  },

  'chem-hplc-paracetamol-assay': {
    id: 'chem-hplc-paracetamol-assay',
    title: {
      ar: 'معايرة الباراسيتامول الكمي بجهاز HPLC',
      en: 'Quantitative HPLC Paracetamol Assay',
    },
    objective: {
      ar: 'تحضير عينة الباراسيتامول وترشيحها عبر مرشح 0.45 µm ثم حقنها وتشغيل جهاز HPLC ثلاثي الأبعاد لتحليل الكروماتوغرام.',
      en: 'Prepare and 0.45 µm syringe-filter a Paracetamol sample, inject it into the 3D HPLC system, and evaluate the chromatogram.',
    },
    steps: [
      {
        icon: 'gauge',
        ar: 'انقر على محطة الميزان والوزن لتحضير العينة وإذابتها في الطور المتحرك داخل الدورق الحجمي.',
        en: 'Open the analytical balance station to weigh and dissolve the sample in mobile phase.',
      },
      {
        icon: 'pipette',
        ar: 'رشّح المحلول عبر مرشح المحقنة (0.45 µm) داخل قنينة الحقن الزجاجية لحماية العمود الكروماتوغرافي.',
        en: 'Filter the sample through the 0.45 µm syringe filter into an autosampler vial to protect the column.',
      },
      {
        icon: 'chart',
        ar: 'افتح وحدة جهاز HPLC 3D، اضبط معدل التدفق والطول الموجي، ثم شغّل الحقن وراقب الضغط والقمم.',
        en: 'Open the 3D HPLC station, verify flow rate and UV wavelength, and start injection to monitor pressure and peaks.',
      },
      {
        icon: 'check',
        ar: 'تحقق من زمن الاحتجاز (RT) ومساحة القمة ونسبة المعايرة الكميّة في التقرير النهائي.',
        en: 'Review retention time (RT), peak area, and % assay accuracy in the final report.',
      },
    ],
    controls: [
      { id: 'tap-equip', ar: 'انقر للتكبير على المحطات', en: 'Tap 3D Stations' },
      { id: 'drag-drop', ar: 'اسحب العينات والمحقنة', en: 'Drag Vials & Syringe' },
      { id: 'press-hold', ar: 'اضغط للترشيح والوزن', en: 'Press to Filter & Weigh' },
    ],
    labTip: {
      ar: 'حقن عينة دون ترشيح عبر مرشح 0.45 µm يؤدي لانسداد العمود وارتفاع الضغط التشغيلي بشكل حرج.',
      en: 'Injecting unfiltered samples without a 0.45 µm syringe filter clogs the column frit and triggers overpressure.',
    },
  },

  'pcr-gel-electrophoresis': {
    id: 'pcr-gel-electrophoresis',
    title: {
      ar: 'تفاعل البوليميراز المتسلسل PCR والترحيل الكهربائي',
      en: 'PCR Amplification & Agarose Gel Electrophoresis',
    },
    objective: {
      ar: 'سحب كواشف PCR بالماصة الدقيقة وتغيير الرؤوس، تشغيل الدورات الحرارية، وترحيل شظايا الـ DNA على هلام الآغاروز.',
      en: 'Pipette PCR master mix reagents with clean tips, run thermal cycling, and separate DNA bands on agarose gel.',
    },
    steps: [
      {
        icon: 'pipette',
        ar: 'ركّب رأس ماصة معقّم جديد، اسحب الكواشف بالترتيب داخل أنبوب PCR، وتخلّص من الرأس بعد كل كاشف.',
        en: 'Attach a fresh sterile pipette tip, dispense each PCR reagent into the tube, and eject the tip between reagents.',
      },
      {
        icon: 'gauge',
        ar: 'انقل الأنبوب إلى جهاز التدوير الحراري (Thermal Cycler) واضبط درجات المسخ والالتصاق والاستطالة.',
        en: 'Load the PCR tube into the thermal cycler and verify denaturation, annealing, and extension temperatures.',
      },
      {
        icon: 'drag',
        ar: 'حمّل سلم الـ DNA القياسي وعينة PCR داخل آبار هلام الآغاروز برفق دون ثقب الجل.',
        en: 'Load the DNA ladder and amplified PCR sample gently into the agarose gel wells.',
      },
      {
        icon: 'check',
        ar: 'شغّل مصدر الجهد الكهربائي وافحص حزم الـ DNA تحت الإضاءة فوق البنفسجية لتأكيد الحجم المتوقع.',
        en: 'Run electrophoresis voltage and inspect UV transilluminator bands against the DNA ladder.',
      },
    ],
    controls: [
      { id: 'tap-equip', ar: 'انقر لتركيب وطرد الرؤوس', en: 'Tap Tip Mount & Eject' },
      { id: 'drag-drop', ar: 'اسحب الماصة والأنابيب', en: 'Drag Pipette & Tubes' },
      { id: 'tap-arrows', ar: 'ضبط الحرارة والجهد', en: 'Adjust Temp & Voltage' },
    ],
    labTip: {
      ar: 'إعادة استخدام نفس رأس الماصة بين الكواشف يسبب تلوثاً متبادلاً (Cross-Contamination) ويُفشل تفاعل الـ PCR.',
      en: 'Reusing a pipette tip across different reagents causes cross-contamination and compromises PCR specificity.',
    },
  },

  'usp-dissolution-paddle': {
    id: 'usp-dissolution-paddle',
    title: {
      ar: 'اختبار الذوبان الدوائي USP <711> والتحليل الطيفي',
      en: 'USP <711> Dissolution Testing & Analytical Assay',
    },
    objective: {
      ar: 'تشغيل جهاز الذوبان بالمجداف عند 37.0 °C، سحب عينات زمنية مرشحة، وتحديد نسبة التحرر الدوائي عند 30 دقيقة.',
      en: 'Operate the paddle dissolution bath at 37.0 °C, withdraw filtered aliquots, and quantify % drug release at 30 minutes.',
    },
    steps: [
      {
        icon: 'gauge',
        ar: 'تحقق من حرارة الحمام المائي (37.0 ± 0.5 °C) وسرعة دوران المجداف (50 RPM) وتفريغ الغازات.',
        en: 'Verify bath temperature (37.0 ± 0.5 °C), paddle speed (50 RPM), and deaerated medium.',
      },
      {
        icon: 'drag',
        ar: 'أسقط القرص الدوائي داخل الوعاء وشغّل اختبار الذوبان لبدء التحرر التدريجي.',
        en: 'Drop the tablet into the dissolution vessel and start paddle rotation.',
      },
      {
        icon: 'pipette',
        ar: 'اسحب العينة عند النقاط الزمنية ومررها عبر المرشح ثم انقلها لمرحلة التحليل الكمي.',
        en: 'Withdraw aliquots at scheduled timepoints, filter cleanly, and route them to quantitative analysis.',
      },
      {
        icon: 'check',
        ar: 'قارن نسبة الذوبان المقاسة مع معيار دستور الأدوية (Q ≥ 80% عند 30 دقيقة).',
        en: 'Compare measured % release against the pharmacopeial Q ≥ 80% (30 min) acceptance threshold.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب القرص والمحقنة', en: 'Drag Tablet & Syringe' },
      { id: 'tap-equip', ar: 'انقر لضبط الجهاز والسحب', en: 'Tap Controls & Sample' },
      { id: 'tap-arrows', ar: 'ضبط الحرارة والسرعة', en: 'Adjust Temp & RPM' },
    ],
    labTip: {
      ar: 'عدم استقرار الحرارة عند 37.0 °C أو سحب العينة دون ترشيح يغير سرعة الذوبان ويعطي قراءة غير مطابقة للمواصفة.',
      en: 'Temperature drift away from 37.0 °C or skipping aliquot filtration distorts release kinetics and fails QC limits.',
    },
  },

  'acid-base-titration': {
    id: 'acid-base-titration',
    title: {
      ar: 'المعايرة الحجمية حمض–قاعدة ومنحنى pH',
      en: 'Acid-Base Volumetric Titration & pH Curve',
    },
    objective: {
      ar: 'تحديد نقطة التكافؤ بدقة عبر تنقيط السحاحة، مراقبة تحول لون الكاشف ومنحنى pH، وحساب المولارية المجهولة.',
      en: 'Reach the equivalence endpoint via precision burette dosing, observe indicator & pH transitions, and compute unknown molarity.',
    },
    steps: [
      {
        icon: 'dropper',
        ar: 'اختر اتجاه المعايرة وأضف بضع قطرات من الكاشف المناسب (مثل الفينولفثالين) إلى الدورق المخروطي.',
        en: 'Select the titration direction and add drops of the proper indicator (e.g., Phenolphthalein) to the Erlenmeyer flask.',
      },
      {
        icon: 'gauge',
        ar: 'افتح صمام السحاحة لتدفق مستمر في البداية، ثم انتقل للتنقيط البطيء قطرة بقطرة عند الاقتراب من نقطة التكافؤ.',
        en: 'Open the burette stopcock steadily at first, then slow to drop-by-drop dosing near the equivalence point.',
      },
      {
        icon: 'flask',
        ar: 'رجّ الدورق (Swirl) لدمج اللون المؤقت ومراقبة لحظة ثبات اللون الوردي الباهت أو انعطاف منحنى pH.',
        en: 'Swirl the flask to blend lingering color and catch the first persistent faint endpoint hue.',
      },
      {
        icon: 'check',
        ar: 'أوقف السحاحة فور الوصول لنقطة النهاية وأكّد الحساب للحصول على المولارية الحقيقية.',
        en: 'Close the stopcock immediately at the endpoint and confirm your molarity calculation.',
      },
    ],
    controls: [
      { id: 'press-hold', ar: 'اضغط مطولاً للتدفق', en: 'Press & Hold Stream' },
      { id: 'tap-equip', ar: 'انقر للتنقيط والرجّ', en: 'Tap Drop & Swirl' },
      { id: 'drag-drop', ar: 'اسحب قطارة الكاشف', en: 'Drag Indicator Dropper' },
    ],
    labTip: {
      ar: 'التوقف المتأخر ولو بـ 0.5 mL بعد نقطة التكافؤ يسبب تجاوزاً لونياً (Overshoot) ويرفع نسبة الخطأ في المولارية.',
      en: 'Overshooting the endpoint by even 0.5 mL shifts the solution deep pink and introduces significant molarity error.',
    },
  },

  'uv-vis-calibration-curve': {
    id: 'uv-vis-calibration-curve',
    title: {
      ar: 'التحليل الطيفي بالـ UV-Vis ومنحنى المعايرة',
      en: 'UV-Vis Spectrophotometry & Calibration Curve',
    },
    objective: {
      ar: 'ضبط λmax على 243 nm، تصفير Blank، بناء منحنى معايرة خطي للباراسيتامول (R² ≥ 0.995)، وتقدير تركيز العينة المجهولة.',
      en: 'Set λmax to 243 nm, zero Blank, build a linear Paracetamol calibration curve (R² ≥ 0.995), and quantify the unknown sample.',
    },
    steps: [
      {
        icon: 'gauge',
        ar: 'استخدم أسهم ▲ / ▼ على المطياف لضبط الطول الموجي على ذروة الباراسيتامول λmax = 243 nm.',
        en: 'Use the ▲ / ▼ instrument arrows to set wavelength to Paracetamol λmax = 243 nm.',
      },
      {
        icon: 'drag',
        ar: 'اسحب ورق العدسات فوق الكيوفيت لمسح بصمات الأصابع، ثم اسحبها داخل الحجرة وأغلق الغطاء المعتم.',
        en: 'Drag Lens Tissue across the cuvette faces to wipe smudges, insert into the chamber, and close the dark lid.',
      },
      {
        icon: 'chart',
        ar: 'صفّر الجهاز بمحلول Blank (ZERO / BLANK = 0.000)، ثم قس القياسيات الأربعة (5–20 µg/mL) لرسم المنحنى.',
        en: 'Press ZERO / BLANK with Blank solvent (0.000 Abs), then measure all 4 standards (5–20 µg/mL) to plot the curve.',
      },
      {
        icon: 'check',
        ar: 'امسح وقس العينة المجهولة (?) ثم أكّد التركيز المحسوب C = (A − b) / m لعرض تقرير التقييم.',
        en: 'Wipe and measure the Unknown Sample (?), then confirm C = (A − b) / m to view your graded report.',
      },
    ],
    controls: [
      { id: 'swipe-wipe', ar: 'اسحب لمسح الكيوفيت', en: 'Drag to Wipe Optics' },
      { id: 'drag-drop', ar: 'اسحب الكيوفيت للحجرة', en: 'Drag Cuvette to Slot' },
      { id: 'tap-arrows', ar: 'أزرار ▲▼ و ZERO/READ', en: '▲▼ & ZERO/READ Keys' },
    ],
    labTip: {
      ar: 'تخطي مسح بصمات الكيوفيت يضيف تشتتاً (+0.18 Abs)، والقياس بغطاء مفتوح يسبب خطأ الضوء الشارد المحيطي.',
      en: 'Unwiped fingerprint smudges add +0.18 Abs scatter, and leaving the lid open causes an Ambient Stray Light Error.',
    },
  },

  'standard-solution-dilution': {
    id: 'standard-solution-dilution',
    title: {
      ar: 'تحضير المحاليل القياسية والتخفيف الكمي',
      en: 'Standard Solutions Preparation & Quantitative Dilution',
    },
    objective: {
      ar: 'توزين 6.2420 g من CuSO₄·5H₂O، النقل مع الشطف الكمي 2× إلى دورق 250 mL، ضبط التقعّر بزاوية 0°، ثم التخفيف إلى 0.0200 M.',
      en: 'Weigh 6.2420 g of CuSO₄·5H₂O, dissolve and 2× rinse into a 250 mL flask, level at 0° eye-level, and dilute 20.00 mL to 100.0 mL.',
    },
    steps: [
      {
        icon: 'gauge',
        ar: 'افتح حاجز الهواء، ضع قارب الوزن واضغط TARE (0.0000 g)، أضف 6.2420 g بالملعقة، ثم أغلق الباب.',
        en: 'Open the draft shield, seat the weighing boat, press TARE, scoop 6.2420 g with the spatula, and shut the door.',
      },
      {
        icon: 'flask',
        ar: 'أذب البلورات في البيكر، اسكب عبر القمع إلى الدورق 250 mL، واشطف البيكر مرتين (2×) بالماء المقطر.',
        en: 'Dissolve crystals completely in the beaker, pour through the funnel into the 250 mL flask, and rinse twice.',
      },
      {
        icon: 'dropper',
        ar: 'اضبط زاوية النظر على 0°، أكمل للعلامة بقطارة باستور دون تجاوز، واقلب الدورق المغلق 10 مرات.',
        en: 'Align eye-level to 0°, finish drop-by-drop to the 250 mL mark, stopper, and invert 10 times.',
      },
      {
        icon: 'pipette',
        ar: 'انقل 20.00 mL بالماصة الحجمية إلى دورق 100 mL وأتمم الحجم والمجانسة قبل اعتماد النتيجة.',
        en: 'Pipette 20.00 mL into the 100 mL flask, level at 0°, mix 10×, and submit final QC verdict.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب الأدوات والمحاليل', en: 'Drag Tools & Glassware' },
      { id: 'press-hold', ar: 'ثبّت فوق الفوهة للصب', en: 'Hold Over Neck to Pour' },
      { id: 'tap-equip', ar: 'زر TARE ومزلق الزاوية', en: 'TARE Key & Eye Slider' },
    ],
    labTip: {
      ar: 'نسيان زر TARE أو شطف البيكر أو قلب الدورق 10 مرات ينتقل مباشرة إلى التركيز النهائي ويظهر في التشريح الكمي.',
      en: 'Skipping TARE, 2× rinses, 0° meniscus alignment, or 10× inversions skews final molarity.',
    },
  },

  'calorimetry-thermochemistry': {
    id: 'calorimetry-thermochemistry',
    title: {
      ar: 'المسعرات والكيمياء الحرارية (ΔH)',
      en: 'Calorimetry & Thermochemistry (ΔH)',
    },
    objective: {
      ar: 'معايرة السعة الحرارية C_cal، قياس حرارة تعادل HCl/NaOH الطاردة وحرارة إذابة NH₄NO₃ الماصة، ثم الاستيفاء العكسي لتحديد ΔH ضمن ±3.0%.',
      en: 'Calibrate C_cal, measure exothermic HCl/NaOH neutralization and endothermic NH₄NO₃ dissolution, and back-extrapolate ΔT₀ within ±3.0%.',
    },
    steps: [
      {
        icon: 'flask',
        ar: 'ادخل الكوب الثاني داخل الأول للعزل، اسكب الماء البارد والساخن، أغلق الغطاء، أدخل المجس، وحرّك السلك لمعايرة C_cal.',
        en: 'Nest the inner polystyrene cup, add cold & warm water, cap the lid, insert probe mid-depth, and stir to calibrate C_cal.',
      },
      {
        icon: 'gauge',
        ar: 'أضف HCl ثم NaOH (1.000 M)، أغلق الغطاء واستمر بالتحريك لتسجيل منحنى التعادل الطارد (-57.30 kJ/mol).',
        en: 'Pour 1.000 M HCl then NaOH, close the lid, and stir to record the exothermic neutralization curve (-57.30 kJ/mol).',
      },
      {
        icon: 'dropper',
        ar: 'صفّر قارب الوزن (TARE)، زن 8.0040 g من NH₄NO₃، أذبها في المسعر وأغلق الغطاء لقياس التبريد الماص (+25.70 kJ/mol).',
        en: 'TARE the weighing boat, weigh 8.0040 g NH₄NO₃, dissolve in the cup, and cap to track endothermic cooling (+25.70 kJ/mol).',
      },
      {
        icon: 'chart',
        ar: 'اسحب نقطتي المنحنى للاستيفاء العكسي عند t₀، وأدخل قيمتي ΔH بإشارتيهما (- و+) ثم اعتمد تقرير ضبط الجودة.',
        en: 'Drag the tail anchor dots to back-extrapolate at t₀, enter signed ΔH values (- and +), and submit QC verdict.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب الكوب والغطاء والمجس', en: 'Drag Cup, Lid & Probe' },
      { id: 'press-hold', ar: 'ثبّت فوق الكوب للسكب', en: 'Hold Over Cup to Pour' },
      { id: 'tap-equip', ar: 'تحريك السلك ونقطتي المنحنى', en: 'Stir Loop & Plot Anchors' },
    ],
    labTip: {
      ar: 'نسيان الكوب الثاني أو فتح الغطاء يضاعف فقدان الحرارة النيوتوني، وملامسة المجس للقاع تحرّف القراءة ±0.35 °C.',
      en: 'Missing the double cup or lid speeds Newtonian cooling; touching the wall biases temperature by ±0.35 °C.',
    },
  },

  'iodine-clock-kinetics': {
    id: 'iodine-clock-kinetics',
    title: {
      ar: 'تفاعل ساعة اليود وحركية التفاعل الكيميائي',
      en: 'Iodine Clock Reaction & Chemical Kinetics',
    },
    objective: {
      ar: 'قياس أزمنة وميض ساعة اليود عبر 5 تشغيلات لتحديد الرتب (m=1, n=1)، ثابت السرعة k(25 °C)، وطاقة التنشيط E_a ضمن ±6.0%.',
      en: 'Time the iodine clock blue-black flash across 5 runs to determine orders (m=1, n=1), k(25 °C), and E_a within ±6.0%.',
    },
    steps: [
      {
        icon: 'flask',
        ar: 'حضّر التشغيل 1 (10 KI + 5 Na₂S₂O₃ + 2 نشا + 23 H₂O في A، و10 Na₂S₂O₈ في B) ثم اسكب B في A وشغّل الساعة حتى الوميض (20.00 s).',
        en: 'Prepare Run 1 (50.0 mL total), pour Flask B into A, start stopwatch, swirl, and stop on the blue-black flash (20.00 s).',
      },
      {
        icon: 'dropper',
        ar: 'نفّذ التشغيل 2 (20 mL KI) والتشغيل 3 (20 mL Na₂S₂O₈) مع إنقاص الماء إلى 13.0 mL للحفاظ على ثبات الحجم الكلي.',
        en: 'Run 2 (20 mL KI) and Run 3 (20 mL Na₂S₂O₈) while lowering H₂O to 13.0 mL to keep V_total = 50.0 mL.',
      },
      {
        icon: 'gauge',
        ar: 'ثبّت الدورقين داخل الحمام المائي عند 35.0 °C ثم 45.0 °C وانتظر الاتزان الحراري قبل السكب والتوقيت.',
        en: 'Dock both flasks in the water bath at 35.0 °C and 45.0 °C, equilibrate fully, then mix and time each flash.',
      },
      {
        icon: 'chart',
        ar: 'اقرأ منحنى أرينيوس (ln k مقابل 1000/T)، حدّد m وn، وأدخل k وE_a لإصدار تقرير التشريح الكمي.',
        en: 'Read the Arrhenius plot (ln k vs 1000/T), choose m & n, and submit k(25 °C) and E_a for QC Autopsy.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب الدورق B للسكب', en: 'Drag Flask B to Pour' },
      { id: 'tap-equip', ar: 'ابدأ / أوقف ساعة الإيقاف', en: 'START / STOP Stopwatch' },
      { id: 'press-hold', ar: 'حرّك الدورق A دائرياً', en: 'Circular Swirl Mixing' },
    ],
    labTip: {
      ar: 'نسيان Na₂S₂O₃ يسبب وميضاً فورياً (<0.4 s)، وعدم خفض الماء يغيّر جميع التراكيز ويشوّه الرتبتين m وn.',
      en: 'Omitting Na₂S₂O₃ triggers an instant flash (<0.4 s); wrong H₂O volume dilutes all reagents and skews m & n.',
    },
  },

  'equilibrium-ksp-qualitative': {
    id: 'equilibrium-ksp-qualitative',
    title: {
      ar: 'الاتزان الكيميائي وثابت K_sp والتحليل النوعي للكاتيونات',
      en: 'Chemical Equilibrium, K_sp & Qualitative Cation Analysis',
    },
    objective: {
      ar: 'استكشاف مبدأ لو شاتيليه على معقدات الكوبالت ثم فصل وتشخيص Ag⁺ وPb²⁺ وCu²⁺ وFe³⁺ بالترسيب الانتقائي والطرد المتوازن.',
      en: 'Map Le Chatelier shifts on cobalt complexes, then separate and identify Ag⁺, Pb²⁺, Cu²⁺, and Fe³⁺ via K_sp precipitation and balanced centrifugation.',
    },
    steps: [
      {
        icon: 'dropper',
        ar: 'اسحب Conc. HCl وH₂O وAgNO₃ فوق أنبوب الكوبالت 1، واسحب الأنبوب 2 بين الحمامين (80 °C و0 °C) لملاحظة التحول الوردي↔الأزرق.',
        en: 'Drag Conc. HCl, H₂O & AgNO₃ over Tube 1, and move Tube 2 between Hot (80 °C) and Ice (0 °C) baths to watch pink↔blue shifts.',
      },
      {
        icon: 'flask',
        ar: 'في المجموعة 1: أضف 6 M HCl، وازِن أنبوب المجهول مع CB في جهاز الطرد، افصل S1، سخّن عند 85 °C وافحص Pb²⁺ بـ KI وAg⁺ بـ NH₃/HNO₃.',
        en: 'In Group I: add 6 M HCl, spin Unknown + CB balanced, decant S1, heat at 85 °C, confirm PbI₂ (KI) and white AgCl (NH₃/HNO₃).',
      },
      {
        icon: 'gauge',
        ar: 'في مرحلة Cu / Fe: قِس pH بالشريط، رسب بـ NaOH، أذب Cu بفائض NH₃ (pH ≥ 10)، افصل بالطرد المتوازن، ثم أكّد Fe³⁺ بـ HCl وKSCN.',
        en: 'In Cu / Fe: dip pH strip, add NaOH, dissolve Cu²⁺ in excess NH₃ (pH ≥ 10), spin balanced, and confirm blood-red Fe³⁺ with HCl + KSCN.',
      },
      {
        icon: 'chart',
        ar: 'قدّم تشخيصك للعينة المجهولة وإجابات الاتزان وQ مقابل K_sp في التقرير النهائي لفتح التشريح وجسر الواقع.',
        en: 'Submit your unknown ion calls plus equilibrium and Q vs. K_sp answers in Report to unlock autopsy & Reality Bridge.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب القطّارات للتنقيط المستمر', en: 'Drag Droppers to Drip' },
      { id: 'drag-drop', ar: 'اسحب الأنابيب للطرد والحمام', en: 'Drag Tubes to Spin/Heat' },
      { id: 'tap-equip', ar: 'أغلق الغطاء واضغط تدوير', en: 'Close Lid & Press SPIN' },
    ],
    labTip: {
      ar: 'لا تُشغّل جهاز الطرد المركزي أبداً دون أنبوب الموازنة CB، ولا تضف NaOH قبل 6 M HCl حتى لا يتكوّن راسب طيني مختلط.',
      en: 'Never spin the centrifuge without the water counterbalance CB, and never add NaOH before 6 M HCl to prevent muddy mixed sludge.',
    },
  },

  'redox-titration': {
    id: 'redox-titration',
    title: {
      ar: 'معايرة الأكسدة والاختزال: البرمنغنات واليودية',
      en: 'Redox Titration: Permanganometry & Iodometry',
    },
    objective: {
      ar: 'تقييس KMnO₄ بالأوكسالات الساخنة وتقدير Fe²⁺ المجهول ثم معايرة اليود بمحلول Na₂S₂O₃ بدقة ±1.5%.',
      en: 'Standardize KMnO₄ against hot oxalate, assay unknown Fe²⁺, and titrate I₂ with Na₂S₂O₃ within ±1.5% QC.',
    },
    steps: [
      {
        icon: 'flask',
        ar: 'اسحب قارورة KMnO₄ إلى قمع السحاحة، ثم ضع كأس النفايات تحت الطرف وأدر الصنبور لإخراج فقاعة الهواء.',
        en: 'Drag KMnO₄ over the funnel to fill the burette, place Waste Beaker below, and open stopcock to bleed the tip bubble.',
      },
      {
        icon: 'flame',
        ar: 'حمّض الأوكسالات بـ 1 M H₂SO₄ وسخّنه إلى 60–70 °C على السخّان مع مقياس الحرارة ثم عاير حتى وردي باهت.',
        en: 'Acidify oxalate with 1 M H₂SO₄, heat to 60–70 °C on the hotplate with thermometer probe, and titrate to faint pink.',
      },
      {
        icon: 'dropper',
        ar: 'في تقدير Fe²⁺ حمّض بـ H₂SO₄ دون تسخين؛ وفي المعايرة اليودية أخّر النشاء 1% حتى الأصفر القشّي الباهت.',
        en: 'Acidify Fe²⁺ with H₂SO₄ without heating; in iodometry delay 1% starch until pale straw yellow before finishing dropwise.',
      },
      {
        icon: 'chart',
        ar: 'أدخل التراكيز المحسوبة في التقرير النهائي لفتح تشريح الأخطاء وجسر الواقع المخبري.',
        en: 'Enter your calculated molarities in Scene 4 to unlock the QC autopsy and Reality Bridge.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب القوارير والزجاجيات', en: 'Drag Bottles & Vessels' },
      { id: 'drag-drop', ar: 'أدر الصنبور باللمس للتحكم بالتدفق', en: 'Rotate Stopcock Valve' },
      { id: 'tap-equip', ar: 'حرّك الدورق دائرياً للمجانسة', en: 'Swirl Flask Circularly' },
    ],
    labTip: {
      ar: 'اقرأ الحافة العليا لمحلول KMnO₄ المعتم وقاع التقعّر لمحلول Na₂S₂O₃ الشفاف على مستوى العين 0°.',
      en: 'Read the top edge for opaque KMnO₄ and the bottom meniscus for clear Na₂S₂O₃ strictly at eye level (0°).',
    },
  },
};

export const ALL_TEST_START_GUIDE_IDS: readonly TestStartGuideId[] = Object.keys(
  TEST_START_GUIDES
) as TestStartGuideId[];

const GUIDE_ALIAS_MAP: Readonly<Record<string, TestStartGuideId>> = {
  // Mission aliases
  'micro-isolation-identification': 'micro-isolation-identification',
  'micro-gram-stain': 'micro-gram-stain',
  'bio-mitosis-microscopy': 'bio-mitosis-microscopy',
  'chem-mobile-phase-prep': 'chem-mobile-phase-prep',
  'chem-hplc-paracetamol-assay': 'chem-hplc-paracetamol-assay',
  'pharma-hplc-assay': 'chem-hplc-paracetamol-assay',
  'troubleshoot-hplc-gc': 'chem-hplc-paracetamol-assay',
  'pcr-gel-electrophoresis': 'pcr-gel-electrophoresis',
  'instrument-pcr-cycler': 'pcr-gel-electrophoresis',
  'usp-dissolution-paddle': 'usp-dissolution-paddle',
  'acid-base-titration': 'acid-base-titration',
  'uv-vis-calibration-curve': 'uv-vis-calibration-curve',
  'physics-uv-vis-optics': 'uv-vis-calibration-curve',
  'standard-solution-dilution': 'standard-solution-dilution',
  'calorimetry-thermochemistry': 'calorimetry-thermochemistry',
  'iodine-clock-kinetics': 'iodine-clock-kinetics',
  'equilibrium-ksp-qualitative': 'equilibrium-ksp-qualitative',
  'redox-titration': 'redox-titration',
  // Playable instrument simulator IDs
  generic_hplc: 'chem-hplc-paracetamol-assay',
  generic_magnetic_stirrer: 'chem-mobile-phase-prep',
  generic_biological_microscope: 'micro-gram-stain',
  generic_pcr_thermal_cycler: 'pcr-gel-electrophoresis',
  generic_electrophoresis_system: 'pcr-gel-electrophoresis',
  generic_dissolution: 'usp-dissolution-paddle',
  generic_uv_vis: 'uv-vis-calibration-curve',
  generic_digital_burette: 'acid-base-titration',
  generic_photometric_titrator: 'acid-base-titration',
};

export function resolveTestStartGuideId(
  missionId: string | null | undefined,
  instrumentSimulatorId?: string | null
): TestStartGuideId | null {
  if (instrumentSimulatorId && GUIDE_ALIAS_MAP[instrumentSimulatorId]) {
    return GUIDE_ALIAS_MAP[instrumentSimulatorId];
  }
  if (missionId && GUIDE_ALIAS_MAP[missionId]) {
    return GUIDE_ALIAS_MAP[missionId];
  }
  return null;
}

export function getTestStartGuide(
  guideId: TestStartGuideId | null | undefined
): TestStartGuideDefinition | null {
  if (!guideId) return null;
  return TEST_START_GUIDES[guideId] ?? null;
}

export const DISMISSED_TEST_GUIDES_STORAGE_KEY = 'labcraft_dismissed_test_guides_v1';

function sanitizeDismissedGuideIds(raw: unknown): TestStartGuideId[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw.filter(
        (item): item is TestStartGuideId =>
          typeof item === 'string' && item in TEST_START_GUIDES
      )
    )
  );
}

export function readDismissedTestGuides(
  storage: StorageLike | null = getSafeLocalStorage()
): TestStartGuideId[] {
  return safeStorageGetJson<TestStartGuideId[]>(
    storage,
    DISMISSED_TEST_GUIDES_STORAGE_KEY,
    sanitizeDismissedGuideIds,
    []
  );
}

export function isTestGuideDismissed(
  guideId: TestStartGuideId,
  storage: StorageLike | null = getSafeLocalStorage()
): boolean {
  return readDismissedTestGuides(storage).includes(guideId);
}

export function setTestGuideDismissed(
  guideId: TestStartGuideId,
  dismissed: boolean,
  storage: StorageLike | null = getSafeLocalStorage()
): TestStartGuideId[] {
  const current = new Set(readDismissedTestGuides(storage));
  if (dismissed) {
    current.add(guideId);
  } else {
    current.delete(guideId);
  }
  const next = Array.from(current);
  safeStorageSetJson(storage, DISMISSED_TEST_GUIDES_STORAGE_KEY, next);
  return next;
}

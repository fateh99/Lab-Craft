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
  | 'usp-dissolution-paddle'
  | 'acid-base-titration'
  | 'uv-vis-calibration-curve'
  | 'standard-solution-dilution'
  | 'calorimetry-thermochemistry'
  | 'iodine-clock-kinetics'
  | 'equilibrium-ksp-qualitative'
  | 'redox-titration'
  | 'uv-vis-beer-lambert'
  | 'biomolecules-qualitative-tests'
  | 'bradford-protein-assay'
  | 'tlc-rf-chromatography'
  | 'aspirin-synthesis-lab'
  | 'plasmid-genetic-circuits'
  | 'enzyme-engineering-lab'
  | 'distillation-lle'
  | 'rapid-biochem-id'
  | 'imvic-tsi-id'
  | 'ziehl-neelsen-afb'
  | 'kirby-bauer-ast'
  | 'urine-culture-cled'
  | 'mic-broth-microdilution'
  | 'lal-gel-clot'
  | 'sterility-membrane-filtration'
  | 'water-membrane-filtration'
  | 'usp81-well-diffusion'
  | 'growth-promotion-test'
  | 'antimicrobial-effectiveness-test'
  | 'cleanroom-em-usp1116'
  | 'disinfectant-efficacy-en1276'
  | 'food-plate-count'
  | 'mpn-coliform-detection'
  | 'surface-hygiene-swabbing'
  | 'salmonella-detection'
  | 'cosmetics-iso11930-challenge'
  | 'cosmetics-iso21149-enumeration'
  | 'bod5-water-demand'
  | 'legionella-iso11731'
  | 'clinical-elisa-diagnostics'
  | 'clinical-pcr-electrophoresis'
  | 'clinical-karyotyping-cytogenetics'
  | 'full-patient-diagnostic-journey'
  | 'anatomy-cardiac-ecg';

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
        ar: 'اسحب قطارات الصبغات بالترتيب: الكريستال البنفسجي، اليود، مزيل اللون الكحولي (\u2066≤ 20\u2069 ثانية)، ثم السفرانين.',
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
        ar: 'طبّق التحلل بـ \u20661M HCl\u2069 والشطف والصبغ، ثم اسحب الغطاء بزاوية 45° واضغط مطولاً للسحق الأحادي الطبقة.',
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
      ar: 'القطع بعيداً عن أول 1–2 مم يقلل الخلايا المنقسمة، والضغط الزائد فوق \u206678%\u2069 يهشّم الخلايا والكروموسومات.',
      en: 'Slicing beyond the 1–2 mm meristem yields fewer dividing cells, while pressing above 78% crushes the cell walls.',
    },
  },

  'chem-mobile-phase-prep': {
    id: 'chem-mobile-phase-prep',
    title: {
      ar: 'تحضير الطور المتحرك وضبط \u2066pH\u2069 للمحلول المنظم',
      en: 'HPLC Mobile Phase & Buffer pH Preparation',
    },
    objective: {
      ar: 'تحضير محلول منظم فوسفاتي بدقة وزنية ومزج الطور المتحرك وضبط درجة الحموضة \u2066pH\u2069 على القيمة المستهدفة.',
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
        ar: 'اغمر قطب مقياس \u2066pH\u2069 وأضف قطرات الحمض/القاعدة ببطء حتى تستقر القراءة ضمن النطاق المطلوب.',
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
      ar: 'تجاهل تصفير الميزان (Tare) أو تجاوز قيمة \u2066pH\u2069 المستهدفة يسبب انزياح زمن الاحتجاز وتشوه القمم في جهاز HPLC.',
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
      ar: 'تحضير عينة الباراسيتامول وترشيحها عبر مرشح \u20660.45 µm\u2069 ثم حقنها وتشغيل جهاز HPLC ثلاثي الأبعاد لتحليل الكروماتوغرام.',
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
        ar: 'رشّح المحلول عبر مرشح المحقنة (\u20660.45 µm\u2069) داخل قنينة الحقن الزجاجية لحماية العمود الكروماتوغرافي.',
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
      ar: 'حقن عينة دون ترشيح عبر مرشح \u20660.45 µm\u2069 يؤدي لانسداد العمود وارتفاع الضغط التشغيلي بشكل حرج.',
      en: 'Injecting unfiltered samples without a 0.45 µm syringe filter clogs the column frit and triggers overpressure.',
    },
  },

  'usp-dissolution-paddle': {
    id: 'usp-dissolution-paddle',
    title: {
      ar: 'اختبار الذوبان الدوائي USP <711> والتحليل الطيفي',
      en: 'USP <711> Dissolution Testing & Analytical Assay',
    },
    objective: {
      ar: 'تحضير محلول الفوسفات المنظم (\u20666.80 g KH₂PO₄\u2069 في \u20661000 mL\u2069 ثم معايرة \u2066~pH 4.58\u2069 بـ \u2066NaOH 0.2 M\u2069 إلى \u2066pH 5.80\u2069 ونقل \u2066900 mL\u2069)، تشغيل الجهاز عند \u206637.0 °C\u2069، وحساب نسبة التحرر عند 30 دقيقة.',
      en: 'Prepare phosphate buffer (6.80 g KH₂PO₄ in 1000 mL, ~pH 4.58 titrated up with 0.2 M NaOH to pH 5.80, transfer 900 mL), run at 37.0 °C, and quantify % release at 30 min.',
    },
    steps: [
      {
        icon: 'gauge',
        ar: 'زن \u20666.80 g KH₂PO₄\u2069 على الميزان التحليلي بعد \u2066TARE\u2069، أذبها في \u20661000 mL\u2069 ماء نقي، اضبط \u2066pH 5.80\u2069 بقطرات \u2066NaOH 0.2 M\u2069 (أو حمض للإنقاذ عند التجاوز)، فرّغ الغازات، ثم انقل \u2066900 mL\u2069 واضبط \u206637.0 ± 0.5 °C\u2069.',
        en: 'Weigh 6.80 g KH₂PO₄ after TARE, dissolve in 1000 mL UPW, adjust native ~pH 4.58 to 5.80 with 0.2 M NaOH (or acid rescue on overshoot), degas, transfer 900 mL, and equilibrate at 37.0 ± 0.5 °C.',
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
        ar: 'قارن نسبة الذوبان المقاسة مع معيار دستور الأدوية (Q \u2066≥ 80%\u2069 عند 30 دقيقة).',
        en: 'Compare measured % release against the pharmacopeial Q ≥ 80% (30 min) acceptance threshold.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب القرص والمحقنة', en: 'Drag Tablet & Syringe' },
      { id: 'tap-equip', ar: 'انقر لضبط الجهاز والسحب', en: 'Tap Controls & Sample' },
      { id: 'tap-arrows', ar: 'ضبط الحرارة والسرعة', en: 'Adjust Temp & RPM' },
    ],
    labTip: {
      ar: 'عدم استقرار الحرارة عند \u206637.0 °C\u2069 أو سحب العينة دون ترشيح يغير سرعة الذوبان ويعطي قراءة غير مطابقة للمواصفة.',
      en: 'Temperature drift away from 37.0 °C or skipping aliquot filtration distorts release kinetics and fails QC limits.',
    },
  },

  'acid-base-titration': {
    id: 'acid-base-titration',
    title: {
      ar: 'المعايرة الحمضية-القاعدية ومقياس \u2066pH\u2069',
      en: 'Acid-Base Titration & pH Meter',
    },
    objective: {
      ar: 'تهيئة السحاحة وطرد فقاعة الهواء، معايرة مقياس \u2066pH\u2069 ثنائي النقطة (\u2066pH 7.00 / 4.00\u2069)، وإيجاد نقطة النهاية الوردية الباهتة لحساب تركيز \u2066HCl\u2069 بدقة \u2066±1.5%\u2069.',
      en: 'Condition the burette and purge the tip air bubble, calibrate the pH meter (pH 7.00 / 4.00), and hit the faint pale pink endpoint to quantify [HCl] within ±1.5%.',
    },
    steps: [
      {
        icon: 'dropper',
        ar: 'اشطف السحاحة بـ \u2066NaOH\u2069 ثم املأها، وافتح الصنبور فوق النفايات لطرد الفقاعة الهوائية، ثم أزل القمع وأقفل \u2066V_i\u2069 بمستوى العين.',
        en: 'Rinse & fill the burette with NaOH, purge the trapped tip air bubble over waste, remove the funnel, and lock V_i at eye level.',
      },
      {
        icon: 'gauge',
        ar: 'اغمس قطب \u2066pH\u2069 بالتسلسل: \u2066dH₂O\u2069 ثم \u2066pH 7.00\u2069 ثم \u2066dH₂O\u2069 ثم \u2066pH 4.00\u2069 واضغط \u2066CAL\u2069 على الجهاز.',
        en: 'Dip the pH electrode: dH₂O → pH 7.00 → dH₂O → pH 4.00 buffers, then tap the physical CAL pad.',
      },
      {
        icon: 'flask',
        ar: 'انقل \u206625.00 mL\u2069 من \u2066HCl\u2069 وأضف 3 قطرات فينولفثالين، ثم ثبّت الدورق على المحرّك المغناطيسي (\u2066≥ 250 RPM\u2069).',
        en: 'Deliver 25.00 mL HCl, add 3 phenolphthalein drops, mount on the magnetic stirrer (≥ 250 RPM), and seat the calibrated probe.',
      },
      {
        icon: 'check',
        ar: 'أدر الصنبور ببطء إلى قطرة-بقطرة (\u20660.05 mL\u2069) قرب \u2066pH 3.5\u2069 وتوقف عند أول وردي باهت، واقفل \u2066V_f\u2069 لتحليل \u2066ΔpH/ΔV\u2069.',
        en: 'Slow to 0.05 mL drops past pH 3.5, stop at the first faint pale pink, lock V_f, and review ΔpH/ΔV.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'سحب الزجاجيات والقطب', en: 'Drag Glassware & Probe' },
      { id: 'press-hold', ar: 'تدوير الصنبور والسرعة', en: 'Rotate Stopcock & RPM' },
      { id: 'tap-equip', ar: 'قفل العدسة و CAL/LOG', en: 'Eye-Level Lock & CAL/LOG' },
    ],
    labTip: {
      ar: 'ترك فقاعة هواء في طرف السحاحة (\u20660.65 mL\u2069) أو إهمال شطفها بـ \u2066NaOH\u2069 يرفع حجم التكافؤ الظاهري ويضخّم تركيز \u2066HCl\u2069 المحسوب.',
      en: 'An unpurged tip air bubble (0.65 mL) or skipped NaOH rinse inflates apparent V_eq and overestimates [HCl].',
    },
  },

  'uv-vis-calibration-curve': {
    id: 'uv-vis-calibration-curve',
    title: {
      ar: 'التحليل الطيفي بالـ UV-Vis ومنحنى المعايرة',
      en: 'UV-Vis Spectrophotometry & Calibration Curve',
    },
    objective: {
      ar: 'ضبط λmax على \u2066243 nm\u2069، تصفير Blank، بناء منحنى معايرة خطي للباراسيتامول (R² \u2066≥ 0.995\u2069)، وتقدير تركيز العينة المجهولة.',
      en: 'Set λmax to 243 nm, zero Blank, build a linear Paracetamol calibration curve (R² ≥ 0.995), and quantify the unknown sample.',
    },
    steps: [
      {
        icon: 'gauge',
        ar: 'استخدم أسهم ▲ / ▼ على المطياف لضبط الطول الموجي على ذروة الباراسيتامول λmax = \u2066243 nm\u2069.',
        en: 'Use the ▲ / ▼ instrument arrows to set wavelength to Paracetamol λmax = 243 nm.',
      },
      {
        icon: 'drag',
        ar: 'اسحب ورق العدسات فوق الكيوفيت لمسح بصمات الأصابع، ثم اسحبها داخل الحجرة وأغلق الغطاء المعتم.',
        en: 'Drag Lens Tissue across the cuvette faces to wipe smudges, insert into the chamber, and close the dark lid.',
      },
      {
        icon: 'chart',
        ar: 'صفّر الجهاز بمحلول Blank (ZERO / BLANK = 0.000)، ثم قس القياسيات الأربعة (\u20665–20 µg/mL\u2069) لرسم المنحنى.',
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
      ar: 'توزين \u20666.2420 g\u2069 من \u2066CuSO₄\u2069·5H₂O، النقل مع الشطف الكمي 2× إلى دورق \u2066250 mL\u2069، ضبط التقعّر بزاوية 0°، ثم التخفيف إلى \u20660.0200 M\u2069.',
      en: 'Weigh 6.2420 g of CuSO₄·5H₂O, dissolve and 2× rinse into a 250 mL flask, level at 0° eye-level, and dilute 20.00 mL to 100.0 mL.',
    },
    steps: [
      {
        icon: 'gauge',
        ar: 'افتح حاجز الهواء، ضع قارب الوزن واضغط TARE (\u20660.0000 g\u2069)، أضف \u20666.2420 g\u2069 بالملعقة، ثم أغلق الباب.',
        en: 'Open the draft shield, seat the weighing boat, press TARE, scoop 6.2420 g with the spatula, and shut the door.',
      },
      {
        icon: 'flask',
        ar: 'أذب البلورات في البيكر، اسكب عبر القمع إلى الدورق \u2066250 mL\u2069، واشطف البيكر مرتين (2×) بالماء المقطر.',
        en: 'Dissolve crystals completely in the beaker, pour through the funnel into the 250 mL flask, and rinse twice.',
      },
      {
        icon: 'dropper',
        ar: 'اضبط زاوية النظر على 0°، أكمل للعلامة بقطارة باستور دون تجاوز، واقلب الدورق المغلق 10 مرات.',
        en: 'Align eye-level to 0°, finish drop-by-drop to the 250 mL mark, stopper, and invert 10 times.',
      },
      {
        icon: 'pipette',
        ar: 'انقل \u206620.00 mL\u2069 بالماصة الحجمية إلى دورق \u2066100 mL\u2069 وأتمم الحجم والمجانسة قبل اعتماد النتيجة.',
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
      ar: 'معايرة السعة الحرارية C_cal، قياس حرارة تعادل \u2066HCl\u2069/\u2066NaOH\u2069 الطاردة وحرارة إذابة \u2066NH₄NO₃\u2069 الماصة، ثم الاستيفاء العكسي لتحديد ΔH ضمن \u2066±3.0%\u2069.',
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
        ar: 'أضف \u2066HCl\u2069 ثم \u2066NaOH\u2069 (\u20661.000 M\u2069)، أغلق الغطاء واستمر بالتحريك لتسجيل منحنى التعادل الطارد (-\u206657.30 kJ\u2069/mol).',
        en: 'Pour 1.000 M HCl then NaOH, close the lid, and stir to record the exothermic neutralization curve (-57.30 kJ/mol).',
      },
      {
        icon: 'dropper',
        ar: 'صفّر قارب الوزن (TARE)، زن \u20668.0040 g\u2069 من \u2066NH₄NO₃\u2069، أذبها في المسعر وأغلق الغطاء لقياس التبريد الماص (+\u206625.70 kJ\u2069/mol).',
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
      ar: 'نسيان الكوب الثاني أو فتح الغطاء يضاعف فقدان الحرارة النيوتوني، وملامسة المجس للقاع تحرّف القراءة \u2066±0.35 °C\u2069.',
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
      ar: 'قياس أزمنة وميض ساعة اليود عبر 5 تشغيلات لتحديد الرتب (m=1, n=1)، ثابت السرعة k(\u206625 °C\u2069)، وطاقة التنشيط E_a ضمن \u2066±6.0%\u2069.',
      en: 'Time the iodine clock blue-black flash across 5 runs to determine orders (m=1, n=1), k(25 °C), and E_a within ±6.0%.',
    },
    steps: [
      {
        icon: 'flask',
        ar: 'حضّر التشغيل 1 (10 KI + 5 \u2066Na₂S₂O₃\u2069 + 2 نشا + 23 \u2066H₂O\u2069 في A، و10 \u2066Na₂S₂O₈\u2069 في B) ثم اسكب B في A وشغّل الساعة حتى الوميض (\u206620.00 s\u2069).',
        en: 'Prepare Run 1 (50.0 mL total), pour Flask B into A, start stopwatch, swirl, and stop on the blue-black flash (20.00 s).',
      },
      {
        icon: 'dropper',
        ar: 'نفّذ التشغيل 2 (\u206620 mL KI\u2069) والتشغيل 3 (\u206620 mL Na₂S₂O₈\u2069) مع إنقاص الماء إلى \u206613.0 mL\u2069 للحفاظ على ثبات الحجم الكلي.',
        en: 'Run 2 (20 mL KI) and Run 3 (20 mL Na₂S₂O₈) while lowering H₂O to 13.0 mL to keep V_total = 50.0 mL.',
      },
      {
        icon: 'gauge',
        ar: 'ثبّت الدورقين داخل الحمام المائي عند \u206635.0 °C\u2069 ثم \u206645.0 °C\u2069 وانتظر الاتزان الحراري قبل السكب والتوقيت.',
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
      ar: 'نسيان \u2066Na₂S₂O₃\u2069 يسبب وميضاً فورياً (\u2066<0.4 s\u2069)، وعدم خفض الماء يغيّر جميع التراكيز ويشوّه الرتبتين m وn.',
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
      ar: 'استكشاف مبدأ لو شاتيليه على معقدات الكوبالت ثم فصل وتشخيص \u2066Ag⁺\u2069 وPb²⁺ وCu²⁺ وFe³⁺ بالترسيب الانتقائي والطرد المتوازن.',
      en: 'Map Le Chatelier shifts on cobalt complexes, then separate and identify Ag⁺, Pb²⁺, Cu²⁺, and Fe³⁺ via K_sp precipitation and balanced centrifugation.',
    },
    steps: [
      {
        icon: 'dropper',
        ar: 'اسحب Conc. \u2066HCl\u2069 و\u2066H₂O\u2069 و\u2066AgNO₃\u2069 فوق أنبوب الكوبالت 1، واسحب الأنبوب 2 بين الحمامين (\u206680 °C\u2069 و\u20660 °C\u2069) لملاحظة التحول الوردي↔الأزرق.',
        en: 'Drag Conc. HCl, H₂O & AgNO₃ over Tube 1, and move Tube 2 between Hot (80 °C) and Ice (0 °C) baths to watch pink↔blue shifts.',
      },
      {
        icon: 'flask',
        ar: 'في المجموعة 1: أضف \u20666 M HCl\u2069، وازِن أنبوب المجهول مع CB في جهاز الطرد، افصل S1، سخّن عند \u206685 °C\u2069 وافحص Pb²⁺ بـ KI و\u2066Ag⁺\u2069 بـ \u2066NH₃\u2069/\u2066HNO₃\u2069.',
        en: 'In Group I: add 6 M HCl, spin Unknown + CB balanced, decant S1, heat at 85 °C, confirm PbI₂ (KI) and white AgCl (NH₃/HNO₃).',
      },
      {
        icon: 'gauge',
        ar: 'في مرحلة Cu / Fe: قِس \u2066pH\u2069 بالشريط، رسب بـ \u2066NaOH\u2069، أذب Cu بفائض \u2066NH₃\u2069 (\u2066pH ≥ 10\u2069)، افصل بالطرد المتوازن، ثم أكّد Fe³⁺ بـ \u2066HCl\u2069 وKSCN.',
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
      ar: 'لا تُشغّل جهاز الطرد المركزي أبداً دون أنبوب الموازنة CB، ولا تضف \u2066NaOH\u2069 قبل \u20666 M HCl\u2069 حتى لا يتكوّن راسب طيني مختلط.',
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
      ar: 'تقييس \u2066KMnO₄\u2069 بالأوكسالات الساخنة وتقدير Fe²⁺ المجهول ثم معايرة اليود بمحلول \u2066Na₂S₂O₃\u2069 بدقة \u2066±1.5%\u2069.',
      en: 'Standardize KMnO₄ against hot oxalate, assay unknown Fe²⁺, and titrate I₂ with Na₂S₂O₃ within ±1.5% QC.',
    },
    steps: [
      {
        icon: 'flask',
        ar: 'اسحب قارورة \u2066KMnO₄\u2069 إلى قمع السحاحة، ثم ضع كأس النفايات تحت الطرف وأدر الصنبور لإخراج فقاعة الهواء.',
        en: 'Drag KMnO₄ over the funnel to fill the burette, place Waste Beaker below, and open stopcock to bleed the tip bubble.',
      },
      {
        icon: 'flame',
        ar: 'حمّض الأوكسالات بـ \u20661 M H₂SO₄\u2069 وسخّنه إلى \u206660–70 °C\u2069 على السخّان مع مقياس الحرارة ثم عاير حتى وردي باهت.',
        en: 'Acidify oxalate with 1 M H₂SO₄, heat to 60–70 °C on the hotplate with thermometer probe, and titrate to faint pink.',
      },
      {
        icon: 'dropper',
        ar: 'في تقدير Fe²⁺ حمّض بـ \u2066H₂SO₄\u2069 دون تسخين؛ وفي المعايرة اليودية أخّر النشاء \u20661%\u2069 حتى الأصفر القشّي الباهت.',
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
      ar: 'اقرأ الحافة العليا لمحلول \u2066KMnO₄\u2069 المعتم وقاع التقعّر لمحلول \u2066Na₂S₂O₃\u2069 الشفاف على مستوى العين 0°.',
      en: 'Read the top edge for opaque KMnO₄ and the bottom meniscus for clear Na₂S₂O₃ strictly at eye level (0°).',
    },
  },

  'uv-vis-beer-lambert': {
    id: 'uv-vis-beer-lambert',
    title: {
      ar: 'مطيافية UV-Vis وقانون بير–لامبرت (KMnO₄)',
      en: 'UV-Vis Spectrophotometry & Beer-Lambert Law (KMnO₄)',
    },
    objective: {
      ar: 'تصفير الكوفيت وتحديد \u2066λ_max = 525 nm\u2069 وبناء منحنى المعايرة لـ \u2066KMnO₄\u2069 وتعيين تركيز المجهولين A وB بدقة \u2066±3.0%\u2069.',
      en: 'Blank the cuvette, locate λ_max = 525 nm, build the KMnO₄ Beer-Lambert curve, and quantify Unknowns A & B within ±3.0%.',
    },
    steps: [
      {
        icon: 'drag',
        ar: 'امسح البصمات بورق العدسات، انقر على الفقاعات لإخراجها، وأدر الكوفيت لتوجيه الوجه الشفاف عبر المسار الضوئي.',
        en: 'Wipe smudges with lens tissue, tap to pop bubbles, and rotate cuvettes so clear optical faces align with the beam.',
      },
      {
        icon: 'gauge',
        ar: 'افتح الغطاء، ضع الكوفيت الفارغ (\u2066DI Blank\u2069)، أغلق الغطاء واضغط \u2066ZERO\u2069، ثم حرّك مؤشر الطول الموجي حتى \u2066525 nm\u2069.',
        en: 'Slide lid open, insert the DI Blank, close lid and tap ZERO, then sweep the wavelength dial to locate 525 nm.',
      },
      {
        icon: 'flask',
        ar: 'قِس المحاليل القياسية (\u2066S1–S5\u2069) والمجهول A والمجهول B؛ وإذا تجاوزت الامتصاصية \u20661.00\u2069 خفّف العينة B بنسبة \u20661:2\u2069 بالماء المقطّر.',
        en: 'Read standards S1–S5 and Unknowns A & B; when A exceeds 1.00, dilute Unknown B 1:2 with DI water and re-measure.',
      },
      {
        icon: 'chart',
        ar: 'أدخل الميل \u2066ε·b\u2069 و\u2066λ_max\u2069 والتراكيز المحسوبة مع تذكّر معامل التخفيف \u2066DF = 2\u2069 لفتح تشريح الأخطاء وجسر الواقع.',
        en: 'Submit λ_max, slope ε·b, and both concentrations (remembering DF = 2 for B) to unlock the autopsy & Reality Bridge.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب الكوفيت وورق العدسات', en: 'Drag Cuvettes & Lens Tissue' },
      { id: 'tap-equip', ar: 'أدر الكوفيت وأخرج الفقاعات', en: 'Rotate Faces & Pop Bubbles' },
      { id: 'drag-drop', ar: 'حرّك الغطاء ومؤشر الطول الموجي', en: 'Slide Lid & Sweep Wavelength' },
    ],
    labTip: {
      ar: 'احمل الكوفيت من الأوجه المعتمة دائماً، وأغلق الغطاء قبل القراءة، ولا تستخدم قياساً خاماً يتجاوز \u2066A = 1.0\u2069 في حسابات بير–لامبرت.',
      en: 'Always handle cuvettes by their frosted sides, close the lid before reading, and dilute any sample reading above A = 1.0.',
    },
  },
  'biomolecules-qualitative-tests': {
    id: 'biomolecules-qualitative-tests',
    title: {
      ar: 'الكشف النوعي عن الجزيئات الحيوية (Benedict, Biuret, Lugol, Sudan III)',
      en: 'Qualitative Biomolecules Assay (Benedict, Biuret, Lugol, Sudan III)',
    },
    objective: {
      ar: 'كشف السكريات المرجِعة والبروتينات والنشاء والليبيدات في عيّنة مجهولة ومطابقتها مع مصفوفة الملفات السبع المميزة.',
      en: 'Screen reducing sugars, proteins, starch, and lipids in an unknown sample and match it against 7 unique profiles.',
    },
    steps: [
      {
        icon: 'dropper',
        ar: 'اسحب زجاجة العيّنة المجهولة لصب \u20662.0 mL\u2069 في الأنابيب \u2066T1–T4\u2069، ثم أضف قطّارة كل كاشف إلى أنبوبه المخصّص.',
        en: 'Drag the unknown sample bottle to pour 2.0 mL into tubes T1–T4, then add each reagent dropper to its matching tube.',
      },
      {
        icon: 'flame',
        ar: 'ثبّت الملقط الخشبي على \u2066T1 (Benedict)\u2069 وانقله إلى الحمام المائي (\u206695.0 °C\u2069) واضغط \u2066START\u2069 للغليان \u20663:00\u2069 دقائق.',
        en: 'Clamp T1 (Benedict), place it in the 95.0 °C boiling water bath, and tap START on the device for 3:00 min.',
      },
      {
        icon: 'drag',
        ar: 'دوّر \u2066T2 (Biuret)\u2069 و\u2066T3 (Lugol)\u2069 عند حرارة الغرفة (لا تسخّن اليود!)، ورجّ أنبوب \u2066T4 (Sudan III)\u2069 المسدود بقوة.',
        en: 'Swirl T2 (Biuret) and T3 (Lugol) at room temp (do NOT heat Lugol!), and shake stoppered T4 (Sudan III) vigorously.',
      },
      {
        icon: 'check',
        ar: 'سجّل قراءة كل كاشف (\u2066− / + / ++ / +++\u2069) وحدّد هوية العيّنة المجهولة لفتح التقرير وجسر الواقع.',
        en: 'Record all 4 assay readings (− / + / ++ / +++) and pick the unknown specimen to open the report & Reality Bridge.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب العيّنة والكواشف والملقط', en: 'Drag Sample, Reagents & Clamp' },
      { id: 'tap-equip', ar: 'اضغط START على الحمام المائي', en: 'Tap On-Device START Pad' },
      { id: 'drag-drop', ar: 'دوّر Biuret/Lugol ورجّ Sudan III', en: 'Swirl Biuret/Lugol & Shake Sudan III' },
    ],
    labTip: {
      ar: 'السكروز غير مرجع فيبقى أزرق مع \u2066Benedict\u2069 حتى بعد الغليان، بينما تسخين \u2066Lugol\u2069 يفكك حلزون الأميلوز عكسياً فيبهت اللون!',
      en: 'Non-reducing sucrose stays blue in Benedict even after boiling; heating Lugol reversibly unfolds amylose and fades its color!',
    },
  },
  'bradford-protein-assay': {
    id: 'bradford-protein-assay',
    title: {
      ar: 'فحص برادفورد للبروتين (BSA • Coomassie G-250 • 595 nm)',
      en: 'Bradford Protein Assay (BSA • Coomassie G-250 • 595 nm)',
    },
    objective: {
      ar: 'تحديد تركيز البروتين في عيّنتين مجهولتين عبر منحنى معايرة BSA مع معالجة استنزاف الصبغ بالتخفيف 1:2.',
      en: 'Quantify two unknown protein samples via a BSA standard curve while handling dye depletion with 1:2 dilution.',
    },
    steps: [
      {
        icon: 'pipette',
        ar: 'اسحب الماصة لعلبة الرؤوس، انقل \u2066100 µL\u2069 من \u2066S0–S5\u2069 مع تبديل الرأس بين كل قياسي، ثم اسكب \u20661.50 mL Coomassie G-250\u2069.',
        en: 'Pipette 100 µL of S0–S5 changing tips between each standard, then pour 1.50 mL Coomassie G-250.',
      },
      {
        icon: 'flask',
        ar: 'امزج كل خلية بلطف وشغّل مؤقت الحضانة المدمج لمدة \u20665:00\u2069 دقائق حتى يستقر اللون الأزرق.',
        en: 'Gently mix each cuvette and run the 5:00 min incubation timer so the blue complex stabilizes.',
      },
      {
        icon: 'gauge',
        ar: 'اضبط الطول الموجي على \u2066595 nm\u2069 وصفّر على \u2066S0\u2069 (ليس \u2066dH₂O\u2069) ثم اقرأ الخلايا المطابقة \u20661.00 cm\u2069.',
        en: 'Tune wavelength dial to 595 nm, zero on S0 reagent blank (not dH₂O), and read matched 1.00 cm cuvettes.',
      },
      {
        icon: 'check',
        ar: 'خفّف المجهول \u2066B\u2069 بنسبة \u20661:2\u2069 عند تجاوز \u2066A₅₉₅ > 0.80\u2069 ثم اضرب التركيز المخفف في \u2066DF = 2\u2069.',
        en: 'Dilute Unknown B 1:2 when A₅₉₅ > 0.80, read linearly, and multiply by DF = 2.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'ماصة ورؤوس وكاشف Coomassie', en: 'Pipette, Tips & Coomassie' },
      { id: 'tap-equip', ar: 'غطاء المطياف وزر ZERO والمؤقت', en: 'Lid, ZERO Pad & Timer' },
      { id: 'drag-drop', ar: 'قرص الطول الموجي (400–700 nm)', en: 'Wavelength Dial (400–700 nm)' },
    ],
    labTip: {
      ar: 'احذر فخاخ المختبر: التصفير على \u2066dH₂O\u2069 يضيف \u2066+0.450 A\u2069، وخلية \u20660.50 cm\u2069 تنصف القراءة (\u2066−50%\u2069)، والخلية المصبوغة تضيف \u2066+0.110 A\u2069!',
      en: 'Avoid bench traps: dH₂O blanking adds +0.450 A, 0.50 cm cuvettes halve readings (−50%), and stained cuvettes add +0.110 A!',
    },
  },
  'tlc-rf-chromatography': {
    id: 'tlc-rf-chromatography',
    title: {
      ar: 'كروماتوغرافيا الطبقة الرقيقة (TLC • Rf • USP <621>)',
      en: 'Thin-Layer Chromatography (TLC • Rf • USP <621>)',
    },
    objective: {
      ar: 'فصل وتشخيص مكوّنات مستخلص أقراص مسكنات الألم والتحقق من حد شائبة حمض الساليسيليك (1%).',
      en: 'Separate and identify analgesic tablet/API components and evaluate the 1% salicylic acid limit.',
    },
    steps: [
      {
        icon: 'flask',
        ar: 'اسكب المذيبات بالإمالة (\u206670:28:2\u2069) في الأسطوانة ثم الحجرة وثبّت ورقة الترشيح والغطاء.',
        en: 'Tilt-and-pour solvents (70:28:2) into cylinder and chamber, install wick, and seal lid.',
      },
      {
        icon: 'pipette',
        ar: 'ضع الصفيحة بالملقط، ارسم خط الرصاص عند \u20661.0–1.5 cm\u2069، ونقّط كل قنينة بأنبوب شعري جديد.',
        en: 'Place plate with tweezers, draw pencil baseline (1.0–1.5 cm), and spot vials using fresh capillaries.',
      },
      {
        icon: 'gauge',
        ar: 'طوّر حتى \u206680–85%\u2069 ثم حدّد الجبهة فوراً واكشف تحت \u2066UV 254 / 365 nm\u2069 وبخار \u2066I₂\u2069.',
        en: 'Develop to 80–85%, pencil-mark the wet front, and detect under UV 254/365 nm & I₂ vapor.',
      },
      {
        icon: 'check',
        ar: 'حاذِ \u20660 mm\u2069 لخط الرصاص، احسب \u2066Rf = d_spot / d_front\u2069، وقدّم تشخيص المجهول \u2066U\u2069.',
        en: 'Zero ruler at origin line, calculate Rf = d_spot / d_front, and submit Unknown U diagnosis.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'قناني المذيبات وورقة الترشيح', en: 'Solvent Bottles & Wick' },
      { id: 'drag-drop', ar: 'الملقط والرصاص والأنبوب الشعري', en: 'Tweezers, Pencil & Capillary' },
      { id: 'tap-equip', ar: 'درع UV وأوضاع 254 / 365 / I₂', en: 'UV Shield & Detection Modes' },
    ],
    labTip: {
      ar: 'لا تستخدم قلم الحبر أبداً، ولا تلمس السيليكا بيد عارية، وتجنب غمر خط الأساس في المذيب!',
      en: 'Never use ink pen, avoid bare hands on silica, and keep solvent depth below the origin line!',
    },
  },
  'aspirin-synthesis-lab': {
    id: 'aspirin-synthesis-lab',
    title: {
      ar: 'تخليق الأسبرين وإعادة التبلور ونقطة الانصهار',
      en: 'Aspirin Synthesis, Recrystallization & M.P.',
    },
    objective: {
      ar: 'اصطناع الأسبرين من حمض الساليسيليك وانهيدريد الأسيتيك، إعادة تبلوره، والتحقق من نقاوته عبر FeCl₃ والانصهار الشعري.',
      en: 'Synthesize Aspirin, recrystallize from EtOH/water, compute % yield, and verify purity via FeCl₃ & M.P.',
    },
    steps: [
      {
        icon: 'flask',
        ar: 'اضغط \u2066TARE\u2069، زن \u2066Salicylic acid\u2069 بالملعقة، اسكب \u20665.0 mL AA\u2069 + \u20665 drops H₃PO₄\u2069 وسخّن عند \u206675–85 °C\u2069.',
        en: 'Press TARE, weigh SA with spatula, pour 5.0 mL AA + 5 drops H₃PO₄, and heat at 75–85 °C.',
      },
      {
        icon: 'pipette',
        ar: 'اخمد بماء مثلج، رطّب ورقة \u2066Büchner\u2069، رشّح واغسل بـ \u2066ICE DI\u2069، ثم فُكّ الصمام قبل إيقاف المضخة.',
        en: 'Quench in ice, pre-wet Büchner paper, wash with ICE DI, and vent vacuum before pump-off.',
      },
      {
        icon: 'gauge',
        ar: 'أعد التبلور بأقل \u206695% EtOH\u2069 مع ماء دافئ وبرد ببطء، ثم جفّف البلورات وزنها وأجرِ اختبار \u2066FeCl₃\u2069.',
        en: 'Recrystallize with minimal 95% EtOH + warm DI, cool slowly, dry, weigh, and run FeCl₃ test.',
      },
      {
        icon: 'check',
        ar: 'عبّئ أنبوباً شعرياً \u20662–3 mm\u2069، ارفع الحرارة ببطء (\u20661–2 °C/min\u2069)، وقدّم التقرير والنقاوة.',
        en: 'Pack capillary 2–3 mm, ramp slowly (1–2 °C/min), and submit purity verdict & % yield.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'الميزان التحليلي والملعقة وقارب الوزن', en: 'Analytical Balance, Spatula & Boat' },
      { id: 'drag-drop', ar: 'قناني السكب والقطّارة والأنبوب الشعري', en: 'Tilt-Pour Bottles, Dropper & Capillary' },
      { id: 'tap-equip', ar: 'أقراص الحرارة الدوّارة وزر التفريغ', en: 'Rotary Temp Dials & Vacuum Controls' },
    ],
    labTip: {
      ar: 'لا تنسَ \u2066TARE\u2069، لا تغسل البلورات بماء ساخن، ولا ترفع حرارة الانصهار بسرعة حتى لا تحصل على تأخر حراري!',
      en: 'Never skip TARE, never wash crystals with hot water, and keep M.P. ramp ≤2 °C/min to avoid thermal lag!',
    },
  },
  'enzyme-engineering-lab': {
    id: 'enzyme-engineering-lab',
    title: {
      ar: 'هندسة الإنزيمات والاستخلاص الاقتصادي والحركية',
      en: 'Enzyme Engineering, Extraction & Kinetics (#46)',
    },
    objective: {
      ar: 'استخلاص 4 إنزيمات على البارد، مقايستها ضد شاهد مغلي وسالب، وتحليل حركية Michaelis–Menten والتثبيط.',
      en: 'Extract 4 enzymes cold, assay against boiled/blank controls, and analyze Michaelis–Menten kinetics & inhibition.',
    },
    steps: [
      {
        icon: 'flask',
        ar: 'استكشف الموقع الفعّال واسحب الركيزة، ثم قارن أثر الحرارة وpH.',
        en: 'Explore active-site induced fit and toggle native, heat-denatured, and extreme pH.',
      },
      {
        icon: 'pipette',
        ar: 'اضغط TARE، زن الملح والعيّنة، وحرّك المنظّم البارد بالدوامة المخروطية مع قطب pH.',
        en: 'Press TARE, weigh salt/sample, stir cold buffer with conical vortex, tune pH & filter.',
      },
      {
        icon: 'gauge',
        ar: 'نفّذ المقايسة الثلاثية (طازج / مغلي / سالب) أو شخّص العيّنة المجهولة (U).',
        en: 'Run Fresh/Boiled/Blank controls or screen unknown extract U across 4 substrates.',
      },
      {
        icon: 'check',
        ar: 'اضبط أقراص الحرارة وpH و[S]، قدّر Km وVmax، واربط الإنزيم بتطبيقه الحيوي.',
        en: 'Turn rotary dials, estimate Km & Vmax, match application, and submit report.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'الميزان التحليلي والملعقة وسكب المنظّم', en: 'Analytical Balance, Spatula & Tilt-Pour' },
      { id: 'tap-equip', ar: 'قرص RPM المغناطيسي وأقراص الحركية الدوّارة', en: 'Magnetic Stirrer Dial & Kinetics Knobs' },
      { id: 'tap-equip', ar: 'الحاسبة العلمية ودفتر LabPad', en: 'Dockable Calculator & LabPad' },
    ],
    labTip: {
      ar: 'حافظ على الحمّام الثلجي (0–4 °C) أثناء الاستخلاص، ولا تنسَ زر TARE أو عامل التخفيف DF عند الحساب!',
      en: 'Keep extraction on ice (0–4 °C), never skip TARE, and remember DF in U/mL calculations!',
    },
  },
  'distillation-lle': {
    id: 'distillation-lle',
    title: {
      ar: 'التقطير التجزيئي والاستخلاص السائل-السائل',
      en: 'Fractional Distillation & Liquid-Liquid Extraction (#12)',
    },
    objective: {
      ar: 'فصل الإيثانول/الماء بعمود Vigreux بأمان، ثم استخلاص حمض البنزويك بالتوازن الحمضي-القاعدي والتجفيف بـ Na₂SO₄.',
      en: 'Safely separate ethanol/water on a Vigreux column, extract benzoic acid via acid-base LLE, and dry with Na₂SO₄.',
    },
    steps: [
      {
        icon: 'flask',
        ar: 'أضف أحجار الغليان، ثبّت العمود، حاذِ بصيلة الترمومتر للذراع الجانبي، وصل IN أسفل وOUT أعلى، وأبقِ التنفيس مفتوحاً.',
        en: 'Add boiling chips, attach column, align thermometer bulb, connect IN bottom / OUT top, and keep vent open.',
      },
      {
        icon: 'gauge',
        ar: 'شغّل قرص الوشاح الحراري، راقب ثبات الأزيوتروب، بدّل قوارير الاستقبال، وأوقف قبل الجفاف (<5 mL).',
        en: 'Turn mantle dial, track azeotrope plateau, swap receiving flasks, and stop before dryness (<5 mL heel).',
      },
      {
        icon: 'pipette',
        ar: 'أغلق الصنبور، اسكب العضوي و5.0% w/v NaHCO₃، رجّ ونفّس CO₂، اختبر قطرة الماء، واجمع الطبقة المائية.',
        en: 'Close stopcock, pour organic + 5.0% w/v NaHCO₃, shake & vent CO₂, run water-drop test, collect aqueous layer.',
      },
      {
        icon: 'check',
        ar: 'حمّض بـ 2.0 M HCl حتى pH ≤ 2.5 على المحرك المغناطيسي، صفّر الميزان (TARE) وزن Na₂SO₄ وحمض البنزويك.',
        en: 'Acidify with 2.0 M HCl to pH ≤ 2.5, press TARE, weigh Na₂SO₄ & dried solid, and compute % Recovery.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'أحجار الغليان، العمود، الترمومتر، والخراطيم', en: 'Boiling Chips, Column, Thermometer & Hoses' },
      { id: 'tap-equip', ar: 'قرص التسخين الدوّار ومحرك RPM المغناطيسي', en: 'Rotary Mantle Dial & Magnetic Stirrer RPM' },
      { id: 'drag-drop', ar: 'الميزان التحليلي وقارب الوزن (Standard A)', en: 'Analytical Balance & Weigh Boat (Standard A)' },
    ],
    labTip: {
      ar: 'نفّس CO₂ بعد كل رجّتين، لا تفتح الصنبور والسدادة مغلقة، وتحقّق من كثافة المذيب قبل جمع الطبقة!',
      en: 'Vent CO₂ before 3 shakes, remove stopper before draining, and check solvent density before collecting!',
    },
  },
  'plasmid-genetic-circuits': {
    id: 'plasmid-genetic-circuits',
    title: {
      ar: 'الدارات الجينية وتصميم البلازميد (SBOL • NOT • AND Split-GFP)',
      en: 'Genetic Circuits & Plasmid Design (SBOL • NOT • AND Split-GFP)',
    },
    objective: {
      ar: 'تصميم وتجميع بلازميد دائري فعّال في E. coli وتحقيق جدول الحقيقة والتحقق تحت 365 nm UV.',
      en: 'Design and assemble a functional E. coli plasmid matching target truth tables under 365 nm UV.',
    },
    steps: [
      {
        icon: 'flask',
        ar: 'اسحب أجزاء \u2066DNA (Promoter, RBS, CDS, T, ori, AmpR)\u2069 للحلقة، وانقر على أي قطعة لقلبها \u2066180° (5\'→3\')\u2069.',
        en: 'Drag DNA parts onto the plasmid ring; tap any part to flip 180° (5\'→3\' ↔ 3\'←5\').',
      },
      {
        icon: 'pipette',
        ar: 'اسحب عبوة \u2066T4 DNA Ligase\u2069 فوق الحلقة لإغلاق شقوق \u20665\'-P / 3\'-OH\u2069 قبل التحوّل.',
        en: 'Drag T4 DNA Ligase over the ring to seal 5\'-P / 3\'-OH backbone nicks.',
      },
      {
        icon: 'gauge',
        ar: 'في المشهد 2 اسحب قطّارات \u2066IPTG\u2069 و\u2066Arabinose\u2069 فوق الآبار وشاهد حركة \u2066RNAP\u2069 والريبوسوم حيّاً.',
        en: 'In Scene 2, hold IPTG / Arabinose droppers over wells and watch live RNAP & ribosome execution.',
      },
      {
        icon: 'check',
        ar: 'في المشهد 3 ازرع \u2066100 µL\u2069 على \u2066LB + Amp\u2069، افرد ذهاباً وإياباً، احضن \u206616 h (37.0 °C)\u2069، وشغّل \u2066365 nm UV\u2069.',
        en: 'In Scene 3, plate 100 µL on LB + Amp, spread back-and-forth, incubate 16 h (37.0 °C), and toggle 365 nm UV.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'أجزاء DNA و T4 DNA Ligase', en: 'DNA Parts & T4 DNA Ligase' },
      { id: 'drag-drop', ar: 'قطّارات IPTG / Arabinose / غسيل', en: 'IPTG / Arabinose / Wash Droppers' },
      { id: 'tap-equip', ar: 'موزّع معقّم وحاضنة 37°C ومفتاح UV', en: 'Spreader, 37°C Incubator & UV Switch' },
    ],
    labTip: {
      ar: 'احذر: حذف المُنهي \u2066T\u2069 يسبّب تسريب نسخ ويخفض المستعمرات \u206655%\u2069، وترك البلازميد بلا لحام يُنهي الناتج إلى \u20660–4\u2069 مستعمرات فقط!',
      en: 'Watch out: missing terminator T causes read-through (-55% colonies), and skipping ligation drops yield to 0–4 colonies!',
    },
  },
  'rapid-biochem-id': {
    id: 'rapid-biochem-id',
    title: {
      ar: 'الاختبارات الكيميائية الحيوية السريعة',
      en: 'Rapid Biochemical Identification Bench',
    },
    objective: {
      ar: 'تحديد عزلة بكتيرية مجهولة عبر اختبارات الكاتالاز (\u20663% H₂O₂\u2069) والأوكسيداز (\u2066TMPD\u2069) والكوأغيولاز وفق \u2066CLSI M35-A2\u2069 و\u2066USP <1113>\u2069.',
      en: 'Identify an unknown bacterial isolate using rapid Catalase (3% H₂O₂), Oxidase (TMPD), and Slide Coagulase tests per CLSI M35-A2 and USP <1113>.',
    },
    steps: [
      {
        icon: 'dropper',
        ar: 'انقل مستعمرة مجهولة بعود خشبي معقّم وأضف قطرة \u20663% H₂O₂\u2069 لرصد فوران فقاعات \u2066O₂\u2069 الفوري (الكاتالاز).',
        en: 'Transfer an unknown colony with a sterile wooden stick and add 3% H₂O₂ to check for immediate O₂ bubbling (Catalase).',
      },
      {
        icon: 'drag',
        ar: 'امسح مستعمرة جديدة بعروة بلاستيكية غير معدنية على شريط \u2066TMPD\u2069 واقرأ اللون خلال \u206610 s\u2069 (الأوكسيداز).',
        en: 'Smear a fresh colony with a plastic non-metal loop onto the TMPD strip and read color within 10 s (Oxidase).',
      },
      {
        icon: 'pipette',
        ar: 'استحلِب مستعمرة في قطرة بلازما الأرانب وهزّ الشريحة \u206610 s\u2069 لرصد التكتّل الحبيبي (الكوأغيولاز).',
        en: 'Emulsify a colony in a drop of Rabbit Plasma and rock the slide for 10 s to observe clumping (Slide Coagulase).',
      },
      {
        icon: 'check',
        ar: 'طابق النتائج الثلاث في مصفوفة التعريف وأصدِر التشخيص النهائي للعزلة المجهولة.',
        en: 'Match all three enzyme results against the identification matrix and submit your final isolate diagnosis.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب الأدوات والكواشف', en: 'Drag Tools & Reagents' },
      { id: 'tap-equip', ar: 'اضغط للتنفيذ والقراءة', en: 'Tap to Test & Read' },
    ],
    labTip: {
      ar: 'تجنّب العروة المعدنية مع شريط \u2066TMPD\u2069 لأن الحديد أو النيكروم قد يؤكسد الكاشف ويعطي إيجابية كاذبة.',
      en: 'Avoid metal loops on the TMPD strip because iron or nichrome can oxidize the reagent and cause false positives.',
    },
  },
  'imvic-tsi-id': {
    id: 'imvic-tsi-id',
    title: {
      ar: 'سلسلة IMViC ووسط TSI للأمعائيات',
      en: 'IMViC Series & TSI Agar Identification',
    },
    objective: {
      ar: 'تلقيح \u20665\u2069 أنابيب كيميائية حيوية وإضافة كواشفها بالترتيب الصحيح لتمييز الأمعائيات وفق \u2066USP <62>\u2069 و\u2066ISO 21528\u2069.',
      en: 'Inoculate 5 biochemical tubes and dose reagents in exact order to differentiate Enterobacteriaceae per USP <62> / ISO 21528.',
    },
    steps: [
      {
        icon: 'flame',
        ar: 'عقّم العروة والإبرة باللهب حتى الاحمرار واتركهما تبردان هوائياً قبل لمس العزلة.',
        en: 'Flame the loop and needle until red-hot and allow them to air-cool before touching the isolate.',
      },
      {
        icon: 'drag',
        ar: 'لقّح أنابيب \u2066Tryptone\u2069 و\u2066MR\u2069 و\u2066VP\u2069 بالعروة، وامسح سطح \u2066Citrate\u2069 المائل، ثم اغرز قعر \u2066TSI\u2069 وامسح سطحه.',
        en: 'Inoculate Tryptone, MR, and VP broths with the loop, streak Citrate slant only, then stab-and-streak TSI agar.',
      },
      {
        icon: 'dropper',
        ar: 'بعد الحضن عند \u206635–37 °C\u2069 أضف \u2066Kovac’s\u2069 و\u2066Methyl Red\u2069 ثم \u2066Barritt’s A\u2069 قبل \u2066B\u2069 مع رجّ أنبوب \u2066VP\u2069 للتهوية.',
        en: "After incubating at 35–37 °C, add Kovac's, Methyl Red, and Barritt's A strictly before B, then shake VP for aeration.",
      },
      {
        icon: 'check',
        ar: 'اقرأ \u2066TSI\u2069 أولاً (\u2066A/A\u2069 أو \u2066K/A\u2069، الغاز، و\u2066H₂S\u2069) ثم \u2066I/M/Vi\u2069 ثم أكّد بـ\u2066C\u2069 وطابق مع جدول \u2066LabPad\u2069 المرجعي.',
        en: 'Read TSI first (A/A or K/A, gas, H₂S), then I/M/Vi, confirm with C, and match against the LabPad reference matrix.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب العروة والإبرة والقطّارة', en: 'Drag Loop, Needle & Dropper' },
      { id: 'tap-equip', ar: 'اضغط للتهوية والتكبير', en: 'Tap to Shake & Inspect' },
    ],
    labTip: {
      ar: 'اقرأ \u2066TSI\u2069 (\u20660.1%\u2069 غلوكوز : \u20661%\u2069 لاكتوز : \u20661%\u2069 سكروز) خلال \u206618–24 h\u2069؛ راسب \u2066FeS\u2069 الأسود يخفي الاصفرار لكن القعر يُسجَّل \u2066A\u2069، وإضافة \u2066Barritt’s B\u2069 قبل \u2066A\u2069 تمنع لون \u2066VP\u2069.',
      en: "Read TSI (0.1% glucose : 1% lactose : 1% sucrose) at 18–24 h; black FeS masks yellow yet the butt is still scored A, and adding Barritt's B before A blocks VP color.",
    },
  },
  'ziehl-neelsen-afb': {
    id: 'ziehl-neelsen-afb',
    title: {
      ar: 'صبغة تسيل–نيلسن للعصيات المقاومة للحمض',
      en: 'Ziehl-Neelsen Acid-Fast (AFB) Staining',
    },
    objective: {
      ar: 'تنفيذ الصبغة الساخنة لعينة بلغم سريرية وفحصها بالعدسة الزيتية \u2066100×\u2069 لتصنيف شدة \u2066AFB\u2069 وفق \u2066WHO / CLSI M48\u2069.',
      en: 'Perform hot Ziehl-Neelsen staining on sputum and inspect at 100× oil immersion for WHO / CLSI M48 AFB grading.',
    },
    steps: [
      {
        icon: 'drag',
        ar: 'افرد الجزء القيحي بمسحة بيضاوية \u20662×1 cm\u2069 ثم ثبّتها بثلاث تمريرات سلسة فوق اللهب دون إحراق.',
        en: 'Spread a 2×1 cm oval sputum smear and heat-fix with 3 smooth flame passes without scorching.',
      },
      {
        icon: 'flame',
        ar: 'اغمر الشريحة بكاربول فوكسين \u20661%\u2069 وسخّن بلطف أسفلها للتبخير عند \u206660–70 °C\u2069 دون غليان أو جفاف الصبغة.',
        en: 'Flood with 1% Carbol Fuchsin and warm gently underneath for steaming (60–70 °C) without boiling or drying.',
      },
      {
        icon: 'dropper',
        ar: 'أزِل اللون بحمض–كحول \u20663%\u2069 لمدة \u206615–30 s\u2069 ثم اشطف ولوّن بأزرق الميثيلين \u20660.3%\u2069 كصبغة مضادة.',
        en: 'Decolorize with 3% Acid-Alcohol for 15–30 s, rinse gently, and counterstain with 0.3% Methylene Blue.',
      },
      {
        icon: 'microscope',
        ar: 'أضف زيت الغمر وافحص بالعدسة \u2066100×\u2069 لعدّ العصيات الوردية-الحمراء وتسجيل درجة \u2066WHO\u2069.',
        en: 'Add immersion oil and examine under 100× to count pink-red AFB rods and record the WHO smear grade.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب الشريحة والصبغات والزيت', en: 'Drag Slide, Stains & Oil' },
      { id: 'press-hold', ar: 'ثبّت للتسخين والإزالة الموقّتة', en: 'Hold for Timed Heating & Rinse' },
    ],
    labTip: {
      ar: 'غليان كاربول فوكسين أو جفافه على الشريحة يترك ترسّبات حمراء تشبه العصيات وتفسد القراءة المجهرية.',
      en: 'Boiling or drying Carbol Fuchsin leaves red crystal artifacts on the slide that mimic acid-fast bacilli.',
    },
  },
  'kirby-bauer-ast': {
    id: 'kirby-bauer-ast',
    title: {
      ar: 'حساسية المضادات الحيوية (كيربي–باور)',
      en: 'Kirby-Bauer Disk Diffusion AST',
    },
    objective: {
      ar: 'تحضير طبقة بكتيرية بمعيار \u20660.5 McFarland\u2069 على \u2066MHA\u2069 وقياس هالات التثبيط لتصنيف \u2066S / I / R\u2069 وفق \u2066CLSI M02 / M100\u2069.',
      en: 'Create a 0.5 McFarland lawn on MHA and measure inhibition zones for S / I / R classification per CLSI M02 / M100.',
    },
    steps: [
      {
        icon: 'drag',
        ar: 'اغمس المسحة العقيمة في معلّق \u20660.5 McFarland\u2069 واعصر الفائض على جدار الأنبوب الداخلي.',
        en: 'Dip the sterile swab into 0.5 McFarland suspension and express excess liquid against the inner tube wall.',
      },
      {
        icon: 'drag',
        ar: 'خطّط سطح \u2066MHA\u2069 عبر \u20663\u2069 تمريرات متكاملة مع تدوير الطبق \u206660°\u2069 في كل مرة للحصول على نمو متجانس.',
        en: 'Streak the MHA plate in 3 confluent passes, rotating 60° between passes for an even bacterial lawn.',
      },
      {
        icon: 'check',
        ar: 'وزّع أقراص المضادات الأربعة بتباعد \u2066≥ 24 mm\u2069 وعن الحافة \u2066≥ 15 mm\u2069 وثبّتها بلطف قبل الحضن عند \u206635 °C\u2069.',
        en: 'Place all 4 antibiotic discs with ≥ 24 mm spacing and ≥ 15 mm rim clearance, press gently, and incubate at 35 °C.',
      },
      {
        icon: 'gauge',
        ar: 'بعد \u206618 h\u2069 قِس قطر كل هالة تثبيط بالمسطرة المليمترية وصنّفها (\u2066S / I / R\u2069) وفق جداول \u2066CLSI\u2069.',
        en: 'After 18 h, measure each inhibition zone diameter in mm with the ruler and classify S / I / R per CLSI breakpoints.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب المسحة والأقراص والمسطرة', en: 'Drag Swab, Discs & Ruler' },
      { id: 'tap-equip', ar: 'اضغط لتدوير الطبق وتثبيت الأقراص', en: 'Tap to Rotate & Seat Discs' },
    ],
    labTip: {
      ar: 'احرص على تباعد الأقراص \u2066≥ 24 mm\u2069 حتى لا تتداخل هالات التثبيط وتشوّه قياس القطر الفعلي.',
      en: 'Maintain ≥ 24 mm disc spacing so adjacent inhibition zones do not merge and distort measured diameters.',
    },
  },
  'urine-culture-cled': {
    id: 'urine-culture-cled',
    title: {
      ar: 'زرع البول الكمي على وسط CLED',
      en: 'Quantitative Urine Culture on CLED Agar',
    },
    objective: {
      ar: 'الزرع الكمي باللوب المعايَر (\u20661 µL\u2069 أو \u206610 µL\u2069) على \u2066CLED Agar\u2069 وحساب \u2066CFU/mL\u2069 وفق \u2066ASM / UK SMI B 41\u2069.',
      en: 'Perform quantitative calibrated-loop culture (1 µL or 10 µL) on CLED Agar and calculate CFU/mL per ASM / UK SMI B 41.',
    },
    steps: [
      {
        icon: 'pipette',
        ar: 'اختر اللوب المعايَر (\u20661 µL ×1000\u2069 أو \u206610 µL ×100\u2069)، رجّ العينة المغلقة، ثم اغمس اللوب عمودياً \u206690°\u2069 تحت السطح مباشرةً.',
        en: 'Select the calibrated loop (1 µL ×1000 or 10 µL ×100), mix the closed cup, and dip vertically (90°) just below the meniscus.',
      },
      {
        icon: 'drag',
        ar: 'ارسم خطاً مركزياً على طبق \u2066CLED\u2069، ثم خطّط عرضياً بكثافة وأدِر الطبق \u206690°\u2069 للتمريرة النهائية.',
        en: 'Draw a vertical center line on CLED Agar, cross-streak densely, then rotate the plate 90° for the final spread pass.',
      },
      {
        icon: 'check',
        ar: 'احضن الطبق \u206618–24 h\u2069 عند \u206635–37 °C\u2069 ثم افتح عدّاد المستعمرات المكبّر لإحصاء المستعمرات المنفردة.',
        en: 'Incubate 18–24 h at 35–37 °C, then open the magnified colony counter to tally discrete colonies.',
      },
      {
        icon: 'chart',
        ar: 'اضرب العدد بعامل اللوب (\u2066×1000\u2069 أو \u2066×100\u2069) لاستخراج \u2066CFU/mL\u2069 وتصنيف الإنتان البولي وفق معايير \u2066Kass\u2069.',
        en: 'Multiply by the loop factor (×1000 or ×100) to obtain CFU/mL and issue the Kass clinical interpretation.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب اللوب المعايَر للتخطيط', en: 'Drag Calibrated Loop' },
      { id: 'tap-equip', ar: 'اضغط للعدّ والتدوير \u206690°\u2069', en: 'Tap to Count & Rotate 90°' },
    ],
    labTip: {
      ar: 'لا تغمر ساق اللوب عميقاً في البول؛ السائل العالق بالساق ينزلق إلى الحلقة ويضخّم حساب \u2066CFU/mL\u2069 زيفاً.',
      en: 'Never plunge the loop shank deep into urine; clinging fluid drains onto the ring and falsely inflates CFU/mL.',
    },
  },
  'mic-broth-microdilution': {
    id: 'mic-broth-microdilution',
    title: {
      ar: 'التركيز المثبّط الأصغري MIC (صفيحة 96 بئراً)',
      en: 'MIC Broth Microdilution (96-Well Plate)',
    },
    objective: {
      ar: 'تحديد أقل تركيز مثبّط للمضاد الحيوي (\u2066MIC\u2069) عبر تخفيف متسلسل \u20661:2\u2069 في وسط \u2066CAMHB\u2069 وفق \u2066CLSI M07 / M100\u2069.',
      en: 'Determine the Minimum Inhibitory Concentration (MIC) via 1:2 serial dilution in CAMHB per CLSI M07 / M100.',
    },
    steps: [
      {
        icon: 'pipette',
        ar: 'عبّئ وسط \u2066CAMHB\u2069 (\u206650 µL\u2069 في \u2066A2–A11\u2069 و\u2066100 µL\u2069 في \u2066A12 SC\u2069) ثم أضف \u2066100 µL\u2069 من المضاد \u20662×\u2069 إلى \u2066A1\u2069.',
        en: 'Dispense CAMHB (50 µL in A2–A11, 100 µL in A12 SC), then load 100 µL of 2× antibiotic stock into A1.',
      },
      {
        icon: 'drag',
        ar: 'نفّذ التخفيف المتسلسل \u20661:2\u2069 (\u2066A1 → A10\u2069) مع \u20663\u2069 ضخّات مزج وتخلّص من آخر \u206650 µL\u2069 من \u2066A10\u2069 في النفايات دون لمس \u2066A11 GC\u2069.',
        en: 'Perform 1:2 serial dilution (A1 → A10) with 3× mixing pumps, discarding the final 50 µL from A10 into waste (never A11 GC).',
      },
      {
        icon: 'dropper',
        ar: 'أضف \u206650 µL\u2069 من اللقاح المعايَر إلى \u2066A11\u2069 و\u2066A10 → A1\u2069 (بتركيز نهائي \u20665×10⁵ CFU/mL\u2069) واختم الصفيحة قبل الحضن عند \u206635 °C\u2069.',
        en: 'Add 50 µL standardized inoculum to A11 and A10 → A1 (final 5×10⁵ CFU/mL), seal the plate, and incubate at 35 °C.',
      },
      {
        icon: 'check',
        ar: 'تحقق من صلاحية الشاهدين (\u2066GC +\u2069 و\u2066SC −\u2069) ثم حدّد أقل بئر رائق (\u2066MIC\u2069) بمرآة القراءة السفلية وتصنيف \u2066S / I / R\u2069.',
        en: 'Verify control validity (GC +, SC −), identify the lowest clear MIC well with the dark-field mirror, and classify S / I / R.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب الماصة والأطراف العقيمة', en: 'Drag Pipette & Sterile Tips' },
      { id: 'tap-equip', ar: 'اضغط للضخّ والمزج والقراءة', en: 'Tap to Dispense, Mix & Read' },
    ],
    labTip: {
      ar: 'احمِ بئر الشاهد المعقّم \u2066A12 SC\u2069 من اللقاح وتخلّص من آخر \u206650 µL\u2069 من \u2066A10\u2069 كي لا يتسرّب المضاد إلى \u2066A11 GC\u2069.',
      en: 'Keep sterility control A12 SC uninoculated and discard the last 50 µL from A10 so antibiotic never enters growth control A11 GC.',
    },
  },
  'lal-gel-clot': {
    id: 'lal-gel-clot',
    title: {
      ar: 'السموم الداخلية البكتيرية (LAL Gel-Clot)',
      en: 'Bacterial Endotoxins Test (LAL Gel-Clot)',
    },
    objective: {
      ar: 'كشف السموم الداخلية البكتيرية بوحدة \u2066EU/mL\u2069 في دواء حقني باستخدام كاشف \u2066LAL\u2069 وفق \u2066USP <85>\u2069 و\u2066EP 2.6.14\u2069.',
      en: 'Screen parenteral drug lots for bacterial endotoxins (EU/mL) using LAL Gel-Clot reagent per USP <85> and EP 2.6.14.',
    },
    steps: [
      {
        icon: 'pipette',
        ar: 'ركّب أطرافاً جديدة خالية من البيروجينات لكل أنبوب لمنع تلوث الشاهد السالب (\u2066NC\u2069).',
        en: 'Mount a fresh pyrogen-free tip for each tube to prevent cross-contaminating the Negative Control (NC).',
      },
      {
        icon: 'dropper',
        ar: 'انقل \u2066100 µL\u2069 من ماء \u2066LRW (NC)\u2069 ومعيار \u2066CSE 2λ (PC)\u2069 والعينة مع \u2066100 µL\u2069 من كاشف \u2066LAL\u2069.',
        en: 'Dispense 100 µL of LRW (NC), CSE 2λ (PC), and Injectable Sample plus 100 µL LAL Reagent into each tube.',
      },
      {
        icon: 'gauge',
        ar: 'احضن الحامل لمدة \u206660 min\u2069 عند \u206637.0 ± 1.0 °C\u2069 دون أي اهتزاز يحطّم شبكة الكواغولين.',
        en: 'Incubate the rack undisturbed for 60 min at 37.0 ± 1.0 °C so fragile coagulin gel forms intact.',
      },
      {
        icon: 'check',
        ar: 'اقلب كل أنبوب \u2066180°\u2069 بلطف؛ تحقق من ثبات \u2066PC (+)\u2069 وسيولة \u2066NC (−)\u2069 ثم أصدِر قرار المطابقة.',
        en: 'Gently invert each tube 180°; confirm PC (+) solid clot and NC (−) liquid before issuing the USP <85> verdict.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب الماصة والأنابيب للحاضنة', en: 'Drag Pipette & Tubes to Rack' },
      { id: 'tap-equip', ar: 'اضغط لتبديل الطرف وقلب \u2066180°\u2069', en: 'Tap to Swap Tip & Invert 180°' },
    ],
    labTip: {
      ar: 'أي اهتزاز خلال حضن الـ \u206660 min\u2069 يكسّر خثرة الكواغولين ويعطي نتيجة سالبة كاذبة رغم وجود سموم تتجاوز \u2066λ EU/mL\u2069.',
      en: 'Any vibration during the 60 min incubation shears the coagulin clot and causes false-negative results above λ EU/mL.',
    },
  },
  'sterility-membrane-filtration': {
    id: 'sterility-membrane-filtration',
    title: {
      ar: 'اختبار العقامة بالترشيح الغشائي',
      en: 'Sterility Testing — Membrane Filtration',
    },
    objective: {
      ar: 'التحقق من خلو دفعة حقنية من الجراثيم الهوائية واللاهوائية والفطريات عبر غشاء \u20660.45 µm\u2069 وفق \u2066USP <71>\u2069.',
      en: 'Verify parenteral batch sterility against aerobic, anaerobic, and fungal growth using 0.45 µm filtration per USP <71>.',
    },
    steps: [
      {
        icon: 'drag',
        ar: 'عقّم سدادة القارورة بمسحة \u206670% IPA\u2069 ثم اسكب العينة ورشّحها بالتفريغ عبر غشاء \u20660.45 µm\u2069.',
        en: 'Swab the vial septum with 70% IPA, then vacuum-filter the injectable sample through a 0.45 µm membrane.',
      },
      {
        icon: 'flask',
        ar: 'اشطف الغشاء بمحلول \u2066Fluid A\u2069 لمعادلة وإزالة أي بقايا مثبّطة أو مضادات حيوية.',
        en: 'Rinse the membrane with sterile Fluid A to neutralize and wash away antimicrobial residues.',
      },
      {
        icon: 'drag',
        ar: 'انقل الغشاء بملقط معقّم واشطره بمقص معقّم إلى نصفين داخل وسطي \u2066FTM\u2069 و\u2066TSB\u2069.',
        en: 'Transfer the membrane with sterile forceps and bisect it with sterile scissors into FTM and TSB broths.',
      },
      {
        icon: 'check',
        ar: 'احضن \u2066FTM\u2069 عند \u206630–35 °C\u2069 و\u2066TSB\u2069 عند \u206620–25 °C\u2069 لمدة \u206614\u2069 يوماً وافحص العكارة أمام لوحة التباين.',
        en: 'Incubate FTM (30–35 °C) and TSB (20–25 °C) for 14 days, then inspect turbidity against the contrast card.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب المسحة والقارورة والغشاء', en: 'Drag Swab, Vial & Membrane' },
      { id: 'tap-equip', ar: 'اضغط لتشغيل التفريغ والفحص', en: 'Tap for Vacuum & Inspection' },
    ],
    labTip: {
      ar: 'تجاهل شطف \u2066Fluid A\u2069 يبقي آثار المادة الحافظة على الغشاء ويمنع نمو الملوثات (سلبية كاذبة خطيرة).',
      en: 'Skipping the Fluid A rinse leaves preservative residues on the filter, suppressing real contaminants (false negative).',
    },
  },
  'water-membrane-filtration': {
    id: 'water-membrane-filtration',
    title: {
      ar: 'الترشيح الغشائي للمياه الدوائية (PW/WFI)',
      en: 'Pharmaceutical Water Membrane Filtration',
    },
    objective: {
      ar: 'فحص \u2066100 mL\u2069 من مياه الحقن (\u2066WFI\u2069) على وسط \u2066R2A\u2069 لمطابقة حد \u2066≤ 10 CFU/100 mL\u2069 وفق \u2066USP <1231>\u2069.',
      en: 'Test 100 mL Water for Injection (WFI) on R2A agar to verify ≤ 10 CFU/100 mL per USP <1231>.',
    },
    steps: [
      {
        icon: 'flask',
        ar: 'عقّم حافة القمع الزجاجي ثم اسكب \u2066100 mL\u2069 من عينة \u2066WFI\u2069 وشغّل مضخة التفريغ.',
        en: 'Sanitize the funnel rim, pour 100 mL of the WFI sample, and turn ON the vacuum pump.',
      },
      {
        icon: 'gauge',
        ar: 'أطفئ مضخة التفريغ قبل فتح المشبك لحماية غشاء \u20660.45 µm\u2069 الشبكي من التمزّق.',
        en: 'Switch the vacuum pump OFF before releasing the clamp to prevent tearing the 0.45 µm gridded filter.',
      },
      {
        icon: 'drag',
        ar: 'التقط الغشاء بملقط مسطّح معقّم ودحرجه بلطف دون فقاعات هوائية فوق سطح \u2066R2A\u2069.',
        en: 'Pick up the membrane with sterile flat-tip forceps and roll it bubble-free onto low-nutrient R2A agar.',
      },
      {
        icon: 'chart',
        ar: 'بعد الحضن \u20665\u2069 أيام عند \u206630–35 °C\u2069 عدّ المستعمرات على الشبكة وقارن بالحد \u2066≤ 10 CFU/100 mL\u2069.',
        en: 'After 5-day incubation at 30–35 °C, count colonies on the grid and compare against ≤ 10 CFU/100 mL.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب العينة والملقط والغشاء', en: 'Drag Sample, Forceps & Filter' },
      { id: 'tap-equip', ar: 'اضغط على المضخة وشبكة العدّ', en: 'Tap Pump & Grid Counter' },
    ],
    labTip: {
      ar: 'أي فقاعة هواء محبوسة تحت الغشاء تمنع وصول المغذيات من وسط \u2066R2A\u2069 وتسبّب نقصاً في العدّ الحيوي.',
      en: 'Trapped air bubbles beneath the membrane block R2A nutrient diffusion and cause artificially low colony counts.',
    },
  },
  'usp81-well-diffusion': {
    id: 'usp81-well-diffusion',
    title: {
      ar: 'معايرة فعالية المضادات (آبار الآغار \u2066Ph. Eur. 2.7.2 / USP <81>\u2069)',
      en: 'Antibiotic Potency — 2+2 Agar Wells (Ph. Eur. 2.7.2)',
    },
    objective: {
      ar: 'قياس فعالية دفعة دوائية بنظام \u20662+2\u2069 (\u2066S1, S2, U1, U2\u2069) عبر \u20664\u2069 آبار (\u2066Ø 8 mm\u2069) ومعادلة \u2066M = (V/W)·log₁₀(R)\u2069 بدقة \u20660.1 mm\u2069.',
      en: 'Assay batch potency via balanced 2+2 wells (S1, S2, U1, U2 · Ø 8 mm), 0.1 mm zone reads & M = (V/W)·log₁₀(R).',
    },
    steps: [
      {
        icon: 'drag',
        ar: 'تحقق من تبريد الآغار إلى \u206648–50 °C\u2069 ثم احفر \u20664\u2069 آبار متناظرة (\u2066Ø 8 mm\u2069) بثاقب الفلين وتخلّص من السدادات.',
        en: 'Confirm seed agar is cooled to 48–50 °C, punch 4 symmetric Ø 8 mm wells, and discard each agar plug.',
      },
      {
        icon: 'pipette',
        ar: 'املأ الآبار بـ \u2066100 µL\u2069 من \u2066S1 (10)\u2069 و\u2066S2 (20)\u2069 و\u2066U1 (10*)\u2069 و\u2066U2 (20 µg/mL*)\u2069 مع تبديل الطرف لكل قارورة.',
        en: 'Load 100 µL of S1 (10), S2 (20), U1 (10*), and U2 (20 µg/mL*) using a fresh sterile tip per vial.',
      },
      {
        icon: 'gauge',
        ar: 'احضن الطبق مسطّحاً مستوياً (\u2066Upright\u2069) عند \u206635 °C\u2069 أو \u206630 °C\u2069 ثم قِس الهالات بدقة \u20660.1 mm\u2069.',
        en: 'Incubate flat upright (non-inverted) at 35 °C or 30 °C, then measure all 4 zones to 0.1 mm.',
      },
      {
        icon: 'chart',
        ar: 'طبّق معادلة الخطوط المتوازية \u20662+2\u2069 واستخرج \u2066% Potency\u2069 لإصدار قرار \u2066PASS\u2069 أو \u2066OOS FAIL\u2069.',
        en: 'Apply the 2+2 parallel-line formula to calculate % Potency and issue PASS or OOS FAIL.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب الثاقب والماصة والمسطرة', en: 'Drag Borer, Pipette & Caliper' },
      { id: 'tap-equip', ar: 'اضغط لتعبئة الآبار والحساب', en: 'Tap to Dose Wells & Compute' },
    ],
    labTip: {
      ar: 'يستخدم \u2066USP <81>\u2069 رسمياً أسطوانات معدنية/خزفية، بينما تُعتمد الآبار المثقوبة في \u2066Ph. Eur. 2.7.2\u2069؛ واحضنها دائماً مستوية دون قلب.',
      en: 'USP <81> formally uses cylinders while agar wells are recognized in Ph. Eur. 2.7.2; always incubate liquid wells flat upright.',
    },
  },
  'growth-promotion-test': {
    id: 'growth-promotion-test',
    title: {
      ar: 'اختبار إنماء الأوساط الغذائية (GPT)',
      en: 'Growth Promotion Test of Culture Media (GPT)',
    },
    objective: {
      ar: 'تأهيل دفعات أوساط \u2066TSA / SDA\u2069 بلقاح \u2066≤ 100 CFU / 0.1 mL\u2069 والتحقق من استرداد \u206650%–200%\u2069 وفق \u2066USP <61> / ISO 11133\u2069.',
      en: 'Qualify new TSA / SDA media lots with ≤ 100 CFU / 0.1 mL and verify 50%–200% recovery per USP <61> / ISO 11133.',
    },
    steps: [
      {
        icon: 'pipette',
        ar: 'اختر مسار \u2066TSA\u2069 أو \u2066SDA\u2069 ولقّح طبق الاختبار والدفعة المرجعية بـ \u20660.1 mL (≤ 100 CFU)\u2069 دون لمس الشاهد السالب.',
        en: 'Select TSA or SDA and pipette 0.1 mL (≤ 100 CFU) onto Test and Control plates while keeping Negative Control uninoculated.',
      },
      {
        icon: 'drag',
        ar: 'وزّع اللقاح بالتساوي بناشر \u2066L\u2069 معقّم منفصل لكل طبق لتفادي ترحيل التلوث.',
        en: 'Distribute the inoculum evenly using a fresh sterile L-spreader per plate to avoid cross-contamination.',
      },
      {
        icon: 'gauge',
        ar: 'احضن الأطباق الثلاثة عند \u206630–35 °C\u2069 (\u2066TSA\u2069) أو \u206620–25 °C\u2069 (\u2066SDA\u2069) ثم افحصها على عدّاد كيبيك.',
        en: 'Incubate all 3 plates at 30–35 °C (TSA) or 20–25 °C (SDA), then inspect them on the Quebec Colony Counter.',
      },
      {
        icon: 'chart',
        ar: 'احسب نسبة الاسترداد (\u206650%–200%\u2069) وتأكد من \u20660 CFU\u2069 في الشاهد السالب قبل الإفراج عن الدفعة.',
        en: 'Calculate % recovery (50%–200%) and verify 0 CFU on the negative control before releasing the batch.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب الماصة وناشر L والأطباق', en: 'Drag Pipette, Spreader & Plates' },
      { id: 'tap-equip', ar: 'اضغط للعدّ على عدّاد كيبيك', en: 'Tap to Count on Quebec Grid' },
    ],
    labTip: {
      ar: 'نمو مستعمرة واحدة على الشاهد السالب يلغي صلاحية اختبار \u2066GPT\u2069 فوراً ويستوجب التحقيق في العقامة.',
      en: 'Even a single colony on the Negative Control invalidates the GPT run and requires sterility investigation.',
    },
  },
  'antimicrobial-effectiveness-test': {
    id: 'antimicrobial-effectiveness-test',
    title: {
      ar: 'فعالية المواد الحافظة (AET · USP <51>)',
      en: 'Antimicrobial Effectiveness Testing (AET)',
    },
    objective: {
      ar: 'تقييم كفاءة المادة الحافظة خلال \u206628\u2069 يوماً بحجم لقاح \u2066≤ 1%\u2069 ومعادلة \u2066D/E Broth\u2069 وحساب \u2066Log₁₀ Reduction\u2069 وفق \u2066USP <51>\u2069.',
      en: 'Evaluate 28-day preservative efficacy using ≤ 1% inoculum, D/E Broth neutralization, and Log₁₀ reduction per USP <51>.',
    },
    steps: [
      {
        icon: 'pipette',
        ar: 'لقّح عبوتي المنتج (\u206620 mL\u2069) بـ \u20660.1 mL (≤ 1%)\u2069 من \u2066P. aeruginosa\u2069 و\u2066C. albicans\u2069 ثم رجّ للمجانسة.',
        en: 'Inoculate two 20 mL bottles with 0.1 mL (≤ 1%) of P. aeruginosa and C. albicans, then shake to homogenize.',
      },
      {
        icon: 'flask',
        ar: 'في الأيام \u20660 / 7 / 14 / 28\u2069 اسحب \u20661.0 mL\u2069 وعادِل المادة الحافظة في مرق \u2066D/E Broth\u2069 قبل الزرع.',
        en: 'On Days 0, 7, 14, and 28, transfer 1.0 mL into D/E Neutralizing Broth and swirl before plating.',
      },
      {
        icon: 'drag',
        ar: 'ازرع العينات المعادَلة على أطباق \u2066TSA / SDA\u2069 واحضنها لاستخراج تعداد البقاء بوحدة \u2066CFU/mL\u2069.',
        en: 'Plate neutralized samples onto TSA / SDA agar and incubate to obtain survivor counts in CFU/mL.',
      },
      {
        icon: 'chart',
        ar: 'احسب \u2066Log₁₀(N₀) − Log₁₀(Nₜ)\u2069 وتأكد من شرط عدم الزيادة (\u2066NI ≤ +0.5 log₁₀\u2069) وفق \u2066USP <51>\u2069.',
        en: 'Compute Log₁₀(N₀) − Log₁₀(Nₜ) and verify No Increase (NI ≤ +0.5 log₁₀) per USP <51> Category 1/3.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب الماصة والعبوات إلى D/E', en: 'Drag Pipette & Bottles to D/E' },
      { id: 'tap-equip', ar: 'اضغط للرجّ وقراءة المنحنى', en: 'Tap to Swirl & Inspect Curve' },
    ],
    labTip: {
      ar: 'الزرع المباشر دون معادلة في \u2066D/E Broth\u2069 يرحّل المادة الحافظة إلى الآغار ويعطي \u2066Log₁₀ Reduction\u2069 مضخّماً زيفاً.',
      en: 'Plating directly without D/E Broth carries preservative onto agar and falsely inflates Log₁₀ reduction.',
    },
  },
  'cleanroom-em-usp1116': {
    id: 'cleanroom-em-usp1116',
    title: {
      ar: 'المراقبة البيئية للغرف النظيفة',
      en: 'Cleanroom Environmental Monitoring',
    },
    objective: {
      ar: 'تنفيذ طرق المراقبة الأربع في \u2066ISO 5 / Grade A\u2069 و\u2066ISO 7 / Grade B\u2069 وحساب \u2066CRR%\u2069 وفق \u2066USP <1116>\u2069 و\u2066EU GMP Annex 1\u2069.',
      en: 'Run all 4 viable monitoring methods in ISO 5 / Grade A & ISO 7 / Grade B and evaluate CRR% per USP <1116> / Annex 1.',
    },
    steps: [
      {
        icon: 'gauge',
        ar: 'ركّب طبق \u2066TSA\u2069 في ساحبة الهواء النشط لسحب \u20661000 L (1 m³)\u2069 ثم عرّض الطبق الترسيبي \u20664 h\u2069 دون قطع \u2066First Air\u2069.',
        en: 'Seat a TSA plate in the active air sampler for 1000 L (1 m³), then expose a 4 h settle plate without blocking First Air.',
      },
      {
        icon: 'drag',
        ar: 'اضغط طبق \u2066RODAC\u2069 المحدّب عمودياً بثبات دون مسح جانبي، ثم امسح بقايا الآغار فوراً بمسحة \u206670% IPA\u2069.',
        en: 'Press the convex RODAC plate straight down steadily (no smearing), then immediately wipe residual agar with 70% IPA.',
      },
      {
        icon: 'check',
        ar: 'نفّذ بصمة الأصابع الخمسة للقفازات قبل التعقيم، ثم احضن الأطباق تسلسلياً (\u206630–35 °C → 20–25 °C\u2069).',
        en: 'Complete the 5-finger glove print before sanitizing, then incubate plates sequentially (30–35 °C → 20–25 °C).',
      },
      {
        icon: 'chart',
        ar: 'عدّ المستعمرات في الحقل المظلم واحسب \u2066CRR%\u2069 مقارنة بحدود \u2066Annex 1\u2069 لإصدار قرار \u2066CAPA\u2069.',
        en: 'Count colonies under dark-field lighting, calculate USP <1116> CRR% vs. Annex 1 limits, and issue your CAPA decision.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب الأطباق ومسحة \u206670%\u2069 IPA', en: 'Drag Plates & 70% IPA Wipe' },
      { id: 'press-hold', ar: 'ثبّت لضغط RODAC وبصمة القفاز', en: 'Hold for RODAC & Glove Print' },
    ],
    labTip: {
      ar: 'احمِ مسار الهواء الأولي (\u2066First Air\u2069) ولا تمرّر يدك فوق القوارير المفتوحة أو الطبق الترسيبي أبداً.',
      en: 'Protect unidirectional First Air and never pass your hand directly above open sterile vials or settle plates.',
    },
  },
  'disinfectant-efficacy-en1276': {
    id: 'disinfectant-efficacy-en1276',
    title: {
      ar: 'كفاءة المطهّرات (EN 1276 / EN 13697)',
      en: 'Disinfectant Efficacy Testing (EN 1276 / 13697)',
    },
    objective: {
      ar: 'التحقق من الخفض اللوغاريتمي (\u2066≥ 5.0 Log₁₀\u2069 أو \u2066≥ 4.0 Log₁₀\u2069) بعد تلامس \u20665:00 min\u2069 ومعادلة \u2066D/E Broth\u2069 وفق \u2066EN 1276 / USP <1072>\u2069.',
      en: 'Verify Log₁₀ reduction (≥ 5.0 or ≥ 4.0 Log₁₀) after a 5:00 min contact time and D/E neutralization per EN 1276 / USP <1072>.',
    },
    steps: [
      {
        icon: 'flask',
        ar: 'أضف المادة المتداخلة \u2066BSA\u2069 (\u20660.3 g/L\u2069 نظيف أو \u20663.0 g/L\u2069 ملوث) ثم لقّح سلالة \u2066ATCC\u2069 مع ترك شاهد الماء الصلب دون مطهّر.',
        en: 'Apply Clean (0.3 g/L) or Dirty (3.0 g/L) BSA soil and ATCC inoculum while keeping the Hard Water Control untreated.',
      },
      {
        icon: 'gauge',
        ar: 'عرّض العينة أو قرص \u2066316L\u2069 للمطهّر والتزم بدقة بنافذة التلامس \u20665:00 min\u2069.',
        en: 'Expose the suspension or 316L stainless-steel carrier to the disinfectant for the exact 5:00 min contact window.',
      },
      {
        icon: 'pipette',
        ar: 'انقل فوراً إلى مرق التعادل \u2066D/E Broth\u2069 مع الخرز الزجاجي والرجّ لإيقاف فعل المطهّر فوراً.',
        en: 'Transfer immediately into D/E Neutralizing Broth with glass beads and shake to quench residual disinfectant.',
      },
      {
        icon: 'chart',
        ar: 'ازرع على \u2066TSA\u2069 واحسب \u2066Log₁₀ R = Log₁₀(N₀) − Log₁₀(Nₐ)\u2069 وتحقق من سمّية المعادِل لإصدار القرار.',
        en: 'Plate onto TSA, calculate Log₁₀ R = Log₁₀(N₀) − Log₁₀(Nₐ), validate neutralizer non-toxicity, and issue the verdict.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب الكواشف وأقراص \u2066316L\u2069', en: 'Drag Reagents & 316L Coupons' },
      { id: 'tap-equip', ar: 'اضغط للمؤقّت والرجّ والعدّ', en: 'Tap Timer, Shaker & Counter' },
    ],
    labTip: {
      ar: 'تأخير النقل إلى مرق \u2066D/E\u2069 بعد الدقيقة \u20665:00\u2069 يمدّد زمن التلامس ويعطي كفاءة قتل أعلى من الواقع.',
      en: 'Delaying transfer to D/E Broth beyond 5:00 min extends contact time and artificially overstates kill efficacy.',
    },
  },
  'food-plate-count': {
    id: 'food-plate-count',
    title: {
      ar: 'التعداد الميكروبي للأغذية (PCA Pour-Plate)',
      en: 'Food Serial Dilution & Plate Count',
    },
    objective: {
      ar: 'مجانسة \u206625.0 g\u2069 في \u2066225 mL BPW\u2069 (\u20661:10\u2069) وإجراء تخفيفات \u206610⁻¹ → 10⁻⁴\u2069 لحساب \u2066CFU/g\u2069 وفق \u2066ISO 6887 / ISO 4833-1\u2069.',
      en: 'Homogenize 25.0 g in 225 mL BPW (1:10) and run 10⁻¹ → 10⁻⁴ dilutions to compute CFU/g per ISO 6887 / ISO 4833-1.',
    },
    steps: [
      {
        icon: 'drag',
        ar: 'صفّر الميزان، وزّن \u206625.0 g\u2069 من العينة مع \u2066225 mL BPW\u2069 ثم جانِسها \u206660 s\u2069 في المجانس المجدافي.',
        en: 'Tare the balance, weigh 25.0 g into 225 mL BPW, and blend for 60 s in the paddle homogenizer.',
      },
      {
        icon: 'pipette',
        ar: 'حضّر التخفيفات العشرية \u206610⁻²\u2069 حتى \u206610⁻⁴\u2069 بتبديل الطرف العقيم في كل خطوة مع الـ \u2066Vortex\u2069.',
        en: 'Prepare 10⁻² to 10⁻⁴ serial dilutions with a fresh sterile tip at each step and vortex thoroughly.',
      },
      {
        icon: 'flask',
        ar: 'صبّ آغار \u2066PCA\u2069 المصهور (\u206645 °C\u2069)، دوّره بشكل رقم \u20668\u2069، واحضنه \u206672 h\u2069 عند \u206630 °C\u2069.',
        en: 'Pour molten PCA (45 °C), swirl gently in a figure-8 pattern, and incubate 72 h at 30 °C.',
      },
      {
        icon: 'chart',
        ar: 'اختر الطبق الصالح إحصائياً (\u206630–300 CFU\u2069) واحسب \u2066CFU/g\u2069 لمقارنته بالحد \u2066≤ 1.0×10⁵ CFU/g\u2069.',
        en: 'Select the statistically valid plate (30–300 CFU) and calculate CFU/g vs. the ≤ 1.0×10⁵ CFU/g limit.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب العينة والماصة وآغار PCA', en: 'Drag Sample, Pipette & PCA' },
      { id: 'tap-equip', ar: 'اضغط للتصفير والخلط والعدّ', en: 'Tap to Tare, Vortex & Count' },
    ],
    labTip: {
      ar: 'تجاهل أطباق \u2066TNTC\u2069 (\u2066> 300\u2069) و\u2066TFTC\u2069 (\u2066< 30\u2069)؛ اعتمد فقط الطبق ضمن \u206630–300 CFU\u2069 لحساب \u2066CFU/g\u2069 موثوق.',
      en: 'Exclude TNTC (> 300) and TFTC (< 30) plates; use only the 30–300 CFU range for reliable CFU/g math.',
    },
  },
  'mpn-coliform-detection': {
    id: 'mpn-coliform-detection',
    title: {
      ar: 'كشف القولونيات بالعدد الأكثر احتمالاً (MPN)',
      en: 'MPN Coliform Detection (3×3 Dilution)',
    },
    objective: {
      ar: 'تقدير القولونيات بوحدة \u2066MPN/100 mL\u2069 باستخدام تخفيف \u20663×3\u2069 وأنابيب درهام وتأكيد \u2066BGLB 2%\u2069 وفق \u2066ISO 4831 / APHA 9221\u2069.',
      en: 'Estimate coliforms in MPN/100 mL via 3×3 dilutions, Durham tubes, and BGLB 2% confirmation per ISO 4831 / APHA 9221.',
    },
    steps: [
      {
        icon: 'drag',
        ar: 'اطرد فقاعة الهواء المسبقة من أنابيب درهام المقلوبة قبل التلقيح لتفادي الإيجابية الكاذبة للغاز.',
        en: 'Expel any pre-existing air bubble from inverted Durham tubes before inoculation to avoid false gas positives.',
      },
      {
        icon: 'pipette',
        ar: 'لقّح \u20663×3\u2069 أنابيب \u2066LST\u2069 (بوسط \u20662× LST\u2069 لعينة \u206610 mL\u2069 ماء) بأطراف منفصلة ثم احضنها عند \u206635 °C\u2069.',
        en: 'Inoculate 3×3 LST tubes (using 2× LST for 10 mL water aliquots) with fresh tips, then incubate at 35 °C.',
      },
      {
        icon: 'flame',
        ar: 'عقّم العروة باللهب وانقل الأنابيب العكرة ذات غاز \u2066≥ 10%\u2069 إلى مرق \u2066BGLB 2%\u2069 للتأكيد.',
        en: 'Flame-sterilize the loop and transfer turbid tubes with ≥ 10% Durham gas into selective BGLB 2% broth.',
      },
      {
        icon: 'chart',
        ar: 'سجّل الرمز الثلاثي المؤكّد واستخرج دليل \u2066MPN/100 mL\u2069 وفاصل الثقة \u206695%\u2069 لإصدار القرار.',
        en: 'Record the confirmed 3-digit code and look up the MPN/100 mL index and 95% confidence interval.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب الماصة والعروة للأنابيب', en: 'Drag Pipette & Loop to Tubes' },
      { id: 'tap-equip', ar: 'اضغط للعدسة المكبّرة وطرد الهواء', en: 'Tap Lens & Expel Bubble' },
    ],
    labTip: {
      ar: 'استخدم مرق \u20662× LST\u2069 لعينة \u206610 mL\u2069 ماء؛ فالوسط العادي \u20661×\u2069 يخفّف المغذيات بشكل مفرط ويضعف نمو القولونيات.',
      en: 'Always use double-strength 2× LST for 10 mL water; 1× broth over-dilutes nutrients and suppresses coliform growth.',
    },
  },
  'surface-hygiene-swabbing': {
    id: 'surface-hygiene-swabbing',
    title: {
      ar: 'مسح نظافة الأسطح وقياس ATP (ISO 18593)',
      en: 'Surface Hygiene Swabbing & ATP Test',
    },
    objective: {
      ar: 'تقييم نظافة أسطح الفولاذ \u2066316L / 304\u2069 بإطار \u206610×10 cm\u2069 عبر قراءة \u2066RLU\u2069 أو حساب \u2066CFU/100 cm²\u2069 وفق \u2066ISO 18593\u2069.',
      en: 'Verify 316L / 304 stainless-steel hygiene across a 10×10 cm frame via instant ATP (RLU) or ISO 18593 CFU/100 cm².',
    },
    steps: [
      {
        icon: 'drag',
        ar: 'ثبّت إطار \u206610×10 cm (100 cm²)\u2069 وامسح السطح بثلاثة مسارات متقاطعة (أفقي، عمودي، قطري) بزاوية \u206630°\u2069.',
        en: 'Seat the 10×10 cm (100 cm²) template and swab in 3 cross-hatch passes (horizontal, vertical, diagonal) at 30°.',
      },
      {
        icon: 'dropper',
        ar: 'في مسار \u2066ATP\u2069 اكسر صمام الكاشف، اعصر ورجّ \u20665 s\u2069، ثم اقرأ قيمة \u2066RLU\u2069 بالجهاز خلال \u206615 s\u2069.',
        en: 'For ATP, snap the Luciferin–Luciferase valve, squeeze, shake 5 s, and read RLU within 15 s.',
      },
      {
        icon: 'pipette',
        ar: 'في مسار الزرع فرّغ المسحة في \u206610 mL\u2069 مرق تعادل \u2066D/E\u2069 وازرع \u20661.0 mL\u2069 على \u2066TSA / PCA\u2069.',
        en: 'For Culture, elute the swab in 10 mL D/E neutralizer and spread-plate 1.0 mL onto TSA / PCA.',
      },
      {
        icon: 'chart',
        ar: 'عدّ المستعمرات واحسب \u2066CFU/100 cm²\u2069 أو قارن \u2066RLU\u2069 بحدود \u2066GMP / HACCP\u2069 لإصدار قرار \u2066CAPA\u2069.',
        en: 'Count colonies and compute CFU/100 cm² or evaluate RLU against GMP / HACCP limits to issue CAPA.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب الإطار والمسحة والناشر', en: 'Drag Frame, Swab & Spreader' },
      { id: 'tap-equip', ar: 'اضغط لكسر الصمام والقراءة', en: 'Tap to Snap Valve & Read' },
    ],
    labTip: {
      ar: 'لا تلمس خارج إطار \u206610×10 cm\u2069 أثناء المسح لأن أي زيادة في المساحة تضخّم قراءة \u2066RLU\u2069 و\u2066CFU/100 cm²\u2069 زيفاً.',
      en: 'Keep every swab stroke strictly inside the 10×10 cm frame so measured RLU and CFU/100 cm² remain accurate.',
    },
  },
  'salmonella-detection': {
    id: 'salmonella-detection',
    title: {
      ar: 'كشف السالمونيلا (ISO 6579-1 / USP <62>)',
      en: 'Salmonella spp. Detection (ISO 6579-1)',
    },
    objective: {
      ar: 'كشف نوعي بسياسة الصفر تسامح (\u2066Absent / 25 g\u2069) عبر الإثراء المزدوج و\u2066XLD\u2069 وتأكيد \u2066TSI / Urea / LDC\u2069.',
      en: 'Zero-tolerance detection (Absent / 25 g) using dual enrichment, XLD agar, and TSI / Urea / LDC confirmation.',
    },
    steps: [
      {
        icon: 'drag',
        ar: 'وزّن \u206625.0 g\u2069 من العينة مع \u2066225 mL BPW\u2069 (\u20661:10\u2069) وجانِسها ثم احضنها \u206618 h\u2069 عند \u206637 °C\u2069.',
        en: 'Weigh 25.0 g into 225 mL BPW (1:10), homogenize, and pre-enrich for 18 h at 37 °C.',
      },
      {
        icon: 'pipette',
        ar: 'انقل \u20660.1 mL\u2069 إلى \u2066RVS (41.5 °C)\u2069 و\u20661.0 mL\u2069 إلى \u2066MKTTn (37 °C)\u2069 بعد تعليق راسب \u2066CaCO₃\u2069.',
        en: 'Transfer 0.1 mL into RVS (41.5 °C) and 1.0 mL into MKTTn (37 °C) after suspending CaCO₃ sediment.',
      },
      {
        icon: 'flame',
        ar: 'عقّم العروة وخطّط وسط \u2066XLD\u2069 بحثاً عن مستعمرات حمراء بمركز أسود (\u2066H₂S / FeS\u2069).',
        en: 'Flame the loop and streak XLD agar to screen for red colonies with black H₂S (FeS) centers.',
      },
      {
        icon: 'check',
        ar: 'أكّد المشتبه بها بشريط \u2066TSI / Urea / LDC\u2069 لاستبعاد \u2066Proteus\u2069 وإصدار قرار \u2066Absent / 25 g\u2069.',
        en: 'Confirm suspects via TSI / Urea / LDC to exclude Proteus and issue the Absent / 25 g verdict.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب العينة والماصة والعروة', en: 'Drag Sample, Pipette & Loop' },
      { id: 'tap-equip', ar: 'اضغط للعدسة المكبّرة والتأكيد', en: 'Tap Lens & Confirm Strip' },
    ],
    labTip: {
      ar: 'احذر نقل \u20661.0 mL\u2069 إلى \u2066RVS\u2069؛ الحجم الصحيح هو \u20660.1 mL\u2069 فقط عند \u206641.5 °C\u2069 لحفظ الانتقائية.',
      en: 'Never transfer 1.0 mL into RVS; strictly pipette 0.1 mL at 41.5 °C to preserve selective recovery.',
    },
  },
  'cosmetics-iso11930-challenge': {
    id: 'cosmetics-iso11930-challenge',
    title: {
      ar: 'اختبار التحدّي لمستحضرات التجميل (ISO 11930)',
      en: 'Cosmetics Challenge Test (ISO 11930:2019)',
    },
    objective: {
      ar: 'تقييم فعالية الحفظ لمدة \u206628\u2069 يوماً بحجم لقاح \u2066≤ 1%\u2069 وتحييد \u2066Eugon LT 100\u2069 للتمييز بين المعيار \u2066A\u2069 و\u2066B\u2069.',
      en: 'Evaluate 28-day preservative efficacy (≤ 1% inoculum, Eugon LT 100 neutralization) for Criterion A vs. B.',
    },
    steps: [
      {
        icon: 'pipette',
        ar: 'لقّح عبوتي المستحضر (\u206620 g / 20 mL\u2069) بـ \u2066200 µL (≤ 1%)\u2069 من سلالات التحدّي ثم جانِس بلطف.',
        en: 'Inoculate 20 g / 20 mL cosmetic jars with 200 µL (≤ 1%) of challenge strains and homogenize gently.',
      },
      {
        icon: 'flask',
        ar: 'عند \u2066T0 / T7 / T14 / T28\u2069 انقل \u20661 g\u2069 إلى \u20669 mL Eugon LT 100\u2069 ورجّه بالخرز الزجاجي للتحييد.',
        en: 'At T0, T7, T14, and T28, transfer 1 g into 9 mL Eugon LT 100 and shake with glass beads to neutralize.',
      },
      {
        icon: 'drag',
        ar: 'ازرع على أطباق \u2066TSA / SDA\u2069 واحضنها وفق نظام \u206622.5 °C\u2069 لاستخراج أعداد البقاء \u2066CFU/g\u2069.',
        en: 'Spread-plate onto TSA / SDA and incubate under the 22.5 °C 28-day regimen to quantify CFU/g.',
      },
      {
        icon: 'chart',
        ar: 'احسب \u2066Rₓ = log₁₀(N₀) − log₁₀(Nₓ)\u2069 وحدّد المعيار \u2066A\u2069 أو \u2066B (Airless)\u2069 أو إعادة الصياغة.',
        en: 'Compute Rₓ = log₁₀(N₀) − log₁₀(Nₓ) and classify Criterion A, Criterion B (Airless), or reformulation.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب الماصة والملوق والأطباق', en: 'Drag Pipette, Spatula & Plates' },
      { id: 'tap-equip', ar: 'اضغط للتحييد وقرص الحاضنة', en: 'Tap Neutralizer & Dial' },
    ],
    labTip: {
      ar: 'تجنّب رجّ الشامبو بعنف؛ الإرغاء المفرط يحبس الخلايا ويُضعف دقة أخذ عينة \u2066T0–T28\u2069.',
      en: 'Avoid vigorous shaking of shampoo; excess foaming traps microbes and distorts T0–T28 aliquot accuracy.',
    },
  },
  'cosmetics-iso21149-enumeration': {
    id: 'cosmetics-iso21149-enumeration',
    title: {
      ar: 'العدّ الميكروبي للتجميل (ISO 21149 / 16212)',
      en: 'Cosmetics Enumeration (TAMC / TYMC)',
    },
    objective: {
      ar: 'تعيين \u2066TAMC\u2069 و\u2066TYMC\u2069 بالصب المصهور (\u206645 °C\u2069) بعد التحييد بـ \u2066Eugon LT 100\u2069 ومطابقة حدود \u2066ISO 17516\u2069.',
      en: 'Enumerate TAMC and TYMC via 45 °C pour-plate after Eugon LT 100 neutralization against ISO 17516 limits.',
    },
    steps: [
      {
        icon: 'drag',
        ar: 'زن \u20661.0 g\u2069 في \u20669 mL Eugon LT 100\u2069 مع الكريات الزجاجية ورجّ لتحييد المواد الحافظة ثم حضّر تخفيف \u206610⁻²\u2069.',
        en: 'Weigh 1.0 g into 9 mL Eugon LT 100 with glass beads, vortex to neutralize, and prepare the 10⁻² dilution.',
      },
      {
        icon: 'gauge',
        ar: 'اخفض حرارة الحمام المائي من \u206658 °C\u2069 إلى \u206644–46 °C\u2069 لحماية الخلايا من الصدمة الحرارية.',
        en: 'Cool the molten-agar water bath from 58 °C to 44–46 °C to prevent thermal shock before pouring.',
      },
      {
        icon: 'flask',
        ar: 'صبّ \u2066TSA\u2069 (\u206632.5 °C\u2069) و\u2066SDA + Chloramphenicol\u2069 (\u206625 °C\u2069) وحرّك برفق بحركة رقم \u20668\u2069.',
        en: 'Pour TSA + Neutralizers (32.5 °C) and SDA + Chloramphenicol (25 °C), swirling gently in a figure-8.',
      },
      {
        icon: 'chart',
        ar: 'احسب \u2066TAMC + TYMC\u2069 بوحدة \u2066CFU/g\u2069 وقارنها بالفئة \u20661 (≤ 10²)\u2069 أو الفئة \u20662 (≤ 10³)\u2069.',
        en: 'Calculate TAMC + TYMC in CFU/g and compare against Category 1 (≤ 10²) or Category 2 (≤ 10³).',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب الماصة والأطباق والآغار', en: 'Drag Pipette, Plates & Agar' },
      { id: 'tap-equip', ar: 'اضغط لضبط الحرارة والعدّ', en: 'Tap Bath Dial & Counter' },
    ],
    labTip: {
      ar: 'صبّ الآغار عند \u206658 °C\u2069 يقتل الخلايا الخضرية فوراً ويعطي عدّاً صفرياً مضلّلاً رغم وجود تلوث حقيقي.',
      en: 'Pouring agar at 58 °C heat-kills vegetative microbes and produces falsely low zero-CFU results.',
    },
  },
  'bod5-water-demand': {
    id: 'bod5-water-demand',
    title: {
      ar: 'الطلب البيوكيميائي للأكسجين (\u2066BOD₅\u2069)',
      en: '5-Day Biochemical Oxygen Demand (BOD₅)',
    },
    objective: {
      ar: 'قياس \u2066BOD₅\u2069 بوحدة \u2066mg/L\u2069 عبر \u2066DO₁\u2069 و\u2066DO₅\u2069 والحضن المظلم عند \u206620 °C\u2069 وفق \u2066APHA 5210B / ISO 5815-1\u2069.',
      en: 'Measure BOD₅ (mg/L) from initial DO₁ and 5-day dark 20 °C DO₅ per APHA 5210B / ISO 5815-1.',
    },
    steps: [
      {
        icon: 'gauge',
        ar: 'افحص وعادِل حموضة العينة إلى \u2066pH 7.0 ± 0.3\u2069، ثم أضف حجم العينة \u2066Vₛ\u2069 داخل قارورة \u2066Sample\u2069 فقط.',
        en: 'Neutralize sample pH to 7.0 ± 0.3, then dispense sample volume Vₛ into the Sample bottle only.',
      },
      {
        icon: 'flask',
        ar: 'املأ قارورتي \u2066300 mL\u2069 بماء التخفيف المُهوّى دون فقاعات، واقرأ الأكسجين الأولي \u2066DO₁ (mg/L)\u2069.',
        en: 'Fill both 300 mL bottles bubble-free with aerated dilution water and record initial DO₁ (mg/L).',
      },
      {
        icon: 'check',
        ar: 'املأ الختم المائي حول السدادة، ضع أغطية التبخر، واحضن في الظلام (\u20660 lux\u2069) عند \u206620 °C\u2069 لمدة \u20665\u2069 أيام.',
        en: 'Fill the flared-collar water seal, add evaporation caps, and incubate 5 days in darkness (0 lux) at 20 °C.',
      },
      {
        icon: 'chart',
        ar: 'قِس \u2066DO₅\u2069، دقّق بوابات الصلاحية الثلاث (\u2066ΔBlank ≤ 0.20\u2069، نقص \u2066≥ 2.0\u2069، متبقٍ \u2066≥ 1.0 mg/L\u2069)، واحسب \u2066BOD₅\u2069.',
        en: 'Measure DO₅, audit all 3 validity gates (blank ≤ 0.20, depletion ≥ 2.0, residual ≥ 1.0 mg/L), and compute BOD₅.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب المجس وماء التخفيف والأغطية', en: 'Drag Probe, Water & Caps' },
      { id: 'tap-equip', ar: 'اضغط لقفل قراءة \u2066DO₁\u2069 و \u2066DO₅\u2069', en: 'Tap to Lock DO₁ & DO₅' },
    ],
    labTip: {
      ar: 'وجود فقاعة هواء تحت السدادة أو تعريض القارورة للضوء يفسد \u2066DO₅\u2069 عبر دخول \u2066O₂\u2069 أو البناء الضوئي للطحالب.',
      en: 'Any trapped air bubble or light exposure corrupts DO₅ via atmospheric O₂ ingress or algal photosynthesis.',
    },
  },
  'legionella-iso11731': {
    id: 'legionella-iso11731',
    title: {
      ar: 'كشف الليجيونيلا (ISO 11731)',
      en: 'Legionella Detection & Enumeration',
    },
    objective: {
      ar: 'تركيز \u2066100–1000 mL\u2069 عبر غشاء \u20660.2 µm\u2069 وتأكيد اعتمادية \u2066L-Cysteine\u2069 لحساب \u2066CFU/L\u2069 وفق \u2066ISO 11731\u2069.',
      en: 'Concentrate 100–1000 mL via 0.2 µm filtration and confirm L-cysteine dependency in CFU/L per ISO 11731.',
    },
    steps: [
      {
        icon: 'flask',
        ar: 'رشّح العينة عبر غشاء \u20660.2 µm\u2069 ثم أعد تعليق الخلايا في \u206610 mL\u2069 محلول \u2066Page’s Saline\u2069.',
        en: 'Filter the sample through a 0.2 µm membrane and elute retained cells into 10 mL Page’s Saline.',
      },
      {
        icon: 'flame',
        ar: 'طبّق المعالجة الحرارية (\u206650 °C / 30 min\u2069) والحمضية (\u2066pH 2.2 / 5 min\u2069) لتثبيط الفلورا المرافقة.',
        en: 'Apply 50 °C heat (30 min) and HCl–KCl pH 2.2 acid (5 min) pretreatments to suppress background flora.',
      },
      {
        icon: 'pipette',
        ar: 'ازرع \u20660.1 mL\u2069 على أطباق \u2066BCYE / GVPC\u2069 الفحمية واحضنها في صندوق رطب عند \u206636 °C\u2069.',
        en: 'Plate 0.1 mL onto charcoal BCYE and GVPC agar and incubate in a humidified chamber at 36 °C.',
      },
      {
        icon: 'check',
        ar: 'افحص مظهر الزجاج المصنفر بالإضاءة المائلة وأكّد النمو على \u2066BCYE (+Cys)\u2069 وغيابه على \u2066(−Cys)\u2069 لحساب \u2066CFU/L\u2069.',
        en: 'Check ground-glass colonies under oblique light, confirm BCYE (+Cys) vs. (−Cys), and report CFU/L.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب الغشاء والماصة والأطباق', en: 'Drag Filter, Pipette & Plates' },
      { id: 'tap-equip', ar: 'اضغط للإضاءة المائلة والتأكيد', en: 'Tap Oblique Light & Confirm' },
    ],
    labTip: {
      ar: 'نمو المستعمرة على \u2066BCYE −Cys\u2069 ينفي كونها ليجيونيلا لأن الأخيرة تعتمد إلزامياً على \u2066L-Cysteine\u2069.',
      en: 'Colony growth on cysteine-free BCYE (−Cys) rules out Legionella, which strictly requires L-cysteine.',
    },
  },
  'anatomy-cardiac-ecg': {
    id: 'anatomy-cardiac-ecg',
    title: {
      ar: 'فسيولوجيا القلب وتخطيط ECG',
      en: 'Cardiovascular Physiology & ECG',
    },
    objective: {
      ar: 'وضع أقطاب التخطيط الكهربائي وتحليل موجات \u2066P-QRS-T\u2069 وزمن \u2066PR (120–200 ms)\u2069 والسعة (\u2066mV\u2069) أثناء الراحة والجهد.',
      en: 'Place standard ECG electrodes and analyze P-QRS-T waves, PR interval (120–200 ms), and amplitude (mV) at rest and exercise.',
    },
    steps: [
      {
        icon: 'drag',
        ar: 'ثبّت أقطاب الأطراف القياسية في مواضعها التشريحية الدقيقة لضمان تتبّع واضح دون تشويش.',
        en: 'Attach the standard limb electrodes to their anatomical sites for a clean, low-artifact ECG trace.',
      },
      {
        icon: 'gauge',
        ar: 'سجّل التخطيط أثناء الراحة وراقب موجة \u2066P\u2069 ومركّب \u2066QRS\u2069 وموجة \u2066T\u2069 بوحدتي \u2066ms\u2069 و\u2066mV\u2069.',
        en: 'Record the resting trace and observe P wave, QRS complex, and T wave in ms and mV.',
      },
      {
        icon: 'chart',
        ar: 'فعّل وضع الجهد لمقارنة معدل النبض (\u2066BPM\u2069) وزمن \u2066PR\u2069 وتغيّر النتاج القلبي (\u2066L/min\u2069).',
        en: 'Enable sympathetic exercise load to compare heart rate (BPM), PR interval, and cardiac output (L/min).',
      },
      {
        icon: 'check',
        ar: 'اربط كل موجة كهربائية بحدثها الميكانيكي (انقباض أذيني/بطيني) وأنهِ التقييم الفسيولوجي.',
        en: 'Map each electrical deflection to its mechanical cardiac event and complete the physiology assessment.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب الأقطاب إلى مواضعها', en: 'Drag Electrodes to Sites' },
      { id: 'tap-equip', ar: 'اضغط للقياس ومقارنة الجهد', en: 'Tap Monitor & Workload' },
    ],
    labTip: {
      ar: 'يتراوح زمن \u2066PR\u2069 الطبيعي بين \u2066120–200 ms\u2069؛ أمّا عرض \u2066QRS\u2069 الطبيعي فأقل من \u2066120 ms\u2069.',
      en: 'Normal PR interval spans 120–200 ms, while a normal QRS duration stays below 120 ms.',
    },
  },
  'clinical-elisa-diagnostics': {
    id: 'clinical-elisa-diagnostics',
    title: {
      ar: 'سحب الدم الوريدي واختبار ELISA السريري التشخيصي',
      en: 'Clinical Diagnostic ELISA & Phlebotomy',
    },
    objective: {
      ar: 'سحب الدم بأنبوب \u2066SST\u2069 الأصفر وفصل المصل ثم تنفيذ \u2066ELISA\u2069 عند \u2066450 nm\u2069 وإصدار قرار مخبري وسريري مزدوج.',
      en: 'Draw into a Yellow SST tube, separate serum, execute 450 nm ELISA, and issue a dual QC and clinical decision.',
    },
    steps: [
      {
        icon: 'check',
        ar: 'تحقّق من باركود المريض، طبّق الرباط الضاغط لأقل من \u206660 s\u2069، وامسح الموضع بالكحول \u206670%\u2069.',
        en: 'Verify patient barcode, apply tourniquet for under 60 s, and wipe with 70% alcohol.',
      },
      {
        icon: 'drag',
        ar: 'اختر أنبوب \u2066SST\u2069 الأصفر واسحب الدم ثم اقلبه بلطف \u20663×\u2069 دون رجّ لتفادي الانحلال الدموي.',
        en: 'Select Yellow SST, draw blood, and gently invert 3× without shaking to prevent hemolysis.',
      },
      {
        icon: 'gauge',
        ar: 'وازن جهاز الطرد المركزي بأنبوب ماء مقابل ثم افصل المصل النقي.',
        en: 'Balance the centrifuge with a water counterbalance tube and spin to separate serum.',
      },
      {
        icon: 'chart',
        ar: 'غيّر الطرف المعقّم لكل بئر، اغسل \u20663×\u2069 بمحلول \u2066PBST\u2069، وأوقف اللون بـ \u2066H₂SO₄\u2069 قبل قراءة \u2066450 nm\u2069.',
        en: 'Change sterile tips between wells, wash 3× with PBST, and add H₂SO₄ stop before reading at 450 nm.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب الأدوات والماصّة مباشرة', en: 'Drag Tools & Micropipette' },
      { id: 'tap-equip', ar: 'انقر الباركود وزر تشغيل الطرد', en: 'Tap Barcode & Centrifuge GO' },
    ],
    labTip: {
      ar: 'استخدم أنبوب \u2066SST\u2069 الذهبي/الأصفر للمصل (وليس أنبوب \u2066SPS\u2069 الأصفر الشاحب لمزارع الدم)، وتأكد من \u2066NC ≤ 0.20\u2069 و\u2066PC ≥ 1.00\u2069.',
      en: 'Use Gold/Yellow SST for serum (distinct from pale-yellow SPS blood-culture tubes), and verify NC ≤ 0.20 and PC ≥ 1.00.',
    },
  },
  'clinical-pcr-electrophoresis': {
    id: 'clinical-pcr-electrophoresis',
    title: {
      ar: 'استخلاص DNA وتضخيم PCR والرحلان الكهربائي',
      en: 'DNA Extraction, PCR & Agarose Gel Electrophoresis',
    },
    objective: {
      ar: 'استخلاص \u2066DNA\u2069 من أنبوب \u2066EDTA\u2069، وضبط \u2066PCR\u2069 عند \u206658 °C\u2069، ثم فصل الحزم على هلام \u20661.5%\u2069 أجاروز وقراءتها تحت \u2066UV\u2069.',
      en: 'Extract DNA from Purple EDTA, run 58 °C PCR, separate bands on 1.5% agarose gel, and size under UV.',
    },
    steps: [
      {
        icon: 'drag',
        ar: 'اسحب الدم بأنبوب \u2066EDTA\u2069 البنفسجي، استخلص \u2066DNA\u2069، وقِس النقاء \u2066A₂₆₀/A₂₈₀\u2069 على قارئ \u2066Micro-UV\u2069.',
        en: 'Draw Purple EDTA blood, spin-column extract DNA, and measure A₂₆₀/A₂₈₀ on Micro-UV spec.',
      },
      {
        icon: 'gauge',
        ar: 'وزّع \u2066Master Mix\u2069 و\u2066Taq\u2069 والعينات بأطراف معقّمة جديدة واضبط حرارة الالتحام على \u206658 °C\u2069.',
        en: 'Load Master Mix, Taq, and templates with fresh tips, and dial annealing to 58 °C.',
      },
      {
        icon: 'drag',
        ar: 'اسحب مشط الهلام، وحمّل \u2066L\u2069 و\u2066NTC\u2069 و\u2066PC\u2069 و\u2066Pt\u2069، وصِل الأسود (\u2066−\u2069) بالأعلى والأحمر (\u2066+\u2069) بالأسفل.',
        en: 'Pull gel comb, load L/NTC/PC/Pt, plug Black (−) top & Red (+) bottom, and run 100 V.',
      },
      {
        icon: 'chart',
        ar: 'انقل الهلام إلى \u2066UV\u2069، أغلق الدرع الكهرماني، قِس الحزم بالمسطّرة، وأصدر القرار المزدوج.',
        en: 'Move gel to UV box, close amber shield, size bands with bp ruler, and submit Dual Decision.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب الأنابيب والماصّة والأقطاب', en: 'Drag Tubes, Pipette & Plugs' },
      { id: 'tap-equip', ar: 'انقر RUN و100 V ودرع UV', en: 'Tap RUN, 100 V & UV Shield' },
    ],
    labTip: {
      ar: 'تذكّر قاعدة \u2066Run to Red\u2069: يهاجر \u2066DNA\u2069 السالب من الأسود (\u2066−\u2069) نحو الأحمر (\u2066+\u2069)، ويعتمد \u2066BCR-ABL1\u2069 سريرياً على \u2066RT-PCR\u2069 و\u2066D21S11\u2069 على \u2066QF-PCR\u2069.',
      en: 'Remember Run to Red (Black − → Red +). Clinically BCR-ABL1 uses RT-PCR (RNA → cDNA) and D21S11 models rapid QF-PCR.',
    },
  },
  'clinical-karyotyping-cytogenetics': {
    id: 'clinical-karyotyping-cytogenetics',
    title: {
      ar: 'الوراثة الخلوية والتنميط النووي الكامل (G-Banding)',
      en: 'Cytogenetics, G-Banding & 46-Chromosome Karyotyping',
    },
    objective: {
      ar: 'زراعة الخلايا اللمفاوية من أنبوب \u2066Heparin\u2069 الأخضر، وإجراء \u2066G-Banding\u2069، وترتيب \u206646/47\u2069 صبغياً لاستخراج صيغة \u2066ISCN\u2069.',
      en: 'Culture live lymphocytes from Green Heparin, apply G-banding, and pair all 46/47 chromosomes for ISCN reporting.',
    },
    steps: [
      {
        icon: 'drag',
        ar: 'اسحب الدم بأنبوب \u2066Heparin\u2069 الأخضر، انقله إلى \u2066RPMI-1640\u2069 مع \u2066PHA\u2069، وحضّنه عند \u206637 °C\u2069 لمدة \u206672 h\u2069.',
        en: 'Draw Green Heparin blood, seed RPMI-1640 with PHA, and incubate at 37 °C for 72 h.',
      },
      {
        icon: 'dropper',
        ar: 'أضف \u2066Colcemid\u2069 و\u20660.075 M KCl\u2069 ومثبت \u2066Carnoy\u2069، ثم أسقط المعلّق من \u206640–60 cm\u2069 ولوّن بـ \u2066Trypsin + Giemsa\u2069.',
        en: 'Add Colcemid, 0.075 M KCl, and Carnoy fixative; drop from 40–60 cm and stain with Trypsin + Giemsa.',
      },
      {
        icon: 'microscope',
        ar: 'افحص الشريحة عند \u20661000×\u2069 لحساب الأطوار الاستوائية والمؤشر الانقسامي (\u2066MI %\u2069).',
        en: 'Inspect the slide at 1000× oil to record metaphases and calculate Mitotic Index (MI %).',
      },
      {
        icon: 'chart',
        ar: 'رتّب المجموعات الثماني (\u2066A–G+Sex\u2069) مع تدوير \u2066180°\u2069 للذراع \u2066p\u2069 للأعلى، ثم اختر صيغة \u2066ISCN\u2069 والقرار المزدوج.',
        en: 'Sort all 8 groups (A–G+Sex) flipping 180° so p-arms face up, then report ISCN and Dual Decision.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'اسحب الكواشف والقطّارة والصبغيات', en: 'Drag Reagents, Dropper & Chromosomes' },
      { id: 'tap-equip', ar: 'انقر الصبغي لقلبه 180°', en: 'Tap Chromosome to Flip 180°' },
    ],
    labTip: {
      ar: 'حسب \u2066ISCN\u2069 يوضع الذراع \u2066p\u2069 للأعلى، و\u2066Y\u2069 بلا سواتل بخلاف \u206613–15\u2069 و\u206621–22\u2069؛ لاحظ أن حالة الأنثى \u206647,XX,+21\u2069 مقابل المرجع الذكري \u206647,XY,+21\u2069.',
      en: 'Under ISCN rules the short p-arm faces up, Y lacks satellites unlike 13–15 & 21–22, and female Layan is 47,XX,+21 (male reference 47,XY,+21).',
    },
  },
  'full-patient-diagnostic-journey': {
    id: 'full-patient-diagnostic-journey',
    title: {
      ar: 'رحلة التشخيص الطبي المتكاملة',
      en: 'Full Patient Diagnostic Journey',
    },
    objective: {
      ar: 'إجراء سحب \u2066CLSI\u2069 ثلاثي الأنابيب، ثم إكمال غرف \u2066ELISA\u2069 و\u2066PCR/Gel\u2069 و\u2066Karyotyping\u2069 وصولاً إلى القرار السريري الموحّد.',
      en: 'Execute a single CLSI 3-tube draw, complete ELISA, PCR/Gel, and Karyotyping rooms, and submit the unified clinical decision.',
    },
    steps: [
      {
        icon: 'drag',
        ar: 'اسحب الأنابيب الثلاثة بترتيب \u2066CLSI\u2069: \u2066SST\u2069 ثم \u2066Heparin\u2069 ثم \u2066EDTA\u2069 وتأكد من توزيعها على الغرف.',
        en: 'Draw all 3 tubes in CLSI order (SST → Heparin → EDTA) and verify each room assignment.',
      },
      {
        icon: 'pipette',
        ar: 'أكمل غرفة \u20661. ELISA\u2069 باستخدام أنبوب \u2066SST\u2069 لقراءة \u2066OD₄₅₀\u2069 ونسبة \u2066S/CO\u2069.',
        en: 'Complete Room 1 (ELISA) using the Yellow SST tube to measure OD₄₅₀ and S/CO.',
      },
      {
        icon: 'gauge',
        ar: 'أكمل غرفة \u20662. PCR/Gel\u2069 بأنبوب \u2066EDTA\u2069 لقراءة \u2066A₂₆₀/A₂₈₀\u2069 وأحجام الحزم \u2066bp\u2069.',
        en: 'Complete Room 2 (PCR/Gel) with Purple EDTA for A₂₆₀/A₂₈₀ and bp band sizing.',
      },
      {
        icon: 'microscope',
        ar: 'أكمل غرفة \u20663. Karyotyping\u2069 بأنبوب \u2066Heparin\u2069 ثم أصدر التقرير الموحّد النهائي.',
        en: 'Complete Room 3 (Karyotyping) with Green Heparin, then submit the unified report.',
      },
    ],
    controls: [
      { id: 'drag-drop', ar: 'سحب الأنابيب والأدوات عبر 3 غرف', en: 'Drag Tubes & Tools Across 3 Rooms' },
      { id: 'tap-equip', ar: 'التنقل عبر شريط مسار المريض', en: 'Navigate via Top Journey Breadcrumb' },
    ],
    labTip: {
      ar: 'وفق \u2066CLSI GP41\u2069 يُسحب \u2066SST → Heparin → EDTA\u2069 (بعد قوارير مزارع الدم والسترات الأزرق إن طُلبا)؛ وأي خطأ ينتقل فعلياً للغرفة المتأثرة.',
      en: 'Under CLSI GP41, SST → Heparin → EDTA follow blood-culture bottles & light-blue citrate tubes when ordered; any error propagates into the affected room.',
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
  'pcr-gel-electrophoresis': 'clinical-pcr-electrophoresis',
  'instrument-pcr-cycler': 'clinical-pcr-electrophoresis',
  'usp-dissolution-paddle': 'usp-dissolution-paddle',
  'acid-base-titration': 'acid-base-titration',
  'uv-vis-calibration-curve': 'uv-vis-calibration-curve',
  'physics-uv-vis-optics': 'uv-vis-calibration-curve',
  'standard-solution-dilution': 'standard-solution-dilution',
  'calorimetry-thermochemistry': 'calorimetry-thermochemistry',
  'iodine-clock-kinetics': 'iodine-clock-kinetics',
  'equilibrium-ksp-qualitative': 'equilibrium-ksp-qualitative',
  'redox-titration': 'redox-titration',
  'uv-vis-beer-lambert': 'uv-vis-beer-lambert',
  'biomolecules-qualitative-tests': 'biomolecules-qualitative-tests',
  'bradford-protein-assay': 'bradford-protein-assay',
  'tlc-rf-chromatography': 'tlc-rf-chromatography',
  'aspirin-synthesis-lab': 'aspirin-synthesis-lab',
  'plasmid-genetic-circuits': 'plasmid-genetic-circuits',
  'enzyme-engineering-lab': 'enzyme-engineering-lab',
  'distillation-lle': 'distillation-lle',
  'rapid-biochem-id': 'rapid-biochem-id',
  'imvic-tsi-id': 'imvic-tsi-id',
  'ziehl-neelsen-afb': 'ziehl-neelsen-afb',
  'kirby-bauer-ast': 'kirby-bauer-ast',
  'urine-culture-cled': 'urine-culture-cled',
  'mic-broth-microdilution': 'mic-broth-microdilution',
  'lal-gel-clot': 'lal-gel-clot',
  'sterility-membrane-filtration': 'sterility-membrane-filtration',
  'water-membrane-filtration': 'water-membrane-filtration',
  'usp81-well-diffusion': 'usp81-well-diffusion',
  'growth-promotion-test': 'growth-promotion-test',
  'antimicrobial-effectiveness-test': 'antimicrobial-effectiveness-test',
  'cleanroom-em-usp1116': 'cleanroom-em-usp1116',
  'disinfectant-efficacy-en1276': 'disinfectant-efficacy-en1276',
  'food-plate-count': 'food-plate-count',
  'mpn-coliform-detection': 'mpn-coliform-detection',
  'surface-hygiene-swabbing': 'surface-hygiene-swabbing',
  'salmonella-detection': 'salmonella-detection',
  'cosmetics-iso11930-challenge': 'cosmetics-iso11930-challenge',
  'cosmetics-iso21149-enumeration': 'cosmetics-iso21149-enumeration',
  'bod5-water-demand': 'bod5-water-demand',
  'legionella-iso11731': 'legionella-iso11731',
  'sandwich-elisa': 'clinical-elisa-diagnostics',
  'medical-elisa-hormone': 'clinical-elisa-diagnostics',
  'clinical-elisa-diagnostics': 'clinical-elisa-diagnostics',
  'clinical-pcr-electrophoresis': 'clinical-pcr-electrophoresis',
  'clinical-karyotyping-cytogenetics': 'clinical-karyotyping-cytogenetics',
  'full-patient-diagnostic-journey': 'full-patient-diagnostic-journey',
  'anatomy-cardiac-ecg': 'anatomy-cardiac-ecg',
  // Playable instrument simulator IDs
  generic_hplc: 'chem-hplc-paracetamol-assay',
  generic_magnetic_stirrer: 'chem-mobile-phase-prep',
  generic_biological_microscope: 'micro-gram-stain',
  generic_pcr_thermal_cycler: 'clinical-pcr-electrophoresis',
  generic_electrophoresis_system: 'clinical-pcr-electrophoresis',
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
      raw
        .map((item) => (typeof item === 'string' ? GUIDE_ALIAS_MAP[item] ?? item : null))
        .filter(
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

import {
  getSafeLocalStorage,
  safeStorageGetJson,
  safeStorageSetJson,
} from '../utils/safeStorage';
import type { StorageLike } from '../engine/welcomeSplashState';

export type SpotlightTourId =
  | 'micro-isolation-identification'
  | 'micro-gram-stain'
  | 'bio-mitosis-microscopy'
  | 'chem-mobile-phase-prep'
  | 'chem-hplc-paracetamol-assay'
  | 'pcr-gel-electrophoresis'
  | 'usp-dissolution-paddle'
  | 'acid-base-titration'
  | 'uv-vis-calibration-curve'
  | 'lal-gel-clot'
  | 'sterility-membrane-filtration'
  | 'water-membrane-filtration'
  | 'sandwich-elisa'
  | 'rapid-biochem-id'
  | 'food-plate-count'
  | 'kirby-bauer-ast'
  | 'usp81-well-diffusion'
  | 'imvic-tsi-id'
  | 'ziehl-neelsen-afb'
  | 'growth-promotion-test'
  | 'antimicrobial-effectiveness-test'
  | 'mpn-coliform-detection'
  | 'surface-hygiene-swabbing'
  | 'salmonella-detection'
  | 'urine-culture-cled'
  | 'mic-broth-microdilution'
  | 'cosmetics-iso11930-challenge'
  | 'cleanroom-em-usp1116'
  | 'cosmetics-iso21149-enumeration'
  | 'bod5-water-demand'
  | 'disinfectant-efficacy-en1276'
  | 'legionella-iso11731'
  | 'standard-solution-dilution'
  | 'calorimetry-thermochemistry'
  | 'iodine-clock-kinetics'
  | 'equilibrium-ksp-qualitative'
  | 'redox-titration'
  | 'anatomy-cardiac-ecg';

export interface SpotlightStep {
  id: string;
  /** Matches `data-tour="<target>"` on the live bench element */
  target: string;
  title: { ar: string; en: string };
  instruction: { ar: string; en: string };
}

export interface SpotlightTourDefinition {
  id: SpotlightTourId;
  steps: readonly SpotlightStep[];
}

export const SPOTLIGHT_TOURS: Readonly<
  Record<SpotlightTourId, SpotlightTourDefinition>
> = {
  'uv-vis-calibration-curve': {
    id: 'uv-vis-calibration-curve',
    steps: [
      {
        id: 'uvvis-wavelength',
        target: 'uvvis-wavelength',
        title: {
          ar: '1. اضبط الطول الموجي λmax',
          en: '1. Set Wavelength λmax',
        },
        instruction: {
          ar: 'استخدم أسهم ▲ / ▼ لضبط المطياف على 243 nm لذروة امتصاص الباراسيتامول.',
          en: 'Use ▲ / ▼ controls to tune the spectrophotometer to 243 nm (Paracetamol peak).',
        },
      },
      {
        id: 'uvvis-dock',
        target: 'uvvis-dock',
        title: {
          ar: '2. امسح الكيوفيت واسحبها',
          en: '2. Wipe & Drag Cuvettes',
        },
        instruction: {
          ar: 'اسحب ورق العدسات لمسح بصمات الكيوفيت، ثم اسحب Blank أو القياسيات إلى الحجرة.',
          en: 'Drag Lens Tissue to wipe smudges, then drag Blank or Standards into the slot.',
        },
      },
      {
        id: 'uvvis-chamber',
        target: 'uvvis-chamber',
        title: {
          ar: '3. أغلق الغطاء وصفّر وقِس',
          en: '3. Close Lid, Zero & Read',
        },
        instruction: {
          ar: 'أغلق الغطاء المعتم لتجنب الضوء الشارد، ثم انقر ZERO / BLANK وREAD.',
          en: 'Close the dark lid to block stray light, then tap ZERO / BLANK and READ.',
        },
      },
      {
        id: 'uvvis-labpad',
        target: 'labpad-trigger',
        title: {
          ar: '4. مرجع LabPad ومنحنى المعايرة',
          en: '4. LabPad & Beer-Lambert Data',
        },
        instruction: {
          ar: 'افتح LabPad في أي وقت لمراجعة قانون بير-لامبرت، معيار R²، وجدول القراءات.',
          en: 'Open LabPad anytime for Beer-Lambert Law, R² criteria, and your live data table.',
        },
      },
    ],
  },

  'bio-mitosis-microscopy': {
    id: 'bio-mitosis-microscopy',
    steps: [
      {
        id: 'mitosis-specimen',
        target: 'mitosis-specimen-bar',
        title: {
          ar: '1. اختر العينة البيولوجية',
          en: '1. Choose Specimen',
        },
        instruction: {
          ar: 'اختر قمة جذر البصل أو أريمة الوايت فيش أو جذر الفول لبدء تحضير الشريحة.',
          en: 'Switch between Onion Root Tip, Whitefish Blastula, or Broad Bean Root Tip.',
        },
      },
      {
        id: 'mitosis-workspace',
        target: 'mitosis-stage',
        title: {
          ar: '2. منطقة تحضير الشريحة والمجهر',
          en: '2. Slide Prep & 3D Stage',
        },
        instruction: {
          ar: 'اقطع أول 1–2 مم من الميريستيم هنا ثم اضغط مطولاً للسحق الأحادي الطبقة.',
          en: 'Slice the 1–2 mm apical meristem here, then press-and-hold to form a monolayer.',
        },
      },
      {
        id: 'mitosis-dock',
        target: 'mitosis-tool-dock',
        title: {
          ar: '3. أدوات السحق والصبغ',
          en: '3. Preparation & Stain Dock',
        },
        instruction: {
          ar: 'اسحب المشرط، 1M HCl، الشطف، الصبغة، والغطاء بزاوية 45° بالترتيب.',
          en: 'Drag the Scalpel, 1M HCl, Water Rinse, Stain, and 45° Coverslip in sequence.',
        },
      },
      {
        id: 'mitosis-labpad',
        target: 'labpad-trigger',
        title: {
          ar: '4. مرجع LabPad والأطوار',
          en: '4. LabPad & Phase Reference',
        },
        instruction: {
          ar: 'افتح LabPad لمراجعة قائمة الخطوات ومعادلة المؤشر الانقسامي MI.',
          en: 'Open LabPad to inspect your protocol checklist and Mitotic Index formula.',
        },
      },
    ],
  },

  'micro-isolation-identification': {
    id: 'micro-isolation-identification',
    steps: [
      {
        id: 'micro-workflow',
        target: 'micro-workflow-bar',
        title: {
          ar: '1. اختر نوع العينة والوسط',
          en: '1. Select Workflow & Agar',
        },
        instruction: {
          ar: 'بدّل بين العزل البكتيري أو الفطري وتحقق من أوساط الآغار المناسبة للبروتوكول.',
          en: 'Switch between bacterial or fungal workflows and check the target agar media.',
        },
      },
      {
        id: 'micro-zone',
        target: 'micro-working-zone',
        title: {
          ar: '2. منطقة طبق الآغار المركزية',
          en: '2. Center Streak Plate Zone',
        },
        instruction: {
          ar: 'ضع طبق الآغار هنا وخطّط الأرباع الأربعة (Q1 ← Q4) بتقنية التخطيط الرباعي.',
          en: 'Place the agar plate here and streak Quadrants 1 through 4 cleanly.',
        },
      },
      {
        id: 'micro-tools',
        target: 'micro-bunsen-loop',
        title: {
          ar: '3. الموقد والعروة المعقّمة',
          en: '3. Burner & Inoculating Loop',
        },
        instruction: {
          ar: 'أشعل الموقد وعقّم العروة حتى الاحمرار ثم برّدها بين كل ربع وآخر.',
          en: 'Light the burner, flame the loop red-hot, and let it cool between quadrants.',
        },
      },
      {
        id: 'micro-hint',
        target: 'micro-hint-trigger',
        title: {
          ar: '4. زر التلميح السريع',
          en: '4. Quick Hint Control',
        },
        instruction: {
          ar: 'انقر هنا عند الحاجة لمعرفة الخطوة التالية أو التحقق من إرشادات التعقيم.',
          en: 'Tap here anytime for an aseptic protocol hint on your next bench step.',
        },
      },
    ],
  },

  'micro-gram-stain': {
    id: 'micro-gram-stain',
    steps: [
      {
        id: 'scope-stage',
        target: 'scope-3d-stage',
        title: {
          ar: '1. المجهر الضوئي ثلاثي الأبعاد',
          en: '1. 3D Optical Microscope',
        },
        instruction: {
          ar: 'انقر مباشرة على أجزاء المجهر (المفتاح، القرص، الضابط الكبير والدقيق) للتحكم.',
          en: 'Tap 3D microscope parts directly (power, nosepiece, coarse & fine focus) to operate.',
        },
      },
      {
        id: 'scope-dock',
        target: 'scope-bottom-dock',
        title: {
          ar: '2. شريط الأدوات والصبغ',
          en: '2. Staining & Slide Dock',
        },
        instruction: {
          ar: 'ابدأ بطاولة صبغ غرام/LPCB، أو اسحب ورق العدسات والشريحة وزيت الغمر من هنا.',
          en: 'Open Gram/LPCB Staining, or drag Lens Paper, Slide, and Immersion Oil from here.',
        },
      },
      {
        id: 'scope-ocular',
        target: 'scope-ocular-btn',
        title: {
          ar: '3. تكبير العدسة العينية',
          en: '3. Expand Ocular View',
        },
        instruction: {
          ar: 'انقر هنا لفحص الحقل المجهري بدقة عالية بعد ضبط البؤرة والإضاءة.',
          en: 'Tap here to inspect the live eyepiece field once focus and illumination are set.',
        },
      },
      {
        id: 'scope-labpad',
        target: 'labpad-trigger',
        title: {
          ar: '4. مرجع LabPad المجهري',
          en: '4. Microscopy LabPad',
        },
        instruction: {
          ar: 'افتح LabPad لمتابعة خطوات الفحص المجهري ومفتاح تمييز الأشكال الخلوية.',
          en: 'Open LabPad for your microscopy checklist and cellular morphology guide.',
        },
      },
    ],
  },

  'chem-mobile-phase-prep': {
    id: 'chem-mobile-phase-prep',
    steps: [
      {
        id: 'mp-nozzles',
        target: 'mp-nozzle-rack',
        title: {
          ar: '1. صنابير المذيبات والمحاليل',
          en: '1. Solvent & Buffer Nozzles',
        },
        instruction: {
          ar: 'اضغط مطولاً على الصنابير لإضافة المحلول المنظم والماء والمذيب العضوي بدقة.',
          en: 'Press and hold nozzles to dispense buffer, water, and organic solvent accurately.',
        },
      },
      {
        id: 'mp-stirrer',
        target: 'mp-stirrer-hero',
        title: {
          ar: '2. الدورق ومحرك التقليب المغناطيسي',
          en: '2. Beaker & Magnetic Stirrer',
        },
        instruction: {
          ar: 'ألقِ القضيب المغناطيسي داخل الدورق واضبط سرعة التقليب RPM حتى التجانس.',
          en: 'Drop the stir bar into the beaker and adjust stirrer RPM until fully mixed.',
        },
      },
      {
        id: 'mp-ph',
        target: 'mp-ph-meter',
        title: {
          ar: '3. مقياس الحموضة pH والقطب',
          en: '3. Digital pH Meter & Probe',
        },
        instruction: {
          ar: 'اسحب قطب pH داخل الدورق لمراقبة الحموضة وضبطها ضمن النطاق المستهدف.',
          en: 'Drag the pH electrode into the beaker to monitor and hit the target pH window.',
        },
      },
      {
        id: 'mp-labpad',
        target: 'labpad-trigger',
        title: {
          ar: '4. مرجع LabPad للطور المتحرك',
          en: '4. Mobile Phase LabPad',
        },
        instruction: {
          ar: 'افتح LabPad لمراجعة النسب المطلوبة وقيمة pH المستهدفة في أي وقت.',
          en: 'Open LabPad anytime to check exact solvent ratios and target pH limits.',
        },
      },
    ],
  },

  'chem-hplc-paracetamol-assay': {
    id: 'chem-hplc-paracetamol-assay',
    steps: [
      {
        id: 'hplc-stage',
        target: 'hplc-3d-stage',
        title: {
          ar: '1. محطة HPLC ثلاثية الأبعاد',
          en: '1. 3D HPLC Lab Bench',
        },
        instruction: {
          ar: 'انقر مباشرة على الميزان أو وحدة الترشيح أو جهاز HPLC للتفاعل المباشر.',
          en: 'Click directly on the balance, syringe filter, or 3D HPLC system to operate.',
        },
      },
      {
        id: 'hplc-dock',
        target: 'hplc-station-dock',
        title: {
          ar: '2. شريط التنقل بين المحطات',
          en: '2. Station Camera Dock',
        },
        instruction: {
          ar: 'تنقّل بسلاسة بين الوزن، الترشيح عبر 0.45 µm، ثم الحقن والكروماتوغرام.',
          en: 'Switch smoothly between Weighing, 0.45 µm Filtration, and HPLC Injection.',
        },
      },
      {
        id: 'hplc-labpad',
        target: 'labpad-trigger',
        title: {
          ar: '3. مرجع LabPad والكروماتوغرام',
          en: '3. LabPad & Assay Data',
        },
        instruction: {
          ar: 'افتح LabPad لمتابعة قائمة المهام، شروط الفصل، ونتائج المعايرة الكميّة.',
          en: 'Open LabPad to inspect mission steps, chromatographic parameters, and assay data.',
        },
      },
    ],
  },

  'pcr-gel-electrophoresis': {
    id: 'pcr-gel-electrophoresis',
    steps: [
      {
        id: 'pcr-stage',
        target: 'pcr-hero-stage',
        title: {
          ar: '1. طاولة الماصة الدقيقة وPCR',
          en: '1. Micropipette & PCR Bench',
        },
        instruction: {
          ar: 'ركّب رأس ماصة معقّم، اسحب الكواشف داخل أنبوب PCR، ولا تنسَ طرد الرأس بعد كل كاشف.',
          en: 'Mount a sterile tip, dispense reagents into the PCR tube, and eject tips between reagents.',
        },
      },
      {
        id: 'pcr-nav',
        target: 'pcr-stage-nav',
        title: {
          ar: '2. شريط المراحل الثلاث',
          en: '2. 3-Stage Workflow Bar',
        },
        instruction: {
          ar: 'انتقل بالترتيب من تحضير الخليط إلى جهاز التدوير الحراري ثم هلام الآغاروز.',
          en: 'Advance in order from Master Mix Setup to Thermal Cycler and Agarose Gel.',
        },
      },
      {
        id: 'pcr-labpad',
        target: 'labpad-trigger',
        title: {
          ar: '3. مرجع LabPad الجزيئي',
          en: '3. Molecular LabPad',
        },
        instruction: {
          ar: 'افتح LabPad لمراجعة أحجام الكواشف ودرجات الحرارة وسلم الـ DNA القياسي.',
          en: 'Open LabPad for reagent volumes, cycling temperatures, and DNA ladder reference.',
        },
      },
    ],
  },

  'usp-dissolution-paddle': {
    id: 'usp-dissolution-paddle',
    steps: [
      {
        id: 'diss-stage',
        target: 'diss-hero-stage',
        title: {
          ar: '1. جهاز الذوبان بالمجداف USP <711>',
          en: '1. USP <711> Paddle Bath',
        },
        instruction: {
          ar: 'اضبط الحرارة على 37.0 °C والسرعة 50 RPM ثم أسقط القرص الدوائي لبدء الذوبان.',
          en: 'Set bath temperature to 37.0 °C and 50 RPM, then drop the tablet to start.',
        },
      },
      {
        id: 'diss-nav',
        target: 'diss-stage-nav',
        title: {
          ar: '2. مراحل الذوبان والسحب والتحليل',
          en: '2. Setup, Sampling & Analysis',
        },
        instruction: {
          ar: 'تنقّل بين تشغيل الحمام المائي، سحب وترشيح العينات، والتحليل الطيفي الكمي.',
          en: 'Move across Bath Setup, Filtered Sampling, and Quantitative Analytical Assay.',
        },
      },
      {
        id: 'diss-labpad',
        target: 'labpad-trigger',
        title: {
          ar: '3. مرجع LabPad الدوائي',
          en: '3. Pharmacopeia LabPad',
        },
        instruction: {
          ar: 'افتح LabPad لمراجعة معيار القبول (Q ≥ 80% عند 30 دقيقة) وجدول العينات.',
          en: 'Open LabPad to review the Q ≥ 80% (30 min) acceptance threshold and sample log.',
        },
      },
    ],
  },

  'acid-base-titration': {
    id: 'acid-base-titration',
    steps: [
      {
        id: 'titration-mode',
        target: 'titration-mode-bar',
        title: {
          ar: '1. اختر اتجاه المعايرة والكاشف',
          en: '1. Direction & Indicator',
        },
        instruction: {
          ar: 'حدّد نوع المعايرة وأضف قطرات الكاشف اللوني المناسب قبل فتح السحاحة.',
          en: 'Choose titration mode and add indicator drops before opening the burette.',
        },
      },
      {
        id: 'titration-flask',
        target: 'titration-flask-hero',
        title: {
          ar: '2. الدورق المخروطي ومنحنى pH',
          en: '2. Flask & Live Endpoint',
        },
        instruction: {
          ar: 'راقب تحول لون الكاشف ورجّ الدورق لدمج اللون عند الاقتراب من نقطة التكافؤ.',
          en: 'Watch indicator color shifts and swirl the flask near the equivalence point.',
        },
      },
      {
        id: 'titration-controls',
        target: 'titration-burette-controls',
        title: {
          ar: '3. تحكم صمام السحاحة',
          en: '3. Precision Burette Valve',
        },
        instruction: {
          ar: 'ابدأ بالتدفق السريع ثم انتقل للتنقيط قطرة بقطرة لتجنب تجاوز نقطة النهاية.',
          en: 'Start with fast stream, then switch to drop-by-drop dosing to avoid overshoot.',
        },
      },
      {
        id: 'titration-labpad',
        target: 'labpad-trigger',
        title: {
          ar: '4. مرجع LabPad وحساب المولارية',
          en: '4. LabPad & Molarity Data',
        },
        instruction: {
          ar: 'افتح LabPad لمراجعة معادلة المعايرة ومنحنى pH الكامل.',
          en: 'Open LabPad to inspect titration stoichiometry and your live pH curve.',
        },
      },
    ],
  },

  'lal-gel-clot': {
    id: 'lal-gel-clot',
    steps: [
      {
        id: 'lal-pipette',
        target: 'lal-pipette-dock',
        title: {
          ar: '1. الماصة الدقيقة والأطراف المعقّمة',
          en: '1. Micropipette & Pyrogen-Free Tips',
        },
        instruction: {
          ar: 'اسحب الماصة الدقيقة من هنا لالتقاط طرف معقّم خالٍ من البيروجينات.',
          en: 'Drag the micropipette here to attach a sterile pyrogen-free tip.',
        },
      },
      {
        id: 'lal-tubes',
        target: 'lal-tube-rack',
        title: {
          ar: '2. حامل أنابيب اختبار LAL',
          en: '2. LAL Assay Tube Rack',
        },
        instruction: {
          ar: 'أضف كاشف LAL والعينة والضوابط الموجبة والسالبة (NPC/PPC) داخل الأنابيب.',
          en: 'Dispense LAL reagent, sample, and negative/positive controls into the tubes.',
        },
      },
      {
        id: 'lal-bath',
        target: 'lal-water-bath',
        title: {
          ar: '3. الحضن عند 37 °C واختبار القلب 180°',
          en: '3. 37 °C Incubation & 180° Inversion',
        },
        instruction: {
          ar: 'احضن الأنابيب 60 دقيقة دون اهتزاز ثم اقلبها 180° لقراءة تشكل الجلطة.',
          en: 'Incubate undisturbed for 60 min at 37 °C, then invert 180° to read gel-clot.',
        },
      },
      {
        id: 'lal-labpad',
        target: 'labpad-trigger',
        title: {
          ar: '4. مرجع LabPad ومعايير USP <85>',
          en: '4. LabPad & USP <85> Criteria',
        },
        instruction: {
          ar: 'افتح LabPad لمراجعة حساسية الكاشف λ وصلاحية الضوابط.',
          en: 'Open LabPad to review reagent sensitivity λ and control validity rules.',
        },
      },
    ],
  },

  'sterility-membrane-filtration': {
    id: 'sterility-membrane-filtration',
    steps: [
      {
        id: 'sterility-filtration',
        target: 'sterility-filtration-dock',
        title: {
          ar: '1. التعقيم والترشيح وشطف Fluid A',
          en: '1. Disinfect, Filter & Rinse',
        },
        instruction: {
          ar: 'استخدم 70% IPA على القارورة ثم اسكب العينة وشغّل مضخة التفريغ، ولا تنسَ شطف Fluid A.',
          en: 'Swab the vial with 70% IPA, pour sample & run vacuum, then perform the Fluid A neutralizing rinse.',
        },
      },
      {
        id: 'sterility-cutting',
        target: 'sterility-cutting-stage',
        title: {
          ar: '2. شطر غشاء 0.45 µm وتلقيح الأوساط',
          en: '2. Bisect Membrane & Inoculate',
        },
        instruction: {
          ar: 'ارفع الغشاء بالملقط المعقّم، اشطره بالمقص إلى نصفين، ولقّح وسطي FTM (30–35 °C) وTSB (20–25 °C).',
          en: 'Lift the membrane with sterile forceps, bisect with scissors, and inoculate FTM (30–35 °C) & TSB (20–25 °C).',
        },
      },
      {
        id: 'sterility-inspection',
        target: 'sterility-inspection-card',
        title: {
          ar: '3. الفحص البصري بعد 14 يوماً',
          en: '3. 14-Day Contrast Card Inspection',
        },
        instruction: {
          ar: 'أمل أنابيب FTM وTSB والشاهد السالب أمام اللوحة السوداء والبيضاء لرصد أي عكارة أو قشرة.',
          en: 'Tilt FTM, TSB, and Negative Control against the black/white card to detect turbidity or pellicles.',
        },
      },
      {
        id: 'sterility-labpad',
        target: 'labpad-trigger',
        title: {
          ar: '4. مرجع LabPad ومعايير USP <71>',
          en: '4. LabPad & USP <71> Criteria',
        },
        instruction: {
          ar: 'افتح LabPad في أي وقت لمراجعة متطلبات USP <71> ودرجات الحضن وسجل الدفعة.',
          en: 'Open LabPad anytime to review USP <71> criteria, incubation specs, and your live batch log.',
        },
      },
    ],
  },

  'water-membrane-filtration': {
    id: 'water-membrane-filtration',
    steps: [
      {
        id: 'water-filtration-dock',
        target: 'water-filtration-dock',
        title: {
          ar: '1. تعقيم القمع وسكب 100 mL WFI',
          en: '1. Sanitize Funnel & Pour 100 mL WFI',
        },
        instruction: {
          ar: 'عقّم حافة القمع أولاً، ثم اضغط مطولاً على زر قارورة WFI لسكب 100 mL داخل القمع المدرّج.',
          en: 'Sanitize the funnel rim first, then press and hold the WFI bottle button to pour 100 mL smoothly.',
        },
      },
      {
        id: 'water-vacuum-pump',
        target: 'water-vacuum-pump',
        title: {
          ar: '2. تشغيل وإطفاء مضخة التفريغ بأمان',
          en: '2. Vacuum Pump ON & Safety OFF',
        },
        instruction: {
          ar: 'شغّل مضخة التفريغ لترشيح العينة عبر 0.45 µm، وتذكّر إطفاءها قبل فتح مشبك القمع!',
          en: 'Turn the vacuum pump ON to filter through 0.45 µm, and switch it OFF before opening the funnel clamp!',
        },
      },
      {
        id: 'water-transfer-stage',
        target: 'water-transfer-stage',
        title: {
          ar: '3. الدحرجة بلا فقاعات على R2A وعدّ الشبكة',
          en: '3. Bubble-Free R2A Roll & Grid Count',
        },
        instruction: {
          ar: 'انقل الغشاء بملقط مسطّح ودحرجه بنعومة على R2A (حضن 5 أيام عند 30–35 °C) ثم عدّ المستعمرات.',
          en: 'Roll the gridded membrane smoothly onto R2A agar, incubate 5 days at 30–35 °C, then tap colonies to count.',
        },
      },
      {
        id: 'water-labpad',
        target: 'labpad-trigger',
        title: {
          ar: '4. مرجع LabPad وحدود USP <1231>',
          en: '4. LabPad & USP <1231> Limits',
        },
        instruction: {
          ar: 'افتح LabPad لمراجعة حدود PW و WFI (≤ 10 CFU / 100 mL) ونظرية وسط R2A وسجل العينة.',
          en: 'Open LabPad anytime for PW & WFI action limits (≤ 10 CFU / 100 mL), R2A theory, and your batch log.',
        },
      },
    ],
  },

  'sandwich-elisa': {
    id: 'sandwich-elisa',
    steps: [
      {
        id: 'elisa-strip-hero',
        target: 'elisa-strip-hero',
        title: {
          ar: '1. شريط الميكروبليت رباعي الآبار',
          en: '1. 4-Well Pre-Coated Microplate Strip',
        },
        instruction: {
          ar: 'وزّع 100 µL من الشاهد السالب NC والموجب PC وعينة المريض S، ثم أضف HRP واحضن عند 37 °C.',
          en: 'Dispense 100 µL of NC, PC, and Patient Sample (S), add HRP conjugate, and incubate at 37 °C.',
        },
      },
      {
        id: 'elisa-pipette-dock',
        target: 'elisa-pipette-dock',
        title: {
          ar: '2. تبديل الأطراف المعقّمة والغسيل 3×',
          en: '2. Fresh Sterile Tips & 3× Plate Wash',
        },
        instruction: {
          ar: 'اطرد الطرف وركّب طرفاً جديداً لكل كاشف لمنع التلوث المتبادل، ثم نفّذ 3 دورات غسيل كاملة.',
          en: 'Eject and mount a fresh tip between reagents to prevent cross-contamination, then wash 3 cycles.',
        },
      },
      {
        id: 'elisa-color-stage',
        target: 'elisa-color-stage',
        title: {
          ar: '3. ركيزة TMB ومحلول الإيقاف H₂SO₄',
          en: '3. TMB Colorimetry & H₂SO₄ Stop',
        },
        instruction: {
          ar: 'أضف TMB واحضن في الظلام (شفاف ← أزرق)، ثم أوقف التفاعل بـ 1M H₂SO₄ (تحوّل فوري ← أصفر).',
          en: 'Dispense TMB for dark incubation (clear → blue), then stop with 1M H₂SO₄ (instant blue → yellow).',
        },
      },
      {
        id: 'elisa-labpad',
        target: 'labpad-trigger',
        title: {
          ar: '4. مرجع LabPad ومعادلة Cut-Off',
          en: '4. LabPad & 450 nm Cut-Off Formula',
        },
        instruction: {
          ar: 'افتح LabPad لمراجعة مبدأ الإليزا الشطيري ومعادلة العتبة (NC + 0.15) وسجل الآبار.',
          en: 'Open LabPad anytime for Sandwich ELISA theory, Cut-Off = NC + 0.15, and your well log.',
        },
      },
    ],
  },

  'rapid-biochem-id': {
    id: 'rapid-biochem-id',
    steps: [
      {
        id: 'biochem-stage',
        target: 'biochem-stage',
        title: {
          ar: '1. منضدة العزلة المجهولة والاختبار الحيّ',
          en: '1. Unknown Isolate & Live Reaction Bench',
        },
        instruction: {
          ar: 'التقط مستعمرة من طبق العزلة المجهولة، نفّذ تفاعل كل اختبار مباشرة، ولاحظ الفوران أو اللون البنفسجي أو التكتّل الحبيبي.',
          en: 'Pick a colony from the unknown isolate dish, execute each enzyme reaction live, and watch for bubbles, indigo color, or clumping.',
        },
      },
      {
        id: 'biochem-tools',
        target: 'biochem-tools',
        title: {
          ar: '2. شريط الأدوات المعقّمة وتسجيل النتيجة',
          en: '2. Sterile Tool Dock & Result Recording',
        },
        instruction: {
          ar: 'اختر العود الخشبي أو العروة البلاستيكية (تجنّب عروة النيكروم المعدنية في الأوكسيداز!) ثم سجّل إيجابي (+) أو سلبي (−).',
          en: 'Equip the sterile stick or plastic loop (never use metal wire on Oxidase!), then record Positive (+) or Negative (−).',
        },
      },
      {
        id: 'biochem-tabs',
        target: 'biochem-tabs',
        title: {
          ar: '3. شريط التنقل بين الاختبارات الثلاثة والتشخيص',
          en: '3. 4-Step Test & Identification Bar',
        },
        instruction: {
          ar: 'أكمل الكاتالاز ثم الأوكسيداز ثم الكوأغيولاز الشرائحي، وانتقل بعدها للخطوة الرابعة لتشخيص الكائن الدقيق.',
          en: 'Complete Catalase, Oxidase, and Slide Coagulase in sequence, then open Step 4 to identify the organism.',
        },
      },
      {
        id: 'biochem-labpad',
        target: 'labpad-trigger',
        title: {
          ar: '4. مرجع LabPad وجدول التشخيص',
          en: '4. LabPad & Bacterial ID Matrix',
        },
        instruction: {
          ar: 'افتح LabPad في أي وقت لمراجعة المبادئ الكيميائية الحيوية وجدول التشخيص السريع (CLSI M35-A2).',
          en: 'Open LabPad anytime to inspect biochemical theory and the CLSI M35-A2 bacterial identification matrix.',
        },
      },
    ],
  },

  'food-plate-count': {
    id: 'food-plate-count',
    steps: [
      {
        id: 'food-stage',
        target: 'food-stage',
        title: {
          ar: '1. منضدة التوزين والمجانس المجدافي',
          en: '1. Balance, Paddle Blender & Dilutions',
        },
        instruction: {
          ar: 'صفّر الميزان أولاً (TARE)، وزّن 25.0 g وأضف 225 mL BPW ثم أغلق قفل المجانس لبدء التجانس 60 ثانية.',
          en: 'Tare the balance first, weigh 25.0 g into 225 mL BPW, then close the paddle blender latch for 60s homogenization.',
        },
      },
      {
        id: 'food-tools',
        target: 'food-tools',
        title: {
          ar: '2. شريط الأدوات والتخفيفات العقيمة',
          en: '2. Tactile Dock & Fresh-Tip Hygiene',
        },
        instruction: {
          ar: 'نفّذ خطوات التوزين والتخفيفات العشرية من هنا؛ ولا تنسَ طرد الطرف المستعمل وتركيب طرف جديد لكل تخفيف!',
          en: 'Control weighing, serial dilutions, PCA pouring, and counting here—always eject and mount a fresh tip per dilution!',
        },
      },
      {
        id: 'food-tabs',
        target: 'food-tabs',
        title: {
          ar: '3. شريط المراحل الثلاث (ISO 4833-1)',
          en: '3. Three-Stage ISO 4833-1 Workflow',
        },
        instruction: {
          ar: 'تدرّج من تحضير المعلّق 10⁻¹ إلى التخفيفات والصب 10⁻⁴، ثم عدّ الطبق الصالح (30–300 CFU) وحساب CFU/g.',
          en: 'Progress from 10⁻¹ homogenization to 10⁻⁴ serial dilutions and PCA pour-plate, then count the valid 30–300 CFU plate.',
        },
      },
      {
        id: 'food-labpad',
        target: 'labpad-trigger',
        title: {
          ar: '4. مرجع LabPad ومعادلة CFU/g',
          en: '4. LabPad & CFU/g Reference',
        },
        instruction: {
          ar: 'افتح LabPad لمراجعة مبدأ ISO 6887 (1:10)، قاعدة 30–300 مستعمرة، ومعادلة حساب CFU/g وسجل الدُفعة.',
          en: 'Open LabPad anytime for ISO 6887 1:10 dilution theory, the 30–300 CFU rule, and the CFU/g calculation formula.',
        },
      },
    ],
  },

  'kirby-bauer-ast': {
    id: 'kirby-bauer-ast',
    steps: [
      {
        id: 'kirby-stage',
        target: 'kirby-stage',
        title: {
          ar: '1. تلقيح 0.5 McFarland والتخطيط بزاوية 60°',
          en: '1. 0.5 McFarland & 60° Lawn Streaking',
        },
        instruction: {
          ar: 'اسحب المسحة إلى أنبوب 0.5 McFarland، اعصرها على الجدار الداخلي، ثم خطّط MHA عبر 3 تمريرات مع تدوير الطبق 60°.',
          en: 'Drag the sterile swab into the 0.5 McFarland tube, squeeze against the inner wall, and streak MHA in 3 passes rotating 60°.',
        },
      },
      {
        id: 'kirby-discs',
        target: 'kirby-discs',
        title: {
          ar: '2. توزيع الأقراص (≥ 24 مم) والحضن 35 °C',
          en: '2. Disc Spacing (≥ 24 mm) & 35 °C Incubation',
        },
        instruction: {
          ar: 'التقط الأقراص الأربعة بالملقط المعقّم وضعها بتباعد ≥ 24 مم و ≥ 15 مم عن الحافة، ثبّتها بلطف، ثم اسحب الطبق للحاضنة.',
          en: 'Pick all 4 antibiotic discs with sterile forceps, place ≥ 24 mm apart and ≥ 15 mm from rim, press flat, and load into the 35 °C incubator.',
        },
      },
      {
        id: 'kirby-ruler',
        target: 'kirby-ruler',
        title: {
          ar: '3. قياس الهالات بالمسطرة وتصنيف S / I / R',
          en: '3. Millimeter Ruler & CLSI S / I / R Verdict',
        },
        instruction: {
          ar: 'اسحب المسطرة الشفافة وأدِرها عبر مركز كل قرص لقياس القطر بدقة (±1 مم)، ثم اختر التصنيف الصحيح (S / I / R).',
          en: 'Drag and rotate the translucent millimeter ruler across each disc center to read zone diameter (±1 mm), then select S / I / R.',
        },
      },
      {
        id: 'kirby-labpad',
        target: 'labpad-trigger',
        title: {
          ar: '4. مرجع LabPad وجدول CLSI M100',
          en: '4. LabPad & CLSI M100 Reference',
        },
        instruction: {
          ar: 'افتح LabPad في أي وقت لمراجعة معيار 0.5 McFarland، عمق وسط MHA (4 مم)، وجدول الحدود القاطعة CLSI M100.',
          en: 'Open LabPad anytime to review 0.5 McFarland turbidity, 4 mm MHA specs, and the CLSI M100 breakpoint table.',
        },
      },
    ],
  },

  'usp81-well-diffusion': {
    id: 'usp81-well-diffusion',
    steps: [
      {
        id: 'usp81-weigh',
        target: 'usp81-weigh',
        title: {
          ar: '1. الوزن التحليلي وتحضير المحلول الأم (400 µg/mL)',
          en: '1. Analytical Weighing & 400 µg/mL Stock',
        },
        instruction: {
          ar: 'ضع قارب الوزن على الميزان واضغط TARE، ثم زن 40.0 mg (±0.5 mg) بالملوق، انقلها للدورق 100 mL وأكمل بالممدّد الدستوري وحرّكه للإذابة.',
          en: 'Place the weighing boat on the balance, press TARE, weigh 40.0 mg (±0.5 mg) of Reference Standard, transfer to the 100 mL flask, bring to volume with USP buffer, and swirl to dissolve.',
        },
      },
      {
        id: 'usp81-dilute',
        target: 'usp81-dilute',
        title: {
          ar: '2. سلسلة التخفيفات القياسية 1:2 (S3 → S2 → S1)',
          en: '2. 1:2 Serial Dilution Series (S3 → S2 → S1)',
        },
        instruction: {
          ar: 'ثبّت طرفاً معقماً جديداً في كل خطوة: المحلول الأم ← S3 (40 µg/mL)، ثم S3 ← S2 (20 µg/mL)، ثم S2 ← S1 (10 µg/mL) دون إعادة استخدام الطرف.',
          en: 'Attach a fresh sterile tip per transfer: Stock → S3 (40 µg/mL), then 1:2 S3 → S2 (20 µg/mL) and S2 → S1 (10 µg/mL) to avoid carryover contamination.',
        },
      },
      {
        id: 'usp81-punch',
        target: 'usp81-punch',
        title: {
          ar: '3. حفر الآبار (Ø 8 مم) والملء والحضن (ATCC)',
          en: '3. Punch Ø 8 mm Wells, Fill & Incubate (ATCC)',
        },
        instruction: {
          ar: 'احفر 4 آبار بثاقب الفلين على طبق سلالة ATCC الملقّح، فرّغ السدادات، املأ 100 µL لكل بئر بأطراف جديدة، ثم اسحب الطبق إلى الحاضنة.',
          en: 'Cut 4 Ø 8 mm wells on the ATCC-seeded agar plate, discard plugs, pipette 100 µL of S1–S3 and U using fresh tips, then drag the plate into the incubator.',
        },
      },
      {
        id: 'usp81-labpad',
        target: 'labpad-trigger',
        title: {
          ar: '4. المسطرة والفعالية ومرجع LabPad لسلالات ATCC',
          en: '4. Ruler, Potency Curve & LabPad ATCC Reference',
        },
        instruction: {
          ar: 'قِس الهالات بالمسطرة الشفافة (±1 مم)، وافتح LabPad لمراجعة سلالات ATCC 12228 و ATCC 2601، أوساط 11 و 19، ومعادلات USP <81> (90.0%–115.0%).',
          en: 'Measure zones with the translucent ruler (±1 mm), and open LabPad anytime for ATCC 12228/2601 monographs, Medium No. 11/19 pH, and 90.0%–115.0% equations.',
        },
      },
    ],
  },

  'imvic-tsi-id': {
    id: 'imvic-tsi-id',
    steps: [
      {
        id: 'imvic-burner',
        target: 'imvic-burner',
        title: {
          ar: '1. موقد بنزن والتعقيم باللهب',
          en: '1. Bunsen Burner & Flame Sterilization',
        },
        instruction: {
          ar: 'أشعل موقد بنزن ومرّر العروة أو الإبرة في المخروط الأزرق حتى الاحمرار ثم اتركها تبرد في الهواء قبل لمس المستعمرة.',
          en: 'Ignite the Bunsen burner, flame the loop or needle red-hot in the blue inner cone, and cool briefly in air before picking a colony.',
        },
      },
      {
        id: 'imvic-isolate',
        target: 'imvic-isolate-plate',
        title: {
          ar: '2. طبق العزلة المجهولة والأدوات',
          en: '2. Unknown Isolate Plate & Tools',
        },
        instruction: {
          ar: 'استخدم العروة لتلقيح أنابيب المرق (Tryptone و MR و VP)، واستخدم الإبرة المستقيمة لسطح Citrate ولغرز ومسح TSI.',
          en: 'Use the Loop for liquid broths (Tryptone, MR, VP) and the Straight Needle for Citrate slant streaking and TSI stab-and-streak.',
        },
      },
      {
        id: 'imvic-rack',
        target: 'imvic-tube-rack',
        title: {
          ar: '3. حامل الأنابيب والحضن والكواشف',
          en: '3. 5-Tube Rack, Incubation & Reagents',
        },
        instruction: {
          ar: 'بعد تلقيح الأنابيب الخمسة اسحب الحامل إلى الحاضنة، ثم أضف Kovac’s و MR و Barritt’s A قبل B مع رجّ أنبوب VP.',
          en: 'After inoculating all 5 tubes, drag the rack to the incubator, then add Kovac’s, MR, and Barritt’s A before B with VP aeration.',
        },
      },
      {
        id: 'imvic-labpad',
        target: 'labpad-trigger',
        title: {
          ar: '4. جدول التفريق الدستوري في LabPad',
          en: '4. Compendial LabPad Matrix',
        },
        instruction: {
          ar: 'افتح LabPad لمراجعة جدول IMViC و TSI وكيمياء الكواشف ومطابقة العزلة المجهولة بدقة.',
          en: 'Open LabPad anytime to inspect the official IMViC + TSI differentiation matrix and reagent chemistry.',
        },
      },
    ],
  },

  'ziehl-neelsen-afb': {
    id: 'ziehl-neelsen-afb',
    steps: [
      {
        id: 'zn-vial',
        target: 'zn-vial',
        title: {
          ar: '1. عبوة عينة البلغم والحلقة العقيمة',
          en: '1. Sputum Specimen Vial & Sterile Loop',
        },
        instruction: {
          ar: 'اسحب الحلقة العقيمة واغمسها داخل عبوة البلغم لالتقاط جزء قيحي مخاطي قبل فرده على الشريحة.',
          en: 'Drag the sterile applicator loop into the sputum vial to collect a mucopurulent sample before smearing.',
        },
      },
      {
        id: 'zn-slide',
        target: 'zn-slide',
        title: {
          ar: '2. فرد المسحة البيضاوية والتثبيت بالملقط',
          en: '2. Oval Smear & Forceps Slide Handling',
        },
        instruction: {
          ar: 'افرد العينة بحركة بيضاوية (2 × 1 سم) حتى 100%، ثم امسك الشريحة بالملقط لتمريرها عبر اللهب.',
          en: 'Rub in an oval 2 × 1 cm smear until 100%, then grab the slide with forceps to pass it through the flame.',
        },
      },
      {
        id: 'zn-burner',
        target: 'zn-burner',
        title: {
          ar: '3. موقد بنزن والتثبيت بـ 3 تمريرات',
          en: '3. Bunsen Burner & 3-Pass Heat Fixation',
        },
        instruction: {
          ar: 'اضغط على صمام الموقد لإشعال اللهب ثم مرّر الشريحة بسلاسة 3 مرات دون إبقائها ساكنة لتفادي الاحتراق.',
          en: 'Tap the burner valve to ignite the flame and pass the slide smoothly 3 times without pausing to avoid scorching.',
        },
      },
      {
        id: 'zn-labpad',
        target: 'labpad-trigger',
        title: {
          ar: '4. دليل LabPad ومقياس WHO / IUATLD',
          en: '4. LabPad & WHO / IUATLD Grading Guide',
        },
        instruction: {
          ar: 'افتح LabPad في أي وقت لمراجعة آلية أحماض الميكوليك، قاعدة التبخير (60–70°م)، وجدول تصنيف WHO.',
          en: 'Open LabPad anytime for mycolic acid chemistry, 60–70 °C steaming rules, and the official WHO / IUATLD grading table.',
        },
      },
    ],
  },

  'growth-promotion-test': {
    id: 'growth-promotion-test',
    steps: [
      {
        id: 'gpt-vial',
        target: 'gpt-vial',
        title: {
          ar: '1. قارورة اللقاح المعياري (≤ 100 CFU / 0.1 mL)',
          en: '1. Standardized Inoculum Vial (≤ 100 CFU / 0.1 mL)',
        },
        instruction: {
          ar: 'يحتوي المعلق المرجعي على أقل من 100 مستعمرة في 0.1 mL؛ اسحب منه بقمع معقّم جديد لكل طبق.',
          en: 'Standardized ATCC inoculum delivers ≤ 100 CFU per 0.1 mL; aspirate with a fresh sterile tip per plate.',
        },
      },
      {
        id: 'gpt-pipette',
        target: 'gpt-pipette',
        title: {
          ar: '2. ماصة 100 µL والأقماع المعقّمة وسلة التخلص',
          en: '2. 100 µL Pipette, Sterile Tips & Eject Bin',
        },
        instruction: {
          ar: 'ركّب قمعاً معقّماً، اسحب 0.1 mL وقطّره على الدفعة الجديدة والمرجعية دون تلقيح الشاهد السالب، وتخلّص من القمع بعد كل طبق.',
          en: 'Attach a sterile tip, dispense 0.1 mL onto Test & Control plates (never Negative Control), and eject the tip after each plate.',
        },
      },
      {
        id: 'gpt-spreader',
        target: 'gpt-spreader',
        title: {
          ar: '3. ناشر L المعقّم والنشر الدائري',
          en: '3. Sterile L-Shaped Spreader & Circular Sweep',
        },
        instruction: {
          ar: 'اسحب ناشر L ولفّه دائرياً فوق سطح الآغار حتى 100%، ثم بدّله بناشر معقّم جديد قبل الطبق الثاني.',
          en: 'Drag the sterile L-spreader in circles across the agar until 100%, then swap for a fresh spreader on the second plate.',
        },
      },
      {
        id: 'gpt-labpad',
        target: 'labpad-trigger',
        title: {
          ar: '4. دليل LabPad ومعايير USP <61>',
          en: '4. LabPad & USP <61> Acceptance Guide',
        },
        instruction: {
          ar: 'افتح LabPad لمراجعة سلالات ATCC الدستورية ومعادلة الاسترداد (50%–200%) وشرط الشاهد السالب (0 CFU).',
          en: 'Open LabPad anytime for official ATCC strains, the 50%–200% recovery formula, and the 0 CFU negative control rule.',
        },
      },
    ],
  },

  'antimicrobial-effectiveness-test': {
    id: 'antimicrobial-effectiveness-test',
    steps: [
      {
        id: 'aet-vials',
        target: 'aet-vials',
        title: {
          ar: '1. قوارير التحدي المرجعية (10⁸ CFU/mL)',
          en: '1. ATCC Challenge Suspensions (10⁸ CFU/mL)',
        },
        instruction: {
          ar: 'اسحب 0.1 mL (≤ 1% من حجم المنتج) من كل سلالة ATCC إلى العبوة المطابقة دون تخفيف المادة الحافظة.',
          en: 'Aspirate 0.1 mL (≤ 1% of 20 mL product) from each ATCC suspension into its matching bottle without diluting the preservative.',
        },
      },
      {
        id: 'aet-pipette',
        target: 'aet-pipette',
        title: {
          ar: '2. الماصة الدقيقة وتبديل الأقماع والمجانسة',
          en: '2. Micropipette, Fresh Tips & Homogenization',
        },
        instruction: {
          ar: 'ثبّت قمعاً معقّماً جديداً لكل سلالة لمنع التلوث المتبادل، ثم امسك كل عبوة ورجّها أفقياً حتى 100%.',
          en: 'Mount a fresh sterile tip for each strain to avoid cross-contamination, then grab and shake each bottle horizontally to 100%.',
        },
      },
      {
        id: 'aet-neutralizer',
        target: 'aet-neutralizer',
        title: {
          ar: '3. معادلة المادة الحافظة في مرق D/E Broth',
          en: '3. Mandatory D/E Broth Neutralization',
        },
        instruction: {
          ar: 'في الأيام 0 و7 و14 و28، فرّغ العينة في مرق D/E Broth وحرّكه دائرياً قبل الزرع على الآغار لمنع النتائج السلبية الكاذبة.',
          en: 'On Days 0, 7, 14, and 28, dispense into D/E Neutralizing Broth and swirl before plating onto agar to stop preservative carryover.',
        },
      },
      {
        id: 'aet-labpad',
        target: 'labpad-trigger',
        title: {
          ar: '4. دليل LabPad ومعايير USP <51>',
          en: '4. LabPad & USP <51> Criteria Guide',
        },
        instruction: {
          ar: 'افتح LabPad في أي وقت لمراجعة جدول الفئات 1 و3، السلالات الخمس، ومعادلة الاختزال اللوغاريتمي وشرط عدم الزيادة (NI).',
          en: 'Open LabPad anytime to inspect Category 1 & 3 limits, all 5 ATCC strains, Log₁₀ reduction math, and the No Increase (NI) rule.',
        },
      },
    ],
  },

  'mpn-coliform-detection': {
    id: 'mpn-coliform-detection',
    steps: [
      {
        id: 'mpn-rack',
        target: 'mpn-rack',
        title: {
          ar: '1. حامل أنابيب 3×3 وفحص فقاعة درهام',
          en: '1. 3×3 LST Rack & Pre-Existing Durham Bubble',
        },
        instruction: {
          ar: 'قبل التلقيح، اسحب للأسفل أو انقر على الأنبوب الذي يحتوي فقاعة هواء عالقة داخل أنبوب درهام لطردها ومنع الغاز الكاذب.',
          en: 'Before inoculation, swipe down or tap the tube with a trapped pre-existing Durham air bubble to expel it and avoid false positives.',
        },
      },
      {
        id: 'mpn-pipette',
        target: 'mpn-pipette',
        title: {
          ar: '2. الماصة الدقيقة وقاعدة 2× LST وتبديل الأقماع',
          en: '2. Micropipette, 2× LST Rule & Fresh Tips',
        },
        instruction: {
          ar: 'ركّب قمعاً معقّماً لكل مجموعة تخفيف، فرّغ 10 mL في مرق 2× LST فقط، وتخلّص من القمع بين المجموعات لمنع الترحيل.',
          en: 'Mount a sterile tip per dilution set, dispense 10 mL water only into 2× LST, and eject the tip between sets to prevent carryover.',
        },
      },
      {
        id: 'mpn-bglb',
        target: 'mpn-bglb',
        title: {
          ar: '3. تلهيب العروة والتأكيد في مرق BGLB 2%',
          en: '3. Flame-Sterilized Loop & BGLB 2% Confirmation',
        },
        instruction: {
          ar: 'بعد فحص غاز درهام (≥ 10%)، عقّم العروة بلهب بنزن حتى الاحمرار ثم برّدها وانقل الأنابيب الموجبة إلى وسط BGLB 2% الأخضر.',
          en: 'After inspecting Durham gas (≥ 10%), flame the loop red-hot in the Bunsen burner, cool it, and transfer Presumptive+ tubes into emerald BGLB 2%.',
        },
      },
      {
        id: 'mpn-labpad',
        target: 'mpn-labpad',
        title: {
          ar: '4. دليل LabPad وجدول MPN الإحصائي',
          en: '4. LabPad & Official 3-Tube MPN Table',
        },
        instruction: {
          ar: 'افتح LabPad في أي وقت لمراجعة مراحل LST و BGLB و EC 44.5°م ومعادلات التخفيف وسجل الأنابيب التسعة.',
          en: 'Open LabPad anytime to review LST, BGLB 2%, and EC 44.5 °C phases, dilution formulas, and your live 3×3 tube log.',
        },
      },
    ],
  },

  'surface-hygiene-swabbing': {
    id: 'surface-hygiene-swabbing',
    steps: [
      {
        id: 'sh-template',
        target: 'sh-template',
        title: {
          ar: '1. تثبيت إطار التحديد 10×10 سم (100 cm²)',
          en: '1. 10×10 cm (100 cm²) Delimiting Template',
        },
        instruction: {
          ar: 'اسحب الإطار المعقّم وثبّته على سطح الفولاذ المقاوم للصدأ لتحديد مساحة 100 سم² بدقة قبل البدء بالمسح وفق ISO 18593.',
          en: 'Drag the sterile 10×10 cm template flat onto the stainless-steel surface to define an exact 100 cm² area per ISO 18593.',
        },
      },
      {
        id: 'sh-swab',
        target: 'sh-swab',
        title: {
          ar: '2. المسح المتقاطع ثلاثي الاتجاهات بزاوية 30°',
          en: '2. 3-Pass Cross-Hatch Swabbing at 30°',
        },
        instruction: {
          ar: 'اسحب المسحة من الغلاف وامسح داخل الإطار أفقياً ثم عمودياً ثم قطرياً مع تدوير رأس المسحة دون الخروج عن حدود الإطار.',
          en: 'Pull the swab from its sleeve and scrub inside the frame horizontally, vertically, and diagonally while rotating the tip.',
        },
      },
      {
        id: 'sh-assay',
        target: 'sh-assay',
        title: {
          ar: '3. قياس ATP الفوري أو الزرع بمرق التعادل D/E',
          en: '3. Rapid ATP Luminometry or D/E Neutralized Culture',
        },
        instruction: {
          ar: 'فعّل صمام ATP العنبري ورجّه 5 ثوانٍ ثم اقرأ RLU خلال 15 ثانية، أو عادِل المطهر في 10 mL مرق D/E وازرع 1.0 mL على الآغار.',
          en: 'Snap the amber ATP valve, shake 5 s, and measure RLU in 15 s — or elute into 10 mL D/E neutralizer and spread 1.0 mL on agar.',
        },
      },
      {
        id: 'sh-labpad',
        target: 'sh-labpad',
        title: {
          ar: '4. دليل LabPad وحدود Pharma GMP و Food HACCP',
          en: '4. LabPad Limits & ISO 18593 Reference',
        },
        instruction: {
          ar: 'افتح LabPad لمقارنة حدود ATP و CFU/100 cm² ومعادلة التخفيف وأهمية مرق التعادل قبل إصدار قرار CAPA.',
          en: 'Open LabPad anytime to compare Pharma GMP and Food HACCP limits, ISO 18593 math, and sanitizer neutralizer rules.',
        },
      },
    ],
  },

  'salmonella-detection': {
    id: 'salmonella-detection',
    steps: [
      {
        id: 'sal-bpw',
        target: 'sal-bpw',
        title: {
          ar: '1. الإثراء الأولي بنسبة 1:10 في مرق BPW',
          en: '1. 1:10 BPW Non-Selective Pre-Enrichment',
        },
        instruction: {
          ar: 'ضع كيس 225 mL BPW على الميزان واضغط TARE، ثم زن 25.0 g من العينة بالملعقة وجانِسه واحضنه 18 ساعة عند 37 °C.',
          en: 'Place the 225 mL BPW bag on the balance, press TARE, weigh 25.0 g with the sterile scoop, homogenize, and incubate 18 h at 37 °C.',
        },
      },
      {
        id: 'sal-selective',
        target: 'sal-selective',
        title: {
          ar: '2. الإثراء الانتقائي المزدوج (RVS 41.5 °C و MKTTn 37 °C)',
          en: '2. Dual Selective Enrichment (RVS 41.5 °C & MKTTn 37 °C)',
        },
        instruction: {
          ar: 'اضبط الماصة على 0.1 mL لوسط RVS (يُحضن عند 41.5 °C) و 1.0 mL لوسط MKTTn (يُحرّك لتعليق CaCO₃ ويُحضن عند 37 °C).',
          en: 'Dial 0.1 mL into cobalt-blue RVS (incubate at 41.5 °C) and 1.0 mL into MKTTn (swirl to suspend CaCO₃ and incubate at 37 °C).',
        },
      },
      {
        id: 'sal-xld',
        target: 'sal-xld',
        title: {
          ar: '3. تخطيط آغار XLD وشريط التأكيد (TSI / Urea / LDC)',
          en: '3. XLD Agar Streaking & TSI / Urea / LDC Confirmation',
        },
        instruction: {
          ar: 'لهّب العروة وخطّط XLD رباعياً واحضنه، ثم انقر على الطبق لفتح العدسة المكبّرة (1×/2×) وتشغيل شريط التأكيد لاستبعاد Proteus.',
          en: 'Flame the loop, streak XLD in 4 quadrants, incubate, then tap the plate for the 1×/2× Colony Lens and TSI/Urea/LDC confirmation.',
        },
      },
      {
        id: 'sal-labpad',
        target: 'sal-labpad',
        title: {
          ar: '4. دليل LabPad ومعايير ISO 6579-1 و USP <62>',
          en: '4. LabPad & ISO 6579-1 / USP <62> Reference',
        },
        instruction: {
          ar: 'افتح LabPad في أي وقت لمراجعة كيمياء XLD، لماذا نحتاج RVS و MKTTn معاً، وجدول التفريق بين السالمونيلا و Proteus و E. coli.',
          en: 'Open LabPad anytime to review XLD chemistry, dual RVS/MKTTn rationale, and the Salmonella vs Proteus vs E. coli table.',
        },
      },
    ],
  },

  'urine-culture-cled': {
    id: 'urine-culture-cled',
    steps: [
      {
        id: 'urine-cup',
        target: 'urine-cup-stage',
        title: {
          ar: '1. مزج عينة البول والغمس العمودي بزاوية 90°',
          en: '1. Specimen Homogenization & 90° Vertical Dip',
        },
        instruction: {
          ar: 'حرّك كوب البول المغلق لإعادة تعليق الجراثيم، افتح الغطاء، واغمس اللوب المعايَر (1 µL أو 10 µL) عمودياً تحت السطح مباشرةً.',
          en: 'Swirl the closed urine cup to resuspend bacteria, swipe the cap off, and dip the calibrated loop vertically (90°) just below the meniscus.',
        },
      },
      {
        id: 'urine-cled',
        target: 'urine-cled-plate',
        title: {
          ar: '2. التخطيط الكمي على CLED وتدوير الطبق 90°',
          en: '2. Quantitative CLED Streaking & 90° Rotation',
        },
        instruction: {
          ar: 'ارسم خطاً مركزياً عمودياً ثم خطوطاً عرضية كثيفة (65%)، أدِر حافة الطبق 90° بيدك وأكمل التمريرة النهائية ثم احضنه عند 35–37 °C.',
          en: 'Draw the vertical center line, cross-streak densely to 65%, physically rotate the rim 90°, finish the light spread pass, and incubate at 35–37 °C.',
        },
      },
      {
        id: 'urine-counter',
        target: 'urine-counter-stage',
        title: {
          ar: '3. العدّاد المكبّر وحساب CFU/mL والتقرير السريري',
          en: '3. Magnified Counter, CFU/mL Math & Clinical Report',
        },
        instruction: {
          ar: 'انقر على طبق CLED لفتح عدّاد المستعمرات (1×/2× + شبكة)، اضرب العدد N في ×1,000 أو ×100، وأصدِر التقرير السريري النهائي.',
          en: 'Tap the incubated CLED plate to open the 1×/2× grid counter, multiply N by ×1,000 or ×100, and issue the clinical verdict.',
        },
      },
      {
        id: 'urine-labpad',
        target: 'labpad-trigger',
        title: {
          ar: '4. مرجع LabPad ومعايير ASM / UK SMI B 41',
          en: '4. LabPad & ASM / UK SMI B 41 Reference',
        },
        instruction: {
          ar: 'افتح LabPad لمراجعة معاملات اللوب (1 µL مقابل 10 µL)، آلية CLED في منع زحف Proteus، وعتبات التقرير السريري.',
          en: 'Open LabPad anytime for 1 µL vs 10 µL loop calibration, CLED anti-swarming chemistry, and clinical CFU/mL cutoffs.',
        },
      },
    ],
  },

  'mic-broth-microdilution': {
    id: 'mic-broth-microdilution',
    steps: [
      {
        id: 'mic-plate',
        target: 'mic-plate-stage',
        title: {
          ar: '1. صفيحة 96 بئراً المكبّرة (الصف A1–A12)',
          en: '1. Magnified 96-Well Active Row (A1–A12)',
        },
        instruction: {
          ar: 'عبّئ CAMHB (50 µL في A2–A11 و 100 µL في A12 SC)، ثم نفّذ التخفيف المتسلسل 1:2 من A1 إلى A10 مع المزج 3 مرات والتخلص من آخر 50 µL في النفايات.',
          en: 'Load CAMHB (50 µL in A2–A11, 100 µL in A12 SC), then perform 1:2 serial dilution A1 → A10 with 3 mixing pumps and discard the final 50 µL into waste.',
        },
      },
      {
        id: 'mic-reagents',
        target: 'mic-reagent-tray',
        title: {
          ar: '2. الماصّة والمحاليل وسلة النفايات الحيوية',
          en: '2. Micropipette, Reagents & Biohazard Waste',
        },
        instruction: {
          ar: 'ركّب طرفاً معقّماً قبل السحب، بدّله في السلة قبل سحب محلول المضاد 2× (64 µg/mL)، وتجنّب إدخال أي مضاد حيوي إلى شاهد النمو A11 (GC).',
          en: 'Mount a sterile tip before aspirating, eject it in waste before aspirating 2× antibiotic stock (64 µg/mL), and never transfer drug into A11 Growth Control.',
        },
      },
      {
        id: 'mic-mirror',
        target: 'mic-reading-mirror',
        title: {
          ar: '3. مرآة القراءة السفلية وتحديد بئر MIC',
          en: '3. Dark-Field Reading Mirror & MIC Endpoint',
        },
        instruction: {
          ar: 'مرّر عدسة المرآة المائلة فوق الصف A1–A12 لفحص الأزرار الجرثومية البيضاء؛ تحقّق من A11 (+) و A12 (−) ثم اختر أقل بئر رائق تماماً وحدّد تصنيف CLSI M100.',
          en: 'Slide the dark-field mirror loupe across A1–A12 to inspect opaque bacterial buttons; confirm A11 (+) & A12 (−), tap the lowest crystal-clear well, and issue the CLSI M100 verdict.',
        },
      },
      {
        id: 'mic-labpad',
        target: 'labpad-trigger',
        title: {
          ar: '4. مرجع LabPad ونقاط قطع CLSI M100',
          en: '4. LabPad & CLSI M100 Breakpoints',
        },
        instruction: {
          ar: 'افتح LabPad لمراجعة جدول التخفيف المتسلسل (2× ← نهائي)، تحضير لقاح 0.5 McFarland، نقاط قطع Vancomycin و Meropenem، والفرق بين MIC و MBC.',
          en: 'Open LabPad anytime to inspect the 2× → final dilution table, 0.5 McFarland inoculum math, Vancomycin/Meropenem breakpoints, and MIC vs. MBC.',
        },
      },
    ],
  },
  'cosmetics-iso11930-challenge': {
    id: 'cosmetics-iso11930-challenge',
    steps: [
      {
        id: 'cosmetics-inoculate',
        target: 'cosmetics-scene1-bench',
        title: {
          ar: '1. التلقيح (≤ 1%) والتجانس المعقّم',
          en: '1. Inoculation (≤ 1%) & Homogenization',
        },
        instruction: {
          ar: 'اسحب أغطية العبوات لفتحها، وأضف 200 µL من كل سلالة بطرف معقّم مستقل، ثم جانس الكريم بالملوق المعقّم أو أمل الشامبو بلطف دون إرغاء مفرط.',
          en: 'Swipe open lids, dispense 200 µL of each strain with fresh sterile tips, then homogenize cream with sterile spatulas or gently tilt shampoo without excessive foaming.',
        },
      },
      {
        id: 'cosmetics-neutralize',
        target: 'cosmetics-scene2-bench',
        title: {
          ar: '2. التحييد (Eugon LT 100) وقرص 28 يوماً',
          en: '2. Eugon LT 100 Neutralization & 28-Day Dial',
        },
        instruction: {
          ar: 'انقل 1 g إلى 9 mL Eugon LT 100 ورجّه بالخرز الزجاجي لتحييد المواد الحافظة قبل النشر على TSA/SDA، ثم أدر قرص حاضنة 22.5 °C عبر T0 و T7 و T14 و T28.',
          en: 'Transfer 1 g into 9 mL Eugon LT 100, shake with glass beads to neutralize preservatives prior to TSA/SDA spread plating, then rotate the 22.5 °C dial through T0, T7, T14 & T28.',
        },
      },
      {
        id: 'cosmetics-verdict',
        target: 'cosmetics-scene3-verdict',
        title: {
          ar: '3. حساب التخفيض اللوغاريتمي والمعيار A / B',
          en: '3. Log Reduction & Criterion A vs. B Verdict',
        },
        instruction: {
          ar: 'افحص منحنيات البقاء الثلاث، احسب التخفيض اللوغاريتمي Rx، وقارن النتائج بجدول ISO 11930:2019 للتمييز بين المعيار A والمعيار B (عبوة Airless) وإعادة الصياغة.',
          en: 'Review all 3 survival curves, calculate Log Reduction Rx, and apply ISO 11930:2019 Table 1 to select Criterion A, Criterion B (Airless Pump), or Fail.',
        },
      },
      {
        id: 'cosmetics-labpad',
        target: 'cosmetics-labpad-trigger',
        title: {
          ar: '4. دليل LabPad ومعيار ISO 11930:2019',
          en: '4. LabPad & ISO 11930:2019 Reference',
        },
        instruction: {
          ar: 'افتح LabPad لمراجعة السلالات الخمس القياسية، دور Tween 80 والليسيثين في Eugon LT 100، والمقارنة بين ISO 11930 و USP <51>.',
          en: 'Open LabPad anytime for all 5 official ATCC strains, Eugon LT 100 neutralization chemistry, and ISO 11930 vs. USP <51> comparison.',
        },
      },
    ],
  },

  'cleanroom-em-usp1116': {
    id: 'cleanroom-em-usp1116',
    steps: [
      {
        id: 'cr-air-bench',
        target: 'cleanroom-scene1-bench',
        title: {
          ar: '1. ساحبة الهواء النشط (1000 L) وحماية First Air',
          en: '1. Active Air Sampler (1000 L) & First Air Rule',
        },
        instruction: {
          ar: 'افتح الرأس المثقّب (300 ثقب)، ثبّت طبق Active Air TSA، أعد قفل الرأس واضغط مطولاً لسحب 1000 L، ثم ضع الطبق الترسيبي بجوار القوارير المفتوحة دون قطع مسار First Air.',
          en: 'Remove the 300-hole head, seat the Active Air TSA plate, lock head and press-hold START to sample 1000 L, then place the Settle Plate beside open vials without blocking First Air.',
        },
      },
      {
        id: 'cr-surface-bench',
        target: 'cleanroom-scene2-bench',
        title: {
          ar: '2. ضغط RODAC العمودي، مسح 70% IPA، وبصمة القفازات',
          en: '2. Vertical RODAC Press, 70% IPA Wipe & 5-Finger Glove Print',
        },
        instruction: {
          ar: 'اضغط طبق RODAC المحدّب عمودياً بثبات دون تحريكه جانبياً، امسح بقايا الآغار فوراً بممسحة 70% IPA، اطبع الأصابع الخمسة قبل المعقّم، وحمّل الأطباق الأربعة في الحاضنة ثنائية الحرارة.',
          en: 'Press the convex RODAC plate straight down steadily without twisting, immediately scrub agar residue with sterile 70% IPA, print all 5 fingertips before sanitizing, and load all 4 plates into the Dual Incubator.',
        },
      },
      {
        id: 'cr-verdict-panel',
        target: 'cleanroom-scene3-verdict',
        title: {
          ar: '3. العدّاد المظلم المكبّر ومعدل CRR% وقرار CAPA',
          en: '3. Dark-Field Colony Counter, CRR% & CAPA Verdict',
        },
        instruction: {
          ar: 'انقر على الأطباق لفتح العدّاد المظلم المكبّر (1x/2x)، قارن النتائج بحدود EU GMP Annex 1 ومعدل USP <1116> CRR%، ثم حدّد نقاط التجاوز وأصدر قرار CAPA.',
          en: 'Tap any plate to open the 1x/2x Dark-Field Counter, compare counts against EU GMP Annex 1 and USP <1116> CRR%, select breaching sites, and issue your QA & CAPA verdict.',
        },
      },
      {
        id: 'cr-labpad',
        target: 'cleanroom-labpad-trigger',
        title: {
          ar: '4. دليل LabPad لحدود ISO 5–8 و Grades A–D',
          en: '4. LabPad ISO 5–8 & EU GMP Grades A–D Reference',
        },
        instruction: {
          ar: 'افتح LabPad في أي وقت لمراجعة جدول الدرجات A–D، معادلة CRR%، طرق المراقبة الأربع، وقاعدة First Air والحضن ثنائي الحرارة.',
          en: 'Open LabPad anytime to inspect ISO 5–8 / EU GMP Grades A–D limits, CRR% math, the 4 EM sampling methods, First Air protection, and dual-temperature incubation.',
        },
      },
    ],
  },

  'cosmetics-iso21149-enumeration': {
    id: 'cosmetics-iso21149-enumeration',
    steps: [
      {
        id: 'ce-prep-bench',
        target: 'cosmetics-enum-scene1-bench',
        title: {
          ar: '1. تحييد Eugon LT 100 وتشتيت الكريات الزجاجية (1:10)',
          en: '1. 1:10 Eugon LT 100 Neutralization & Glass Beads',
        },
        instruction: {
          ar: 'ضع أنبوب 10⁻¹ على الميزان التحليلي، اضغط TARE، زن 1.00 g بالملعقة المعقمة، رجّ الأنبوب بقوة بالكريات الزجاجية، ثم حضّر التخفيف العشري 10⁻².',
          en: 'Place the 10⁻¹ tube on the balance, tap TARE, weigh 1.00 g with the sterile spatula, shake vigorously with glass beads, and prepare the 10⁻² dilution.',
        },
      },
      {
        id: 'ce-pour-bench',
        target: 'cosmetics-enum-scene2-pour',
        title: {
          ar: '2. ضبط الحمام المائي 45 °C، الصب المصهور، والتدوير برقم 8',
          en: '2. 45 °C Water Bath Tempering, Pour-Plate & Figure-8 Swirl',
        },
        instruction: {
          ar: 'انقل 1.0 mL للأطباق الأربعة مع تبديل الطرف بين 10⁻¹ و 10⁻²، خفّض الحمام المائي إلى 44–46 °C، صبّ TSA و SDA + Chloramphenicol، حرّك برفق برقم 8 (∞)، واحضن عند 32.5 °C و 25 °C.',
          en: 'Pipette 1.0 mL into all 4 dishes using fresh tips per dilution, cool the water bath to 44–46 °C, pour TSA & SDA + Chloramphenicol, swirl gently in figure-8s, and load into 32.5 °C & 25 °C chambers.',
        },
      },
      {
        id: 'ce-verdict-panel',
        target: 'cosmetics-enum-scene3-verdict',
        title: {
          ar: '3. عدّاد المستعمرات المظلم وحدود ISO 17516',
          en: '3. Dark-Field Colony Counter & ISO 17516 Limits',
        },
        instruction: {
          ar: 'افحص الأطباق بالعدّاد المظلم المكبّر (1x/2x)، احسب TAMC و TYMC، وقارن المجموع بحد الفئة 1 (≤ 10²) أو الفئة 2 (≤ 10³) لإصدار قرار الإفراج أو الرفض.',
          en: 'Inspect plates in the 1x/2x Dark-Field Counter, calculate TAMC and TYMC, and compare TAMC + TYMC against Category 1 (≤ 10²) or Category 2 (≤ 10³) to issue your release verdict.',
        },
      },
      {
        id: 'ce-labpad',
        target: 'cosmetics-enum-labpad-trigger',
        title: {
          ar: '4. دليل LabPad لـ ISO 21149 / 16212 / 17516',
          en: '4. LabPad ISO 21149 / 16212 / 17516 Reference',
        },
        instruction: {
          ar: 'افتح LabPad في أي وقت لمراجعة حدود الفئة 1 و 2، معادلة N = C/(V×d)، قاعدة < 10 CFU/g، ودور Chloramphenicol والممرضات الأربع الممنوعة.',
          en: 'Open LabPad anytime to review Category 1 & 2 limits, N = C/(V×d), the < 10 CFU/g limit, Chloramphenicol selectivity, and the 4 specified pathogens.',
        },
      },
    ],
  },

  'bod5-water-demand': {
    id: 'bod5-water-demand',
    steps: [
      {
        id: 'bod5-prep-bench',
        target: 'bod5-scene1-bench',
        title: {
          ar: '1. معادلة pH والملء بماء التخفيف المُهوّى دون فقاعات',
          en: '1. pH Neutralization & Bubble-Free Dilution Filling',
        },
        instruction: {
          ar: 'افحص pH العينة وعادله إلى 7.0 ± 0.3، وزّع حجم العينة Vₛ في قارورة Sample فقط، ثم املأ القارورتين بسيفون ماء التخفيف حتى 100% دون أي فقاعة هواء.',
          en: 'Check and neutralize sample pH to 7.0 ± 0.3, dispense Vₛ into the Sample bottle only, and press-hold the aerated siphon to fill both bottles 100% bubble-free.',
        },
      },
      {
        id: 'bod5-incubate-bench',
        target: 'bod5-scene2-incubate',
        title: {
          ar: '2. قياس DO₁، الختم المائي في الطوق المتسع، والحضن المظلم 20 °C',
          en: '2. Initial DO₁, Flared-Collar Water Seal & Dark 20 °C Incubation',
        },
        instruction: {
          ar: 'ارفع السدادة الزجاجية واغمر مجس DO لتثبيت DO₁، أعد السدادة واملأ الختم المائي بـ dH₂O وضع غطاء التبخر، ثم أدخل القارورتين وأغلق باب 0 lux وأدر قرص 5 أيام.',
          en: 'Lift each stopper to lock DO₁ with the DO probe, re-seat, fill the flared-collar water seal with dH₂O, cap, load into the dark incubator, shut the 0 lux door, and rotate the 5-day dial.',
        },
      },
      {
        id: 'bod5-verdict-panel',
        target: 'bod5-scene3-verdict',
        title: {
          ar: '3. قياس DO₅، تدقيق شروط APHA 5210B، وقرار المطابقة',
          en: '3. Final DO₅ Reading, APHA 5210B Audit & Compliance Verdict',
        },
        instruction: {
          ar: 'قِس DO₅ للشاهد والعينة، تحقق من بوابات الصلاحية الثلاثة، احسب BOD₅ = (DO₁ − DO₅) / P، وأصدر القرار البيئي النهائي.',
          en: 'Measure final DO₅ in Blank and Sample bottles, verify all 3 validity gates, calculate BOD₅ = (DO₁ − DO₅) / P, and issue your final environmental verdict.',
        },
      },
      {
        id: 'bod5-labpad',
        target: 'bod5-labpad-trigger',
        title: {
          ar: '4. دليل LabPad لـ APHA 5210B / ISO 5815-1',
          en: '4. LabPad APHA 5210B / ISO 5815-1 Reference',
        },
        instruction: {
          ar: 'افتح LabPad لمراجعة معادلات Unseeded و Seeded BOD₅، مثبط النترتة ATU، فحص GGA، والقيم المرجعية البيئية.',
          en: 'Open LabPad to review Unseeded vs Seeded BOD₅ formulas, ATU nitrification inhibition, GGA QC standards, and environmental ranges.',
        },
      },
    ],
  },
  'disinfectant-efficacy-en1276': {
    id: 'disinfectant-efficacy-en1276',
    steps: [
      {
        id: 'disinfectant-scene1',
        target: 'disinfectant-scene1',
        title: {
          ar: '1. تحدي BSA وتلقيح ATCC وتطبيق المطهّر',
          en: '1. BSA Soil Challenge, ATCC & Disinfectant',
        },
        instruction: {
          ar: 'ركّب طرفاً معقماً، أضف BSA (0.3 أو 3.0 g/L) ثم لقاح ATCC إلى Test والشاهد، وجفّف القرص في وضع الأسطح قبل إضافة المطهّر.',
          en: 'Mount a sterile tip, add BSA interfering soil and ATCC inoculum to Test & Water Control, dry 316L coupons in surface mode, then apply disinfectant to Test only.',
        },
      },
      {
        id: 'disinfectant-scene2',
        target: 'disinfectant-scene2',
        title: {
          ar: '2. مؤقّت 5:00 min والمعادلة الإلزامية في D/E',
          en: '2. 5:00 min Contact & Mandatory D/E Neutralization',
        },
        instruction: {
          ar: 'انتظر نافذة التلامس 5:00 min ثم انقل العينة أو القرص فوراً إلى مرق D/E مع رجّ الخرز الزجاجي 100% قبل الزرع على أطباق TSA.',
          en: 'Hit the exact 5:00 min window, immediately quench into D/E Neutralizing Broth and shake glass beads to 100% before plating & spreading onto TSA.',
        },
      },
      {
        id: 'disinfectant-scene3',
        target: 'disinfectant-scene3',
        title: {
          ar: '3. عدّاد 1×/2×، سمّية المعادل وحساب Log₁₀ R',
          en: '3. 1×/2× Colony Counter, NTC & Log₁₀ Verdict',
        },
        instruction: {
          ar: 'افحص شاهد الماء N₀ وطبق الاختبار Nₐ بالمكبّر، تحقّق من استرداد المعادل ≥ 50%، واحسب Log₁₀(N₀) − Log₁₀(Nₐ) لإصدار القرار.',
          en: 'Inspect magnified N₀ & Nₐ plates, audit Neutralizer Toxicity Control (≥ 50%), and calculate Log₁₀(N₀) − Log₁₀(Nₐ) to issue your QC verdict.',
        },
      },
      {
        id: 'disinfectant-labpad',
        target: 'disinfectant-labpad-trigger',
        title: {
          ar: '4. دليل LabPad لـ EN 1276 و EN 13697 و USP <1072>',
          en: '4. LabPad EN 1276 / EN 13697 / USP <1072> Guide',
        },
        instruction: {
          ar: 'افتح LabPad لمراجعة عتبات ≥ 5.0 و ≥ 4.0 و ≥ 3.0 Log₁₀ وكيمياء الليسيثين وتوين 80 وثيوسلفات الصوديوم.',
          en: 'Open LabPad anytime to review ≥ 5.0 / ≥ 4.0 / ≥ 3.0 Log₁₀ thresholds and Lecithin, Tween 80 & Sodium Thiosulfate neutralization chemistry.',
        },
      },
    ],
  },
  'legionella-iso11731': {
    id: 'legionella-iso11731',
    steps: [
      {
        id: 'legionella-scene1',
        target: 'legionella-scene1',
        title: {
          ar: '1. الترشيح عبر غشاء 0.2 µm والإذابة في Page’s Saline',
          en: '1. 0.2 µm Filtration & Page’s Saline Elution',
        },
        instruction: {
          ar: 'ثبّت غشاء 0.2 µm، أقفل القمع، صبّ العينة واضغط صمام التفريغ، ثم انقل الغشاء لأنبوب 10 mL ورجّه جانبياً.',
          en: 'Seat the 0.2 µm filter, lock the funnel, pour water, hold the Vacuum Valve, then elute membrane in 10 mL Page’s Saline.',
        },
      },
      {
        id: 'legionella-scene2',
        target: 'legionella-scene2',
        title: {
          ar: '2. المعالجة الحرارية 50 °C والحمضية pH 2.2 ووسط GVPC',
          en: '2. 50 °C Heat, pH 2.2 Acid & BCYE/GVPC Plating',
        },
        instruction: {
          ar: 'وزّع المستخلص بأطراف معقّمة، نفّذ 50 °C و pH 2.2 في نافذة 5 دقائق، افرد القطرات بناشر L واحضن عند 36 °C.',
          en: 'Aliquot with fresh sterile tips, run 50 °C heat & 5 min pH 2.2 acid shock, L-spread charcoal plates, and incubate at 36 °C.',
        },
      },
      {
        id: 'legionella-scene3',
        target: 'legionella-scene3',
        title: {
          ar: '3. الإضاءة المائلة وتأكيد L-Cysteine وحساب CFU/L',
          en: '3. Oblique Light, L-Cysteine Split & CFU/L Verdict',
        },
        instruction: {
          ar: 'شغّل الإضاءة المائلة لرؤية مستعمرات الزجاج المصنفر، خطّط بالعروة نصفي BCYE(+Cys/−Cys)، ثم احسب CFU/L وأصدر القرار.',
          en: 'Toggle oblique light for ground-glass colonies, streak both BCYE(+Cys/−Cys) halves with the loop, calculate CFU/L, and issue verdict.',
        },
      },
      {
        id: 'legionella-labpad',
        target: 'legionella-labpad-trigger',
        title: {
          ar: '4. دليل LabPad لـ ISO 11731 ومصفوفتي B و C',
          en: '4. LabPad ISO 11731 Matrix B/C Field Manual',
        },
        instruction: {
          ar: 'افتح LabPad لمراجعة حدود المستشفيات (< 100 / ≥ 1,000) وأبراج التبريد (< 1,000 / ≥ 10,000) وكيمياء الفحم الأسود.',
          en: 'Open LabPad anytime for Hospital vs. Cooling Tower thresholds, charcoal chemistry, and the CFU/L equation.',
        },
      },
    ],
  },
  'standard-solution-dilution': {
    id: 'standard-solution-dilution',
    steps: [
      {
        id: 'chem-std-weigh',
        target: 'chem-workbench-svg',
        title: {
          ar: '1. التصفير والوزن التحليلي 0.1 mg',
          en: '1. Analytical Balance Tare & Weighing',
        },
        instruction: {
          ar: 'افتح حاجز الهواء، ضع القارب واضغط TARE، زن 6.2420 g بالملعقة، ثم أغلق الحاجز لتثبيت القراءة.',
          en: 'Open the draft shield, seat the boat, press TARE, weigh 6.2420 g with the spatula, and shut the door.',
        },
      },
      {
        id: 'chem-std-rinse',
        target: 'chem-workbench-svg',
        title: {
          ar: '2. الإذابة والشطف الكمي 2×',
          en: '2. Dissolution & 2× Quantitative Rinsing',
        },
        instruction: {
          ar: 'أذب البلورات تماماً، صب المحلول في الدورق 250 mL عبر القمع، واشطف البيكر مرتين لاسترجاع كل قطرة زرقاء.',
          en: 'Dissolve crystals fully, pour into the 250 mL flask via funnel, and rinse the beaker twice.',
        },
      },
      {
        id: 'chem-std-meniscus',
        target: 'chem-workbench-svg',
        title: {
          ar: '3. عدسة التقعّر 3.5× وزاوية العين 0°',
          en: '3. 3.5× Meniscus Loupe & 0° Eye-Level',
        },
        instruction: {
          ar: 'اضبط مزلق الزاوية على 0° وأكمل الحجم بالقطارة حتى ملامسة الخط، ثم ضع السدادة واقلب الدورق 10 مرات.',
          en: 'Align the Parallax Slider to 0°, finish drop-by-drop to the mark, cap, and invert 10 times.',
        },
      },
      {
        id: 'chem-std-labpad',
        target: 'chem-labpad-trigger',
        title: {
          ar: '4. التخفيف C₁V₁ = C₂V₂ ودليل LabPad',
          en: '4. C₁V₁ = C₂V₂ Dilution & LabPad',
        },
        instruction: {
          ar: 'انقل 20.00 mL إلى الدورق 100 mL، وافتح LabPad لمراجعة المعادلات ومعايير ±1.5%.',
          en: 'Pipette 20.00 mL into the 100 mL flask and open LabPad anytime for equations and ±1.5% QC specs.',
        },
      },
    ],
  },
  'calorimetry-thermochemistry': {
    id: 'calorimetry-thermochemistry',
    steps: [
      {
        id: 'thermo-nest-calibrate',
        target: 'thermo-workbench-svg',
        title: {
          ar: '1. تجميع الأكواب المزدوجة ومعايرة C_cal',
          en: '1. Double-Cup Insulation & C_cal Calibration',
        },
        instruction: {
          ar: 'ضع الكوب الثاني داخل الأول للعزل، اسكب الماء البارد والساخن، أغلق الغطاء وأدخل المجس بمنتصف السائل لمعايرة C_cal.',
          en: 'Nest the inner cup, add cold & warm water, cap the lid, and insert the probe mid-depth to calibrate C_cal.',
        },
      },
      {
        id: 'thermo-exothermic',
        target: 'thermo-workbench-svg',
        title: {
          ar: '2. تفاعل التعادل الطارد (HCl + NaOH)',
          en: '2. Exothermic Neutralization (HCl + NaOH)',
        },
        instruction: {
          ar: 'اسكب 50.0 mL من HCl ثم NaOH، أغلق الغطاء وحرّك السلك لرصد ارتفاع الحرارة والتوهج الحراري فوق 26 °C.',
          en: 'Pour 50.0 mL HCl then NaOH, cap the lid, and stir to observe temperature rise and heat shimmer above 26 °C.',
        },
      },
      {
        id: 'thermo-endothermic',
        target: 'thermo-workbench-svg',
        title: {
          ar: '3. إذابة NH₄NO₃ الماصة للحرارة',
          en: '3. Endothermic NH₄NO₃ Dissolution',
        },
        instruction: {
          ar: 'صفّر قارب الوزن (TARE)، زن 8.0040 g من نترات الأمونيوم، أفرغها في الماء وحرّك لتشاهد التكاثف البارد تحت 18 °C.',
          en: 'TARE the boat, weigh 8.0040 g NH₄NO₃, dump into water, and stir to observe cool condensation below 18 °C.',
        },
      },
      {
        id: 'thermo-labpad',
        target: 'thermo-labpad-trigger',
        title: {
          ar: '4. الاستيفاء العكسي ودليل LabPad',
          en: '4. Back-Extrapolation & LabPad',
        },
        instruction: {
          ar: 'اسحب نقطتي المنحنى لتمديد خط التبريد إلى t₀، وأدخل قيم ΔH بإشارتيهما. افتح LabPad لمراجعة المعادلات ومعايير ±3.0%.',
          en: 'Drag plot anchor points to extrapolate back to t₀, enter signed ΔH, and check LabPad for ±3.0% QC limits.',
        },
      },
    ],
  },
  'iodine-clock-kinetics': {
    id: 'iodine-clock-kinetics',
    steps: [
      {
        id: 'kinetics-baseline',
        target: 'kinetics-workbench-svg',
        title: {
          ar: '1. التشغيل الأساسي وساعة الإيقاف',
          en: '1. Baseline Run & Stopwatch',
        },
        instruction: {
          ar: 'عبّئ الدورقين A وB بمقادير التشغيل 1 (50.0 mL)، اسكب B في A، اضغط START، حرّك الدورق دائرياً، وتوقف عند الوميض.',
          en: 'Dispense Run 1 reagents (50.0 mL total), pour B into A, tap START, swirl, and hit STOP on the blue-black flash.',
        },
      },
      {
        id: 'kinetics-orders',
        target: 'kinetics-workbench-svg',
        title: {
          ar: '2. طريقة السرعات الابتدائية',
          en: '2. Method of Initial Rates',
        },
        instruction: {
          ar: 'نفّذ التشغيلين 2 و3 بمضاعفة KI ثم Na₂S₂O₈ وخفض الماء إلى 13.0 mL ليبقى الحجم الكلي 50.0 mL.',
          en: 'Execute Runs 2 & 3 doubling KI then Na₂S₂O₈ while reducing H₂O to 13.0 mL to keep V_total constant.',
        },
      },
      {
        id: 'kinetics-bath',
        target: 'kinetics-workbench-svg',
        title: {
          ar: '3. الحمام المائي وأرينيوس',
          en: '3. Water Bath & Arrhenius Runs',
        },
        instruction: {
          ar: 'ثبّت الدورقين عند 35.0 °C و45.0 °C حتى الاتزان الحراري ثم قِس أزمنة الوميض المتسارعة.',
          en: 'Equilibrate both flasks at 35.0 °C and 45.0 °C, then mix and time the accelerated flashes.',
        },
      },
      {
        id: 'kinetics-labpad',
        target: 'kinetics-labpad-trigger',
        title: {
          ar: '4. منحنى أرينيوس ودليل LabPad',
          en: '4. Arrhenius Fit & LabPad',
        },
        instruction: {
          ar: 'افتح LabPad لمراجعة معادلات الرتب، ثابت السرعة k، وطاقة التنشيط E_a وحدود القبول ±6.0%.',
          en: 'Open LabPad anytime to review rate law stoichiometry, Arrhenius slope formula, and ±6.0% QC limits.',
        },
      },
    ],
  },
  'equilibrium-ksp-qualitative': {
    id: 'equilibrium-ksp-qualitative',
    steps: [
      {
        id: 'eq-le-chatelier',
        target: 'qual-workbench-svg',
        title: {
          ar: '1. اتزان الكوبالت (لو شاتيليه)',
          en: '1. Cobalt Le Chatelier Equilibrium',
        },
        instruction: {
          ar: 'اسحب قطّارات HCl وH₂O وAgNO₃ فوق الأنبوب 1، واسحب الأنبوب 2 إلى الحمام الساخن (80 °C) والثلجي (0 °C).',
          en: 'Drag HCl, H₂O & AgNO₃ droppers over Tube 1, and move Tube 2 between Hot (80 °C) and Ice (0 °C) baths.',
        },
      },
      {
        id: 'eq-group1-ksp',
        target: 'qual-workbench-svg',
        title: {
          ar: '2. المجموعة الأولى والطرد المتوازن',
          en: '2. Group I & Balanced Centrifuge',
        },
        instruction: {
          ar: 'اسحب 6 M HCl لترسيب AgCl وPbCl₂، وازِن الأنبوب مع CB داخل جهاز الطرد، وسخّن عند 85 °C لفصل الرصاص.',
          en: 'Add 6 M HCl to precipitate AgCl/PbCl₂, load Unknown + CB balanced in centrifuge, and heat at 85 °C to separate Pb²⁺.',
        },
      },
      {
        id: 'eq-group2-ph',
        target: 'qual-workbench-svg',
        title: {
          ar: '3. شريط pH وفصل Cu²⁺ وFe³⁺',
          en: '3. pH Control for Cu²⁺ & Fe³⁺',
        },
        instruction: {
          ar: 'اغمس شريط pH، رسب بـ NaOH، أضف فائض NH₃ (pH ≥ 10) للون الأزرق الياقوتي، وأكّد Fe³⁺ بـ HCl وKSCN.',
          en: 'Dip pH strip, add NaOH, add excess NH₃ (pH ≥ 10) for sapphire Cu²⁺, then confirm Fe³⁺ with HCl + KSCN.',
        },
      },
      {
        id: 'eq-labpad',
        target: 'qual-labpad-trigger',
        title: {
          ar: '4. مخطط الفصل ودليل LabPad',
          en: '4. Separation Scheme & LabPad',
        },
        instruction: {
          ar: 'افتح سجل الملاحظات أو LabPad لمراجعة قيم K_sp ومخطط الفصل النوعي في أي وقت.',
          en: 'Open the Log drawer or LabPad anytime to inspect K_sp values and the qualitative separation scheme.',
        },
      },
    ],
  },
  'redox-titration': {
    id: 'redox-titration',
    steps: [
      {
        id: 'redox-burette-prep',
        target: 'redox-burette-assembly',
        title: {
          ar: '1. ملء السحاحة وإخراج الفقاعة',
          en: '1. Fill Burette & Bleed Tip Bubble',
        },
        instruction: {
          ar: 'اسحب قارورة المحلول فوق قمع السحاحة، ضع كأس النفايات أسفل الطرف، وأدر الصنبور لإخراج فقاعة الهواء.',
          en: 'Drag the titrant bottle over the funnel, park the waste beaker under the tip, and rotate the stopcock to bleed the bubble.',
        },
      },
      {
        id: 'redox-permang-endpoint',
        target: 'redox-flask-assembly',
        title: {
          ar: '2. التحميض والتسخين والرج الدائري',
          en: '2. Acidify, Heat & Swirl Endpoint',
        },
        instruction: {
          ar: 'اسحب 1 M H₂SO₄ إلى الدورق (تجنّب HCl)، سخّن الأوكسالات إلى 60–70 °C، وعاير حتى وردي باهت.',
          en: 'Drag 1 M H₂SO₄ into the flask (avoid HCl), heat oxalate to 60–70 °C, and titrate to persistent pale pink.',
        },
      },
      {
        id: 'redox-iodometry-starch',
        target: 'burette-loupe-overlay',
        title: {
          ar: '3. قراءة مستوى العين والنشا المتأخر',
          en: '3. Eye-Level Reading & Late Starch',
        },
        instruction: {
          ar: 'حرّك مؤشر العين على 0° لقراءة الحد العلوي لـ KMnO₄ أو القاع لـ Na₂S₂O₃، وأضف النشا بعد 70% من التكافؤ.',
          en: 'Align the eye slider to 0° (top edge for KMnO₄, bottom for Na₂S₂O₃) and add starch past 70% V_eq.',
        },
      },
    ],
  },
  'anatomy-cardiac-ecg': {
    id: 'anatomy-cardiac-ecg',
    steps: [
      {
        id: 'ecg-leads',
        target: 'ecg-leads',
        title: {
          ar: '1. تثبيت أقطاب الأطراف',
          en: '1. Place Limb Electrodes',
        },
        instruction: {
          ar: 'اسحب الأقطاب إلى مواضعها التشريحية القياسية للحصول على تخطيط \u2066ECG\u2069 صافٍ دون تشويش.',
          en: 'Drag the electrodes to their standard anatomical sites to capture a clean, low-artifact ECG trace.',
        },
      },
      {
        id: 'ecg-monitor',
        target: 'ecg-monitor',
        title: {
          ar: '2. تحليل موجات P-QRS-T',
          en: '2. Analyze P-QRS-T Waves',
        },
        instruction: {
          ar: 'راقب الشاشة وقِس فترة \u2066PR (120–200 ms)\u2069 وعرض \u2066QRS (< 120 ms)\u2069 والسعة بوحدة \u2066mV\u2069.',
          en: 'Inspect the monitor to measure PR interval (120–200 ms), QRS width (< 120 ms), and amplitude in mV.',
        },
      },
      {
        id: 'ecg-workload',
        target: 'ecg-workload',
        title: {
          ar: '3. مقارنة الراحة والجهد',
          en: '3. Compare Rest vs. Exercise',
        },
        instruction: {
          ar: 'فعّل وضع الجهد لملاحظة ارتفاع معدل النبض (\u2066BPM\u2069) والنتاج القلبي (\u2066L/min\u2069).',
          en: 'Toggle the sympathetic exercise load to observe heart rate (BPM) and cardiac output (L/min) changes.',
        },
      },
    ],
  },
};

export const ALL_SPOTLIGHT_TOUR_IDS: readonly SpotlightTourId[] = Object.keys(
  SPOTLIGHT_TOURS
) as SpotlightTourId[];

const SPOTLIGHT_ALIAS_MAP: Readonly<Record<string, SpotlightTourId>> = {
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
  'lal-gel-clot': 'lal-gel-clot',
  'lal-endotoxin': 'lal-gel-clot',
  'sterility-membrane-filtration': 'sterility-membrane-filtration',
  'water-membrane-filtration': 'water-membrane-filtration',
  'sandwich-elisa': 'sandwich-elisa',
  'medical-elisa-hormone': 'sandwich-elisa',
  'rapid-biochem-id': 'rapid-biochem-id',
  'food-plate-count': 'food-plate-count',
  'kirby-bauer-ast': 'kirby-bauer-ast',
  'usp81-well-diffusion': 'usp81-well-diffusion',
  'imvic-tsi-id': 'imvic-tsi-id',
  'ziehl-neelsen-afb': 'ziehl-neelsen-afb',
  'growth-promotion-test': 'growth-promotion-test',
  'antimicrobial-effectiveness-test': 'antimicrobial-effectiveness-test',
  'mpn-coliform-detection': 'mpn-coliform-detection',
  'surface-hygiene-swabbing': 'surface-hygiene-swabbing',
  'salmonella-detection': 'salmonella-detection',
  'urine-culture-cled': 'urine-culture-cled',
  'mic-broth-microdilution': 'mic-broth-microdilution',
  'cosmetics-iso11930-challenge': 'cosmetics-iso11930-challenge',
  'cleanroom-em-usp1116': 'cleanroom-em-usp1116',
  'cosmetics-iso21149-enumeration': 'cosmetics-iso21149-enumeration',
  'bod5-water-demand': 'bod5-water-demand',
  'disinfectant-efficacy-en1276': 'disinfectant-efficacy-en1276',
  'legionella-iso11731': 'legionella-iso11731',
  'standard-solution-dilution': 'standard-solution-dilution',
  'calorimetry-thermochemistry': 'calorimetry-thermochemistry',
  'iodine-clock-kinetics': 'iodine-clock-kinetics',
  'equilibrium-ksp-qualitative': 'equilibrium-ksp-qualitative',
  'redox-titration': 'redox-titration',
  'anatomy-cardiac-ecg': 'anatomy-cardiac-ecg',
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

export function resolveSpotlightTourId(
  missionId: string | null | undefined,
  instrumentSimulatorId?: string | null
): SpotlightTourId | null {
  if (instrumentSimulatorId && SPOTLIGHT_ALIAS_MAP[instrumentSimulatorId]) {
    return SPOTLIGHT_ALIAS_MAP[instrumentSimulatorId];
  }
  if (missionId && SPOTLIGHT_ALIAS_MAP[missionId]) {
    return SPOTLIGHT_ALIAS_MAP[missionId];
  }
  return null;
}

export const LAB_MODE_SPOTLIGHT_STEP: SpotlightStep = {
  id: 'spotlight-lab-mode-toggle',
  target: 'lab-mode-toggle',
  title: {
    ar: 'وضع التدريب والامتحان',
    en: 'Training vs. Exam Mode',
  },
  instruction: {
    ar: 'تعلّم الخطوات بأمان في وضع التدريب، وعندما تكون مستعداً انتقل إلى وضع الامتحان: هناك يمكنك عمل ما تشاء بحرية تامة كما في المخبر الحقيقي دون تنبيهات مسبقة، لتكتشف أثر كل قرار أو خطأ في التقرير التحليلي النهائي.',
    en: "Learn step-by-step in Training Mode. When you're ready, switch to Exam Mode—where you are completely free to act however you want just like in a real lab, with no hand-holding, and every decision or mistake shapes your final diagnostic report.",
  },
};

export function getSpotlightTour(
  tourId: SpotlightTourId | null | undefined
): SpotlightTourDefinition | null {
  if (!tourId) return null;
  const base = SPOTLIGHT_TOURS[tourId];
  if (!base) return null;
  if (base.steps.some((step) => step.target === LAB_MODE_SPOTLIGHT_STEP.target)) {
    return base;
  }
  return {
    ...base,
    steps: [...base.steps, LAB_MODE_SPOTLIGHT_STEP],
  };
}

export const DISMISSED_SPOTLIGHT_TOURS_STORAGE_KEY =
  'labcraft_dismissed_spotlight_tours_v1';

function sanitizeDismissedTourIds(raw: unknown): SpotlightTourId[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw.filter(
        (item): item is SpotlightTourId =>
          typeof item === 'string' && item in SPOTLIGHT_TOURS
      )
    )
  );
}

export function readDismissedSpotlightTours(
  storage: StorageLike | null = getSafeLocalStorage()
): SpotlightTourId[] {
  return safeStorageGetJson<SpotlightTourId[]>(
    storage,
    DISMISSED_SPOTLIGHT_TOURS_STORAGE_KEY,
    sanitizeDismissedTourIds,
    []
  );
}

export function isSpotlightTourDismissed(
  tourId: SpotlightTourId,
  storage: StorageLike | null = getSafeLocalStorage()
): boolean {
  return readDismissedSpotlightTours(storage).includes(tourId);
}

export function setSpotlightTourDismissed(
  tourId: SpotlightTourId,
  dismissed: boolean,
  storage: StorageLike | null = getSafeLocalStorage()
): SpotlightTourId[] {
  const current = new Set(readDismissedSpotlightTours(storage));
  if (dismissed) {
    current.add(tourId);
  } else {
    current.delete(tourId);
  }
  const next = Array.from(current);
  safeStorageSetJson(storage, DISMISSED_SPOTLIGHT_TOURS_STORAGE_KEY, next);
  return next;
}

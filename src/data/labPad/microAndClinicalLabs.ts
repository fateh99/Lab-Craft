import type { LabPadContent } from '../../types/labDiagnostics';

export const MICRO_AND_CLINICAL_LAB_PAD = {
  'micro-isolation-identification': {
    labId: 'micro-isolation-identification',
    title: {
      ar: 'العزل الميكروبي والتشخيص التفريقي (6 أوساط)',
      en: 'Microbial Isolation & Differential Identification',
    },
    trackLabel: { ar: 'الأحياء الدقيقة', en: 'Microbiology' },
    standardCode: 'USP <61> / <62> • EP 2.6.12 / 2.6.13',
    overview: {
      objective: {
        ar: 'عزل مستعمرات بكتيرية أو فطرية منفردة نقية باستخدام التخطيط الرباعي المعقم على الوسط العام أو الانتقائي التفريقي المناسب.',
        en: 'Isolate discrete, pure microbial colonies via aseptic 4-quadrant loop streaking on the appropriate general or selective-differential agar medium.',
      },
      importance: {
        ar: 'يمثّل العزل النقي الأساس الأول في كل مختبر أحياء دقيقة سريري أو دوائي لمنع التلوث المختلط وضمان دقة التعريف والعدّ.',
        en: 'Pure single-colony isolation is the cornerstone of clinical and pharmaceutical microbiology to eliminate mixed interference before identification.',
      },
      specimenContext: {
        ar: 'مرق TSB، مزرعة آغار مائل، طبق رئيسي مختلط، أو مسحة سريرية للتحري عن S. aureus أو E. coli أو Salmonella أو P. aeruginosa أو الخمائر.',
        en: 'TSB broth, agar slant, mixed master plate, or clinical swab targeting S. aureus, E. coli, Salmonella, P. aeruginosa, or yeasts/molds.',
      },
      keyEquipment: [
        { ar: 'أطباق بتري معقمة (TSA, SDA, MSA, MAC, XLD, CET)', en: 'Sterile Petri dishes (TSA, SDA, MSA, MAC, XLD, CET)' },
        { ar: 'عروة تلقيح معدنية وموقد بنزن للتعقيم الحراري', en: 'Nichrome inoculating loop & Bunsen burner' },
        { ar: 'حاضنة ميكروبية مضبوطة الحرارة (مقلوبة)', en: 'Temperature-controlled microbiology incubator (inverted)' },
      ],
    },
    missions: [
      {
        id: 'select-medium',
        order: 1,
        guidedTitle: {
          ar: 'اسحب طبق الوسط الغذائي المناسب لهدف العزل إلى منطقة العمل الوسطى.',
          en: 'Drag the target agar medium dish onto the central sterile work zone.',
        },
        realisticTitle: {
          ar: 'اختر الوسط الغذائي الملائم للعينة وجهّز منطقة التخطيط.',
          en: 'Select the appropriate culture medium and prepare the streaking zone.',
        },
        guidedHint: {
          ar: 'استخدم MSA لـ S. aureus، MAC أو XLD للمعويات، CET لـ P. aeruginosa، و SDA للفطريات.',
          en: 'Use MSA for S. aureus, MAC/XLD for enterics, CET for P. aeruginosa, and SDA for fungi.',
        },
      },
      {
        id: 'ignite-and-flame',
        order: 2,
        guidedTitle: {
          ar: 'أشعل موقد بنزن وعقّم العروة حتى الاحمرار ثم برّدها قبل لمس اللقاح.',
          en: 'Ignite the Bunsen burner, flame the loop until red-hot, and cool it before pickup.',
        },
        realisticTitle: {
          ar: 'عقّم أداة التلقيح حرارياً وهيّئها لنقل اللقاح دون إتلاف الخلايا.',
          en: 'Sterilize the inoculating instrument thermally and prepare for viable pickup.',
        },
        guidedHint: {
          ar: 'برّد العروة بالهواء أو بلمس حافة فارغة من الآغار لتفادي حرق البكتيريا (Sizzle).',
          en: 'Allow loop cooling or touch a blank agar rim to avoid incinerating bacteria.',
        },
      },
      {
        id: 'aseptic-pickup',
        order: 3,
        guidedTitle: {
          ar: 'افتح الأنبوب، مرّر فوهته على اللهب، التقط اللقاح، وأعد تسخين الفوهة والإغلاق.',
          en: 'Uncap source tube, flame neck, collect inoculum, re-flame neck, and recap.',
        },
        realisticTitle: {
          ar: 'انقل اللقاح من المصدر المحدد مع الحفاظ على عقامة الفوهة والمصدر.',
          en: 'Collect inoculum from the specimen source under full aseptic discipline.',
        },
      },
      {
        id: 'streak-q1-q4',
        order: 4,
        guidedTitle: {
          ar: 'خطّط الأرباع Q1 → Q2 → Q3 → Q4 مع تعقيم العروة وتبريدها بين كل ربع.',
          en: 'Streak quadrants Q1 → Q2 → Q3 → Q4, flaming and cooling the loop between every quadrant.',
        },
        realisticTitle: {
          ar: 'نفّذ التخطيط الرباعي المتسلسل لتخفيف الحمل الجرثومي على الطبق.',
          en: 'Perform sequential 4-quadrant streaking to progressively dilute the microbial load.',
        },
      },
      {
        id: 'incubate-inverted',
        order: 5,
        guidedTitle: {
          ar: 'أغلق الغطاء، اقلب الطبق، عقّم العروة النهائية، واحضنه عند الحرارة والزمن القياسيين.',
          en: 'Close lid, invert dish, post-flame loop, and incubate at standard temperature & duration.',
        },
        realisticTitle: {
          ar: 'أنهِ التأمين العقمي للأدوات وأدخل الطبق إلى الحاضنة بالوضعية وبارامترات النمو المناسبة.',
          en: 'Complete post-run instrument sterilization and incubate under proper plate orientation and parameters.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'تعتمد طريقة التخطيط الرباعي على التخفيف الميكانيكي المتدرج: كل تعقيم للعروة بعد ربع معين يترك عدداً أقل من الخلايا المسحوبة من حافة الربع السابق حتى تنفصل خلايا مفردة في الربع الرابع (CFU واحد = مستعمرة نقية).',
        en: 'Four-quadrant streaking achieves progressive mechanical dilution: re-sterilizing the loop between quadrants leaves only a thin edge of inoculum carried into the next quadrant until isolated single cells form pure colonies.',
      },
      mechanism: {
        ar: 'الأوساط الانتقائية تثبّط الميكروبات المنافسة (مثل 7.5% NaCl في MSA أو أملاح الصفراء في MacConkey أو السيتريميد في CET)، بينما تكشف الأوساط التفريقية الخصائص الأيضية بتحوّل مؤشر pH أو إنتاج H₂S.',
        en: 'Selective agents suppress competing flora (7.5% NaCl in MSA, bile salts in MacConkey, cetrimide in CET), while differential indicators reveal fermentation or H₂S production.',
      },
      equations: [
        {
          formula: 'N(Q_k) = N(Q_{k-1}) × Carryover Factor (≈ 0.05 – 0.15)',
          description: {
            ar: 'انخفاض الحمل البكتيري أسيّاً عبر الأرباع الأربعة عند تعقيم العروة بين كل ربع.',
            en: 'Exponential microbial load dilution across quadrants when flaming between passes.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'العزل النقي', en: 'Single-Colony Isolation' },
          limit: 'Q3 / Q4 ≥ 5 isolated colonies',
        },
        {
          parameter: { ar: 'حرارة حضن البكتيريا / الفطريات', en: 'Incubation Temp (Bacteria / Fungi)' },
          limit: '30–35 °C (Bacteria) / 20–25 °C (Fungi)',
        },
        {
          parameter: { ar: 'وضعية الطبق في الحاضنة', en: 'Plate Orientation' },
          limit: 'Inverted (Agar-Side Up)',
          note: { ar: 'يمنع سقوط قطرات التكثف على المستعمرات.', en: 'Prevents condensation droplets from smearing colonies.' },
        },
      ],
      pitfalls: [
        {
          ar: 'عدم تعقيم العروة بين Q1 و Q4 يحول الطبق إلى نمو متكدس متصل دون مستعمرات منفصلة.',
          en: 'Skipping loop flaming between Q1–Q4 prevents dilution and yields confluent growth with zero isolated colonies.',
        },
        {
          ar: 'ملامسة اللقاح بعروة ساخنة بدرجة الاحمرار يحرق الخلايا ويسبب فشلاً في النمو.',
          en: 'Touching cells with a red-hot uncooled loop incinerates the inoculum and causes false no-growth.',
        },
      ],
    },
  },

  'micro-gram-stain': {
    labId: 'micro-gram-stain',
    title: {
      ar: 'صبغة غرام والمجهر الضوئي ثلاثي الأبعاد',
      en: 'Gram Staining & 3D Optical Microscopy',
    },
    trackLabel: { ar: 'الأحياء الدقيقة', en: 'Microbiology' },
    standardCode: 'CLSI M2 / USP <62> / Standard Gram Protocol',
    overview: {
      objective: {
        ar: 'تنفيذ صبغة غرام التفريقية يدوياً وفحص الشكل الخلوي والتجمع تحت المجهر الضوئي 3D حتى العدسة الزيتية 100×.',
        en: 'Execute manual differential Gram staining and inspect cellular morphology under a 3D optical microscope up to 100× oil immersion.',
      },
      importance: {
        ar: 'يُعد تلوين غرام الفحص الأولي الأسرع لتوجيه المضادات الحيوية السريرية وتحديد ملوثات خطوط الإنتاج الدوائي.',
        en: 'Gram staining provides the fastest preliminary differentiation to guide clinical therapy and cleanroom contamination investigations.',
      },
      specimenContext: {
        ar: 'مسحة بكتيرية من مستعمرة نقية (مكورات موجبة لغرام أو عصيات سالبة لغرام أو خلايا خمائرية).',
        en: 'Bacterial smear from a pure colony (Gram-positive cocci, Gram-negative bacilli, or yeast cells).',
      },
      keyEquipment: [
        { ar: 'طقم صبغة غرام (Crystal Violet, Iodine, 95% Ethanol, Safranin)', en: 'Gram stain kit (Crystal Violet, Iodine, 95% Ethanol, Safranin)' },
        { ar: 'موقد بنزن وشريحة زجاجية نظيفة وزيت الغمر', en: 'Bunsen burner, clean glass slide & immersion oil' },
        { ar: 'مجهر ضوئي مركب 3D بعدسات 4×, 10×, 40×, 100×', en: '3D compound microscope (4×, 10×, 40×, 100× objectives)' },
      ],
    },
    missions: [
      {
        id: 'heat-fix-smear',
        order: 1,
        guidedTitle: {
          ar: 'حضّر المسحة البكتيرية على الشريحة وثبّتها بلطف فوق لهب موقد بنزن.',
          en: 'Prepare the smear on the slide and gently heat-fix over the Bunsen flame.',
        },
        realisticTitle: {
          ar: 'حضّر الشريحة وثبّت الخلايا قبل بدء التلوين.',
          en: 'Prepare and fix the microbial smear prior to staining.',
        },
      },
      {
        id: 'primary-and-mordant',
        order: 2,
        guidedTitle: {
          ar: 'أضف بنفسج الكريستال (60 ثانية) ثم اليود (60 ثانية) لتثبيت معقّد CV-I داخل الجدار.',
          en: 'Apply Crystal Violet (60 s), rinse, then Gram Iodine mordant (60 s) to form CV–I complexes.',
        },
        realisticTitle: {
          ar: 'نفّذ مرحلة الصبغة الأولية والمثبّت بالتوقيت القياسي مع الشطف بينهما.',
          en: 'Apply the primary stain and mordant with proper timing and water rinses.',
        },
      },
      {
        id: 'decolorize-and-counterstain',
        order: 3,
        guidedTitle: {
          ar: 'اغسل بالكحول 95% بسرعة (10–15 ثانية) ثم أضف الصبغة المضادة Safranin (45 ثانية).',
          en: 'Decolorize briefly with 95% ethanol (10–15 s), rinse immediately, then counterstain with Safranin (45 s).',
        },
        realisticTitle: {
          ar: 'أزل اللون بالمذيب العضوي بزمن منضبط ثم طبّق الصبغة المضادة.',
          en: 'Perform timed decolorization followed by the secondary counterstain.',
        },
        guidedHint: {
          ar: 'الإفراط في غسل الكحول يُحوّل الموجبة لغرام إلى حمراء كاذبة.',
          en: 'Over-decolorizing strips CV–I from Gram-positive walls, causing false Gram-negative pink cells.',
        },
      },
      {
        id: 'mount-and-focus-100x',
        order: 4,
        guidedTitle: {
          ar: 'ثبّت الشريحة على مسرح المجهر، بئّر تدريجياً 4×→10×→40×، ثم أضف قطرة زيت الغمر لـ 100×.',
          en: 'Mount slide on stage, focus sequentially 4×→10×→40×, then add immersion oil for 100×.',
        },
        realisticTitle: {
          ar: 'ركّب الشريحة على المجهر وتدرّج في العدسات الشيئية حتى الغمر الزيتي.',
          en: 'Mount the stained slide and advance objective magnification cleanly to oil immersion.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'تحتفظ البكتيريا الموجبة لصبغة غرام بمعقّد البنفسج البلوري–اليود داخل طبقة الببتيدوغليكان السميكة بعد انكماشها بالكحول (لون بنفسجي داكن)، بينما تفقد السالبة لغرام المعقد عبر غشائها الخارجي الدهني فتتلوّن بالسفرانين (وردي/أحمر).',
        en: 'Thick peptidoglycan in Gram-positive bacteria dehydrates during ethanol wash and traps the large Crystal Violet–Iodine complex (purple), whereas thin peptidoglycan + lipid outer membrane in Gram-negative cells releases CV–I and takes up Safranin (pink/red).',
      },
      mechanism: {
        ar: 'يعمل زيت الغمر (معامل انكسار n ≈ 1.515 مطابق للزجاج) على منع تشتّت الضوء بين الشريحة والعدسة 100× فتزداد الفتحة العددية NA ودقة الفصل المجهري.',
        en: 'Immersion oil matches glass refractive index (n ≈ 1.515), eliminating air-gap light refraction at 100× and maximizing Numerical Aperture (NA) resolution.',
      },
      equations: [
        {
          formula: 'd_min = 0.61 × λ / NA   (NA_oil ≈ 1.25 – 1.40)',
          description: {
            ar: 'حدّ الفصل البصري للمجهر الضوئي عند استخدام زيت الغمر.',
            en: 'Abbe optical resolution limit with oil immersion objective.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'النتيجة الموجبة لغرام (Gram +)', en: 'Gram-Positive Appearance' },
          limit: 'Deep Violet / Purple',
        },
        {
          parameter: { ar: 'النتيجة السالبة لغرام (Gram −)', en: 'Gram-Negative Appearance' },
          limit: 'Pink / Red',
        },
        {
          parameter: { ar: 'زمن الغسل بالكحول 95%', en: '95% Ethanol Decolorization' },
          limit: '10 – 15 seconds',
        },
      ],
      pitfalls: [
        {
          ar: 'ترك الكحول > 30 ثانية يؤدي لإزالة اللون الكاذب وظهور المكورات الموجبة باللون الوردي.',
          en: 'Leaving ethanol > 30 s over-decolorizes Gram-positive cocci into false pink cells.',
        },
        {
          ar: 'استخدام مقبض التبئير الخشن (Coarse) عند العدسة 100× قد يحطّم الشريحة أو يخدش العدسة.',
          en: 'Using the coarse focus knob under 40×/100× risks cracking the glass slide.',
        },
      ],
    },
  },

  'bio-mitosis-microscopy': {
    labId: 'bio-mitosis-microscopy',
    title: {
      ar: 'رصد مراحل الانقسام المتساوي بالمجهر الضوئي',
      en: 'Observing Mitosis Phases Under the Optical Microscope',
    },
    trackLabel: { ar: 'البيولوجيا الخلوية', en: 'Cell Biology' },
    standardCode: 'Cytology & Mitotic Index Assay',
    overview: {
      objective: {
        ar: 'تحضير شريحة القمة النامية بالسحق (Squash) أو مقطع الأريمة الحيوانية، رصد أطوار الانقسام المتساوي الخمسة، وحساب المؤشر الانقسامي MI.',
        en: 'Prepare an apical meristem squash or animal blastula slide, identify all 5 cell-cycle phases under 3D microscopy, and compute the Mitotic Index (MI).',
      },
      importance: {
        ar: 'يُستخدم المؤشر الانقسامي في أبحاث السرطان وعلم السموم الوراثية والنباتية لقياس سرعة تكاثر الأنسجة.',
        en: 'Mitotic Index quantifies tissue proliferation rates in oncology pathology, genotoxicity, and plant meristem assays.',
      },
      specimenContext: {
        ar: 'قمة جذر البصل، أريمة سمك الوايت فيش، أو قمة جذر الفول.',
        en: 'Onion root tip, Whitefish blastula, or Broad bean meristem.',
      },
      keyEquipment: [
        { ar: 'محلول 1N HCl لتفكيك الصفيحة الوسطى وصبغة الأسيتو-أورسين', en: '1N HCl maceration & Aceto-orcein nuclear stain' },
        { ar: 'شريحة وغطاء زجاجي للضغط الأحادي الطبقة', en: 'Glass slide & coverslip for monolayer squash' },
        { ar: 'مجهر ضوئي 3D بالعدسات 10× و 40×', en: '3D brightfield microscope (10× & 40× objectives)' },
      ],
    },
    missions: [
      {
        id: 'excise-and-stain',
        order: 1,
        guidedTitle: {
          ar: 'اقطع 1–2 مم من القمة النامية، عالجها بـ HCl ثم صبغها وافردها بالسحق اللطيف.',
          en: 'Excise 1–2 mm of apical tip, hydrolyze with HCl, stain, and squash gently into a monolayer.',
        },
        realisticTitle: {
          ar: 'حضّر الشريحة النسيجية للصبغ والفرد أحادي الطبقة.',
          en: 'Prepare, stain, and gently flatten the specimen into a single-cell layer.',
        },
      },
      {
        id: 'focus-microscope',
        order: 2,
        guidedTitle: {
          ar: 'اضبط الإضاءة والمكثف وبئّر القمة النامية عند 40× لملاحظة الكروموسومات.',
          en: 'Adjust illumination/condenser and focus the meristem zone at 40× to resolve chromosomes.',
        },
        realisticTitle: {
          ar: 'وجّه المجهر إلى منطقة الانقسام النشط وحقّق وضوحاً بصرياً للأنوية.',
          en: 'Focus onto the active division zone and optimize optical contrast.',
        },
      },
      {
        id: 'tag-phases-and-mi',
        order: 3,
        guidedTitle: {
          ar: 'وسّم الخلايا في الأطوار (البيني، التمهيدي، الاستوائي، الانفصالي، النهائي) واحسب MI.',
          en: 'Tag cells across Interphase, Prophase, Metaphase, Anaphase & Telophase and compute MI.',
        },
        realisticTitle: {
          ar: 'صنّف الخلايا المرصودة حسب أطوار دورة الخلية واحسب النسبة المئوية للانقسام.',
          en: 'Classify observed cells by mitotic stage and calculate the Mitotic Index.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'يحفظ الانقسام المتساوي (Mitosis) ثبات العدد الصبغي (2n → 2n) عبر تكثّف الكروماتين، اصطفافه في اللوحة الاستوائية، انفصال الكروماتيدات الشقيقة، ثم الانقسام السيتوبلازمي.',
        en: 'Mitosis preserves diploid chromosome number (2n → 2n) through prophase condensation, metaphase equatorial alignment, anaphase chromatid separation, and telophase cytokinesis.',
      },
      mechanism: {
        ar: 'في الخلايا النباتية تتكوّن صفيحة خلوية من الحويصلات (Cell Plate)، بينما يتشكّل في الحيوانية أخدود انقسام (Cleavage Furrow) بمساعدة المريكزات.',
        en: 'Plant cells divide via a central vesicle-derived Cell Plate, whereas animal cells constrict via a contractile actin Cleavage Furrow anchored by centrioles.',
      },
      equations: [
        {
          formula: 'MI (%) = [ (P + M + A + T) / Total Cells ] × 100%',
          description: {
            ar: 'المؤشر الانقسامي = نسبة الخلايا المنقسمة إلى إجمالي الخلايا المعدودة.',
            en: 'Mitotic Index = fraction of cells actively in mitosis out of total cells scored.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'الأطوار المرصودة', en: 'Identified Phases' },
          limit: 'Interphase + P + M + A + T (All 5)',
        },
        {
          parameter: { ar: 'المؤشر الانقسامي المتوقع في القمة النامية', en: 'Typical Meristem MI' },
          limit: '15% – 45%',
        },
      ],
      pitfalls: [
        {
          ar: 'السحق الجانبي مع تحريك الغطاء يمزّق الخلايا ويشوّه مظهر اللوحة الاستوائية.',
          en: 'Sliding the coverslip laterally during squashing shears cells and distorts metaphase plates.',
        },
      ],
    },
  },

  'sandwich-elisa': {
    labId: 'sandwich-elisa',
    title: {
      ar: 'اختبار الإليزا الشطيري (Sandwich ELISA)',
      en: 'Sandwich ELISA Assay (HRP / TMB)',
    },
    trackLabel: { ar: 'التحاليل الطبية', en: 'Clinical & Hormonal' },
    standardCode: 'USP <1103> / ISO 15189 / CLSI EP12',
    overview: {
      objective: {
        ar: 'الكشف المناعي الكمي عن المستضد المستهدف في عينة مريض باستخدام طريقة Sandwich ELISA وقراءة الامتصاصية عند 450 nm.',
        en: 'Detect and classify a target antigen in a patient specimen via Sandwich ELISA and 450 nm microplate optical density readout.',
      },
      importance: {
        ar: 'المقايسة المناعية المرتبطة بالإنزيم هي المعيار التشخيصي الأساسي للهرمونات والفيروسات والواسمات الحيوية.',
        en: 'Sandwich ELISA is the gold-standard clinical immunoassay for infectious antigens, hormones, and biotherapeutic biomarkers.',
      },
      specimenContext: {
        ar: 'مصل مريض مجهول مع الشاهد السالب (NC) والشاهد الموجب (PC) في شريط آبار مطلي مسبقاً بالجسم المضاد الملتقط.',
        en: 'Unknown patient serum alongside Negative Control (NC) and Positive Control (PC) in capture-antibody-coated microwells.',
      },
      keyEquipment: [
        { ar: 'شريط 8 آبار مطلي مسبقاً مع ماصة دقيقة وأطراف معقمة', en: 'Pre-coated 8-well strip, micropipette & sterile tips' },
        { ar: 'جسم مضاد كاشف مرتبط بإنزيم HRP ومحلول غسيل PBST', en: 'HRP-conjugated detection antibody & PBST wash buffer' },
        { ar: 'ركيزة TMB ومحلول إيقاف 1M H₂SO₄ وقارئ صفيحات 450 nm', en: 'TMB substrate, 1M H₂SO₄ stop solution & 450 nm reader' },
      ],
    },
    missions: [
      {
        id: 'dispense-controls-sample',
        order: 1,
        guidedTitle: {
          ar: 'وزّع 100 µL من الشاهد السالب NC والموجب PC وعينة المريض مع تبديل الطرف بين كل بئر.',
          en: 'Dispense 100 µL of NC, PC, and Patient Sample into assigned wells using fresh sterile tips.',
        },
        realisticTitle: {
          ar: 'أضف الشواهد المرجعية وعينة المريض إلى الآبار المخصصة مع منع التلوث المتبادل.',
          en: 'Load reference controls and patient specimen into target wells without cross-contamination.',
        },
      },
      {
        id: 'hrp-and-3x-wash',
        order: 2,
        guidedTitle: {
          ar: 'أضف إنزيم HRP، احضن عند 37 °C، ثم اغسل الشريط 3 دورات كاملة لإزالة غير المرتبط.',
          en: 'Add HRP conjugate, incubate at 37 °C, and execute 3 complete wash cycles.',
        },
        realisticTitle: {
          ar: 'نفّذ ارتباط الكاشف الإنزيمي واغسل الآبار بالدورات المقررة.',
          en: 'Bind the enzyme-linked conjugate and perform complete plate washing.',
        },
      },
      {
        id: 'tmb-and-stop',
        order: 3,
        guidedTitle: {
          ar: 'أضف ركيزة TMB في الظلام (لون أزرق) ثم أوقف التفاعل بـ 1M H₂SO₄ (تحوّل أصفر ساطع).',
          en: 'Develop TMB substrate in the dark (blue), then quench with 1M H₂SO₄ (instant yellow shift).',
        },
        realisticTitle: {
          ar: 'طوّر التفاعل اللوني بالركيزة ثم أوقفه كيميائياً قبل القراءة الضوئية.',
          en: 'Develop the colorimetric reaction and chemically stop enzymatic turnover.',
        },
      },
      {
        id: 'read-450-verdict',
        order: 4,
        guidedTitle: {
          ar: 'اقرأ OD 450 nm، تحقّق من صلاحية NC (<0.15) و PC (≥0.80)، وطبق Cut-Off = NC + 0.15.',
          en: 'Read OD 450 nm, validate NC (<0.15) & PC (≥0.80), and compare Sample vs. Cut-Off = NC + 0.15.',
        },
        realisticTitle: {
          ar: 'قِس الكثافة الضوئية عند الطول الموجي المخصص وأصدر قرار الصلاحية والتشخيص.',
          en: 'Measure microplate absorbance and issue the control-validated clinical verdict.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'يُحصر المستضد بين جسمين مضادين نوعيين (شطيرة مناعية). يقوم إنزيم HRP بأكسدة TMB بوجود H₂O₂ لإعطاء ناتج أزرق، ثم يحوّل حمض الكبريتيك الوسط إلى ناتج ثنائي أمين أصفر يُقاس بدقة عند 450 nm.',
        en: 'Antigen is sandwiched between capture and HRP-detection antibodies. HRP oxidizes TMB to a blue radical intermediate; 1M H₂SO₄ stops catalysis and converts chromogen to yellow diimine with peak absorbance at 450 nm.',
      },
      mechanism: {
        ar: 'الغسيل المتكرر (3×) أساسي لإزالة أجسام HRP المضادة الطافية، وإلا تأكسدت TMB داخل البئر السالب مسببة خلفية لونية مرتفعة وإيجابية كاذبة.',
        en: 'Thorough 3× washing removes unbound HRP conjugate; residual enzyme oxidizes TMB in negative wells, creating high background OD and false-positive results.',
      },
      equations: [
        {
          formula: 'Cut-Off = OD₄₅₀(NC) + 0.15',
          description: {
            ar: 'العتبة التشخيصية للتمييز بين العينة التفاعلية (الإيجابية) والسلبية.',
            en: 'Diagnostic threshold separating reactive (positive) from non-reactive samples.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'الشاهد السالب (NC)', en: 'Negative Control (NC)' },
          limit: 'OD₄₅₀ < 0.150',
        },
        {
          parameter: { ar: 'الشاهد الموجب (PC)', en: 'Positive Control (PC)' },
          limit: 'OD₄₅₀ ≥ 0.800',
        },
        {
          parameter: { ar: 'عدد دورات الغسيل الإلزامي', en: 'Mandatory Wash Cycles' },
          limit: '≥ 3 full cycles',
        },
      ],
      pitfalls: [
        {
          ar: 'إهمال غسل البئر أو تكرار الطرف يرفع امتصاصية الشاهد السالب ويفسد صلاحية اللوحة.',
          en: 'Skipping wash cycles or reusing tips elevates NC background and invalidates the ELISA plate.',
        },
      ],
    },
  },

  'pcr-gel-electrophoresis': {
    labId: 'pcr-gel-electrophoresis',
    title: {
      ar: 'تفاعل PCR والترحيل الكهربائي للـ DNA',
      en: 'PCR Amplification & Gel Electrophoresis',
    },
    trackLabel: { ar: 'التشخيص الجزيئي', en: 'Molecular Diagnostics' },
    standardCode: 'CLSI MM03 / MIQE PCR & Agarose Gel SOP',
    overview: {
      objective: {
        ar: 'تضخيم مقطع DNA مستهدف (500 bp) باستخدام جهاز التدوير الحراري وفصله عبر هلام الأغاروز مقارنة بسلم الـ DNA والشاهد السالب.',
        en: 'Amplify a 500 bp target gene via 30-cycle PCR and resolve amplicons on agarose gel against a DNA ladder and Negative Control.',
      },
      importance: {
        ar: 'يجمع PCR مع الترحيل الكهربائي بين الحساسية العالية للكشف الجيني والتحقق الحجمي الدقيق لمنع الإيجابيات الكاذبة.',
        en: 'Coupling PCR with gel electrophoresis delivers high-sensitivity genetic detection alongside strict amplicon size verification.',
      },
      specimenContext: {
        ar: 'حمض DNA مستخلص من عينة مريض + شاهد سالب خالٍ من القالب (NTC) محضّران على الثلج.',
        en: 'Extracted patient template DNA + No-Template Negative Control (NTC) assembled on ice.',
      },
      keyEquipment: [
        { ar: 'ماصة دقيقة وأطراف مرشّحة معقمة وأنابيب 0.2 mL على الثلج', en: 'Micropipette, sterile tips & 0.2 mL PCR tubes on ice' },
        { ar: 'جهاز التدوير الحراري (96 بئراً) بغطاء ساخن 105 °C', en: '96-well thermal cycler with 105 °C heated lid' },
        { ar: 'حوض الترحيل الكهربائي بجهد 100V ومصباح الأشعة فوق البنفسجية UV', en: 'Agarose gel tank (100V) & UV transilluminator' },
      ],
    },
    missions: [
      {
        id: 'prep-tubes-ice',
        order: 1,
        guidedTitle: {
          ar: 'وزّع المزيج على أنبوبي Sample و Negative Control على الثلج مع تبديل الطرف بعد كل سحب.',
          en: 'Load Sample DNA and Negative Control reactions on ice, changing sterile tips between tubes.',
        },
        realisticTitle: {
          ar: 'حضّر أنابيب التفاعل المبردة مع ضمان خلو الشاهد السالب من التلوث.',
          en: 'Assemble cooled PCR reaction tubes while protecting the negative control.',
        },
      },
      {
        id: 'program-cycler',
        order: 2,
        guidedTitle: {
          ar: 'برمج التدوير الحراري لـ 30 دورة: مسخ 95 °C، ارتباط 58 °C، واستطالة 72 °C.',
          en: 'Program 30 cycles: Denaturation 95 °C, Annealing 58 °C, Extension 72 °C.',
        },
        realisticTitle: {
          ar: 'اضبط درجات الحرارة القياسية لمراحل المسخ والارتباط والاستطالة وشغّل الدورات.',
          en: 'Configure denaturation, annealing, and extension temperatures and start cycling.',
        },
      },
      {
        id: 'load-and-wire-gel',
        order: 3,
        guidedTitle: {
          ar: 'حمّل السلم والعينات في آبار الأغاروز وصِل الأقطاب بقاعدة «الهجرة نحو الأحمر (+)» عند 100V.',
          en: 'Load Ladder & PCR products into gel wells, wire Black (−) to Red (+) ("Run to Red"), and run at 100V.',
        },
        realisticTitle: {
          ar: 'عبّئ آبار الهلام وصِل الأقطاب بالقطبية الصحيحة ثم نفّذ الترحيل الكهربائي.',
          en: 'Load agarose wells, connect electrodes with proper polarity, and run electrophoresis.',
        },
      },
      {
        id: 'uv-band-verdict',
        order: 4,
        guidedTitle: {
          ar: 'افحص الحزم بالـ UV: تأكد من حزمة 500 bp في العينة ونظافة بئر الشاهد السالب.',
          en: 'Inspect UV bands: verify the 500 bp amplicon in Sample and blank Negative Control lane.',
        },
        realisticTitle: {
          ar: 'اقرأ أطوال الحزم تحت الأشعة فوق البنفسجية وتحقق من الشواهد لإصدار التقرير.',
          en: 'Evaluate UV band sizes and control lanes to issue your molecular report.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'يضاعف إنزيم Taq Polymerase المقطع المحصور بين البادئين أسيّاً (2ⁿ نسخة). وفي الترحيل الكهربائي يهاجر DNA السالب الشحنة (مجموعات الفوسفات) نحو القطب الموجب الأحمر (+) بسرعة عكسية مع لوغاريتم طوله.',
        en: 'Thermostable Taq Polymerase amplifies the primer-flanked amplicon exponentially (2ⁿ copies). In agarose electrophoresis, negatively charged phosphate-backbone DNA migrates toward the red anode (+) inversely with log₁₀(base pairs).',
      },
      mechanism: {
        ar: 'حرارة الارتباط (58 °C) حرجة: ارتفاعها المفرط يمنع التصاق البادئات (No Band)، وانخفاضها الشديد يسمح بالارتباط غير النوعي وظهور حزم شاذة.',
        en: 'Annealing temperature (58 °C) is critical: too high prevents primer binding (no bands), while too low induces nonspecific priming smears.',
      },
      equations: [
        {
          formula: 'Copies = N₀ × 2ⁿ   (n = 30 cycles ≈ 1.07 × 10⁹× amplification)',
          description: {
            ar: 'التضاعف النظري لأعداد نسخ الـ DNA بعد 30 دورة حرارية.',
            en: 'Theoretical exponential DNA amplification over 30 thermal cycles.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'حرارة الارتباط (Annealing)', en: 'Annealing Temperature' },
          limit: '58 ± 1 °C',
        },
        {
          parameter: { ar: 'قطبية الترحيل الكهربائي', en: 'Electrode Polarity' },
          limit: 'Black (−) Wells → Red (+) Bottom',
        },
        {
          parameter: { ar: 'بئر الشاهد السالب (NTC)', en: 'Negative Control Lane' },
          limit: '0 bands (Clean)',
        },
      ],
      pitfalls: [
        {
          ar: 'عكس قطبي البطارية (الأحمر عند الآبار) يجعل الـ DNA يهاجر خارج الهلام في المحلول المنظم.',
          en: 'Reversing leads runs negatively charged DNA backward out of the wells into the buffer tank.',
        },
      ],
    },
  },

  'instrument-pcr-cycler': {
    labId: 'instrument-pcr-cycler',
    title: {
      ar: 'جهاز التدوير الحراري (PCR Thermal Cycler)',
      en: 'Thermal Cycler (PCR) Instrument Lab',
    },
    trackLabel: { ar: 'الأجهزة المخبرية', en: 'Lab Instruments' },
    standardCode: 'CLSI MM03 / MIQE Thermal Calibration SOP',
    overview: {
      objective: {
        ar: 'إتقان برمجة وتشغيل جهاز التدوير الحراري 96 بئراً والترحيل الكهربائي لتحقيق تضخيم جزيئي نوعي خالٍ من التلوث.',
        en: 'Master programming and operating the 96-well PCR thermal cycler and downstream agarose gel readout.',
      },
      importance: {
        ar: 'الدقة الحرارية للبلوك والغطاء الساخن تضمن كفاءة تفاعل البوليميراز التسلسلي ومنع التبخر في أنابيب 0.2 mL.',
        en: 'Block thermal accuracy and heated-lid sealing prevent micro-volume evaporation and guarantee reproducible amplification.',
      },
      specimenContext: {
        ar: 'معايرة وتشغيل تفاعل PCR لـ 30 دورة متبوعة بفحص الحزم عند 100V.',
        en: '30-cycle PCR assay calibration followed by 100V UV gel band verification.',
      },
      keyEquipment: [
        { ar: 'جهاز تدوير حراري 96 بئراً بغطاء مسخّن', en: '96-well Peltier thermal cycler with heated lid' },
        { ar: 'ماصة دقيقة معقمة ومحلول TAE 1×', en: 'Sterile micropipette & 1× TAE running buffer' },
        { ar: 'نظام الترحيل والأشعة فوق البنفسجية', en: 'Horizontal electrophoresis rig & UV viewer' },
      ],
    },
    missions: [
      {
        id: 'prep-reaction',
        order: 1,
        guidedTitle: {
          ar: 'أضف القالب والبادئات على الثلج في أنابيب 0.2 mL مع تبديل الرؤوس.',
          en: 'Dispense template and controls into 0.2 mL tubes on ice with clean tip changes.',
        },
        realisticTitle: {
          ar: 'جهّز أنابيب العينة والشاهد على الثلج قبل إدخالها في البلوك الحراري.',
          en: 'Prepare reaction tubes on ice prior to loading the thermal block.',
        },
      },
      {
        id: 'configure-thermal-profile',
        order: 2,
        guidedTitle: {
          ar: 'اضبط 95 °C (مسخ)، 58 °C (ارتباط)، 72 °C (استطالة) لـ 30 دورة.',
          en: 'Configure 95 °C denaturation, 58 °C annealing, and 72 °C extension for 30 cycles.',
        },
        realisticTitle: {
          ar: 'برمج درجات حرارة المراحل الثلاث وعدد الدورات على شاشة الجهاز.',
          en: 'Program all three thermal stages and cycle count on the cycler interface.',
        },
      },
      {
        id: 'verify-electrophoresis',
        order: 3,
        guidedTitle: {
          ar: 'رحّل النواتج بجهد 100V نحو القطب الأحمر (+) وافحص حزمة 500 bp بالـ UV.',
          en: 'Run amplicons at 100V toward the red anode (+) and confirm the 500 bp UV band.',
        },
        realisticTitle: {
          ar: 'افصل نواتج التضخيم كهربائياً وتحقق من نقاوة الشواهد تحت الـ UV.',
          en: 'Separate amplicons electrophoretically and confirm controls under UV.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'تتحكم وحدات Peltier بتبريد وتسخين البلوك المعدني بسرعة لتنفيذ ثلاث خطوات حرارية متكررة تفصل سلسلتي DNA وتبني نسخاً مطابقة.',
        en: 'Peltier heating/cooling blocks cycle rapidly across denaturation, annealing, and polymerase extension temperatures.',
      },
      mechanism: {
        ar: 'يحافظ الغطاء الساخن (105 °C) على منع تكثف المحلول أعلى أنبوب التفاعل، مما يحفظ ثبات تركيز الأملاح و Mg²⁺.',
        en: 'A 105 °C heated lid prevents micro-tube condensation, preserving exact Mg²⁺ and primer concentrations.',
      },
      equations: [
        {
          formula: 'T_m = 4(G + C) + 2(A + T) °C   |   T_a ≈ T_m − 3..5 °C',
          description: {
            ar: 'تقدير حرارة ذوبان البادئ ودرجة الارتباط المثلى.',
            en: 'Primer melting temperature estimation and optimal annealing window.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'نطاق حرارة المسخ / الاستطالة', en: 'Denaturation / Extension' },
          limit: '95 °C / 72 °C',
        },
        {
          parameter: { ar: 'الجهد الكهربائي للتفريق', en: 'Gel Voltage' },
          limit: '100 V (Run to Red +)',
        },
      ],
      pitfalls: [
        {
          ar: 'برمجة حرارة ارتباط بعيدة عن Tm تؤدي لاختفاء الحزمة المستهدفة أو تعدد الحزم غير النوعية.',
          en: 'Off-target annealing temperatures abolish yield or create nonspecific bands.',
        },
      ],
    },
  },

  'rapid-biochem-id': {
    labId: 'rapid-biochem-id',
    title: {
      ar: 'منصة الاختبارات الكيميائية الحيوية السريعة',
      en: 'Rapid Biochemical ID Bench (Catalase, Oxidase, Coagulase)',
    },
    trackLabel: { ar: 'الأحياء الدقيقة', en: 'Microbiology' },
    standardCode: 'CLSI M35 / ASM Rapid Biochemical Identification',
    overview: {
      objective: {
        ar: 'تنفيذ اختبارات الكاتالاز (3% H₂O₂) والأوكسيداز (Kovacs) والكواغيولاز (الأرنب البلازما) يدوياً لتمييز المكورات والعصيات السريرية.',
        en: 'Execute Catalase (3% H₂O₂), Oxidase (TMPD strip), and Tube/Slide Coagulase tests hands-on to differentiate Staphylococci, Streptococci, and Pseudomonas.',
      },
      importance: {
        ar: 'تُفرّق هذه الاختبارات الثلاثة خلال دقائق بين Staphylococcus aureus الممرضة والمكورات سلبية الكواغيولاز وبين Pseudomonas و Enterics.',
        en: 'These three rapid bench assays distinguish pathogenic S. aureus from CoNS and Pseudomonas from Enterobacteriaceae within minutes.',
      },
      specimenContext: {
        ar: 'مستعمرات نقية مجهولة من مكورات موجبة لغرام أو عصيات سالبة لغرام.',
        en: 'Unknown pure bacterial colonies requiring rapid enzymatic classification.',
      },
      keyEquipment: [
        { ar: 'شريحة زجاجية وكاشف بيروكسيد الهيدروجين 3% H₂O₂', en: 'Glass slide & 3% H₂O₂ catalase reagent' },
        { ar: 'أشرطة كاشف الأوكسيداز وعود خشبي معقم (منع الحديد)', en: 'Oxidase reagent strips & sterile wooden applicator (iron-free)' },
        { ar: 'بلازما الأرنب المجلّطة لاختبار الكواغيولاز', en: 'Rabbit plasma tubes for coagulase testing' },
      ],
    },
    missions: [
      {
        id: 'catalase-test',
        order: 1,
        guidedTitle: {
          ar: 'انقل مستعمرة للشريحة بعصا غير معدنية وأضف قطرة 3% H₂O₂ لرصد فوران O₂ الفوري.',
          en: 'Transfer a colony onto the slide and add 3% H₂O₂ to observe instant O₂ effervescence.',
        },
        realisticTitle: {
          ar: 'أجرِ اختبار إنزيم الكاتالاز على الشريحة مع رصد تحرير الفقاعات.',
          en: 'Perform the slide catalase reaction and observe gas evolution.',
        },
      },
      {
        id: 'oxidase-test',
        order: 2,
        guidedTitle: {
          ar: 'افرك مستعمرة بعود بلاستيكي/خشبي على شريط الأوكسيداز وراقب التحول للبنفسجي خلال 10 ثوانٍ.',
          en: 'Smear colony onto the oxidase strip with an iron-free stick and read purple shift within 10 s.',
        },
        realisticTitle: {
          ar: 'اختبر نشاط سيتوكروم سي أوكسيداز باستخدام أداة غير حديدية وخلال النافذة الزمنية.',
          en: 'Test cytochrome c oxidase activity using an iron-free applicator within the reading window.',
        },
        guidedHint: {
          ar: 'تجنب عروة النيكروم/الحديد على شريط الأوكسيداز لأنها تعطي أرجوانياً كاذباً!',
          en: 'Never use a nichrome/iron wire loop on oxidase strips as iron causes false-positive oxidation!',
        },
      },
      {
        id: 'coagulase-and-id',
        order: 3,
        guidedTitle: {
          ar: 'نفّذ اختبار الكواغيولاز في البلازما، قيّم التجلّط بعد الحضن، وحدّد الجنس البكتيري.',
          en: 'Run the plasma coagulase test, inspect fibrin clot formation, and submit final organism ID.',
        },
        realisticTitle: {
          ar: 'أكمل اختبار تجلّط البلازما وحدّد السلالة بناءً على النتائج الثلاث.',
          en: 'Complete the coagulase assay and deduce organism identity from the biochemical profile.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'يحطّم إنزيم الكاتالاز H₂O₂ السام إلى ماء وأكسجين (2H₂O₂ → 2H₂O + O₂↑). ويكشف الأوكسيداز عن Cytochrome c oxidase، بينما يحوّل الكواغيولاز الفبرينوجين الذائب إلى جلطة فيبرين صلبة.',
        en: 'Catalase decomposes toxic H₂O₂ into H₂O + O₂ bubbles; Oxidase detects cytochrome c oxidase redox activity; Coagulase converts plasma fibrinogen into an insoluble fibrin clot.',
      },
      mechanism: {
        ar: 'S. aureus: Catalase (+), Coagulase (+). Streptococcus: Catalase (−). P. aeruginosa: Oxidase (+). E. coli: Oxidase (−).',
        en: 'S. aureus: Catalase (+), Coagulase (+). Streptococcus: Catalase (−). P. aeruginosa: Oxidase (+). E. coli: Oxidase (−).',
      },
      equations: [
        {
          formula: '2 H₂O₂  —(Catalase)→  2 H₂O + O₂ (g)↑',
          description: {
            ar: 'تفاعل تحرير فقاعات الأكسجين المميز للمكورات العنقودية.',
            en: 'Rapid oxygen effervescence reaction differentiating Staphylococci (+) from Streptococci (−).',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'نافذة قراءة الأوكسيداز', en: 'Oxidase Reading Window' },
          limit: '≤ 10 – 15 seconds (deep purple)',
        },
        {
          parameter: { ar: 'أداة الفحص للأوكسيداز', en: 'Applicator Material' },
          limit: 'Platinum / Plastic / Wood (NO Iron)',
        },
      ],
      pitfalls: [
        {
          ar: 'أخذ مستعمرة من آغار الدم في اختبار الكاتالاز يحمل كريات دم حمراء تحتوي كاتالاز داخلي ويعطي إيجابية كاذبة.',
          en: 'Picking agar blood fragments alongside the colony causes false-positive catalase bubbling from RBC enzymes.',
        },
      ],
    },
  },

  'kirby-bauer-ast': {
    labId: 'kirby-bauer-ast',
    title: {
      ar: 'فحص الحساسية الدوائية — أقراص كيربي-باور (CLSI M02)',
      en: 'Kirby-Bauer Disk Diffusion AST (CLSI M02 / M100)',
    },
    trackLabel: { ar: 'الأحياء الدقيقة', en: 'Microbiology' },
    standardCode: 'CLSI M02 / CLSI M100 / EUCAST',
    overview: {
      objective: {
        ar: 'توحيد عكر اللقاح إلى 0.5 ماكفارلاند، تلقيح طبق Mueller-Hinton بـ 3 زوايا متقاطعة، تثبيت أقراص المضادات الحيوية، وقياس أقطار هالات التثبيط بالمليمتر لتصنيف S / I / R.',
        en: 'Standardize inoculum to 0.5 McFarland, swab Mueller-Hinton agar in 3 rotated passes, seat antibiotic disks, and measure inhibition zone diameters (mm) for CLSI S/I/R grading.',
      },
      importance: {
        ar: 'يوجّه اختبار الحساسية الطبيب لاختيار المضاد الحيوي الفعّال وكشف السلالات المقاومة مثل MRSA و ESBL.',
        en: 'Guides targeted antimicrobial therapy and detects critical resistance phenotypes such as MRSA or ESBL.',
      },
      specimenContext: {
        ar: 'عزلة سريرية (S. aureus أو E. coli أو P. aeruginosa) مع 4 أقراص مضادات قياسية على Mueller-Hinton.',
        en: 'Clinical isolate tested against 4 standard antibiotic disks on Mueller-Hinton agar (depth 4 mm).',
      },
      keyEquipment: [
        { ar: 'مقارنة 0.5 ماكفارلاند وبطاقة Wickerham الخطية', en: '0.5 McFarland standard & Wickerham contrast card' },
        { ar: 'طبق Mueller-Hinton 150 mm ومسحة قطنية معقمة', en: 'Mueller-Hinton agar plate & sterile cotton swab' },
        { ar: 'ملقط معقم، أقراص مضادات حيوية، ومسطرة قياس (mm)', en: 'Sterile forceps, antibiotic disks & mm caliper' },
      ],
    },
    missions: [
      {
        id: 'mcfarland-05',
        order: 1,
        guidedTitle: {
          ar: 'اضبط عكارة المعلق البكتيري حتى تطابق معيار 0.5 ماكفارلاند (~1.5×10⁸ CFU/mL).',
          en: 'Match bacterial suspension turbidity to the 0.5 McFarland standard (~1.5×10⁸ CFU/mL).',
        },
        realisticTitle: {
          ar: 'عايِر كثافة اللقاح البكتيري مقابل المعيار العكري المرجعي.',
          en: 'Standardize inoculum suspension density against the reference turbidity card.',
        },
      },
      {
        id: 'lawn-swab-3-planes',
        order: 2,
        guidedTitle: {
          ar: 'اعصر المسحة على جدار الأنبوب وازرع سطح Mueller-Hinton بثلاث دورات بزاوية 60°.',
          en: 'Express excess liquid on tube wall and swab Mueller-Hinton agar evenly across 3 planes (60° turns).',
        },
        realisticTitle: {
          ar: 'انشر اللقاح كمرج متجانس على سطح الآغار بثلاث زوايا متقاطعة.',
          en: 'Inoculate a confluent bacterial lawn across multiple rotated passes.',
        },
      },
      {
        id: 'place-disks',
        order: 3,
        guidedTitle: {
          ar: 'ثبّت أقراص المضادات الحيوية بالملقط مع مسافة ≥ 24 mm بين المراكز واضغطها برفق.',
          en: 'Seat antibiotic disks with sterile forceps (≥ 24 mm center-to-center) and tap gently onto agar.',
        },
        realisticTitle: {
          ar: 'وزّع أقراص المضادات بمسافات نظامية وثبّتها على سطح الآغار قبل الحضن.',
          en: 'Place antibiotic disks with adequate spacing and secure contact prior to incubation.',
        },
      },
      {
        id: 'measure-zones-sir',
        order: 4,
        guidedTitle: {
          ar: 'احضن عند 35 °C لمدة 16–18 ساعة ثم قِس القطر (mm) وحدّد تصنيف S / I / R.',
          en: 'Incubate at 35 °C for 16–18 h, measure zone diameters (mm), and grade S / I / R.',
        },
        realisticTitle: {
          ar: 'اقرأ أقطار هالات التثبيط بعد الحضن وصنّف استجابة السلالة للمضادات.',
          en: 'Measure inhibition zone diameters post-incubation and assign clinical breakpoints.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'ينتشر المضاد الحيوي من القرص الورقي قطرياً مكوناً تدرجاً تركيزياً في الآغار، ويتوقف نمو البكتيريا عندما يعادل التركيز الموضعي قيمة MIC، فتتناسب مساحة الهالة طردياً مع الحساسية الدوائية.',
        en: 'Antimicrobial agent diffuses radially from the disk creating a concentration gradient; growth halts where local concentration reaches the isolate MIC, forming measurable inhibition zones.',
      },
      mechanism: {
        ar: 'كثافة لقاح أعلى من 0.5 ماكفارلاند تصغّر الهالات وتُنتج مقاومة كاذبة (False R)، واللقاح الأقل يوسّع الهالات ويُنتج حساسية كاذبة (False S).',
        en: 'Excess inoculum (> 0.5 McFarland) shrinks zones causing false Resistance; overly dilute inoculum inflates zones causing false Susceptibility.',
      },
      equations: [
        {
          formula: '0.5 McFarland Standard ≈ 1.5 × 10⁸ CFU/mL (OD₆₂₅ = 0.08 – 0.13)',
          description: {
            ar: 'التركيز المعياري المرجعي لبكتيريا التحدي في فحص الحساسية.',
            en: 'Standardized reference suspension density for CLSI M02 disk diffusion.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'عمق آغار Mueller-Hinton', en: 'Mueller-Hinton Agar Depth' },
          limit: '4.0 ± 0.5 mm',
        },
        {
          parameter: { ar: 'المسافة بين مراكز الأقراص', en: 'Disk Center-to-Center Spacing' },
          limit: '≥ 24 mm (and ≥ 15 mm from rim)',
        },
        {
          parameter: { ar: 'حرارة وزمن الحضن الهوائي', en: 'Incubation Parameters' },
          limit: '35 ± 2 °C · 16–18 h (non-CO₂)',
        },
      ],
      pitfalls: [
        {
          ar: 'عدم الضغط على القرص بعد وضعه على الآغار يمنع الانتشار الشعري المنتظم للمضاد.',
          en: 'Failing to gently tap the disk onto the agar prevents uniform antibiotic diffusion.',
        },
      ],
    },
  },

  'imvic-tsi-id': {
    labId: 'imvic-tsi-id',
    title: {
      ar: 'التشخيص الكيميائي الحيوي للمعويات — IMViC و TSI',
      en: 'Enterobacteriaceae Biochemical ID — IMViC & TSI Agar',
    },
    trackLabel: { ar: 'الأحياء الدقيقة', en: 'Microbiology' },
    standardCode: 'USP <62> / ISO 21528 / CLSI Enterobacteriaceae',
    overview: {
      objective: {
        ar: 'تنفيذ سلسلة IMViC (إندول، ميثيل ريد، فوجس-بروسكاور، سترات سيمون) مع آغار TSI المائل لتمييز E. coli و Klebsiella و Enterobacter و Salmonella.',
        en: 'Execute the full IMViC battery (Indole, MR, VP, Citrate) plus TSI slant-and-butt inoculation to differentiate E. coli, Klebsiella, Enterobacter, and Salmonella.',
      },
      importance: {
        ar: 'تمثّل عائلة Enterobacteriaceae المؤشر الرئيسي للتلوث البرازي وسلامة الغذاء والأدوية والعدوى المعوية.',
        en: 'Differentiating Enterobacteriaceae is essential for fecal coliform verification, food/pharma release, and enteric pathogen diagnostics.',
      },
      specimenContext: {
        ar: 'عزلة عصيات سالبة لغرام (أوكسيداز سالب) مع 4 أنابيب IMViC وأنبوب TSI المائل.',
        en: 'Oxidase-negative Gram-negative rod isolate inoculated into 4 IMViC tubes and 1 TSI agar slant.',
      },
      keyEquipment: [
        { ar: 'أنابيب Tryptone Broth و MR-VP و Simmons Citrate', en: 'Tryptone Broth, MR-VP & Simmons Citrate agar' },
        { ar: 'أنبوب TSI (ثلاثي السكر والحديد) بإبرة التلقيح المستقيمة', en: 'TSI agar slant with straight inoculating needle' },
        { ar: 'كاشف Kovacs و Methyl Red و Barritt A/B (α-naphthol + KOH)', en: 'Kovacs, Methyl Red & Barritt A/B (α-naphthol + KOH)' },
      ],
    },
    missions: [
      {
        id: 'inoculate-imvic-tsi',
        order: 1,
        guidedTitle: {
          ar: 'لقّح أنابيب IMViC الأربعة ثم وخز قاع TSI بإبرة مستقيمة وخطّط سطحه المائل.',
          en: 'Inoculate the 4 IMViC tubes, then stab the TSI butt with a straight needle and streak the slant.',
        },
        realisticTitle: {
          ar: 'نفّذ تلقيح أنابيب السلسلة والوخز–التخطيط لأنبوب السكر الثلاثي.',
          en: 'Inoculate all biochemical tubes and perform the stab-and-streak on the triple-sugar tube.',
        },
      },
      {
        id: 'incubate-add-reagents',
        order: 2,
        guidedTitle: {
          ar: 'حضّن عند 35 °C وأضف كواشف Kovacs (للإندول) و MR و Barritt A+B (لـ VP).',
          en: 'Incubate at 35 °C, then dispense Kovacs (Indole), Methyl Red, and Barritt A+B (VP) reagents.',
        },
        realisticTitle: {
          ar: 'حضّن الأنابيب ثم أضف الكواشف اللونية المخصصة لكل تفاعل.',
          en: 'Incubate the tubes and add the diagnostic colorimetric reagents.',
        },
      },
      {
        id: 'interpret-tsi-imvic',
        order: 3,
        guidedTitle: {
          ar: 'اقرأ نمط IMViC (+ + − − لـ E. coli أو − − + + لـ Klebsiella) وتفاعلات TSI (A/A، K/A، H₂S، غاز).',
          en: 'Score IMViC profile (++−− for E. coli vs. −−++ for Klebsiella) and TSI (A/A, K/A, H₂S, gas).',
        },
        realisticTitle: {
          ar: 'فسّر الأنماط اللونية والغازية وكبريتيد الهيدروجين وحدّد البكتيريا المعوية.',
          en: 'Interpret the colorimetric, gas, and H₂S profiles to identify the isolate.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'يحتوي وسط TSI على 0.1% جلوكوز، 1% لاكتوز، و1% سكروز: تحمّض الجلوكوز فقط يعطي K/A (مائل أحمر/قاع أصفر، مثل Salmonella)، بينما تخمير اللاكتوز/السكروز يحمّض الأنبوب كاملاً A/A (مثل E. coli و Klebsiella).',
        en: 'TSI contains 0.1% glucose, 1% lactose, and 1% sucrose: glucose-only fermenters revert the slant to alkaline red (K/A, e.g., Salmonella), whereas lactose/sucrose fermenters keep both slant and butt yellow (A/A, e.g., E. coli/Klebsiella).',
      },
      mechanism: {
        ar: 'كاشف Kovacs يتفاعل مع الإندول مكوناً حلقة قرمزية؛ VP يكشف الأسيتوين بوجود α-naphthol و KOH؛ وسترات سيمون تتحوّل للأزرق القلوي عند استهلاك السترات.',
        en: 'Kovacs forms a cherry-red ring with indole; VP detects acetoin via α-naphthol + KOH; Simmons citrate turns Prussian blue on citrate utilization.',
      },
      equations: [
        {
          formula: 'Tryptophan —(Tryptophanase)→ Indole + Pyruvate + NH₃',
          description: {
            ar: 'انشطار التربتوفان لإنتاج الإندول المكشوف بحلقة Kovacs الحمراء.',
            en: 'Tryptophan hydrolysis generating indole detected by cherry-red Kovacs ring.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'نمط E. coli القياسي', en: 'E. coli IMViC / TSI Profile' },
          limit: '+ + − −  |  A/A + Gas, H₂S (−)',
        },
        {
          parameter: { ar: 'نمط Salmonella القياسي', en: 'Salmonella IMViC / TSI Profile' },
          limit: '− + − +  |  K/A, H₂S (+) Black Butt',
        },
      ],
      pitfalls: [
        {
          ar: 'ترك فوهة أنبوب TSI مغلقة تماماً يمنع الأكسجين ويعيق قراءة تحوّل السطح المائل إلى القلوي.',
          en: 'Tightly sealing the TSI cap cuts off oxygen and prevents aerobic reversion on the slant.',
        },
      ],
    },
  },
} satisfies Partial<Record<string, LabPadContent>>;

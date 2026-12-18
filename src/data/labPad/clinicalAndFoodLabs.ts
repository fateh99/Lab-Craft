import type { LabPadContent } from '../../types/labDiagnostics';

export const CLINICAL_AND_FOOD_LAB_PAD = {
  'ziehl-neelsen-afb': {
    labId: 'ziehl-neelsen-afb',
    title: {
      ar: 'صبغة تسيل-نيلسن للسل المقاوم للحمض (AFB)',
      en: 'Ziehl-Neelsen Acid-Fast Staining (AFB Microscopy)',
    },
    trackLabel: { ar: 'التشخيص السريري', en: 'Clinical Microbiology' },
    standardCode: 'WHO / CLSI M48 AFB Smear Microscopy',
    overview: {
      objective: {
        ar: 'تلوين مسحة البلغم بصبغة كاربول فوكسين الساخنة وإزالة اللون بكحول الحمض (Acid-Alcohol) ثم أزرق الميثيلين لرصد العصيات المقاومة للحمض تحت العدسة الزيتية 100×.',
        en: 'Stain sputum smears using heated Carbol Fuchsin, Acid-Alcohol decolorizer, and Methylene Blue counterstain to detect Acid-Fast Bacilli (AFB) at 100× oil immersion.',
      },
      importance: {
        ar: 'تظل صبغة تسيل-نيلسن خط الدفاع الأول السريع عالمياً لتشخيص مرض السل الرئوي وتحديد درجة العدوى وفق مقياس WHO.',
        en: 'Ziehl-Neelsen microscopy remains the rapid frontline global method for pulmonary tuberculosis diagnosis and WHO smear grading.',
      },
      specimenContext: {
        ar: 'مسحة بلغم مثبتة حرارياً تحتوي على Mycobacterium spp. بجدار غني بحمض الميكوليك.',
        en: 'Heat-fixed sputum smear containing mycolic-acid-rich Mycobacterium bacilli.',
      },
      keyEquipment: [
        { ar: 'كاربول فوكسين، مشعل تسخين بخاري لطيف، وكحول حمضي 3% HCl', en: 'Carbol Fuchsin, gentle flame steam source & 3% Acid-Alcohol' },
        { ar: 'صبغة أزرق الميثيلين وزيت غمر ومجهر 100×', en: 'Methylene Blue counterstain, immersion oil & 100× microscope' },
      ],
    },
    missions: [
      {
        id: 'heat-carbol-fuchsin',
        order: 1,
        guidedTitle: {
          ar: 'اغطِ الشريحة بـ Carbol Fuchsin وسخّنها بلطف حتى تصاعد البخار (دون غليان) لـ 5 دقائق.',
          en: 'Flood slide with Carbol Fuchsin and heat gently to steaming (never boiling) for 5 min.',
        },
        realisticTitle: {
          ar: 'طبّق الصبغة الأولية مع التسخين المضبوط لاختراق الجدار الشمعي للخلية.',
          en: 'Apply primary stain with controlled gentle heating to penetrate the waxy cell wall.',
        },
      },
      {
        id: 'acid-alcohol-and-methylene',
        order: 2,
        guidedTitle: {
          ar: 'اغسل بالماء، أزل اللون بكحول الحمض (3% HCl في إيثانول)، ثم أضف أزرق الميثيلين.',
          en: 'Rinse, decolorize with 3% Acid-Alcohol, rinse, and counterstain with Methylene Blue.',
        },
        realisticTitle: {
          ar: 'نفّذ الإزالة القوية للحمض-كحول ثم طبّق الصبغة الخلفية الزرقاء.',
          en: 'Perform acid-alcohol decolorization followed by the blue counterstain.',
        },
      },
      {
        id: 'oil-immersion-who-grade',
        order: 3,
        guidedTitle: {
          ar: 'افحص تحت 100× بالزيت لعدّ العصيات الوردية النحيلة وإصدار درجة WHO (Scanty / 1+ / 2+ / 3+).',
          en: 'Scan at 100× oil for slender magenta/red rods against blue background and issue WHO grade.',
        },
        realisticTitle: {
          ar: 'افحص الحقول المجهرية تحت الغمر الزيتي وأصدر التصنيف السريري المعتمد.',
          en: 'Examine oil-immersion fields and report the quantitative WHO smear grade.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'تمتاز عصيات السل بجدار خلوي شمعي غني بأحماض الميكوليك يمنع دخول الصبغات المائية. يُذيب الفينول والتسخين هذه الطبقة ليتشبع الداخل بكاربول فوكسين، وعند التبريد ينغلق الجدار ويقاوم النزع القوي بحمض HCl (مقاومة الحمض = أحمر فاقع).',
        en: 'Mycobacterial cell walls are packed with hydrophobic mycolic acids. Phenol + gentle steaming drive Carbol Fuchsin inward; upon cooling, the waxy barrier locks dye in despite harsh 3% HCl–ethanol decolorization (Acid-Fast = bright red).',
      },
      mechanism: {
        ar: 'تتحوّل جميع الخلايا الظهارية والبكتيريا غير المقاومة للحمض إلى اللون الأزرق بأزرق الميثيلين لتوفير تباين واضح.',
        en: 'Background epithelial cells, leukocytes, and non-AFB flora lose red dye and counterstain sky-blue for sharp visual contrast.',
      },
      equations: [
        {
          formula: 'AFB(+) = Red/Magenta Rods   |   Background/Non-AFB = Methylene Blue',
          description: {
            ar: 'التفريق اللوني الأساسي تحت العدسة الزيتية 100×.',
            en: 'Diagnostic chromatic contrast under 100× brightfield oil immersion.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'حرارة التسخين للكاربول فوكسين', en: 'Carbol Fuchsin Steaming' },
          limit: 'Steaming 5 min (DO NOT Boil)',
        },
        {
          parameter: { ar: 'درجة WHO 3+', en: 'WHO Grade 3+ Threshold' },
          limit: '> 10 AFB / OIF (20 fields)',
        },
      ],
      pitfalls: [
        {
          ar: 'غليان الصبغة أو ترك الشريحة تجف يرسّب بلورات فوكسين حمراء تتشابه مع العصيات.',
          en: 'Boiling or drying out stain deposits red dye crystals that mimic acid-fast rods.',
        },
      ],
    },
  },

  'urine-culture-cled': {
    labId: 'urine-culture-cled',
    title: {
      ar: 'الزرع الكمي للبول بالعروة المعايَرة على CLED',
      en: 'Quantitative Urine Culture — Calibrated Loop on CLED',
    },
    trackLabel: { ar: 'التحاليل الطبية', en: 'Clinical Microbiology' },
    standardCode: 'ASM / UK SMI B 41 Quantitative Urine Culture',
    overview: {
      objective: {
        ar: 'استخدام العروة المعايَرة 1 µL (أو 10 µL) على وسط CLED الخالي من الشوارد لمنع زحف Proteus، وعدّ المستعمرات لحساب CFU/mL وتشخيص عدوى المسالك البولية (UTI).',
        en: 'Inoculate CLED agar quantitatively using a calibrated 1 µL loop, inhibit Proteus swarming via electrolyte deficiency, and calculate CFU/mL for UTI diagnosis.',
      },
      importance: {
        ar: 'تحديد العتبة الكمية (≥ 10⁵ CFU/mL) يميّز العدوى البولية الحقيقية عن التلوث الجلدي العابر أثناء جمع العينة.',
        en: 'Quantitative threshold scoring (≥ 10⁵ CFU/mL) distinguishes true urinary tract infection from transient periurethral contamination.',
      },
      specimenContext: {
        ar: 'عينة بول منتصف التبول (MSU) مزروعة على آغار CLED أخضر مائل للزرقة.',
        en: 'Mid-stream urine (MSU) specimen plated quantitatively onto electrolyte-deficient CLED agar.',
      },
      keyEquipment: [
        { ar: 'عروة بلاستيكية/معدنية معايَرة 1 µL (عامل الضرب 1,000×)', en: 'Calibrated 1 µL loop (1,000× CFU multiplier)' },
        { ar: 'طبق CLED معقم وحاضنة هوائية 35–37 °C', en: 'CLED agar plate & 35–37 °C incubator' },
      ],
    },
    missions: [
      {
        id: 'vertical-loop-dip',
        order: 1,
        guidedTitle: {
          ar: 'اغمس العروة المعايَرة 1 µL عمودياً تماماً في البول المخلوط لضمان دقة الحجم.',
          en: 'Dip the calibrated 1 µL loop vertically into homogenized urine for exact volume pickup.',
        },
        realisticTitle: {
          ar: 'اسحب حجم اللقاح المعاير من عينة البول الممزوجة بالزاوية الصحيحة.',
          en: 'Collect a calibrated volume from the mixed urine specimen using proper immersion angle.',
        },
      },
      {
        id: 'center-lawn-streak',
        order: 2,
        guidedTitle: {
          ar: 'ارسم خطاً مركزياً واحداً ثم افرشه عرضياً بكثافة من الأعلى للأسفل لتوزيع متجانس.',
          en: 'Draw one vertical center line down the CLED plate, then streak densely side-to-side across the full agar.',
        },
        realisticTitle: {
          ar: 'نفّذ التخطيط الكمي العرضي على كامل سطح طبق CLED ثم احضن الطبق.',
          en: 'Spread the quantitative lawn evenly across the CLED plate and incubate.',
        },
      },
      {
        id: 'count-multiply-verdict',
        order: 3,
        guidedTitle: {
          ar: 'عدّ المستعمرات واضرب × 1,000 لعروة 1 µL، وميّز مستعمرات E. coli الصفراء وحدّد قرار UTI.',
          en: 'Count colonies, multiply by 1,000 (for 1 µL loop), note lactose fermentation, and classify UTI status.',
        },
        realisticTitle: {
          ar: 'احسب CFU/mL وفق معامل العروة المعايرة وصنّف نتيجة المريض.',
          en: 'Compute urine CFU/mL using the loop factor and classify the clinical result.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'توفّر العروة المعايرة حجماً ثابتاً يساوي 0.001 mL (1 µL)، وبالتالي فإن كل مستعمرة على طبق CLED تعادل 1,000 CFU/mL في البول الأصلي.',
        en: 'A 1 µL calibrated loop delivers 0.001 mL of urine; each surviving colony equals 1,000 CFU/mL in the patient sample.',
      },
      mechanism: {
        ar: 'وسط CLED (Cystine-Lactose-Electrolyte-Deficient) يفتقر للأملاح المعدنية فيمنع انتشار Proteus السوطي (Swarming)، ويفرّق مخمّرات اللاكتوز (أصفر مثل E. coli) عن غير المخمّرات (أزرق شفاف مثل Pseudomonas/Proteus).',
        en: 'Electrolyte deficiency suppresses Proteus swarming motility, while bromothymol blue + lactose turn lactose fermenters (E. coli) bright yellow versus blue-green non-fermenters.',
      },
      equations: [
        {
          formula: 'CFU/mL = Colony Count × (1 / Loop Volume mL) = Count × 1,000  (for 1 µL)',
          description: {
            ar: 'معادلة التحويل الكمي من عدد المستعمرات إلى التركيز المليلتري.',
            en: 'Quantitative conversion from plate colony count to urinary CFU/mL.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'عتبة العدوى الإيجابية (MSU)', en: 'Significant UTI Threshold' },
          limit: '≥ 10⁵ CFU/mL (≥ 100 colonies on 1 µL)',
        },
        {
          parameter: { ar: 'تعدد الأنواع (> 3 مستعمرات مختلفة)', en: 'Mixed Flora (> 3 morphotypes)' },
          limit: 'Mixed Contamination (Repeat MSU)',
        },
      ],
      pitfalls: [
        {
          ar: 'غمس العروة بزاوية مائلة يلتقط قطرة أكبر على الساق فيرفع CFU/mL كاذباً.',
          en: 'Dipping the loop at an angle traps excess fluid along the shaft, inflating CFU/mL.',
        },
      ],
    },
  },

  'mic-broth-microdilution': {
    labId: 'mic-broth-microdilution',
    title: {
      ar: 'التركيز المثبّط الأصغري MIC — صفيحة 96 بئراً (CLSI M07)',
      en: 'Minimum Inhibitory Concentration (MIC) — 96-Well (CLSI M07)',
    },
    trackLabel: { ar: 'الميكروبيولوجيا السريرية', en: 'Clinical Microbiology' },
    standardCode: 'CLSI M07 / CLSI M100 / ISO 20776-1',
    overview: {
      objective: {
        ar: 'تحديد أقل تركيز مضاد حيوي (MIC بالـ µg/mL) يمنع النمو المرئي للبكتيريا عبر التخفيف المتسلسل الثنائي 1:2 في صفيحة 96 بئراً.',
        en: 'Determine the exact Minimum Inhibitory Concentration (µg/mL) preventing visible growth via 1:2 serial broth microdilution in a 96-well tray.',
      },
      importance: {
        ar: 'فحص MIC هو المرجع الكمي الذهبي عندما تفشل الأقراص في التمييز الدقيق، خاصةً لكشف سلالات VISA/VRSA أو CRE الخطيرة.',
        en: 'Quantitative MIC determination is mandatory for critical isolates where disk diffusion cannot resolve resistance (e.g., Vancomycin VISA/VRSA or CRE).',
      },
      specimenContext: {
        ar: 'صف الآبار A1–A10 (تخفيفات المضاد 32 → 0.06 µg/mL) مع بئر شاهد النمو A11 (GC) وبئر العقامة A12 (SC).',
        en: 'Row A1–A10 serial dilutions (32 → 0.06 µg/mL) plus Growth Control (A11 GC) and Sterility Control (A12 SC).',
      },
      keyEquipment: [
        { ar: 'صفيحة 96 بئراً قاع U، مرق CAMHB، وماصة متعددة/أحادية', en: '96-well U-bottom plate, CAMHB broth & micropipette' },
        { ar: 'مرآة قراءة سفلية (Dark-Field Viewing Mirror) لرصد الأزرار الجرثومية', en: 'Angled dark-field viewing mirror for pellet detection' },
      ],
    },
    missions: [
      {
        id: 'load-camhb-and-drug',
        order: 1,
        guidedTitle: {
          ar: 'وزّع 50 µL CAMHB في A2–A11 و 100 µL في A12 SC، ثم أضف 100 µL مضاد 2× (64 µg/mL) في A1.',
          en: 'Dispense 50 µL CAMHB into A2–A11 & 100 µL into A12 (SC), then add 100 µL of 2× drug into A1.',
        },
        realisticTitle: {
          ar: 'عبّئ وسط CAMHB في آبار التدرج والشواهد ثم أضف التركيز الابتدائي للمضاد في البئر الأول.',
          en: 'Load CAMHB broth across gradient/control wells and dispense initial antibiotic stock into A1.',
        },
      },
      {
        id: 'serial-dilute-and-discard',
        order: 2,
        guidedTitle: {
          ar: 'نفّذ تخفيف 1:2 من A1 حتى A10 مع مزج 3 مرات، وتخلّص من آخر 50 µL من A10 في النفايات (لا تضعها في A11!).',
          en: 'Perform 1:2 serial transfers A1 → A10 with 3× mixing, then discard the final 50 µL from A10 into waste (protect A11!).',
        },
        realisticTitle: {
          ar: 'أجرِ سلسلة التخفيف الثنائي مع المزج وتفريغ الفائض النهائي دون تلويث الشواهد.',
          en: 'Execute the serial 1:2 dilution across the row and discard excess volume cleanly.',
        },
      },
      {
        id: 'inoculate-and-seal',
        order: 3,
        guidedTitle: {
          ar: 'أضف 50 µL من اللقاح المعياري إلى A11 و A10 → A1 (اترك A12 SC بدون لقاح)، اختم واحضن عند 35 °C.',
          en: 'Inoculate A11 & A10 → A1 with 50 µL suspension (keep A12 sterile), seal, and incubate at 35 °C.',
        },
        realisticTitle: {
          ar: 'لقّح آبار الاختبار وشاهد النمو مع ترك شاهد العقامة دون لقاح ثم اختم واحضن.',
          en: 'Inoculate test wells and Growth Control while keeping Sterility Control uninoculated, seal, and incubate.',
        },
      },
      {
        id: 'mirror-read-mic',
        order: 4,
        guidedTitle: {
          ar: 'افحص الآبار بمرآة القراءة السفلية: تأكد من عكارة A11 ونقاء A12 وحدّد أول بئر رائق (MIC) والتصنيف.',
          en: 'Inspect wells via dark-field mirror: confirm A11 turbid & A12 clear, then read lowest clear well (MIC) & S/I/R.',
        },
        realisticTitle: {
          ar: 'تحقق من صلاحية الشواهد بمرآة القراءة وحدّد قيمة MIC ونقطة القطع السريرية.',
          en: 'Verify controls on the reading mirror and determine exact MIC & CLSI breakpoint.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'إضافة 50 µL من اللقاح إلى 50 µL من المضاد 2× تخفف المضاد فوراً إلى النصف ليصل التركيز النهائي إلى التدرج 32, 16, 8, ..., 0.06 µg/mL وبكثافة نهائية 5×10⁵ CFU/mL.',
        en: 'Adding 50 µL of 1×10⁶ CFU/mL inoculum to 50 µL of 2× drug simultaneously achieves the target 5×10⁵ CFU/mL density and halves drug concentration to 32 → 0.06 µg/mL.',
      },
      mechanism: {
        ar: 'إذا سُكب آخر 50 µL من A10 في A11 (GC)، يتلوث شاهد النمو بالمضاد؛ وإذا لم تُختم الصفيحة يتبخر الماء ويرتفع التركيز كاذباً.',
        en: 'Transferring the final 50 µL from A10 into A11 (GC) contaminates the drug-free Growth Control; omitting sealing causes evaporation and artificially concentrated wells.',
      },
      equations: [
        {
          formula: 'C_final(n) = C_initial(2×) / 2ⁿ⁺¹   |   Final Inoculum = 5 × 10⁵ CFU/mL',
          description: {
            ar: 'انخفاض التركيز إلى النصف عبر التخفيف المتسلسل وإضافة اللقاح.',
            en: 'Two-fold serial dilution gradient concentration formula.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'شاهد النمو (A11 GC)', en: 'Growth Control (A11 GC)' },
          limit: 'Distinct turbidity / button (+)',
        },
        {
          parameter: { ar: 'شاهد العقامة (A12 SC)', en: 'Sterility Control (A12 SC)' },
          limit: 'Crystal Clear (−)',
        },
        {
          parameter: { ar: 'الكثافة النهائية للقاح', en: 'Final Inoculum Density' },
          limit: '5 × 10⁵ CFU/mL',
        },
      ],
      pitfalls: [
        {
          ar: 'تلقيح A1 → A10 بدلاً من A10 → A1 (من الأقل تركيزاً للأعلى) ينقل المضاد المركز إلى الآبار المخففة.',
          en: 'Inoculating from high-drug A1 toward A10 carries concentrated antibiotic downstream unless tips are changed.',
        },
      ],
    },
  },

  'food-plate-count': {
    labId: 'food-plate-count',
    title: {
      ar: 'مجانسة الغذاء والتخفيف المتسلسل والعدّ الطبقي (ISO 4833-1)',
      en: 'Food Homogenization, Serial Dilution & Plate Count (ISO 4833-1)',
    },
    trackLabel: { ar: 'سلامة الغذاء', en: 'Food Safety' },
    standardCode: 'ISO 6887-1 / ISO 4833-1 / FDA BAM Ch. 3',
    overview: {
      objective: {
        ar: 'وزن 10 g من العينة الغذائية في 90 mL ماء ببتون مخفف (10⁻¹)، المجانسة الميكانيكية، تحضير التخفيفات 10⁻² و 10⁻³، الصب المصهور في PCA، وحساب CFU/g.',
        en: 'Weigh 10 g food into 90 mL buffered peptone water (10⁻¹), homogenize, dilute serially to 10⁻³ in PCA pour-plates, and compute total aerobic mesophilic count (CFU/g).',
      },
      importance: {
        ar: 'يُعدّ العدّ الهوائي الكلي المؤشر الأساسي لنظافة التصنيع الغذائي وعمر الصلاحية والسلامة الاستهلاكية.',
        en: 'Total Aerobic Mesophilic Count is the core hygiene, shelf-life, and batch-release indicator across food & dairy plants.',
      },
      specimenContext: {
        ar: 'عينة لحم مفروم أو حليب مبستر أو منتجات ألبان للفحص الكمي عند 30 °C لمدة 72 ساعة.',
        en: 'Raw/processed food matrix enumerated quantitatively on Plate Count Agar (PCA) at 30 °C for 72 h.',
      },
      keyEquipment: [
        { ar: 'ميزان رقمي، كيس مجانسة مزوّد بمرشح، ومجانس مجاديف', en: 'Digital balance, filter bag & paddle blender' },
        { ar: 'أنابيب تخفيف 9 mL ومصدر آغار PCA مصهور عند 45 °C', en: '9 mL dilution tubes & tempered 45 °C molten PCA' },
      ],
    },
    missions: [
      {
        id: 'weigh-and-homogenize',
        order: 1,
        guidedTitle: {
          ar: 'صفّر الميزان، زن 10.0 g عينة في 90 mL BPW (تخفيف 10⁻¹)، وشغّل المجانس الميكانيكي.',
          en: 'Tare balance, weigh 10.0 g food into 90 mL BPW (10⁻¹), and run the paddle homogenizer.',
        },
        realisticTitle: {
          ar: 'حضّر التخفيف العشري الأول (1:10) وجانس العينة الغذائية آلياً.',
          en: 'Prepare the primary 1:10 food dilution and homogenize mechanically.',
        },
      },
      {
        id: 'serial-dilute-and-pour',
        order: 2,
        guidedTitle: {
          ar: 'حضّر 10⁻² و 10⁻³، انقل 1.0 mL إلى الأطباق، صبّ آغار PCA عند 45 °C وحرّك برقم 8.',
          en: 'Prepare 10⁻² & 10⁻³ dilutions, pipette 1.0 mL into plates, pour 45 °C PCA, and swirl figure-8.',
        },
        realisticTitle: {
          ar: 'نفّذ سلسلة التخفيفات العشرية وصب الآغار المبرّد مع التجانس اللطيف ثم احضن.',
          en: 'Complete serial dilutions and tempered pour-plating with gentle mixing, then incubate.',
        },
      },
      {
        id: 'count-25-250-verdict',
        order: 3,
        guidedTitle: {
          ar: 'اختر الطبق ذي النطاق الإحصائي (25–250 مستعمرة)، احسب N = C/(V×d) وحدّد صلاحية الدفعة.',
          en: 'Select the countable plate (25–250 CFU), calculate CFU/g = C / (V × d), and issue release verdict.',
        },
        realisticTitle: {
          ar: 'عدّ مستعمرات التخفيف الصالح إحصائياً واحسب الحمل الميكروبي لكل غرام.',
          en: 'Enumerate the statistically valid dilution plate and calculate final CFU/g.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'تقع الدقة الإحصائية للعدّ الطبقي بين 25 و 250 (أو 30–300) مستعمرة: أقل من 25 يرفع هامش التباين العشوائي، وأكثر من 250 يسبب تزاحم وتثبيط المستعمرات.',
        en: 'Statistical counting precision holds within 25–250 (or 30–300) colonies per plate: < 25 amplifies sampling error while > 250 causes colony coalescence and undercounting.',
      },
      mechanism: {
        ar: 'تبريد الآغار إلى 44–46 °C قبل الصب يمنع الصدمة الحرارية للبكتيريا الحية التي تُقتل عند الصب مباشرة من حمام 60 °C.',
        en: 'Tempering molten PCA to 44–46 °C prevents lethal thermal shock to stressed vegetative foodborne cells.',
      },
      equations: [
        {
          formula: 'N (CFU/g) = ΣC / [ V × (n₁ + 0.1 n₂) × d ]   (Simplified: C / (V × d))',
          description: {
            ar: 'معادلة ISO 4833 لحساب العدد الحيوي لكل غرام أو ملليلتر.',
            en: 'ISO 4833-1 quantitative CFU/g calculation equation.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'نطاق العدّ المقبول للطبق', en: 'Countable Plate Range' },
          limit: '25 – 250 CFU / plate',
        },
        {
          parameter: { ar: 'حرارة الآغار المصهور', en: 'Tempered Agar Pour Temp' },
          limit: '44 – 46 °C',
        },
      ],
      pitfalls: [
        {
          ar: 'صب آغار ساخن > 50 °C يقتل البكتيريا داخل الطبق ويعطي صفراً كاذباً.',
          en: 'Pouring agar hotter than 50 °C heat-kills bacteria and produces false-low counts.',
        },
      ],
    },
  },

  'mpn-coliform-detection': {
    labId: 'mpn-coliform-detection',
    title: {
      ar: 'العدد الأكثر احتمالاً (MPN) لكشف القولونيات — 3×3 أنابيب درهام',
      en: 'Most Probable Number (MPN) Coliform Detection — 3×3 Durham Tubes',
    },
    trackLabel: { ar: 'الأحياء الدقيقة المائية', en: 'Water & Food Microbiology' },
    standardCode: 'ISO 4831 / APHA 9221B Presumptive & Confirmed MPN',
    overview: {
      objective: {
        ar: 'تلقيح مصفوفة 3×3 من أنابيب المرق المحتوية على أنابيب درهام المقلوبة، رصد العكارة وتكوّن الغاز، التحويل التوكيدي لـ BGLB، واستخراج قيمة MPN/100 mL.',
        en: 'Inoculate a 3×3 Durham-tube matrix across 3 dilutions, score turbidity + trapped gas, confirm in BGLB broth, and compute MPN/100 mL.',
      },
      importance: {
        ar: 'تُستخدم طريقة MPN عند انخفاض أعداد القولونيات أو وجود رواسب عكرة تمنع العدّ عبر أغشية الترشيح.',
        en: 'MPN excels for turbid water, wastewater, or food slurries unsuitable for membrane filtration.',
      },
      specimenContext: {
        ar: 'عينة مياه آبار/سطحية بتخفيفات 10 mL (قوة مضاعفة) و 1.0 mL و 0.1 mL في مرق LST مع أنابيب درهام.',
        en: 'Water specimen tested across 10 mL (double-strength), 1.0 mL, and 0.1 mL inocula in LST/BGLB Durham tubes.',
      },
      keyEquipment: [
        { ar: '9 أنابيب LST بمرق درهام + أنبوب تأكيد BGLB + ماصة معقمة', en: '9 LST Durham tubes, BGLB confirmation broth & sterile pipette' },
      ],
    },
    missions: [
      {
        id: 'inoculate-3x3-durham',
        order: 1,
        guidedTitle: {
          ar: 'وزّع 10 mL و 1.0 mL و 0.1 mL في صفوف الأنابيب الثلاثة دون تكوين فقاعات هواء داخل درهام.',
          en: 'Dispense 10 mL, 1.0 mL, and 0.1 mL across the 3×3 tube sets without introducing air bubbles into Durham vials.',
        },
        realisticTitle: {
          ar: 'لقّح مصفوفة التخفيفات الثلاثية مع التأكد من امتلاء أنابيب درهام المقلوبة بالسائل.',
          en: 'Inoculate the 3×3 dilution matrix while verifying bubble-free inverted Durham tubes.',
        },
      },
      {
        id: 'incubate-confirm-bglb',
        order: 2,
        guidedTitle: {
          ar: 'احضن 24–48 ساعة عند 35 °C، رصد الغاز، وانقل من الأنابيب الإيجابية إلى BGLB للتأكيد.',
          en: 'Incubate 24–48 h at 35 °C, identify gas-positive tubes, and subculture into BGLB confirmation broth.',
        },
        realisticTitle: {
          ar: 'احضن السلسلة، افحص العكارة والغاز، ونفّذ التمرير التوكيدي.',
          en: 'Incubate tubes, inspect gas production, and execute the selective confirmation transfer.',
        },
      },
      {
        id: 'read-mpn-code',
        order: 3,
        guidedTitle: {
          ar: 'سجّل الرمز الثلاثي (مثلاً 3-2-1) واستخرج قيمة MPN/100 mL من الجدول القياسي.',
          en: 'Record the 3-digit positive code (e.g., 3-2-1) and look up MPN/100 mL.',
        },
        realisticTitle: {
          ar: 'كوّن رمز النتائج الإيجابية واستنتج القيمة الإحصائية للتلوث القولوني.',
          en: 'Compile the positive tube code and determine the statistical MPN/100 mL.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'تقدّر MPN التركيز البكتيري عبر توزيع بواسون الاحتمالي بالاعتماد على نسبة الأنابيب الموجبة لغاز اللاكتوز في ثلاث تخفيفات متتالية.',
        en: 'MPN estimates viable concentration via Poisson probability using the pattern of gas-positive vs. negative tubes across three 10-fold dilution sets.',
      },
      mechanism: {
        ar: 'يحتوي BGLB على أملاح الصفراء واللاخضر اللامع لتثبيط البكتيريا موجبة غرام الكاذبة للغاز مثل المطثيات.',
        en: 'Brilliant Green Bile Lactose Broth suppresses Gram-positive anaerobes (Clostridia) that produce false gas in presumptive LST broth.',
      },
      equations: [
        {
          formula: 'MPN/100 mL = Table_MPN(c₁ - c₂ - c₃) × (10 / Largest Volume Tested mL)',
          description: {
            ar: 'تصحيح قيمة الجدول إذا كان أكبر حجم مختبَر يختلف عن 10 mL.',
            en: 'Standard APHA 9221 dilution correction multiplier for MPN tables.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'تعريف الأنبوب الإيجابي للقولونيات', en: 'Positive Coliform Tube' },
          limit: 'Turbidity + Trapped Gas ≥ 10% Durham dome',
        },
        {
          parameter: { ar: 'حد القولونيات لماء الشرب', en: 'Potable Water Limit' },
          limit: '< 1.1 MPN/100 mL (0-0-0)',
        },
      ],
      pitfalls: [
        {
          ar: 'رجّ الأنابيب بقوة قبل القراءة يُفرغ فقاعة الغاز من أنبوب درهام ويسجل سلبياً كاذباً.',
          en: 'Shaking incubated tubes dislodges trapped gas bubbles from Durham vials, causing false negatives.',
        },
      ],
    },
  },

  'salmonella-detection': {
    labId: 'salmonella-detection',
    title: {
      ar: 'الكشف النوعي عن السالمونيلا — ISO 6579-1 / USP <62>',
      en: 'Detection of Salmonella spp. — ISO 6579-1 / USP <62>',
    },
    trackLabel: { ar: 'سلامة الغذاء والدواء', en: 'Food & Pharma Safety' },
    standardCode: 'ISO 6579-1:2017 / USP <62> Absence Test',
    overview: {
      objective: {
        ar: 'تنفيذ مراحل الكشف الأربعة الإلزامية عن السالمونيلا: الإغناء غير الانتقائي (BPW)، الإغناء الانتقائي (RVS عند 41.5 °C و MKTTn)، العزل على XLD و HEK، والتأكيد البيوكيميائي TSI/Urea.',
        en: 'Execute the 4-stage Salmonella protocol: Non-selective pre-enrichment (BPW), selective enrichment (RVS 41.5 °C & MKTTn), plating on XLD/HEK, and TSI/Urea confirmation.',
      },
      importance: {
        ar: 'يشترط معيار السلامة الخلو التام من السالمونيلا (Absence in 25 g/10 g)؛ وأي إغفال للإغناء يضيع الخلايا المجهدة.',
        en: 'Zero tolerance (Absence in 25 g / 10 g) applies to food and pharmaceuticals; skipping pre-enrichment misses sub-lethally injured cells.',
      },
      specimenContext: {
        ar: '25 g عينة غذائية أو دوائية في 225 mL مرق ببتون مخفف BPW.',
        en: '25 g food or pharmaceutical matrix suspended in 225 mL Buffered Peptone Water (BPW).',
      },
      keyEquipment: [
        { ar: 'مرق BPW، أنابيب RVS و MKTTn، وحمام/حاضنة 41.5 °C', en: 'BPW bottle, RVS & MKTTn broths & 41.5 °C incubator' },
        { ar: 'أطباق XLD و HEK، وأنابيب TSI و Urea Agar', en: 'XLD & HEK agar plates, TSI & Urea confirmation tubes' },
      ],
    },
    missions: [
      {
        id: 'pre-enrichment-bpw',
        order: 1,
        guidedTitle: {
          ar: 'جانس العينة في 225 mL BPW واحضن عند 37 °C لإصلاح الخلايا المجهدة.',
          en: 'Homogenize sample in 225 mL BPW and pre-enrich at 37 °C to resuscitate injured cells.',
        },
        realisticTitle: {
          ar: 'أجرِ مرحلة الإغناء الأولي غير الانتقائي للعينة.',
          en: 'Perform the non-selective pre-enrichment resuscitation stage.',
        },
      },
      {
        id: 'selective-enrichment-415',
        order: 2,
        guidedTitle: {
          ar: 'انقل 0.1 mL إلى RVS (حضن عند 41.5 °C) و 1.0 mL إلى MKTTn (37 °C).',
          en: 'Transfer 0.1 mL into RVS (incubate at 41.5 °C) and 1.0 mL into MKTTn (37 °C).',
        },
        realisticTitle: {
          ar: 'مرّر المرق الأولي إلى وسطي الإغناء الانتقائي بالحرارة المخصصة لكل منهما.',
          en: 'Transfer pre-enrichment broth into dual selective broths at their respective temperatures.',
        },
      },
      {
        id: 'xld-tsi-urea-confirm',
        order: 3,
        guidedTitle: {
          ar: 'خطّط على XLD و HEK لترصد المستعمرات الحمراء بمركز H₂S أسود، وأكّد عبر TSI و Urea (−).',
          en: 'Streak onto XLD/HEK to spot red black-centered (H₂S+) colonies, then confirm via TSI & Urea (−).',
        },
        realisticTitle: {
          ar: 'اعزل على الأوساط التفريقية ونفّذ التأكيد الكيميائي الحيوي لإصدار القرار.',
          en: 'Streak selective agars and complete biochemical confirmation for final release.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'تستهلك السالمونيلا الزايلوز ثم تنزع كربوكسيل اللايسين لتعيد الوسط XLD للون الأحمر القلوي وتنتج غاز H₂S الذي يترسب كمركز أسود من كبريتيد الحديد FeS.',
        en: 'Salmonella exhausts xylose, then decarboxylates lysine to revert XLD colonies alkaline red while reducing thiosulfate into black FeS H₂S-positive centers.',
      },
      mechanism: {
        ar: 'الحرارة المرتفعة لمرق RVS (41.5 °C) مع صبغة Malachite Green تقمع الفلورا المرافقة بينما تنجو السالمونيلا؛ واختبار اليوريا السالب يميّزها عن Proteus المشابه لها بـ H₂S.',
        en: 'RVS at 41.5 °C + malachite green suppresses background E. coli; negative Urease cleanly separates Salmonella from H₂S-positive Proteus.',
      },
      equations: [
        {
          formula: 'S₂O₃²⁻ + Fe³⁺ + H⁺  →  H₂S↑ + FeS (Black Center on XLD / TSI)',
          description: {
            ar: 'تفاعل تكوّن المركز الأسود المميز لمستعمرات السالمونيلا.',
            en: 'Black ferric sulfide precipitate reaction diagnostic on XLD & TSI.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'المظهر على XLD', en: 'Typical XLD Colony' },
          limit: 'Red zone + Black H₂S center',
        },
        {
          parameter: { ar: 'تأكيد TSI / Urea', en: 'Biochemical Confirmation' },
          limit: 'TSI: K/A H₂S(+) | Urea: Negative (Yellow)',
        },
      ],
      pitfalls: [
        {
          ar: 'عدم إجراء اختبار اليوريا يجعل Proteus تبدو كالسالمونيلا على XLD/TSI وتؤدي لرفض دفعة سليمة.',
          en: 'Skipping Urease lets Proteus masquerade as H₂S+ Salmonella, triggering false product recall.',
        },
      ],
    },
  },

  'bod5-water-demand': {
    labId: 'bod5-water-demand',
    title: {
      ar: 'الطلب البيوكيميائي للأكسجين لمدة 5 أيام (BOD₅)',
      en: '5-Day Biochemical Oxygen Demand (BOD₅)',
    },
    trackLabel: { ar: 'البيئة والمياه', en: 'Environmental & Water QC' },
    standardCode: 'APHA 5210B / ISO 5815-1',
    overview: {
      objective: {
        ar: 'قياس استهلاك الأكسجين المذاب خلال 5 أيام في ظلام تام عند 20 °C وتدقيق شروط الصلاحية الثلاثة وحساب BOD₅ = (DO₁ − DO₅)/P.',
        en: 'Quantify dissolved oxygen depletion over 5 days in total darkness at 20 °C, audit all 3 validity gates, and calculate BOD₅ = (DO₁ − DO₅)/P.',
      },
      importance: {
        ar: 'المؤشر التنظيمي الأهم لتقييم تلوث مياه الصرف الصحي والصناعي قبل التصريف للأنهار والبيئة المائية.',
        en: 'Primary regulatory compliance assay protecting rivers and marine life from hypoxic organic discharge.',
      },
      specimenContext: {
        ar: 'مياه معالَجة (P = 0.20) أو مياه صرف صناعي خام (P = 0.02) في قوارير 300 mL مصنفرة.',
        en: 'Treated effluent (P = 0.20) or industrial wastewater (P = 0.02) in 300 mL ground-glass BOD bottles.',
      },
      keyEquipment: [
        { ar: 'قارورتا BOD 300 mL بطوق متسع وسدادات زجاجية + أغطية تبخر', en: 'Two 300 mL flared-neck BOD bottles, stoppers & caps' },
        { ar: 'مقياس pH رقمي، مجس الأكسجين المذاب (DO)، وحاضنة مظلمة 20 °C', en: 'Digital pH meter, DO probe & 20 °C dark incubator (0 lux)' },
      ],
    },
    missions: [
      {
        id: 'check-neutralize-ph',
        order: 1,
        guidedTitle: {
          ar: 'افحص pH العينة وعادِله بـ H₂SO₄/NaOH حتى 7.0 ± 0.3 ثم وزّع حجم العينة Vₛ في Sample فقط.',
          en: 'Check sample pH, neutralize to 7.0 ± 0.3, and dispense Vₛ into the Sample bottle ONLY.',
        },
        realisticTitle: {
          ar: 'تحقق من حالة العينة الكيميائية وجهّز قارورتي العينة والشاهد.',
          en: 'Verify sample chemical readiness and prepare Sample and Blank bottles.',
        },
      },
      {
        id: 'bubble-free-siphon',
        order: 2,
        guidedTitle: {
          ar: 'املأ قارورتي Sample و Blank بماء التخفيف المُهوّى إلى 100% دون أي فقاعة هواء وأغلقهما.',
          en: 'Fill both Sample & Blank bottles to 100% bubble-free with aerated dilution water and stopper firmly.',
        },
        realisticTitle: {
          ar: 'املأ القارورتين بماء التخفيف المعياري مع إزاحة الهواء كلياً وإغلاق السدادات.',
          en: 'Fill both bottles completely with dilution water and seat ground-glass stoppers cleanly.',
        },
      },
      {
        id: 'measure-do1-seal-incubate',
        order: 3,
        guidedTitle: {
          ar: 'قِس DO₁، املأ الختم المائي في الطوق المتسع، ضع أغطية التبخر، وأغلق الحاضنة المظلمة 20 °C لـ 5 أيام.',
          en: 'Lock initial DO₁, fill flared-collar water seal, snap evaporation caps, close dark door, and run 5 days at 20 °C.',
        },
        realisticTitle: {
          ar: 'سجّل الأكسجين المذاب الأولي، أمّن القارورتين ضد التبخر والضوء والهواء، واحضن 5 أيام.',
          en: 'Record baseline DO, seal bottles against air ingress/evaporation, and run the 5-day dark incubation.',
        },
      },
      {
        id: 'measure-do5-audit-verdict',
        order: 4,
        guidedTitle: {
          ar: 'قِس DO₅، دقّق بوابات الصلاحية الثلاثة، احسب (DO₁−DO₅)/P وأصدر القرار البيئي.',
          en: 'Read Day-5 DO₅, audit the 3 validity gates, calculate (DO₁−DO₅)/P, and issue verdict.',
        },
        realisticTitle: {
          ar: 'اقرأ الأكسجين المتبقي، قيّم صلاحية التشغيل، واحسب الطلب البيوكيميائي النهائي.',
          en: 'Measure residual DO, audit test validity, and compute final BOD₅ concentration.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'تستهلك البكتيريا الهوائية الأكسجين المذاب أثناء أكسدة الكربون العضوي؛ يقيس الفرق (DO₁ − DO₅) مقسوماً على معامل التخفيف P الحمل البيوكيميائي القابل للتحلل.',
        en: 'Aerobic microorganisms consume dissolved oxygen proportional to biodegradable carbonaceous load; dividing oxygen depletion by volumetric dilution P recovers sample BOD₅.',
      },
      mechanism: {
        ar: 'الطوق المتسع المملوء بالماء يمنع تسلل O₂ الجوي عبر السدادة المصنفرة، والظلام التام (0 lux) يمنع الطحالب من البناء الضوئي وتوليد O₂ زائف.',
        en: 'The flared-collar water seal prevents atmospheric oxygen ingress while 0 lux darkness halts algal photosynthesis.',
      },
      equations: [
        {
          formula: 'P = V_sample / 300 mL   |   BOD₅ (mg/L) = (DO₁ − DO₅) / P',
          description: {
            ar: 'معادلة APHA 5210B القياسية غير الملقحة.',
            en: 'Standard unseeded APHA 5210B BOD₅ calculation.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'نقص الشاهد (ΔBlank)', en: 'Dilution Blank Depletion' },
          limit: '≤ 0.20 mg/L',
        },
        {
          parameter: { ar: 'نقص العينة (DO₁ − DO₅)', en: 'Minimum Sample Depletion' },
          limit: '≥ 2.0 mg/L',
        },
        {
          parameter: { ar: 'الأكسجين المتبقي (DO₅)', en: 'Minimum Residual DO₅' },
          limit: '≥ 1.0 mg/L',
        },
      ],
      pitfalls: [
        {
          ar: 'نسيان القسمة على معامل التخفيف P يُعطي رقم BOD₅ أقل بـ 5× إلى 50× من الحقيقي.',
          en: 'Forgetting to divide by dilution fraction P underestimates true wastewater BOD₅ by 5× to 50×.',
        },
      ],
    },
  },

  'legionella-iso11731': {
    labId: 'legionella-iso11731',
    title: {
      ar: 'الكشف والعدّ الكمي لبكتيريا الليجيونيلا (ISO 11731)',
      en: 'Legionella Detection & Enumeration (ISO 11731)',
    },
    trackLabel: { ar: 'البيئة وسلامة المياه', en: 'Water & Public Health' },
    standardCode: 'ISO 11731:2017 (BCYE / GVPC)',
    overview: {
      objective: {
        ar: 'تركيز عينات المياه عبر غشاء 0.2 µm وإذابتها في 10 mL Page’s Saline، المعالجة الانتقائية بالحرارة 50 °C والحمض pH 2.2، الزرع على BCYE/GVPC، وتأكيد اعتماد L-Cysteine.',
        en: 'Concentrate water via 0.2 µm membrane into 10 mL Page’s Saline, apply 50 °C heat and pH 2.2 acid pretreatments on BCYE/GVPC, and confirm L-cysteine dependency.',
      },
      importance: {
        ar: 'منع تفشي داء الفيالقة المميت عبر أنظمة المياه الساخنة بالمستشفيات وأبراج التبريد الصناعية.',
        en: 'Prevents fatal Legionnaires’ disease outbreaks in hospital hot-water loops and cooling towers.',
      },
      specimenContext: {
        ar: 'مياه مستشفى Matrix B (1000 mL) أو برج تبريد Matrix C (100 mL) مع فلورا مرافقة عالية.',
        en: 'Hospital potable water Matrix B (1000 mL) or cooling tower basin Matrix C (100 mL).',
      },
      keyEquipment: [
        { ar: 'وحدة ترشيح غشائي 0.2 µm ومضخة تفريغ و 10 mL Page’s Saline', en: '0.2 µm membrane filtration rig & 10 mL Page’s Saline' },
        { ar: 'حمام مائي 50 °C، محلول حمضي HCl–KCl pH 2.2، وأطباق فحمية BCYE/GVPC', en: '50 °C water bath, pH 2.2 acid buffer & BCYE/GVPC plates' },
        { ar: 'طبق تأكيد مقسوم BCYE (+Cys / −Cys) ومصدر إضاءة مائلة', en: 'Split confirmation plate BCYE (+Cys / −Cys) & oblique light' },
      ],
    },
    missions: [
      {
        id: 'filter-and-elute',
        order: 1,
        guidedTitle: {
          ar: 'ثبّت غشاء 0.2 µm، رشّح العينة، انقل الغشاء إلى 10 mL Page’s Saline ورجّه 100%.',
          en: 'Mount 0.2 µm membrane, vacuum-filter sample, transfer into 10 mL Page’s Saline, and elute 100%.',
        },
        realisticTitle: {
          ar: 'ركّز العينة بالترشيح الغشائي وأعد تعليق البكتيريا في محلول الإذابة.',
          en: 'Concentrate the sample by filtration and elute retained cells into saline.',
        },
      },
      {
        id: 'heat-and-acid-gvpc',
        order: 2,
        guidedTitle: {
          ar: 'وزّع على 3 أنابيب: غير معالَج، حرارة 50 °C (30 min)، وحمض pH 2.2 (5 min)، ثم ازرع وافرد واحضن عند 36 °C.',
          en: 'Aliquot into Untreated, 50 °C Heat (30 min), and pH 2.2 Acid (5 min) tubes, spread onto BCYE/GVPC, and incubate at 36 °C.',
        },
        realisticTitle: {
          ar: 'نفّذ المعالجات الحرارية والحمضية الموازية ثم ازرع الأوساط الفحمية في الحاضنة الرطبة.',
          en: 'Execute parallel heat and acid selective pretreatments and plate onto charcoal agars.',
        },
      },
      {
        id: 'cys-split-and-cful',
        order: 3,
        guidedTitle: {
          ar: 'اكشف بالإضاءة المائلة، خطّط BCYE (+Cys/−Cys) لإثبات الاعتمادية، احسب CFU/L وأصدر القرار.',
          en: 'Inspect under oblique light, streak split BCYE(+Cys/−Cys), calculate confirmed CFU/L, and issue verdict.',
        },
        realisticTitle: {
          ar: 'أثبت هوية المستعمرات الزجاجية المصنفرة باختبار السيستئين واحسب التركيز اللتري.',
          en: 'Confirm ground-glass colonies via cysteine dependency and calculate confirmed CFU/L.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'تحتاج الليجيونيلا إلى L-Cysteine والحديد للنمو ويمتص الفحم المنشط الجذور الحرة السامة في وسط BCYE؛ بينما تقضي صدمة 50 °C أو pH 2.2 والمضادات في GVPC على الفلورا المنافسة السريعة.',
        en: 'Legionella strictly requires L-cysteine and ferric ions while activated charcoal detoxifies peroxides in BCYE; 50 °C heat and pH 2.2 acid selectively suppress fast-growing flora.',
      },
      mechanism: {
        ar: 'ظهور مستعمرات على BCYE (+Cys) مع غيابها التام على BCYE (−Cys) يثبت أنها الليجيونيلا، بينما النمو على النصفين يعني ملوثاً غير ليجيونيلا.',
        en: 'Growth exclusively on BCYE(+Cys) with zero growth on BCYE(−Cys) proves Legionella; growth on both halves rules out Legionella.',
      },
      equations: [
        {
          formula: 'CFU/L = [ C × (Confirmed / Tested) / V_plated ] × V_eluate × (1000 / V_filtered)',
          description: {
            ar: 'حساب التركيز المؤكد بالليتر وفق حجم المستخلص وحجم الترشيح ونسبة التأكيد.',
            en: 'ISO 11731 confirmed CFU/L enumeration equation.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'حرارة المعالجة الحرارية', en: 'Heat Pretreatment' },
          limit: '50 ± 1 °C · 30 min (Never > 52 °C)',
        },
        {
          parameter: { ar: 'عتبة التدخل (مستشفى / برج تبريد)', en: 'Action Threshold (ICU / Cooling)' },
          limit: '≥ 1,000 CFU/L (Matrix B) / ≥ 10,000 CFU/L (Matrix C)',
        },
      ],
      pitfalls: [
        {
          ar: 'تجاوز 55 °C بالحمام المائي أو 7 دقائق بالحمض يقتل الليجيونيلا ويُظهر نتيجة سلبية كاذبة خطيرة.',
          en: 'Overheating > 55 °C or > 7 min acid contact kills Legionella itself and causes dangerous false negatives.',
        },
      ],
    },
  },

  'water-membrane-filtration': {
    labId: 'water-membrane-filtration',
    title: {
      ar: 'الترشيح الغشائي للمياه الدوائية (PW / WFI — USP <1231>)',
      en: 'Pharmaceutical Water Membrane Filtration (PW / WFI)',
    },
    trackLabel: { ar: 'البيئة والمياه الدوائية', en: 'Pharma Water QC' },
    standardCode: 'USP <1231> / EP 2.2.44 / ISO 9308-1',
    overview: {
      objective: {
        ar: 'ترشيح 100 mL من ماء الحقن (WFI) عبر غشاء 0.45 µm معقّم، نقله بملقط معقم دون فقاعات هواء إلى وسط R2A، وعدّ المستعمرات مقارنة بحد 10 CFU/100 mL.',
        en: 'Vacuum-filter 100 mL WFI through a sterile 0.45 µm membrane, transfer with sterile forceps bubble-free onto R2A agar, and count CFU against the 10 CFU/100 mL action limit.',
      },
      importance: {
        ar: 'يُعدّ الماء النقي وماء الحقن المادة الخام الأكبر في المصانع الدوائية، وتجاوزه للحد الميكروبي يهدد مأمونية الحقن.',
        en: 'Purified Water & WFI constitute the largest pharmaceutical excipient by volume; microbial excursions threaten sterile parenteral safety.',
      },
      specimenContext: {
        ar: 'عينة ماء حقن 100 mL مزروعة على وسط R2A منخفض المغذيات عند 30–35 °C لـ 5 أيام.',
        en: '100 mL WFI sample plated on low-nutrient R2A agar incubated at 30–35 °C for 5 days.',
      },
      keyEquipment: [
        { ar: 'حامل ترشيح وقمع تفريغ + غشاء شبكة 0.45 µm + ملقط معقم', en: 'Filtration manifold, 0.45 µm gridded membrane & sterile forceps' },
        { ar: 'طبق R2A آغار وحاضنة 5 أيام', en: 'R2A agar plate & 5-day incubator' },
      ],
    },
    missions: [
      {
        id: 'aseptic-membrane-mount',
        order: 1,
        guidedTitle: {
          ar: 'ركّب الغشاء بالملقط المعقم على الحامل، اقفل القمع، صب 100 mL ثم شغّل مضخة التفريغ.',
          en: 'Mount membrane with sterile forceps, lock funnel, pour 100 mL WFI, and run vacuum.',
        },
        realisticTitle: {
          ar: 'هيّئ وحدة الترشيح الغشائي بعقامة تامة ورشّح حجم العينة المطلوب.',
          en: 'Assemble the sterile filtration unit and filter the water sample completely.',
        },
      },
      {
        id: 'bubble-free-r2a-transfer',
        order: 2,
        guidedTitle: {
          ar: 'دحرِج الغشاء برفق على طبق R2A لإزالة أي فقاعة هواء محبوسة ثم احضن 5 أيام.',
          en: 'Roll membrane gently onto R2A agar, smooth out any trapped air bubbles, cover, and incubate 5 days.',
        },
        realisticTitle: {
          ar: 'انقل الغشاء إلى وسط R2A بتلامس تام دون جيوب هوائية واحضنه للمدة القياسية.',
          en: 'Transfer the membrane onto R2A with bubble-free contact and complete incubation.',
        },
      },
      {
        id: 'count-wfi-limit',
        order: 3,
        guidedTitle: {
          ar: 'وسّم المستعمرات على الشبكة وقارن المجموع بحد التدخل 10 CFU/100 mL.',
          en: 'Mark colonies on the grid and compare total count against the 10 CFU/100 mL WFI action limit.',
        },
        realisticTitle: {
          ar: 'عدّ المستعمرات النامية على الغشاء وأصدر قرار المطابقة الدستورية.',
          en: 'Enumerate grid colonies and issue the compendial water compliance verdict.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'يحجز غشاء 0.45 µm البكتيريا من 100 mL ماء في مستوى واحد، ثم يوفّر وسط R2A منخفض المغذيات بيئة مثالية لانتعاش بكتيريا أنظمة المياه قليلة الغذاء (Oligotrophic bacteria).',
        en: 'A 0.45 µm membrane captures all bacteria from 100 mL; low-nutrient R2A prevents nutrient shock and maximizes recovery of sub-lethally stressed oligotrophic water flora.',
      },
      mechanism: {
        ar: 'أي فقاعة هواء محصورة أسفل الغشاء تقطع انتشار المغذيات عن تلك البقعة وتسبب نقصاً كاذباً في العدّ.',
        en: 'Trapped air pockets beneath the membrane block nutrient diffusion, creating dead zones and false-low colony counts.',
      },
      equations: [
        {
          formula: 'WFI Action Limit ≤ 10 CFU / 100 mL   |   PW Action Limit ≤ 100 CFU / mL',
          description: {
            ar: 'حدود العمل الدستورية لماء الحقن (WFI) والماء النقي (PW).',
            en: 'USP <1231> microbial action thresholds for WFI and Purified Water.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'حد الإجراء لماء الحقن WFI', en: 'WFI Microbial Limit' },
          limit: '≤ 10 CFU / 100 mL',
        },
        {
          parameter: { ar: 'فقاعات الهواء تحت الغشاء', en: 'Sub-Membrane Bubbles' },
          limit: '0 bubbles',
        },
      ],
      pitfalls: [
        {
          ar: 'لمس الغشاء بغير ملقط معقم يزرع بكتيريا الجلد على الغشاء ويعطي تجاوزاً كاذباً.',
          en: 'Touching the membrane bare-handed seeds skin flora onto R2A, causing false OOS excursions.',
        },
      ],
    },
  },
} satisfies Partial<Record<string, LabPadContent>>;

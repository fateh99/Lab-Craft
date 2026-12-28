import type { LabPadContent } from '../../types/labDiagnostics';

export const CLINICAL_AND_FOOD_LAB_PAD = {
  'anatomy-cardiac-ecg': {
    labId: 'anatomy-cardiac-ecg',
    title: {
      ar: 'فسيولوجيا القلب وتفسير تخطيط ECG',
      en: 'Cardiovascular Physiology & ECG Tracing',
    },
    trackLabel: { ar: 'التشريح والفسيولوجيا السريرية', en: 'Clinical Physiology' },
    standardCode: 'AHA/ACC ECG Guidelines',
    overview: {
      objective: {
        ar: 'توصيل أقطاب تخطيط القلب القياسية في مواضعها التشريحية الدقيقة وتحليل موجات \u2066P\u2069 و\u2066QRS\u2069 و\u2066T\u2069 وفترة \u2066PR\u2069 أثناء الراحة والجهد.',
        en: 'Place standard ECG electrodes at anatomical sites and analyze P, QRS, and T waves plus PR interval at rest and during exercise load.',
      },
      importance: {
        ar: 'يُعدّ تخطيط القلب الكهربائي أداة تشخيصية أساسية لتقييم النظم القلبي، التوصيل الأذيني–البطيني، واستجابة النتاج القلبي (\u2066L/min\u2069) للجهد.',
        en: 'ECG tracing is the foundational diagnostic method for evaluating cardiac rhythm, AV conduction, and cardiac output (L/min) response to exertion.',
      },
      specimenContext: {
        ar: 'مسجل تخطيط قلب ثلاثي الأقطاب مع مراقب معدل النبض (\u2066BPM\u2069) ونموذج تحميل جهد ودي.',
        en: 'Three-lead ECG recorder with heart rate (BPM) monitor and sympathetic exercise workload simulation.',
      },
      keyEquipment: [
        { ar: 'أقطاب سطحية لاصقة (RA / LA / LL / RL) وكابلات التوصيل', en: 'Surface adhesive electrodes (RA / LA / LL / RL) & lead cables' },
        { ar: 'جهاز مراقبة وتخطيط قلب رقمي بسرعة ورق \u206625 mm/s\u2069 وحساسية \u206610 mm/mV\u2069', en: 'Digital ECG monitor calibrated at 25 mm/s paper speed & 10 mm/mV gain' },
      ],
    },
    missions: [
      {
        id: 'place-ecg-electrodes',
        order: 1,
        guidedTitle: {
          ar: 'ثبّت أقطاب الأطراف القياسية في مواضعها التشريحية الدقيقة للحصول على إشارة نظيفة.',
          en: 'Position the standard limb electrodes accurately to acquire a low-noise ECG baseline.',
        },
        realisticTitle: {
          ar: 'وصّل أقطاب التخطيط الكهربائي وتحقق من ثبات خط الأساس.',
          en: 'Attach ECG electrodes and verify a stable isoelectric baseline.',
        },
        guidedHint: {
          ar: 'يؤدي عكس الأقطاب إلى انقلاب القطبيات وتشوّه قراءة الموجات.',
          en: 'Reversed limb leads invert wave polarity and misrepresent electrical axis.',
        },
      },
      {
        id: 'record-resting-ecg',
        order: 2,
        guidedTitle: {
          ar: 'سجّل التخطيط أثناء الراحة وقِس معدل النبض (\u2066BPM\u2069) وفترة \u2066PR\u2069 وعرض \u2066QRS\u2069.',
          en: 'Record the resting trace and measure heart rate (BPM), PR interval, and QRS duration.',
        },
        realisticTitle: {
          ar: 'التقط قراءة الراحة واستخرج الأزمنة والفولتيات القياسية (\u2066ms\u2069 / \u2066mV\u2069).',
          en: 'Capture resting ECG telemetry and extract standard intervals (ms / mV).',
        },
      },
      {
        id: 'compare-exercise-load',
        order: 3,
        guidedTitle: {
          ar: 'فعّل وضع الجهد الودي وقارن تغيّر \u2066BPM\u2069 وفترة \u2066PR\u2069 والنتاج القلبي (\u2066L/min\u2069) واربط الموجات بأحداث الدورة القلبية.',
          en: 'Enable exercise load to compare BPM, PR interval, and cardiac output (L/min), and map waves to mechanical events.',
        },
        realisticTitle: {
          ar: 'نفّذ مقارنة الراحة مقابل الجهد وقدّم التفسير الفسيولوجي الكامل.',
          en: 'Complete rest-vs-exercise comparison and submit the physiological interpretation.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'يعكس مخطط \u2066ECG\u2069 انتشار الجهد الكهربائي عبر عضلة القلب: موجة \u2066P\u2069 تمثّل إزالة استقطاب الأذينين، مركب \u2066QRS\u2069 يمثّل إزالة استقطاب البطينين، وموجة \u2066T\u2069 تمثّل إعادة استقطاب البطينين.',
        en: 'The ECG records cardiac electrical depolarization and repolarization: the P wave represents atrial depolarization, the QRS complex represents ventricular depolarization, and the T wave represents ventricular repolarization.',
      },
      mechanism: {
        ar: 'يربط النتاج القلبي (\u2066CO\u2069) بين معدل النبض (\u2066HR\u2069) وحجم الضربة (\u2066SV\u2069). أثناء الجهد الودي يرتفع معدل النبض وتقصر فترة \u2066PR\u2069 وزمن الدورة القلبية لتلبية احتياج الأنسجة للأكسجين.',
        en: 'Cardiac output (CO) equals heart rate (HR) multiplied by stroke volume (SV). Sympathetic exercise load increases HR and shortens both PR interval and total cardiac cycle duration to meet oxygen demand.',
      },
      equations: [
        {
          formula: 'CO (L/min) = [HR (bpm) × SV (mL/beat)] / 1000',
          description: {
            ar: 'معادلة حساب النتاج القلبي من معدل النبض وحجم الضربة.',
            en: 'Cardiac output equation derived from heart rate and stroke volume.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'معدل النبض أثناء الراحة (\u2066HR\u2069)', en: 'Resting Heart Rate (HR)' },
          limit: '60 – 100 bpm',
        },
        {
          parameter: { ar: 'فترة \u2066PR\u2069 الطبيعية', en: 'Normal PR Interval' },
          limit: '120 – 200 ms',
        },
        {
          parameter: { ar: 'عرض مركب \u2066QRS\u2069 الطبيعي', en: 'Normal QRS Duration' },
          limit: '80 – 110 ms',
        },
      ],
      pitfalls: [
        {
          ar: 'تبديل موضعي القطبين \u2066RA\u2069 و\u2066LA\u2069 يؤدي لانقلاب موجة \u2066P\u2069 ومركب \u2066QRS\u2069 في الاتجاه الأول (\u2066Lead I\u2069).',
          en: 'Swapping RA and LA electrodes inverts the P wave and QRS complex in Lead I.',
        },
        {
          ar: 'قراءة التخطيط دون التأكد من معايرة السرعة (\u206625 mm/s\u2069) تسبّب أخطاءً في حساب معدل النبض والأزمنة.',
          en: 'Reading an ECG without confirming 25 mm/s sweep speed causes erroneous HR and interval calculations.',
        },
      ],
    },
  },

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
        { ar: 'كاربول فوكسين، مشعل تسخين بخاري لطيف، وكحول حمضي \u20663% HCl\u2069', en: 'Carbol Fuchsin, gentle flame steam source & 3% Acid-Alcohol' },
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
          ar: 'اغسل بالماء، أزل اللون بكحول الحمض (\u20663% HCl\u2069 في إيثانول)، ثم أضف أزرق الميثيلين.',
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
        ar: 'تمتاز عصيات السل بجدار خلوي شمعي غني بأحماض الميكوليك يمنع دخول الصبغات المائية. يُذيب الفينول والتسخين هذه الطبقة ليتشبع الداخل بكاربول فوكسين، وعند التبريد ينغلق الجدار ويقاوم النزع القوي بحمض \u2066HCl\u2069 (مقاومة الحمض = أحمر فاقع).',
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
        ar: 'استخدام العروة المعايَرة \u20661 µL\u2069 (أو \u206610 µL\u2069) على وسط CLED الخالي من الشوارد لمنع زحف Proteus، وعدّ المستعمرات لحساب CFU/mL وتشخيص عدوى المسالك البولية (UTI).',
        en: 'Inoculate CLED agar quantitatively using a calibrated 1 µL loop, inhibit Proteus swarming via electrolyte deficiency, and calculate CFU/mL for UTI diagnosis.',
      },
      importance: {
        ar: 'تحديد العتبة الكمية (\u2066≥ 10\u2069⁵ CFU/mL) يميّز العدوى البولية الحقيقية عن التلوث الجلدي العابر أثناء جمع العينة.',
        en: 'Quantitative threshold scoring (≥ 10⁵ CFU/mL) distinguishes true urinary tract infection from transient periurethral contamination.',
      },
      specimenContext: {
        ar: 'عينة بول منتصف التبول (MSU) مزروعة على آغار CLED أخضر مائل للزرقة.',
        en: 'Mid-stream urine (MSU) specimen plated quantitatively onto electrolyte-deficient CLED agar.',
      },
      keyEquipment: [
        { ar: 'عروة بلاستيكية/معدنية معايَرة \u20661 µL\u2069 (عامل الضرب 1,000×)', en: 'Calibrated 1 µL loop (1,000× CFU multiplier)' },
        { ar: 'طبق CLED معقم وحاضنة هوائية \u206635–37 °C\u2069', en: 'CLED agar plate & 35–37 °C incubator' },
      ],
    },
    missions: [
      {
        id: 'vertical-loop-dip',
        order: 1,
        guidedTitle: {
          ar: 'اغمس العروة المعايَرة \u20661 µL\u2069 عمودياً تماماً في البول المخلوط لضمان دقة الحجم.',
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
          ar: 'عدّ المستعمرات واضرب × 1,000 لعروة \u20661 µL\u2069، وميّز مستعمرات E. coli الصفراء وحدّد قرار UTI.',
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
        ar: 'توفّر العروة المعايرة حجماً ثابتاً يساوي \u20660.001 mL\u2069 (\u20661 µL\u2069)، وبالتالي فإن كل مستعمرة على طبق CLED تعادل \u20661,000 CFU/mL\u2069 في البول الأصلي.',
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
        ar: 'صف الآبار A1–A10 (تخفيفات المضاد 32 → \u20660.06 µg/mL\u2069) مع بئر شاهد النمو A11 (GC) وبئر العقامة A12 (SC).',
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
          ar: 'وزّع \u206650 µL\u2069 CAMHB في A2–A11 و \u2066100 µL\u2069 في A12 SC، ثم أضف \u2066100 µL\u2069 مضاد 2× (\u206664 µg/mL\u2069) في A1.',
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
          ar: 'نفّذ تخفيف 1:2 من A1 حتى A10 مع مزج 3 مرات، وتخلّص من آخر \u206650 µL\u2069 من A10 في النفايات (لا تضعها في A11!).',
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
          ar: 'أضف \u206650 µL\u2069 من اللقاح المعياري إلى A11 و A10 → A1 (اترك A12 SC بدون لقاح)، اختم واحضن عند \u206635 °C\u2069.',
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
        ar: 'إضافة \u206650 µL\u2069 من اللقاح إلى \u206650 µL\u2069 من المضاد 2× تخفف المضاد فوراً إلى النصف ليصل التركيز النهائي إلى التدرج 32, 16, 8, …, \u20660.06 µg/mL\u2069 وبكثافة نهائية \u20665×10⁵ CFU/mL\u2069.',
        en: 'Adding 50 µL of 1×10⁶ CFU/mL inoculum to 50 µL of 2× drug simultaneously achieves the target 5×10⁵ CFU/mL density and halves drug concentration to 32 → 0.06 µg/mL.',
      },
      mechanism: {
        ar: 'إذا سُكب آخر \u206650 µL\u2069 من A10 في A11 (GC)، يتلوث شاهد النمو بالمضاد؛ وإذا لم تُختم الصفيحة يتبخر الماء ويرتفع التركيز كاذباً.',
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
        ar: 'وزن \u206610 g\u2069 من العينة الغذائية في \u206690 mL\u2069 ماء ببتون مخفف (10⁻¹)، المجانسة الميكانيكية، تحضير التخفيفات 10⁻² و 10⁻³، الصب المصهور في PCA، وحساب CFU/g.',
        en: 'Weigh 10 g food into 90 mL buffered peptone water (10⁻¹), homogenize, dilute serially to 10⁻³ in PCA pour-plates, and compute total aerobic mesophilic count (CFU/g).',
      },
      importance: {
        ar: 'يُعدّ العدّ الهوائي الكلي المؤشر الأساسي لنظافة التصنيع الغذائي وعمر الصلاحية والسلامة الاستهلاكية.',
        en: 'Total Aerobic Mesophilic Count is the core hygiene, shelf-life, and batch-release indicator across food & dairy plants.',
      },
      specimenContext: {
        ar: 'عينة لحم مفروم أو حليب مبستر أو منتجات ألبان للفحص الكمي عند \u206630 °C\u2069 لمدة 72 ساعة.',
        en: 'Raw/processed food matrix enumerated quantitatively on Plate Count Agar (PCA) at 30 °C for 72 h.',
      },
      keyEquipment: [
        { ar: 'ميزان رقمي، كيس مجانسة مزوّد بمرشح، ومجانس مجاديف', en: 'Digital balance, filter bag & paddle blender' },
        { ar: 'أنابيب تخفيف \u20669 mL\u2069 ومصدر آغار PCA مصهور عند \u206645 °C\u2069', en: '9 mL dilution tubes & tempered 45 °C molten PCA' },
      ],
    },
    missions: [
      {
        id: 'weigh-and-homogenize',
        order: 1,
        guidedTitle: {
          ar: 'صفّر الميزان، زن \u206610.0 g\u2069 عينة في \u206690 mL\u2069 BPW (تخفيف 10⁻¹)، وشغّل المجانس الميكانيكي.',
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
          ar: 'حضّر 10⁻² و 10⁻³، انقل \u20661.0 mL\u2069 إلى الأطباق، صبّ آغار PCA عند \u206645 °C\u2069 وحرّك برقم 8.',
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
        ar: 'تبريد الآغار إلى \u206644–46 °C\u2069 قبل الصب يمنع الصدمة الحرارية للبكتيريا الحية التي تُقتل عند الصب مباشرة من حمام \u206660 °C\u2069.',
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
          ar: 'صب آغار ساخن \u2066> 50 °C\u2069 يقتل البكتيريا داخل الطبق ويعطي صفراً كاذباً.',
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
        ar: 'تلقيح مصفوفة 3×3 من أنابيب المرق المحتوية على أنابيب درهام المقلوبة، رصد العكارة وتكوّن الغاز، التحويل التوكيدي لـ BGLB، واستخراج قيمة MPN/\u2066100 mL\u2069.',
        en: 'Inoculate a 3×3 Durham-tube matrix across 3 dilutions, score turbidity + trapped gas, confirm in BGLB broth, and compute MPN/100 mL.',
      },
      importance: {
        ar: 'تُستخدم طريقة MPN عند انخفاض أعداد القولونيات أو وجود رواسب عكرة تمنع العدّ عبر أغشية الترشيح.',
        en: 'MPN excels for turbid water, wastewater, or food slurries unsuitable for membrane filtration.',
      },
      specimenContext: {
        ar: 'عينة مياه آبار/سطحية بتخفيفات \u206610 mL\u2069 (قوة مضاعفة) و \u20661.0 mL\u2069 و \u20660.1 mL\u2069 في مرق LST مع أنابيب درهام.',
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
          ar: 'وزّع \u206610 mL\u2069 و \u20661.0 mL\u2069 و \u20660.1 mL\u2069 في صفوف الأنابيب الثلاثة دون تكوين فقاعات هواء داخل درهام.',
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
          ar: 'احضن 24–48 ساعة عند \u206635 °C\u2069، رصد الغاز، وانقل من الأنابيب الإيجابية إلى BGLB للتأكيد.',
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
          ar: 'سجّل الرمز الثلاثي (مثلاً 3-2-1) واستخرج قيمة MPN/\u2066100 mL\u2069 من الجدول القياسي.',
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
            ar: 'تصحيح قيمة الجدول إذا كان أكبر حجم مختبَر يختلف عن \u206610 mL\u2069.',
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
        ar: 'تنفيذ مراحل الكشف الأربعة الإلزامية عن السالمونيلا: الإغناء غير الانتقائي (BPW)، الإغناء الانتقائي (RVS عند \u206641.5 °C\u2069 و MKTTn)، العزل على XLD و HEK، والتأكيد البيوكيميائي TSI/Urea.',
        en: 'Execute the 4-stage Salmonella protocol: Non-selective pre-enrichment (BPW), selective enrichment (RVS 41.5 °C & MKTTn), plating on XLD/HEK, and TSI/Urea confirmation.',
      },
      importance: {
        ar: 'يشترط معيار السلامة الخلو التام من السالمونيلا (Absence in \u206625 g\u2069/\u206610 g\u2069)؛ وأي إغفال للإغناء يضيع الخلايا المجهدة.',
        en: 'Zero tolerance (Absence in 25 g / 10 g) applies to food and pharmaceuticals; skipping pre-enrichment misses sub-lethally injured cells.',
      },
      specimenContext: {
        ar: '\u206625 g\u2069 عينة غذائية أو دوائية في \u2066225 mL\u2069 مرق ببتون مخفف BPW.',
        en: '25 g food or pharmaceutical matrix suspended in 225 mL Buffered Peptone Water (BPW).',
      },
      keyEquipment: [
        { ar: 'مرق BPW، أنابيب RVS و MKTTn، وحمام/حاضنة \u206641.5 °C\u2069', en: 'BPW bottle, RVS & MKTTn broths & 41.5 °C incubator' },
        { ar: 'أطباق XLD و HEK، وأنابيب TSI و Urea Agar', en: 'XLD & HEK agar plates, TSI & Urea confirmation tubes' },
      ],
    },
    missions: [
      {
        id: 'pre-enrichment-bpw',
        order: 1,
        guidedTitle: {
          ar: 'جانس العينة في \u2066225 mL\u2069 BPW واحضن عند \u206637 °C\u2069 لإصلاح الخلايا المجهدة.',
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
          ar: 'انقل \u20660.1 mL\u2069 إلى RVS (حضن عند \u206641.5 °C\u2069) و \u20661.0 mL\u2069 إلى MKTTn (\u206637 °C\u2069).',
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
          ar: 'خطّط على XLD و HEK لترصد المستعمرات الحمراء بمركز \u2066H₂S\u2069 أسود، وأكّد عبر TSI و Urea (−).',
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
        ar: 'تستهلك السالمونيلا الزايلوز ثم تنزع كربوكسيل اللايسين لتعيد الوسط XLD للون الأحمر القلوي وتنتج غاز \u2066H₂S\u2069 الذي يترسب كمركز أسود من كبريتيد الحديد FeS.',
        en: 'Salmonella exhausts xylose, then decarboxylates lysine to revert XLD colonies alkaline red while reducing thiosulfate into black FeS H₂S-positive centers.',
      },
      mechanism: {
        ar: 'الحرارة المرتفعة لمرق RVS (\u206641.5 °C\u2069) مع صبغة Malachite Green تقمع الفلورا المرافقة بينما تنجو السالمونيلا؛ واختبار اليوريا السالب يميّزها عن Proteus المشابه لها بـ \u2066H₂S\u2069.',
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
      ar: 'الطلب البيوكيميائي للأكسجين لمدة 5 أيام (\u2066BOD₅\u2069)',
      en: '5-Day Biochemical Oxygen Demand (BOD₅)',
    },
    trackLabel: { ar: 'البيئة والمياه', en: 'Environmental & Water QC' },
    standardCode: 'APHA 5210B / ISO 5815-1',
    overview: {
      objective: {
        ar: 'قياس استهلاك الأكسجين المذاب خلال 5 أيام في ظلام تام عند \u206620 °C\u2069 وتدقيق شروط الصلاحية الثلاثة وحساب \u2066BOD₅\u2069 = (\u2066DO₁\u2069 − \u2066DO₅\u2069)/P.',
        en: 'Quantify dissolved oxygen depletion over 5 days in total darkness at 20 °C, audit all 3 validity gates, and calculate BOD₅ = (DO₁ − DO₅)/P.',
      },
      importance: {
        ar: 'المؤشر التنظيمي الأهم لتقييم تلوث مياه الصرف الصحي والصناعي قبل التصريف للأنهار والبيئة المائية.',
        en: 'Primary regulatory compliance assay protecting rivers and marine life from hypoxic organic discharge.',
      },
      specimenContext: {
        ar: 'مياه معالَجة (P = 0.20) أو مياه صرف صناعي خام (P = 0.02) في قوارير \u2066300 mL\u2069 مصنفرة.',
        en: 'Treated effluent (P = 0.20) or industrial wastewater (P = 0.02) in 300 mL ground-glass BOD bottles.',
      },
      keyEquipment: [
        { ar: 'قارورتا BOD \u2066300 mL\u2069 بطوق متسع وسدادات زجاجية + أغطية تبخر', en: 'Two 300 mL flared-neck BOD bottles, stoppers & caps' },
        { ar: 'مقياس \u2066pH\u2069 رقمي، مجس الأكسجين المذاب (DO)، وحاضنة مظلمة \u206620 °C\u2069', en: 'Digital pH meter, DO probe & 20 °C dark incubator (0 lux)' },
      ],
    },
    missions: [
      {
        id: 'check-neutralize-ph',
        order: 1,
        guidedTitle: {
          ar: 'افحص \u2066pH\u2069 العينة وعادِله بـ \u2066H₂SO₄\u2069/\u2066NaOH\u2069 حتى 7.0 \u2066± 0.3\u2069 ثم وزّع حجم العينة Vₛ في Sample فقط.',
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
          ar: 'املأ قارورتي Sample و Blank بماء التخفيف المُهوّى إلى \u2066100%\u2069 دون أي فقاعة هواء وأغلقهما.',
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
          ar: 'قِس \u2066DO₁\u2069، املأ الختم المائي في الطوق المتسع، ضع أغطية التبخر، وأغلق الحاضنة المظلمة \u206620 °C\u2069 لـ 5 أيام.',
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
          ar: 'قِس \u2066DO₅\u2069، دقّق بوابات الصلاحية الثلاثة، احسب (\u2066DO₁\u2069−\u2066DO₅\u2069)/P وأصدر القرار البيئي.',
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
        ar: 'تستهلك البكتيريا الهوائية الأكسجين المذاب أثناء أكسدة الكربون العضوي؛ يقيس الفرق (\u2066DO₁\u2069 − \u2066DO₅\u2069) مقسوماً على معامل التخفيف P الحمل البيوكيميائي القابل للتحلل.',
        en: 'Aerobic microorganisms consume dissolved oxygen proportional to biodegradable carbonaceous load; dividing oxygen depletion by volumetric dilution P recovers sample BOD₅.',
      },
      mechanism: {
        ar: 'الطوق المتسع المملوء بالماء يمنع تسلل \u2066O₂\u2069 الجوي عبر السدادة المصنفرة، والظلام التام (0 lux) يمنع الطحالب من البناء الضوئي وتوليد \u2066O₂\u2069 زائف.',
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
          parameter: { ar: 'نقص العينة (\u2066DO₁\u2069 − \u2066DO₅\u2069)', en: 'Minimum Sample Depletion' },
          limit: '≥ 2.0 mg/L',
        },
        {
          parameter: { ar: 'الأكسجين المتبقي (\u2066DO₅\u2069)', en: 'Minimum Residual DO₅' },
          limit: '≥ 1.0 mg/L',
        },
      ],
      pitfalls: [
        {
          ar: 'نسيان القسمة على معامل التخفيف P يُعطي رقم \u2066BOD₅\u2069 أقل بـ 5× إلى 50× من الحقيقي.',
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
        ar: 'تركيز عينات المياه عبر غشاء \u20660.2 µm\u2069 وإذابتها في \u206610 mL\u2069 Page’s Saline، المعالجة الانتقائية بالحرارة \u206650 °C\u2069 والحمض \u2066pH 2.2\u2069، الزرع على BCYE/GVPC، وتأكيد اعتماد L-Cysteine.',
        en: 'Concentrate water via 0.2 µm membrane into 10 mL Page’s Saline, apply 50 °C heat and pH 2.2 acid pretreatments on BCYE/GVPC, and confirm L-cysteine dependency.',
      },
      importance: {
        ar: 'منع تفشي داء الفيالقة المميت عبر أنظمة المياه الساخنة بالمستشفيات وأبراج التبريد الصناعية.',
        en: 'Prevents fatal Legionnaires’ disease outbreaks in hospital hot-water loops and cooling towers.',
      },
      specimenContext: {
        ar: 'مياه مستشفى Matrix B (\u20661000 mL\u2069) أو برج تبريد Matrix C (\u2066100 mL\u2069) مع فلورا مرافقة عالية.',
        en: 'Hospital potable water Matrix B (1000 mL) or cooling tower basin Matrix C (100 mL).',
      },
      keyEquipment: [
        { ar: 'وحدة ترشيح غشائي \u20660.2 µm\u2069 ومضخة تفريغ و \u206610 mL\u2069 Page’s Saline', en: '0.2 µm membrane filtration rig & 10 mL Page’s Saline' },
        { ar: 'حمام مائي \u206650 °C\u2069، محلول حمضي \u2066HCl\u2069–\u2066KCl\u2069 \u2066pH 2.2\u2069، وأطباق فحمية BCYE/GVPC', en: '50 °C water bath, pH 2.2 acid buffer & BCYE/GVPC plates' },
        { ar: 'طبق تأكيد مقسوم BCYE (+Cys / −Cys) ومصدر إضاءة مائلة', en: 'Split confirmation plate BCYE (+Cys / −Cys) & oblique light' },
      ],
    },
    missions: [
      {
        id: 'filter-and-elute',
        order: 1,
        guidedTitle: {
          ar: 'ثبّت غشاء \u20660.2 µm\u2069، رشّح العينة، انقل الغشاء إلى \u206610 mL\u2069 Page’s Saline ورجّه \u2066100%\u2069.',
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
          ar: 'وزّع على 3 أنابيب: غير معالَج، حرارة \u206650 °C\u2069 (\u206630 min\u2069)، وحمض \u2066pH 2.2\u2069 (\u20665 min\u2069)، ثم ازرع وافرد واحضن عند \u206636 °C\u2069.',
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
        ar: 'تحتاج الليجيونيلا إلى L-Cysteine والحديد للنمو ويمتص الفحم المنشط الجذور الحرة السامة في وسط BCYE؛ بينما تقضي صدمة \u206650 °C\u2069 أو \u2066pH 2.2\u2069 والمضادات في GVPC على الفلورا المنافسة السريعة.',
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
          ar: 'تجاوز \u206655 °C\u2069 بالحمام المائي أو 7 دقائق بالحمض يقتل الليجيونيلا ويُظهر نتيجة سلبية كاذبة خطيرة.',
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
        ar: 'ترشيح \u2066100 mL\u2069 من ماء الحقن (WFI) عبر غشاء \u20660.45 µm\u2069 معقّم، نقله بملقط معقم دون فقاعات هواء إلى وسط R2A، وعدّ المستعمرات مقارنة بحد \u206610 CFU/100 mL\u2069.',
        en: 'Vacuum-filter 100 mL WFI through a sterile 0.45 µm membrane, transfer with sterile forceps bubble-free onto R2A agar, and count CFU against the 10 CFU/100 mL action limit.',
      },
      importance: {
        ar: 'يُعدّ الماء النقي وماء الحقن المادة الخام الأكبر في المصانع الدوائية، وتجاوزه للحد الميكروبي يهدد مأمونية الحقن.',
        en: 'Purified Water & WFI constitute the largest pharmaceutical excipient by volume; microbial excursions threaten sterile parenteral safety.',
      },
      specimenContext: {
        ar: 'عينة ماء حقن \u2066100 mL\u2069 مزروعة على وسط R2A منخفض المغذيات عند \u206630–35 °C\u2069 لـ 5 أيام.',
        en: '100 mL WFI sample plated on low-nutrient R2A agar incubated at 30–35 °C for 5 days.',
      },
      keyEquipment: [
        { ar: 'حامل ترشيح وقمع تفريغ + غشاء شبكة \u20660.45 µm\u2069 + ملقط معقم', en: 'Filtration manifold, 0.45 µm gridded membrane & sterile forceps' },
        { ar: 'طبق R2A آغار وحاضنة 5 أيام', en: 'R2A agar plate & 5-day incubator' },
      ],
    },
    missions: [
      {
        id: 'aseptic-membrane-mount',
        order: 1,
        guidedTitle: {
          ar: 'ركّب الغشاء بالملقط المعقم على الحامل، اقفل القمع، صب \u2066100 mL\u2069 ثم شغّل مضخة التفريغ.',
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
          ar: 'وسّم المستعمرات على الشبكة وقارن المجموع بحد التدخل \u206610 CFU/100 mL\u2069.',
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
        ar: 'يحجز غشاء \u20660.45 µm\u2069 البكتيريا من \u2066100 mL\u2069 ماء في مستوى واحد، ثم يوفّر وسط R2A منخفض المغذيات بيئة مثالية لانتعاش بكتيريا أنظمة المياه قليلة الغذاء (Oligotrophic bacteria).',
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
  'clinical-elisa-diagnostics': {
    labId: 'clinical-elisa-diagnostics',
    title: {
      ar: 'سحب الدم الوريدي واختبار ELISA السريري التشخيصي',
      en: 'Clinical Diagnostic ELISA & Phlebotomy',
    },
    trackLabel: { ar: 'الطب البشري والتشخيص الجزيئي', en: 'Clinical Medicine & Molecular Diagnostics' },
    standardCode: 'ISO 15189 • CLSI GP41 • CLSI EP12',
    overview: {
      objective: {
        ar: 'إتقان سلسلة التشخيص السريري كاملة من السحب الوريدي بأنبوب \u2066SST\u2069 الأصفر وتجهيز المصل إلى مقايسة \u2066ELISA\u2069 عند \u2066450 nm\u2069 وإصدار قرار مخبري وسريري مزدوج.',
        en: 'Master the full clinical workflow from Yellow SST venipuncture and serum preparation to 450 nm ELISA execution and dual QC/clinical decision making.',
      },
      importance: {
        ar: 'تؤثر الأخطاء قبل التحليل (الانحلال الدموي أو اختيار أنبوب خاطئ أو بقاء الرباط أكثر من \u206660 s\u2069) مباشرة على موثوقية \u2066OD₄₅₀\u2069 وسلامة القرار الطبي للمريض.',
        en: 'Pre-analytical faults such as hemolysis, wrong anticoagulant tubes, or prolonged tourniquet time directly distort OD₄₅₀ readings and endanger clinical management.',
      },
      specimenContext: {
        ar: 'عينات مصل سريرية لفحص \u2066TSH\u2069 الكمي أو \u2066HBsAg\u2069 النوعي قبل علاج \u2066TKI\u2069.',
        en: 'Clinical serum specimens screened for quantitative TSH or pre-TKI qualitative HBsAg.',
      },
      keyEquipment: [
        { ar: 'أنابيب سحب الدم الملونة (\u2066SST\u2069 أصفر، \u2066Heparin\u2069 أخضر، \u2066EDTA\u2069 بنفسجي)', en: 'Color-coded Vacutainer tubes (Yellow SST, Green Heparin, Purple EDTA)' },
        { ar: 'جهاز طرد مركزي متوازن مع أنبوب ماء للموازنة', en: 'Balanced tabletop centrifuge with water counterbalance tube' },
        { ar: 'ماصّة دقيقة، أطراف معقّمة، مشط غسيل \u2066PBST\u2069، حاضنة \u206637 °C\u2069، وقارئ \u2066450 nm\u2069', en: 'Micropipette, sterile tips, PBST wash comb, 37 °C incubator, and 450 nm reader' },
      ],
    },
    missions: [
      {
        id: 'phlebotomy-sst',
        order: 1,
        guidedTitle: {
          ar: 'تحقق من الباركود واسحب الدم بأنبوب \u2066SST\u2069 الأصفر مع فك الرباط قبل \u206660 s\u2069.',
          en: 'Verify barcode and draw into Yellow SST while releasing the tourniquet within 60 s.',
        },
        realisticTitle: {
          ar: 'نفّذ السحب الوريدي السليم وتجنب الانحلال الدموي واختيار الأنبوب الخاطئ.',
          en: 'Perform safe venipuncture without hemolysis or anticoagulant mismatch.',
        },
      },
      {
        id: 'centrifuge-serum',
        order: 2,
        guidedTitle: {
          ar: 'اترك العينة للتجلّط ثم وازن الطرد المركزي بأنبوب ماء مقابل لفصل المصل.',
          en: 'Allow clotting and balance the rotor with a water tube to separate clean serum.',
        },
        realisticTitle: {
          ar: 'حضّر المصل النقي وتأكد من غياب تلوّن الانحلال الوردي.',
          en: 'Prepare clean serum and inspect for pink hemolytic interference.',
        },
      },
      {
        id: 'elisa-execute',
        order: 3,
        guidedTitle: {
          ar: 'وزّع الآبار بأطراف معقّمة جديدة، اغسل \u20663×\u2069، حضّن عند \u206637 °C\u2069، وأضف \u2066H₂SO₄\u2069 قبل قراءة \u2066450 nm\u2069.',
          en: 'Load wells with fresh tips, wash 3×, incubate at 37 °C, and add H₂SO₄ before 450 nm reading.',
        },
        realisticTitle: {
          ar: 'نفّذ مقايسة \u2066ELISA\u2069 الكاملة مع الحفاظ على نقاء الضوابط \u2066NC/PC\u2069.',
          en: 'Execute the full ELISA strip maintaining NC/PC control integrity.',
        },
      },
      {
        id: 'dual-decision',
        order: 4,
        guidedTitle: {
          ar: 'احسب نسبة \u2066S/CO\u2069 وأصدر حكم جودة المختبر والخطوة السريرية المناسبة.',
          en: 'Calculate S/CO ratio and submit both the lab QC verdict and clinical next step.',
        },
        realisticTitle: {
          ar: 'فسّر قيم \u2066OD₄₅₀\u2069 واكشف أي فشل في ضبط الجودة أو العينة قبل الإبلاغ.',
          en: 'Interpret OD₄₅₀ readings and catch any QC or pre-analytical rejection prior to reporting.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'تعتمد مقايسة الساندويتش \u2066ELISA\u2069 على احتجاز المستضد بين جسم مضاد مثبّت وآخر مرتبط بإنزيم \u2066HRP\u2069؛ يؤدي تفاعل ركيزة \u2066TMB\u2069 ثم حمض \u2066H₂SO₄\u2069 إلى لون أصفر يتناسب مع التركيز عند \u2066450 nm\u2069.',
        en: 'Sandwich ELISA captures antigen between an immobilized antibody and an HRP-conjugated detector; TMB oxidation followed by H₂SO₄ stop solution produces yellow absorbance proportional to concentration at 450 nm.',
      },
      mechanism: {
        ar: 'تضاعف خطوة الإنزيم حساسية الكشف، بينما تمنع ثلاث تمريرات غسيل بمحلول \u2066PBST\u2069 تراكم الكاشف غير المرتبط، ويحول حمض الكبريتيك الامتصاص الأقصى إلى \u2066450 nm\u2069.',
        en: 'Enzymatic amplification boosts sensitivity while 3× PBST washes eliminate unbound HRP background, and sulfuric acid stabilizes peak absorbance at 450 nm.',
      },
      equations: [
        {
          formula: 'S/CO = Mean Patient OD₄₅₀ / Cutoff OD₄₅₀',
          description: {
            ar: 'نسبة العينة إلى الحد الفاصل (\u2066S/CO ≥ 1.0\u2069 تُعد إيجابية إذا نجح \u2066QC\u2069).',
            en: 'Sample-to-Cutoff ratio (S/CO ≥ 1.0 indicates reactive/positive when QC passes).',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'الضابط السلبي NC', en: 'Negative Control (NC)' },
          limit: 'OD₄₅₀ ≤ 0.20',
        },
        {
          parameter: { ar: 'الضابط الإيجابي PC', en: 'Positive Control (PC)' },
          limit: 'OD₄₅₀ ≥ 1.00',
        },
      ],
      pitfalls: [
        {
          ar: 'إعادة استخدام طرف \u2066PC\u2069 داخل بئر \u2066NC\u2069 يرفع الامتصاصية فوق \u20660.90\u2069 ويُبطل اللوحة بالكامل.',
          en: 'Reusing a PC or positive sample tip in NC pushes OD₄₅₀ above 0.90 and invalidates the plate.',
        },
        {
          ar: 'رجّ أنبوب الدم بعنف يسبّب انحلالاً دموياً يرفع القراءة بنحو \u2066+0.42 OD₄₅₀\u2069.',
          en: 'Vigorous shaking causes hemolysis that adds approximately +0.42 OD₄₅₀ spectral bias.',
        },
        {
          ar: 'لا تخلط بين أنبوب \u2066SST\u2069 الذهبي/الأصفر (هلام فاصل للمصل) وأنبوب \u2066SPS\u2069 الأصفر الشاحب لمزارع الدم الميكروبيولوجية.',
          en: 'Distinguish Gold/Yellow SST (clot activator / separator gel) from pale-yellow SPS microbiology blood-culture tubes.',
        },
      ],
    },
  },
  'clinical-pcr-electrophoresis': {
    labId: 'clinical-pcr-electrophoresis',
    title: {
      ar: 'استخلاص DNA وتضخيم PCR والرحلان الكهربائي',
      en: 'DNA Extraction, PCR & Agarose Gel Electrophoresis',
    },
    trackLabel: { ar: 'الطب البشري والتشخيص الجزيئي', en: 'Clinical Medicine & Molecular Diagnostics' },
    standardCode: 'CLSI MM03 • MIQE • ISO 15189',
    overview: {
      objective: {
        ar: 'استخلاص \u2066DNA\u2069 النقي من دم \u2066EDTA\u2069، والتحقق من نسبة \u2066A₂₆₀/A₂₈₀\u2069، وتنفيذ تضخيم \u2066PCR\u2069 عند \u206658 °C\u2069 وفصل الحزم على هلام \u20661.5%\u2069 أجاروز تحت \u2066UV\u2069.',
        en: 'Extract pure DNA from Purple EDTA blood, verify A₂₆₀/A₂₈₀ purity, run 58 °C PCR, and resolve bands on a 1.5% agarose gel under UV.',
      },
      importance: {
        ar: 'يكشف \u2066PCR\u2069 اندماج \u2066BCR-ABL1\u2069 في \u2066CML\u2069 والتوقيع الثلاثي \u2066D21S11\u2069 في متلازمة داون، مع كشف صارم لتلوّث \u2066NTC\u2069 أو تثبيط \u2066Heparin\u2069.',
        en: 'Molecular PCR detects BCR-ABL1 fusions in CML and tri-allelic D21S11 signatures in Trisomy 21 while guarding against NTC carryover and Heparin inhibition.',
      },
      specimenContext: {
        ar: 'دم كامل في أنبوب \u2066EDTA\u2069 البنفسجي لاستخلاص \u2066DNA\u2069 من طبقة \u2066Buffy Coat\u2069.',
        en: 'Whole blood collected in Purple EDTA for buffy-coat genomic DNA extraction.',
      },
      keyEquipment: [
        { ar: 'عمود استخلاص سيليكا، طارد مركزي دقيق، وقارئ \u2066Micro-UV\u2069', en: 'Silica spin column, micro-centrifuge, and Micro-UV spectrophotometer' },
        { ar: 'مبرمج حراري \u2066PCR\u2069 مع قرص حرارة التحام (\u206642–72 °C\u2069)', en: 'PCR thermal cycler with draggable annealing dial (42–72 °C)' },
        { ar: 'حوض رحلان \u20661.5%\u2069 أجاروز في \u20661× TAE\u2069 وجهاز \u2066UV 312 nm\u2069', en: 'Horizontal 1.5% agarose gel tank (1× TAE) and 312 nm UV transilluminator' },
      ],
    },
    missions: [
      {
        id: 'edta-extract',
        order: 1,
        guidedTitle: {
          ar: 'اسحب أنبوب \u2066EDTA\u2069 البنفسجي واستخلص \u2066DNA\u2069 مع قياس \u2066A₂₆₀/A₂₈₀\u2069.',
          en: 'Draw Purple EDTA blood, extract DNA, and record Micro-UV A₂₆₀/A₂₈₀.',
        },
        realisticTitle: {
          ar: 'تجنّب أنبوبَي \u2066Heparin\u2069 و\u2066SST\u2069 وأكمل غسيل الإيثانول البارد.',
          en: 'Avoid Heparin/SST pitfalls and complete the cold ethanol wash.',
        },
      },
      {
        id: 'pcr-setup',
        order: 2,
        guidedTitle: {
          ar: 'أضف \u2066Master Mix\u2069 و\u2066Taq\u2069 والعينات بأطراف جديدة واضبط \u206658 °C\u2069 لـ \u206635\u2069 دورة.',
          en: 'Add Master Mix, Taq, and templates with fresh tips, and run 35 cycles at 58 °C.',
        },
        realisticTitle: {
          ar: 'احمِ الشاهد السلبي \u2066NTC\u2069 واضبط حرارة الالتحام الدقيقة.',
          en: 'Prevent NTC cross-contamination and tune accurate annealing temperature.',
        },
      },
      {
        id: 'gel-uv',
        order: 3,
        guidedTitle: {
          ar: 'اسحب المشط، حمّل الآبار، وصِل الأسود بالأعلى والأحمر بالأسفل، وشغّل \u2066100 V\u2069.',
          en: 'Pull comb, load wells, connect Black (−) top & Red (+) bottom, and run 100 V.',
        },
        realisticTitle: {
          ar: 'تأكد من قاعدة \u2066Run to Red\u2069 وقِس أحجام الحزم تحت \u2066UV\u2069.',
          en: 'Maintain Run to Red polarity and measure fragment sizes under UV.',
        },
      },
      {
        id: 'molecular-verdict',
        order: 4,
        guidedTitle: {
          ar: 'أدخل نسبة \u2066A₂₆₀/A₂₈₀\u2069 وحجم الحزمة المستهدفة وأصدر القرار المزدوج.',
          en: 'Enter A₂₆₀/A₂₈₀ purity, target band size, and submit your Dual Decision.',
        },
        realisticTitle: {
          ar: 'ارفض التشغيل إذا ظهر تلوّث أو تثبيط أو خطأ قطبية.',
          en: 'Reject the run whenever contamination, inhibition, or reversed polarity occurs.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'يضاعف تفاعل \u2066PCR\u2069 مقطعاً نوعياً عبر \u206635\u2069 دورة حرارية (\u206695 °C / 58 °C / 72 °C\u2069)، ثم يفصل الهلام القطع السالبة الشحنة من الأسود (\u2066−\u2069) نحو القطب الأحمر الموجب (\u2066+\u2069) حسب طولها بوحدة \u2066bp\u2069.',
        en: 'PCR exponentially amplifies a target locus across 35 thermal cycles (95 °C / 58 °C / 72 °C), and agarose electrophoresis separates negatively charged fragments from Black (−) to Red (+) by size (bp).',
      },
      mechanism: {
        ar: 'تمثّل نسبة \u2066A₂₆₀/A₂₈₀\u2069 بين \u20661.80–2.00\u2069 نقاء \u2066DNA\u2069. عملياً يتطلب \u2066BCR-ABL1\u2069 فحص \u2066RT-PCR\u2069 (\u2066RNA → cDNA\u2069) لاتساع نقاط الكسر الإنترونية (\u2066250 / 385 bp\u2069 تعتمد على البادئات)، ويمثّل \u2066D21S11\u2069 نموذجاً لـ \u2066QF-PCR\u2069 مع تأكيد الحالات غير الحاسمة بعدة واسمات أو بالتنميط النووي.',
        en: 'A₂₆₀/A₂₈₀ between 1.80 and 2.00 confirms pure DNA. Clinically, BCR-ABL1 requires RT-PCR (RNA → cDNA) due to large intronic breakpoints (250/385 bp depend on primers), while D21S11 models rapid QF-PCR (uninformative/homozygous profiles require multi-marker panels or confirmatory karyotyping).',
      },
      equations: [
        {
          formula: 'Purity = A₂₆₀ ÷ A₂₈₀  (Pure DNA: 1.80–2.00)',
          description: {
            ar: 'معادلة نقاء الحمض النووي على جهاز \u2066Micro-UV\u2069.',
            en: 'Micro-UV nucleic acid purity ratio.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'نقاء \u2066DNA (A₂₆₀/A₂₈₀)\u2069', en: 'DNA Purity (A₂₆₀/A₂₈₀)' },
          limit: '1.80 – 2.00',
        },
        {
          parameter: { ar: 'الشاهد السلبي NTC', en: 'No-Template Control (NTC)' },
          limit: '0 bands',
        },
      ],
      pitfalls: [
        {
          ar: 'يربط \u2066EDTA\u2069 أيونات \u2066Mg²⁺\u2069 فيحفظ \u2066DNA\u2069 عند الاستخلاص، بينما يسمّم \u2066Heparin\u2069 الأخضر إنزيم \u2066Taq\u2069 كلياً ويُخفي حتى الشاهد الداخلي.',
          en: 'EDTA chelates Mg²⁺ to preserve DNA prior to silica cleanup, whereas Green Heparin poisons Taq Polymerase and erases even the internal control.',
        },
        {
          ar: 'عكس الأقطاب يجعل \u2066DNA\u2069 يهاجر عكسياً خارج الهلام نحو الأعلى، وأي حزمة في \u2066NTC\u2069 تُبطل التشغيل بالكامل.',
          en: 'Reversed electrodes drive DNA backward off the gel, and any band in NTC invalidates the entire PCR run.',
        },
      ],
    },
  },
  'clinical-karyotyping-cytogenetics': {
    labId: 'clinical-karyotyping-cytogenetics',
    title: {
      ar: 'الوراثة الخلوية والتنميط النووي الكامل (G-Banding)',
      en: 'Cytogenetics, G-Banding & Full 46-Chromosome Karyotyping',
    },
    trackLabel: { ar: 'الطب البشري والتشخيص الجزيئي', en: 'Clinical Medicine & Molecular Diagnostics' },
    standardCode: 'ISCN • CAP Cytogenetics • ISO 15189',
    overview: {
      objective: {
        ar: 'زراعة الخلايا اللمفاوية من أنبوب \u2066Heparin\u2069 الأخضر، وإيقاف الطور الاستوائي بـ \u2066Colcemid\u2069، وإجراء \u2066G-Banding\u2069 وترتيب \u206646/47\u2069 صبغياً لإصدار صيغة \u2066ISCN\u2069.',
        en: 'Culture live lymphocytes from Green Sodium Heparin, arrest metaphases with Colcemid, apply G-banding, and pair all 46/47 chromosomes to report ISCN nomenclature.',
      },
      importance: {
        ar: 'يُعد التنميط النووي المعيار الذهبي لتأكيد تثلث الصبغي \u206621\u2069 (\u206647,XX,+21\u2069) وانتقال فيلادلفيا \u2066t(9;22)\u2069 في \u2066CML\u2069.',
        en: 'Full metaphase karyotyping is the diagnostic gold standard confirming Trisomy 21 (47,XX,+21) and Philadelphia translocation t(9;22) in CML.',
      },
      specimenContext: {
        ar: 'دم كامل غير متجلّط محفوظ في أنبوب هيبارين الصوديوم الأخضر (\u2066Sodium Heparin\u2069).',
        en: 'Live unclotted whole blood collected in a Green Sodium Heparin vacutainer tube.',
      },
      keyEquipment: [
        { ar: 'قارورة وسط \u2066RPMI-1640\u2069 ومحفّز \u2066PHA\u2069 وحاضنة \u206637 °C / 5% CO₂\u2069', en: 'RPMI-1640 culture flask, PHA mitogen, and 37 °C / 5% CO₂ incubator' },
        { ar: 'كواشف \u2066Colcemid\u2069 و\u20660.075 M KCl\u2069 ومثبت \u2066Carnoy (3:1)\u2069 وصبغة \u2066Trypsin + Giemsa\u2069', en: 'Colcemid, 0.075 M KCl, Carnoy (3:1) fixative, and Trypsin + Giemsa stain' },
        { ar: 'مجهر ضوئي \u20661000×\u2069 ولوحة ترتيب صبغيات بعدسة \u20661.8×\u2069', en: '1000× oil microscope and interactive karyogram board with 1.8× G-band loupe' },
      ],
    },
    missions: [
      {
        id: 'heparin-culture',
        order: 1,
        guidedTitle: {
          ar: 'اسحب أنبوب \u2066Heparin\u2069 الأخضر وازرع في \u2066RPMI-1640 + PHA\u2069 لمدة \u206672 h\u2069.',
          en: 'Draw Green Heparin blood and culture in RPMI-1640 + PHA for 72 h.',
        },
        realisticTitle: {
          ar: 'تجنّب أنبوبَي \u2066EDTA\u2069 و\u2066SST\u2069 لأنهما يعطيان صفراً من الأطوار الاستوائية.',
          en: 'Avoid EDTA and SST tubes which yield zero dividing metaphases.',
        },
      },
      {
        id: 'harvest-gband',
        order: 2,
        guidedTitle: {
          ar: 'أضف \u2066Colcemid\u2069 و\u2066KCl\u2069 و\u2066Carnoy\u2069 وأسقط من \u206640–60 cm\u2069 ولوّن بـ \u2066Trypsin + Giemsa\u2069.',
          en: 'Add Colcemid, KCl, and Carnoy; drop from 40–60 cm and stain with Trypsin + Giemsa.',
        },
        realisticTitle: {
          ar: 'حافظ على ارتفاع الإسقاط لتفادي تداخل الصبغيات تحت المجهر.',
          en: 'Maintain optimal drop height to avoid overlapping chromosome spreads.',
        },
      },
      {
        id: 'pair-karyogram',
        order: 3,
        guidedTitle: {
          ar: 'رتّب جميع المجموعات الثماني (\u2066A–G+Sex\u2069) بالعدسة \u20661.8×\u2069 مع وضع \u2066p\u2069 للأعلى.',
          en: 'Sort all 8 groups (A–G+Sex) using the 1.8× loupe with p-arms facing upward.',
        },
        realisticTitle: {
          ar: 'اكشف تثلث \u206621\u2069 أو \u2066der(9)/der(22)\u2069 بدقة دون تلميحات تلقائية.',
          en: 'Identify Trisomy 21 or der(9)/der(22) without automated hints.',
        },
      },
      {
        id: 'iscn-report',
        order: 4,
        guidedTitle: {
          ar: 'احسب المؤشر الانقسامي (\u2066MI %\u2069) واختر صيغة \u2066ISCN\u2069 والقرار المزدوج.',
          en: 'Calculate Mitotic Index (MI %), select the ISCN formula, and submit Dual Decision.',
        },
        realisticTitle: {
          ar: 'ارفض العينة واطلب إعادة سحب \u2066Heparin\u2069 إذا كان الانتشار غير صالح.',
          en: 'Reject and request fresh Green Heparin draw whenever spread quality fails.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'يحفّز \u2066PHA\u2069 انقسام الخلايا اللمفاوية التائية، بينما يوقف \u2066Colcemid\u2069 المغزل في الطور الاستوائي ويُنفّخ \u20660.075 M KCl\u2069 الخلايا لتتفجّر وتُفرِق الصبغيات.',
        en: 'PHA stimulates T-lymphocyte mitosis, Colcemid arrests the spindle at metaphase, and hypotonic 0.075 M KCl swells cells for clean spreading.',
      },
      mechanism: {
        ar: 'يهضم \u2066Trypsin\u2069 البروتينات جزئياً فيُظهر \u2066Giemsa\u2069 الأشرطة المظلمة الغنية بـ \u2066A-T\u2069 والفاتحة الغنية بـ \u2066G-C\u2069، مما يميّز \u2066der(9)\u2069 المتطاول و\u2066der(22)\u2069 القصير ويميز \u206647,XX,+21\u2069 (أنثى) عن المرجع الذكري \u206647,XY,+21\u2069.',
        en: 'Partial Trypsin digestion followed by Giemsa highlights AT-rich dark and GC-rich light G-bands distinguishing elongated der(9), shortened Ph der(22), and female 47,XX,+21 vs male reference 47,XY,+21.',
      },
      equations: [
        {
          formula: 'MI (%) = (Metaphases ÷ Total Counted) × 100',
          description: {
            ar: 'المؤشر الانقسامي لتقييم كفاءة الزراعة والحصاد.',
            en: 'Mitotic Index equation assessing culture and harvest yield.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'الأنبوب المطلوب (\u2066Heparin\u2069)', en: 'Required Tube (Sodium Heparin)' },
          limit: 'Green Cap',
        },
        {
          parameter: { ar: 'ارتفاع إسقاط الشريحة', en: 'Slide Drop Height' },
          limit: '40 – 60 cm',
        },
        {
          parameter: { ar: 'المجموعة \u2066A (1–3)\u2069 • الأطول', en: 'Group A (1–3) • Largest' },
          limit: '1,3 Meta · 2 Submeta',
        },
        {
          parameter: { ar: 'المجموعة \u2066B (4–5)\u2069 • طويلة', en: 'Group B (4–5) • Large' },
          limit: 'Submeta (short p)',
        },
        {
          parameter: { ar: 'المجموعة \u2066C (6–12 + X)\u2069 • متوسطة', en: 'Group C (6–12 + X) • Medium' },
          limit: 'Submeta (9q dark band)',
        },
        {
          parameter: { ar: 'المجموعة \u2066D (13–15)\u2069 • متوسطة', en: 'Group D (13–15) • Medium' },
          limit: 'Acro + Satellites',
        },
        {
          parameter: { ar: 'المجموعة \u2066E (16–18)\u2069 • قصيرة', en: 'Group E (16–18) • Short' },
          limit: '16 Meta · 17–18 Submeta',
        },
        {
          parameter: { ar: 'المجموعة \u2066F (19–20)\u2069 • قصيرة جداً', en: 'Group F (19–20) • Very Short' },
          limit: 'Meta (symmetric)',
        },
        {
          parameter: { ar: 'المجموعة \u2066G (21–22 + Y)\u2069 • الأقصر', en: 'Group G (21–22 + Y) • Shortest' },
          limit: '21–22 Acro+Sat · Y no sat',
        },
      ],
      pitfalls: [
        {
          ar: 'استخدام \u2066EDTA\u2069 يعطي \u20660\u2069 أطوار استوائية، واستخدام \u2066SST\u2069 يجلّط الدم الكامل.',
          en: 'EDTA yields 0 metaphases and SST clots whole blood preventing live culture.',
        },
        {
          ar: 'الصبغي \u2066Y\u2069 لا يحمل سواتل بينما تحملها صبغيات المجموعتين \u2066D (13–15)\u2069 و\u2066G (21–22)\u2069.',
          en: 'Chromosome Y has no satellites, unlike acrocentric groups D (13–15) and G (21–22).',
        },
        {
          ar: 'حسب قاعدة \u2066ISCN\u2069 يُوضع الذراع القصير \u2066p\u2069 دائماً للأعلى والذراع الطويل \u2066q\u2069 للأسفل.',
          en: 'Per ISCN nomenclature, always orient the short p-arm UP and long q-arm DOWN.',
        },
      ],
    },
  },
  'full-patient-diagnostic-journey': {
    labId: 'full-patient-diagnostic-journey',
    title: {
      ar: 'رحلة التشخيص الطبي المتكاملة',
      en: 'Full Patient Diagnostic Journey',
    },
    trackLabel: { ar: 'الطب البشري والتشخيص الجزيئي', en: 'Clinical Medicine & Molecular Diagnostics' },
    standardCode: 'CLSI GP41 • ISO 15189 • MIQE • ISCN',
    overview: {
      objective: {
        ar: 'ربط سحب دم واحد ثلاثي الأنابيب (\u2066CLSI\u2069) عبر غرف \u2066ELISA\u2069 و\u2066PCR/Gel\u2069 و\u2066Karyotyping\u2069 لإصدار قرار سريري موحّد.',
        en: 'Connect one CLSI 3-tube venipuncture across ELISA, PCR/Gel, and Karyotyping rooms into a unified hospital decision.',
      },
      importance: {
        ar: 'يمثّل المسار المتكامل الممارسة الواقعية للمستشفيات، حيث تنتقل أخطاء ما قبل التحليل عبر جميع الفحوصات التالية.',
        en: 'Mirrors real hospital workflows where pre-analytical draw errors propagate across every downstream assay.',
      },
      specimenContext: {
        ar: 'ثلاثة أنابيب من وخزة واحدة: \u2066Yellow SST\u2069 و\u2066Green Heparin\u2069 و\u2066Purple EDTA\u2069.',
        en: 'Three tubes from a single venipuncture: Yellow SST, Green Heparin, and Purple EDTA.',
      },
      keyEquipment: [
        { ar: 'حامل أنابيب \u2066CLSI\u2069 ومنصّة سحب وريدي لمسية', en: 'CLSI 3-tube rack and tactile venipuncture bench' },
        { ar: 'غرف \u2066ELISA\u2069 و\u2066PCR/Gel\u2069 و\u2066Karyotyping\u2069 المتصلة', en: 'Connected ELISA, PCR/Gel, and Karyotyping diagnostic rooms' },
        { ar: 'التقرير الموحّد وأطلس الواقع المدمج', en: 'Unified hospital chart and combined Reality Bridge atlas' },
      ],
    },
    missions: [
      {
        id: 'clsi-intake',
        order: 1,
        guidedTitle: {
          ar: 'اسحب \u2066SST\u2069 ثم \u2066Heparin\u2069 ثم \u2066EDTA\u2069 وتجنّب الرجّ العنيف.',
          en: 'Draw SST → Heparin → EDTA in CLSI order and invert gently.',
        },
        realisticTitle: {
          ar: 'راقب التلوّث المتبادل بـ \u2066EDTA\u2069 وصحة توزيع الأنابيب.',
          en: 'Guard against EDTA carryover and mislabeled room tubes.',
        },
      },
      {
        id: 'connected-rooms',
        order: 2,
        guidedTitle: {
          ar: 'أكمل غرف \u2066ELISA\u2069 و\u2066PCR/Gel\u2069 و\u2066Karyotyping\u2069 بالترتيب.',
          en: 'Complete connected ELISA, PCR/Gel, and Karyotyping rooms in sequence.',
        },
        realisticTitle: {
          ar: 'يتأثر أداء كل غرفة مباشرة بالأنبوب القادم من مرحلة السحب.',
          en: 'Each room directly inherits the exact tube collected during intake.',
        },
      },
      {
        id: 'unified-report',
        order: 3,
        guidedTitle: {
          ar: 'اربط \u2066S/CO\u2069 وحزم \u2066bp\u2069 وصيغة \u2066ISCN\u2069 في قرار سريري واحد.',
          en: 'Integrate S/CO, bp bands, and ISCN into one unified clinical plan.',
        },
        realisticTitle: {
          ar: 'ارفض العينة المتأثرة واطلب إعادة السحب عند وجود مخالفة \u2066CLSI\u2069.',
          en: 'Reject and redraw affected tubes whenever CLSI or labeling fails.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'تمنع سلسلة \u2066CLSI\u2069 القياسية انتقال أملاح \u2066K₂-EDTA\u2069 إلى أنابيب المصل أو الزراعة الحية، ما يضمن موثوقية النتائج الثلاث معاً.',
        en: 'Standard CLSI sequence prevents K₂-EDTA carryover into serum or live lymphocyte tubes, safeguarding all three downstream assays.',
      },
      mechanism: {
        ar: 'يُحوَّل كل أنبوب مسحوب إلى غرفته المخصّصة (\u2066SST → ELISA\u2069، \u2066EDTA → PCR\u2069، \u2066Heparin → Karyotyping\u2069) مع حفظ حالة الانحلال الدموي والترتيب.',
        en: 'Each drawn tube feeds its assigned room (SST → ELISA, EDTA → PCR, Heparin → Karyotyping) carrying hemolysis and CLSI flags.',
      },
      equations: [
        {
          formula: 'CLSI GP41: Yellow SST → Green Heparin → Purple EDTA',
          description: {
            ar: 'الترتيب الإلزامي لهذه الأنابيب الثلاثة (بعد قوارير مزارع الدم والأنبوب الأزرق الفاتح للسترات إن طُلبا) لتفادي التلوّث المتبادل.',
            en: 'Mandatory order of draw for these 3 tubes (placed after blood-culture bottles & light-blue citrate tubes when ordered) to prevent additive carryover.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'ترتيب السحب (\u2066CLSI\u2069)', en: 'CLSI Order of Draw' },
          limit: 'SST → Hep → EDTA',
        },
        {
          parameter: { ar: 'مطابقة الأنابيب للغرف', en: 'Room Tube Matching' },
          limit: '3 / 3 Exact',
        },
      ],
      pitfalls: [
        {
          ar: 'سحب \u2066EDTA\u2069 أولاً يلوّث الأنابيب التالية ويُبطل التحليل السريري.',
          en: 'Drawing EDTA first contaminates subsequent tubes and invalidates clinical interpretation.',
        },
        {
          ar: 'تبديل شارة أنبوب غرفة مع أخرى ينقل الخطأ مباشرة لتلك الغرفة.',
          en: 'Swapping a tube label directly propagates the wrong anticoagulant into that room.',
        },
      ],
    },
  },
} satisfies Partial<Record<string, LabPadContent>>;

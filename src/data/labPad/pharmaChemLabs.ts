import type { LabPadContent } from '../../types/labDiagnostics';

export const PHARMA_CHEM_LAB_PAD = {
  'chem-hplc-paracetamol-assay': {
    labId: 'chem-hplc-paracetamol-assay',
    title: {
      ar: 'معايرة الباراسيتامول بجهاز HPLC-UV (USP <621>)',
      en: 'HPLC-UV Paracetamol Tablet Assay (USP <621>)',
    },
    trackLabel: { ar: 'ضبط الجودة الدوائية', en: 'Pharma QC Chemistry' },
    standardCode: 'USP <621> Chromatography / BP Paracetamol Assay',
    overview: {
      objective: {
        ar: 'تحضير المحلول القياسي ومستخلص الأقراص المطحونة والترشيح عبر \u20660.45 µm\u2069 ثم حقنها في عمود \u2066C18\u2069 وحساب النسبة المئوية للتركيز الدوائي (% Assay) ومطابقة USP <621>.',
        en: 'Prepare working standard and filtered 0.45 µm tablet extract, inject onto a reversed-phase C18 column, verify System Suitability (RSD ≤ 2.0%), and compute % Assay potency.',
      },
      importance: {
        ar: 'اختبار التحقق الكمي الرسمي لضمان أن كل قرص دوائي يحتوي بدقة \u206695.0%–105.0%\u2069 من الجرعة المعلنة قبل الإفراج عن التشغيلة الدوائية.',
        en: 'Core compendial potency assay confirming every pharmaceutical tablet batch contains 95.0%–105.0% of label claim prior to QA release.',
      },
      specimenContext: {
        ar: 'أقراص باراسيتامول \u2066500 mg\u2069 مسحوقة ومذابة في الطور المتحرك المائي الميثانولي.',
        en: 'Comminuted 500 mg Paracetamol tablets extracted in aqueous methanol mobile phase.',
      },
      keyEquipment: [
        { ar: 'ميزان تحليلي بدقة \u20660.1 mg\u2069 ودورق حجمي \u2066100 mL\u2069 وحمام سونيكيتور', en: 'Analytical balance (0.1 mg), 100 mL volumetric flasks & ultrasonic bath' },
        { ar: 'مرشح حقنة \u20660.45 µm\u2069 وفيال حقن ونظام \u2066HPLC-UV\u2069 بعمود \u2066C18\u2069 عند \u2066254 nm\u2069', en: '0.45 µm syringe filter, autosampler vial & C18 HPLC-UV detector at 254 nm' },
      ],
    },
    missions: [
      {
        id: 'weigh-and-dilute',
        order: 1,
        guidedTitle: {
          ar: 'صفّر الميزان (Tare)، زن عينة الأقراص المطحونة بدقة وأذبها بالسونيكيتور حتى الحجم \u2066100 mL\u2069.',
          en: 'Tare analytical balance, weigh tablet powder accurately, sonicate, and dilute to 100 mL mark.',
        },
        realisticTitle: {
          ar: 'حضّر المحلول القياسي ومستخلص العينة وزنهما وأكمل الحجم المعاير.',
          en: 'Prepare volumetric standard and sample solutions to specified gravimetric mass.',
        },
        guidedHint: {
          ar: 'أغلق أبواب حاجز الهواء قبل تسجيل الوزن لتفادي تذبذب الميزان.',
          en: 'Close balance draft shields before recording final mass.',
        },
      },
      {
        id: 'filter-sample-vial',
        order: 2,
        guidedTitle: {
          ar: 'رشّح مستخلص العينة عبر مرشح حقنة \u20660.45 µm\u2069 داخل فيال الحقن لحماية عمود \u2066C18\u2069.',
          en: 'Filter tablet extract through a 0.45 µm syringe filter into the autosampler vial.',
        },
        realisticTitle: {
          ar: 'أزِل الشوائب غير الذائبة من مستخلص العينة قبل نقلها لفيال الحقن.',
          en: 'Clarify sample extract into the autosampler vial prior to chromatographic injection.',
        },
        guidedHint: {
          ar: 'الحقن المباشر دون ترشيح يسد فريت العمود ويرفع الضغط.',
          en: 'Injecting unfiltered excipient particles plugs the C18 frit.',
        },
      },
      {
        id: 'inject-and-calculate',
        order: 3,
        guidedTitle: {
          ar: 'شغّل ملاءمة النظام (System Suitability)، احقن العينة، ثم احسب % Assay.',
          en: 'Run System Suitability check, inject sample, and calculate % Assay from peak areas.',
        },
        realisticTitle: {
          ar: 'نفّذ التحليل الكروماتوغرافي للقياسي والعينة وأصدر نتيجة المطابقة الدستورية.',
          en: 'Acquire standard and sample chromatograms and report quantitative % Assay.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'تعتمد الكروماتوغرافيا السائلة معكوسة الطور \u2066(RP-HPLC)\u2069 على توزيع المادة الفعالة غير القطبية نسبياً بين طور ثابت محب للدهون \u2066(C18 / C8 / PFP)\u2069 وطور متحرك قطبي \u2066(H₂O / MeOH)\u2069 مع قياس الامتصاص عند \u2066254 nm\u2069. ويُفضَّل \u2066RP-HPLC\u2069 على الطور العادي \u2066(NP-HPLC)\u2069 في معظم المعايرات الدوائية لتوافقه مع المحاليل المائية، ثباته تجاه الرطوبة، وسهولة ضبط \u2066pH\u2069.',
        en: 'Reversed-Phase HPLC (RP-HPLC) separates analytes by hydrophobic partitioning between a non-polar stationary phase (C18/C8/PFP) and a polar aqueous-organic mobile phase (H₂O/MeOH), quantifying UV absorbance at 254 nm. RP-HPLC is preferred over Normal-Phase (NP-HPLC) for most pharma assays due to aqueous solubility, moisture stability, pH control, and lower solvent toxicity.',
      },
      mechanism: {
        ar: 'تتناسب مساحة القمة \u2066(Peak Area)\u2069 خطياً مع تركيز الباراسيتامول. يوفّر \u2066C18 (ODS)\u2069 أعلى احتجاز وتكرارية للباراسيتامول، بينما يقصّر \u2066C8 (Octyl)\u2069 زمن الاستبقاء \u2066tR\u2069 ويضيف \u2066PFP\u2069 انتقائية عطرية \u2066(π–π)\u2069. أمّا \u2066HILIC\u2069 فيُختار للمركبات شديدة القطبية بنسبة \u2066ACN > 70%\u2069، ويُستخدم \u2066CN (NP-HPLC)\u2069 في المذيبات العضوية غير القطبية مثل الهكسان.',
        en: 'Peak area scales linearly with Paracetamol concentration. C18 (ODS) provides optimal retention and reproducibility; C8 (Octyl) lowers retention time (tR) and backpressure; PFP adds aromatic π–π selectivity. By contrast, HILIC targets ultra-polar analytes under high ACN (> 70%) and CN (NP-HPLC) targets non-aqueous normal-phase separations.',
      },
      equations: [
        {
          formula: '% Assay = (A_spl / A_std) × (W_std / W_spl) × (V_spl / V_std) × P_std',
          description: {
            ar: 'معادلة حساب الفعالية الدوائية بنسبة المساحة والوزن والنقاوة القياسية.',
            en: 'External-standard % Assay potency formula corrected for weight and standard purity.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'ملاءمة النظام (\u2066%RSD\u2069 لمساحة 5 حقن قياسية)', en: 'System Suitability Area %RSD' },
          limit: '≤ 2.0%',
        },
        {
          parameter: { ar: 'عامل التماثل \u2066(Tailing Factor T)\u2069', en: 'USP Tailing Factor (T)' },
          limit: '≤ 2.0',
        },
        {
          parameter: { ar: 'العمود المعتمد والحد الأقصى للضغط', en: 'Approved Column & Max Pressure' },
          limit: 'C18 ≤ 400 bar / C8 ≤ 400 bar',
        },
        {
          parameter: { ar: 'حدود القبول للدواء \u2066(% Assay)\u2069', en: 'Paracetamol Potency Range' },
          limit: '95.0% – 105.0%',
        },
      ],
      pitfalls: [
        {
          ar: 'حقن عينة دون ترشيح \u20660.45 µm\u2069 يتلف عمود الفصل \u2066C18\u2069 ويرفع الضغط فوق الحد المسموح \u2066(400 bar)\u2069.',
          en: 'Skipping 0.45 µm filtration fouls the C18 guard/analytical column and triggers overpressure (> 400 bar).',
        },
        {
          ar: 'اختيار عمود \u2066HILIC\u2069 أو \u2066CN (NP-HPLC)\u2069 مع طور متحرك مائي يسبّب ضعف استبقاء واتساع القمة وانحراف \u2066tR\u2069.',
          en: 'Selecting HILIC or CN (NP-HPLC) with an aqueous methanol mobile phase causes poor retention, peak broadening, and shifted tR.',
        },
        {
          ar: 'نسيان موازنة خط الأساس أو وجود فقاعات هواء في المضخة يسبّب انجراف القمم وتشوّه \u2066%RSD\u2069.',
          en: 'Air bubbles in pump heads cause erratic retention shifts and failing %RSD (> 2.0%).',
        },
      ],
    },
  },

  'pharma-hplc-assay': {
    labId: 'pharma-hplc-assay',
    title: {
      ar: 'مقايسة الفعالية الدوائية لقرص باراسيتامول عبر HPLC',
      en: 'Pharma QC Potency Assay via RP-HPLC',
    },
    trackLabel: { ar: 'ضبط الجودة الدوائية', en: 'Pharma QC Chemistry' },
    standardCode: 'USP <621> / ICH Q2(R2) Pharmaceutical Assay',
    overview: {
      objective: {
        ar: 'تحديد تركيز المادة الفعالة في تشغيلة إنتاجية والتحقق من استيفاء معايير ملاءمة النظام (عدد الصفائح النظرية N، معامل التماثل T، التكرارية RSD%).',
        en: 'Quantify active pharmaceutical ingredient potency in a production batch while verifying System Suitability (N, T, %RSD).',
      },
      importance: {
        ar: 'يمنع طرح أي تشغيلة دوائية ناقصة الجرعة أو زائدة التركيز عبر مقارنة دقيقة مقابل المعيار المرجعي الأولي.',
        en: 'Prevents releasing sub-potent or super-potent batches by calibrating detector response against USP primary reference standards.',
      },
      specimenContext: {
        ar: 'تشغيلة أقراص دوائية قيد الإفراج النوعي مع محلول مرجعي قياسي معلوم النقاوة.',
        en: 'Finished pharmaceutical tablet composite paired with certified USP reference standard.',
      },
      keyEquipment: [
        { ar: 'مضخة ثنائية التدرج، حاقن آلي، عمود \u2066C18\u2069، وكاشف UV-Vis PDA', en: 'Binary HPLC pump, autosampler, C18 column & PDA UV-Vis detector' },
        { ar: 'مرشح حقنة \u20660.45 µm\u2069، دورق حجمي معايَر، وميزان تحليلي', en: '0.45 µm syringe filter, Class-A volumetric flasks & analytical balance' },
      ],
    },
    missions: [
      {
        id: 'weigh-and-dilute',
        order: 1,
        guidedTitle: {
          ar: 'حضّر المحلول القياسي ومستخلص التشغيلة وزنهما وأكمل الحجم بالطور المتحرك.',
          en: 'Weigh reference standard and tablet powder, extract cleanly, and make to volume.',
        },
        realisticTitle: {
          ar: 'أكمل التحضير الوزني والحجمي للمحاليل القياسية ومحاليل الاختبار.',
          en: 'Complete gravimetric and volumetric preparation of standard and batch samples.',
        },
      },
      {
        id: 'filter-sample-vial',
        order: 2,
        guidedTitle: {
          ar: 'رشّح العينة عبر مرشح \u20660.45 µm\u2069 داخل قارورة الحقن وتأكد من خلوها من الفقاعات.',
          en: 'Filter sample extract through 0.45 µm into an HPLC vial free of trapped bubbles.',
        },
        realisticTitle: {
          ar: 'صفِّ العينة في قارورة الحقن الآلي وتفحّص جاهزية القارورة.',
          en: 'Transfer clarified sample into the autosampler vial and inspect headspace.',
        },
      },
      {
        id: 'inject-and-calculate',
        order: 3,
        guidedTitle: {
          ar: 'قيّم كروماتوغرام القياسي والعينة وتحقق من N \u2066≥ 2000\u2069 و %RSD \u2066≤ 2.0%\u2069 واحسب % Assay.',
          en: 'Acquire chromatograms, confirm N ≥ 2000 and %RSD ≤ 2.0%, and compute % Assay.',
        },
        realisticTitle: {
          ar: 'قم بتشغيل تسلسل الحقن واحسب النتيجة الكمية وحدد قرار الإفراج عن التشغيلة.',
          en: 'Run chromatographic sequence, compute potency, and issue batch release decision.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'تضمن معايير ملاءمة النظام في \u2066USP <621>\u2069 ثبات كفاءة العمود وتماثل القمة قبل قبول أي بيانات كمية. ويُفضَّل الطور المعكوس \u2066(RP-HPLC)\u2069 على الطور العادي \u2066(NP-HPLC)\u2069 في أغلب المعايرات الدوائية لتوافقه مع المحاليل المائية، استقراره أمام الرطوبة، وسهولة ضبط درجة الحموضة \u2066pH\u2069.',
        en: 'USP <621> System Suitability validates column plate count, peak symmetry, and injection precision prior to batch acceptance. RP-HPLC is preferred over NP-HPLC in most pharma QC assays for aqueous compatibility, moisture tolerance, pH control, and greener solvent mixtures.',
      },
      mechanism: {
        ar: 'يعبّر عدد الصفائح النظرية \u2066N = 16(tR / W)²\u2069 عن حدة الفصل. يُختار \u2066C18\u2069 كعمود قياسي للمركبات متوسطة القطبية، \u2066C8\u2069 لتسريع التحليل وتخفيف الضغط، و\u2066PFP\u2069 للمتماكبات العطرية؛ في حين يُخصَّص \u2066HILIC\u2069 للجزيئات شديدة القطبية و\u2066CN (NP-HPLC)\u2069 للفصل في مذيبات غير قطبية.',
        en: 'Theoretical plates N = 16(tR / W)² reflect column efficiency. Pick C18 as the default RP column, C8 for faster elution and lower backpressure, and PFP for aromatic isomers; reserve HILIC for ultra-polar solutes and CN (NP-HPLC) for non-aqueous lipid/isomer separations.',
      },
      equations: [
        {
          formula: 'N = 16 × (t_R / W)²   |   T = W₀.₀₅ / (2f)',
          description: {
            ar: 'حساب كفاءة العمود الكروماتوغرافي ومعامل التماثل الدستوري.',
            en: 'Compendial column efficiency (N) and USP peak tailing factor (T).',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'الصفائح النظرية \u2066(N)\u2069', en: 'Theoretical Plates (N)' },
          limit: '≥ 2,000',
        },
        {
          parameter: { ar: 'دقة الحقن المتكرر \u2066(%RSD)\u2069', en: 'Replicate Precision (%RSD)' },
          limit: '≤ 2.0%',
        },
        {
          parameter: { ar: 'حد الضغط الأقصى حسب العمود', en: 'Column Max Pressure Limit' },
          limit: 'C18/C8 ≤ 400 · HILIC ≤ 350 · CN ≤ 300 bar',
        },
        {
          parameter: { ar: 'مواصفة القوة الدوائية', en: 'Potency Specification' },
          limit: '95.0% – 105.0%',
        },
      ],
      pitfalls: [
        {
          ar: 'قراءة مساحة قمة غير متماثلة \u2066(T > 2.0)\u2069 أو تشغيل عمود غير متوافق \u2066(HILIC / CN)\u2069 يؤدي لتقدير خاطئ للفعالية.',
          en: 'Integrating tailed peaks (T > 2.0) or running a mismatched column (HILIC/CN) distorts peak shape and potency accuracy.',
        },
        {
          ar: 'تجاوز حد الضغط المسموح للعمود (خصوصاً \u2066CN ≤ 300 bar\u2069 أو \u2066HILIC ≤ 350 bar\u2069) يتلف الحشوة والفريت.',
          en: 'Exceeding column pressure limits (notably CN ≤ 300 bar or HILIC ≤ 350 bar) damages frit seals and stationary phase packing.',
        },
      ],
    },
  },

  'troubleshoot-hplc-gc': {
    labId: 'troubleshoot-hplc-gc',
    title: {
      ar: 'استكشاف وإصلاح أعطال جهاز HPLC-UV',
      en: 'HPLC-UV Diagnostic Troubleshooting Bench',
    },
    trackLabel: { ar: 'الأجهزة والتحليل الآلي', en: 'Instrumentation & Troubleshooting' },
    standardCode: 'USP <621> / Analytical Instrument Qualification',
    overview: {
      objective: {
        ar: 'تشخيص أعطال الضغط المرتفع، انجراف خط الأساس، وفقاعات الهواء أو القمم المتشظية وإعادة تأهيل أداء الجهاز.',
        en: 'Diagnose overpressure, air-pocket baseline spikes, tailing peaks, or frit blockages and restore HPLC chromatographic suitability.',
      },
      importance: {
        ar: 'مهارة أساسية لمهندس ضبط الجودة ومحلل المختبرات لتقليل توقف الأجهزة ومنع إصدار كروماتوغرامات مشوهة.',
        en: 'Essential analytical skill to minimize instrument downtime and prevent reporting corrupted chromatographic data.',
      },
      specimenContext: {
        ar: 'نظام HPLC يعاني من شذوذ في منحنى الضغط أو شكل القمة القياسية.',
        en: 'Active HPLC flow path exhibiting pressure oscillation or peak distortion symptoms.',
      },
      keyEquipment: [
        { ar: 'صمام التصريف Purge، مضخة المذيب، عمود الحماية والعمود \u2066C18\u2069', en: 'Pump purge valve, solvent reservoir degasser, guard cartridge & C18 column' },
        { ar: 'مقاييس الضغط ومرشح السحب وخط المسار الشعري', en: 'Inline pressure transducer, solvent inlet frit & capillary tubing' },
      ],
    },
    missions: [
      {
        id: 'diagnose-symptom',
        order: 1,
        guidedTitle: {
          ar: 'افحص الكروماتوغرام وقراءة الضغط لتحديد سبب العطل (فقاعات هواء، انسداد فريت، أو خلل مذيب).',
          en: 'Inspect pressure trace and chromatogram morphology to pinpoint the root fault.',
        },
        realisticTitle: {
          ar: 'حلّل مؤشرات الجهاز ومنحنى الضغط لتحديد الخلل الفني.',
          en: 'Analyze detector trace and pressure profile to identify the instrument malfunction.',
        },
      },
      {
        id: 'remediate-hardware',
        order: 2,
        guidedTitle: {
          ar: 'نفّذ الإجراء التصحيحي المناسب يدوياً (فتح صمام Purge / غسل أو استبدال المرشح / ضبط المذيب).',
          en: 'Perform the physical remediation (purge trapped gas, flush/swap frit, or correct mobile phase).',
        },
        realisticTitle: {
          ar: 'نفّذ الصيانة التصحيحية الملائمة على وحدات الجهاز.',
          en: 'Execute the corrective hardware maintenance step on the flow path.',
        },
      },
      {
        id: 'verify-recovery',
        order: 3,
        guidedTitle: {
          ar: 'أعد الحقن المرجعي وتأكد من استقرار الضغط واستيفاء %RSD وتماثل القمة.',
          en: 'Re-inject reference standard and confirm stable backpressure, %RSD ≤ 2.0%, and clean peak symmetry.',
        },
        realisticTitle: {
          ar: 'أجرِ حقنة التحقق للتأكد من عودة ملاءمة النظام للوضع الطبيعي.',
          en: 'Run verification injection to confirm full chromatographic recovery.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'يعكس منحنى الضغط وشكل القمة الحالة الميكانيكية لمسار التدفق؛ فالتذبذب يدل على هواء في صمام الفحص، بينما القفز المتصاعد يدل على انسداد الفريت أو العمود.',
        en: 'Pressure profiles and peak shape directly map fluidic health: rhythmic ripple points to check-valve air bubbles, while monotonic pressure climbing signals particulate plugging.',
      },
      mechanism: {
        ar: 'تفريغ صمام Purge يطرد الفقاعات بمسار منخفض المقاومة، وغسل العمود أو تبديل فلتر الحماية يستعيد التدفق الصفحي المنتظم.',
        en: 'Opening the purge valve vents compressible gas pockets at near-zero backpressure, while replacing clogged frits restores laminar flow.',
      },
      equations: [
        {
          formula: 'ΔP = (η · L · u) / (B · d_p²)',
          description: {
            ar: 'معادلة دارسي لضغط العمود تبعاً للزوجة η وطول العمود وحجم الحبيبات d_p.',
            en: 'Darcy column backpressure dependence on viscosity (η), column length, and particle diameter.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'تذبذب الضغط', en: 'Pressure Ripple' },
          limit: '≤ 2 bar',
        },
        {
          parameter: { ar: 'التكرارية بعد الإصلاح', en: 'Post-Fix %RSD' },
          limit: '≤ 2.0%',
        },
      ],
      pitfalls: [
        {
          ar: 'ضخ مذيب غير منزوع الغاز (Undegassed) يعيد تكوّن فقاعات الهواء داخل خلايا الكشف.',
          en: 'Running undegassed mobile phase re-introduces micro-bubbles inside the UV flow cell.',
        },
      ],
    },
  },

  'chem-mobile-phase-prep': {
    labId: 'chem-mobile-phase-prep',
    title: {
      ar: 'تحضير الطور المتحرك وضبط الـ \u2066pH\u2069 (التحريك والترشيح بالتفريغ)',
      en: 'HPLC Mobile Phase Preparation & pH Calibration',
    },
    trackLabel: { ar: 'الكيمياء التحليلية', en: 'Analytical Chemistry' },
    standardCode: 'USP <621> / Buffer & Solvent Degassing SOP',
    overview: {
      objective: {
        ar: 'وزن ملح الفوسفات المنظم، إذابته بالمحرك المغناطيسي، معايرة مقياس الـ \u2066pH\u2069 وضبط الحموضة بالضبط ثم الترشيح عبر غشاء \u20660.45 µm\u2069 مع التفريغ.',
        en: 'Weigh phosphate buffer salt, dissolve on the magnetic stirrer, calibrate pH probe, titrate to exact target pH, and vacuum-filter through 0.45 µm with degassing.',
      },
      importance: {
        ar: 'أكثر من \u206660%\u2069 من مشاكل انجراف القمم في HPLC ناتجة عن خطأ في ضبط \u2066pH\u2069 المحلول المنظم أو عدم ترشيحه وتفريغ الغازات منه.',
        en: 'Over 60% of HPLC retention drift stems from miscalibrated buffer pH or un-degassed, unfiltered mobile phase.',
      },
      specimenContext: {
        ar: 'محلول منظم فوسفات \u206650 mM\u2069 ممتزج مع المذيب العضوي (الأسيتونتريل أو الميثانول).',
        en: '50 mM phosphate aqueous buffer blended with organic modifier (Acetonitrile / Methanol).',
      },
      keyEquipment: [
        { ar: 'محرك مغناطيسي (Magnetic Stirrer) وقضيب تحريك PTFE', en: 'Magnetic stirrer plate & PTFE stir bar' },
        { ar: 'مقياس \u2066pH\u2069 معاير بنقطتين (\u2066pH 4.0 / 7.0\u2069) ووحدة ترشيح بالتفريغ \u20660.45 µm\u2069', en: 'Two-point calibrated pH meter & 0.45 µm vacuum filtration unit' },
      ],
    },
    missions: [
      {
        id: 'weigh-and-dissolve',
        order: 1,
        guidedTitle: {
          ar: 'أضف الملح المنظم والماء النقي وحرّك على المحرك المغناطيسي حتى الذوبان التام.',
          en: 'Combine buffer salt with ultrapure water and spin on the magnetic stirrer until fully dissolved.',
        },
        realisticTitle: {
          ar: 'حضّر المحلول المنظم وأذبه تجانسياً بالكامل.',
          en: 'Dissolve weighed buffer salt completely into aqueous solvent.',
        },
      },
      {
        id: 'adjust-target-ph',
        order: 2,
        guidedTitle: {
          ar: 'اغمس قطب الـ \u2066pH\u2069 واضبط الرقم الهيدروجيني بدقة باستخدام حمض الفوسفوريك أو \u2066NaOH\u2069 قبل خلط العضوي.',
          en: 'Immerse calibrated pH electrode and adjust accurately before adding organic solvent.',
        },
        realisticTitle: {
          ar: 'قِس واضبط الرقم الهيدروجيني للمحلول المائي وفق المواصفة.',
          en: 'Measure and titrate aqueous buffer pH to compendial specification.',
        },
        guidedHint: {
          ar: 'يُضبط الـ \u2066pH\u2069 دائماً في الطور المائي قبل إضافة الميثانول أو الأسيتونتريل.',
          en: 'Always adjust aqueous buffer pH prior to adding organic solvent.',
        },
      },
      {
        id: 'filter-and-degas',
        order: 3,
        guidedTitle: {
          ar: 'رشّح الطور المتحرك عبر غشاء \u20660.45 µm\u2069 بالتفريغ وأتمم إزالة الغازات الذائبة.',
          en: 'Vacuum-filter mobile phase across a 0.45 µm membrane and degas thoroughly.',
        },
        realisticTitle: {
          ar: 'رشّح المحلول النهائي بالتفريغ وتخلّص من الغازات المذابة.',
          en: 'Filter and degas the final blended mobile phase.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'تحدّد درجة حموضة الطور المتحرك حالة التأيّن للمركبات الحمضية والقاعدية، فتمنع القمم المزدوجة وتحافظ على ثبات زمن الاحتجاز t_R.',
        en: 'Buffer pH governs analyte ionization equilibrium per Henderson-Hasselbalch, stabilizing retention time t_R and suppressing peak splitting.',
      },
      mechanism: {
        ar: 'الترشيح عبر غشاء \u20660.45 µm\u2069 يزيل أي دقائق غير ذائبة قبل دخولها لمضخة HPLC، بينما يطرد التفريغ الغازات المذابة لمنع التكهف (Cavitation).',
        en: '0.45 µm vacuum filtration captures sub-micron particulates and concurrently strips dissolved oxygen/nitrogen to prevent pump cavitation.',
      },
      equations: [
        {
          formula: 'pH = pKₐ + log₁₀([A⁻] / [HA])',
          description: {
            ar: 'معادلة هندرسون-هاسلبالخ لحساب سعة المحلول المنظم وتأين الدواء.',
            en: 'Henderson-Hasselbalch buffer equation controlling analyte ionization state.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'سماحية ضبط الـ \u2066pH\u2069', en: 'Target pH Tolerance' },
          limit: '± 0.10 pH units',
        },
        {
          parameter: { ar: 'مقاس مسام الترشيح', en: 'Filtration Pore Rating' },
          limit: '0.45 µm',
        },
      ],
      pitfalls: [
        {
          ar: 'ترك القارورة الزجاجية دون سونيكيشن أو ترشيح يسبب فقاعات متقطعة وتذبذب خط الأساس.',
          en: 'Skipping filtration and degassing triggers baseline spikes inside the UV cell.',
        },
      ],
    },
  },

  'usp-dissolution-paddle': {
    labId: 'usp-dissolution-paddle',
    title: {
      ar: 'اختبار التحلل الدوائي USP <711> (الجهاز II — المجداف)',
      en: 'Tablet Dissolution Testing USP <711> (Apparatus II)',
    },
    trackLabel: { ar: 'ضبط الجودة الدوائية', en: 'Pharma QC Release' },
    standardCode: 'USP <711> Dissolution — Apparatus II (Paddle)',
    overview: {
      objective: {
        ar: 'إعداد وسط التحلل \u2066900 mL\u2069 عند حرارة فسيولوجية \u206637.0 ± 0.5 °C\u2069، إنزال المجداف عند \u206650 RPM\u2069، إسقاط القرص الدوائي دون فقاعات، سحب العينات عند نقاط الزمن وتقدير % التحرر.',
        en: 'Equilibrate 900 mL dissolution medium at 37.0 ± 0.5 °C, run Paddle Apparatus II at 50 RPM, drop tablet cleanly, sample at intervals, and quantify % drug released.',
      },
      importance: {
        ar: 'الاختبار الحيوي الصناعي الأهم الذي يحاكي تحرر الدواء في المعدة لضمان التوافر الحيوي واتساق كل تشغيلة.',
        en: 'Primary compendial performance test modeling in vivo gastric drug release to ensure batch-to-batch bioavailability.',
      },
      specimenContext: {
        ar: 'أقراص/كبسولات فموية فورية التحرر في \u2066900 mL\u2069 من وسط فوسفات منظم \u2066pH 5.80\u2069 محضّر بإذابة \u20666.80 g KH₂PO₄\u2069 في \u20661000 mL\u2069 ماء نقي (\u2066~pH 4.58\u2069) ثم المعايرة بـ \u2066NaOH 0.2 M\u2069 (مع حمض \u2066H₃PO₄ / HCl\u2069 للإنقاذ عند التجاوز).',
        en: 'Immediate-release oral units in 900 mL pH 5.80 phosphate buffer prepared from 6.80 g KH₂PO₄ in 1000 mL UPW (~pH 4.58), titrated with 0.2 M NaOH (H₃PO₄/HCl rescue on overshoot).',
      },
      keyEquipment: [
        { ar: 'حوض تحلل سداسي الأوعية ومجداف فولاذي قياسي وسحب عينة بمرشح \u20660.45 µm\u2069', en: '37.0 °C water bath vessels, USP II paddles & 0.45 µm sampling cannula' },
        { ar: 'مطياف UV-Vis أو كروماتوغرافيا لتحديد % التحرر عند \u2066Q+5%\u2069', en: 'UV-Vis spectrophotometer for % dissolved quantification' },
      ],
    },
    missions: [
      {
        id: 'equilibrate-medium',
        order: 1,
        guidedTitle: {
          ar: 'زن \u20666.80 g KH₂PO₄\u2069، أذبها في \u20661000 mL\u2069 ماء نقي، عاير \u2066~pH 4.58\u2069 بـ \u2066NaOH 0.2 M\u2069 إلى \u2066pH 5.80\u2069 (مع حمض للإنقاذ)، فرّغ الغازات، ثم انقل \u2066900 mL\u2069 عند \u206637.0 ± 0.5 °C\u2069.',
          en: 'Weigh 6.80 g KH₂PO₄, dissolve in 1000 mL UPW (~pH 4.58), titrate to pH 5.80 with 0.2 M NaOH (acid rescue if overshot), degas, and transfer 900 mL at 37.0 ± 0.5 °C.',
        },
        realisticTitle: {
          ar: 'حضّر \u20661000 mL\u2069 محلول فوسفات \u2066pH 5.80\u2069 منزوع الغاز وانقل \u2066900 mL\u2069 عند \u206637.0 °C\u2069.',
          en: 'Prepare 1000 mL deaerated pH 5.80 phosphate buffer and transfer 900 mL at 37.0 °C.',
        },
      },
      {
        id: 'drop-tablet-run-paddle',
        order: 2,
        guidedTitle: {
          ar: 'ثبّت سرعة المجداف (\u206650 RPM\u2069)، أسقط القرص برفق وراقب عدم التصاق الفقاعات ثم اسحب عينات السحب الزمني.',
          en: 'Set paddle to 50 RPM, drop tablet cleanly without surface air bubbles, and pull timed aliquots.',
        },
        realisticTitle: {
          ar: 'ابدأ الدوران القياسي وأدخل القرص الدوائي واسحب عينات التحليل الدورية.',
          en: 'Initiate paddle rotation, introduce tablet dosage unit, and collect timed samples.',
        },
      },
      {
        id: 'uv-quantify-release',
        order: 3,
        guidedTitle: {
          ar: 'امسح الكيوفيت، صفّر الجهاز بالوسط الفارغ (Blank)، قِس امتصاص العينة وحدد % Q.',
          en: 'Wipe cuvettes, zero spectrophotometer on Blank medium, measure sample UV absorbance, and judge Q.',
        },
        realisticTitle: {
          ar: 'أكمل القياس الطيفي للعينات المسحوبة وحدد مطابقة التحلل للحد الدوائي.',
          en: 'Complete UV quantification of drawn aliquots and issue USP <711> pass/fail verdict.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'يحكم قانون نويز-ويتني سرعة ذوبان الدواء اعتماداً على مساحة السطح ومعامل الانتشار وديناميكا التدفق حول القرص.',
        en: 'Drug dissolution rate follows Noyes-Whitney diffusion kinetics governed by hydrodynamics, surface area, and sink conditions.',
      },
      mechanism: {
        ar: 'أي فقاعات غاز مذاب تلتصق بالقرص تعيق تبلله بالوسط وتبطئ التحرر كاذباً، بينما يؤدي انحراف الحرارة عن \u206637 °C\u2069 لتغيير معامل الانتشار.',
        en: 'Adhered gas bubbles block wetting and falsely slow release; off-spec temperatures distort drug solubility and diffusion rates.',
      },
      equations: [
        {
          formula: 'dM/dt = (D · A / h) × (C_s − C)',
          description: {
            ar: 'معادلة نويز-ويتني لمعدل التحلل الدوائي.',
            en: 'Noyes-Whitney mass dissolution rate equation.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'درجة حرارة الوسط', en: 'Bath Temperature' },
          limit: '37.0 ± 0.5 °C',
        },
        {
          parameter: { ar: 'حد القبول المرحلي USP S1', en: 'USP Stage 1 (S1) Criterion' },
          limit: 'Each unit ≥ Q + 5%',
        },
      ],
      pitfalls: [
        {
          ar: 'القياس الطيفي قبل مسح الكيوفيت أو قبل التصفير بالوسط يضخم نسبة التحرر كاذباً.',
          en: 'Measuring UV absorbance without blank zeroing or wiping cuvettes overestimates % dissolved.',
        },
      ],
    },
  },

  'acid-base-titration': {
    labId: 'acid-base-titration',
    title: {
      ar: 'المعايرة الحجمية حمض–قاعدة (السحاحة والانقلاب اللوني)',
      en: 'Analytical Acid-Base Volumetric Titration',
    },
    trackLabel: { ar: 'الكيمياء التحليلية', en: 'Analytical Chemistry' },
    standardCode: 'USP <541> Titrimetry / ISO Volumetric Standard',
    overview: {
      objective: {
        ar: 'شطف وملء السحاحة بالمحلول القياسي، إضافة قطرات الكاشف اللوني في الدورق المخروطي، التقطير والتحريك اللطيف حتى ثبات اللون عند نقطة التكافؤ وحساب العيارية بدقة.',
        en: 'Fill and zero the Class-A burette, add indicator drops to the Erlenmeyer flask, titrate dropwise with gentle swirling to a persistent 30-second endpoint color, and calculate molarity.',
      },
      importance: {
        ar: 'ركيزة الكيمياء الكمية المعيارية لمعايرة الأحماض والقواعد الصيدلانية وتحديد تركيزات المحاليل القياسية الأولية.',
        en: 'Foundational gravimetric-volumetric technique for standardizing pharmacopoeial reagents and assaying pharmaceutical acids/bases.',
      },
      specimenContext: {
        ar: 'حجم معلوم \u206625.0 mL\u2069 من العينة المجهولة داخل دورق مخروطي فوق بلاطة بيضاء للتباين.',
        en: '25.0 mL aliquot of unknown acid/base in an Erlenmeyer flask over a high-contrast white porcelain base.',
      },
      keyEquipment: [
        { ar: 'سحاحة زجاجية مدرجة \u206650 mL\u2069 بصنبور تحكم دقيق وقمع ملء', en: '50 mL Class-A graduated glass burette with PTFE stopcock' },
        { ar: 'دورق مخروطي \u2066250 mL\u2069 وكواشف لونية (فينول فتالئين / أزرق البروموثيمول / ميثيل برتقالي)', en: '250 mL Erlenmeyer flask & pH indicators (Phenolphthalein / BTB / Methyl Orange)' },
      ],
    },
    missions: [
      {
        id: 'add-indicator',
        order: 1,
        guidedTitle: {
          ar: 'اختر الكاشف اللوني الصحيح وأضف 2–3 قطرات بالقطارة إلى الدورق المخروطي.',
          en: 'Select the matching pH indicator and dispense 2–3 drops into the Erlenmeyer flask.',
        },
        realisticTitle: {
          ar: 'أضف الكاشف المناسب لنوع تفاعل المعايرة داخل الدورق المخروطي.',
          en: 'Introduce the appropriate colorimetric indicator into the analyte flask.',
        },
        guidedHint: {
          ar: 'قراءة المعايرة بدون كاشف لوني مستحيلة لأن نقطة النهاية ستفوت دون تغير مرئي.',
          en: 'Titrating without indicator misses the stoichiometric equivalence endpoint.',
        },
      },
      {
        id: 'titrate-to-endpoint',
        order: 2,
        guidedTitle: {
          ar: 'افتح الصنبور وحرّك الدورق ثم انتقل للتنقيط المفرد قرب التحوّل اللوني دون تجاوز نقطة النهاية.',
          en: 'Open stopcock with swirling, switch to single-drop flow near color change, and stop cleanly at equivalence.',
        },
        realisticTitle: {
          ar: 'نفّذ المعايرة التدريجية مع التحريك حتى بلوغ أول تغير لوني مستقر لـ 30 ثانية.',
          en: 'Perform titration with swirling until a persistent 30-second endpoint tint appears.',
        },
      },
      {
        id: 'read-meniscus-compute',
        order: 3,
        guidedTitle: {
          ar: 'اقرأ أسفل الهلال السائل على مستوى العين (V_eq) واحسب تركيز العينة المجهولة.',
          en: 'Read bottom meniscus at eye level (V_eq) and compute unknown analyte molarity.',
        },
        realisticTitle: {
          ar: 'اقرأ الحجم المستهلك بدقة \u20660.05 mL\u2069 واحسب التركيز النهائي.',
          en: 'Record consumed burette volume to 0.05 mL and report calculated molarity.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'عند نقطة التكافؤ تتساوى مكافئات الحمض والقاعدة (n_a M_a V_a = n_b M_b V_b)، ويقفز الرقم الهيدروجيني فجأة عبر مدى تغيّر لون الكاشف.',
        en: 'At equivalence, acid and base equivalents match (n₁M₁V₁ = n₂M₂V₂), producing a steep pH inflection spanning the indicator transition range.',
      },
      mechanism: {
        ar: 'التحريك اللطيف للدورق يبدّد التركيز الموضعي للقطرة؛ واستمرار اللون الباهت 30 ثانية يعلن الوصول الدقيق لنقطة النهاية دون Overshoot.',
        en: 'Swirling homogenizes local excess; stopping at the faintest persistent color tint for 30 s minimizes indicator overshoot error.',
      },
      equations: [
        {
          formula: 'M_a · V_a · n_a = M_b · V_b · n_b',
          description: {
            ar: 'قانون التكافؤ الحجمي لحساب التركيز المولي المجهول.',
            en: 'Volumetric stoichiometric equivalence relation.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'دقة حجم نقطة النهاية', en: 'Endpoint Volume Tolerance' },
          limit: '± 0.20 mL',
        },
        {
          parameter: { ar: 'سماحية حساب المولارية', en: 'Calculated Molarity Tolerance' },
          limit: '± 0.0012 M',
        },
      ],
      pitfalls: [
        {
          ar: 'بقاء السحاحة مفتوحة على التدفق السريع قرب نقطة التكافؤ يسبب تجاوزاً حاداً (Dark Magenta Overshoot).',
          en: 'Leaving fast flow open near equivalence causes deep overshoot and biased concentration.',
        },
      ],
    },
  },

  'uv-vis-calibration-curve': {
    labId: 'uv-vis-calibration-curve',
    title: {
      ar: 'المعايرة الطيفية UV-Vis ومنحنى بير-لامبرت',
      en: 'UV-Vis Spectrophotometry & Beer-Lambert Calibration',
    },
    trackLabel: { ar: 'الكيمياء التحليلية', en: 'Analytical Chemistry' },
    standardCode: 'USP <857> Ultraviolet-Visible Spectroscopy',
    overview: {
      objective: {
        ar: 'مسح أوجه كيوفيت الكوارتز، ضبط الطول الموجي λmax، تصفير الجهاز بالكيوفيت المرجعي Blank، قياس سلسلة المعايير لرسم المنحنى الخطي (R² \u2066≥ 0.999\u2069) وتقدير العينة المجهولة.',
        en: 'Wipe quartz cuvettes, set λmax, zero instrument with Blank, measure standard dilution series to build a linear calibration curve (R² ≥ 0.999), and interpolate unknown concentration.',
      },
      importance: {
        ar: 'أساس القياس الكمي السريع للمحاليل الدوائية والصبغات والبروتينات والمركبات العطرية في كافة مختبرات الرقابة.',
        en: 'Workhorse quantitative optical method across pharma QC, biochemistry, and water quality laboratories.',
      },
      specimenContext: {
        ar: 'سلسلة 5 محاليل قياسية متدرجة وعينة مجهولة التركيز في كيوفيت كوارتز \u20661.0 cm\u2069.',
        en: '5 serial working standards plus an unknown solution measured in 1.0 cm pathlength quartz cuvettes.',
      },
      keyEquipment: [
        { ar: 'مطياف UV-Vis ثنائي الحزمة وكيوفيتات كوارتز بمسار ضوئي \u20661.0 cm\u2069', en: 'Double-beam UV-Vis spectrophotometer & 1.0 cm pathlength quartz cuvettes' },
        { ar: 'مناديل تنظيف عدسات خالية من الوبر ومحاليل قياسية متدرجة', en: 'Lint-free optical lens tissues & calibrated serial standards' },
      ],
    },
    missions: [
      {
        id: 'set-lambda-and-blank',
        order: 1,
        guidedTitle: {
          ar: 'اضبط الطول الموجي λmax، امسح كيوفيت Blank من البصمات وصفّر الامتصاص (0.000 Abs).',
          en: 'Select analyte λmax, wipe Blank cuvette optical faces, insert, and zero baseline (0.000 Abs).',
        },
        realisticTitle: {
          ar: 'جهّز الإعداد الطيفي للجهاز وأجرِ معايرة خط الأساس بالمرجع.',
          en: 'Configure spectrometer optics and establish reference baseline.',
        },
      },
      {
        id: 'measure-standards-series',
        order: 2,
        guidedTitle: {
          ar: 'امسح وقِس المعايير القياسية من التركيز الأقل إلى الأعلى لبناء منحنى بير-لامبرت.',
          en: 'Wipe and read standards from lowest to highest concentration to construct the calibration line.',
        },
        realisticTitle: {
          ar: 'قِس سلسلة المحاليل القياسية بالترتيب الصحيح لبناء منحنى المعايرة.',
          en: 'Measure serial calibration standards cleanly in sequence.',
        },
      },
      {
        id: 'measure-unknown-and-solve',
        order: 3,
        guidedTitle: {
          ar: 'قِس امتصاص العينة المجهولة وتحقق من R² \u2066≥ 0.999\u2069 واحسب التركيز عبر ميل الخط المستقيم.',
          en: 'Measure unknown sample absorbance, confirm R² ≥ 0.999, and compute C_x = A / (ε·b).',
        },
        realisticTitle: {
          ar: 'أكمل قياس العينة المجهولة واستخرج التركيز بالاستكمال الخطي.',
          en: 'Measure unknown specimen and calculate exact concentration from linear regression.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'ينص قانون بير-لامبرت على أن الامتصاصية الضوئية تتناسب طردياً مع التركيز (c) وطول المسار الضوئي (b) ومعامل الامتصاص المولي (ε).',
        en: 'Beer-Lambert Law states monochromatic absorbance is directly proportional to molar absorptivity ε, pathlength b, and concentration c.',
      },
      mechanism: {
        ar: 'التصفير بالمرجع يطرح امتصاص المذيب والكيوفيت نفسه؛ بينما المسح بورق العدسات يمنع تشتت الأشعة بسبب البصمات الدهنية.',
        en: 'Blank zeroing cancels solvent and cuvette wall losses; lens wiping eliminates scattering from skin oils.',
      },
      equations: [
        {
          formula: 'A = log₁₀(I₀ / I) = ε · b · c   |   C_unk = (A_unk − intercept) / slope',
          description: {
            ar: 'قانون بير-لامبرت ومعادلة الاستكمال الخطي لحساب التركيز المجهول.',
            en: 'Beer-Lambert linear absorbance relation and regression interpolation.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'معامل التحديد الخطي R²', en: 'Linearity Coefficient (R²)' },
          limit: '≥ 0.999',
        },
        {
          parameter: { ar: 'مجال الامتصاصية الخطية', en: 'Optimal Absorbance Window' },
          limit: '0.10 – 1.00 Abs',
        },
      ],
      pitfalls: [
        {
          ar: 'إدخال الكيوفيت من الوجه المضلع في مسار الشعاع أو تجاهل المسح يفسد قراءة الامتصاصية.',
          en: 'Inserting frosted walls into the light beam or leaving smudges ruins R².',
        },
      ],
    },
  },

  'physics-uv-vis-optics': {
    labId: 'physics-uv-vis-optics',
    title: {
      ar: 'فيزياء البصريات الطيفية وقانون بير-لامبرت',
      en: 'UV-Vis Optical Spectrometry & Beer-Lambert Physics',
    },
    trackLabel: { ar: 'البصريات والفيزياء التطبيقية', en: 'Applied Optics & Spectroscopy' },
    standardCode: 'USP <857> / Optical Monochromator Verification',
    overview: {
      objective: {
        ar: 'استكشاف مسار الحزمة الضوئية عبر المصباح والموحد اللوني والشق البصري والكيوفيت والكاشف، وتعيين قمة الامتصاص λmax وقياس التراكيز الكمية.',
        en: 'Trace optical light path through lamp, diffraction grating monochromator, slit, sample cuvette, and photodiode detector to pinpoint λmax and quantify unknowns.',
      },
      importance: {
        ar: 'فهم الميكانيكا البصرية يفسر أسباب الانحراف عن خطية بير-لامبرت مثل الضوء الشارد واتساع عرض الحزمة الطيفية.',
        en: 'Understanding monochromator optics explains deviations from Beer-Lambert linearity such as stray light and spectral bandwidth broadening.',
      },
      specimenContext: {
        ar: 'أطوال موجية متغيرة في الطيف المرئي وفوق البنفسجي عبر كيوفيت بمسار \u206610 mm\u2069.',
        en: 'Tunable UV-Vis spectrum across a 10 mm optical cuvette cell.',
      },
      keyEquipment: [
        { ar: 'مصباح ديوتيريوم وتنغستن، محزوز حيود، وحجرة كيوفيتات معزولة', en: 'Deuterium/Tungsten lamp, diffraction grating & baffled cuvette chamber' },
      ],
    },
    missions: [
      {
        id: 'scan-lambda-max',
        order: 1,
        guidedTitle: {
          ar: 'حرّك موحد اللون (Monochromator) لاكتشاف الطول الموجي ذي أعلى امتصاص λmax.',
          en: 'Sweep the optical monochromator wavelength to locate peak absorbance λmax.',
        },
        realisticTitle: {
          ar: 'عيّن الطول الموجي الأمثل للقياس الطيفي عبر مسح الطيف.',
          en: 'Determine optimal measurement wavelength by scanning the optical spectrum.',
        },
      },
      {
        id: 'zero-blank-optical',
        order: 2,
        guidedTitle: {
          ar: 'امسح الكيوفيت وضع المرجع Blank لتصفير الخط الأساسي قبل وضع المعايير.',
          en: 'Wipe optical faces and insert the Blank reference cuvette to zero the baseline.',
        },
        realisticTitle: {
          ar: 'صفّر الخط المرجعي للجهاز باستخدام خلية المذيب الفارغ.',
          en: 'Zero instrument baseline with the solvent reference cell.',
        },
      },
      {
        id: 'compute-absorptivity',
        order: 3,
        guidedTitle: {
          ar: 'قِس المعايير والعينة وحلّ تركيز المجهول مع التحقق من معامل الامتصاص المولي ε.',
          en: 'Measure calibration standards and unknown sample to verify linearity and solve concentration.',
        },
        realisticTitle: {
          ar: 'أكمل القياسات واحسب التركيز المجهول من البيانات الضوئية.',
          en: 'Acquire optical readings and compute unknown concentration from linearity fit.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'تحديد λmax يضمن أقل تغير في الامتصاصية عند الانحرافات الموجية الدقيقة ويحقق أعلى حساسية قياس.',
        en: 'Measuring at λmax ensures peak molar absorptivity ε while minimizing error from slight slit/wavelength shifts.',
      },
      mechanism: {
        ar: 'تمتص الإلكترونات في الجزيئات الفوتونات المطابقة لفجوة الطاقة ΔE = hν فتنخفض شدة الشعاع الخارج I مقارنة بالشعاع الداخل \u2066I₀\u2069.',
        en: 'Electronic π→π* / n→π* transitions absorb resonant photons ΔE = hν, attenuating transmitted beam intensity I relative to I₀.',
      },
      equations: [
        {
          formula: 'T = I / I₀   |   A = −log₁₀(T) = ε · b · c',
          description: {
            ar: 'العلاقة اللوغاريتمية بين النفاذية T والامتصاصية A.',
            en: 'Logarithmic relation between optical transmittance T and absorbance A.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'انطباق λmax', en: 'Wavelength Accuracy' },
          limit: '± 2 nm',
        },
        {
          parameter: { ar: 'خطية بير-لامبرت', en: 'Calibration Linearity R²' },
          limit: '≥ 0.999',
        },
      ],
      pitfalls: [
        {
          ar: 'استخدام كيوفيت بلاستيكي في النطاق UV (\u2066< 320 nm\u2069) يمتص الأشعة قبل وصولها للعينة.',
          en: 'Using polystyrene cuvettes below 320 nm absorbs UV photons and corrupts readings.',
        },
      ],
    },
  },

  'lal-gel-clot': {
    labId: 'lal-gel-clot',
    title: {
      ar: 'اختبار السموم الداخلية البكتيرية LAL Gel-Clot (USP <85>)',
      en: 'Bacterial Endotoxins Test — LAL Gel-Clot (USP <85>)',
    },
    trackLabel: { ar: 'ضبط الجودة الدوائية', en: 'Sterile Injectables QC' },
    standardCode: 'USP <85> / EP 2.6.14 Bacterial Endotoxins',
    overview: {
      objective: {
        ar: 'تحضير تخفيفات المنتج ضمن حد التخفيف الأقصى المسموح (MVD)، خلط العينة مع كاشف LAL (الذي حساسيته λ = \u20660.125 EU/mL\u2069) دون فقاعات، حضنها عند \u206637 °C\u2069 لمدة 60 دقيقة ثم قلب الأنبوب 180° برفق.',
        en: 'Dilute product within MVD, mix cleanly with LAL lysate (λ = 0.125 EU/mL), incubate at 37 ± 1 °C undisturbed for 60 min, and perform the 180° tube inversion read.',
      },
      importance: {
        ar: 'اختبار إلزامي لكل الحقن الوريدية والمحاليل المعقمة لمنع صدمة الحمى القاتلة (Pyrogenic Shock) التي يسببها ليبوبولي سكاريد (LPS) البكتيريا السالبة لغرام.',
        en: 'Mandatory release assay for every parenteral injectable and medical device to prevent fatal pyrogenic reactions triggered by Gram-negative LPS.',
      },
      specimenContext: {
        ar: 'محلول حقني معقم (مثل WFI أو دواء وريدي) مع شواهد سلبية (LRW) وإيجابية (PPC / 2λ).',
        en: 'Parenteral injectable lot alongside Negative Water Control (LRW) and Positive Product Control (PPC at 2λ).',
      },
      keyEquipment: [
        { ar: 'أنابيب زجاجية خالية من البيروجين، كاشف LAL، وماء خالٍ من السموم LRW', en: 'Depyrogenated borosilicate tubes, LAL reagent & LAL Reagent Water (LRW)' },
        { ar: 'حاضنة جافة ثابتة عند \u206637.0 ± 1.0 °C\u2069 دون أي اهتزاز ميكانيكي', en: 'Vibration-free dry heating block calibrated at 37.0 ± 1.0 °C' },
      ],
    },
    missions: [
      {
        id: 'prepare-tubes-ppc',
        order: 1,
        guidedTitle: {
          ar: 'اخلط العينة والـ LRW ومرجع السموم (2λ) مع كاشف LAL في الأنابيب الخالية من البيروجين.',
          en: 'Dispense Sample, LRW Negative Control, and Positive Control (2λ) with LAL lysate in depyrogenated tubes.',
        },
        realisticTitle: {
          ar: 'وزّع الشواهد والعينة والكاشف داخل أنابيب الاختبار الخالية من السموم.',
          en: 'Prepare test, negative control, and positive control reaction tubes.',
        },
      },
      {
        id: 'incubate-37c-undisturbed',
        order: 2,
        guidedTitle: {
          ar: 'احضن الأنابيب تماماً لمدة 60 دقيقة عند \u206637 °C\u2069 دون هزّ أو اصطدام يكسر الجل.',
          en: 'Incubate tubes at 37 °C for 60 min with zero mechanical vibration.',
        },
        realisticTitle: {
          ar: 'نفّذ الحضن الحراري التام لمدة 60 دقيقة دون إخلال بالأنابيب.',
          en: 'Maintain undisturbed 60-minute thermal incubation.',
        },
        guidedHint: {
          ar: 'الاهتزاز أثناء تكون الخثرة الهلامية يفككها ويحول النتيجة الإيجابية إلى سلبية كاذبة.',
          en: 'Any vibration during gel polymerization fractures the clot into a false negative.',
        },
      },
      {
        id: 'invert-180-read',
        order: 3,
        guidedTitle: {
          ar: 'اقلب كل أنبوب 180° بحركة واحدة؛ بقاء الجل متماسكاً = إيجابي (+), انزلاق السائل = سلبي (−).',
          en: 'Invert each tube smoothly 180°: intact firm clot = Positive (+), flowing liquid = Negative (−).',
        },
        realisticTitle: {
          ar: 'اقلب الأنابيب 180° وقيم تماسك الجل وصلاحية الشواهد لإصدار القرار.',
          en: 'Perform 180° inversion readings, validate controls, and report batch compliance.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'يحفز السم الداخلي LPS سلسلة إنزيمية في مستخلص الأميبوسيت تؤدي لتخثر الكواغيلوجين إلى خثرة هلامية صلبة تقاوم الجاذبية عند قلب الأنبوب 180°.',
        en: 'Bacterial endotoxin (LPS) triggers a serine protease cascade in horseshoe crab amebocyte lysate, cleaving coagulogen into an insoluble clot.',
      },
      mechanism: {
        ar: 'لا تُقبل نتيجة العينة السلبية إلا إذا كان الشاهد الإيجابي PPC متخثراً (يثبت غياب التثبيط الدوائي) والشاهد السالب LRW سائلاً.',
        en: 'A negative test lot is valid ONLY if the Negative Control stays liquid and the Positive Product Control (2λ) forms a solid clot.',
      },
      equations: [
        {
          formula: 'MVD = (Endotoxin Limit × Product Concentration) / λ',
          description: {
            ar: 'معادلة أقصى تخفيف مسموح (MVD) قبل فقدان حساسية الكاشف λ.',
            en: 'Maximum Valid Dilution (MVD) ceiling before diluting below lysate sensitivity λ.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'الشاهد السالب (LRW)', en: 'Negative Control (LRW)' },
          limit: 'No Clot (−)',
        },
        {
          parameter: { ar: 'شاهد المنتج الإيجابي (PPC 2λ)', en: 'Positive Product Control (2λ)' },
          limit: 'Firm Intact Clot (+)',
        },
        {
          parameter: { ar: 'زمن وحرارة الحضن', en: 'Incubation Spec' },
          limit: '60 ± 2 min @ 37 ± 1 °C',
        },
      ],
      pitfalls: [
        {
          ar: 'إسقاط أو رج الأنابيب عند إخراجها من الحاضنة يدمّر الخثرة الهلامية الهشة.',
          en: 'Jarring or shaking tubes while transferring from the heating block breaks fragile gel clots.',
        },
      ],
    },
  },
  'standard-solution-dilution': {
    labId: 'standard-solution-dilution',
    title: {
      ar: 'تحضير المحاليل القياسية والتخفيف الكمي (\u2066CuSO₄\u2069·5H₂O)',
      en: 'Standard Solutions Preparation & Quantitative Dilution',
    },
    trackLabel: { ar: 'الكيمياء التحليلية', en: 'Analytical Chemistry' },
    standardCode: 'Analytical Gravimetry & Volumetric Dilution (Class A)',
    overview: {
      objective: {
        ar: 'حساب وتوزين كبريتات النحاس خماسية الهيدرات (\u20666.2420 g\u2069)، إذابتها وشطفها كمياً 2× إلى دورق حجمي \u2066250 mL\u2069، ضبط التقعّر عند زاوية 0° لتحضير \u20660.1000 M\u2069، ثم تخفيف \u206620.00 mL\u2069 إلى \u2066100.0 mL\u2069 بتركيز \u20660.0200 M\u2069.',
        en: 'Weigh primary-grade CuSO₄·5H₂O (6.2420 g), dissolve and 2× quantitatively rinse into a 250 mL Class-A flask, level the meniscus at 0° eye-level for 0.1000 M stock, and dilute 20.00 mL to 100.0 mL (0.0200 M).',
      },
      importance: {
        ar: 'أساس المعايرات الحجمية والتحليل الطيفي (Beer-Lambert)؛ أي خطأ في التصفير أو الشطف أو قراءة التقعّر ينعكس فوراً كنسبة خطأ في التركيز النهائي.',
        en: 'Foundational skill for titrimetry and Beer-Lambert spectrophotometry; gravimetric tare, rinse, parallax, or homogenization errors directly skew final molarity.',
      },
      specimenContext: {
        ar: 'بلورات \u2066CuSO₄\u2069·5H₂O القياسية (\u2066249.68 g\u2069/mol) وماء مقطر منزوع الأيونات.',
        en: 'Primary-grade copper(II) sulfate pentahydrate (249.68 g/mol) and deionized distilled water.',
      },
      keyEquipment: [
        { ar: 'ميزان تحليلي بدقة \u20660.0001 g\u2069 وحاجز هواء زجاجي وقارب وزن (\u20661.4500 g\u2069)', en: '4-decimal analytical balance (0.1 mg) with glass draft shield and weighing boat' },
        { ar: 'دوارق حجمية Class A سعة \u2066250 mL\u2069 و \u2066100 mL\u2069 وماصة حجمية \u206620.00 mL\u2069 وقطارة باستور', en: 'Class-A 250 mL & 100 mL volumetric flasks, 20.00 mL volumetric pipette, and Pasteur dropper' },
      ],
    },
    missions: [
      {
        id: 'weigh-primary-standard',
        order: 1,
        guidedTitle: {
          ar: 'احسب الكتلة (\u20666.2420 g\u2069)، صفّر قارب الوزن (TARE)، زن البلورات، ثم أغلق حاجز الهواء.',
          en: 'Compute target mass (6.2420 g), tare weighing boat, scoop crystals, and close draft shield.',
        },
        realisticTitle: {
          ar: 'احسب الكتلة المطلوبة لـ \u2066250 mL\u2069 بتركيز \u20660.1000 M\u2069 وزِنها في الميزان التحليلي.',
          en: 'Determine and gravimetrically weigh the CuSO₄·5H₂O mass for 250.0 mL of 0.1000 M stock.',
        },
        guidedHint: {
          ar: 'إهمال زر TARE يترك \u20661.4500 g\u2069 من وزن القارب ضمن القراءة ويخفض التركيز الفعلي -\u206623.2%\u2069.',
          en: 'Skipping TARE leaves the 1.4500 g boat mass in the reading, cutting real solute by 23.2%.',
        },
      },
      {
        id: 'dissolve-quantitative-transfer',
        order: 2,
        guidedTitle: {
          ar: 'أذب البلورات بالكامل في البيكر، اسكب عبر القمع إلى الدورق \u2066250 mL\u2069، واشطف الجدران مرتين (2×).',
          en: 'Dissolve crystals completely, pour via funnel into 250 mL flask, and perform 2× quantitative rinses.',
        },
        realisticTitle: {
          ar: 'أذب العينة وانقل المحلول كميّاً إلى الدورق الحجمي \u2066250 mL\u2069.',
          en: 'Dissolve weighed crystals and transfer quantitatively into the 250 mL volumetric flask.',
        },
        guidedHint: {
          ar: 'تجاهل شطف البيكر يترك قطرات زرقاء عالقة تُفقد المحلول \u2066~4.5%\u2069 من المذاب.',
          en: 'Skipping beaker/funnel rinses leaves blue droplets behind (~4.5% solute loss).',
        },
      },
      {
        id: 'meniscus-stock-homogenize',
        order: 3,
        guidedTitle: {
          ar: 'اضبط زاوية النظر على 0°، أكمل للعلامة \u2066250.0 mL\u2069 بالقطارة دون تجاوز، واقلب الدورق 10 مرات.',
          en: 'Align eye-level to 0°, level concave meniscus to 250.0 mL via dropper, and invert 10 times.',
        },
        realisticTitle: {
          ar: 'أكمل الحجم حتى خط المعايرة وأحكم السدادة لمجانسة المحلول الأم.',
          en: 'Make up to the 250.0 mL mark, stopper, and homogenize the stock flask.',
        },
        guidedHint: {
          ar: 'أقل من 10 قلبات يترك تدرجاً طبقياً يضعف العينة المسحوبة للتخفيف.',
          en: 'Fewer than 10 inversions leaves concentrated solute pooled at the bottom.',
        },
      },
      {
        id: 'dilute-c1v1-qc',
        order: 4,
        guidedTitle: {
          ar: 'احسب \u2066V₁\u2069 (\u206620.00 mL\u2069)، انقلها بالماصة الحجمية \u206620 mL\u2069 إلى دورق \u2066100 mL\u2069، اضبط التقعّر واقلب 10×.',
          en: 'Solve V₁ = 20.00 mL, transfer with 20 mL pipette into 100 mL flask, level at 0°, and mix 10×.',
        },
        realisticTitle: {
          ar: 'نفّذ التخفيف الكمي وفق \u2066C₁V₁\u2069 = \u2066C₂V₂\u2069 ثم اعتمد تقرير ضبط الجودة.',
          en: 'Execute quantitative C₁V₁ = C₂V₂ dilution and submit your final QC result.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'يُحضَّر المحلول القياسي الأولي بوزن مادة نقية مستقرة ذات كتلة مولية عالية (\u2066CuSO₄\u2069·5H₂O) وإذابتها ونقلها كميّاً مع الشطف المزدوج لضبط الحجم النهائي داخل دورق معاير (TC) عند \u206620 °C\u2069.',
        en: 'Primary standard solutions are prepared by weighing a pure, non-hygroscopic, high-molar-mass reagent, dissolving quantitatively with repeated washings, and leveling to the Class-A calibration mark at 20 °C.',
      },
      mechanism: {
        ar: 'عند التخفيف الكمي يظل عدد المولات المنقول ثابتاً (n₁ = n₂)، كما يتناسب امتصاص الضوء وشدة اللون الأزرق خطياً مع التركيز وفق قانون بير-لامبرت (A = εbc).',
        en: 'During quantitative dilution moles of solute stay conserved (C₁V₁ = C₂V₂), while blue Cu²⁺ color intensity scales linearly with concentration per Beer-Lambert Law (A = εbc).',
      },
      equations: [
        {
          formula: 'm = C · V · M = 0.1000 mol/L × 0.250 L × 249.68 g/mol = 6.2420 g',
          description: {
            ar: 'معادلة حساب الكتلة الوزنية لتحضير محلول عياري أولي \u20660.1000 M\u2069.',
            en: 'Gravimetric target mass calculation for 250.0 mL of 0.1000 M stock.',
          },
        },
        {
          formula: 'C₁V₁ = C₂V₂  ⇒  V₁ = (0.0200 × 100.0) / 0.1000 = 20.00 mL',
          description: {
            ar: 'معادلة التخفيف الكمي لحساب حجم السحب القياسي بالماصة الحجمية.',
            en: 'Dilution conservation equation for volumetric pipette aliquot.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'نسبة الخطأ في المحلول الأم (\u20660.1000 M\u2069)', en: 'Stock Molarity Error' },
          limit: '≤ ±1.5%',
        },
        {
          parameter: { ar: 'نسبة الخطأ في المحلول المخفف (\u20660.0200 M\u2069)', en: 'Diluted Molarity Error' },
          limit: '≤ ±1.5%',
        },
        {
          parameter: { ar: 'شطف النقل والمجانسة', en: 'Quantitative Rinses & Mixing' },
          limit: '≥ 2× Rinses & 10× Inversions',
        },
      ],
      pitfalls: [
        {
          ar: 'تجاوز خط المعايرة بالقطارة يخفف المحلول ولا يمكن تصحيحه بسحب الماء.',
          en: 'Overshooting the etched mark permanently dilutes the solution and cannot be fixed by pipetting water out.',
        },
        {
          ar: 'قراءة التقعّر بزاوية غير 0° تسبّب خطأ اختلاف المنظر (Parallax Error).',
          en: 'Reading the meniscus above or below eye-level (0°) introduces systematic parallax volume bias.',
        },
      ],
    },
  },
  'calorimetry-thermochemistry': {
    labId: 'calorimetry-thermochemistry',
    title: {
      ar: 'المسعرات والكيمياء الحرارية (ΔH)',
      en: 'Calorimetry & Thermochemistry (ΔH)',
    },
    trackLabel: { ar: 'الكيمياء التحليلية', en: 'Analytical Chemistry' },
    standardCode: 'Constant-Pressure Coffee-Cup Calorimetry (First Law)',
    overview: {
      objective: {
        ar: 'معايرة السعة الحرارية للمسعر C_cal (28.0 J/°C)، وقياس المحتوى الحراري لتعادل حمض قوي مع قاعدة قوية (-\u206657.30 kJ\u2069/mol) وإذابة نترات الأمونيوم (+\u206625.70 kJ\u2069/mol) باستخدام الاستيفاء العكسي لتبريد نيوتن.',
        en: 'Calibrate calorimeter heat capacity C_cal (28.0 J/°C), quantify strong acid-base neutralization enthalpy (-57.30 kJ/mol) and NH₄NO₃ dissolution enthalpy (+25.70 kJ/mol) via Newtonian back-extrapolation.',
      },
      importance: {
        ar: 'يربط المسعر مباشرة بين قياس تغير درجة الحرارة ΔT وحساب الطاقة المنطلقة أو الممتصة في التفاعلات الكيميائية والصيدلانية بدقة \u2066±3.0%\u2069.',
        en: 'Connects measured temperature shift ΔT directly to reaction heat flow and molar enthalpy ΔH in chemical and pharmaceutical quality control within ±3.0%.',
      },
      specimenContext: {
        ar: 'محاليل \u2066HCl\u2069 و\u2066NaOH\u2069 بتركيز \u20661.000 M\u2069، وملح نترات الأمونيوم النقي \u2066NH₄NO₃\u2069 (\u206680.04 g\u2069/mol)، وماء مقطر.',
        en: '1.000 M HCl and NaOH solutions, analytical-grade NH₄NO₃ salt (80.04 g/mol), and deionized distilled water.',
      },
      keyEquipment: [
        { ar: 'مسعر أكواب بوليسترين مزدوجة مع غطاء عازل بمنفذين ومحرّك سلكي', en: 'Nested double polystyrene cup calorimeter with dual-port insulating lid & wire loop stirrer' },
        { ar: 'ميزان حراري رقمي بدقة \u20660.01 °C\u2069 وميزان تحليلي بدقة \u20660.0001 g\u2069', en: 'Digital thermometer probe (0.01 °C resolution) & 4-decimal analytical balance (0.1 mg)' },
      ],
    },
    missions: [
      {
        id: 'calibrate-ccal',
        order: 1,
        guidedTitle: {
          ar: 'ركّب الكوب المزدوج، اخلط \u206650.0 mL\u2069 ماء بارد (\u206622.00 °C\u2069) مع \u206650.0 mL\u2069 ماء ساخن (\u206662.00 °C\u2069)، وأغلق الغطاء لتحديد C_cal.',
          en: 'Nest double cups, mix 50.0 mL cold (22.00 °C) & 50.0 mL warm (62.00 °C) water, cap lid, and calibrate C_cal.',
        },
        realisticTitle: {
          ar: 'حضّر المسعر العازل ونفّذ تجربة المعايرة الحرارية لتقدير C_cal.',
          en: 'Assemble the insulated calorimeter and perform thermal calibration to estimate C_cal.',
        },
        guidedHint: {
          ar: 'تجاهل معايرة C_cal يفرض استخدام 0 J/°C ويسبّب خطأ منهجياً يقارب \u2066~6.3%\u2069 في قيم ΔH.',
          en: 'Skipping C_cal sets calorimeter capacity to 0 J/°C, producing ~6.3% systematic enthalpy error.',
        },
      },
      {
        id: 'exothermic-neutralization',
        order: 2,
        guidedTitle: {
          ar: 'اسكب \u206650.0 mL\u2069 من \u2066HCl\u2069 ثم \u206650.0 mL\u2069 من \u2066NaOH\u2069 (\u20661.000 M\u2069)، أغلق الغطاء وحرّك السلك لرصد ΔT = +\u20666.42 °C\u2069.',
          en: 'Pour 50.0 mL HCl then 50.0 mL NaOH (1.000 M), close the lid, and stir to capture ΔT = +6.42 °C.',
        },
        realisticTitle: {
          ar: 'نفّذ تفاعل التعادل الطارد للحرارة وسجّل المنحنى الحراري.',
          en: 'Run the exothermic neutralization reaction and log the temperature curve.',
        },
        guidedHint: {
          ar: 'لأن التفاعل يطلق الحرارة إلى المحلول، تكون إشارة ΔH سالبة دائماً (-\u206657.30 kJ\u2069/mol).',
          en: 'Because heat exits the reaction into the solution, ΔH is always negative (-57.30 kJ/mol).',
        },
      },
      {
        id: 'endothermic-dissolution',
        order: 3,
        guidedTitle: {
          ar: 'صفّر قارب الوزن (TARE)، زن \u20668.0040 g\u2069 من \u2066NH₄NO₃\u2069، أذبها في \u2066100.0 mL\u2069 ماء لقياس ΔT = -\u20665.36 °C\u2069.',
          en: 'TARE the boat, weigh 8.0040 g NH₄NO₃, and dissolve in 100.0 mL water to observe ΔT = -5.36 °C.',
        },
        realisticTitle: {
          ar: 'زن نترات الأمونيوم بدقة ونفّذ تجربة الإذابة الماصة للحرارة.',
          en: 'Weigh NH₄NO₃ gravimetrically and record the endothermic dissolution curve.',
        },
        guidedHint: {
          ar: 'نسيان زر TARE يطرح وزن القارب (\u20661.4500 g\u2069) من الملح ويخفض |ΔT| بنسبة -\u206618.1%\u2069.',
          en: 'Skipping TARE leaves 1.4500 g boat mass counted as salt, cutting |ΔT| by -18.1%.',
        },
      },
      {
        id: 'back-extrapolation-qc',
        order: 4,
        guidedTitle: {
          ar: 'اسحب نقطتي الاستيفاء العكسي لتبريد نيوتن عند t₀ = \u206620 s\u2069، وأدخل ΔH بإشارته (-57.30 و+\u206625.70 kJ\u2069/mol).',
          en: 'Drag tail anchor dots to extrapolate back to t₀ = 20 s, then submit signed ΔH (-57.30 & +25.70 kJ/mol).',
        },
        realisticTitle: {
          ar: 'طبّق الاستيفاء العكسي لتصحيح الفقد الحراري واعتمد تقرير ضبط الجودة.',
          en: 'Back-extrapolate both cooling curves to t₀ and submit your signed enthalpy QC report.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'عند الضغط الجوي الثابت، تساوي الحرارة المنبعثة أو الممتصة التغير في المحتوى الحراري (q_p = ΔH). وبما أن المسعر معزول جزئياً، تتوزع الطاقة بين المحلول وجدران الكوب والمجس وفق قانون حفظ الطاقة.',
        en: 'At constant atmospheric pressure, reaction heat equals enthalpy change (q_p = ΔH). By the First Law, thermal energy balances between the reaction, aqueous solution, and calorimeter hardware.',
      },
      mechanism: {
        ar: 'تتعادل شوارد \u2066H⁺\u2069 و\u2066OH⁻\u2069 طاردةً للحرارة لتكوين الماء، بينما يمتص تفكك الشبكة البلورية لنترات الأمونيوم طاقة من المحلول فتنخفض درجة حرارته ويظهر تكاثف رطوبة خارج الكوب.',
        en: 'H⁺ + OH⁻ neutralization releases heat into water (warming > 26 °C shimmer), whereas NH₄NO₃ lattice dissociation absorbs heat from water (cooling < 18 °C condensation).',
      },
      equations: [
        {
          formula: 'q_rxn = -(m_sol · c + C_cal) · ΔT',
          description: {
            ar: 'معادلة حفظ الطاقة مع تصحيح السعة الحرارية للمسعر (c = 4.184 J/g·°C).',
            en: 'First Law heat balance including calibrated calorimeter capacity C_cal.',
          },
        },
        {
          formula: 'C_cal = -[m_hot·c·(T_f - T_hot) + m_cold·c·(T_f - T_cold)] / (T_f - T_cold)',
          description: {
            ar: 'حساب السعة الحرارية للمسعر من تجربة خلط الماء البارد والساخن.',
            en: 'Calorimeter constant derived from mixing cold and warm water masses.',
          },
        },
        {
          formula: 'ΔH = q_rxn / n   (Exo: ΔH < 0,  Endo: ΔH > 0)',
          description: {
            ar: 'المحتوى الحراري المولي بالكيلوجول لكل مول مع الحفاظ الصارم على الإشارة.',
            en: 'Molar enthalpy in kJ/mol with explicit exothermic (-) or endothermic (+) sign.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'حرارة التعادل ΔH_neut', en: 'Neutralization ΔH_neut' },
          limit: '-57.30 kJ/mol (±3.0%)',
        },
        {
          parameter: { ar: 'حرارة الإذابة ΔH_sol', en: 'Dissolution ΔH_sol' },
          limit: '+25.70 kJ/mol (±3.0%)',
        },
        {
          parameter: { ar: 'السعة الحرارية C_cal', en: 'Calorimeter Constant C_cal' },
          limit: '28.0 J/°C',
        },
      ],
      pitfalls: [
        {
          ar: 'استخدام كوب واحد فقط أو ترك الغطاء مفتوحاً يسرّع التبريد النيوتوني (k يرتفع من 0.0018 إلى 0.0150 s⁻¹).',
          en: 'Single cup or open lid amplifies Newtonian cooling loss (k jumps from 0.0018 to 0.0150 s⁻¹).',
        },
        {
          ar: 'ملامسة مجس الحرارة لقاع الكوب أو جداره تُدخل انحيازاً ثابتاً بمقدار \u2066±0.35 °C\u2069.',
          en: 'Resting the thermometer probe against the bottom wall injects ±0.35 °C bias.',
        },
      ],
    },
  },

  'iodine-clock-kinetics': {
    labId: 'iodine-clock-kinetics',
    title: {
      ar: 'تفاعل ساعة اليود وحركية التفاعل الكيميائي',
      en: 'Iodine Clock Reaction & Chemical Kinetics',
    },
    trackLabel: {
      ar: 'الكيمياء التحليلية والعامة',
      en: 'Analytical & General Chemistry',
    },
    standardCode: 'Initial Rates · Arrhenius Kinetics (S₂O₈²⁻ / I⁻)',
    overview: {
      objective: {
        ar: 'تحديد رتب التفاعل m وn، ثابت السرعة k(\u206625 °C\u2069) = \u20660.01250 M⁻¹s⁻¹\u2069، وطاقة التنشيط E_a = \u206652.00 kJ/mol\u2069 باستخدام وميض النشا–ثلاثي اليوديد.',
        en: 'Determine orders m & n, second-order k(25 °C) = 0.01250 M⁻¹s⁻¹, and E_a = 52.00 kJ/mol via the starch–triiodide clock reaction.',
      },
      importance: {
        ar: 'يمثل نموذجاً قياسياً لطريقة السرعات الابتدائية ونظرية التصادمات الحرارية في تصميم التفاعلات الدوائية وضبط ثبات المستحضرات.',
        en: 'Core kinetic benchmark for initial-rates order determination and temperature-driven shelf-life modeling.',
      },
      specimenContext: {
        ar: 'محاليل قياسية: \u20660.200 M KI\u2069، و\u20660.100 M Na₂S₂O₈\u2069، و\u20660.0040 M Na₂S₂O₃\u2069 محدِّد للوقت، و\u20661%\u2069 كاشف نشا، وماء مقطّر للحفاظ على V_total = \u206650.0 mL\u2069.',
        en: 'Stock reagents: 0.200 M KI, 0.100 M Na₂S₂O₈, limiting 0.0040 M Na₂S₂O₃, 1% starch indicator, and distilled H₂O (V_total = 50.0 mL).',
      },
      keyEquipment: [
        { ar: 'دورقان إيرلنماير \u2066125 mL\u2069 (دورق A ودورق B)', en: 'Two 125 mL Erlenmeyer reaction flasks (A & B)' },
        { ar: 'ساعة إيقاف رقمية بدقة \u20660.01 s\u2069 مع سجل أزمنة', en: 'Digital stopwatch (0.01 s resolution) with lap memory' },
        { ar: 'حمام مائي منظم حرارياً (25.0 / 35.0 / \u206645.0 °C\u2069) وميزان حراري رقمي', en: 'Thermostatic water bath (25.0 / 35.0 / 45.0 °C) & digital probe' },
      ],
    },
    missions: [
      {
        id: 'kin-step-1',
        order: 1,
        guidedTitle: {
          ar: 'التشغيل 1 الأساسي (\u206625.0 °C\u2069 · وميض \u206620.00 s\u2069)',
          en: 'Baseline Run 1 (25.0 °C · 20.00 s flash)',
        },
        realisticTitle: {
          ar: 'تنفيذ التشغيل المرجعي عند \u206625.0 °C\u2069 وتسجيل الزمن',
          en: 'Execute baseline run at 25.0 °C and time flash',
        },
        guidedHint: {
          ar: '\u206610 mL KI\u2069 + \u20665 mL Na₂S₂O₃\u2069 + \u20662 mL\u2069 نشا + \u206623 mL H₂O\u2069 في A، و\u206610 mL Na₂S₂O₈\u2069 في B.',
          en: '10 mL KI + 5 mL Na₂S₂O₃ + 2 mL starch + 23 mL H₂O in A; 10 mL Na₂S₂O₈ in B.',
        },
      },
      {
        id: 'kin-step-2',
        order: 2,
        guidedTitle: {
          ar: 'التشغيلان 2 و3: مضاعفة [\u2066I⁻\u2069] ثم [\u2066S₂O₈\u2069²⁻] (\u206610.00 s\u2069)',
          en: 'Runs 2 & 3: Double [I⁻] then [S₂O₈²⁻] (10.00 s)',
        },
        realisticTitle: {
          ar: 'تنفيذ تجربتي مقارنة السرعات الابتدائية مع ثبات الحجم',
          en: 'Complete initial-rates comparison runs at constant V_total',
        },
        guidedHint: {
          ar: 'اخفض الماء المقطّر إلى \u206613.0 mL\u2069 للحفاظ على V_total = \u206650.0 mL\u2069 بالضبط.',
          en: 'Lower distilled water to 13.0 mL so total volume remains exactly 50.0 mL.',
        },
      },
      {
        id: 'kin-step-3',
        order: 3,
        guidedTitle: {
          ar: 'الحمام المائي الحراري عند \u206635.0 °C\u2069 و\u206645.0 °C\u2069',
          en: 'Water Bath Equilibration at 35.0 °C & 45.0 °C',
        },
        realisticTitle: {
          ar: 'جمع نقاط السرعة عند درجتي حرارة مرتفعتين',
          en: 'Collect flash times at elevated temperatures',
        },
        guidedHint: {
          ar: 'انتظر اكتمال الاتزان الحراري (\u206635 °C\u2069 \u2066≈ 10.12 s\u2069، \u206645 °C\u2069 \u2066≈ 5.35 s\u2069).',
          en: 'Wait for full thermal equilibration (35 °C ≈ 10.12 s, 45 °C ≈ 5.35 s).',
        },
      },
      {
        id: 'kin-step-4',
        order: 4,
        guidedTitle: {
          ar: 'حساب الرتبتين m وn وk(\u206625 °C\u2069) وE_a وإصدار التقرير',
          en: 'Submit orders m, n, k(25 °C), and E_a for QC',
        },
        realisticTitle: {
          ar: 'تحليل منحنى أرينيوس واعتماد قانون السرعة',
          en: 'Analyze Arrhenius regression and submit rate law',
        },
        guidedHint: {
          ar: 'm = 1، n = 1، k(\u206625 °C\u2069) = \u20660.01250 M⁻¹s⁻¹\u2069، E_a = -slope × \u20668.314 ≈ 52.00 kJ/mol\u2069 (بشرط \u2066T(K) = T(°C) + 273.15\u2069).',
          en: 'm = 1, n = 1, k(25 °C) = 0.01250 M⁻¹s⁻¹, E_a = -slope × 8.314 ≈ 52.00 kJ/mol using T(K) = T(°C) + 273.15.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'يعمل تفاعل الثيوكبريتات السريع على إخفاء اليود المتكوّن في الخطوة البطيئة إلى أن يُستهلك تماماً، فتُقاس السرعة الابتدائية بدقة عالية عبر زمن الوميض.',
        en: 'Fast reduction by limiting S₂O₃²⁻ holds off triiodide color until complete depletion, allowing precise initial-rate measurement from the flash time.',
      },
      mechanism: {
        ar: 'الخطوة البطيئة: \u2066S₂O₈²⁻ + 2I⁻ → 2SO₄²⁻ + I₂\u2069. الخطوة السريعة: \u2066I₂ + 2S₂O₃²⁻ → 2I⁻ + S₄O₆²⁻\u2069. بعد نفاد \u2066S₂O₃²⁻\u2069 يتشكّل المعقد الأزرق-الأسود للنشا مع \u2066I₃⁻\u2069 فوراً.',
        en: 'Slow: S₂O₈²⁻ + 2I⁻ → 2SO₄²⁻ + I₂. Fast: I₂ + 2S₂O₃²⁻ → 2I⁻ + S₄O₆²⁻. Once S₂O₃²⁻ is consumed, excess I₃⁻ binds starch instantaneously.',
      },
      equations: [
        {
          formula: 'Rate = Δ[S₂O₈²⁻] / Δt = (0.5 × [S₂O₃²⁻]₀) / Δt',
          description: {
            ar: 'حساب السرعة الابتدائية من استهلاك الثيوكبريتات المحدِّدة.',
            en: 'Initial reaction rate derived from limiting thiosulfate stoichiometry.',
          },
        },
        {
          formula: 'Rate = k(T) · [I⁻]¹ · [S₂O₈²⁻]¹',
          description: {
            ar: 'قانون السرعة الكلي من الدرجة الثانية.',
            en: 'Overall second-order experimental rate law.',
          },
        },
        {
          formula: 'ln k = -(E_a / R) · (1 / T) + ln A',
          description: {
            ar: 'الصورة الخطية لمعادلة أرينيوس حيث \u2066E_a (kJ/mol) = -slope × 8.314\u2069 مع \u2066R = 8.314 J/(mol·K)\u2069 و\u2066T(K) = T(°C) + 273.15\u2069 عند الرسم مقابل \u20661000/T\u2069.',
            en: 'Linearized Arrhenius form: E_a (kJ/mol) = -slope × 8.314 with R = 8.314 J/(mol·K) and T(K) = T(°C) + 273.15 vs 1000/T (K⁻¹).',
          },
        },
      ],
      acceptanceCriteria: [
        { parameter: { ar: 'الرتب m وn', en: 'Orders m & n' }, limit: 'm = 1, n = 1' },
        { parameter: { ar: 'ثابت السرعة k(\u206625 °C\u2069)', en: 'k(25 °C)' }, limit: '0.01250 M⁻¹s⁻¹ (±6.0%)' },
        { parameter: { ar: 'طاقة التنشيط E_a', en: 'Activation Energy E_a' }, limit: '52.00 kJ/mol (±6.0%)' },
      ],
      pitfalls: [
        {
          ar: 'نسيان \u2066Na₂S₂O₃\u2069 يسبّب تحوّلاً أزرق-أسود فورياً (\u2066<0.4 s\u2069) عند السكب.',
          en: 'Omitting Na₂S₂O₃ produces an instant blue-black flash (<0.4 s) on contact.',
        },
        {
          ar: 'نسيان كاشف النشا يترك نهاية صفراء باهتة غامضة التوقيت.',
          en: 'Omitting starch yields a faint pale-yellow transition that degrades timing accuracy.',
        },
        {
          ar: 'عدم خفض حجم الماء المقطّر عند مضاعفة المتفاعلات يغيّر جميع التراكيز ويُحرّف الرتب.',
          en: 'Failing to drop H₂O volume alters V_total, diluting all species and skewing orders m & n.',
        },
      ],
    },
  },

  'equilibrium-ksp-qualitative': {
    labId: 'equilibrium-ksp-qualitative',
    title: {
      ar: 'الاتزان الكيميائي وثابت K_sp والتحليل النوعي للكاتيونات',
      en: 'Chemical Equilibrium, K_sp & Qualitative Cation Analysis',
    },
    trackLabel: {
      ar: 'الكيمياء التحليلية والعامة',
      en: 'Analytical & General Chemistry',
    },
    standardCode: 'Le Chatelier · Selective K_sp · Cation Scheme',
    overview: {
      objective: {
        ar: 'اختبار مبدأ لو شاتيليه على معقد الكوبالت الوردي↔الأزرق ثم فصل وتشخيص كاتيونات \u2066Ag⁺\u2069 وPb²⁺ وCu²⁺ وFe³⁺ باستخدام الطرد المركزي المتوازن وشرط Q > K_sp.',
        en: 'Map Le Chatelier shifts on cobalt complexes, then separate and identify Ag⁺, Pb²⁺, Cu²⁺, and Fe³⁺ via selective K_sp precipitation and balanced centrifugation.',
      },
      importance: {
        ar: 'تشكّل هذه المهارات أساس التحليل اللاعضوي النوعي، وضبط المعادن الثقيلة، والتحكم الانتقائي بالذائبية في الكيمياء التحليلية والصيدلانية.',
        en: 'Foundation for classical inorganic qualitative analysis, trace metal screening, and pH/ligand-controlled solubility separations.',
      },
      specimenContext: {
        ar: 'عينة مجهولة تحتوي في وضع التدريب على الأيونات الأربعة معاً، وفي وضع الامتحان على 2 أو 3 أيونات سرية عشوائية.',
        en: 'Training Mode contains all 4 cations; Exam Mode randomly hides 2 or 3 cations from {Ag⁺, Pb²⁺, Cu²⁺, Fe³⁺}.',
      },
      keyEquipment: [
        { ar: 'حمامان حراريان (\u206680–85 °C\u2069 ساخن / \u20660 °C\u2069 ثلجي)', en: 'Dual thermal baths (80–85 °C hot / 0 °C ice)' },
        { ar: 'جهاز طرد مركزي مكتبي (يتطلب موازنة أنبوب CB)', en: 'Benchtop mini centrifuge (requires CB counterbalance)' },
        { ar: 'أشرطة مؤشر \u2066pH\u2069 العالمية وقطّارات كواشف دقيقة', en: 'Universal pH indicator strips & calibrated reagent droppers' },
      ],
    },
    missions: [
      {
        id: 'eq-step-1',
        order: 1,
        guidedTitle: {
          ar: 'إزاحة اتزان الكوبالت بالتركيز والحرارة',
          en: 'Cobalt Le Chatelier stress tests',
        },
        realisticTitle: {
          ar: 'تحديد إشارة ΔH للتحوّل الوردي↔الأزرق',
          en: 'Determine ΔH sign from pink↔blue reversal',
        },
        guidedHint: {
          ar: 'Conc. \u2066HCl\u2069 والتسخين (\u206680 °C\u2069) يعطيان الأزرق الملكي [\u2066CoCl₄\u2069]²⁻؛ أما \u2066H₂O\u2069 و\u2066AgNO₃\u2069 والتبريد (\u20660 °C\u2069) فيعيدان الوردي.',
          en: 'Conc. HCl & heating (80 °C) yield royal blue [CoCl₄]²⁻; H₂O, AgNO₃ & cooling (0 °C) restore pink.',
        },
      },
      {
        id: 'eq-step-2',
        order: 2,
        guidedTitle: {
          ar: 'فصل المجموعة الأولى (\u2066Ag⁺\u2069 وPb²⁺) بالطرد والحمام الساخن',
          en: 'Group I separation with centrifuge & 85 °C bath',
        },
        realisticTitle: {
          ar: 'ترسيب انتقائي للكلوريدات وفصل \u2066PbCl₂\u2069 الساخن',
          en: 'Selective chloride precipitation & hot PbCl₂ extraction',
        },
        guidedHint: {
          ar: '\u20666 M HCl\u2069 أولاً ثم موازنة المجهول مع CB، فصل S1، التسخين عند \u206685 °C\u2069، فحص KI (أصفر ذهبي) ثم \u2066NH₃\u2069/\u2066HNO₃\u2069 (أبيض معاد).',
          en: '6 M HCl first, balanced spin, decant S1, heat at 85 °C, confirm golden PbI₂ (KI) and white AgCl (NH₃/HNO₃).',
        },
      },
      {
        id: 'eq-step-3',
        order: 3,
        guidedTitle: {
          ar: 'فحص \u2066pH\u2069 وفصل Cu²⁺ وFe³⁺',
          en: 'pH control & Cu²⁺/Fe³⁺ confirmatory tests',
        },
        realisticTitle: {
          ar: 'فصل الهيدروكسيدات بالأمونيا الزائدة واختبار KSCN',
          en: 'Excess NH₃ complexation & KSCN iron confirmation',
        },
        guidedHint: {
          ar: '\u2066NaOH\u2069 ثم فائض \u20666 M NH₃\u2069 حتى \u2066pH ≥ 10\u2069 للحصول على الأزرق الياقوتي [\u2066Cu(NH₃)₄\u2069]²⁺، ثم إذابة \u2066Fe(OH)₃\u2069 بـ \u2066HCl\u2069 وإضافة KSCN.',
          en: 'NaOH then excess 6 M NH₃ (pH ≥ 10) for sapphire [Cu(NH₃)₄]²⁺; acidify Fe(OH)₃ with HCl and add KSCN.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'يبدأ الترسيب الانتقائي عندما يتجاوز حاصل الأيونات Q ثابت حاصل الذائبية K_sp، ويمكّن اختلاف الذائبية الحرارية والتعقد الانتقائي من فصل الأيونات دون تداخل.',
        en: 'Selective precipitation begins once the ion product Q exceeds K_sp; differential hot-water solubility and ligand complexation enable clean separations.',
      },
      mechanism: {
        ar: '[\u2066Co(H₂O)₆\u2069]²⁺ (وردي) + 4Cl⁻ ⇌ [\u2066CoCl₄\u2069]²⁻ (أزرق) + 6H₂O تفاعل ماص للحرارة (ΔH > 0). ترسيب \u2066AgCl\u2069 و\u2066PbCl₂\u2069 يعتمد على انخفاض K_sp.',
        en: '[Co(H₂O)₆]²⁺ (pink) + 4Cl⁻ ⇌ [CoCl₄]²⁻ (blue) + 6H₂O is endothermic (ΔH > 0). Adding HCl precipitates insoluble Group I chlorides first.',
      },
      equations: [
        {
          formula: '[Co(H₂O)₆]²⁺ + 4Cl⁻ ⇌ [CoCl₄]²⁻ + 6H₂O   (ΔH > 0)',
          description: {
            ar: 'اتزان معقد الكوبالت الحساس لتركيز \u2066Cl⁻\u2069 ودرجة الحرارة.',
            en: 'Cobalt hexaaqua–tetrachloro equilibrium driven by Cl⁻ and heat.',
          },
        },
        {
          formula: 'Q_sp > K_sp  ⇒  Precipitation occurs',
          description: {
            ar: 'الشرط الثرموديناميكي لتكوّن الراسب الصلب.',
            en: 'Thermodynamic criterion for solid precipitate formation.',
          },
        },
        {
          formula: 'Fe³⁺ + SCN⁻ ⇌ [Fe(SCN)]²⁺  (blood-red)',
          description: {
            ar: 'الاختبار التأكيدي المميز لأيون الحديد الثلاثي.',
            en: 'Characteristic deep blood-red confirmatory complex for Fe³⁺.',
          },
        },
      ],
      acceptanceCriteria: [
        { parameter: { ar: 'تشخيص الكاتيونات', en: 'Cation Identification' }, limit: '4 / 4 Match' },
        { parameter: { ar: 'الدرجة الإجمالية', en: 'Overall Score' }, limit: '≥ 75%' },
        { parameter: { ar: 'تفسير الاتزان وK_sp', en: 'Theory Verdict' }, limit: 'ΔH > 0 · Q > K_sp' },
      ],
      pitfalls: [
        {
          ar: 'إضافة \u2066NaOH\u2069 أو \u2066NH₃\u2069 قبل \u20666 M HCl\u2069 تكوّن راسباً طينياً مختلطاً يُفسد فصل المجموعة الأولى.',
          en: 'Adding base before 6 M HCl precipitates mixed hydroxides as muddy sludge.',
        },
        {
          ar: 'تشغيل جهاز الطرد المركزي بدون أنبوب الموازنة CB يشتّت الراسب ويعرّض الأنبوب للكسر.',
          en: 'Spinning the centrifuge without the CB water tube vibrates the rotor and disturbs the pellet.',
        },
        {
          ar: 'تخطّي الحمام الساخن (\u206685 °C\u2069) يُبقي \u2066PbCl₂\u2069 محبوساً مع \u2066AgCl\u2069 فيعطي نتيجة سلبية كاذبة لـ Pb²⁺.',
          en: 'Skipping the 85 °C hot bath traps PbCl₂ inside the AgCl pellet, causing a false-negative Pb²⁺ test.',
        },
      ],
    },
  },
  'redox-titration': {
    labId: 'redox-titration',
    title: {
      ar: 'معايرة الأكسدة والاختزال — البرمنغنومترية واليودومترية',
      en: 'Redox Titration — Permanganometry & Iodometry',
    },
    trackLabel: {
      ar: 'الكيمياء التحليلية والعامة',
      en: 'Analytical & General Chemistry',
    },
    standardCode: 'KMnO₄ 2:5 / 1:5 · Iodometry 1:2',
    overview: {
      objective: {
        ar: 'تقييس محلول \u2066KMnO₄\u2069 القياسي بأوكسالات الصوديوم الساخنة، وتعيين تركيز Fe²⁺ المجهول دون تسخين، وتقدير تركيز \u2066I₂\u2069 المجهول بالثيوكبريتات وكاشف النشا المتأخر ضمن دقة \u2066±1.5%\u2069.',
        en: 'Standardize KMnO₄ against hot sodium oxalate, assay unknown Fe²⁺ at room temperature, and determine unknown I₂ by iodometry with delayed starch addition within ±1.5% QC tolerance.',
      },
      importance: {
        ar: 'تعد معايرات الأكسدة والاختزال من أهم التقنيات التحليلية في ضبط جودة الأدوية والمياه والأغذية وتقدير الحديد والفيتامينات والمواد المؤكسدة.',
        en: 'Redox titrations are cornerstone analytical techniques in pharmaceutical QC, water monitoring, iron assays, and oxidizer quantification.',
      },
      specimenContext: {
        ar: 'في التدريب: [\u2066KMnO₄\u2069]=\u20660.02000 M\u2069 و[Fe²⁺]=\u20660.0800 M\u2069 و[\u2066I₂\u2069]=\u20660.0400 M\u2069. في الامتحان: تتغير التراكيز عشوائياً مع إخفاء التلميحات وتفعيل أخطاء \u2066HCl\u2069 وفقاعة السحاحة والنشا المبكر.',
        en: 'Training uses fixed nominal concentrations; Exam randomizes unknowns, hides hints, and enforces real chemical deviations from HCl, air bubbles, unheated oxalate, and early starch.',
      },
      keyEquipment: [
        { ar: 'سحاحة زجاجية \u206650.00 mL\u2069 بصنبور دوراني ومكبر هلالة بمؤشر عين', en: '50.00 mL glass burette with rotary stopcock & eye-level meniscus loupe' },
        { ar: 'سخان كهربائي ومقياس حرارة رقمي (\u206660–70 °C\u2069 للأوكسالات)', en: 'Compact hotplate & digital thermometer (60–70 °C for oxalate)' },
        { ar: 'قوارير \u2066KMnO₄\u2069 و\u2066Na₂S₂O₃\u2069 و\u2066H₂SO₄\u2069 و\u2066HCl\u2069 المشتت وقطارة النشا \u20661%\u2069', en: 'KMnO₄, Na₂S₂O₃, 1 M H₂SO₄, distractor 1 M HCl, and 1% starch dropper' },
      ],
    },
    missions: [
      {
        id: 'redox-step-1',
        order: 1,
        guidedTitle: {
          ar: 'تقييس \u2066KMnO₄\u2069 بأوكسالات الصوديوم (2:5)',
          en: 'Standardize KMnO₄ with Na₂C₂O₄ (2:5)',
        },
        realisticTitle: {
          ar: 'تحضير السحاحة ومعايرة المحلول القياسي الأولي',
          en: 'Burette conditioning & primary standardization',
        },
        guidedHint: {
          ar: 'أخرج فقاعة الطرف داخل النفايات، أضف \u20661 M H₂SO₄\u2069، سخّن إلى \u206660–70 °C\u2069، وعاير حتى وردي باهت.',
          en: 'Bleed tip bubble into waste, acidify with 1 M H₂SO₄, heat to 60–70 °C, and titrate to pale pink.',
        },
      },
      {
        id: 'redox-step-2',
        order: 2,
        guidedTitle: {
          ar: 'تعيين Fe²⁺ المجهول عند حرارة الغرفة (1:5)',
          en: 'Assay unknown Fe²⁺ at room temperature (1:5)',
        },
        realisticTitle: {
          ar: 'معايرة أيون الحديدوز في وسط حامضي مناسب',
          en: 'Iron(II) redox titration in proper acid medium',
        },
        guidedHint: {
          ar: 'استخدم \u20661 M H₂SO₄\u2069 فقط وتجنّب \u2066HCl\u2069 (الذي يطلق \u2066Cl₂\u2069 ويضخم الحجم +\u20668.5%\u2069)، ولا تسخّن الدورق.',
          en: 'Use 1 M H₂SO₄ (avoid HCl which produces Cl₂ and +8.5% error); do not heat Fe²⁺.',
        },
      },
      {
        id: 'redox-step-3',
        order: 3,
        guidedTitle: {
          ar: 'اليودومترية: \u2066Na₂S₂O₃\u2069 مقابل \u2066I₂\u2069 (1:2)',
          en: 'Iodometry: Na₂S₂O₃ vs unknown I₂ (1:2)',
        },
        realisticTitle: {
          ar: 'إتمام المعايرة اليودومترية وكشف نقطة النهاية',
          en: 'Execute iodometric titration and pinpoint endpoint',
        },
        guidedHint: {
          ar: 'اقرأ قاع الهلالة الشفافة عند \u20660°\u2069، أضف النشا بعد الأصفر الباهت (\u2066~70%\u2069 من حجم التكافؤ)، ثم أكمل نقطة بنقطة.',
          en: 'Read bottom concave meniscus at 0°, add starch at pale straw (~70% equivalence volume), finish dropwise.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'تعتمد البرمنغنومترية على الاختزال الذاتي لـ \u2066MnO₄⁻\u2069 البنفسجي إلى Mn²⁺ عديم اللون في وسط \u2066H₂SO₄\u2069 الحامضي، بينما تستخدم اليودومترية كاشف النشا المتأخر لاقتناص بقايا \u2066I₂\u2069 بدقة عالية.',
        en: 'Permanganometry exploits self-indicating reduction of purple MnO₄⁻ to colorless Mn²⁺ in H₂SO₄; iodometry uses delayed starch addition to pinpoint trace residual I₂.',
      },
      mechanism: {
        ar: 'تتطلب تفاعلات البرمنغنات وسطاً حامضياً قوياً غير مختزل (\u2066H₂SO₄\u2069) لمنع ترسب \u2066MnO₂\u2069 البني وتفادي أكسدة الكلوريد \u2066Cl⁻\u2069 عند استخدام \u2066HCl\u2069. في اليودومترية يؤدي النشا المبكر إلى احتجاز \u2066I₂\u2069 داخل لولب الأميلوز.',
        en: 'Permanganate requires a strong non-reducing acid (H₂SO₄) to prevent brown MnO₂ precipitation and avoid Cl⁻ oxidation caused by HCl. Early starch locks I₂ into a slow-reacting amylose complex.',
      },
      equations: [
        {
          formula: '2MnO₄⁻ + 5C₂O₄²⁻ + 16H⁺ → 2Mn²⁺ + 10CO₂ + 8H₂O',
          description: {
            ar: 'معايرة \u2066KMnO₄\u2069 القياسية بأوكسالات الصوديوم (نسبة مولية 2:5).',
            en: 'KMnO₄ standardization with sodium oxalate (2:5 molar ratio).',
          },
        },
        {
          formula: 'MnO₄⁻ + 5Fe²⁺ + 8H⁺ → Mn²⁺ + 5Fe³⁺ + 4H₂O',
          description: {
            ar: 'أكسدة أيون الحديدوز في وسط حمض الكبريتيك دون تسخين (نسبة 1:5).',
            en: 'Iron(II) oxidation in sulfuric acid at room temperature (1:5 ratio).',
          },
        },
        {
          formula: 'I₂ + 2S₂O₃²⁻ → 2I⁻ + S₄O₆²⁻',
          description: {
            ar: 'تفاعل المعايرة اليودومترية بالثيوكبريتات (نسبة 1:2).',
            en: 'Iodometric titration with standard sodium thiosulfate (1:2 ratio).',
          },
        },
      ],
      acceptanceCriteria: [
        { parameter: { ar: 'دقة التركيز المولي', en: 'Molarity Accuracy' }, limit: '±1.5%' },
        { parameter: { ar: 'الدرجة الإجمالية', en: 'Overall Score' }, limit: '≥ 70%' },
        { parameter: { ar: 'قراءة الهلالة', en: 'Meniscus Reading' }, limit: 'Top (KMnO₄) · Bottom (Na₂S₂O₃)' },
      ],
      pitfalls: [
        {
          ar: 'استخدام \u2066HCl\u2069 يؤكسد الكلوريد إلى \u2066Cl₂\u2069 (+ \u20668.5%\u2069 خطأ)، واستخدام \u2066HNO₃\u2069 يتداخل كمؤكسد قوي منافس؛ لذا يُشترط \u2066H₂SO₄\u2069 فقط.',
          en: 'Using HCl oxidizes Cl⁻ to Cl₂ gas (+8.5% error), and HNO₃ interferes as a competing strong oxidizer; use H₂SO₄ exclusively.',
        },
        {
          ar: 'غياب \u2066H₂SO₄\u2069 ينتج راسب \u2066MnO₂\u2069 البني ويمنع الوصول لنقطة النهاية الوردية الصافية.',
          en: 'Omitting H₂SO₄ precipitates brown MnO₂ instead of forming colorless Mn²⁺.',
        },
        {
          ar: 'ترك فقاعة هواء في طرف السحاحة يضيف خطأً وهمياً قدره +\u20661.20 mL\u2069 للحجم المقروء.',
          en: 'Leaving an air bubble in the burette tip creates a +1.20 mL phantom volume error.',
        },
        {
          ar: 'إضافة النشا مبكراً (قبل \u206670%\u2069 من التكافؤ) تثبّت معقد اليود–النشا وتؤخّر النهاية بنحو +\u20664.5%\u2069.',
          en: 'Adding starch before 70% equivalence locks up I₂ inside the starch helix (+4.5% overshoot).',
        },
        {
          ar: 'القراءة بزاوية مائلة (\u2066±15\u2069°) تُدخل خطأ اختلاف المنظر (\u2066±0.25\u2069 إلى \u2066±0.45 mL\u2069).',
          en: 'Reading off eye level (±15°) introduces ±0.25–0.45 mL parallax error.',
        },
      ],
    },
  },
  'uv-vis-beer-lambert': {
    labId: 'uv-vis-beer-lambert',
    title: {
      ar: 'مطيافية UV-Vis وقانون بير–لامبرت — برمنغنات البوتاسيوم',
      en: 'UV-Vis Spectrophotometry & Beer-Lambert Law — KMnO₄',
    },
    trackLabel: {
      ar: 'الكيمياء التحليلية والعامة',
      en: 'Analytical & General Chemistry',
    },
    standardCode: 'A = ε·b·C · λ_max = 525 nm · b = 1.00 cm',
    overview: {
      objective: {
        ar: 'معايرة مطياف \u2066UV-Vis\u2069 بالمحلول الفارغ، تحديد قمة الامتصاص \u2066λ_max = 525 nm\u2069 لمحلول \u2066KMnO₄\u2069، رسم منحنى المعايرة الخطي (\u2066R² ≥ 0.990\u2069)، وحساب تركيز المجهولين A وB ضمن دقة \u2066±3.0%\u2069.',
        en: 'Blank the UV-Vis spectrophotometer, locate λ_max = 525 nm for KMnO₄, build a linear Beer-Lambert calibration curve (R² ≥ 0.990), and quantify Unknowns A & B within ±3.0%.',
      },
      importance: {
        ar: 'تُعد مطيافية الامتصاص الجزيئي \u2066UV-Vis\u2069 من أكثر الطرق التحليلية انتشاراً في ضبط جودة الأدوية والمياه وتحليل المحاليل الملوّنة بفضل دقتها وسرعتها.',
        en: 'Molecular UV-Vis spectrophotometry is one of the most widely used quantitative methods in pharmaceutical QC, environmental testing, and colorimetric assays.',
      },
      specimenContext: {
        ar: 'في التدريب: \u2066Unknown A = 0.250 mM\u2069 (\u2066A = 0.550\u2069) و\u2066Unknown B = 0.720 mM\u2069 (خام \u20661.390\u2069، وبعد تخفيف \u20661:2\u2069 تصبح \u20660.792\u2069). في الامتحان: تتغير التراكيز عشوائياً وتُطبَّق انحرافات بصرية حقيقية عند وجود بصمة أو فقاعة أو غطاء مفتوح أو وجه معتم.',
        en: 'Training uses Unknown A = 0.250 mM (A = 0.550) and Unknown B = 0.720 mM (raw 1.390; 1:2 diluted 0.792). Exam randomizes both unknowns and applies quantitative optical biases for uncleaned errors.',
      },
      keyEquipment: [
        { ar: 'مطياف \u2066UV-Vis\u2069 أحادي الحزمة بغطاء منزلق وزِر \u2066ZERO\u2069 ومؤشر طول موجي', en: 'Single-beam UV-Vis spectrophotometer with sliding lid, ZERO pad & wavelength dial' },
        { ar: 'حامل 8 خلايا كوفيت زجاجية (\u2066b = 1.00 cm\u2069): فارغ و\u2066S1–S5\u2069 والمجهولين A وB', en: '8-cuvette optical rack (b = 1.00 cm): Blank, S1–S5, Unknown A & Unknown B' },
        { ar: 'ورق تنظيف العدسات الخالي من الوبر وماصّة الماء المقطّر لتخفيف \u20661:2\u2069', en: 'Lint-free optical lens tissue and DI water pipette for 1:2 dilution' },
      ],
    },
    missions: [
      {
        id: 'uvvis-step-1',
        order: 1,
        guidedTitle: {
          ar: 'تنظيف الكوفيت وتصفير الجهاز ومسح \u2066λ_max\u2069',
          en: 'Prep cuvettes, zero blank & scan λ_max',
        },
        realisticTitle: {
          ar: 'تأهيل المسار البصري وضبط الطول الموجي الأمثل',
          en: 'Optical path setup & optimal wavelength selection',
        },
        guidedHint: {
          ar: 'امسح البصمات، انقر على الفقاعات، وجّه الوجه الشفاف، صفّر بـ \u2066DI Blank\u2069، ثم امسح الطيف حتى \u2066525 nm\u2069.',
          en: 'Wipe smudges, pop bubbles, align clear faces, zero with DI Blank, then sweep to locate 525 nm.',
        },
      },
      {
        id: 'uvvis-step-2',
        order: 2,
        guidedTitle: {
          ar: 'قياس المحاليل القياسية (\u2066S1–S5\u2069) ورسم المنحنى',
          en: 'Measure standards S1–S5 & build calibration curve',
        },
        realisticTitle: {
          ar: 'جمع نقاط المعايرة والتحقق من الخطية (\u2066R²\u2069)',
          en: 'Acquire calibration points & verify linearity (R²)',
        },
        guidedHint: {
          ar: 'انتبه للبصمة على \u2066S2\u2069 وفقاعات \u2066S4\u2069 والوجه المعتم على \u2066S5\u2069 قبل إدخالها داخل حجرة القياس.',
          en: 'Watch for the smudge on S2, bubbles on S4, and frosted orientation on S5 before inserting into the chamber.',
        },
      },
      {
        id: 'uvvis-step-3',
        order: 3,
        guidedTitle: {
          ar: 'قياس المجهولين A وB وتخفيف \u20661:2\u2069 عند \u2066A > 1.0\u2069',
          en: 'Assay Unknowns A & B; dilute 1:2 when A > 1.0',
        },
        realisticTitle: {
          ar: 'التحليل الكمي وتصحيح العينات خارج النطاق الخطي',
          en: 'Quantitative assay & out-of-range sample dilution',
        },
        guidedHint: {
          ar: 'تجاوز المجهول B القيمة \u20661.00\u2069؛ خفّفه بنسبة \u20661:2\u2069 بالماء المقطّر ثم اضرب التركيز الناتج في \u2066DF = 2\u2069.',
          en: 'Unknown B exceeds A = 1.00; dilute 1:2 with DI water, re-measure, and multiply back by DF = 2.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'ينص قانون بير–لامبرت على تناسب الامتصاصية الضوئية طردياً مع التركيز وطول المسار الضوئي: \u2066A = ε·b·C\u2069، حيث \u2066A = -log₁₀(T)\u2069. يعمل المطياف عند \u2066λ_max = 525 nm\u2069 لتعظيم الحساسية وتقليل أخطاء عرض الحزمة.',
        en: 'Beer-Lambert states absorbance is directly proportional to concentration and path length: A = ε·b·C, with A = −log₁₀(T). Operating at λ_max = 525 nm maximizes sensitivity and flattens wavelength-drift error.',
      },
      mechanism: {
        ar: 'ينبع اللون البنفسجي لمحلول \u2066KMnO₄\u2069 من انتقالات شحنة داخل أيون \u2066MnO₄⁻\u2069 تمتص الضوء الأخضر (\u2066506–546 nm\u2069). عند الامتصاصيات العالية (\u2066A > 1.0\u2069) تهيمن نسبة الضوء الشارد غير الممتص فينحني المنحنى نحو الأسفل.',
        en: 'KMnO₄ purple color arises from ligand-to-metal charge transfer absorbing green light (506–546 nm). Above A = 1.0, unabsorbed stray light flattens transmitted intensity, causing negative curvature.',
      },
      equations: [
        {
          formula: 'A = -log₁₀(I / I₀) = -log₁₀(T) = ε · b · C',
          description: {
            ar: 'العلاقة الأساسية بين الامتصاصية والنفاذية والتركيز (مع \u2066b = 1.00 cm\u2069 و\u2066ε = 2200 M⁻¹·cm⁻¹\u2069).',
            en: 'Core Beer-Lambert relation linking absorbance, transmittance, and concentration (b = 1.00 cm, ε = 2200 M⁻¹·cm⁻¹).',
          },
        },
        {
          formula: 'C_sample = (A − intercept) / slope',
          description: {
            ar: 'استخراج تركيز المحلول المقاس من معادلة الانحدار الخطي للمنحنى القياسي.',
            en: 'Recovering measured concentration from the linear calibration regression equation.',
          },
        },
        {
          formula: 'C_orig = C_dil × DF    (DF = 2 for 1:2 dilution)',
          description: {
            ar: 'تصحيح التركيز الأصلي بعد تخفيف العينة B لإعادتها إلى النطاق الخطي \u2066A ≤ 1.0\u2069.',
            en: 'Back-calculating undiluted concentration after a 1:2 dilution into the linear range (A ≤ 1.0).',
          },
        },
      ],
      acceptanceCriteria: [
        { parameter: { ar: 'دقة المجهولين A وB', en: 'Unknown A & B Accuracy' }, limit: '±3.0%' },
        { parameter: { ar: 'خطية المنحنى', en: 'Calibration Linearity' }, limit: 'R² ≥ 0.990' },
        { parameter: { ar: 'الطول الموجي الأعظمي', en: 'Target λ_max' }, limit: '525 ± 8 nm' },
        { parameter: { ar: 'الحد الخطي العلوي', en: 'Linear Absorbance Ceiling' }, limit: 'A ≤ 1.00 (Dilute 1:2)' },
      ],
      pitfalls: [
        {
          ar: 'نسيان التصفير (\u2066ZERO\u2069) بالمحلول الفارغ يُضيف إزاحة موجبة ثابتة قدرها \u2066+0.085 A\u2069 لكل القراءات.',
          en: 'Skipping the DI Blank ZERO introduces a constant +0.085 A positive offset on all readings.',
        },
        {
          ar: 'البصمة الدهنية على الوجه الشفاف تشتّت الضوء وتضيف \u2066+0.115 A\u2069، بينما فقاعة الهواء ترفع القراءة بمقدار \u2066+0.180 A\u2069.',
          en: 'Finger smudges scatter light (+0.115 A) and clinging air bubbles inflate absorbance (+0.180 A).',
        },
        {
          ar: 'توجيه الوجه المعتم للخليّة في مسار الحزمة الضوئية يرفع القراءة بشدة (\u2066+0.420 A\u2069).',
          en: 'Orienting the frosted cuvette face into the beam severely inflates absorbance (+0.420 A).',
        },
        {
          ar: 'ترك غطاء حجرة العينة مفتوحاً يُدخل ضوء الغرفة المحيط ويهبط بالامتصاصية (\u2066-0.140 A\u2069).',
          en: 'Reading with the chamber lid open admits ambient room light (−0.140 A bias).',
        },
        {
          ar: 'عدم تخفيف المجهول B (\u2066A > 1.0\u2069) يعطي خطأً سلبياً بنحو \u2066-12%\u2069، ونسيان الضرب في \u2066DF = 2\u2069 يعطي \u2066-50%\u2069.',
          en: 'Measuring undiluted Unknown B (A > 1.0) causes ~−12% bias; forgetting DF = 2 causes −50% error.',
        },
      ],
    },
  },
  'biomolecules-qualitative-tests': {
    labId: 'biomolecules-qualitative-tests',
    title: {
      ar: 'الكشف النوعي عن الجزيئات الحيوية (بندكت، بيوريت، لوغول وسودان)',
      en: 'Qualitative Biomolecules Assay (Benedict, Biuret, Lugol & Sudan III)',
    },
    trackLabel: {
      ar: 'الكيمياء الحيوية والتحليلية',
      en: 'Organic & Analytical Biochemistry',
    },
    standardCode: 'Benedict Cu₂O · Biuret CuSO₄ · Lugol I₂/KI · Sudan III',
    overview: {
      objective: {
        ar: 'إجراء أربعة اختبارات لونية نوعية على عيّنة غذائية مجهولة وتحديد تركيبها الجزيئي من بين \u20667\u2069 ملفات فريدة.',
        en: 'Execute 4 classic qualitative colorimetric assays on an unknown specimen and identify it from 7 unique profiles.',
      },
      importance: {
        ar: 'تمثّل هذه الاختبارات الأربعة حجر الأساس لتعليم الكيمياء الحيوية وتشخيص السكريات المرجِعة والبروتينات والسكريات المعقدة والدهون.',
        en: 'These four assays form the foundation of biochemistry screening for reducing sugars, proteins, starch, and lipids.',
      },
      specimenContext: {
        ar: 'تُختار عيّنة مجهولة عشوائياً في كل محاولة (دون تكرار فوري) من بين \u20667\u2069 عيّنات قياسية تشمل فخ السكروز غير المرجع (\u2066− | − | − | −\u2069).',
        en: 'Both modes pick a random unknown (no immediate repeat) from 7 unique specimens including non-reducing sucrose (− | − | − | −).',
      },
      keyEquipment: [
        { ar: 'حمام مائي حراري (\u206695.0 °C\u2069) بمؤقت رقمي وزر \u2066START\u2069 على الجهاز', en: 'Boiling water bath (95.0 °C) with digital timer & physical START pad' },
        { ar: 'ملقط أنابيب خشبي للسلامة الحرارية عند نقل \u2066T1\u2069', en: 'Wooden spring test-tube clamp for safe hot tube transfer' },
        { ar: 'أربعة كواشف قياسية بقطّارات مستقلة (منها زجاجة عنبرية لـ \u2066Lugol\u2069)', en: '4 dropper reagent bottles (including amber glass for Lugol iodine)' },
      ],
    },
    missions: [
      {
        id: 'bio-step-1',
        order: 1,
        guidedTitle: { ar: 'صبّ العيّنة وإضافة الكواشف الأربعة', en: 'Dispense sample & 4 assay reagents' },
        realisticTitle: { ar: 'تحضير الأنابيب الأربعة دون خلط كواشف', en: 'Set up 4 tubes without cross-contamination' },
        guidedHint: {
          ar: 'اسكب \u20662.0 mL\u2069 من العيّنة في كل أنبوب ثم أضف قطّارة كل كاشف إلى أنبوبه المخصّص.',
          en: 'Pour 2.0 mL sample into every tube, then add each reagent dropper strictly to its matching tube.',
        },
      },
      {
        id: 'bio-step-2',
        order: 2,
        guidedTitle: { ar: 'غليان بندكت والتدوير ورجّ سودان', en: 'Boil Benedict, swirl & shake Sudan III' },
        realisticTitle: { ar: 'تنفيذ المعاملة الحرارية والميكانيكية الصحيحة', en: 'Apply proper thermal & mechanical conditions' },
        guidedHint: {
          ar: 'استخدم الملقط لنقل \u2066T1\u2069 للغليان (\u20663:00 د\u2069)، دوّر \u2066T2\u2069 و\u2066T3\u2069 دون تسخين، ورجّ \u2066T4\u2069 المسدود بقوة.',
          en: 'Clamp T1 to boil 3:00 min, swirl T2 & T3 at room temp, and shake stoppered T4 vigorously.',
        },
      },
      {
        id: 'bio-step-3',
        order: 3,
        guidedTitle: { ar: 'قراءة النتائج وتشخيص العيّنة المجهولة', en: 'Read colors & identify unknown sample' },
        realisticTitle: { ar: 'الاستدلال الكيميائي الحيوي واعتماد التقرير', en: 'Biochemical deduction & final report' },
        guidedHint: {
          ar: 'طابق القراءات الأربع في مصفوفة الاستدلال لمعرفة هوية العيّنة المجهولة.',
          en: 'Compare your four recorded readings against the profile matrix to deduce the unknown.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'لكل كاشف هدف جزيئي دقيق: \u2066Benedict\u2069 للسكريات المرجِعة (غليان)، \u2066Biuret\u2069 للروابط الببتيدية، \u2066Lugol\u2069 للأميلوز الحلزوني (بارد)، و\u2066Sudan III\u2069 للدهون غير القطبية.',
        en: 'Each reagent targets a specific chemical motif: Benedict for reducing sugars (boiled), Biuret for peptide bonds, Lugol for amylose helices (cool), and Sudan III for nonpolar lipids.',
      },
      mechanism: {
        ar: 'يتدرج لون \u2066Benedict\u2069 من الأزرق إلى الأخضر فالأصفر فالبرتقالي وحتى راسب \u2066Cu₂O\u2069 الأحمر القرميدي حسب كمية السكر المرجع. بينما تتلاشى زرقة \u2066Lugol\u2069 عكسياً بالتسخين.',
        en: 'Benedict shifts blue → green → yellow → orange → brick-red Cu₂O precipitate with reducing sugar concentration. Lugol blue-black fades reversibly when heated.',
      },
      equations: [
        {
          formula: 'R-CHO + 2Cu²⁺ + 5OH⁻ → R-COO⁻ + Cu₂O↓ (red) + 3H₂O',
          description: { ar: 'اختزال أيونات النحاس الزرقاء في كاشف Benedict عند 85–100 °C.', en: 'Thermal reduction of blue Cu²⁺ ions in Benedict reagent at 85–100 °C.' },
        },
        {
          formula: 'I₃⁻ + Amylose helix ⇌ Blue-Black Complex (Δ reverses!)',
          description: { ar: 'تداخل ثلاثي اليوديد داخل حلزون النشاء عند حرارة الغرفة.', en: 'Triiodide intercalation inside amylose at room temperature.' },
        },
        {
          formula: '% w/v = (m_solute [g] / V_total [mL]) × 100  →  2% w/v = 2.0 g / 100 mL',
          description: { ar: 'مثال حساب تركيز محلول قياسي (% وزن/حجم): إذابة 2.0 g في 100 mL محلول.', en: 'Generic % w/v prep example: dissolve 2.0 g solute to a final volume of 100 mL.' },
        },
      ],
      acceptanceCriteria: [
        { parameter: { ar: 'زمن غليان Benedict', en: 'Benedict Boiling Time' }, limit: '≥ 2:00 min (Ideal 3:00)' },
        { parameter: { ar: 'حرارة Biuret / Lugol', en: 'Biuret / Lugol Temp' }, limit: 'Room Temp (No Boil)' },
        { parameter: { ar: 'مطابقة القراءات', en: 'Reading Accuracy' }, limit: '≥ 3 / 4 & Exact ID' },
      ],
      pitfalls: [
        { ar: 'السكروز غير مرجع فيبقى أزرق في \u2066Benedict\u2069 رغم الغليان الكامل.', en: 'Sucrose is non-reducing and stays blue in Benedict even after 3:00 min boiling.' },
        { ar: 'تسخين \u2066Lugol\u2069 يفكك حلزون الأميلوز عكسياً فيعطي نتيجة سلبية كاذبة.', en: 'Boiling Lugol uncoils the amylose helix, producing a false negative amber shade.' },
        { ar: 'ترك \u2066Sudan III\u2069 دون رجّ قوي يمنع تشكّل الحلقة الدهنية الحمراء-البرتقالية.', en: 'Skipping vigorous shaking prevents Sudan III from partitioning into the lipid ring.' },
      ],
    },
  },
  'bradford-protein-assay': {
    labId: 'bradford-protein-assay',
    title: {
      ar: 'فحص برادفورد للبروتين (منحنى معايرة BSA عند 595 nm)',
      en: 'Bradford Protein Assay (BSA Calibration Curve at 595 nm)',
    },
    trackLabel: {
      ar: 'الكيمياء الحيوية والتحليلية',
      en: 'Organic & Analytical Biochemistry',
    },
    standardCode: 'Coomassie G-250 · BSA 595 nm · b = 1.00 cm · USP <1057>',
    overview: {
      objective: {
        ar: 'بناء منحنى معايرة BSA (0.00–1.00 mg/mL) وتعيين تركيز عيّنتين مجهولتين مع تصحيح التجاوز الخطي بتخفيف 1:2.',
        en: 'Construct a BSA standard curve (0.00–1.00 mg/mL) and quantify Unknowns A & B, correcting over-range B with 1:2 dilution.',
      },
      importance: {
        ar: 'من أسرع وأكثر طرق قياس البروتين الكلي انتشاراً في مختبرات الكيمياء الحيوية وتنقية الإنزيمات والأجسام المضادة.',
        en: 'One of the fastest and most widely used total protein assays in biochemistry, enzymology, and antibody purification.',
      },
      specimenContext: {
        ar: 'التدريب: A = 0.55 mg/mL (خطي) و B = 1.80 mg/mL (خارج المجال الخطي: A₅₉₅ = 1.133 ← مخفّف 1:2 = 0.720). الامتحان عشوائي.',
        en: 'Training: A = 0.55 mg/mL (linear) and B = 1.80 mg/mL (undiluted A₅₉₅ = 1.133 → 1:2 diluted = 0.720). Exam randomizes unknowns.',
      },
      keyEquipment: [
        { ar: 'مطياف UV-Vis مضبوط عند \u2066595 nm\u2069 مع زر \u2066ZERO\u2069 وغطاء مفصلي', en: 'UV-Vis spectrometer tuned to 595 nm with ZERO pad & hinged lid' },
        { ar: 'خلايا بلاستيكية مطابقة \u20661.00 cm (PMMA/PS)\u2069 أحادية الاستخدام', en: 'Matched disposable 1.00 cm PMMA/PS cuvettes (Coomassie stains quartz!)' },
        { ar: 'ماصة دقيقة (\u206650 / 100 µL\u2069) + رؤوس معقمة + كاشف \u2066Coomassie G-250\u2069', en: 'Micropipette (50/100 µL), sterile tips & amber Coomassie G-250 bottle' },
      ],
    },
    missions: [
      {
        id: 'brad-1',
        order: 1,
        guidedTitle: { ar: 'تحضير قياسيات BSA والكاشف والحضانة', en: 'Prepare BSA standards, dye & incubate' },
        realisticTitle: { ar: 'إعداد سلسلة S0–S5 بدقة ومنع التلوث العابر', en: 'Prepare S0–S5 avoiding tip carryover' },
        guidedHint: {
          ar: 'انقل \u2066100 µL\u2069 لكل قياسي برأس جديد، أضف \u20661.50 mL Coomassie\u2069، امزج بلطف وشغّل مؤقت \u20665:00 د\u2069.',
          en: 'Pipette 100 µL per standard with fresh tips, add 1.50 mL Coomassie, mix, and run 5:00 min timer.',
        },
      },
      {
        id: 'brad-2',
        order: 2,
        guidedTitle: { ar: 'التصفير على S0 وبناء منحنى المعايرة', en: 'Zero on S0 & plot calibration curve' },
        realisticTitle: { ar: 'اختيار الطول الموجي وفراغ الكاشف والخلايا المطابقة', en: 'Select peak λ, proper blank & matched cuvettes' },
        guidedHint: {
          ar: 'اضبط \u2066595 nm\u2069، صفّر على \u2066S0\u2069، وتجنب خلية \u20660.50 cm\u2069 أو الخلية المصبوغة.',
          en: 'Dial 595 nm, zero on S0 (not dH₂O), and avoid 0.50 cm narrow or stained cuvettes.',
        },
      },
      {
        id: 'brad-3',
        order: 3,
        guidedTitle: { ar: 'قراءة المجهولين وتخفيف B بنسبة 1:2', en: 'Read unknowns & dilute B 1:2' },
        realisticTitle: { ar: 'معالجة استنزاف الصبغ والحسابات النهائية', en: 'Correct dye depletion & submit report' },
        guidedHint: {
          ar: 'إذا تجاوزت \u2066A₅₉₅ > 0.80\u2069 فخفف \u206650 µL B + 50 µL PBS + 1.50 mL\u2069 كاشف ثم اضرب في \u2066DF = 2\u2069.',
          en: 'If A₅₉₅ > 0.80, dilute 50 µL B + 50 µL PBS + 1.50 mL dye, incubate 5 min, and multiply by DF = 2.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'يرتبط صبغ \u2066Coomassie G-250\u2069 بالبقايا الأساسية في البروتين (\u2066Arg, Lys, His\u2069) فيزيح ذروة الامتصاص من \u2066465 nm\u2069 إلى \u2066595 nm\u2069.',
        en: 'Coomassie G-250 binds basic residues (Arg, Lys, His), shifting peak absorbance from 465 nm (brown) to 595 nm (blue).',
      },
      mechanism: {
        ar: 'لأن الصبغ غير المرتبط يمتص نحو \u2066+0.450 A\u2069 عند \u2066595 nm\u2069 يجب التصفير على \u2066S0\u2069. مثال حسابي: عند \u2066A₅₉₅(1:2) = 0.720\u2069 و\u2066m = 0.800\u2069 و\u2066b = 0.000\u2069 يكون \u2066C_orig = (0.720 / 0.800) × 2 = 1.80 mg/mL\u2069.',
        en: 'Unbound dye absorbs ~0.450 A at 595 nm so zeroing on S0 is mandatory. Worked example: A₅₉₅(1:2) = 0.720, m = 0.800, b = 0.000 → C_orig = (0.720 / 0.800) × 2 = 1.80 mg/mL.',
      },
      equations: [
        {
          formula: 'A₅₉₅ = 0.800 · C  (0.00 ≤ C ≤ 1.00 mg/mL)',
          description: { ar: 'العلاقة الخطية القياسية عند 595 nm وبعد التصفير على S0.', en: 'Linear Bradford calibration relationship at 595 nm after S0 zeroing.' },
        },
        {
          formula: 'C_orig = ((A − b) / m) × DF   (DF = 2 for 1:2)',
          description: { ar: 'معادلة استعادة التركيز الأصلي بعد التخفيف.', en: 'Recovering undiluted protein concentration after dilution.' },
        },
      ],
      acceptanceCriteria: [
        { parameter: { ar: 'خطية المنحنى (R²)', en: 'Curve Linearity (R²)' }, limit: '≥ 0.990' },
        { parameter: { ar: 'دقة التركيز', en: 'Concentration Accuracy' }, limit: '±4.0%' },
        { parameter: { ar: 'الطول الموجي وزمن الحضانة', en: 'λ & Incubation' }, limit: '595 ± 10 nm · 5:00 min' },
      ],
      pitfalls: [
        { ar: 'المنظفات (\u2066SDS\u2069 و\u2066Triton\u2069) تتداخل مع \u2066Coomassie\u2069 — انتقل إلى \u2066BCA\u2069 أو \u2066Lowry\u2069 عند وجودها.', en: 'Detergents (SDS, Triton) interfere strongly with Coomassie — switch to BCA or Lowry.' },
        { ar: 'استجابة \u2066BSA\u2069 قد تختلف عن \u2066IgG\u2069 (انحياز نوع البروتين).', en: 'BSA standard response can differ from IgG (protein-to-protein dye binding bias).' },
        { ar: 'استخدام خلية كوارتز معاد استخدامها يعرّضها للتصبغ الأزرق الدائم؛ تُفضّل \u2066PMMA/PS\u2069.', en: 'Coomassie stains glass/quartz permanently; prefer matched disposable PMMA/PS cuvettes.' },
      ],
    },
  },
  'plasmid-genetic-circuits': {
    labId: 'plasmid-genetic-circuits',
    title: {
      ar: 'الدارات الجينية وتصميم البلازميد',
      en: 'Genetic Circuits & Plasmid Design',
    },
    trackLabel: {
      ar: 'الأحياء التركيبية والهندسة الوراثية',
      en: 'Synthetic Biology & Genetic Engineering',
    },
    standardCode: 'SBOL 3 · iGEM BioBricks · Golden Gate · pMB1 / AmpR',
    overview: {
      objective: {
        ar: 'تجميع بلازميدات دائرية فعّالة (\u2066Hello GFP\u2069، عاكس \u2066NOT\u2069، وبوابة \u2066AND Split-GFP\u2069) والتحقق من استجابتها في خلية \u2066E. coli\u2069 حيّة وعلى أطباق \u2066LB + Amp\u2069 تحت \u2066365 nm UV\u2069.',
        en: 'Assemble functional circular plasmids (Hello GFP, NOT inverter, and Split-GFP AND gate), run live E. coli execution, and verify on LB + Amp under 365 nm UV.',
      },
      importance: {
        ar: 'يمثّل تصميم الدارات الجينية أساس المستشعرات الحيوية والعلاجات الخلوية وإنتاج البروتينات الدوائية.',
        en: 'Genetic circuit design powers modern biosensors, cell therapies, and programmable biomanufacturing.',
      },
      specimenContext: {
        ar: 'المهام الثلاث: \u2066pLac → GFP\u2069، وعاكس \u2066NOT (pLac → TetR | pTet → GFP)\u2069، وبوابة \u2066AND (GFP1-10 + GFP11)\u2069 على وسط \u2066LB + Amp\u2069.',
        en: 'Three missions: pLac → GFP, NOT inverter (pLac → TetR | pTet → GFP), and bipartite AND (GFP1-10 + GFP11) on LB + Amp.',
      },
      keyEquipment: [
        { ar: 'مكتبة أجزاء \u2066SBOL\u2069 القياسية (\u2066Promoter, RBS, CDS, rrnB T1, ori, AmpR/KanR\u2069)', en: 'Standard SBOL DNA Parts Library (Promoter, RBS, CDS, rrnB T1, ori, AmpR/KanR)' },
        { ar: 'إنزيم اللحام \u2066T4 DNA Ligase\u2069 على لوح الثلج لإغلاق شقوق \u20665\'-P / 3\'-OH\u2069', en: 'Ice-block T4 DNA Ligase to seal 5\'-P / 3\'-OH nicks' },
        { ar: 'حاضنة \u206637.0 °C (16 h)\u2069 ومصباح أشعة فوق بنفسجية \u2066365 nm UV\u2069', en: '37.0 °C Incubator (16 h) & 365 nm UV Transilluminator' },
      ],
    },
    missions: [
      {
        id: 'synbio-1',
        order: 1,
        guidedTitle: { ar: 'تجميع البلازميد باتجاه 5\'→3\' ولحامه', en: 'Assemble plasmid (5\'→3\') & ligate' },
        realisticTitle: { ar: 'تركيب الدارة المطابقة للمواصفة دون شقوق', en: 'Build spec-compliant ligated plasmid' },
        guidedHint: {
          ar: 'انقر على أي قطعة لقلبها \u2066180°\u2069 ثم اسحب \u2066T4 DNA Ligase\u2069 فوق الحلقة.',
          en: 'Tap any part to flip 180° then drag T4 DNA Ligase across the ring.',
        },
      },
      {
        id: 'synbio-2',
        order: 2,
        guidedTitle: { ar: 'اختبار الدارة الحيّة بـ IPTG و Arabinose', en: 'Dose live E. coli wells & read RFU' },
        realisticTitle: { ar: 'قياس جدول الحقيقة والتسرّب القاعدي', en: 'Measure truth table & basal leak' },
        guidedHint: {
          ar: 'راقب \u2066RNAP\u2069 والريبوسوم و\u2066TetR\u2069 وتكامل \u2066GFP1-10 + GFP11\u2069 داخل الخلية.',
          en: 'Observe RNAP, ribosomes, TetR padlocks, and Split-GFP assembly.',
        },
      },
      {
        id: 'synbio-3',
        order: 3,
        guidedTitle: { ar: 'الزرع على LB + Amp والفحص بـ 365 nm UV', en: 'Plate on LB + Amp & verify under UV' },
        realisticTitle: { ar: 'التحقق الانتقائي من المستعمرات المتفلورة', en: 'Verify selective fluorescent colonies' },
        guidedHint: {
          ar: 'انقل \u2066100 µL\u2069، افرد ذهاباً وإياباً، احضن \u206616 h\u2069، وشغّل مفتاح \u2066UV ON\u2069.',
          en: 'Dispense 100 µL, spread back-and-forth, incubate 16 h, and flip UV ON.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'ملخص \u2066SBOL\u2069: المحفّز (\u2066┌→\u2069) يبدأ النسخ، و\u2066RBS (∩)\u2069 يربط الريبوسوم للترجمة، والـ \u2066CDS (▸)\u2069 يشفّر البروتين، والمُنهي (\u2066⊤ rrnB T1\u2069) يوقف \u2066RNAP\u2069، و\u2066ori (pMB1)\u2069 يضاعف الحلقة، و\u2066AmpR\u2069 يمنح البقاء على \u2066LB + Amp\u2069.',
        en: 'SBOL cheat-sheet: Promoter (┌→) initiates RNAP, RBS (∩) docks ribosomes, CDS (▸) encodes protein, Terminator (⊤ rrnB T1) halts read-through, ori (pMB1) replicates DNA, and AmpR enables LB + Amp survival.',
      },
      mechanism: {
        ar: 'جداول الحقيقة: في \u2066Hello GFP\u2069 يعطي \u2066(−) ≈ 5% RFU\u2069 و\u2066(+IPTG) ≈ 95%\u2069. في \u2066NOT\u2069 يعطي \u2066(−) ≈ 94%\u2069 و\u2066(+IPTG) ≈ 6%\u2069. في \u2066AND (Split-GFP)\u2069 يضيء \u2066(1,1) ≈ 95%\u2069 فقط وتبقى بقية الحالات \u2066< 5%\u2069.',
        en: 'Truth tables: Hello GFP (− ≈ 5%, +IPTG ≈ 95%). NOT (− ≈ 94%, +IPTG ≈ 6%). AND Split-GFP glows only at (1,1) ≈ 95% while (0,0)/(1,0)/(0,1) stay < 5%.',
      },
      equations: [
        {
          formula: 'NOT: IPTG=0 → 94% RFU (ON) | IPTG=1 → 6% RFU (OFF)',
          description: { ar: 'استجابة العاكس الجيني مع تسرّب قاعدي واقعي.', en: 'Genetic inverter output with realistic analog basal leak.' },
        },
        {
          formula: 'AND: GFP(509 nm) ∝ min(GFP1-10, GFP11)',
          description: { ar: 'التكامل البنيوي لـ Split-GFP يتطلب حضور الشظيتين معاً.', en: 'Bipartite Split-GFP fluorescence requires both fragments simultaneously.' },
        },
      ],
      acceptanceCriteria: [
        { parameter: { ar: 'اتجاه السلسلة واللحام', en: 'Polarity & Ligation' }, limit: "5'→3' • T4 Sealed" },
        { parameter: { ar: 'التسرّب القاعدي (OFF)', en: 'Basal Leak (OFF)' }, limit: '≤ 10% RFU' },
        { parameter: { ar: 'المستعمرات على LB + Amp', en: 'LB + Amp Colonies' }, limit: '50–80 CFU (ligated)' },
      ],
      pitfalls: [
        { ar: 'حذف \u2066rrnB T1\u2069 يسبّب تسريب نسخ (\u2066Read-through\u2069) ويخفض المستعمرات \u2066~55%\u2069.', en: 'Omitting rrnB T1 causes read-through burden and ~55% fewer colonies.' },
        { ar: 'الأصل عالي النسخ \u2066pMB1\u2069 يضاعف الإضاءة لكنه يرفع العبء الأيضي مقارنة بـ \u2066p15A\u2069.', en: 'High-copy pMB1 boosts glow but raises metabolic burden vs low-copy p15A.' },
        { ar: 'وضع الشظيتين خلف \u2066pLac\u2069 واحد ينشئ أوبيروناً عرضياً يُفشل بوابة \u2066AND\u2069 عند \u2066(1,0)\u2069.', en: 'Driving both halves with pLac creates an accidental operon that fails AND at (1,0).' },
      ],
    },
  },
  'tlc-rf-chromatography': {
    labId: 'tlc-rf-chromatography',
    title: {
      ar: 'كروماتوغرافيا الطبقة الرقيقة (TLC) وحساب Rf',
      en: 'Thin-Layer Chromatography (TLC) & Rf Determination',
    },
    trackLabel: {
      ar: 'الكيمياء التحليلية والرقابة الدوائية',
      en: 'Analytical Chemistry & Pharma QC',
    },
    standardCode: 'USP <621> · Ph. Eur. 2.2.27 · Silica Gel 60 F₂₅₄',
    overview: {
      objective: {
        ar: 'تحديد هوية مكوّنات مستخلص أقراص مسكنات الألم والتحقق من حد شائبة حمض الساليسيليك (1%) عبر التنقيط المرافق وحساب Rf.',
        en: 'Identify analgesic tablet/API components and verify the 1% salicylic acid limit via co-spotting on Silica Gel 60 F₂₅₄ and Rf measurement.',
      },
      importance: {
        ar: 'طريقة دستورية سريعة وموثوقة للتحقق الأولي من الهوية والنقاء قبل التوجه لتحليل HPLC الكمي وتجسير مثالي لمختبر تصنيع الأسبرين.',
        en: 'Fast pharmacopeial QC screen for identity and hydrolysis impurities, bridging directly into Aspirin synthesis and HPLC.',
      },
      specimenContext: {
        ar: 'تبدأ التجربة بقناني مرجعية جاهزة ومعتمدة (1.0 mg/mL) لتوفير الوقت؛ مع التنويه بأن وزن المعايير الصلبة يخضع للمعيار A (ميزان HPLC التحليلي + TARE + ملعقة).',
        en: 'Uses certified pre-prepared standard vials (1.0 mg/mL) for brisk ~8 min pacing; solid reference weighing follows Standard A (HPLC analytical balance + TARE + spatula).',
      },
      keyEquipment: [
        { ar: 'صفيحة \u2066Silica Gel 60 F₂₅₄\u2069 (طور ثابت قطبي بمؤشر تألّق قصير الموجة)', en: 'Silica Gel 60 F₂₅₄ plate (polar normal phase with fluorescent indicator)' },
        { ar: 'حجرة تطوير زجاجية بغطاء محكم وورقة ترشيح داخل خزانة الأبخرة', en: 'Sealed glass developing chamber with filter-paper wick inside fume hood' },
        { ar: 'مصباحا \u2066UV 254 / 365 nm\u2069 بدرع وقاية، وحجرة بخار اليود \u2066I₂\u2069', en: 'Shielded UV 254 / 365 nm cabinet & reversible amber I₂ vapor jar' },
      ],
    },
    missions: [
      {
        id: 'tlc-1',
        order: 1,
        guidedTitle: { ar: 'تحضير الطور المتحرك وإشباع الحجرة', en: 'Prepare mobile phase & saturate chamber' },
        realisticTitle: { ar: 'ضبط نسبة 70:28:2 ومنع غمر خط الأساس', en: 'Measure 70:28:2 ratio & prevent submerged origin' },
        guidedHint: {
          ar: 'اسكب \u20667.0 mL EtOAc + 2.8 mL n-Hexane + 0.2 mL AcOH\u2069 ثم ثبّت ورقة الترشيح وأغلق الغطاء.',
          en: 'Pour 7.0 mL EtOAc + 2.8 mL n-Hexane + 0.2 mL AcOH, install wick, and seal lid to 100% vapor.',
        },
      },
      {
        id: 'tlc-2',
        order: 2,
        guidedTitle: { ar: 'رسم خط الرصاص والتنقيط بالأنبوب الشعري', en: 'Draw pencil origin & capillary spotting' },
        realisticTitle: { ar: 'تجنب الحبر واليد العارية والتلوث العابر', en: 'Avoid ink pen, bare hands & carryover' },
        guidedHint: {
          ar: 'ارسم الخط بالرصاص عند \u20661.0–1.5 cm\u2069 وبدّل الأنبوب الشعري لكل قنينة عبر سلة الزجاج.',
          en: 'Draw pencil baseline at 1.0–1.5 cm and discard capillary in the glass waste bin between vials.',
        },
      },
      {
        id: 'tlc-3',
        order: 3,
        guidedTitle: { ar: 'التطوير والكشف وحساب Rf', en: 'Develop, detect & calculate Rf' },
        realisticTitle: { ar: 'إيقاف 80–85%، تعليم الجبهة، والقياس من الصفر الصحيح', en: 'Stop at 80–85%, mark wet front & measure from origin' },
        guidedHint: {
          ar: 'أخرج الصفيحة عند \u206680–85%\u2069، حدّد الجبهة فوراً، أغلق درع \u2066UV\u2069، ثم حاذِ \u20660 mm\u2069 لخط الرصاص.',
          en: 'Lift plate at 80–85%, mark front immediately, close UV shield, and zero the ruler at the origin line.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'في كروماتوغرافيا الطور العادي على \u2066Silica Gel 60 F₂₅₄\u2069 يحتبس الطور الثابت القطبي المركبات الأعلى قطبية أطول (\u2066Caffeine ~0.16 < Paracetamol ~0.34 < Aspirin ~0.56 < Salicylic acid ~0.68\u2069). وجود \u20662% AcOH\u2069 يقمع تأيّن \u2066-COOH\u2069 فيمنع التذيّل. وتبقى قيم \u2066Rf\u2069 تقريبية وتتأثر بالرطوبة ودفعة السيليكا لذا يُعدّ التنقيط المرافق على نفس الصفيحة إلزامياً.',
        en: 'In normal-phase TLC on polar Silica Gel 60 F₂₅₄, more polar analytes retain longer (Caffeine ~0.16 < Paracetamol ~0.34 < Aspirin ~0.56 < Salicylic acid ~0.68; intramolecular H-bonding reduces SA polarity). Trace 2% acetic acid suppresses -COOH tailing. Exact Rf values shift with humidity, temperature & batch, making co-spotting on the same plate mandatory.',
      },
      mechanism: {
        ar: 'تحت \u2066UV 254 nm\u2069 تتألّق خلفية \u2066F₂₅₄\u2069 بالأخضر وتظهر البقع العطرية داكنة (إخماد التألق)، بينما تحت \u2066UV 365 nm\u2069 يتوهج حمض الساليسيليك وحده بالأزرق السماوي الساطع. أما بخار \u2066I₂\u2069 فيصبغ المركبات العضوية وبصمات الأصابع بالبني المصفر بشكل عكوس.',
        en: 'Under UV 254 nm, F₂₅₄ silica glows bright green while conjugated aromatic spots quench dark purple-black. Under UV 365 nm, salicylic acid uniquely fluoresces bright sky-blue. Amber I₂ vapor reversibly stains organic compounds (and bare-hand fingerprint oils) yellow-brown.',
      },
      equations: [
        {
          formula: 'Rf = d_spot / d_front   (0.00 ≤ Rf ≤ 1.00)',
          description: {
            ar: 'معامل الاحتباس لاوحدي ويُقاس دائماً من خط الرصاص بنفس الوحدة.',
            en: 'Unitless retention factor measured from the pencil origin line with matching units.',
          },
        },
        {
          formula: 'C₁ × V₁ = C₂ × V₂   |   1.0% w/v = 10.0 mg/mL',
          description: {
            ar: 'تحضير معيار حد الشائبة 1% (0.10 mg/mL) من محلول أم (10.0 mg/mL): V₁ = 100 µL في 10.0 mL.',
            en: 'Preparing a 1% impurity limit standard (0.10 mg/mL) from 10.0 mg/mL stock: V₁ = 100 µL in 10.0 mL.',
          },
        },
      ],
      acceptanceCriteria: [
        { parameter: { ar: 'نسبة الطور المتحرك', en: 'Mobile Phase Ratio' }, limit: 'EtOAc:Hex:AcOH 70:28:2' },
        { parameter: { ar: 'عمق المذيب وخط الأساس', en: 'Depth vs Origin' }, limit: '0.5–0.7 cm < 1.0–1.5 cm' },
        { parameter: { ar: 'نافذة إيقاف الجبهة', en: 'Front Stop Window' }, limit: '80–85% plate height' },
      ],
      pitfalls: [
        { ar: 'قلم الحبر الجاف ينحلّ في المذيب وتصعد أصباغه مفسدةً الصفيحة — استخدم الرصاص فقط.', en: 'Ballpoint ink dyes elute up every lane — always draw the origin line with graphite pencil.' },
        { ar: 'غمر خط البداية بالمذيب (العمق ≥ الخط) يذيب البقع مباشرة في الحجرة.', en: 'Solvent depth ≥ origin line dissolves spots directly into the pool instead of separating them.' },
        { ar: 'إعادة استخدام أنبوب شعري ملوث ينتج بقعاً شبحية مضللة؛ واللمس باليد يظهر في بخار \u2066I₂\u2069.', en: 'Reusing dirty capillaries adds ghost bands; bare-hand oils stain in I₂ vapor.' },
        { ar: 'تشغيل \u2066UV\u2069 دون درع حماية خطر على العين، ومحاذاة \u20660 mm\u2069 لحافة الصفيحة تشوّه قيمة \u2066Rf\u2069.', en: 'Unshielded UV risks eye injury, and aligning ruler 0 mm to the plate edge adds a systematic offset error.' },
        { ar: 'ترك الجبهة تصل إلى \u2066100%\u2069 أو التأخر في تعليمها بالرصاص يجعل قياس \u2066d_front\u2069 غير صالح.', en: 'Running solvent off the top (100%) or letting the wet front evaporate invalidates d_front and Rf.' },
      ],
    },
  },
  'aspirin-synthesis-lab': {
    labId: 'aspirin-synthesis-lab',
    title: {
      ar: 'تخليق الأسبرين وإعادة التبلور ونقطة الانصهار',
      en: 'Aspirin Synthesis, Recrystallization & Melting Point',
    },
    trackLabel: {
      ar: 'الكيمياء العضوية والرقابة الدوائية',
      en: 'Organic Synthesis & Pharma QC',
    },
    standardCode: 'Organic Synthesis · FeCl₃ Test · M.P. 135–136 °C',
    overview: {
      objective: {
        ar: 'تحضير حمض أسيتيل الساليسيليك (الأسبرين) بأستلة حمض الساليسيليك بانهيدريد الأسيتيك، إعادة تبلوره، حساب المردود المئوي، والتحقق من نقاوته عبر اختبار FeCl₃ ونقطة الانصهار الشعرية.',
        en: 'Synthesize acetylsalicylic acid (Aspirin) via acid-catalyzed acetylation, recrystallize from EtOH/water, quantify % yield, and verify purity by FeCl₃ and capillary melting point.',
      },
      importance: {
        ar: 'تطبيق عملي متكامل يربط القياس الستوكيومتري والكاشف المحدّ بفصل البلورات والتحليل النوعي والفيزيائي للنقاوة، ويجسّر مباشرةً إلى فحص الشوائب بمختبر #10 TLC (كشف حمض الساليسيليك غير المتفاعل عند UV 365 nm).',
        en: 'End-to-end QC synthesis bridging stoichiometry, crystallization purity, FeCl₃ phenolic screening, and melting-point depression — directly linking to Lab #10 TLC (Salicylic acid impurity detection under UV 365 nm).',
      },
      specimenContext: {
        ar: 'يطبّق المختبر المعيار A (الميزان التحليلي مع زر TARE وملعقة دقيقة) لوزن حمض الساليسيليك في المرحلة 1 والأسبرين الجاف في المرحلة 4، والمعيار B (إمالة وسكب المذيبات وأقراص الحرارة الدوّارة) في جميع مراحل التفاعل والتسخين.',
        en: 'Enforces Standard A (HPLC analytical balance with explicit TARE & fine spatula) for both Stage 1 Salicylic acid and Stage 4 dried Aspirin, plus Standard B (continuous tilt-and-pour bottles & anodized rotary temp dials).',
      },
      keyEquipment: [
        { ar: 'ميزان تحليلي بواقي هواء وزر \u2066TARE\u2069 وملعقة ستانلس (\u2066Standard A\u2069)', en: 'Draft-shield analytical balance with TARE & spatula (Standard A)' },
        { ar: 'حمّام مائي وقرص حرارة دوّار + قمع \u2066Büchner\u2069 ودورق تفريغ', en: 'Water bath with rotary temp dial + Büchner funnel & vacuum flask' },
        { ar: 'أنابيب اختبار \u20661% FeCl₃\u2069 ومجهر نقطة الانصهار الشعرية', en: '1% FeCl₃ test tubes & capillary melting-point apparatus' },
      ],
    },
    missions: [
      {
        id: 'asa-1',
        order: 1,
        guidedTitle: { ar: 'الأستلة: الوزن التحليلي والمزج والتسخين', en: 'Acetylation: Weigh, Pour & Heat' },
        realisticTitle: { ar: 'تطبيق TARE وقياس انهيدريد الأسيتيك وحفّاز H₃PO₄', en: 'Apply TARE, AA volume, H₃PO₄ catalyst & bath temp' },
        guidedHint: {
          ar: 'اضغط \u2066TARE\u2069 قبل وزن \u2066Salicylic acid\u2069، اسكب \u20665.0 mL AA\u2069 ثم \u20665 drops 85% H₃PO₄\u2069 واضبط الحمّام على \u206675–85 °C\u2069.',
          en: 'Press TARE before weighing Salicylic acid, pour 5.0 mL AA + 5 drops 85% H₃PO₄, and set water bath to 75–85 °C.',
        },
      },
      {
        id: 'asa-2',
        order: 2,
        guidedTitle: { ar: 'الإخماد المثلج والترشيح التفريغي', en: 'Ice Quench & Büchner Filtration' },
        realisticTitle: { ar: 'تبريد متدرج، ترطيب الورقة، وغسل بماء مثلج', en: 'Quench carefully, wet paper, wash ice-cold & prevent suck-back' },
        guidedHint: {
          ar: 'رطّب ورقة الترشيح قبل التفريغ، اغسل بـ \u2066ICE DI (0–4 °C)\u2069 لا بالماء الساخن، وفُكّ الصمام قبل إيقاف المضخة.',
          en: 'Pre-wet filter paper before vacuum, rinse with ICE DI (0–4 °C) — never hot water — and vent before pump-off.',
        },
      },
      {
        id: 'asa-3',
        order: 3,
        guidedTitle: { ar: 'إعادة التبلور بـ 95% EtOH / الماء الدافئ', en: 'Recrystallization (95% EtOH / Warm DI)' },
        realisticTitle: { ar: 'أقل كمية إيثانول دافئ ثم تبريد بطيء فالثلج', en: 'Minimum hot EtOH, slow room cooling before ice bath' },
        guidedHint: {
          ar: 'أضف أقل حجم كافٍ من \u206695% EtOH\u2069 وأضف ماءً دافئاً برفق؛ لا تبرّد بالثلج فجأة لتجنّب حبس الشوائب.',
          en: 'Use minimum 95% EtOH + warm DI anti-solvent; cool slowly at room temperature before placing in ice.',
        },
      },
      {
        id: 'asa-4',
        order: 4,
        guidedTitle: { ar: 'التجفيف، حساب % المردود، واختبار FeCl₃', en: 'Drying, % Yield & FeCl₃ Purity Test' },
        realisticTitle: { ar: 'منع المردود الكاذب >100% وكشف الفينول غير المتفاعل', en: 'Avoid wet >100% yield & detect residual phenol' },
        guidedHint: {
          ar: 'جفّف البلورات جيداً عند \u206650–60 °C\u2069 قبل وزنها؛ اللون الأصفر الباهت مع \u2066FeCl₃\u2069 يؤكد غياب الفينول الحر.',
          en: 'Dry thoroughly at 50–60 °C before weighing; pale yellow FeCl₃ confirms low free phenolic impurity.',
        },
      },
      {
        id: 'asa-5',
        order: 5,
        guidedTitle: { ar: 'نقطة الانصهار الشعرية والحكم النهائي', en: 'Capillary Melting Point & Verdict' },
        realisticTitle: { ar: 'تعبئة 2–3 mm ومعدل تسخين بطيء ≤2 °C/min', en: 'Pack 2–3 mm & ramp slowly ≤2 °C/min' },
        guidedHint: {
          ar: 'اضبط معدل التسخين عند \u20661–2 °C/min\u2069 قرب الانصهار؛ الأسبرين النقي ينصهر حادّاً عند \u2066135–136 °C\u2069.',
          en: 'Keep ramp rate at 1–2 °C/min near melt; pure Aspirin melts sharply at 135–136 °C.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'تُجرى أستلة مجموعة الفينول في حمض الساليسيليك (\u2066-OH\u2069) باستخدام انهيدريد الأسيتيك بوجود حفّاز حمضي (\u206685% H₃PO₄\u2069) بدل حمض الخليك لأن الانهيدريد أكثر تفاعلاً ويجعل التفاعل غير عكوس عملياً دون تكوين ماء يُحلّل الإستر. أما إعادة التبلور فتستفيد من انخفاض قطبية الأسبرين وذائبيته العالية في الإيثانول الدافئ وقليلتها في الماء المثلج.',
        en: 'Phenolic acetylation of salicylic acid uses acetic anhydride (with 85% H₃PO₄ acid catalyst) instead of acetic acid because the anhydride is far more electrophilic and drives the reaction irreversibly without liberating water that hydrolyzes the ester. Recrystallization exploits solubility difference: soluble in warm 95% EtOH, sparingly soluble in ice-cold water (unlike polar impurities).',
      },
      mechanism: {
        ar: 'في اختبار \u20661% w/v FeCl₃\u2069، يرتبط أيون \u2066Fe³⁺\u2069 بمجموعة الفينول الحرّة (\u2066-OH\u2069) في حمض الساليسيليك غير المتفاعل معطياً معقداً بنفسجياً داكناً (\u2066#581C87\u2069)، بينما تحجب مجموعة الأسيتيل في الأسبرين النقي الفينول فيبقى اللون أصفر باهتاً (\u2066#EAB308\u2069). وجود شوائب أو رطوبة يخفض بداية الانصهار (\u2066T_onset\u2069) ويوسّع المدى (\u2066ΔT > 3 °C\u2069)؛ ويمكن تأكيد الشوائب بتتبع بقعة الساليسيليك المتألقة بالأزرق عند \u2066UV 365 nm\u2069 في مختبر \u2066#10 TLC\u2069.',
        en: 'In the 1% w/v FeCl₃ test, Fe³⁺ complexes free phenolic -OH on unreacted salicylic acid to yield deep violet (#581C87); esterified pure Aspirin lacks free phenol and stays pale yellow (#EAB308). Impurities or trapped moisture depress melting onset and broaden ΔT (>3 °C). Confirm residual salicylic acid directly with Lab #10 TLC (blue fluorescence under UV 365 nm).',
      },
      equations: [
        {
          formula: 'C₇H₆O₃ (SA) + C₄H₆O₃ (AA) →[H₃PO₄, Δ] C₉H₈O₄ (ASA) + CH₃COOH',
          description: {
            ar: 'معادلة الأستلة المتوازنة بنسبة مولية 1:1 (عادةً يُضاف AA بزيادة ~3× لضمان تحوّل SA كاملاً).',
            en: 'Balanced 1:1 acetylation reaction (AA is added ~3× excess so SA is the limiting reagent).',
          },
        },
        {
          formula: 'm_theo = (m_SA / 138.12) × 180.16   |   % Yield = (m_dry / m_theo) × 100',
          description: {
            ar: 'حساب المردود النظري والمردود المئوي انطلاقاً من كتلة الكاشف المحدّ وكتلة البلورات الجافة تماماً.',
            en: 'Theoretical and percentage yield from limiting SA mass and fully dried recrystallized product mass.',
          },
        },
        {
          formula: '% w/v = (g FeCl₃ / mL solution) × 100',
          description: {
            ar: 'تحضير كاشف 1.0% w/v FeCl₃ (1.00 g لا مائي / 100 mL أو 1.67 g سداسي الهيدرات حسب قاعدة SOP).',
            en: '1.0% w/v FeCl₃ reagent prep (1.00 g anhydrous / 100 mL, or 1.67 g hexahydrate if matched to anhydrous basis).',
          },
        },
      ],
      acceptanceCriteria: [
        { parameter: { ar: 'حرارة الحمّام المائي', en: 'Water Bath Temp' }, limit: '75–85 °C (15 min)' },
        { parameter: { ar: 'اختبار نقاوة 1% FeCl₃', en: '1% FeCl₃ Test' }, limit: 'Pale yellow (no violet)' },
        { parameter: { ar: 'نقطة الانصهار (الأسبرين النقي)', en: 'Pure Aspirin M.P.' }, limit: '135–136 °C (ΔT ≤ 2 °C)' },
      ],
      pitfalls: [
        { ar: 'نسيان زر \u2066TARE\u2069 قبل الوزن يضيف كتلة قارب الوزن ويُخطئ حساب المردود المئوي.', en: 'Skipping TARE includes weigh-boat mass and systematically distorts % yield.' },
        { ar: 'نسيان قطرات حفّاز \u206685% H₃PO₄\u2069 أو التبريد تحت \u206665 °C\u2069 يبقي جزءاً كبيراً من \u2066SA\u2069 غير متفاعل (بنفسجي داكن مع \u2066FeCl₃\u2069).', en: 'Missing 85% H₃PO₄ catalyst or bath <65 °C leaves unreacted SA (deep violet FeCl₃).' },
        { ar: 'زيادة الماء أثناء التسخين (>90 °C) تحلّل الأسبرين مائياً إلى حمض الساليسيليك من جديد.', en: 'Excess heat (>90 °C) or premature water causes ester hydrolysis back to SA.' },
        { ar: 'عدم ترطيب ورقة الترشيح يسرّب البلورات، والغسل بماء ساخن يذيب الأسبرين ويهدر المردود، وإغلاق المضخة قبل فكّ التفريغ يسبب ارتداد الماء (Suck-back).', en: 'Dry filter paper leaks crystals, hot-water washing destroys yield, and shutting vacuum off before venting causes suck-back.' },
        { ar: 'زيادة الإيثانول (\u206695% EtOH\u2069) تمنع تبلور الأسبرين، والصدمة الثلجية المباشرة تحبس الشوائب داخل البلورات.', en: 'Excess 95% EtOH keeps Aspirin dissolved; shock-chilling traps impurities via occlusion.' },
        { ar: 'وزن البلورات الرطبة يعطي مردوداً كاذباً \u2066>100%\u2069 وانخفاضاً حادّاً في \u2066M.P.\u2069؛ والتسخين السريع (\u2066>5 °C/min\u2069) يضيف تأخراً حرارياً وهمياً في قراءة الانصهار.', en: 'Weighing damp crystals yields a false >100% yield and depressed M.P.; ramping >5 °C/min causes thermal lag error.' },
      ],
    },
  },
  'enzyme-engineering-lab': {
    labId: 'enzyme-engineering-lab',
    title: {
      ar: 'هندسة الإنزيمات والاستخلاص الاقتصادي والحركية',
      en: 'Enzyme Engineering, Frugal Extraction & Kinetics',
    },
    trackLabel: {
      ar: 'التقانة الحيوية والكيمياء الحيوية',
      en: 'Biotech & Enzyme Kinetics',
    },
    standardCode: 'EC 1.11.1.6 · 3.2.1.1 · 3.4.22.32 · 3.2.1.26 · 1.10.3.1 · 3.1.1.3 · 1.13.11.12 · 4.4.1.4 · #46',
    overview: {
      objective: {
        ar: 'استخلاص 8 إنزيمات نقية + مستخلص حمضيات تطبيقي متعدد الإنزيمات على البارد ومقايستها ضد شاهد مغلي وشاهد سالب، ثم دراسة حركية Michaelis–Menten وLineweaver–Burk وتشخيص العيّنات المجهولة.',
        en: 'Extract 8 pure enzymes plus a multi-enzyme citrus cleaner extract on ice, assay Fresh vs. Boiled vs. Blank controls, quantify U/mL & U/mg, analyze Michaelis–Menten / Lineweaver–Burk kinetics, and diagnose unknown extracts.',
      },
      importance: {
        ar: 'يربط هذا المختبر بين البنية الجزيئية للموقع الفعّال، وأصول الاستخلاص البارد للحفاظ على الفعالية، والتطبيقات الصناعية مثل معالجة البيروكسيد، تحليل النشاء، المنظّفات الحيوية، مضادات التسمّر، وإنتاج السكر المحوّل.',
        en: 'Connects active-site catalysis and cold-chain extraction directly to peroxide remediation, starch hydrolysis, anti-browning, lipid wastewater, aroma volatiles, bio-preservation, and invert-sugar production.',
      },
      specimenContext: {
        ar: 'تطبّق المرحلة 2 المعيار A (ميزان HPLC التحليلي مع TARE وملعقة دقيقة) لوزن الأملاح والعيّنة الخام، والمعيار B (MagneticStirrerBeaker مع قرص RPM الدوّار والدوامة المخروطية وقطب pH يساراً) لتحضير المنظّم البارد ومعايرة pH.',
        en: 'Stage 2 enforces Standard A (HPLC analytical balance + explicit TARE) for buffer salts and raw samples, plus Standard B (verbatim MagneticStirrerBeaker with rotary RPM knob, conical vortex & left-center pH electrode).',
      },
      keyEquipment: [
        { ar: 'ميزان تحليلي بواقي هواء وزر TARE (Standard A)', en: 'Draft-shield analytical balance with TARE (Standard A)' },
        { ar: 'محرك مغناطيسي رقمي + كأس BORO 3.3 + دوامة مخروطية (Standard B)', en: 'Digital magnetic stirrer + BORO 3.3 beaker + conical vortex (Standard B)' },
        { ar: 'حمّام ثلجي (0–4 °C) وأنابيب مقايسة ومنحنيات حركية', en: 'Ice bath (0–4 °C), colorimetric/UV assay tubes & dual kinetics plots' },
      ],
    },
    missions: [
      {
        id: 'enz-1',
        order: 1,
        guidedTitle: { ar: 'البنية والموقع الفعّال', en: 'Active-Site Structure' },
        realisticTitle: { ar: 'التلاؤم المستحث وأثر التمسّخ الحراري وpH', en: 'Induced fit & heat/pH unfolding' },
        guidedHint: {
          ar: 'اسحب الركيزة نحو الجيب التحفيزي وقارن بين الحالة الطبيعية والحرارة المفرطة وخلل pH.',
          en: 'Drag the substrate into the pocket and toggle Native vs. Heat vs. Extreme pH.',
        },
      },
      {
        id: 'enz-2',
        order: 2,
        guidedTitle: { ar: 'الاستخلاص الاقتصادي البارد', en: 'Frugal Cold Extraction' },
        realisticTitle: { ar: 'تطبيق TARE والسكب البارد والتحريك ومعايرة pH', en: 'TARE, cold buffer stir, pH tuning & filtration' },
        guidedHint: {
          ar: 'اضغط TARE قبل الوزن، اسكب المنظّم، حرّك بالدوامة المخروطية واضبط pH، وحافظ على الحمّام الثلجي (0–4 °C).',
          en: 'Press TARE, pour buffer, stir with conical vortex, adjust pH, keep on ice (0–4 °C), and filter.',
        },
      },
      {
        id: 'enz-3',
        order: 3,
        guidedTitle: { ar: 'المقايسة الثلاثية والتشخيص', en: '3-Tube Assay / Mystery' },
        realisticTitle: { ar: 'طازج مقابل مغلي مقابل شاهد سالب', en: 'Fresh vs. Boiled vs. Blank proof' },
        guidedHint: {
          ar: 'شغّل الأنابيب الثلاثة أو افحص العيّنة المجهولة (U) عبر أنابيب الركائز الثمانية لتحديد الإنزيم والخلل.',
          en: 'Run all 3 control tubes or screen unknown extract U across the 8 pure-enzyme substrate tubes.',
        },
      },
      {
        id: 'enz-4',
        order: 4,
        guidedTitle: { ar: 'الحركية والتثبيط (#46)', en: 'Kinetics & Inhibition (#46)' },
        realisticTitle: { ar: 'Michaelis–Menten و Lineweaver–Burk', en: 'Estimate Km & Vmax under inhibition' },
        guidedHint: {
          ar: 'قارن تقاطع التثبيط التنافسي على محور y (ثبات Vmax) وغير التنافسي على محور x (ثبات Km).',
          en: 'Contrast competitive (y-intercept same, Vmax unchanged) vs. non-competitive (x-intercept same, Km unchanged).',
        },
      },
      {
        id: 'enz-5',
        order: 5,
        guidedTitle: { ar: 'التقرير والتطبيق الصناعي', en: 'Report & Application' },
        realisticTitle: { ar: 'U/mL و U/mg وتشريح الأخطاء', en: 'Specific activity & error autopsy' },
        guidedHint: {
          ar: 'اربط الإنزيم بتطبيقه الحيوي وراجع جسر الواقع المخبري بعد الاعتماد.',
          en: 'Match the biotechnological application and review the Reality Bridge post-submit.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'تعمل الإنزيمات عبر خفض طاقة التنشيط داخل جيب تحفيزي ثلاثي الأبعاد يعتمد على التلاؤم المستحث (Induced Fit). تشمل الحزمة الموسّعة 8 إنزيمات نقية (Catalase، Amylase [البطاطا أو جل الألوفيرا]، Bromelain، Invertase، PPO، Lipase، LOX، Alliinase) إضافةً إلى مستخلص قشور الحمضيات التطبيقي متعدد الإنزيمات (citrus_cleaner — ليس إنزيماً نقياً منفرداً).',
        en: 'Enzymes lower activation energy via 3D active-site induced fit. The expanded suite covers 8 pure enzymes (Catalase, Amylase [potato or Aloe vera gel], Bromelain, Invertase, PPO, Lipase, LOX, Alliinase) plus a multi-enzyme fermented orange-peel extract (citrus_cleaner — not a pure single enzyme).',
      },
      mechanism: {
        ar: 'المثبّط التنافسي ينافس الركيزة على الموقع الفعّال فيرفع Km الظاهري بينما يبقى Vmax ثابتاً (تتقاطع الخطوط على محور y في Lineweaver–Burk). أما المثبّط غير التنافسي فيرتبط بموقع مختلف فيخفض Vmax الظاهري بينما يبقى Km ثابتاً (تتقاطع الخطوط على محور x).',
        en: 'Competitive inhibitors compete at the active site, raising apparent Km while leaving Vmax unchanged (intersecting on the y-axis in Lineweaver–Burk). Non-competitive inhibitors lower Vmax while keeping Km unchanged (intersecting on the x-axis).',
      },
      equations: [
        {
          formula: 'm (g) = C (mol/L) × MW (g/mol) × V (L)   |   C₁V₁ = C₂V₂',
          description: {
            ar: 'تحضير 100 mL من منظّم فوسفات 0.05 M (MW = 136.09) يحتاج 0.680 g من KH₂PO₄.',
            en: '100 mL of 0.05 M phosphate buffer (MW 136.09 g/mol) requires 0.680 g KH₂PO₄.',
          },
        },
        {
          formula: 'Activity (U/mL) = (µmol/min) ÷ V_enz (mL) × DF   |   SA (U/mg) = Activity ÷ Protein (mg/mL)',
          description: {
            ar: 'مثال: 0.10 mL إنزيم (DF = 10) ينتج 0.40 µmol خلال 2.0 min مع بروتين 2.0 mg/mL ← 20.0 U/mL و 10.0 U/mg.',
            en: 'Example: 0.10 mL enzyme (DF = 10) forming 0.40 µmol in 2.0 min with 2.0 mg/mL protein → 20.0 U/mL & 10.0 U/mg.',
          },
        },
        {
          formula: 'Lipase U/mL = ((V_NaOH × N × 1000) / (t × V_enz)) × DF',
          description: {
            ar: 'مثال: 1.20 mL × 0.010 N × 1000 ÷ (10.0 × 1.00) × 5 = 6.00 U/mL.',
            en: 'Example: 1.20 mL × 0.010 N × 1000 / (10.0 × 1.00) × 5 = 6.00 U/mL.',
          },
        },
        {
          formula: 'Rate = ((ΔA/min × V_L) / (ε × l)) × 10⁶   |   % Inh = ((R_ctrl − R_inh) / R_ctrl) × 100',
          description: {
            ar: 'مثال LOX: ΔA₂₃₄ = 0.050 في 0.003 L (ε = 25,000) ← 0.006 µmol/min؛ وتثبيط 20 → 5 يساوي 75.0%.',
            en: 'LOX example: ΔA₂₃₄ = 0.050 in 0.003 L (ε = 25,000) → 0.006 µmol/min; 20 → 5 rate drop = 75.0% inhibition.',
          },
        },
        {
          formula: 'v = (Vmax · [S]) / (Km + [S])   |   1/v = (Km / Vmax)·(1/[S]) + 1/Vmax',
          description: {
            ar: 'عند [S] = Km = 5.0 mM و Vmax = 100 U/mL تكون السرعة v = 50.0 U/mL (نصف Vmax تماماً).',
            en: 'At [S] = Km = 5.0 mM and Vmax = 100 U/mL, v = 50.0 U/mL (exactly Vmax / 2).',
          },
        },
      ],
      acceptanceCriteria: [
        { parameter: { ar: 'درجة حرارة الاستخلاص البارد', en: 'Cold Extraction Temp' }, limit: '0–4 °C (Ice bath)' },
        { parameter: { ar: 'الشاهد المغلي للإنزيمات النقية', en: 'Boiled Control (Pure Enzymes)' }, limit: '≤ 2% residual signal' },
        { parameter: { ar: 'دقة تقدير Km و Vmax', en: 'Km / Vmax Estimate' }, limit: '±20% of apparent value' },
      ],
      pitfalls: [
        { ar: 'تخطّي ضغط زر TARE يضيف كتلة قارب الوزن (1.245 g) للقياس.', en: 'Skipping TARE adds the 1.245 g weigh-boat offset.' },
        { ar: 'الاستخلاص بدرجة حرارة دافئة أو إغفال الحمّام الثلجي يتلف البنية الثلاثية ويُفقد الفعالية.', en: 'Warm extraction or skipping the ice bath partially/fully denatures the extract.' },
        { ar: 'عدم هرس الثوم يُبقي Alliinase مفصولاً عن الركيزة فيستمر تخمّر الخميرة (انتفاخ البالون).', en: 'Leaving garlic intact separates Alliinase from alliin so yeast keeps inflating the CO₂ balloon.' },
        { ar: 'وصف مستخلص الحمضيات (citrus_cleaner) كإنزيم نقي خطأ علمي؛ الغلي يُبقي إزالة جزئية (~48%) بسبب الأحماض والـ D-limonene.', en: 'Labeling citrus_cleaner as a single pure enzyme is inaccurate; boiling leaves ~48% clearing from acids & D-limonene.' },
        { ar: 'نسيان عامل التخفيف DF أو تحويل mL إلى L يُخطئ حسابات U/mL والكتلة بمضاعفات 10–1000×.', en: 'Omitting DF or mL → L introduces 10×–1000× calculation errors.' },
        { ar: 'عكس تأثير المثبّط التنافسي وغير التنافسي على Km و Vmax.', en: 'Swapping competitive vs. non-competitive shifts on Km and Vmax.' },
      ],
    },
  },
  'distillation-lle': {
    labId: 'distillation-lle',
    title: {
      ar: 'التقطير التجزيئي والاستخلاص السائل-السائل',
      en: 'Fractional Distillation & Liquid-Liquid Extraction (#12)',
    },
    trackLabel: {
      ar: 'الكيمياء العضوية والتحليلية',
      en: 'Organic & Analytical Chemistry',
    },
    standardCode: 'Vigreux Column · Raoult Law · Azeotrope ~95.6% w/w · Acid-Base LLE · K_D',
    overview: {
      objective: {
        ar: 'تركيب منظومة التقطير التجزيئي لفصل الإيثانول عن الماء بحد أزيوتروب ~95.6% w/w عند 1 atm، ثم استخلاص حمض البنزويك (pKa ≈ 4.2) بالتوازن الحمضي-القاعدي بين الطور العضوي (EtOAc أو CH₂Cl₂) والطور المائي (5.0% w/v NaHCO₃).',
        en: 'Assemble fractional distillation to separate ethanol/water up to the ~95.6% w/w azeotrope (1 atm), then isolate benzoic acid (pKa ≈ 4.2) via acid-base LLE between organic solvent (EtOAc or CH₂Cl₂) and 5.0% w/v NaHCO₃.',
      },
      importance: {
        ar: 'أهم تقنيتي فصل وتنقية في الكيمياء العضوية والدوائية لتجزئة السوائل المتطايرة واستعادة الأحماض العضوية بكفاءة عالية دون إتلاف المردود.',
        en: 'Two foundational organic & pharmaceutical purification techniques for separating volatile liquids and recovering ionizable solids cleanly.',
      },
      specimenContext: {
        ar: 'دورق 100 mL يحوي 50 mL خليط إيثانول/ماء، ثم خليط حمض البنزويك داخل مذيب عضوي يتبدّل عشوائياً في وضع الامتحان بين EtOAc (0.90 g/mL) و CH₂Cl₂ (1.33 g/mL).',
        en: '50 mL ethanol/water feed in a 100 mL RBF, followed by benzoic acid dissolved in EtOAc (0.90 g/mL) or randomized CH₂Cl₂ (1.33 g/mL) in Exam Mode.',
      },
      keyEquipment: [
        { ar: 'عمود Vigreux ومكثف ليبيج وترمومتر ووشاح تسخين دوّار', en: 'Vigreux column, Liebig condenser, thermometer & rotary mantle' },
        { ar: 'قمع فصل زجاجي بصنبور PTFE ومقياس ضغط CO₂', en: 'Pear-shaped separatory funnel, PTFE stopcock & CO₂ gauge' },
        { ar: 'محرك مغناطيسي (Standard B) وميزان تحليلي TARE (Standard A)', en: 'MagneticStirrerBeaker (Standard B) & HPLC balance TARE (Standard A)' },
      ],
    },
    missions: [
      {
        id: 'dl-1',
        order: 1,
        guidedTitle: { ar: 'تركيب منظومة التقطير', en: 'Apparatus Setup' },
        realisticTitle: { ar: 'الأحجار، العمود، الترمومتر والخراطيم', en: 'Chips, column, bulb & water hoses' },
        guidedHint: {
          ar: 'أضف أحجار الغليان، حاذِ البصيلة مع الذراع الجانبي، وصّل IN أسفل وOUT أعلى، وأبقِ التنفيس مفتوحاً.',
          en: 'Add boiling chips, align bulb with side-arm lower edge, connect IN bottom / OUT top, keep vent open.',
        },
      },
      {
        id: 'dl-2',
        order: 2,
        guidedTitle: { ar: 'التشغيل ومنحنى التقطير', en: 'Live Distillation Curve' },
        realisticTitle: { ar: 'فصل الأجزاء وتجنّب الجفاف', en: 'Swap cuts & stop before dryness' },
        guidedHint: {
          ar: 'ارفع قرص الوشاح الحراري، بدّل قوارير الاستقبال، وتوقف قبل أن يهبط المتبقي عن 5 mL.',
          en: 'Turn rotary mantle dial, swap receiving flasks, and stop above 10% (5 mL) heel.',
        },
      },
      {
        id: 'dl-3',
        order: 3,
        guidedTitle: { ar: 'الاستخلاص في قمع الفصل', en: 'Separatory Funnel LLE' },
        realisticTitle: { ar: 'تنفيس CO₂ والمستحلب وقطرة الماء', en: 'CO₂ vent, brine & water-drop test' },
        guidedHint: {
          ar: 'أغلق الصنبور، اسكب العضوي ثم NaHCO₃، نفّس قبل 3 رجّات، واكسر أي مستحلب بـ Brine.',
          en: 'Close stopcock, pour organic + NaHCO₃, vent before 3 shakes, and break emulsions with brine.',
        },
      },
      {
        id: 'dl-4',
        order: 4,
        guidedTitle: { ar: 'التحميض والتجفيف والوزن', en: 'Acidify, Dry & Weigh' },
        realisticTitle: { ar: 'HCl 2.0 M و Na₂SO₄ و TARE', en: 'pH ≤ 2.5 & Standard A TARE' },
        guidedHint: {
          ar: 'أذبّل pH حتى ≤ 2.5 لترسيب حمض البنزويك ثم زن Na₂SO₄ والصلب المجفّف بعد ضغط TARE.',
          en: 'Lower pH ≤ 2.5 to precipitate crystals, then TARE and weigh Na₂SO₄ and dried solid.',
        },
      },
      {
        id: 'dl-5',
        order: 5,
        guidedTitle: { ar: 'الحساب والتقرير النهائي', en: 'Calculations & Report' },
        realisticTitle: { ar: '% Recovery و q_n والأزيوتروب', en: 'Recovery, partition law & azeotrope' },
        guidedHint: {
          ar: 'طبّق معادلة التجزئة K_D ونسبة الاسترداد وحدد الطبقة المائية ثم اعتمد التقرير.',
          en: 'Apply K_D partition law, % Recovery, and aqueous layer position, then submit.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'يعتمد التقطير التجزيئي على دورات تبخّر وتكثيف متكررة داخل عمود Vigreux وفق قانون راؤول لإغناء البخار بالمركّب الأكثر تطايراً (الإيثانول 78.4 °C) حتى حد الأزيوتروب (~95.6% w/w). أما الاستخلاص الحمضي-القاعدي فيحوّل حمض البنزويك المتعادل إلى أيون البنزوات الذائب في الماء بواسطة NaHCO₃ (pH ~8.3)، ثم يعيد ترسيبه عند التحميض تحت pKa (4.2).',
        en: 'Fractional distillation uses repeated vaporization–condensation plates in a Vigreux column per Raoult’s Law, enriching ethanol (78.4 °C) up to the ~95.6% w/w azeotrope. Acid-base LLE deprotonates benzoic acid (pKa ≈ 4.2) with NaHCO₃ into aqueous benzoate, then re-precipitates crystals when acidified below pKa.',
      },
      mechanism: {
        ar: 'الاستخلاص المتعدد بأجزاء أصغر من المذيب أكثر كفاءة من استخلاص مفرد بنفس الحجم الكلي لأن المتبقي يتناقص أسياً: q_n = q₀ [V_aq / (V_aq + K_D·V_org)]^n.',
        en: 'Multiple smaller extractions outperform one large extraction of equal total volume because residual solute decays geometrically: q_n = q₀ [V_aq / (V_aq + K_D·V_org)]^n.',
      },
      equations: [
        {
          formula: 'q_n = q₀ × [ V_aq / (V_aq + K_D × V_org_step) ]^n',
          description: {
            ar: 'مثال قياسي عام: q₀ = 10 g, V_aq = 100 mL, K_D = 4.0 → 1×100 mL تترك 2.00 g (80.0%) مقابل 2×50 mL تترك 1.11 g (88.9%).',
            en: 'Generic example: q₀ = 10 g, V_aq = 100 mL, K_D = 4.0 → 1×100 mL leaves 2.00 g (80.0%) vs 2×50 mL leaves 1.11 g (88.9%).',
          },
        },
        {
          formula: '% w/v mass (g) = (% × V_mL) / 100   |   % Recovery = (m_rec / m_init) × 100',
          description: {
            ar: 'مثال: 5.0% w/v في 200 mL = 10.0 g؛ استرداد 2.15 g من 2.50 g = 86.0%.',
            en: 'Example: 5.0% w/v in 200 mL = 10.0 g; recovering 2.15 g of 2.50 g = 86.0%.',
          },
        },
        {
          formula: 'P_total = x_A·P_A° + x_B·P_B°   |   y_A = (x_A·P_A°) / P_total',
          description: {
            ar: 'مثال راؤول: x_A = 0.50, P_A° = 600, P_B° = 200 mmHg → P_total = 400 mmHg, y_A = 0.75.',
            en: 'Raoult example: x_A = 0.50, P_A° = 600, P_B° = 200 mmHg → P_total = 400 mmHg, y_A = 0.75.',
          },
        },
      ],
      acceptanceCriteria: [
        { parameter: { ar: 'موضع بصيلة الترمومتر', en: 'Thermometer Bulb' }, limit: '±4 mm vs side-arm lower edge' },
        { parameter: { ar: 'اتجاه ماء المكثف', en: 'Condenser Water Flow' }, limit: 'IN bottom → OUT top' },
        { parameter: { ar: 'تحميض طبقة البنزوات', en: 'Acidification Target' }, limit: 'pH ≤ 2.5 (below pKa 4.2)' },
        { parameter: { ar: 'كتلة المجفف Na₂SO₄', en: 'Anhydrous Na₂SO₄' }, limit: '1.5–2.6 g (tared)' },
      ],
      pitfalls: [
        { ar: 'غياب أحجار الغليان يسبّب فوراناً مفاجئاً (Bumping) وفرط تسخين.', en: 'Missing boiling chips causes superheating and violent bumping.' },
        { ar: 'عكس خراطيم المكثف (IN بالأعلى) يترك فراغاً هوائياً ويفقد البخار غير المتكثف.', en: 'Reversed condenser hoses (IN top) leave air pockets and uncondensed vapor loss.' },
        { ar: 'إغلاق فتحة تنفيس محوّل الاستقبال يسبّب خطر تراكم الضغط أثناء التسخين.', en: 'Closing the receiving adapter vent causes critical overpressure hazard.' },
        { ar: 'التقطير حتى الجفاف (<10% متبقي) يعرّض الدورق للاحتراق وتركيز البيروكسيدات.', en: 'Distilling below 10% heel risks scorching and peroxide concentration.' },
        { ar: 'السكب والصنبور مفتوح، أو الرجّ 3 مرات دون تنفيس CO₂، أو التصريف والسدادة مغلقة.', en: 'Pouring with open stopcock, shaking 3× without CO₂ venting, or draining with stopper inserted.' },
        { ar: 'الخلط بين طبقتي EtOAc (0.90 g/mL أعلى) و CH₂Cl₂ (1.33 g/mL أسفل) — استخدم اختبار قطرة الماء!', en: 'Confusing EtOAc (0.90 TOP) vs CH₂Cl₂ (1.33 BOTTOM) — use the water-drop test!' },
        { ar: 'إبقاء pH > 4.2 يُبقي حمض البنزويك ذائباً، وتخطّي TARE يضيف +1.245 g كاذبة.', en: 'Stopping above pH 4.2 leaves acid dissolved; skipping TARE adds a false +1.245 g offset.' },
      ],
    },
  },
} satisfies Record<
  | 'chem-hplc-paracetamol-assay'
  | 'pharma-hplc-assay'
  | 'troubleshoot-hplc-gc'
  | 'chem-mobile-phase-prep'
  | 'usp-dissolution-paddle'
  | 'acid-base-titration'
  | 'uv-vis-calibration-curve'
  | 'physics-uv-vis-optics'
  | 'lal-gel-clot'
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
  | 'distillation-lle',
  LabPadContent
>;

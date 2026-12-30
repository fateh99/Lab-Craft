import type { LabPadContent } from '../../types/labDiagnostics';

export const PHARMA_MICRO_AND_QC_LAB_PAD = {
  'sterility-membrane-filtration': {
    labId: 'sterility-membrane-filtration',
    title: {
      ar: 'اختبار العقامة بالترشيح الغشائي المغلق (USP <71>)',
      en: 'Closed Membrane Filtration Sterility Test (USP <71>)',
    },
    trackLabel: { ar: 'ميكروبيولوجيا الدواء', en: 'Pharma Microbiology' },
    standardCode: 'USP <71> / EP 2.6.1 Sterility Testing',
    overview: {
      objective: {
        ar: 'تطهير عنق الأمبولات، ترشيح القارورة الدوائية عبر عبوتي ترشيح \u20660.45 µm\u2069، غسل الأغشية لإزالة أثر الدواء المثبط، ملء وسطي FTM (لاهوائي) و SCDM/TSB (هوائي/فطري) ثم الحضن 14 يوماً.',
        en: 'Disinfect vial septa, membrane-filter product across dual 0.45 µm canisters, rinse residues with Peptone buffer, fill FTM & TSB media, and incubate 14 days.',
      },
      importance: {
        ar: 'الاختبار الدستوري الأعلى حساسية للإفراج عن الأدوية الحقنية والمحاليل الوريدية المعقمة؛ أي نمو ميكروبي يرفض التشغيلة بالكامل.',
        en: 'Highest-stakes release test for sterile parenterals; any confirmed turbidity rejects the entire manufacturing lot.',
      },
      specimenContext: {
        ar: 'أمبولات وقوارير دوائية معقمة داخل خزانة التدفق الصفحي ISO Class 5.',
        en: 'Sterile injectable product vials processed inside an ISO Class 5 laminar airflow hood.',
      },
      keyEquipment: [
        { ar: 'مضخة تمعجية مزدوجة القنوات، وعبوتا ترشيح مغلقتان بغشاء \u20660.45 µm\u2069', en: 'Peristaltic pump & dual closed 0.45 µm canister filtration set' },
        { ar: 'وسط FTM عند \u206630–35 °C\u2069 ووسط TSB/SCDM عند \u206620–25 °C\u2069 لمدة 14 يوماً', en: 'FTM (30–35 °C) & TSB/SCDM (20–25 °C) media for 14-day incubation' },
      ],
    },
    missions: [
      {
        id: 'sanitize-and-filter',
        order: 1,
        guidedTitle: {
          ar: 'طهر أسطح القوارير بـ \u206670%\u2069 كحول، صل إبر النقل المزدوجة، ورشّح العينة عبر غشائي \u20660.45 µm\u2069.',
          en: 'Swab septa with 70% IPA, puncture via twin needles, and filter batch equally across dual canisters.',
        },
        realisticTitle: {
          ar: 'عقّم السدادات وأكمل خطوة الترشيح الغشائي المغلق عبر القناتين.',
          en: 'Sanitize closures and complete closed membrane filtration across both canisters.',
        },
      },
      {
        id: 'rinse-and-fill-media',
        order: 2,
        guidedTitle: {
          ar: 'اغسل الأغشية بماء الببتون (3×\u2066100 mL\u2069) ثم املأ العبوة الأولى بـ FTM والثانية بـ TSB.',
          en: 'Rinse membranes with Fluid A/D (3×100 mL) to strip inhibitors, then fill Canister 1 with FTM and Canister 2 with TSB.',
        },
        realisticTitle: {
          ar: 'نفّذ دورات الغسيل ووزّع الأوساط المغذية المناسبة داخل العبوات.',
          en: 'Perform membrane rinse cycles and fill both sterility culture media.',
        },
        guidedHint: {
          ar: 'إغفال الغسيل يترك مضادات حيوية على الغشاء تمنع نمو الملوثات (سلبية كاذبة).',
          en: 'Skipping membrane rinses leaves antimicrobial residues that cause false negatives.',
        },
      },
      {
        id: 'incubate-14d-inspect',
        order: 3,
        guidedTitle: {
          ar: 'احضن لمدة 14 يوماً وافحص العكارة في كلتا العبوات لإصدار قرار العقامة.',
          en: 'Incubate 14 days at dual temperatures and inspect both canisters for turbidity.',
        },
        realisticTitle: {
          ar: 'أتمم فترة الحضن الدستورية وافحص الأوساط لإصدار حكم المطابقة.',
          en: 'Complete 14-day incubation and evaluate broth clarity for batch release.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'يفصل الغشاء \u20660.45 µm\u2069 البكتيريا والفطريات من المحلول الدوائي ثم يُغسل المحفّز المثبط قبل تغذيتها بوسط لا هوائي (FTM) ووسط هوائي/فطري (TSB).',
        en: '0.45 µm filtration captures microbes while inhibitory solutes pass to waste; rinsing removes drug carryover prior to FTM and TSB nourishment.',
      },
      mechanism: {
        ar: 'النظام المغلق ثنائي الإبرة يمنع ملامسة الهواء الخارجي للعينة أثناء الترشيح مقارنة بالطريقة المفتوحة.',
        en: 'Closed twin-needle venting isolates the fluid path from ambient cleanroom flora, drastically lowering false-positive contamination risk.',
      },
      equations: [
        {
          formula: 'FTM: 30–35 °C (14 d)   |   TSB: 20–25 °C (14 d)',
          description: {
            ar: 'درجات الحرارة والزمن الدستوري المزدوج وفق USP <71>.',
            en: 'Dual-medium incubation thermal windows mandated by USP <71>.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'الشاهد السالب وعبوتا الاختبار', en: 'Test & Negative Control Clarity' },
          limit: 'Clear / Zero Turbidity at Day 14',
        },
        {
          parameter: { ar: 'مقاس مسام الغشاء', en: 'Membrane Pore Rating' },
          limit: '≤ 0.45 µm',
        },
      ],
      pitfalls: [
        {
          ar: 'نسيان تطهير سدادة القارورة بالكحول يدخل تلوثاً خارجياً يرفض تشغيلة سليمة.',
          en: 'Failing to swab septa introduces false-positive contamination from container closures.',
        },
      ],
    },
  },

  'usp81-well-diffusion': {
    labId: 'usp81-well-diffusion',
    title: {
      ar: 'مقايسة الفعالية الحيوية للمضادات عبر الآبار (\u2066Ph. Eur. 2.7.2 / USP <81>\u2069)',
      en: 'Antibiotic Microbial Assay — Agar Wells (Ph. Eur. 2.7.2) / Cylinder-Plate (USP <81>)',
    },
    trackLabel: { ar: 'ميكروبيولوجيا الدواء', en: 'Pharma Microbiology' },
    standardCode: 'USP <81> (Cylinders) / Ph. Eur. 2.7.2 (Agar Wells · 2+2)',
    overview: {
      objective: {
        ar: 'تطعيم وسط الآغار المبرّد إلى \u206648–50 °C\u2069 بالسلالة القياسية الحساسة، عمل الآبار وتعبئة الجرعات المنخفضة والعالية لكل من القياسي (\u2066S1, S2\u2069) والعينة (\u2066U1, U2\u2069) بنظام \u20662+2\u2069، ثم الحضن مستوياً وقياس أقطار التثبيط بدقة \u20660.1 mm\u2069 وحساب الفعالية \u2066% Potency\u2069.',
        en: 'Seed assay agar cooled to 48–50 °C, dose balanced 2+2 low/high wells for Reference Standard (S1, S2) and Unknown (U1, U2), incubate flat upright, measure zones to 0.1 mm, and compute % Potency.',
      },
      importance: {
        ar: 'اختبار بيولوجي يثبت النشاط المضاد للميكروبات الفعلي للمضاد الحيوي (وليس التركيز الكيميائي فقط). يعتمد \u2066USP <81>\u2069 رسمياً على أسطوانات معدنية/خزفية بينما تُعتمَد آبار الآغار المثقوبة في \u2066Ph. Eur. 2.7.2\u2069.',
        en: 'Proves biological antimicrobial potency beyond chemical peak area. USP <81> formally specifies stainless-steel/porcelain cylinders; punched agar wells are recognized in Ph. Eur. 2.7.2.',
      },
      specimenContext: {
        ar: 'مضاد حيوي أو فطري قيد المعايرة (الجنتاميسين أو النيستاتين) بنظام الآبار المتوازن \u20662+2\u2069 بنسبة جرعات \u2066R = 2\u2069.',
        en: 'Antibiotic or antifungal formulation tested in a balanced 2+2 parallel-line well-diffusion design (R = 2).',
      },
      keyEquipment: [
        { ar: 'أطباق آغار مطعمة بسلالة مرجعية وثاقب آبار معقم وماصة دقيقة \u2066100 µL\u2069', en: 'Seeded assay plates, sterile cork borer & 100 µL micropipette' },
        { ar: 'مسطرة قياس إلكترونية بدقة \u20660.1 mm\u2069 وحاضنة قياسية', en: 'Digital zone caliper (0.1 mm resolution) & incubator' },
      ],
    },
    missions: [
      {
        id: 'dose-2plus2-wells',
        order: 1,
        guidedTitle: {
          ar: 'وزّع جرعات القياسي (\u2066S1, S2\u2069) والعينة (\u2066U1, U2\u2069) بالتناظر القطري في الآبار بحجم \u2066100 µL\u2069 دون سكب على الآغار.',
          en: 'Dispense 100 µL of Standard (S1, S2) and Unknown (U1, U2) diagonally into opposite wells cleanly.',
        },
        realisticTitle: {
          ar: 'عبّئ الآبار بالجرعات المرتفعة والمنخفضة للقياسي والعينة وفق التصميم المتوازن \u20662+2\u2069.',
          en: 'Load low and high doses of standard and sample into the balanced 2+2 assay wells.',
        },
      },
      {
        id: 'incubate-zones',
        order: 2,
        guidedTitle: {
          ar: 'احضن الطبق مسطّحاً ومستوياً (غير مقلوب) بحذر لمدة \u206616–18 h\u2069 (أو \u206618–24 h\u2069 للفطريات) حتى تتضح هالات التثبيط.',
          en: 'Incubate seeded plate strictly flat and upright (non-inverted) for 16–18 h (or 18–24 h antifungal) until crisp inhibition zones develop.',
        },
        realisticTitle: {
          ar: 'انقل الطبق للحاضنة بوضعية مناسبة لإتمام الانتشار ونمو السلالة.',
          en: 'Incubate dosed plate properly to develop clear microbial inhibition zones.',
        },
      },
      {
        id: 'measure-compute-potency',
        order: 3,
        guidedTitle: {
          ar: 'قِس أقطار الهالات الأربعة بدقة \u20660.1 mm\u2069 واحسب النسبة المئوية للفعالية الحيوية بمعادلة \u20662+2\u2069.',
          en: 'Measure all four zone diameters to 0.1 mm and calculate biological % Potency via the 2+2 parallel-line equation.',
        },
        realisticTitle: {
          ar: 'سجّل أقطار الهالات واستخرج الفعالية المئوية مقارنة بمواصفة الدواء.',
          en: 'Measure zone diameters and report % Potency against monograph limits.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'ينتشر المضاد الحيوي شعاعياً عبر الآغار فينمو الميكروب حتى النقطة الحرجة؛ يتناسب قطر الهالة خطياً مع لوغاريتم التركيز (\u2066log₁₀ C\u2069).',
        en: 'Radial Fickian diffusion creates a log-concentration gradient; inhibition zone diameter scales linearly with log₁₀(dose).',
      },
      mechanism: {
        ar: 'تصميم \u20662+2\u2069 المتوازي يقارن استجابة الجرعتين للقياسي مع العينة في نفس الطبق لإلغاء فروقات سماكة الآغار والحرارة.',
        en: 'Parallel 2+2 design compares low/high slopes on the exact same plate, cancelling agar thickness and incubation time drift.',
      },
      equations: [
        {
          formula: 'V = (U₁ + U₂) − (S₁ + S₂)   |   W = (U₂ − U₁) + (S₂ − S₁)   |   M = (V / W) × log₁₀(R)   |   %P = 10^M × 100%',
          description: {
            ar: 'معادلة الخطوط المتوازية (\u20662+2\u2069) في دستور \u2066Ph. Eur. 2.7.2\u2069 (مُطابقة لمحرك المحاكاة).',
            en: 'Ph. Eur. 2.7.2 2+2 parallel-line bioassay potency calculation (matches simulator engine).',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'فعالية المضاد الحيوي المقبولة (نموذجي؛ حسب المونوغراف)', en: 'Typical Potency Range (monograph-specific)' },
          limit: '90.0% – 115.0% (or monograph spec)',
        },
      ],
      pitfalls: [
        {
          ar: 'قلب الطبق المحتوي على آبار سائلة (\u2066100 µL\u2069) أو فيضان القطرة خارج البئر يشوّه الهالة الدائرية ويفسد الحساب.',
          en: 'Inverting plates containing liquid wells (100 µL) or overfilling spills antibiotic across the lawn, ruining circular zones.',
        },
      ],
    },
  },

  'growth-promotion-test': {
    labId: 'growth-promotion-test',
    title: {
      ar: 'اختبار صلاحية الأوساط الغذائية (GPT — USP <61>/<62>)',
      en: 'Media Growth Promotion Testing — GPT (USP <61>/<62>)',
    },
    trackLabel: { ar: 'ميكروبيولوجيا الدواء', en: 'Pharma Microbiology' },
    standardCode: 'USP <61> / <62> / EP 2.6.12 Media Qualification',
    overview: {
      objective: {
        ar: 'تطعيم تشغيلة الآغار الجديدة بأقل من 100 CFU من السلالات المرجعية (S. aureus, P. aeruginosa, B. subtilis, C. albicans) وحساب نسبة الاسترداد مقارنة بالوسط المرجعي المعتمد (\u206650%–200%\u2069).',
        en: 'Inoculate new agar media batch with ≤ 100 CFU of compendial ATCC strains, incubate alongside previously approved control agar, and verify 50%–200% recovery ratio.',
      },
      importance: {
        ar: 'بدون تأهيل كل دفعة وسط غذائي جديدة باختبار GPT قد يفشل الوسط في دعم نمو الملوثات عند فحص المنتج الدوائي.',
        en: 'Without GPT release, poor agar batches can fail to recover low-level bioburden in pharmaceutical product testing.',
      },
      specimenContext: {
        ar: 'دفعة وسط آغار أو مرق جديدة مقابل دفعة مرجعية معتمدة مسبقاً.',
        en: 'Newly prepared/received media lot tested head-to-head against a validated reference lot.',
      },
      keyEquipment: [
        { ar: 'معلقات بكتيرية وفطرية معايرة (< 100 CFU/\u20660.1 mL\u2069) وناشر L معقم', en: 'Standardized ≤ 100 CFU suspensions & sterile L-spreaders' },
        { ar: 'أطباق الاختبار وأطباق المرجع المعتمد وحاضنتان (\u206630–35 °C\u2069 و \u206620–25 °C\u2069)', en: 'Test/Reference agar plates & dual incubators (30–35 °C / 20–25 °C)' },
      ],
    },
    missions: [
      {
        id: 'verify-inoculum-dose',
        order: 1,
        guidedTitle: {
          ar: 'خفف ولقّح أقل من 100 CFU (هدف 10–100 مستعمرة) على كل من الوسط الجديد والمرجعي.',
          en: 'Dispense ≤ 100 CFU calibrated inoculum onto both new test batch and approved reference batch.',
        },
        realisticTitle: {
          ar: 'لقّح الوسط الجديد والمرجعي بنفس الجرعة المخففة المنخفضة.',
          en: 'Inoculate new media lot and control reference lot with the standardized challenge suspension.',
        },
      },
      {
        id: 'incubate-strains',
        order: 2,
        guidedTitle: {
          ar: 'احضن البكتيريا عند \u206630–35 °C\u2069 (\u2066≤ 3\u2069 أيام) والفطريات عند \u206620–25 °C\u2069 (\u2066≤ 5\u2069 أيام).',
          en: 'Incubate bacteria at 30–35 °C (≤ 3 days) and fungi/yeast at 20–25 °C (≤ 5 days).',
        },
        realisticTitle: {
          ar: 'اضبط ظروف الحضن الملائمة لكل كائن وأتمم الحضن.',
          en: 'Incubate test and control plates under compendial thermal profiles.',
        },
      },
      {
        id: 'compute-recovery-ratio',
        order: 3,
        guidedTitle: {
          ar: 'عدّ المستعمرات على الطبقين واحسب نسبة الاسترداد للتأكد من وقوعها بين \u206650%\u2069 و \u2066200%\u2069.',
          en: 'Enumerate colonies on both batches and confirm Recovery Ratio falls within 50%–200%.',
        },
        realisticTitle: {
          ar: 'قارن عدّ المستعمرات وأصدر قرار قبول أو رفض تشغيلة الوسط.',
          en: 'Compute recovery ratio and decide media lot qualification status.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'استخدام تحدٍ منخفض الشدة (\u2066≤ 100\u2069 CFU) يضمن قدرة الوسط على إنماء الخلية المفردة التالفة وليس فقط المزارع الكثيفة.',
        en: 'Challenging with ≤ 100 CFU verifies sensitivity to trace stressed cells rather than robust high-density inocula.',
      },
      mechanism: {
        ar: 'يتم قبول الدفعة إذا تحقق عامل المقارنة بين 0.5 و 2.0 (\u206650%–200%\u2069) مع تطابق مظهر المستعمرات المميز.',
        en: 'Media passes when colony counts on the test lot achieve 0.5× to 2.0× (50%–200%) of the previously approved lot.',
      },
      equations: [
        {
          formula: '% Recovery = (CFU_NewLot / CFU_ControlLot) × 100   ∈ [50%, 200%]',
          description: {
            ar: 'نسبة الاسترداد الدستورية في USP <61> لقبول الأوساط المغذية.',
            en: 'USP <61> Growth Promotion recovery ratio tolerance window.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'حمل التحدي الميكروبي', en: 'Challenge Inoculum Size' },
          limit: '≤ 100 CFU (typically 10–100 CFU)',
        },
        {
          parameter: { ar: 'نسبة الاسترداد المقبولة', en: 'Recovery Ratio Limit' },
          limit: '50% – 200% (Factor 0.5 – 2.0)',
        },
      ],
      pitfalls: [
        {
          ar: 'تجاوز 100 CFU في اللقاح يجعل الاختبار غير صالح دستورياً ولا يكشف ضعف الوسط.',
          en: 'Inoculating > 100 CFU masks poor media fertility and invalidates the compendial test.',
        },
      ],
    },
  },

  'antimicrobial-effectiveness-test': {
    labId: 'antimicrobial-effectiveness-test',
    title: {
      ar: 'اختبار فعالية المواد الحافظة الدوائية AET (USP <51>)',
      en: 'Antimicrobial Effectiveness Testing — AET (USP <51>)',
    },
    trackLabel: { ar: 'ميكروبيولوجيا الدواء', en: 'Pharma Microbiology' },
    standardCode: 'USP <51> Antimicrobial Effectiveness Testing',
    overview: {
      objective: {
        ar: 'تطعيم المنتج الدوائي متعدد الجرعات بـ 10⁵–\u206610⁶ CFU/mL\u2069 من 5 سلالات (E. coli, P. aeruginosa, S. aureus, C. albicans, A. brasiliensis)، سحب العينات عند الأيام 7 و 14 و 28 مع المعادلة وحساب Log₁₀ Reduction.',
        en: 'Challenge multi-dose formulation with 10⁵–10⁶ CFU/mL across 5 USP organisms, sample/neutralize at Days 7, 14, and 28, and evaluate Log₁₀ reduction against Category 1–4 thresholds.',
      },
      importance: {
        ar: 'يضمن أن المادة الحافظة في قطرات العين والأشربة والحقن متعددة الجرعات تمنع تكاثر الملوثات بعد فتح العبوة.',
        en: 'Ensures preservative systems in multi-dose eye drops, syrups, and injectables prevent microbial proliferation after patient opening.',
      },
      specimenContext: {
        ar: 'منتج صيدلاني مصنف (فئة 1 حقن/قطرات، فئة 2 موضعي، فئة 3 فموي) على مدار 28 يوماً.',
        en: 'Multi-dose pharmaceutical product evaluated across Days 0, 7, 14, and 28.',
      },
      keyEquipment: [
        { ar: '5 حاويات تحدي معقمة، مرق تعادل كيميائي، وأطباق عدّ TSA/SDA', en: '5 product challenge vessels, neutralizing diluent & TSA/SDA count plates' },
      ],
    },
    missions: [
      {
        id: 'inoculate-5-strains',
        order: 1,
        guidedTitle: {
          ar: 'طعم كل عبوة بـ 10⁵–\u206610⁶ CFU/mL\u2069 من السلالة المخصصة وسجّل التركيز الابتدائي (Day 0).',
          en: 'Inoculate separate vessels to 10⁵–10⁶ CFU/mL per compendial strain and verify Day-0 baseline.',
        },
        realisticTitle: {
          ar: 'نفّذ التطعيم الكمي بالخمس سلالات وسجل قراءة اليوم صفر.',
          en: 'Inoculate challenge containers with the 5 panel organisms and establish Day-0 counts.',
        },
      },
      {
        id: 'neutralize-sample-points',
        order: 2,
        guidedTitle: {
          ar: 'اسحب عينات الأيام 7 و 14 و 28 في مرق التعادل، خفّف تسلسلياً وازرع على TSA/SDA.',
          en: 'Sample at Days 7, 14, and 28 into preservative neutralizer, serially dilute, and plate.',
        },
        realisticTitle: {
          ar: 'اسحب عينات المتابعة الدورية مع إبطال المادة الحافظة والزرع للعد.',
          en: 'Perform Day 7/14/28 neutralized sampling and quantitative plating.',
        },
      },
      {
        id: 'evaluate-log-reduction',
        order: 3,
        guidedTitle: {
          ar: 'احسب Log₁₀ Reduction في كل نقطة زمنية وطابقها مع معايير فئة المنتج (Category 1–3).',
          en: 'Compute Log₁₀ reduction at each pull point and judge compliance with USP Category 1–3 criteria.',
        },
        realisticTitle: {
          ar: 'احسب الانخفاض اللوغاريتمي وأصدر قرار فعالية نظام الحفظ الدوائي.',
          en: 'Calculate Log₁₀ reductions across Days 7–28 and issue USP <51> verdict.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'يقيس الاختبار قدرة المادة الحافظة على خفض البكتيريا بمقدار \u2066≥ 1.0\u2069–3.0 Log₁₀ خلال 7–14 يوماً دون أي ارتداد للنمو حتى اليوم 28.',
        en: 'Measures lethal kill kinetics (≥ 1.0 to 3.0 Log₁₀ bacterial drop by Days 7–14) plus zero fungal or bacterial regrowth ("No Increase") at Day 28.',
      },
      mechanism: {
        ar: 'يُعدّ "عدم الزيادة" في الفطريات والأعفان يعني ألا تتعدى القراءة عن السابق بأكثر من 0.5 Log₁₀.',
        en: '"No Increase" in USP <51> permits no more than 0.5 Log₁₀ unit above the preceding or Day-0 baseline count.',
      },
      equations: [
        {
          formula: 'Log₁₀ Reduction = Log₁₀(CFU/mL at Day 0) − Log₁₀(CFU/mL at Day t)',
          description: {
            ar: 'معادلة الانخفاض اللوغاريتمي في USP <51>.',
            en: 'USP <51> logarithmic bioburden reduction formula.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'فئة 1 (حقن وقطرات عينية) — البكتيريا', en: 'Category 1 Bacteria (Day 7 / Day 14)' },
          limit: '≥ 1.0 Log (D7), ≥ 3.0 Log (D14), NI (D28)',
        },
        {
          parameter: { ar: 'فئة 1 — الخمائر والأعفان', en: 'Category 1 Fungi' },
          limit: 'No Increase (≤ +0.5 Log) at D7, D14, D28',
        },
      ],
      pitfalls: [
        {
          ar: 'إهمال التعادل الكيميائي عند أخذ العينة في اليوم 7 يجعل المادة الحافظة تواصل القتل على الآغار وتُظهر انخفاضاً مبالغاً.',
          en: 'Omitting neutralizer at sampling causes preservative carryover on plates and artificially inflates Log reduction.',
        },
      ],
    },
  },

  'surface-hygiene-swabbing': {
    labId: 'surface-hygiene-swabbing',
    title: {
      ar: 'مراقبة نظافة الأسطح بالمسحات وأطباق التلامس (RODAC)',
      en: 'Surface Hygiene Monitoring — Swabbing & RODAC Contact Plates',
    },
    trackLabel: { ar: 'سلامة الغذاء والمنشآت', en: 'Food & Facility Hygiene QC' },
    standardCode: 'ISO 18593 / GMP Surface Sampling',
    overview: {
      objective: {
        ar: 'تحديد مساحة القالب 10×\u206610 cm\u2069 (\u2066100 cm\u2069²)، المسح بمسحة مشبعة بمعادل بزاوية متقاطعة، استخلاص الخلايا في المرق، والعد على أطباق التلامس RODAC والأطباق العادية مع مقارنة حدود CIP.',
        en: 'Frame a 100 cm² template, swab with horizontal/vertical/diagonal strokes, vortex-elute into neutralizing broth, sample flat surfaces via RODAC plates, and calculate CFU/cm².',
      },
      importance: {
        ar: 'التحقق من كفاءة التنظيف والتعقيم في خطوط الإنتاج الغذائي والدوائي (CIP Validation) قبل بدء التشغيل.',
        en: 'Validates Cleaning-In-Place (CIP) sanitation across stainless production surfaces before releasing equipment for manufacturing.',
      },
      specimenContext: {
        ar: 'سطح فولاذ مقاوم للصدأ \u2066316L\u2069 في منطقة التحضير بعد دورة التنظيف والتعقيم.',
        en: 'Sanitized 316L stainless steel food/pharma contact surface post-CIP.',
      },
      keyEquipment: [
        { ar: 'قالب مساحة معقم \u2066100 cm\u2069²، مسحة قطنية/إسفنجية بمعادل D/E، وطبق تلامس RODAC \u206625 cm\u2069²', en: '100 cm² sterile template, neutralizing swab & 25 cm² RODAC contact plate' },
      ],
    },
    missions: [
      {
        id: 'swab-100cm2-template',
        order: 1,
        guidedTitle: {
          ar: 'ضع قالب \u2066100 cm\u2069² وامسح السطح باتجاهات متعامدة مع تدوير المسحة لالتقاط \u2066100%\u2069 من المنطقة.',
          en: 'Place 100 cm² template and swab in orthogonal overlapping strokes while rotating tip.',
        },
        realisticTitle: {
          ar: 'امسح مساحة العينة القياسية بشكل متقاطع داخل القالب المعقم.',
          en: 'Sample the framed surface area using systematic overlapping swab strokes.',
        },
      },
      {
        id: 'rodac-press-and-plate',
        order: 2,
        guidedTitle: {
          ar: 'اضغط طبق RODAC برفق وبشكل متساوٍ دون فرك جانبي ثم حضّن الأطباق واستخلص المسحة.',
          en: 'Press convex RODAC agar cleanly onto adjacent surface without lateral smearing, then incubate.',
        },
        realisticTitle: {
          ar: 'أتمم أخذ بصمة التلامس المباشر والزرع من مستخلص المسحة ثم احضن.',
          en: 'Complete contact plate stamping, elute swab sample, and incubate plates.',
        },
      },
      {
        id: 'calculate-cfu-per-cm2',
        order: 3,
        guidedTitle: {
          ar: 'عدّ المستعمرات واقسم على المساحة (\u2066100 cm\u2069² للمسحة أو \u206625 cm\u2069² لـ RODAC) وقارن بحدود النظافة.',
          en: 'Count colonies, normalize per cm² (100 cm² swab / 25 cm² RODAC), and issue CIP hygiene verdict.',
        },
        realisticTitle: {
          ar: 'احسب الكثافة السطحية للميكروبات وحدد صلاحية السطح للإنتاج.',
          en: 'Calculate surface bioburden (CFU/cm²) and judge CIP cleanliness compliance.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'تتيح المسحات أخذ عينات الأسطح المنحنية والزوايا الصعبة، بينما توفّر أطباق التلامس RODAC المحدّبة نقل مستعمرات مباشر وعالي الاسترداد على الأسطح المستوية.',
        en: 'Swabs access crevices and curved piping, whereas convex RODAC plates deliver direct, quantitative recovery on flat surfaces.',
      },
      mechanism: {
        ar: 'يحتوي الوسط والمرق على الليسيثين والتوين لإبطال آثار بقايا المعقمات الرباعية والكلور على السطح.',
        en: 'Lecithin and polysorbate-80 neutralize residual quaternary ammonium or chlorine sanitizers picked up from the bench.',
      },
      equations: [
        {
          formula: 'Surface Count (CFU/cm²) = (Colonies × Dilution Factor × Eluent Vol) / Area (cm²)',
          description: {
            ar: 'توحيد الكثافة الميكروبية السطحية لكل سنتيمتر مربع.',
            en: 'Standard surface bioburden normalization per cm².',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'سطح ملامس للغذاء/الدواء (بعد CIP)', en: 'Post-CIP Contact Surface Limit' },
          limit: '≤ 1 – 5 CFU/cm² (≤ 25 CFU / RODAC)',
        },
      ],
      pitfalls: [
        {
          ar: 'الضغط المترافق بانزلاق جانبي لطبق RODAC يلطّخ المستعمرات ويجعل العدّ مستحيلاً.',
          en: 'Sliding a RODAC plate laterally smears colonies across the agar surface.',
        },
      ],
    },
  },

  'cosmetics-iso11930-challenge': {
    labId: 'cosmetics-iso11930-challenge',
    title: {
      ar: 'تقييم فعالية حفظ مستحضرات التجميل (ISO 11930 Challenge Test)',
      en: 'Cosmetics Preservative Efficacy — ISO 11930 Challenge Test',
    },
    trackLabel: { ar: 'جودة مستحضرات التجميل', en: 'Cosmetics QC' },
    standardCode: 'ISO 11930:2019 Cosmetics Antimicrobial Protection',
    overview: {
      objective: {
        ar: 'تطعيم مستحضر التجميل بالسلالات الخمس القياسية، معادلة بقايا المادة الحافظة عند الأيام 7 و 14 و 28، والعدّ وحساب Log₁₀ Reduction لمطابقة المعيار A أو B.',
        en: 'Inoculate cosmetic formulation with the 5 ISO 11930 strains, neutralize at Days 7, 14, and 28, enumerate survivors, and verify Criterion A or B Log₁₀ reduction.',
      },
      importance: {
        ar: 'المتطلب الأوروبي والعالمي الإلزامي لإثبات سلامة الكريمات والمستحضرات المائية طوال فترة استخدام المستهلك دون نمو بكتيري أو فطري.',
        en: 'Mandatory EU/global safety dossier requirement proving water-based cosmetics resist consumer-introduced contamination.',
      },
      specimenContext: {
        ar: 'مستحضر كريمي أو غسول في 5 حاويات تحدي خلال 28 يوماً عند \u206622.5 °C\u2069.',
        en: 'Cosmetic emulsion aliquots challenged across 28 days at 22.5 ± 2.5 °C.',
      },
      keyEquipment: [
        { ar: 'محقنة معجونية، أنابيب معادلة (D/E / Letheen)، وحاضنات بكتيرية وفطرية', en: 'Positive-displacement pipette, Letheen/D/E neutralizer & incubators' },
      ],
    },
    missions: [
      {
        id: 'challenge-cosmetic-lot',
        order: 1,
        guidedTitle: {
          ar: 'وزّع المستحضر على 5 قوارير وطعّمها بالسلالات المرجعية ومزّج بتجانس تام.',
          en: 'Aliquot cosmetic product into 5 challenge jars, spike each with reference strain, and homogenize.',
        },
        realisticTitle: {
          ar: 'طعّم عينات المستحضر بالسلالات الخمس وسجل نقطة الأساس.',
          en: 'Inoculate cosmetic challenge aliquots and lock initial baseline.',
        },
      },
      {
        id: 'neutralize-at-d7-d14-d28',
        order: 2,
        guidedTitle: {
          ar: 'اسحب عند الأيام 7 و 14 و 28 إلى مرق التعادل لإبطال البارابين/الفينوكسي إيثانول وازرع للعد.',
          en: 'Pull Days 7, 14, and 28 samples into neutralizing broth to quench preservatives and plate.',
        },
        realisticTitle: {
          ar: 'أجرِ السحب الدوري والتعادل والزرع عند الأيام المحددة.',
          en: 'Execute periodic neutralized sampling and plating at Days 7, 14, and 28.',
        },
      },
      {
        id: 'evaluate-criterion-a-b',
        order: 3,
        guidedTitle: {
          ar: 'احسب Log₁₀ R وصنّف النتيجة: معيار A (\u2066≥ 3\u2069 Log للبكتيريا عند D7 و \u2066≥ 1\u2069 للخميرة) أو B أو فشل.',
          en: 'Compute Log₁₀ reduction per organism and classify against ISO 11930 Criteria A, B, or Fail.',
        },
        realisticTitle: {
          ar: 'احسب قيم التخفيض اللوغاريتمي وأصدر تصنيف القبول القياسي للمستحضر.',
          en: 'Calculate Log₁₀ reductions and report ISO 11930 Criterion A / B / Fail.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'يحتم المعيار A قتل \u2066≥ 99.9%\u2069 (3 Log) من البكتيريا بحلول اليوم السابع واستمرار الانخفاض بدون ارتداد حتى اليوم 28.',
        en: 'Criterion A requires rapid ≥ 3 Log₁₀ bacterial kill by Day 7, ≥ 1 Log₁₀ Candida drop by D7, and zero regrowth through Day 28.',
      },
      mechanism: {
        ar: 'في المستحضرات اللزجة أو الزيتية يلزم مضاعفة خلط المعادل والتأكد من صحة معادلة التسمم (Validation of Neutralization).',
        en: 'Viscous emulsions demand thorough Letheen/Polysorbate neutralization to release entrapped microbes without residual preservative carry-over.',
      },
      equations: [
        {
          formula: 'Log₁₀ R = Log₁₀(N₀) − Log₁₀(N_t)',
          description: {
            ar: 'انخفاض التركيز الميكروبي اللوغاريتمي عند اليوم t.',
            en: 'Logarithmic count reduction at sampling time t.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'المعيار A (البكتيريا — D7 / D14 / D28)', en: 'Criterion A Bacteria (D7 / D14 / D28)' },
          limit: '≥ 3 Log / ≥ 3 Log (NI) / ≥ 3 Log (NI)',
        },
        {
          parameter: { ar: 'المعيار A (C. albicans / A. brasiliensis)', en: 'Criterion A Yeast / Mold' },
          limit: 'Candida ≥ 1 Log (D7) | Aspergillus ≥ 0 (D14), ≥ 1 (D28)',
        },
      ],
      pitfalls: [
        {
          ar: 'ضعف مزج اللقاح في الكريم السميك يعطي جيوباً غير متجانسة ونتائج متذبذبة.',
          en: 'Incomplete homogenization in viscous creams causes uneven microbial pockets and erratic recoveries.',
        },
      ],
    },
  },

  'cleanroom-em-usp1116': {
    labId: 'cleanroom-em-usp1116',
    title: {
      ar: 'مراقبة البيئة المعقمة في الغرف النظيفة (USP <1116> / EU GMP Annex 1)',
      en: 'Cleanroom Environmental Monitoring (USP <1116> / EU Annex 1)',
    },
    trackLabel: { ar: 'ميكروبيولوجيا الدواء', en: 'Aseptic Manufacturing QC' },
    standardCode: 'USP <1116> / EU GMP Annex 1 Cleanroom Grades A–D',
    overview: {
      objective: {
        ar: 'تنفيذ حزمة الرقابة الميكروبية والفيزيائية في منطقة التصنيع المعقم (درجات A, B, C): أخذ عينات الهواء النشط، أطباق الترسيب 4 ساعات، بصمات القفازات، وعدّ الجسيمات \u20660.5 µm\u2069 ثم مقارنة حدود Action/Alert.',
        en: 'Execute aseptic cleanroom EM across Grade A–C zones: Active Air sampling (1 m³), 4-hr Settle Plates, 5-finger Glove Dabs, and Non-Viable Particle counting against Annex 1 limits.',
      },
      importance: {
        ar: 'خط الرقابة الحرج أثناء تعبئة الأدوية المعقمة للكشف المبكر عن أي انحراف في تدفق الهواء أو تعقيم القفازات قبل تلوث الدفعة.',
        en: 'Real-time aseptic assurance protecting Grade A filling lines from operator-borne contamination or HEPA breaches.',
      },
      specimenContext: {
        ar: 'خط تعبئة معقم ضمن نظام عزل/تدفق صفحي Grade A محاط بغرفة نظيفة Grade B.',
        en: 'Grade A laminar filling zone surrounded by Grade B aseptic cleanroom.',
      },
      keyEquipment: [
        { ar: 'جهاز سحب هواء نشط (Active Air Sampler \u20661000 L\u2069)، أطباق ترسيب TSA، وعداد جسيمات ليزري', en: 'Active Air Impactor (1,000 L), 90 mm Settle Plates, RODAC & Laser Particle Counter' },
      ],
    },
    missions: [
      {
        id: 'active-air-and-particles',
        order: 1,
        guidedTitle: {
          ar: 'شغّل جهاز سحب الهواء النشط (1 m³) وعدّاد الجسيمات \u2066≥ 0.5 µm\u2069 في نقاط الدرجات A و B و C.',
          en: 'Run 1 m³ Active Air impactor and laser non-viable particle counter across Grade A/B/C sites.',
        },
        realisticTitle: {
          ar: 'خذ عينات الهواء الميكروبية وقراءات الجسيمات في نقاط الفحص المحددة.',
          en: 'Collect volumetric active air samples and particle counts across zones.',
        },
      },
      {
        id: 'settle-plates-and-gloves',
        order: 2,
        guidedTitle: {
          ar: 'انشر أطباق الترسيب (4 ساعات كحد أقصى) وخذ بصمات الأصابع الخمسة للقفازات بعد التدخل.',
          en: 'Expose 90 mm Settle Plates (≤ 4 h) and collect 5-finger Glove Dabs post-intervention.',
        },
        realisticTitle: {
          ar: 'أتمم فحص الترسيب الهوائي وبصمة قفازات المشغل ثم حضّن العينات.',
          en: 'Complete settle plate exposure and personnel glove dabbing, then incubate.',
        },
      },
      {
        id: 'audit-grade-limits',
        order: 3,
        guidedTitle: {
          ar: 'قيّم القراءات مقابل حدود الملحق الأول لـ GMP (Grade A < 1 CFU) وأصدر قرار التجاوز أو التوافق.',
          en: 'Audit viable/non-viable results against EU GMP Annex 1 limits (Grade A: < 1 CFU) and flag excursions.',
        },
        realisticTitle: {
          ar: 'قارن النتائج بحدود الإنذار والفعل التصحيحي لكل درجة نظافة.',
          en: 'Evaluate all EM stations against Alert/Action thresholds and report status.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'تُلزم الدرجة A بالصفر الميكروبي الموصى به (< 1 CFU) مع جسيمات \u2066≥ 0.5 µm\u2069 لا تتجاوز 3,520/m³ أثناء التشغيل لحماية الأمبولات المفتوحة.',
        en: 'Grade A mandates zero recovered CFUs (< 1 CFU average / no contamination) and ≤ 3,520 particles (≥ 0.5 µm)/m³ to protect exposed sterile product.',
      },
      mechanism: {
        ar: 'الجمع بين 4 طرق متكاملة (هواء نشط، ترسيب جاذبي، تلامس، وقفازات) يغطي الفشل الحركي والجسيمي والبشري معاً.',
        en: 'Combining active impaction, passive settling, RODAC surfaces, and glove prints captures air, surface, and personnel routes simultaneously.',
      },
      equations: [
        {
          formula: 'Grade A Limit: Active Air < 1 CFU/m³ | Settle (4h) < 1 CFU | Glove < 1 CFU | ≥0.5µm ≤ 3,520/m³',
          description: {
            ar: 'الحدود القياسية للدرجة الحرجة Grade A وفق EU GMP Annex 1.',
            en: 'EU GMP Annex 1 critical Grade A microbial & particulate thresholds.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'الدرجة A (الهواء والترسيب والقفازات)', en: 'Grade A Viable Limits' },
          limit: '< 1 CFU (Zero Contamination)',
        },
        {
          parameter: { ar: 'الدرجة B (الهواء / الترسيب / القفازات)', en: 'Grade B Viable Limits' },
          limit: '10 CFU/m³ / 5 CFU/4h / 5 CFU/glove',
        },
      ],
      pitfalls: [
        {
          ar: 'تعريض طبق الترسيب أكثر من 4 ساعات يجفف الآغار ويفقد قدرته على إنماء البكتيريا الساقطة.',
          en: 'Exposing settle plates beyond 4 hours desiccates agar and impairs microbial recovery.',
        },
      ],
    },
  },

  'cosmetics-iso21149-enumeration': {
    labId: 'cosmetics-iso21149-enumeration',
    title: {
      ar: 'العد الميكروبي لمستحضرات التجميل (ISO 21149 — التعادل والتخفيف)',
      en: 'Cosmetics Aerobic Mesophilic Count — ISO 21149',
    },
    trackLabel: { ar: 'جودة مستحضرات التجميل', en: 'Cosmetics QC' },
    standardCode: 'ISO 21149:2017 Cosmetics — Aerobic Mesophilic Enumeration',
    overview: {
      objective: {
        ar: 'استخلاص \u20661 g\u2069 أو \u20661 mL\u2069 من المستحضر التجميلي في \u20669 mL\u2069 مرق تعادل مخصص (Eugon LT 100 / Polysorbate 80 + Lecithin) لإبطال المواد الحافظة، إجراء التخفيف العشري، الزرع السطحي أو العميق وعدّ المستعمرات ضمن حدود الفئة 1 و 2.',
        en: 'Disperse 1 g cosmetic sample into 9 mL neutralizing diluent (Eugon LT 100 / Tween-80 + Lecithin), prepare serial dilutions, plate on TSA, and verify compliance against ISO 17516 Category 1 (≤ 100 CFU/g) or Category 2 (≤ 1000 CFU/g).',
      },
      importance: {
        ar: 'الاختبار الميكروبيولوجي الأساسي قبل طرح أي تشغيلة تجميلية في السوق لضمان عدم تلوثها أثناء التصنيع.',
        en: 'Core finished-product release assay verifying cosmetic batches meet ISO 17516 microbiological limits prior to market distribution.',
      },
      specimenContext: {
        ar: 'عينة كريم أطفال/عين (فئة 1) أو مرطب/شامبو عام (فئة 2) تحتوي على مواد حافظة ومستحلبات.',
        en: 'Category 1 (eye/baby) or Category 2 cosmetic emulsion containing preservatives and surfactants.',
      },
      keyEquipment: [
        { ar: 'مرق تعادل دهني Eugon LT 100، خرز مزج، وماصات معقمة', en: 'Eugon LT 100 neutralizing broth, dispersion beads & sterile pipettes' },
      ],
    },
    missions: [
      {
        id: 'neutralize-and-disperse',
        order: 1,
        guidedTitle: {
          ar: 'وزن \u20661.0 g\u2069 من المستحضر وامزجه جيداً في \u20669 mL\u2069 مرق Eugon LT 100 المعادل لإذابة الدهون والمواد الحافظة.',
          en: 'Weigh 1.0 g product into 9 mL Eugon LT 100 broth and vortex-disperse to neutralize preservatives.',
        },
        realisticTitle: {
          ar: 'حضّر التخفيف الأول 10⁻¹ داخل مرق التعادل الملائم مع التجانس التام.',
          en: 'Prepare initial 10⁻¹ neutralized dispersion of the cosmetic sample.',
        },
      },
      {
        id: 'dilute-and-plate-tsa',
        order: 2,
        guidedTitle: {
          ar: 'حضّر التخفيفات 10⁻² و 10⁻³ وازرع على TSA (مع تأكيد سلبية الشواهد) ثم احضن عند \u206632.5 °C\u2069.',
          en: 'Prepare 10⁻² and 10⁻³ serial dilutions, plate onto TSA, and incubate at 32.5 ± 2.5 °C for 72 h.',
        },
        realisticTitle: {
          ar: 'أكمل التخفيف العشري والزرع الكمي ثم أدخل الأطباق للحضن.',
          en: 'Perform serial dilutions, inoculate TSA recovery plates, and incubate.',
        },
      },
      {
        id: 'calculate-iso17516',
        order: 3,
        guidedTitle: {
          ar: 'عدّ الأطباق في المدى 30–300، احسب CFU/g أو CFU/mL وقارن بحد الفئة (\u2066≤ 10\u2069² أو \u2066≤ 10\u2069³).',
          en: 'Enumerate valid plates, calculate CFU/g, and check compliance with ISO 17516 Category 1 or 2.',
        },
        realisticTitle: {
          ar: 'احسب الحمل الميكروبي للمستحضر وأصدر قرار الإفراج النوعي.',
          en: 'Calculate final CFU/g bioburden and issue ISO 17516 batch decision.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'تحتوي مستحضرات التجميل على زيوت ومواد حافظة قد تمنع نمو البكتيريا المخففة، لذا يجب تعادلها بالليسيثين والتوين 80 في أول تخفيف.',
        en: 'Lipophilic emulsions and preservatives inhibit stressed microbes unless inactivated immediately in Tween-80 + Lecithin neutralizing broth.',
      },
      mechanism: {
        ar: 'يفرض معيار ISO 17516 حدوداً أكثر صرامة لمستحضرات العين والأطفال (\u2066≤ 100 CFU/g\u2069) مقارنة ببقية المستحضرات (\u2066≤ 1,000 CFU/g\u2069).',
        en: 'ISO 17516 sets a strict ≤ 10² CFU/g cap for eye/mucous/infant items and ≤ 10³ CFU/g for general topical cosmetics.',
      },
      equations: [
        {
          formula: 'N (CFU/g) = ΣC / [(n₁ + 0.1·n₂) × d]   |   ISO 17516: Cat 1 ≤ 100, Cat 2 ≤ 1000',
          description: {
            ar: 'معادلة العدّ المرجّح وحدود القبول الدولية لمنتجات التجميل.',
            en: 'Weighted colony enumeration formula and ISO 17516 category limits.',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'فئة 1 (محيط العين والأغشية المخاطية والأطفال < 3 سنوات)', en: 'Category 1 (Eye/Mucous/Under-3)' },
          limit: '≤ 100 CFU/g (10²)',
        },
        {
          parameter: { ar: 'فئة 2 (مستحضرات تجميل عامة)', en: 'Category 2 (Other Cosmetics)' },
          limit: '≤ 1,000 CFU/g (10³)',
        },
      ],
      pitfalls: [
        {
          ar: 'استخدام محلول ملحي عادي بدل Eugon LT 100 يفشل في تفتيت المستحلب وإبطال المادة الحافظة.',
          en: 'Using plain saline instead of Eugon LT 100 fails to emulsify oils or neutralize preservatives.',
        },
      ],
    },
  },

  'disinfectant-efficacy-en1276': {
    labId: 'disinfectant-efficacy-en1276',
    title: {
      ar: 'تقييم فعالية المعقمات والمطهرات (EN 1276 / EN 13697)',
      en: 'Disinfectant Efficacy — Suspension (EN 1276) & Surface (EN 13697)',
    },
    trackLabel: { ar: 'المعقمات وضبط الجودة', en: 'Disinfectants & Pharma/Industrial QC' },
    standardCode: 'EN 1276 (≥ 5 Log) / EN 13697 (≥ 4 Log) / USP <1072>',
    overview: {
      objective: {
        ar: 'اختبار الكفاءة القاتلة للمطهّر بوجود مادة عضوية متداخلة (BSA نظيف \u20660.3 g/L\u2069 أو متسخ \u20663.0 g/L\u2069) مقابل شاهد ماء صلب، ضبط زمن التلامس 5 دقائق بالضبط، التعادل الفوري في مرق D/E، وحساب Log₁₀ Reduction.',
        en: 'Challenge disinfectant against ATCC flora under BSA organic soil (0.3 / 3.0 g/L) vs. Hard Water Control, enforce exact 5:00 min contact time, quench immediately in D/E Neutralizer, plate onto TSA, and calculate Log₁₀ reduction.',
      },
      importance: {
        ar: 'المعيار الأوروبي والأمريكي الأساسي لاعتماد مطهرات المستشفيات وخطوط إنتاج الدواء والغذاء والتأكد من قدرتها الفعلية على القضاء على الجراثيم والمقاومة الحيوية.',
        en: 'Governing European & compendial qualification standard validating hospital, cleanroom, and food-plant disinfectants against vegetative bacteria.',
      },
      specimenContext: {
        ar: 'مسار المعلّق EN 1276 (الهدف \u2066≥ 5.0\u2069 Log) أو مسار أقراص الفولاذ \u2066316L\u2069 الجافة EN 13697 (الهدف \u2066≥ 4.0\u2069 Log).',
        en: 'Quantitative Suspension track (EN 1276, ≥ 5.0 Log) or Dried 316L Stainless Coupon track (EN 13697, ≥ 4.0 Log).',
      },
      keyEquipment: [
        { ar: 'ماصة معقمة، أطراف متجددة، أنابيب BSA وماء صلب وشاهد، وسلالة ATCC', en: 'Micropipette, sterile disposable tips, BSA soil, Hard Water Control & ATCC inoculum' },
        { ar: 'أنابيب مرق تعادل D/E بالخرز الزجاجي، مؤقت تلامس 5 دقائق، وأطباق TSA', en: 'D/E Neutralizing Broth tubes with glass beads, 5:00 min timer & TSA plates' },
      ],
    },
    missions: [
      {
        id: 'prep-bsa-and-inoculum',
        order: 1,
        guidedTitle: {
          ar: 'ركّب طرف ماصة معقّم، أضف BSA أولاً ثم لقّح السلالة ATCC (جفف القرص \u2066100%\u2069 في مسار EN 13697).',
          en: 'Mount fresh sterile tips, dispense BSA soil first, then inoculate ATCC strain (dry coupon 100% for EN 13697).',
        },
        realisticTitle: {
          ar: 'جهّز أنابيب/أقراص الاختبار والشاهد بالمادة العضوية المتداخلة واللقاح المرجعي.',
          en: 'Prepare test and control matrices with interfering organic soil and ATCC inoculum.',
        },
        guidedHint: {
          ar: 'لا تستخدم نفس طرف الماصة بين كاشفين أبداً لمنع التلوث المتبادل.',
          en: 'Always eject and mount a fresh tip between every reagent.',
        },
      },
      {
        id: 'dose-disinfectant-time',
        order: 2,
        guidedTitle: {
          ar: 'أضف المطهّر لأنبوب/قرص الاختبار فقط (اترك الشاهد بالماء الصلب)، شغّل المؤقت حتى نافذة 5:00 دقائق.',
          en: 'Dose disinfectant strictly onto Test (keep Water Control clean) and hold contact time to the 5:00 min window.',
        },
        realisticTitle: {
          ar: 'طبّق المطهّر على عينة الاختبار فقط وراقب مدة التلامس المطلوبة.',
          en: 'Apply disinfectant to the test carrier/tube only and track contact duration.',
        },
      },
      {
        id: 'quench-in-de-broth',
        order: 3,
        guidedTitle: {
          ar: 'عند 5:00 دقائق انقل فوراً إلى مرق التعادل D/E لإيقاف التفاعل ورجّ الخرز الزجاجي حتى \u2066100%\u2069.',
          en: 'Promptly at 5:00 min, transfer into D/E Neutralizing Broth and vortex with glass beads to 100%.',
        },
        realisticTitle: {
          ar: 'انقل العينة إلى محلول الإيقاف الكيميائي لإبطال بقايا المطهّر واسترداد الناجيات.',
          en: 'Transfer sample into chemical neutralizer and agitate to halt antimicrobial activity.',
        },
      },
      {
        id: 'plate-and-spread',
        order: 4,
        guidedTitle: {
          ar: 'ازرع من الشاهد (\u2066N₀\u2069) والعينة (Nₐ) على TSA، افرد بناشر L واحضن عند \u206636 °C\u2069 لمدة 48 ساعة.',
          en: 'Plate Water Control (N₀) and Neutralized Test (Nₐ) onto TSA, sweep with L-spreader, and incubate 48 h at 36 °C.',
        },
        realisticTitle: {
          ar: 'نفّذ الزرع الكمي لشاهد الماء والعينة المتعادلة ثم أدخل الأطباق للحضن.',
          en: 'Plate control and neutralized test aliquots onto recovery agar and incubate.',
        },
      },
      {
        id: 'compute-log-reduction',
        order: 5,
        guidedTitle: {
          ar: 'عدّ مستعمرات \u2066N₀\u2069 و Nₐ واحسب Log₁₀ R = Log₁₀(\u2066N₀\u2069) − Log₁₀(Nₐ) وأصدر القرار الدستوري.',
          en: 'Count N₀ and Nₐ colonies, calculate Log₁₀ R = Log₁₀(N₀) − Log₁₀(Nₐ), and issue Pass/Fail verdict.',
        },
        realisticTitle: {
          ar: 'سجّل العد النهائي واحسب التخفيض اللوغاريتمي للتحقق من فعالية المطهر.',
          en: 'Enumerate final plates, compute Log₁₀ reduction, and judge compendial compliance.',
        },
      },
    ],
    theory: {
      principle: {
        ar: 'يجب أن يحقق المطهّر السريع خفضاً لوغاريتمياً \u2066≥ 5.0\u2069 Log (قتل \u206699.999%\u2069) في المعلق EN 1276 أو \u2066≥ 4.0\u2069 Log (قتل \u206699.99%\u2069) على سطح الفولاذ EN 13697 رغم وجود عبء البروتين BSA.',
        en: 'Passable disinfectants must deliver ≥ 5.0 Log₁₀ kill (99.999%) in suspension (EN 1276) or ≥ 4.0 Log₁₀ kill (99.99%) on dried stainless steel (EN 13697) despite protein BSA interference.',
      },
      mechanism: {
        ar: 'يحتوي مرق D/E على الليسيثين وتوين 80 وثيوسلفات الصوديوم لإبطال القلويات والأمونيوم الرباعي والبيروكسيدات والكلور لحظياً عند الدقيقة 5؛ وبدونه يستمر القتل على الطبق.',
        en: 'D/E Broth combines Lecithin, Tween 80, and Sodium Thiosulfate to instantaneously neutralize QACs, phenolics, aldehydes, and oxidizers at 5:00 min, preventing false-zero carryover.',
      },
      equations: [
        {
          formula: 'Log₁₀ Reduction (R) = Log₁₀(N₀) − Log₁₀(Nₐ)',
          description: {
            ar: 'معادلة الكفاءة القاتلة للمطهّر مقارنة بشاهد الماء الصلب \u2066N₀\u2069.',
            en: 'Quantitative bactericidal reduction relative to Hard Water Control (N₀).',
          },
        },
      ],
      acceptanceCriteria: [
        {
          parameter: { ar: 'معيار اختبار المعلق (EN 1276)', en: 'EN 1276 Suspension Threshold' },
          limit: 'Log₁₀ R ≥ 5.0 (5 min)',
        },
        {
          parameter: { ar: 'معيار اختبار السطح الجاف (EN 13697)', en: 'EN 13697 Surface Carrier Threshold' },
          limit: 'Log₁₀ R ≥ 4.0 (5 min)',
        },
        {
          parameter: { ar: 'مادة التداخل العضوي (BSA)', en: 'BSA Organic Soil Load' },
          limit: 'Clean 0.3 g/L | Dirty 3.0 g/L',
        },
      ],
      pitfalls: [
        {
          ar: 'الزرع على TSA مباشرة دون تمرير العينة في مرق التعادل D/E يسبّب قتل Carryover كاذباً (0 مستعمرات دائماً).',
          en: 'Direct plating onto TSA without D/E neutralization causes carryover kill during incubation (false 100% efficacy).',
        },
        {
          ar: 'ترك المطهر يتلامس > 6 دقائق أو تعادله قبل 4:50 دقائق يخرق حركية الاختبار القياسية.',
          en: 'Quenching before 4:50 min or exceeding 6:00 min invalidates the 5-minute contact kinetics.',
        },
      ],
    },
  },
} satisfies Record<
  | 'sterility-membrane-filtration'
  | 'usp81-well-diffusion'
  | 'growth-promotion-test'
  | 'antimicrobial-effectiveness-test'
  | 'surface-hygiene-swabbing'
  | 'cosmetics-iso11930-challenge'
  | 'cleanroom-em-usp1116'
  | 'cosmetics-iso21149-enumeration'
  | 'disinfectant-efficacy-en1276',
  LabPadContent
>;

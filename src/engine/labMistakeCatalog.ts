import type { LocalizedText } from '../types/lab';
import type { LabMistakeEntry } from '../types/labDiagnostics';

export interface MistakeCatalogTemplate {
  severity: 'critical' | 'major' | 'minor';
  stepNumber?: number;
  whatWentWrong: LocalizedText;
  whyThisHappened: LocalizedText;
  whatIsCorrect: LocalizedText;
}

export const LAB_MISTAKE_CATALOG: Record<string, MistakeCatalogTemplate> = {
  // ================= BOD5 (APHA 5210B / ISO 5815-1) =================
  'skipped-ph-check': {
    severity: 'major',
    stepNumber: 1,
    whatWentWrong: {
      ar: 'تم توزيع عينة المياه داخل قارورة BOD قبل فحص الأس الهيدروجيني (pH).',
      en: 'Water sample was dispensed into the BOD bottle before checking initial sample pH.',
    },
    whyThisHappened: {
      ar: 'البكتيريا الهوائية المسؤولة عن أكسدة المادة العضوية تتثبط بشدة عند pH < 6.0 أو > 8.5، مما يبطئ استهلاك الأكسجين ويعطي قراءة BOD₅ منخفضة كاذبة.',
      en: 'Aerobic heterotrophic bacteria oxidize carbonaceous matter optimally near neutrality; extreme pH (< 6.0 or > 8.5) inhibits respiration and causes false-low BOD₅.',
    },
    whatIsCorrect: {
      ar: 'افحص pH العينة أولاً بمقياس pH الرقمي وعادِلها بـ 1N H₂SO₄ أو 1N NaOH إلى النطاق 7.0 ± 0.3 وفق APHA 5210B قبل التوزيع.',
      en: 'Measure sample pH first and adjust with 1N H₂SO₄ or 1N NaOH to pH 7.0 ± 0.3 per APHA 5210B before dispensing into the 300 mL bottle.',
    },
  },
  'skipped-ph-neutralization': {
    severity: 'critical',
    stepNumber: 1,
    whatWentWrong: {
      ar: 'تم توزيع العينة دون معادلتها وبقيت خارج النطاق المتعادل (pH 6.7–7.3).',
      en: 'Sample was dispensed un-neutralized outside the required pH 6.7–7.3 range.',
    },
    whyThisHappened: {
      ar: 'الإجهاد الحمضي أو القلوي يدمّر الأغشية الإنزيمية للبكتيريا الهوائية فتتراجع قيمة الاستهلاك (DO₁ − DO₅) عن الحمل العضوي الحقيقي.',
      en: 'Acid or alkaline stress denatures microbial enzymes, suppressing oxygen depletion (DO₁ − DO₅) well below the true organic load.',
    },
    whatIsCorrect: {
      ar: 'اضبط الأس الهيدروجيني للعينة إلى 7.0 ± 0.3 باستخدام الحمض أو القاعدة المخففة ثم امزج قبل سحب حجم العينة Vₛ.',
      en: 'Neutralize sample pH to 7.0 ± 0.3 with dilute H₂SO₄/NaOH and homogenize prior to pipetting sample volume Vₛ.',
    },
  },
  'sample-in-blank': {
    severity: 'critical',
    stepNumber: 2,
    whatWentWrong: {
      ar: 'أُضيفت عينة المياه إلى قارورة الشاهد (Dilution Water Blank).',
      en: 'Water sample was dispensed into the Dilution Water Blank bottle.',
    },
    whyThisHappened: {
      ar: 'تلوث الشاهد بالمادة العضوية يرفع استهلاك الشاهد ΔBlank فوق الحد الأقصى المسموح (0.20 mg/L)، مما يُبطل صلاحية التجربة كاملة.',
      en: 'Organic matter inside the Blank elevates blank DO depletion (ΔBlank > 0.20 mg/L), invalidating the entire APHA 5210B batch.',
    },
    whatIsCorrect: {
      ar: 'يجب أن تحتوي قارورة الشاهد على ماء تخفيف مُهوّى نقي فقط (مع المغذيات المنظمة)، وتُضاف العينة Vₛ إلى قارورة Sample حصراً.',
      en: 'Fill the Blank bottle strictly with clean aerated nutrient dilution water only; dispense Vₛ exclusively into the Sample bottle.',
    },
  },
  'air-bubble-trapped': {
    severity: 'critical',
    stepNumber: 3,
    whatWentWrong: {
      ar: 'بقيت فقاعة هواء محصورة أسفل السدادة الزجاجية المصنفرة أثناء الملء.',
      en: 'An air pocket remained trapped beneath the ground-glass stopper during bottle filling.',
    },
    whyThisHappened: {
      ar: 'يحتوي الهواء المحصور ~21% أكسجين غازي يذوب تدريجياً في الماء خلال 5 أيام، فيرفع قراءة DO₅ ويخفّض قيمة BOD₅ المحسوبة كاذباً.',
      en: 'Trapped headspace air (~21% O₂) continuously dissolves into the water over 5 days, inflating final DO₅ and artificially underestimating BOD₅.',
    },
    whatIsCorrect: {
      ar: 'املأ قارورة 300 mL حتى العنق بنسبة 100% وأسقِط السدادة الزجاجية بزاوية مائلة لإزاحة آخر قطرة هواء دون أي فقاعة.',
      en: 'Fill the 300 mL BOD bottle to 100% overflow capacity and twist-seat the tapered glass stopper to displace all headspace with zero air bubbles.',
    },
  },
  'incubated-without-do1': {
    severity: 'critical',
    stepNumber: 4,
    whatWentWrong: {
      ar: 'تمت محاولة إدخال القارورة للحاضنة قبل تسجيل قراءة الأكسجين المذاب الأولي (DO₁).',
      en: 'Bottle was moved toward incubation before measuring and locking initial dissolved oxygen (DO₁).',
    },
    whyThisHappened: {
      ar: 'معادلة BOD₅ = (DO₁ − DO₅) / P مستحيلة الحساب بدون نقطة الأساس DO₁ عند اليوم صفر.',
      en: 'Without the Day-0 baseline DO₁ measurement, the fundamental BOD₅ = (DO₁ − DO₅) / P depletion cannot be computed.',
    },
    whatIsCorrect: {
      ar: 'اغمس مجس الأكسجين المذاب المعايَر في كلٍ من الشاهد والعينة بعد الملء مباشرةً وسجّل DO₁ قبل إغلاق الختم المائي.',
      en: 'Insert the calibrated DO probe into both Blank and Sample bottles immediately after filling and lock DO₁ before sealing.',
    },
  },
  'incubated-without-water-seal': {
    severity: 'critical',
    stepNumber: 5,
    whatWentWrong: {
      ar: 'أُدخلت القارورة للحاضنة دون ملء الطوق الزجاجي المتسع بالماء المقطر (الختم المائي).',
      en: 'Bottle was incubated without filling the flared collar neck with distilled water (water seal).',
    },
    whyThisHappened: {
      ar: 'بدون الحاجز السائل حول السدادة يتسرب الأكسجين الجوي عبر الوصلة الزجاجية خلال 5 أيام عند 20 °C ويشوّه قراءة DO₅.',
      en: 'Without the water seal collar, atmospheric O₂ diffuses past the ground-glass joint over 5 days at 20 °C, artificially raising DO₅.',
    },
    whatIsCorrect: {
      ar: 'أعد السدادة بإحكام واملأ الطوق العلوي المتسع بالماء المقطر 100% ثم غطّه بغطاء منع التبخر.',
      en: 'Reseat the stopper firmly, fill the flared collar 100% with distilled water, and snap on the evaporation over-cap.',
    },
  },
  'incubated-without-cap': {
    severity: 'minor',
    stepNumber: 5,
    whatWentWrong: {
      ar: 'أُدخلت القارورة للحاضنة بدون غطاء منع التبخر فوق الطوق المائي.',
      en: 'Bottle was placed inside the incubator without the evaporation over-cap.',
    },
    whyThisHappened: {
      ar: 'تيارات الهواء داخل الحاضنة تبخّر ماء الختم خلال 5 أيام مما يكشف عنق السدادة ويسمح بدخول الهواء.',
      en: 'Internal incubator airflow evaporates the collar water seal over 5 days, breaking the airtight barrier.',
    },
    whatIsCorrect: {
      ar: 'ركّب غطاء منع التبخر البلاستيكي فوق الختم المائي لكلتا القارورتين قبل الحضن لمدة 5 أيام.',
      en: 'Snap the protective evaporation over-cap over the water-sealed collar on both bottles prior to 5-day incubation.',
    },
  },
  'dial-without-dark-door': {
    severity: 'major',
    stepNumber: 6,
    whatWentWrong: {
      ar: 'تم تدوير عداد الأيام قبل إغلاق الباب المعتم للحاضنة المظلمة (0 lux).',
      en: 'Incubation timer was advanced before shutting the light-tight dark incubator door (0 lux).',
    },
    whyThisHappened: {
      ar: 'أي تسرب ضوئي يحفّز الطحالب المجهرية في العينة على البناء الضوئي وإنتاج أكسجين إضافي داخل القارورة يُفسد قياس الاستهلاك الحيوي.',
      en: 'Light exposure induces algal photosynthesis inside the sample bottle, generating spurious dissolved oxygen that masks microbial respiration.',
    },
    whatIsCorrect: {
      ar: 'أغلق الباب المعتم للحاضنة لضمان ظلام تام (0 lux) عند 20 ± 1 °C ثم ابدأ دورة الـ 5 أيام.',
      en: 'Shut the light-tight door to guarantee 0 lux darkness at 20 ± 1 °C before advancing the 5-day cycle.',
    },
  },

  // ================= Disinfectant Efficacy (EN 1276 & EN 13697 / USP <1072>) =================
  'reused-contaminated-tip': {
    severity: 'critical',
    stepNumber: 1,
    whatWentWrong: {
      ar: 'تمت إعادة استخدام طرف ماصة ملوّث بين كاشفين أو أنبوبين مختلفين دون تبديله.',
      en: 'A used pipette tip was reused across distinct reagents or tubes without ejecting it.',
    },
    whyThisHappened: {
      ar: 'نقل آثار المطهّر أو البكتيريا عبر نفس الطرف يلوّث شاهد الماء الصلب أو يقتل اللقاح قبل بدء زمن التلامس القياسي.',
      en: 'Cross-transferring disinfectant or bacteria on a single tip contaminates the Hard Water Control or pre-kills inoculum before contact timing starts.',
    },
    whatIsCorrect: {
      ar: 'اطرد الطرف المستعمل في حاوية المخلفات الحيوية وركّب طرفاً معقماً جديداً عند كل انتقال بين BSA واللقاح والمطهّر ومرق D/E.',
      en: 'Eject the used tip into biohazard waste and mount a fresh sterile tip between every reagent (BSA, ATCC inoculum, disinfectant, D/E broth).',
    },
  },
  'skipped-bsa-soil': {
    severity: 'major',
    stepNumber: 1,
    whatWentWrong: {
      ar: 'تم تلقيح العينة أو إضافة المطهّر قبل إضافة المادة المتداخلة البروتينية (BSA).',
      en: 'Inoculum or disinfectant was added before dispensing BSA interfering organic soil.',
    },
    whyThisHappened: {
      ar: 'البروتين (0.3 g/L Clean أو 3.0 g/L Dirty) يحاكي التربة العضوية الحقيقية التي تستهلك المطهرات المؤكسدة وتخفف فعاليتها؛ غيابه يضخم النتيجة كاذباً.',
      en: 'BSA (0.3 or 3.0 g/L) simulates real-world protein soil that quenches oxidizers and QACs; omitting it causes falsely high kill efficacy.',
    },
    whatIsCorrect: {
      ar: 'أضف أولاً محلول BSA (نظيف 0.3 أو ملوث 3.0 g/L) إلى أنبوبي الاختبار والشاهد، ثم لقّح بسلالة ATCC قبل إضافة المطهّر.',
      en: 'Dispense BSA interfering substance first into both Test and Water Control, then inoculate ATCC strain prior to adding disinfectant.',
    },
  },
  'applied-disinfectant-before-dry': {
    severity: 'critical',
    stepNumber: 2,
    whatWentWrong: {
      ar: 'تم تطبيق المطهّر على قرص الفولاذ 316L قبل جفاف غشاء اللقاح + BSA تماماً.',
      en: 'Disinfectant was applied onto the 316L stainless coupon before the inoculum + BSA film dried completely.',
    },
    whyThisHappened: {
      ar: 'القطرة الرطبة تحول اختبار السطح EN 13697 إلى اختبار معلق مخفف وتمنع تكوّن الطبقة الجافة الأكثر مقاومة للمطهر.',
      en: 'Wet inoculum turns the EN 13697 surface carrier test into a diluted suspension assay rather than challenging dried surface biofilm.',
    },
    whatIsCorrect: {
      ar: 'جفّف اللقاح على قرص الفولاذ 316L تحت التدفق الصفحي حتى جفاف 100% قبل تغطيته بـ 100 µL من المطهّر.',
      en: 'Dry the ATCC + BSA droplet on the 316L coupon to 100% dryness under laminar airflow before applying 100 µL disinfectant.',
    },
  },
  'disinfectant-in-water-control': {
    severity: 'critical',
    stepNumber: 2,
    whatWentWrong: {
      ar: 'أُضيف المطهّر بالخطأ إلى شاهد الماء الصلب (Hard Water Control).',
      en: 'Disinfectant was erroneously dispensed into the Hard Water Control.',
    },
    whyThisHappened: {
      ar: 'شاهد الماء الصلب يحدد الحمل الحيوي المرجعي N₀ (دون قتل كيميائي)؛ تلوثه بالمطهّر يخفض N₀ ويُفسد حساب Log₁₀ R = Log₁₀(N₀) − Log₁₀(Nₐ).',
      en: 'The Hard Water Control establishes baseline viable count N₀; dosing it with disinfectant destroys N₀ and renders Log₁₀ reduction meaningless.',
    },
    whatIsCorrect: {
      ar: 'أبقِ شاهد الماء الصلب خالياً تماماً من المطهّر (ماء صلب قياسي + BSA + لقاح فقط) لحساب N₀ بدقة.',
      en: 'Keep the Hard Water Control strictly free of disinfectant (Standard Hard Water + BSA + ATCC only) to preserve true baseline N₀.',
    },
  },
  'neutralized-too-early': {
    severity: 'critical',
    stepNumber: 3,
    whatWentWrong: {
      ar: 'تم إيقاف التفاعل في مرق التعادل D/E قبل اكتمال نافذة التلامس القياسية 5:00 دقائق.',
      en: 'Sample was quenched into D/E Neutralizing Broth before reaching the 5:00 min contact window.',
    },
    whyThisHappened: {
      ar: 'تقصير زمن التلامس يحرم المطهّر من الوقت اللازم لاختراق جدار الخلية فيعطي ناجيات مرتفعة وفشلاً كاذباً لمطهر سليم.',
      en: 'Truncating contact time denies the disinfectant its required kill kinetics, producing high survivor counts and a false efficacy failure.',
    },
    whatIsCorrect: {
      ar: 'انتظر بلوغ المؤقت نافذة التلامس الدقيقة (4:50–5:15 min) ثم انقل العينة أو القرص فوراً إلى مرق D/E.',
      en: 'Wait for the contact clock to reach the exact 5:00 min target window (4:50–5:15) before transferring into D/E Broth.',
    },
  },
  'overexposed-contact-time': {
    severity: 'critical',
    stepNumber: 3,
    whatWentWrong: {
      ar: 'تجاوز زمن التلامس نافذة 5:00 دقائق (> 6:00 min) قبل المعادلة الكيميائية.',
      en: 'Disinfectant contact time exceeded the 5:00 min limit (> 6:00 min) before neutralization.',
    },
    whyThisHappened: {
      ar: 'استمرار التلامس بعد الوقت المحدد يقتل بكتيريا إضافية ويدّعي فعالية كاذبة مرتفعة (False Pass) لا تتحقق في الميدان خلال 5 دقائق.',
      en: 'Extended exposure kills extra survivors beyond the protocol window, creating a false-pass efficacy inflation.',
    },
    whatIsCorrect: {
      ar: 'أوقف التفاعل بالضبط عند 5:00 min بنقل العينة إلى مرق D/E فوراً دون تأخير.',
      en: 'Quench the reaction promptly at 5:00 min by transferring immediately into D/E Neutralizing Broth.',
    },
  },
  'direct-plate-without-neutralizer': {
    severity: 'critical',
    stepNumber: 4,
    whatWentWrong: {
      ar: 'تم زرع العينة المعاملة على طبق TSA مباشرةً دون تمريرها على مرق التعادل الكيميائي D/E.',
      en: 'Treated sample was plated directly onto TSA agar without chemical neutralization in D/E Broth.',
    },
    whyThisHappened: {
      ar: 'انتقال بقايا المطهّر (Carryover) إلى سطح الآغار يستمر في تثبيط وقتل الخلايا الحية أثناء الحضن 48 ساعة، ما يُظهر 0 مستعمرة وفعالية قاتلة كاذبة (False Bactericidal Kill).',
      en: 'Residual disinfectant carried over onto TSA agar continues killing/inhibiting viable bacteria during 48 h incubation, causing false-zero colony counts (Carryover Error).',
    },
    whatIsCorrect: {
      ar: 'مرّر العينة أو القرص أولاً عبر مرق D/E (الليسيثين + توين 80 + ثيوسلفات الصوديوم) ورجّه بالخرز الزجاجي لإبطال بقايا المطهّر قبل الزرع.',
      en: 'Always transfer sample/coupon into D/E Neutralizing Broth (Lecithin + Tween 80 + Sodium Thiosulfate) and vortex with glass beads prior to TSA plating.',
    },
  },
  'insufficient-neutralizer-shake': {
    severity: 'major',
    stepNumber: 4,
    whatWentWrong: {
      ar: 'تم سحب العينة للزرع قبل إتمام رجّ أنبوب مرق D/E والخرز الزجاجي بنسبة 100%.',
      en: 'Aliquot was plated before shaking the D/E Neutralizer tube with glass beads to 100%.',
    },
    whyThisHappened: {
      ar: 'الرجّ الميكانيكي مع الخرز الزجاجي ضروري لتحرير الخلايا البكتيرية العالقة على قرص 316L ومزج المعادل بالمحلول بالتساوي.',
      en: 'Mechanical agitation with glass beads is required to detach surviving cells from the 316L coupon and homogenize the neutralizer.',
    },
    whatIsCorrect: {
      ar: 'رجّ أنبوب D/E مع الخرز الزجاجي جانبياً حتى 100% ثم انقل 1.0 mL إلى طبق TSA.',
      en: 'Vortex/shake the D/E Broth tube with glass beads to 100% before aspirating and plating onto TSA.',
    },
  },
  'skipped-spreader-sweep': {
    severity: 'minor',
    stepNumber: 5,
    whatWentWrong: {
      ar: 'أُدخل طبق الاسترداد TSA إلى الحاضنة قبل فرد القطرة بناشر L المعقم.',
      en: 'TSA recovery plate was placed into the incubator before spreading the inoculum with the sterile L-spreader.',
    },
    whyThisHappened: {
      ar: 'تجمع القطرة في بقعة واحدة يؤدي لتداخل المستعمرات وتعذر العدّ الدقيق لحساب N₀ أو Nₐ.',
      en: 'Unspread droplets produce confluent lawns instead of discrete countable colonies, preventing accurate CFU enumeration.',
    },
    whatIsCorrect: {
      ar: 'افرد اللقاح بالتساوي على كامل سطح TSA بناشر L المعقم ثم احضن مقلوباً عند 36 °C لمدة 48 ساعة.',
      en: 'Spread evenly across the entire TSA surface with the sterile L-spreader before 36 °C incubation.',
    },
  },

  // ================= Legionella (ISO 11731) =================
  'unsealed-filtration-funnel': {
    severity: 'major',
    stepNumber: 1,
    whatWentWrong: {
      ar: 'تمت محاولة صب عينة الماء قبل تثبيت غشاء 0.2 µm وإقفال قمع الترشيح بإحكام.',
      en: 'Sample pouring was attempted before seating the 0.2 µm membrane and locking the filtration funnel.',
    },
    whyThisHappened: {
      ar: 'بدون إحكام القمع على الغشاء تتسرب العينة خارج مسار الترشيح فتفقد البكتيريا ويحدث انخفاض كاذب في CFU/L.',
      en: 'An unsealed funnel leaks sample past the 0.2 µm membrane, losing Legionella cells and underestimating CFU/L.',
    },
    whatIsCorrect: {
      ar: 'ثبّت غشاء 0.2 µm بالملقط المعقم على الحامل وأغلق القمع الزجاجي بإحكام قبل صب العينة.',
      en: 'Seat the sterile 0.2 µm polycarbonate/MCE membrane and lock the glass funnel firmly before pouring water.',
    },
  },
  'vacuum-before-sample': {
    severity: 'minor',
    stepNumber: 1,
    whatWentWrong: {
      ar: 'شُغّلت مضخة التفريغ قبل صب عينة المياه داخل القمع.',
      en: 'Vacuum pump was activated before pouring the water sample into the funnel.',
    },
    whyThisHappened: {
      ar: 'التفريغ الجاف قبل امتلاء القمع يسحب الهواء ويلوّث سطح الغشاء قبل بدء الترشيح.',
      en: 'Dry vacuuming draws unfiltered air across the membrane before sample contact.',
    },
    whatIsCorrect: {
      ar: 'صبّ الحجم المطلوب أولاً (1000 mL أو 100 mL) ثم افتح صمام التفريغ للترشيح.',
      en: 'Pour the full sample volume (1000 mL or 100 mL) first, then open the vacuum valve.',
    },
  },
  'unlocked-funnel-under-vacuum': {
    severity: 'major',
    stepNumber: 1,
    whatWentWrong: {
      ar: 'فُك قمع الترشيح قبل إتمام شفط حجم العينة بنسبة 100%.',
      en: 'Filtration funnel was unlocked before vacuum filtration reached 100%.',
    },
    whyThisHappened: {
      ar: 'فك القمع مع بقاء سائل فوق الغشاء يُفقد جزءاً من حجم العينة ويشوّه معامل التركيز.',
      en: 'Removing the funnel while sample remains unfiltered alters the true filtered volume.',
    },
    whatIsCorrect: {
      ar: 'أتمم ترشيح العينة 100% أولاً ثم أوقف التفريغ وفك القمع لنقل الغشاء إلى أنبوب 10 mL Page’s Saline.',
      en: 'Filter 100% of the sample, release vacuum, unlock the funnel, and transfer the membrane into 10 mL Page’s Saline.',
    },
  },
  'funnel-still-locked': {
    severity: 'minor',
    stepNumber: 1,
    whatWentWrong: {
      ar: 'تمت محاولة التقاط الغشاء قبل رفع قمع الترشيح الزجاجي.',
      en: 'Membrane pickup was attempted before lifting off the glass funnel.',
    },
    whyThisHappened: {
      ar: 'القمع المقفل يمنع الوصول المعقّم للغشاء وقد يمزق المرشح 0.2 µm.',
      en: 'A locked funnel blocks sterile forceps access and risks tearing the 0.2 µm filter.',
    },
    whatIsCorrect: {
      ar: 'فك القمع وارفعه جانباً أولاً ثم التقط الغشاء من الحافة بالملقط المعقم.',
      en: 'Remove the glass funnel first, then grasp the outer rim of the membrane with sterile forceps.',
    },
  },
  'overheated-water-bath': {
    severity: 'critical',
    stepNumber: 2,
    whatWentWrong: {
      ar: 'ارتفعت حرارة الحمام المائي فوق 55 °C أثناء المعالجة الحرارية لعينة الليجيونيلا.',
      en: 'Water bath temperature exceeded 55 °C during Legionella heat pretreatment.',
    },
    whyThisHappened: {
      ar: 'الليجيونيلا تتحمل 50 ± 1 °C لمدة 30 دقيقة بينما تموت الفلورا المرافقة؛ تجاوز 52–55 °C يقتل الليجيونيلا نفسها ويولّد نتيجة سلبية كاذبة (False Negative)!',
      en: 'Legionella survives 50 ± 1 °C for 30 min while background flora dies; exceeding 52–55 °C thermally kills Legionella itself, causing a dangerous False Negative!',
    },
    whatIsCorrect: {
      ar: 'اضبط الحمام المائي بدقة عند 50 °C فقط لمدة 30 دقيقة وفق ISO 11731:2017.',
      en: 'Maintain the water bath strictly at 50 ± 1 °C for 30 min per ISO 11731:2017.',
    },
  },
  'acid-too-short': {
    severity: 'major',
    stepNumber: 2,
    whatWentWrong: {
      ar: 'زُرعت المعالجة الحمضية (pH 2.2) قبل إتمام نافذة التلامس المحددة (~5 دقائق).',
      en: 'Acid-treated aliquot (HCl–KCl pH 2.2) was plated before reaching the ~5:00 min exposure window.',
    },
    whyThisHappened: {
      ar: 'قِصَر الصدمة الحمضية يُبقي الزوائف والبكتيريا سريعة النمو حية فتطغى على طبق GVPC وتُخفي مستعمرات الليجيونيلا البطيئة.',
      en: 'Insufficient acid exposure fails to suppress fast-growing Pseudomonas/background spreaders, causing plate overgrowth.',
    },
    whatIsCorrect: {
      ar: 'أبقِ العينة في محلول HCl–KCl عند pH 2.2 لمدة 5 دقائق (4.5–5.5 min) قبل الزرع على GVPC.',
      en: 'Hold the aliquot in HCl–KCl pH 2.2 buffer for 5 min (4.5–5.5 min) before plating onto GVPC.',
    },
  },
  'acid-overexposed': {
    severity: 'critical',
    stepNumber: 2,
    whatWentWrong: {
      ar: 'تجاوزت المعالجة الحمضية HCl–KCl pH 2.2 الزمن المسموح (> 7 دقائق).',
      en: 'Acid pretreatment in HCl–KCl pH 2.2 exceeded 7 minutes.',
    },
    whyThisHappened: {
      ar: 'التعرض الطويل لدرجة حموضة pH 2.2 يدمر خلايا الليجيونيلا نفسها ويخفض العدّ الحقيقي أو يُعطي نتيجة سلبية كاذبة.',
      en: 'Prolonged exposure at pH 2.2 kills Legionella cells alongside contaminants, causing false-low or false-negative counts.',
    },
    whatIsCorrect: {
      ar: 'ازرع 0.1 mL على وسط GVPC عند الدقيقة الخامسة بالضبط لإيقاف أثر الحمض عبر السعة المنظمة للآغار.',
      en: 'Plate 0.1 mL onto buffered GVPC agar promptly at 5:00 min so agar buffers neutralize residual acid.',
    },
  },
  'plated-before-pretreatment': {
    severity: 'major',
    stepNumber: 2,
    whatWentWrong: {
      ar: 'تمت محاولة الزرع على الأوساط الفحمية قبل إكمال التوزيع والمعالجة الحرارية/الحمضية.',
      en: 'Plating onto charcoal agar was attempted before completing aliquoting and heat/acid pretreatment.',
    },
    whyThisHappened: {
      ar: 'الزرع قبل إتمام المعالجة يُبطل الغرض الانتقائي من أنبوبي الحرارة والحمض في ISO 11731.',
      en: 'Plating untreated portions onto GVPC heat/acid plates bypasses selective flora suppression.',
    },
    whatIsCorrect: {
      ar: 'وزّع المستخلص على الأنابيب الثلاثة، نفّذ 50 °C للحرارة و pH 2.2 للحمض، ثم ازرع كل أنبوب على طبقه المخصص.',
      en: 'Aliquot eluate into all 3 tubes, finish 50 °C heat & pH 2.2 acid pretreatments, then plate each onto its paired BCYE/GVPC plate.',
    },
  },
  'incubated-unspread-plate': {
    severity: 'minor',
    stepNumber: 2,
    whatWentWrong: {
      ar: 'أُدخل أحد الأطباق الفحمية للحاضنة الرطبة قبل فرد قطرة 0.1 mL بناشر L.',
      en: 'A charcoal agar plate was placed into the humidified incubator before spreading the 0.1 mL drop.',
    },
    whyThisHappened: {
      ar: 'عدم الفرد يكدّس المستعمرات في نقطة واحدة ويمنع تمييز مظهر الزجاج المصنفر المميز للليجيونيلا.',
      en: 'Unspread inoculum clumps colonies together, obscuring the diagnostic ground-glass morphology.',
    },
    whatIsCorrect: {
      ar: 'افرد 0.1 mL بناشر L المعقم حتى 100% ثم حضّن عند 36 ± 1 °C في حجرة رطبة.',
      en: 'Spread 0.1 mL evenly with a sterile L-spreader before incubating at 36 ± 1 °C in a humidified chamber.',
    },
  },
  'skipped-bcye-cys-confirm': {
    severity: 'critical',
    stepNumber: 3,
    whatWentWrong: {
      ar: 'لم يُنفَّذ اختبار التأكيد باعتماد الحمض الأميني L-Cysteine على الطبق المقسوم BCYE (+Cys / −Cys).',
      en: 'Obligatory L-cysteine dependency confirmation on split BCYE (+Cys / −Cys) was not completed.',
    },
    whyThisHappened: {
      ar: 'الاعتماد على شكل المستعمرة وحده قد يعطي إيجابية كاذبة من ملوثات مائية تنمو على GVPC؛ الليجيونيلا لا تنمو إطلاقاً دون L-Cysteine.',
      en: 'Presumptive morphology alone causes false positives; Legionella strictly requires L-cysteine and never grows on BCYE-Cys.',
    },
    whatIsCorrect: {
      ar: 'انقل المستعمرات المشتبهة بالعروة على نصفي BCYE (+Cys) و BCYE (−Cys) واحضنهما 48 ساعة للتأكد من النمو على +Cys حصراً.',
      en: 'Subculture suspect colonies onto paired BCYE (+Cys) and BCYE (−Cys) plates and verify growth strictly on +Cys.',
    },
  },

  // ================= Generic / Cross-Lab Common Procedural Errors =================
  'no-sterile-tip': {
    severity: 'major',
    whatWentWrong: {
      ar: 'تمت محاولة السحب بالماصة الدقيقة دون تركيب طرف معقّم جديد أولاً.',
      en: 'Aspiration or dispensing was attempted without mounting a fresh sterile pipette tip first.',
    },
    whyThisHappened: {
      ar: 'السحب بدون طرف معقّم يلوّث جسم الماصة الداخلي ويفقد الدقة الحجمية.',
      en: 'Operating a micropipette bare contaminates the barrel and compromises volumetric accuracy.',
    },
    whatIsCorrect: {
      ar: 'ركّب طرفاً معقماً من صندوق الأطراف أولاً وتخلّص منه في حاوية المخلفات بعد كل كاشف.',
      en: 'Mount a sterile tip from the tip rack first and eject it into biohazard waste after each reagent.',
    },
  },
  'missed-blank-zero': {
    severity: 'critical',
    whatWentWrong: {
      ar: 'تم قياس العينات قبل تصفير الجهاز بالمرجع (Blank = 0.000 Abs).',
      en: 'Samples were measured before zeroing the spectrophotometer with the reference Blank.',
    },
    whyThisHappened: {
      ar: 'غياب التصفير يترك امتصاص المذيب والكيوفيت مضافاً لقراءة العينة، فيرتفع التركيز المحسوب كاذباً.',
      en: 'Skipping Blank zeroing leaves solvent and cuvette absorbance in every sample reading, biasing Beer-Lambert concentration high.',
    },
    whatIsCorrect: {
      ar: 'اضبط الطول الموجي λmax، امسح الكيوفيت المرجعي، وضعه في الحجرة لضبط 0.000 Abs أولاً.',
      en: 'Set λmax, wipe the Blank cuvette faces, insert it, and zero the baseline (0.000 Abs) before measuring standards or unknowns.',
    },
  },
  'dirty-cuvette-fingerprints': {
    severity: 'major',
    whatWentWrong: {
      ar: 'تم قياس كيوفيت الكوارتز دون مسح البصمات والأوساخ عن الأوجه الضوئية الشفافة.',
      en: 'Quartz cuvette was measured without wiping fingerprints from its transparent optical windows.',
    },
    whyThisHappened: {
      ar: 'بصمات الأصابع تشتّت الأشعة فوق البنفسجية وتضيف امتصاصاً كاذباً يخرّب خطية المنحنى R².',
      en: 'Skin oils and smudges scatter UV light, causing erratic absorbance spikes and degrading calibration linearity (R²).',
    },
    whatIsCorrect: {
      ar: 'امسك الكيوفيت من الوجهين المضلّعين فقط وامسح الأوجه الشفافة بورق العدسات قبل القياس.',
      en: 'Handle cuvettes by the frosted sides only and wipe clear optical faces with lens tissue prior to insertion.',
    },
  },
  'wrong-wavelength': {
    severity: 'critical',
    whatWentWrong: {
      ar: 'تم القياس عند طول موجي مختلف عن λmax المعتمد للمادة الفعالة.',
      en: 'Absorbance measurements were recorded away from the analyte λmax.',
    },
    whyThisHappened: {
      ar: 'القياس بعيداً عن قمة الامتصاص λmax يخفض معامل الامتصاص المولي ε ويزيد حساسية الخطأ الطيفي.',
      en: 'Measuring off-peak reduces molar absorptivity ε and introduces Beer-Lambert non-linearity.',
    },
    whatIsCorrect: {
      ar: 'اضبط الطول الموجي بدقة على λmax القياسي للمادة (مثل 243 nm للباراسيتامول) قبل التصفير والقياس.',
      en: 'Set the monochromator accurately to λmax (e.g., 243 nm for Paracetamol) before zeroing and reading.',
    },
  },
  'bare-hand-membrane': {
    severity: 'critical',
    whatWentWrong: {
      ar: 'تم لمس غشاء الترشيح 0.45 µm بدون ملقط معقّم.',
      en: 'The 0.45 µm membrane filter was touched without sterile forceps.',
    },
    whyThisHappened: {
      ar: 'ملامسة الغشاء باليد تنقل فلورا الجلد إلى سطح الترشيح وتسبب تلوثاً كاذباً (False Positive) يرفض دفعة صالحة.',
      en: 'Direct contact transfers skin flora onto the sterile membrane, triggering false-positive microbial recovery and rejecting compliant water/product.',
    },
    whatIsCorrect: {
      ar: 'استخدم الملقط المعقم المعقّم باللهب أو المغلف للإمساك بحافة الغشاء الخارجية فقط دون لمس منطقة الترشيح الفعالة.',
      en: 'Use sterile forceps to grasp only the ungridded outer rim of the membrane filter.',
    },
  },
  'unfiltered-hplc-sample': {
    severity: 'critical',
    whatWentWrong: {
      ar: 'تم حقن مستخلص العينة في جهاز HPLC دون ترشيحه عبر مرشح 0.45 µm.',
      en: 'Sample extract was injected into the HPLC without 0.45 µm syringe filtration.',
    },
    whyThisHappened: {
      ar: 'الجزيئات الدقيقة غير المذابة تسد عمود C18 وفريت الحماية وتؤدي لارتفاع ضغط المضخة (> 300 bar) وتوقف الحقن.',
      en: 'Suspended excipients plug the C18 column inlet frit, causing severe pump overpressure (> 300 bar) and distorted peaks.',
    },
    whatIsCorrect: {
      ar: 'رشّح العينة المذابة عبر مرشح حقنة 0.45 µm قبل نقلها لفيال الحقن وتشغيل HPLC.',
      en: 'Always filter dissolved extracts through a 0.45 µm syringe filter into the autosampler vial prior to HPLC injection.',
    },
  },
  'unzeroed-balance-or-wrong-weight': {
    severity: 'major',
    whatWentWrong: {
      ar: 'لم يتم تصفير الميزان التحليلي (Tare) أو انحرف الوزن عن القيمة المرجعية المطلوبة.',
      en: 'Analytical balance was not tared properly or weighed mass deviated from specification.',
    },
    whyThisHappened: {
      ar: 'أي خطأ في الوزن المرجعي ينتقل مباشرة كبنسبة خطأ في حساب التركيز الفعلي والـ Assay %.',
      en: 'Any gravimetric tare or mass error propagates proportionally into final potency (% Assay) calculations.',
    },
    whatIsCorrect: {
      ar: 'ضع ورقة الوزن واضغط Tare حتى 0.0 mg وأغلق أبواب حاجز الهواء أثناء تثبيت القراءة.',
      en: 'Place weighing foil, tare to 0.0 mg, keep draft shields closed, and weigh accurately to specification.',
    },
  },
  'unsterile-loop-or-sizzle': {
    severity: 'critical',
    whatWentWrong: {
      ar: 'استُخدمت عروة غير معقّمة أو ساخنة بدرجة الاحمرار دون تبريد مما حرق المزرعة أو نقل تلوثاً.',
      en: 'An unsterile or red-hot uncooled loop was used, incinerating cells or introducing cross-contamination.',
    },
    whyThisHappened: {
      ar: 'عدم تعقيم العروة قبل وبعد كل ربع (Q1–Q4) يمنع التخفيف المتدرج ويسبب تكدس المستعمرات؛ واستخدامها ساخنة يقتل الخلايا عند التلامس.',
      en: 'Skipping loop flaming between Q1–Q4 prevents serial dilution; touching inoculum with a hot loop kills cells instantly.',
    },
    whatIsCorrect: {
      ar: 'أحمِ العروة في لهب بنزن حتى الاحمرار، برّدها على حافة فارغة من الآغار أو بالهواء، وعقّمها بين كل ربع وآخر.',
      en: 'Flame loop to red heat, cool cleanly before pickup, and re-flame between every quadrant (Q1 → Q4).',
    },
  },
  'titration-overshoot': {
    severity: 'major',
    whatWentWrong: {
      ar: 'تجاوز حجم المعايِر من السحاحة نقطة التكافؤ الحقيقية (Overshoot).',
      en: 'Delivered titrant volume overshot the stoichiometric equivalence endpoint.',
    },
    whyThisHappened: {
      ar: 'الفتح السريع للصنبور قرب نقطة التحوّل اللوني يُدخل فائضاً من المحلول القياسي ويرفع التركيز المحسوب للعينة كاذباً.',
      en: 'Fast stopcock flow near the equivalence jump adds excess titrant, biasing calculated unknown molarity upward.',
    },
    whatIsCorrect: {
      ar: 'قلّل التدفق إلى قطرة مفردة (+0.05 mL) وحرّك الدورق فوق البلاطة البيضاء عند ظهور أول دوامة لون مستمرة لمدة 30 ثانية.',
      en: 'Switch to single-drop mode (+0.05 mL) and swirl over the white tile as soon as transient indicator plumes linger.',
    },
  },
  'missing-indicator-drops': {
    severity: 'critical',
    whatWentWrong: {
      ar: 'بدأت المعايرة قبل إضافة قطرات الكاشف اللوني في الدورق المخروطي.',
      en: 'Titration was started without adding pH indicator drops to the Erlenmeyer flask.',
    },
    whyThisHappened: {
      ar: 'بدون الكاشف اللوني لا يظهر أي تغيّر مرئي عند نقطة التكافؤ فتضيع نقطة النهاية.',
      en: 'Without a colorimetric indicator, no visual color change occurs at equivalence, making endpoint detection impossible.',
    },
    whatIsCorrect: {
      ar: 'أضف 2–3 قطرات من الكاشف المناسب (فينول فتالئين أو أزرق البروموثيمول أو الميثيل البرتقالي) قبل فتح الصنبور.',
      en: 'Add 2–3 drops of the selected compendial indicator prior to dispensing titrant from the burette.',
    },
  },
  'wrong-pcr-polarity-or-temp': {
    severity: 'critical',
    whatWentWrong: {
      ar: 'خطأ في توصيل قطبية الهلام الكهربائي أو برمجة حرارة التدوير الحراري PCR.',
      en: 'Incorrect agarose gel electrode polarity or PCR thermal cycling temperature programmed.',
    },
    whyThisHappened: {
      ar: 'الـ DNA سالب الشحنة ويهاجر دائماً نحو القطب الموجب الأحمر (+)؛ عكس الأقطاب يطرده خارج الهلام، وانحراف حرارة الارتباط عن 58 °C يمنع ارتباط البادئات.',
      en: 'Negatively charged DNA migrates strictly toward the red anode (+); reversed leads run bands off the gel, while annealing deviations prevent primer binding.',
    },
    whatIsCorrect: {
      ar: 'تأكد من قاعدة "Run to Red" (الأسود عند الآبار والقطب الأحمر بالأسفل) وبرمج 95 °C / 58 °C / 72 °C لـ 30 دورة.',
      en: 'Wire Black (−) at the wells and Red (+) at the bottom ("Run to Red"), and program 95 °C / 58 °C / 72 °C for 30 cycles.',
    },
  },
  'elisa-carryover-or-wash': {
    severity: 'critical',
    whatWentWrong: {
      ar: 'نقص في دورات الغسيل (3×) أو تلوث متبادل للأطراف قبل إضافة ركيزة TMB.',
      en: 'Incomplete plate wash cycles (3×) or tip cross-contamination occurred before TMB development.',
    },
    whyThisHappened: {
      ar: 'بقايا إنزيم HRP الحر غير المرتبط تشطّر ركيزة TMB في الشاهد السالب والآبار الفارغة وتنتج إيجابية كاذبة.',
      en: 'Unwashed residual HRP conjugate oxidizes TMB inside negative wells, generating elevated background OD and false-positive results.',
    },
    whatIsCorrect: {
      ar: 'نفّذ 3 دورات غسيل كاملة مع التجفيف بينها وبدّل الطرف المعقّم بين كل شاهد وعينة.',
      en: 'Execute 3 complete wash cycles and change sterile pipette tips between Negative Control, Positive Control, and Patient Sample.',
    },
  },
  'wrong-submission-verdict': {
    severity: 'critical',
    whatWentWrong: {
      ar: 'القرار أو القراءة النهائية المقدَّمة لا تطابق المعايير القياسية وبيانات التجربة.',
      en: 'Submitted calculation, identification, or QC verdict did not match compendial limits.',
    },
    whyThisHappened: {
      ar: 'مقارنة القراءات المقاسة مباشرةً بالمعادلة وحدود القبول هي البوابة الأخيرة قبل الإفراج عن النتيجة.',
      en: 'Comparing measured readings directly against the official equation and acceptance criteria prevents releasing out-of-specification batches.',
    },
    whatIsCorrect: {
      ar: 'راجع جدول المقارنة أدناه وتحقق من المعادلة والمعايير المعتمدة في علامة "النظرية والمعايير" داخل LabPad.',
      en: 'Verify every measured parameter against the acceptance limits documented in the LabPad Theory tab before submitting.',
    },
  },
};

export function createMistakeEntryFromCode(
  code: string,
  overrides?: Partial<Omit<LabMistakeEntry, 'id' | 'code'>>
): LabMistakeEntry {
  const tmpl = LAB_MISTAKE_CATALOG[code];
  if (tmpl) {
    return {
      id: `mistake-${code}`,
      code,
      severity: overrides?.severity ?? tmpl.severity,
      stepNumber: overrides?.stepNumber ?? tmpl.stepNumber,
      pointsLost: overrides?.pointsLost,
      whatWentWrong: overrides?.whatWentWrong ?? tmpl.whatWentWrong,
      whyThisHappened: overrides?.whyThisHappened ?? tmpl.whyThisHappened,
      whatIsCorrect: overrides?.whatIsCorrect ?? tmpl.whatIsCorrect,
    };
  }

  return {
    id: `mistake-${code}`,
    code,
    severity: overrides?.severity ?? 'major',
    stepNumber: overrides?.stepNumber,
    pointsLost: overrides?.pointsLost,
    whatWentWrong: overrides?.whatWentWrong ?? {
      ar: `انحراف عن التسلسل القياسي أثناء الخطوة (${code}).`,
      en: `Procedural deviation logged during execution (${code}).`,
    },
    whyThisHappened: overrides?.whyThisHappened ?? {
      ar: 'يؤثر تخطي التسلسل أو إهمال الضبط المعياري سلباً على دقة القياس وصلاحية الشواهد المخبرية.',
      en: 'Skipping compendial sequence or environmental/aseptic controls compromises analytical accuracy and control validity.',
    },
    whatIsCorrect: overrides?.whatIsCorrect ?? {
      ar: 'التزم بخطوات البروتوكول القياسي المرتبة في قائمة المهام داخل LabPad.',
      en: 'Follow the ordered SOP steps and acceptance limits listed in your LabPad Missions & Theory tabs.',
    },
  };
}

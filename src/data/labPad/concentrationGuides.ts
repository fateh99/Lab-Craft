/**
 * Canonical LabPad Concentration Calculation Guides (Standard C — docs/LABCRAFT_UX_SPEC.md).
 *
 * Rules:
 * - Every worked example uses NEUTRAL GENERIC TEXTBOOK VALUES (never mirrors active lab unknowns or Exam Mode answers).
 * - All formulas, variable symbols, units, and numeric steps are rendered with strict `dir="ltr"` `[unicode-bidi:isolate]`.
 * - Batch 1 (8 core analytical / assay labs):
 *   standard-solution-dilution, acid-base-titration, redox-titration, uv-vis-beer-lambert,
 *   bradford-protein-assay, chem-hplc-paracetamol-assay, usp-dissolution-paddle, usp81-well-diffusion
 */

export interface ConcentrationGuideVariable {
  symbol: string;
  meaning: { ar: string; en: string };
}

export interface ConcentrationGuideEntry {
  labId: string;
  formulas: string[];
  variables: ConcentrationGuideVariable[];
  exampleTitle: { ar: string; en: string };
  exampleSteps: string[];
  commonErrorTip: { ar: string; en: string };
}

export const CONCENTRATION_GUIDES: Readonly<Record<string, ConcentrationGuideEntry>> = {
  'standard-solution-dilution': {
    labId: 'standard-solution-dilution',
    formulas: [
      'm (g) = C (mol/L) × MW (g/mol) × V (L)',
      'C₁ × V₁ = C₂ × V₂   |   DF = V_final / V_aliquot',
      '% w/v = (g solute / mL solution) × 100   |   1% w/v = 10 mg/mL = 10,000 ppm',
    ],
    variables: [
      { symbol: 'm (g)', meaning: { ar: 'الكتلة المطلوبة بالغرام', en: 'Required mass (g)' } },
      { symbol: 'C (mol/L, M)', meaning: { ar: 'المولارية', en: 'Molarity' } },
      { symbol: 'MW (g/mol)', meaning: { ar: 'الكتلة المولية للمركب', en: 'Molar mass' } },
      { symbol: 'V (L / mL)', meaning: { ar: 'الحجم النهائي للتحضير', en: 'Final solution volume' } },
      { symbol: 'DF', meaning: { ar: 'عامل التخفيف', en: 'Dilution factor' } },
    ],
    exampleTitle: {
      ar: 'مثال قياسي عام: تحضير 250 mL من محلول 0.10 M ثم تخفيفه إلى 0.02 M (MW = 100 g/mol)',
      en: 'Generic Textbook Example: Prepare 250 mL of 0.10 M, then dilute to 0.02 M (MW = 100 g/mol)',
    },
    exampleSteps: [
      'Step 1: V = 250 mL ÷ 1000 = 0.250 L',
      'Step 2: m = 0.10 mol/L × 100 g/mol × 0.250 L = 2.50 g',
      'Step 3: Dilution (C₁V₁ = C₂V₂) → V₁ = (0.02 × 100 mL) / 0.10 = 20.0 mL',
      'Step 4: DF = 100 mL / 20.0 mL = 5   (0.10 M ÷ 5 = 0.02 M ✓)',
    ],
    commonErrorTip: {
      ar: 'أكثر خطأ شائع هو نسيان تحويل الحجم من mL إلى L في معادلة المولارية (فتنتج كتلة أكبر بـ 1000 ضعف)، أو الخلط بين % w/v (g/100 mL) و mg/mL.',
      en: 'Avoid forgetting mL → L conversion in molarity (causes a 1000× mass error) and never confuse % w/v (g/100 mL) with mg/mL (1% w/v = 10 mg/mL).',
    },
  },

  'acid-base-titration': {
    labId: 'acid-base-titration',
    formulas: [
      'n_a × M_a × V_a = n_b × M_b × V_b   (or  N₁ × V₁ = N₂ × V₂)',
      'm (mg) = V_titrant (mL) × N × Eq.wt (mg/meq)',
      '% Assay = (m_found / m_sample) × 100',
    ],
    variables: [
      { symbol: 'M_a, M_b (mol/L)', meaning: { ar: 'مولارية الحمض والقاعدة', en: 'Acid & base molarity' } },
      { symbol: 'V_a, V_b (mL)', meaning: { ar: 'الحجم بوحدة متماثلة للطرفين', en: 'Matching volume units' } },
      { symbol: 'n_a, n_b', meaning: { ar: 'عدد البروتونات H⁺ أو OH⁻ المكافئة', en: 'Equivalents per mole (H⁺ / OH⁻)' } },
      { symbol: 'N, Eq.wt', meaning: { ar: 'العيارية والوزن المكافئ', en: 'Normality & equivalent weight' } },
    ],
    exampleTitle: {
      ar: 'مثال قياسي عام: معايرة 20.0 mL من حمض أحادي البروتون بـ 25.0 mL من NaOH 0.100 M',
      en: 'Generic Textbook Example: Titrate 20.0 mL monoprotic acid with 25.0 mL of 0.100 M NaOH',
    },
    exampleSteps: [
      'Step 1: n_a = 1, n_b = 1, V_a = 20.0 mL, V_b = 25.0 mL, M_b = 0.100 M',
      'Step 2: M_a = (n_b × M_b × V_b) / (n_a × V_a)',
      'Step 3: M_a = (1 × 0.100 × 25.0) / (1 × 20.0) = 0.125 M',
      'Step 4: If Eq.wt = 60.0 mg/meq → m = 25.0 × 0.100 × 60.0 = 150.0 mg',
    ],
    commonErrorTip: {
      ar: 'تحقق دائماً من عدد البروتونات n (مثلاً H₂SO₄ يعطي n = 2)، واطرح حجم الشاهد (Blank) عند الحاجة، وحافظ على نفس وحدة الحجم على طرفي المعادلة.',
      en: 'Always verify stoichiometric equivalents n (e.g., H₂SO₄ has n = 2), subtract any blank volume, and keep volume units identical on both sides.',
    },
  },

  'redox-titration': {
    labId: 'redox-titration',
    formulas: [
      'N₁ × V₁ = N₂ × V₂   (moles e⁻ lost = moles e⁻ gained)',
      'a · M_ox · V_ox = b · M_red · V_red   (ratio from balanced redox eq.)',
      'm_analyte (mg) = V_titrant (mL) × N_titrant × Eq.wt (mg/meq)',
    ],
    variables: [
      { symbol: 'N_titrant (eq/L)', meaning: { ar: 'عيارية المعاير (مثل KMnO₄ أو Na₂S₂O₃)', en: 'Titrant normality' } },
      { symbol: 'V_titrant (mL)', meaning: { ar: 'حجم المعاير عند نقطة التكافؤ', en: 'Endpoint titrant volume' } },
      { symbol: 'a, b', meaning: { ar: 'معاملات النسبة المولية من المعادلة الموزونة', en: 'Balanced molar ratio coefficients' } },
      { symbol: 'Eq.wt', meaning: { ar: 'الكتلة المولية مقسومة على عدد الإلكترونات المنقولة', en: 'MW divided by electrons transferred' } },
    ],
    exampleTitle: {
      ar: 'مثال قياسي عام: نسبة 2:5 بين المؤكسد (0.020 M) والمختزل في حجم 25.0 mL (مستهلك = 15.0 mL)',
      en: 'Generic Textbook Example: 2:5 molar redox ratio (titrant 0.020 M, 15.0 mL; sample 25.0 mL)',
    },
    exampleSteps: [
      'Step 1: mol(ox) = 0.020 mol/L × 0.0150 L = 3.00 × 10⁻⁴ mol',
      'Step 2: Apply 2:5 ratio → mol(red) = mol(ox) × (5 / 2) = 7.50 × 10⁻⁴ mol',
      'Step 3: M(red) = 7.50 × 10⁻⁴ mol / 0.0250 L = 0.0300 M',
      'Step 4: Cross-check via normality: N_ox = 0.020 × 5 = 0.100 N; N_red = 0.100 × 15 / 25 = 0.0600 N',
    ],
    commonErrorTip: {
      ar: 'الخلط بين المولارية (M) والعيارية (N) يضرب النتيجة في 2 أو 5 خطأً؛ في معايرات KMnO₄ (وسط حمضي) يُنقل 5 إلكترونات لكل مول MnO₄⁻.',
      en: 'Confusing molarity (M) with normality (N) introduces a 2× or 5× error; KMnO₄ in acid transfers 5 e⁻ per mole (N = 5 × M).',
    },
  },

  'uv-vis-beer-lambert': {
    labId: 'uv-vis-beer-lambert',
    formulas: [
      'A = ε · l · c',
      'Single-point: C_u = (A_u / A_s) × C_s × DF',
      'Linear curve (y = m·x + b): C_u = ((A_u − b) / m) × DF',
    ],
    variables: [
      { symbol: 'A', meaning: { ar: 'الامتصاصية عند λ_max (بدون وحدة)', en: 'Absorbance at λ_max (unitless)' } },
      { symbol: 'ε (L·mol⁻¹·cm⁻¹)', meaning: { ar: 'معامل الامتصاص المولي', en: 'Molar absorptivity' } },
      { symbol: 'l (cm)', meaning: { ar: 'طول مسار الضوء في الكوفيت (عادة 1.0 cm)', en: 'Cuvette path length (typically 1.0 cm)' } },
      { symbol: 'c, C_u, C_s', meaning: { ar: 'التركيز المولي أو الكتلي (mg/L = ppm)', en: 'Molar or mass concentration' } },
      { symbol: 'DF', meaning: { ar: 'عامل تخفيف العينة قبل القياس', en: 'Sample dilution factor' } },
    ],
    exampleTitle: {
      ar: 'مثال قياسي عام: امتصاصية A = 0.420 لمعيار منحنى y = 0.040x + 0.020 مع تخفيف DF = 5',
      en: 'Generic Textbook Example: A = 0.420 on curve y = 0.040x + 0.020 (mg/L) with DF = 5',
    },
    exampleSteps: [
      'Step 1: Subtract intercept → A_u − b = 0.420 − 0.020 = 0.400',
      'Step 2: Divide by slope → C_diluted = 0.400 / 0.040 = 10.0 mg/L',
      'Step 3: Multiply by DF → C_original = 10.0 × 5 = 50.0 mg/L (50.0 ppm)',
      'Step 4: Beer–Lambert check if ε = 1000, l = 1 cm → c = 0.400 / 1000 = 4.00 × 10⁻⁴ M',
    ],
    commonErrorTip: {
      ar: 'لا تنسَ طرح الصفر (Blank) والضرب في عامل التخفيف DF، وتأكد أن الامتصاصية ضمن المدى الخطي (عادة 0.1 – 1.0 AU).',
      en: 'Never forget to zero with the blank, multiply by DF to recover original concentration, and stay inside the linear range (~0.1–1.0 AU).',
    },
  },

  'bradford-protein-assay': {
    labId: 'bradford-protein-assay',
    formulas: [
      'A₅₉₅ = m · C_std + b   (linear regression of BSA standards)',
      'C_diluted (µg/mL) = (A_sample − b) / m',
      'C_original = C_diluted × DF   |   1 mg/mL = 1000 µg/mL',
    ],
    variables: [
      { symbol: 'A₅₉₅', meaning: { ar: 'الامتصاصية المصحّحة بالشاهد عند 595 nm', en: 'Blank-corrected absorbance at 595 nm' } },
      { symbol: 'm, b', meaning: { ar: 'ميل وتقاطع منحنى BSA القياسي', en: 'Slope & intercept of BSA curve' } },
      { symbol: 'DF', meaning: { ar: 'عامل التخفيف (V_final / V_aliquot)', en: 'Dilution factor' } },
    ],
    exampleTitle: {
      ar: 'مثال قياسي عام: A₅₉₅ = 0.460 ومنحنى y = 0.0020x + 0.060 مع تخفيف 1:10',
      en: 'Generic Textbook Example: A₅₉₅ = 0.460, curve y = 0.0020x + 0.060 (µg/mL), 1:10 dilution',
    },
    exampleSteps: [
      'Step 1: C_diluted = (0.460 − 0.060) / 0.0020 = 0.400 / 0.0020 = 200 µg/mL',
      'Step 2: Apply DF = 10 → C_original = 200 × 10 = 2000 µg/mL',
      'Step 3: Convert units → 2000 µg/mL ÷ 1000 = 2.00 mg/mL',
    ],
    commonErrorTip: {
      ar: 'تأكد من تطابق وحدة المحور السيني (µg/mL أم µg/tube) قبل حساب DF؛ ونسيان التحويل من µg/mL إلى mg/mL يضخّم النتيجة 1000 ضعف.',
      en: 'Confirm the x-axis unit (µg/mL vs. µg/well) before applying DF, and divide by 1000 when reporting µg/mL as mg/mL.',
    },
  },

  'chem-hplc-paracetamol-assay': {
    labId: 'chem-hplc-paracetamol-assay',
    formulas: [
      'C_std = (W_std_mg × P_frac × (1 − LOD_frac)) / V_std_mL × (1 / DF_std)',
      'C_u = (A_spl / A_std) × C_std × DF_spl',
      '% Assay = (A_spl / A_std) × (W_std / W_spl) × (V_spl / V_std) × P_std (%)',
    ],
    variables: [
      { symbol: 'A_spl, A_std', meaning: { ar: 'مساحة قمة العينة والمعيار القياسي', en: 'Peak area of sample & standard' } },
      { symbol: 'W_std, W_spl (mg)', meaning: { ar: 'الوزن التحليلي الدقيق للمعيار والعينة', en: 'Accurately weighed masses (mg)' } },
      { symbol: 'P_std, LOD', meaning: { ar: 'نقاوة المعيار المرجعي ونسبة الرطوبة', en: 'RS purity & loss on drying' } },
      { symbol: 'V_std, V_spl (mL)', meaning: { ar: 'الحجم النهائي الكلي مع عوامل التخفيف', en: 'Effective total dilution volumes' } },
    ],
    exampleTitle: {
      ar: 'مثال قياسي عام: A_std = 2000، A_spl = 1980، وزن متماثل 50.0 mg في 100 mL، نقاوة RS = 99.5%',
      en: 'Generic Textbook Example: A_std = 2000, A_spl = 1980, W_std = W_spl = 50.0 mg in 100 mL, RS = 99.5%',
    },
    exampleSteps: [
      'Step 1: Area ratio = 1980 / 2000 = 0.9900',
      'Step 2: Weight & volume ratio = (50.0 / 50.0) × (100 / 100) = 1.000',
      'Step 3: % Assay = 0.9900 × 1.000 × 99.5% = 98.5%',
      'Step 4: If RS has LOD = 1.0%, multiply by (1 − 0.01) → 98.5% × 0.99 = 97.5%',
    ],
    commonErrorTip: {
      ar: 'لا تتجاهل تصحيح نقاوة المعيار المرجعي ورطوبته (LOD)، وتأكد من أن نسبة الأوزان (W_std / W_spl) ليست معكوسة، وتحقق من وحدة mg/mL مقابل µg/mL.',
      en: 'Always apply RS purity/LOD correction, double-check that W_std / W_spl is not inverted, and keep volume/dilution units consistent.',
    },
  },

  'usp-dissolution-paddle': {
    labId: 'usp-dissolution-paddle',
    formulas: [
      'C_u (mg/mL) = (A_u / A_s) × C_s (mg/mL) × DF',
      'Mass_dissolved (mg) = C_u (mg/mL) × V_vessel (mL)',
      '% Release = ((C_u × V_vessel_mL × DF) / Label_Claim_mg) × 100',
    ],
    variables: [
      { symbol: 'C_u, C_s', meaning: { ar: 'تركيز العينة والقياسي (يجب أن تتطابق الوحدة)', en: 'Sample & standard conc. (matching units)' } },
      { symbol: 'V_vessel (mL)', meaning: { ar: 'حجم وسط الانحلال في الوعاء (مثل 900 mL)', en: 'Dissolution medium volume (e.g., 900 mL)' } },
      { symbol: 'DF', meaning: { ar: 'عامل تخفيف العينة المسحوبة للقياس', en: 'Aliquot dilution factor' } },
      { symbol: 'Label_Claim (mg)', meaning: { ar: 'الجرعة المعلنة للقرص بالمليغرام', en: 'Tablet label claim (mg)' } },
    ],
    exampleTitle: {
      ar: 'مثال قياسي عام: قرص 500 mg في 900 mL، تركيز مخفّف 0.045 mg/mL، تخفيف DF = 10',
      en: 'Generic Textbook Example: 500 mg tablet in 900 mL, diluted reading 0.045 mg/mL, DF = 10',
    },
    exampleSteps: [
      'Step 1: C_vessel = 0.045 mg/mL × 10 = 0.450 mg/mL',
      'Step 2: Mass_dissolved = 0.450 mg/mL × 900 mL = 405.0 mg',
      'Step 3: % Release = (405.0 mg / 500 mg) × 100 = 81.0%',
      'Step 4: If reading is in µg/mL, divide by 1000 first (45.0 µg/mL = 0.045 mg/mL)',
    ],
    commonErrorTip: {
      ar: 'أكثر خطأ فادح هو ضرب تركيز بـ µg/mL مباشرة في 900 mL وقسمته على Label_Claim بالـ mg (خطأ 1000×)، أو نسيان عامل التخفيف DF.',
      en: 'The #1 error is mixing µg/mL with Label_Claim in mg (1000× error) or forgetting DF. Convert µg/mL → mg/mL (÷ 1000) before multiplying by V_vessel.',
    },
  },

  'usp81-well-diffusion': {
    labId: 'usp81-well-diffusion',
    formulas: [
      'm_RS (mg) = (C_target (µg/mL) × V_flask (mL)) / P_RS (µg/mg)',
      'C_stock (µg/mL) = (m_weighed (mg) × P_RS (µg/mg)) / V_flask (mL)',
      'Dilution: C₁ × V₁ = C₂ × V₂   (e.g., 400 → 20 → 10 µg/mL)',
    ],
    variables: [
      { symbol: 'm_RS (mg)', meaning: { ar: 'وزن المعيار المرجعي المصحّح للفعالية والرطوبة', en: 'Potency-corrected RS mass (mg)' } },
      { symbol: 'P_RS (µg/mg)', meaning: { ar: 'الفعالية المعتمدة للمعيار على أساس as-is', en: 'Certified as-is RS potency' } },
      { symbol: 'V_flask (mL)', meaning: { ar: 'حجم الدورق الحجمي (100 mL)', en: 'Volumetric flask volume' } },
      { symbol: 'C_stock (µg/mL)', meaning: { ar: 'تركيز المحلول الأم الفعلي', en: 'Actual stock concentration' } },
    ],
    exampleTitle: {
      ar: 'مثال قياسي عام: تحضير 100 mL من محلول 400 µg/mL باستخدام معيار فعاليته 960 µg/mg ثم تخفيف إلى 20 و 10 µg/mL',
      en: 'Generic Textbook Example: 100 mL of 400 µg/mL stock from 960 µg/mg RS, then dilute to 20 & 10 µg/mL',
    },
    exampleSteps: [
      'Step 1: Total activity needed = 400 µg/mL × 100 mL = 40,000 µg',
      'Step 2: m_RS = 40,000 µg ÷ 960 µg/mg = 41.7 mg',
      'Step 3: 1:20 dilution → V₁ = (20 × 10 mL) / 400 = 0.50 mL stock + 9.50 mL buffer → 20 µg/mL',
      'Step 4: 1:2 dilution → 5.0 mL of 20 µg/mL + 5.0 mL buffer → 10 µg/mL (R = 2)',
    ],
    commonErrorTip: {
      ar: 'استخدام 40.0 mg افتراضياً دون تصحيح فعالية المعيار (P_RS / LOD) يُحدث انزياحاً منهجياً في جميع التراكيز. معادلات حساب الفعالية البيولوجية (2+2 و5 نقاط) معروضة أدناه.',
      en: 'Weighing a nominal 40.0 mg without RS potency/LOD correction biases every downstream dose. See the full 2+2 and 5-point potency equations immediately below.',
    },
  },
  'tlc-rf-chromatography': {
    labId: 'tlc-rf-chromatography',
    formulas: [
      'Rf = d_spot / d_front   (dimensionless, 0.00 ≤ Rf ≤ 1.00)',
      '% w/v = (g solute / mL solution) × 100   |   1.0% w/v = 10.0 mg/mL = 10,000 ppm',
      'C₁ × V₁ = C₂ × V₂   |   DF = V_final / V_aliquot',
    ],
    variables: [
      { symbol: 'd_spot (mm / cm)', meaning: { ar: 'المسافة من خط الرصاص (Origin) إلى مركز البقعة', en: 'Distance from pencil origin line to spot center' } },
      { symbol: 'd_front (mm / cm)', meaning: { ar: 'المسافة من خط الرصاص إلى جبهة المذيب', en: 'Distance from pencil origin line to solvent front' } },
      { symbol: 'Rf', meaning: { ar: 'معامل الاحتباس (لاوحدي، يُقاس بنفس الوحدة)', en: 'Retention factor (unitless, matching numerator/denominator units)' } },
      { symbol: 'C₁, C₂ (mg/mL)', meaning: { ar: 'تركيز المحلول الأم والتركيز المطلوب لمعيار الحد 1%', en: 'Stock and target limit-standard concentrations' } },
      { symbol: 'V₁, V₂ (mL / µL)', meaning: { ar: 'الحجم المسحوب والحجم النهائي', en: 'Aliquot volume and final volume' } },
    ],
    exampleTitle: {
      ar: 'مثالان قياسيان عامان (غير مرتبطين بالمجهول U): حساب Rf + تخفيف معيار حد 1%',
      en: 'Generic Textbook Examples (Independent of Unknown U): Rf & 1% Limit Dilution',
    },
    exampleSteps: [
      '— Calculation 1 (Retention Factor Rf):',
      'Step 1: d_front = 80.0 mm (8.0 cm) from pencil origin line',
      'Step 2: d_spot = 44.0 mm (4.4 cm) from pencil origin line',
      'Step 3: Rf = 44.0 mm / 80.0 mm = 0.55  (matching units!)',
      '— Calculation 2 (1% Impurity Limit Dilution, C₁V₁ = C₂V₂):',
      'Step 1: Stock C₁ = 10.0 mg/mL (100 mg in 10.0 mL = 1.0% w/v)',
      'Step 2: Target limit C₂ = 0.10 mg/mL in V₂ = 10.0 mL',
      'Step 3: V₁ = (0.10 × 10.0) / 10.0 = 0.10 mL = 100 µL  (DF = 100)',
    ],
    commonErrorTip: {
      ar: 'تجنّب خلط mm مع cm (مثل 44.0 / 8.0 = 5.5 خطأ!)، وقِس دائماً من خط الرصاص (Origin) لا من الحافة السفلية للصفيحة، ولا تنسَ أن وزن المعايير الصلبة يخضع للمعيار A (ميزان HPLC التحليلي).',
      en: 'Never mix mm and cm (44.0 / 8.0 = 5.5 is wrong!), always zero the ruler at the pencil origin line (not the plate edge), and note that solid reference standard weighing follows Standard A (HPLC analytical balance).',
    },
  },
  'aspirin-synthesis-lab': {
    labId: 'aspirin-synthesis-lab',
    formulas: [
      'n = m / MW   |   m(AA) = V(AA) × d(AA)   (d = 1.08 g/mL)',
      'm_theo = n_limiting × MW_aspirin   (MW_ASA = 180.16 g/mol)',
      '% Yield = (m_dry / m_theo) × 100   |   % w/v = (g solute / mL solution) × 100',
    ],
    variables: [
      { symbol: 'MW_SA = 138.12 g/mol', meaning: { ar: 'الكتلة المولية لحمض الساليسيليك', en: 'Molar mass of salicylic acid (C₇H₆O₃)' } },
      { symbol: 'MW_AA = 102.09 g/mol', meaning: { ar: 'الكتلة المولية لانهيدريد الأسيتيك (الكثافة 1.08 g/mL)', en: 'Molar mass of acetic anhydride (C₄H₆O₃, d = 1.08 g/mL)' } },
      { symbol: 'MW_ASA = 180.16 g/mol', meaning: { ar: 'الكتلة المولية للأسبرين (حمض أسيتيل الساليسيليك)', en: 'Molar mass of aspirin (C₉H₈O₄)' } },
      { symbol: 'n_limiting (mol)', meaning: { ar: 'عدد مولات الكاشف المحدّ (الأقل مولياً في نسبة 1:1)', en: 'Moles of limiting reagent (smallest mole amount in 1:1 stoichiometry)' } },
      { symbol: 'm_dry (g)', meaning: { ar: 'كتلة بلورات الأسبرين المجففة تماماً (ليس الرطبة)', en: 'Mass of fully dried recrystallized aspirin crystals' } },
    ],
    exampleTitle: {
      ar: 'مثالان قياسيان عامان (مستقلان عن قيم الامتحان): الكاشف المحدّ/% المردود + تحضير 1.0% w/v FeCl₃',
      en: 'Generic Textbook Examples (Independent of Exam Case): Limiting Reagent / % Yield & 1.0% w/v FeCl₃',
    },
    exampleSteps: [
      '— Calculation 1 (Limiting Reagent, Theoretical Yield & % Yield):',
      'Given: 3.00 g SA (MW 138.12) + 6.0 mL AA (d = 1.08 g/mL, MW 102.09), dry isolated = 3.13 g',
      'Step 1: n_SA = 3.00 / 138.12 = 0.02172 mol   (LIMITING reagent, 1:1)',
      'Step 2: m_AA = 6.0 × 1.08 = 6.48 g  →  n_AA = 6.48 / 102.09 = 0.06347 mol   (EXCESS ~2.9×)',
      'Step 3: m_theo = 0.02172 × 180.16 = 3.913 g ASA',
      'Step 4: % Yield = (3.13 / 3.913) × 100 = 80.0%',
      '— Calculation 2 (Preparing 100 mL of 1.0% w/v FeCl₃ Reagent):',
      'Step 1: Mass(anhydrous FeCl₃) = (1.0 / 100) × 100 mL = 1.00 g in 100 mL total solution',
      'Step 2: Note basis! If using hexahydrate FeCl₃·6H₂O (MW 270.30 vs 162.20): 1.00 × (270.30 / 162.20) = 1.67 g in 100 mL to match 1.0% w/v anhydrous FeCl₃ basis (or 1.00 g on the as-is hydrate salt basis — always check your SOP!)',
    ],
    commonErrorTip: {
      ar: 'لا تحسب كتلة انهيدريد الأسيتيك كأن كثافته 1.00 g/mL (بل 1.08 g/mL)، ولا تستخدم وزن بلورات رطبة قد يعطي مردوداً كاذباً >100%؛ وتذكّر أن وزن المواد الصلبة في هذا المختبر يطبّق المعيار A (ميزان HPLC التحليلي + TARE).',
      en: 'Do not assume acetic anhydride density is 1.00 g/mL (use 1.08 g/mL), never weigh wet crystals (false >100% yield!), and note that both SA and dry Aspirin weighings follow Standard A (HPLC analytical balance + explicit TARE).',
    },
  },

  'enzyme-engineering-lab': {
    labId: 'enzyme-engineering-lab',
    formulas: [
      'm (g) = C (mol/L) × MW (g/mol) × V (L)   |   C₁ × V₁ = C₂ × V₂',
      'Activity (U/mL) = (µmol product / min) × (1 / V_enzyme_mL) × DF',
      'Specific Activity (U/mg) = Activity (U/mL) / Protein Conc (mg/mL)',
      'v = (Vmax · [S]) / (Km + [S])   |   1/v = (Km / Vmax) · (1/[S]) + 1/Vmax',
      'Lipase U/mL = ((V_NaOH_mL × N_NaOH × 1000) / (t_min × V_enz_mL)) × DF',
      'Rate (µmol/min) = ((ΔA/min × V_total_L) / (ε × l)) × 10⁶   |   % Inh = ((R_ctrl − R_inh) / R_ctrl) × 100',
    ],
    variables: [
      { symbol: 'C, MW, V', meaning: { ar: 'المولارية، الكتلة المولية، والحجم باللتر', en: 'Molarity (mol/L), molar mass (g/mol), volume (L)' } },
      { symbol: 'DF', meaning: { ar: 'عامل التخفيف للمستخلص الإنزيمي', en: 'Enzyme extract dilution factor' } },
      { symbol: 'U/mL · U/mg', meaning: { ar: 'الفعالية الحجمية والفعالية النوعية', en: 'Volumetric activity and specific activity' } },
      { symbol: 'Km, Vmax', meaning: { ar: 'ثابت ميكايليس والسرعة القصوى', en: 'Michaelis constant (mM) and max velocity (U/mL)' } },
      { symbol: 'ε, l, N_NaOH', meaning: { ar: 'معامل الامتصاص المولي، طول المسار الضوئي، وعيارية القاعدة', en: 'Molar extinction coeff., path length (cm), NaOH normality' } },
    ],
    exampleTitle: {
      ar: 'أمثلة قياسية عامة (مستقلة عن الامتحان): المنظّم + U/mL + Michaelis–Menten + توسعة المرحلة 2',
      en: 'Generic Textbook Examples (No Exam Leaks): Buffer + U/mL + Kinetics + Phase 2 Assays',
    },
    exampleSteps: [
      '— Example 1 (Extraction Buffer Molarity — 100 mL of 0.05 M KH₂PO₄, MW = 136.09 g/mol):',
      'Step 1: Convert volume: V = 100 mL ÷ 1000 = 0.10 L',
      'Step 2: m = 0.05 mol/L × 136.09 g/mol × 0.10 L = 0.680 g  (never forget mL → L!)',
      'Step 3: Adjust pH with cold buffer electrode on MagneticStirrerBeaker (C₁V₁ = C₂V₂ if diluting stock)',
      '— Example 2 (Activity U/mL & Specific Activity U/mg):',
      'Given: 0.10 mL enzyme (DF = 10) yields 0.40 µmol product in 2.0 min (0.20 µmol/min); protein = 2.0 mg/mL',
      'Step 1: Activity = (0.20 µmol/min ÷ 0.10 mL) × 10 = 20.0 U/mL',
      'Step 2: Specific Activity = 20.0 U/mL ÷ 2.0 mg/mL = 10.0 U/mg',
      '— Example 3 (Michaelis–Menten & Lineweaver–Burk):',
      'Given: Vmax = 100 U/mL, Km = 5.0 mM, [S] = 5.0 mM',
      'Step 1: v = (100 × 5.0) / (5.0 + 5.0) = 50.0 U/mL   (exactly Vmax / 2!)',
      'Step 2: Double-reciprocal: 1/[S] = 0.20 mM⁻¹, 1/v = 0.020 (U/mL)⁻¹',
      '— Example 4 (Lipase FFA Titration Activity):',
      'Given: V_NaOH = 1.20 mL, N = 0.010, t = 10.0 min, V_enz = 1.00 mL, DF = 5',
      'Step 1: U/mL = ((1.20 × 0.010 × 1000) / (10.0 × 1.00)) × 5 = 6.00 U/mL',
      '— Example 5 (LOX / PPO Spectrophotometric Rate via Beer–Lambert):',
      'Given: ΔA₂₃₄/min = 0.050, V_total = 0.003 L, ε₂₃₄ ≈ 25,000 M⁻¹·cm⁻¹, l = 1.0 cm',
      'Step 1: Rate = ((0.050 × 0.003) / 25000) × 10⁶ = 0.006 µmol/min',
      '— Example 6 (Percent Inhibition — Alliinase / PPO):',
      'Given: Control rate = 20.0, Treated rate = 5.0',
      'Step 1: % Inhibition = ((20.0 − 5.0) / 20.0) × 100 = 75.0%',
    ],
    commonErrorTip: {
      ar: 'احذر من: (1) نسيان تحويل mL إلى L، (2) نسيان عامل التخفيف DF عند حساب U/mL، (3) تخطّي TARE قبل الوزن، (4) الخلط بين المثبّط التنافسي وغير التنافسي. ملاحظة علمية (مستخلص قشور الحمضيات citrus_cleaner): هو مستخلص تطبيقي متعدد الإنزيمات وليس إنزيماً نقياً منفرداً؛ الغلي يمسّخ الإنزيمات البروتينية لكنه يُبقي إزالة جزئية للدهون (~48%) بسبب الأحماض العضوية ومركّب D-limonene.',
      en: 'Avoid: (1) dropping mL → L conversion, (2) omitting DF, (3) skipping TARE, (4) swapping competitive vs. non-competitive shifts. Scientific honesty note (citrus_cleaner): fermented orange-peel cleaner is a multi-enzyme applied extract (not a pure single enzyme); boiling denatures crude protein enzymes while organic acids and D-limonene retain partial grease clearing (~48%).',
    },
  },

  'distillation-lle': {
    labId: 'distillation-lle',
    formulas: [
      'q_n = q₀ × [ V_aq / (V_aq + K_D × V_org_step) ]^n   |   % Extracted = ((q₀ − q_n) / q₀) × 100',
      'm (g) = (% w/v × V_mL) / 100',
      '% Recovery = (m_recovered / m_initial) × 100',
      'P_total = x_A·P_A° + (1 − x_A)·P_B°   |   y_A = (x_A·P_A°) / P_total',
    ],
    variables: [
      { symbol: 'q₀, q_n', meaning: { ar: 'الكتلة الابتدائية والمتبقية في الطور المائي', en: 'Initial and remaining aqueous solute mass (g)' } },
      { symbol: 'K_D', meaning: { ar: 'معامل التجزئة بين العضوي والمائي', en: 'Organic/aqueous partition coefficient' } },
      { symbol: 'V_aq, V_org', meaning: { ar: 'حجم الطور المائي والعضوي لكل خطوة', en: 'Aqueous volume and organic volume per step (mL)' } },
      { symbol: 'x_A, y_A', meaning: { ar: 'الكسر المولي في السائل والبخار (راؤول)', en: 'Liquid and vapor mole fractions (Raoult’s Law)' } },
    ],
    exampleTitle: {
      ar: '4 أمثلة قياسية عامة (مستقلة عن الامتحان): K_D + % w/v + % Recovery + راؤول',
      en: '4 Generic Textbook Worked Examples (No Exam Leaks)',
    },
    exampleSteps: [
      '— Example 1 (Multi-Step vs. Single Extraction — q₀ = 10.0 g, V_aq = 100 mL, K_D = 4.0, total V_org = 100 mL):',
      '1×100 mL: q₁ = 10.0 × [100 / (100 + 4.0×100)]¹ = 10.0 × 0.20 = 2.00 g remaining  (80.0% extracted)',
      '2×50 mL:  q₂ = 10.0 × [100 / (100 + 4.0×50)]²  = 10.0 × (1/3)² = 1.11 g remaining (88.9% extracted)',
      '— Example 2 (Preparing 200 mL of 5.0% w/v NaHCO₃):',
      'Step 1: m = (5.0 × 200) / 100 = 10.0 g NaHCO₃ in 200 mL total solution',
      'Step 2: Equivalent = 50.0 mg/mL = 50,000 ppm ≈ 0.595 M (MW = 84.01 g/mol)',
      '— Example 3 (% Recovery of Isolated Solid):',
      'Given: m_initial = 2.50 g, m_recovered = 2.15 g',
      'Step 1: % Recovery = (2.15 / 2.50) × 100 = 86.0%',
      '— Example 4 (Raoult’s Law Vapor Enrichment):',
      'Given: x_A = 0.50, P_A° = 600 mmHg, P_B° = 200 mmHg',
      'Step 1: P_total = (0.50 × 600) + (0.50 × 200) = 300 + 100 = 400 mmHg',
      'Step 2: y_A = 300 / 400 = 0.75   (vapor is enriched in the more volatile component A!)',
    ],
    commonErrorTip: {
      ar: 'احذر من الخلط بين EtOAc (0.90 g/mL أعلى) و CH₂Cl₂ (1.33 g/mL أسفل)، ولا تنسَ ضغط TARE قبل وزن Na₂SO₄ وحمض البنزويك المجفّف، وتوقف قبل أن يصبح دورق التقطير جافاً (<10%).',
      en: 'Never confuse EtOAc (0.90 g/mL TOP) with CH₂Cl₂ (1.33 g/mL BOTTOM), always press TARE before weighing Na₂SO₄ and dried solid, and stop distillation before dryness (<10% heel).',
    },
  },
};

export function getConcentrationGuide(labId: string | null | undefined): ConcentrationGuideEntry | null {
  if (!labId) return null;
  return CONCENTRATION_GUIDES[labId] ?? null;
}

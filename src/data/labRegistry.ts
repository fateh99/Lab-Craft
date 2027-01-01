/**
 * Single source-of-truth registry for all LabCraft simulations.
 * Pure standalone module (zero internal imports) to prevent circular dependencies.
 * Consolidates all legacy labs, instrument simulators, in-development placeholders,
 * and the 5 Wave-1 Analytical & General Chemistry labs.
 */

export type LabDomain =
  | 'pharmaceutical-qc'
  | 'microbiology'
  | 'analytical-chemistry'
  | 'clinical-diagnostics'
  | 'molecular-biotech'
  | 'industrial-qc';

export type ReadinessTier = 'release-ready' | 'needs-upgrade';

export interface LabRegistryEntry {
  id: string;
  slug: string;
  title: { ar: string; en: string };
  domain: LabDomain;
  /** Optional secondary catalog/roadmap tags (e.g. organic-biochem, analytical-chem). */
  secondaryTags?: string[];
  standards: string[];
  /** True ONLY for microbiology / culture-media labs that use selective or differential media guides. */
  hasMediaGuide: boolean;
  /** True for quantitative, analytical chemistry, or QC calculation labs that expose the scientific calculator. */
  hasCalculator: boolean;
  /** True ONLY for Wave-1+ labs with full consequence physics engines; false for wrapper-level legacy labs. */
  hasFullExamPhysics: boolean;
  readinessTier: ReadinessTier;
}

export const LAB_REGISTRY: readonly LabRegistryEntry[] = [
  // =========================================================================
  // WAVE-1 ANALYTICAL & GENERAL CHEMISTRY LABS (Full Consequence Physics)
  // =========================================================================
  {
    id: 'standard-solution-dilution',
    slug: 'standard-solution-dilution',
    title: {
      ar: 'تحضير المحاليل القياسية والتخفيف الكمي (CuSO₄·5H₂O)',
      en: 'Standard Solutions Preparation & Quantitative Dilution',
    },
    domain: 'analytical-chemistry',
    standards: ['USP <41>', 'ISO 1042', 'Class A'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: true,
    readinessTier: 'release-ready',
  },
  {
    id: 'calorimetry-thermochemistry',
    slug: 'calorimetry-thermochemistry',
    title: {
      ar: 'المسعرات والكيمياء الحرارية (ΔH)',
      en: 'Calorimetry & Thermochemistry (ΔH)',
    },
    domain: 'analytical-chemistry',
    standards: ['ASTM E967', 'Constant-Pressure Calorimetry'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: true,
    readinessTier: 'release-ready',
  },
  {
    id: 'iodine-clock-kinetics',
    slug: 'iodine-clock-kinetics',
    title: {
      ar: 'تفاعل ساعة اليود وحركية التفاعل الكيميائي',
      en: 'Iodine Clock Reaction & Chemical Kinetics',
    },
    domain: 'analytical-chemistry',
    standards: ['Initial Rates', 'Arrhenius Kinetics'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: true,
    readinessTier: 'release-ready',
  },
  {
    id: 'equilibrium-ksp-qualitative',
    slug: 'equilibrium-ksp-qualitative',
    title: {
      ar: 'الاتزان الكيميائي وثابت K_sp والتحليل النوعي للكاتيونات',
      en: 'Chemical Equilibrium, K_sp & Qualitative Cation Analysis',
    },
    domain: 'analytical-chemistry',
    standards: ['Le Chatelier', 'Selective K_sp', 'Cation Scheme'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: true,
    readinessTier: 'release-ready',
  },
  {
    id: 'redox-titration',
    slug: 'redox-titration',
    title: {
      ar: 'معايرة الأكسدة والاختزال: البرمنغنات واليودية',
      en: 'Redox Titration: Permanganometry & Iodometry',
    },
    domain: 'analytical-chemistry',
    standards: ['USP <541>', 'KMnO₄ 2:5 / 1:5', 'Iodometry 1:2'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: true,
    readinessTier: 'release-ready',
  },
  {
    id: 'uv-vis-beer-lambert',
    slug: 'uv-vis-beer-lambert',
    title: {
      ar: 'مطياف الأشعة فوق البنفسجية–المرئية وقانون بير–لامبرت',
      en: 'UV-Vis Spectrophotometry & Beer-Lambert Law',
    },
    domain: 'analytical-chemistry',
    standards: ['USP <857>', 'Beer-Lambert A = ε·b·C', 'KMnO₄ 525 nm'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: true,
    readinessTier: 'release-ready',
  },
  {
    id: 'biomolecules-qualitative-tests',
    slug: 'biomolecules-qualitative-tests',
    title: {
      ar: 'الكشف النوعي عن الجزيئات الحيوية',
      en: 'Qualitative Biomolecules Assay',
    },
    domain: 'analytical-chemistry',
    standards: ['Benedict Cu₂O', 'Biuret CuSO₄', 'Lugol I₂/KI', 'Sudan III'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: true,
    readinessTier: 'release-ready',
  },
  {
    id: 'bradford-protein-assay',
    slug: 'bradford-protein-assay',
    title: {
      ar: 'فحص برادفورد للبروتين (منحنى معايرة BSA عند 595 nm)',
      en: 'Bradford Protein Assay (BSA Curve at 595 nm)',
    },
    domain: 'analytical-chemistry',
    standards: ['Bradford Coomassie G-250', 'BSA 595 nm', 'USP <1057>'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: true,
    readinessTier: 'release-ready',
  },
  {
    id: 'tlc-rf-chromatography',
    slug: 'tlc-rf-chromatography',
    title: {
      ar: 'كروماتوغرافيا الطبقة الرقيقة (TLC) وحساب Rf',
      en: 'Thin-Layer Chromatography (TLC) & Rf Determination',
    },
    domain: 'analytical-chemistry',
    standards: ['USP <621>', 'Ph. Eur. 2.2.27', 'Silica Gel 60 F₂₅₄'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: true,
    readinessTier: 'release-ready',
  },
  {
    id: 'aspirin-synthesis-lab',
    slug: 'aspirin-synthesis-lab',
    title: {
      ar: 'تخليق الأسبرين وإعادة التبلور ونقطة الانصهار',
      en: 'Aspirin Synthesis, Recrystallization & Melting Point',
    },
    domain: 'analytical-chemistry',
    standards: ['Organic Synthesis', 'FeCl₃ Test', 'M.P. 135–136 °C'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: true,
    readinessTier: 'release-ready',
  },
  {
    id: 'plasmid-genetic-circuits',
    slug: 'plasmid-genetic-circuits',
    title: {
      ar: 'الدارات الجينية وتصميم البلازميد',
      en: 'Genetic Circuits & Plasmid Design',
    },
    domain: 'molecular-biotech',
    standards: ['SBOL 3', 'iGEM BioBricks', 'Golden Gate', 'pMB1 / AmpR'],
    hasMediaGuide: false,
    hasCalculator: false,
    hasFullExamPhysics: true,
    readinessTier: 'release-ready',
  },
  {
    id: 'enzyme-engineering-lab',
    slug: 'enzyme-engineering-lab',
    title: {
      ar: 'هندسة الإنزيمات والاستخلاص الاقتصادي والحركية',
      en: 'Enzyme Engineering, Frugal Extraction & Kinetics (#46)',
    },
    domain: 'molecular-biotech',
    standards: ['EC 1.11.1.6', 'EC 3.2.1.1', 'EC 3.4.22.32', 'EC 3.2.1.26', 'Michaelis–Menten'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: true,
    readinessTier: 'release-ready',
  },
  {
    id: 'distillation-lle',
    slug: 'distillation-lle',
    title: {
      ar: 'التقطير التجزيئي والاستخلاص السائل-السائل',
      en: 'Fractional Distillation & Liquid-Liquid Extraction (#12)',
    },
    domain: 'analytical-chemistry',
    secondaryTags: ['organic-biochem', 'analytical-chem'],
    standards: ['Vigreux Column', 'Raoult Law', 'Azeotrope 95.6%', 'Acid-Base LLE', 'K_D Partition'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: true,
    readinessTier: 'release-ready',
  },

  // =========================================================================
  // MICROBIOLOGY & CULTURE-MEDIA LABS
  // =========================================================================
  {
    id: 'micro-isolation-identification',
    slug: 'micro-isolation-identification',
    title: {
      ar: 'العزل الميكروبي والتشخيص التفريقي',
      en: 'Microbial Isolation & Differential Identification',
    },
    domain: 'microbiology',
    standards: ['USP <61>', 'USP <62>', 'EP 2.6.12', 'EP 2.6.13'],
    hasMediaGuide: true,
    hasCalculator: false,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'micro-gram-stain',
    slug: 'micro-gram-stain',
    title: {
      ar: 'صبغة غرام والمجهر الضوئي ثلاثي الأبعاد',
      en: 'Gram Staining & 3D Optical Microscopy',
    },
    domain: 'microbiology',
    standards: ['ASM Gram Stain SOP', 'CLSI M100'],
    hasMediaGuide: true,
    hasCalculator: false,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'rapid-biochem-id',
    slug: 'rapid-biochem-id',
    title: {
      ar: 'منضدة الاختبارات الكيميائية الحيوية السريعة — الكاتالاز والأوكسيداز والكوأغيولاز',
      en: 'Rapid Biochemical Identification Bench — Catalase, Oxidase & Coagulase',
    },
    domain: 'microbiology',
    standards: ['CLSI M35', 'ASM Rapid Biochem ID'],
    hasMediaGuide: true,
    hasCalculator: false,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'imvic-tsi-id',
    slug: 'imvic-tsi-id',
    title: {
      ar: 'التعريف الكيميائي الحيوي للأمعائيات — سلسلة IMViC ووسط TSI ثلاثي السكر (USP <62> / ISO 21528)',
      en: 'Enterobacteriaceae Biochemical Identification — IMViC Series & TSI Agar (USP <62> / ISO 21528)',
    },
    domain: 'microbiology',
    standards: ['USP <62>', 'ISO 21528', 'CLSI'],
    hasMediaGuide: true,
    hasCalculator: false,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'ziehl-neelsen-afb',
    slug: 'ziehl-neelsen-afb',
    title: {
      ar: 'صبغة تسيل–نيلسن للعصيات المقاومة للحمض — Ziehl-Neelsen AFB (WHO / CLSI M48)',
      en: 'Ziehl-Neelsen Acid-Fast Staining — AFB Microscopy (WHO / CLSI M48)',
    },
    domain: 'microbiology',
    standards: ['WHO AFB', 'CLSI M48'],
    hasMediaGuide: true,
    hasCalculator: false,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'kirby-bauer-ast',
    slug: 'kirby-bauer-ast',
    title: {
      ar: 'اختبار حساسية المضادات الحيوية — طريقة انتشار الأقراص (كيربي-باور CLSI M02 / M100)',
      en: 'Antibiotic Susceptibility Testing — Kirby-Bauer Disk Diffusion (CLSI M02 / M100)',
    },
    domain: 'clinical-diagnostics',
    standards: ['CLSI M02', 'CLSI M100', 'EUCAST'],
    hasMediaGuide: true,
    hasCalculator: false,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'urine-culture-cled',
    slug: 'urine-culture-cled',
    title: {
      ar: 'زرع البول الكمي باللوب المعايَر على وسط CLED Agar (ASM / UK SMI B 41)',
      en: 'Quantitative Urine Culture — Calibrated Loop on CLED Agar (ASM / UK SMI B 41)',
    },
    domain: 'clinical-diagnostics',
    standards: ['ASM', 'UK SMI B 41'],
    hasMediaGuide: true,
    hasCalculator: false,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'mic-broth-microdilution',
    slug: 'mic-broth-microdilution',
    title: {
      ar: 'التركيز المثبّط الأصغري MIC — التخفيف الميكروي في صفيحة 96 بئراً (CLSI M07 / M100)',
      en: 'Minimum Inhibitory Concentration (MIC) — 96-Well Broth Microdilution (CLSI M07 / M100)',
    },
    domain: 'clinical-diagnostics',
    standards: ['CLSI M07', 'CLSI M100', 'ISO 20776-1'],
    hasMediaGuide: true,
    hasCalculator: true,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },

  // =========================================================================
  // ANALYTICAL CHEMISTRY & INSTRUMENTS
  // =========================================================================
  {
    id: 'chem-hplc-paracetamol-assay',
    slug: 'chem-hplc-paracetamol-assay',
    title: {
      ar: 'فحص HPLC الكمي للباراسيتامول',
      en: 'Quantitative HPLC Assay (Paracetamol)',
    },
    domain: 'analytical-chemistry',
    standards: ['USP <621>', 'BP Paracetamol Assay'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'chem-mobile-phase-prep',
    slug: 'chem-mobile-phase-prep',
    title: {
      ar: 'تحضير الطور المتحرك والمحلول المنظم',
      en: 'Mobile Phase & Buffer Preparation',
    },
    domain: 'analytical-chemistry',
    standards: ['USP <621>'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'usp-dissolution-paddle',
    slug: 'usp-dissolution-paddle',
    title: {
      ar: 'فحص الانحلال الدوائي — السلة والمجداف (USP <711>) والتحليل الكمي',
      en: 'USP <711> Dissolution (Basket & Paddle) & Analytical Routing',
    },
    domain: 'pharmaceutical-qc',
    standards: ['USP <711>'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'acid-base-titration',
    slug: 'acid-base-titration',
    title: {
      ar: 'المعايرة الحمضية-القاعدية ومقياس pH',
      en: 'Acid-Base Titration & pH Meter',
    },
    domain: 'analytical-chemistry',
    standards: ['USP <541>', 'ISO Volumetric'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: true,
    readinessTier: 'release-ready',
  },
  {
    id: 'pharma-hplc-assay',
    slug: 'pharma-hplc-assay',
    title: {
      ar: 'تشغيل جهاز HPLC ومعايرة الطور المتحرك',
      en: 'HPLC Operation & Mobile Phase Assay',
    },
    domain: 'pharmaceutical-qc',
    standards: ['USP <621>', 'ICH Q2(R2)'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'uv-vis-calibration-curve',
    slug: 'uv-vis-calibration-curve',
    title: {
      ar: 'التحليل الطيفي بالـ UV-Vis ومنحنى المعايرة',
      en: 'UV-Vis Spectrophotometry & Calibration Curve',
    },
    domain: 'analytical-chemistry',
    standards: ['USP <857>'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'physics-uv-vis-optics',
    slug: 'physics-uv-vis-optics',
    title: {
      ar: 'مطياف الأشعة فوق البنفسجية UV-Vis',
      en: 'UV-Vis Spectrophotometer',
    },
    domain: 'analytical-chemistry',
    standards: ['USP <857>'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'troubleshoot-hplc-gc',
    slug: 'troubleshoot-hplc-gc',
    title: {
      ar: 'تشخيص أعطال جهاز HPLC',
      en: 'HPLC Troubleshooting',
    },
    domain: 'analytical-chemistry',
    standards: ['USP <621>', 'AIQ'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },

  // =========================================================================
  // PHARMACEUTICAL QC & GMP MICROBIOLOGY
  // =========================================================================
  {
    id: 'lal-gel-clot',
    slug: 'lal-gel-clot',
    title: {
      ar: 'اختبار السموم الداخلية البكتيرية — طريقة الجلطة الهلامية (LAL Gel-Clot)',
      en: 'Bacterial Endotoxins Test — LAL Gel-Clot Method (USP <85>)',
    },
    domain: 'pharmaceutical-qc',
    standards: ['USP <85>', 'EP 2.6.14'],
    hasMediaGuide: false,
    hasCalculator: false,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'sterility-membrane-filtration',
    slug: 'sterility-membrane-filtration',
    title: {
      ar: 'اختبار العقامة الدوائي — الترشيح الغشائي (USP <71> / EP 2.6.1)',
      en: 'Sterility Testing — Membrane Filtration Method (USP <71>)',
    },
    domain: 'pharmaceutical-qc',
    standards: ['USP <71>', 'EP 2.6.1'],
    hasMediaGuide: true,
    hasCalculator: true,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'water-membrane-filtration',
    slug: 'water-membrane-filtration',
    title: {
      ar: 'الترشيح الغشائي للمياه الدوائية المنقاة ومياه الحقن (PW/WFI — USP <1231>)',
      en: 'Pharmaceutical Water Membrane Filtration (PW/WFI — USP <1231>)',
    },
    domain: 'pharmaceutical-qc',
    standards: ['USP <1231>', 'EP 2.2.44', 'ISO 9308-1'],
    hasMediaGuide: true,
    hasCalculator: true,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'usp81-well-diffusion',
    slug: 'usp81-well-diffusion',
    title: {
      ar: 'المعايرة الميكروبيولوجية للمضادات الحيوية والفطرية — آبار الآغار (Ph. Eur. 2.7.2 / USP <81>)',
      en: 'Microbiological Assay of Antibiotics & Antifungals — Agar Wells (Ph. Eur. 2.7.2) / Cylinder-Plate (USP <81>)',
    },
    domain: 'pharmaceutical-qc',
    standards: ['USP <81>', 'Ph. Eur. 2.7.2'],
    hasMediaGuide: true,
    hasCalculator: true,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'growth-promotion-test',
    slug: 'growth-promotion-test',
    title: {
      ar: 'اختبار إنماء الأوساط الغذائية — Growth Promotion Test (GPT · USP <61> / ISO 11133)',
      en: 'Growth Promotion Test of Culture Media — GPT (USP <61> / USP <71> / ISO 11133)',
    },
    domain: 'pharmaceutical-qc',
    standards: ['USP <61>', 'USP <62>', 'USP <71>', 'EP 2.6.12', 'ISO 11133'],
    hasMediaGuide: true,
    hasCalculator: false,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'antimicrobial-effectiveness-test',
    slug: 'antimicrobial-effectiveness-test',
    title: {
      ar: 'اختبار فعالية المواد الحافظة الدوائية — Antimicrobial Effectiveness Testing (AET · USP <51>)',
      en: 'Antimicrobial Effectiveness Testing — Preservative Efficacy (AET · USP <51>)',
    },
    domain: 'pharmaceutical-qc',
    standards: ['USP <51>'],
    hasMediaGuide: true,
    hasCalculator: true,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'cleanroom-em-usp1116',
    slug: 'cleanroom-em-usp1116',
    title: {
      ar: 'المراقبة البيئية للغرف النظيفة العقيمة (USP <1116> / EU GMP Annex 1)',
      en: 'Cleanroom Environmental Monitoring (USP <1116> / EU GMP Annex 1 / ISO 14644-1)',
    },
    domain: 'pharmaceutical-qc',
    standards: ['USP <1116>', 'EU GMP Annex 1', 'ISO 14644-1'],
    hasMediaGuide: true,
    hasCalculator: true,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'disinfectant-efficacy-en1276',
    slug: 'disinfectant-efficacy-en1276',
    title: {
      ar: 'كفاءة المطهّرات والمعقّمات (EN 1276 & EN 13697 / USP <1072>)',
      en: 'Disinfectant Efficacy Testing (EN 1276 & EN 13697 / USP <1072>)',
    },
    domain: 'pharmaceutical-qc',
    standards: ['EN 1276', 'EN 13697', 'USP <1072>'],
    hasMediaGuide: true,
    hasCalculator: true,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },

  // =========================================================================
  // INDUSTRIAL, COSMETICS, FOOD & WATER QC
  // =========================================================================
  {
    id: 'food-plate-count',
    slug: 'food-plate-count',
    title: {
      ar: 'التجانس والتخفيفات العشرية والتعداد الميكروبي للأغذية (ISO 6887 / ISO 4833-1)',
      en: 'Food Homogenization, Serial Dilution & Plate Count (ISO 6887 / ISO 4833-1)',
    },
    domain: 'industrial-qc',
    standards: ['ISO 6887-1', 'ISO 4833-1', 'FDA BAM Ch. 3'],
    hasMediaGuide: true,
    hasCalculator: true,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'mpn-coliform-detection',
    slug: 'mpn-coliform-detection',
    title: {
      ar: 'كشف القولونيات بطريقة العدد الأكثر احتمالاً — تخفيف 3×3 وأنابيب درهام (MPN · ISO 4831 / APHA 9221)',
      en: 'Most Probable Number (MPN) Coliform Detection — 3×3 Serial Dilution & Durham Tubes (ISO 4831 / APHA 9221)',
    },
    domain: 'industrial-qc',
    standards: ['ISO 4831', 'APHA 9221B'],
    hasMediaGuide: true,
    hasCalculator: true,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'surface-hygiene-swabbing',
    slug: 'surface-hygiene-swabbing',
    title: {
      ar: 'مسح نظافة أسطح خطوط الإنتاج — التوهّج الحيوي ATP والزرع السطحي (ISO 18593)',
      en: 'Production Line Surface Hygiene Swabbing — ISO 18593 & ATP Bioluminescence',
    },
    domain: 'industrial-qc',
    standards: ['ISO 18593', 'GMP'],
    hasMediaGuide: true,
    hasCalculator: true,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'salmonella-detection',
    slug: 'salmonella-detection',
    title: {
      ar: 'كشف بكتيريا السالمونيلا — البروتوكول القياسي (ISO 6579-1 / USP <62>)',
      en: 'Detection of Salmonella spp. — Horizontal Method (ISO 6579-1 / USP <62>)',
    },
    domain: 'industrial-qc',
    standards: ['ISO 6579-1:2017', 'USP <62>'],
    hasMediaGuide: true,
    hasCalculator: false,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'cosmetics-iso11930-challenge',
    slug: 'cosmetics-iso11930-challenge',
    title: {
      ar: 'اختبار فعالية الحفظ لمستحضرات التجميل — اختبار التحدّي (ISO 11930:2019)',
      en: 'Cosmetics Preservative Efficacy / Challenge Test (ISO 11930:2019)',
    },
    domain: 'industrial-qc',
    standards: ['ISO 11930:2019'],
    hasMediaGuide: true,
    hasCalculator: true,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'cosmetics-iso21149-enumeration',
    slug: 'cosmetics-iso21149-enumeration',
    title: {
      ar: 'العدّ الميكروبي لمستحضرات التجميل — الجراثيم الهوائية (ISO 21149) والخمائر والأعفان (ISO 16212) وحدود ISO 17516',
      en: 'Cosmetics Microbial Enumeration — Aerobic Bacteria (ISO 21149) & Yeast/Mold (ISO 16212) with ISO 17516 Limits',
    },
    domain: 'industrial-qc',
    standards: ['ISO 21149:2017', 'ISO 16212', 'ISO 17516'],
    hasMediaGuide: true,
    hasCalculator: true,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'bod5-water-demand',
    slug: 'bod5-water-demand',
    title: {
      ar: 'الطلب البيوكيميائي للأكسجين لمدة 5 أيام (BOD₅) — APHA 5210B / ISO 5815-1',
      en: '5-Day Biochemical Oxygen Demand (BOD₅) — APHA 5210B / ISO 5815-1',
    },
    domain: 'industrial-qc',
    standards: ['APHA 5210B', 'ISO 5815-1'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'legionella-iso11731',
    slug: 'legionella-iso11731',
    title: {
      ar: 'الكشف والعدّ الكمي لبكتيريا الليجيونيلا (ISO 11731) — الترشيح الغشائي وتأكيد BCYE / GVPC',
      en: 'Legionella Detection & Enumeration (ISO 11731) — Membrane Filtration, Heat/Acid & BCYE / GVPC Confirmation',
    },
    domain: 'industrial-qc',
    standards: ['ISO 11731:2017'],
    hasMediaGuide: true,
    hasCalculator: true,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },

  // =========================================================================
  // CLINICAL DIAGNOSTICS & MOLECULAR BIOTECH
  // =========================================================================
  {
    id: 'clinical-elisa-diagnostics',
    slug: 'clinical-elisa-diagnostics',
    title: {
      ar: 'سحب الدم الوريدي واختبار ELISA السريري التشخيصي (TSH / HBsAg)',
      en: 'Clinical Diagnostic ELISA & Phlebotomy (TSH / HBsAg)',
    },
    domain: 'clinical-diagnostics',
    standards: ['ISO 15189', 'CLSI GP41', 'CLSI EP12'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: true,
    readinessTier: 'release-ready',
  },
  {
    id: 'clinical-pcr-electrophoresis',
    slug: 'clinical-pcr-electrophoresis',
    title: {
      ar: 'استخلاص DNA وتضخيم PCR والرحلان الكهربائي (D21S11 / BCR-ABL1)',
      en: 'DNA Extraction, PCR & Agarose Gel Electrophoresis (D21S11 / BCR-ABL1)',
    },
    domain: 'clinical-diagnostics',
    standards: ['CLSI MM03', 'MIQE', 'ISO 15189'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: true,
    readinessTier: 'release-ready',
  },
  {
    id: 'clinical-karyotyping-cytogenetics',
    slug: 'clinical-karyotyping-cytogenetics',
    title: {
      ar: 'الوراثة الخلوية والتنميط النووي الكامل (G-Banding)',
      en: 'Cytogenetics & Full Karyotyping (G-Banding)',
    },
    domain: 'clinical-diagnostics',
    standards: ['ISCN', 'CAP Cytogenetics', 'ISO 15189'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: true,
    readinessTier: 'release-ready',
  },
  {
    id: 'full-patient-diagnostic-journey',
    slug: 'full-patient-diagnostic-journey',
    title: {
      ar: 'رحلة التشخيص الطبي المتكاملة',
      en: 'Integrated Clinical Diagnostic Journey',
    },
    domain: 'clinical-diagnostics',
    standards: ['CLSI GP41', 'ISO 15189', 'MIQE', 'ISCN'],
    hasMediaGuide: false,
    hasCalculator: true,
    hasFullExamPhysics: true,
    readinessTier: 'release-ready',
  },
  {
    id: 'bio-mitosis-microscopy',
    slug: 'bio-mitosis-microscopy',
    title: {
      ar: 'رصد مراحل الانقسام المتساوي بالمجهر الضوئي',
      en: 'Observing Mitosis Phases Under the Optical Microscope',
    },
    domain: 'clinical-diagnostics',
    standards: ['Cytology & Mitotic Index Assay'],
    hasMediaGuide: false,
    hasCalculator: false,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
  {
    id: 'anatomy-cardiac-ecg',
    slug: 'anatomy-cardiac-ecg',
    title: {
      ar: 'فسيولوجيا القلب وتفسير تخطيط ECG',
      en: 'Cardiovascular Physiology & ECG Tracing',
    },
    domain: 'clinical-diagnostics',
    standards: ['AHA/ACC ECG Guidelines'],
    hasMediaGuide: false,
    hasCalculator: false,
    hasFullExamPhysics: false,
    readinessTier: 'needs-upgrade',
  },
];

const LAB_REGISTRY_MAP: ReadonlyMap<string, LabRegistryEntry> = new Map(
  LAB_REGISTRY.map((entry) => [entry.id, entry])
);

export const LEGACY_LAB_ID_ALIASES: Readonly<Record<string, string>> = {
  'sandwich-elisa': 'clinical-elisa-diagnostics',
  'medical-elisa-hormone': 'clinical-elisa-diagnostics',
  'pcr-gel-electrophoresis': 'clinical-pcr-electrophoresis',
  'instrument-pcr-cycler': 'clinical-pcr-electrophoresis',
  'pcr-electrophoresis': 'clinical-pcr-electrophoresis',
  'pcr-gel': 'clinical-pcr-electrophoresis',
};

export function resolveLabId(id: string): string {
  return LEGACY_LAB_ID_ALIASES[id] ?? id;
}

/**
 * Derived read-only ID sets computed directly from `LAB_REGISTRY` flags.
 */
export const MEDIA_GUIDE_LAB_IDS: ReadonlySet<string> = new Set(
  LAB_REGISTRY.filter((entry) => entry.hasMediaGuide).map((entry) => entry.id)
);

export const CALCULATOR_LAB_IDS: ReadonlySet<string> = new Set(
  LAB_REGISTRY.filter((entry) => entry.hasCalculator).map((entry) => entry.id)
);

export const FULL_EXAM_PHYSICS_LAB_IDS: ReadonlySet<string> = new Set(
  LAB_REGISTRY.filter((entry) => entry.hasFullExamPhysics).map(
    (entry) => entry.id
  )
);

export function getLabById(
  id: string | null | undefined
): LabRegistryEntry | undefined {
  if (!id) return undefined;
  return LAB_REGISTRY_MAP.get(resolveLabId(id));
}

export function getLabsByDomain(domain: LabDomain): LabRegistryEntry[] {
  return LAB_REGISTRY.filter((entry) => entry.domain === domain);
}

export function shouldShowMediaGuide(id: string | null | undefined): boolean {
  if (!id) return false;
  return MEDIA_GUIDE_LAB_IDS.has(resolveLabId(id));
}

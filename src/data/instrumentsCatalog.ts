export type InstrumentCategoryId =
  | 'chemical_lab'
  | 'physical_lab'
  | 'medical_lab'
  | 'microbiology_lab';

export type InstrumentStatus = 'playable' | 'coming_soon';

export interface RawInstrumentRecord {
  id: string;
  name_en: string;
  name_ar: string;
  short_function: string;
}

export interface InstrumentCategoryRecord {
  category_id: InstrumentCategoryId;
  category_name_en: string;
  category_name_ar: string;
  instruments: RawInstrumentRecord[];
}

export interface InstrumentsCatalogSchema {
  categories: InstrumentCategoryRecord[];
}

/**
 * Flip any instrument ID to 'playable' by adding its exact ID here
 * as interactive SOP simulators are built (e.g., 'generic_hplc', 'generic_uv_vis').
 */
export const PLAYABLE_INSTRUMENT_IDS: readonly string[] = [
  'generic_hplc',
  'generic_uv_vis',
  'generic_magnetic_stirrer',
  'generic_biological_microscope',
  'generic_pcr_thermal_cycler',
  'generic_electrophoresis_system',
  'generic_dissolution',
  'generic_digital_burette',
  'generic_photometric_titrator',
];

/**
 * Optional mapping from a playable instrument ID to a dedicated LabCraft mission ID
 * when an interactive bench simulator is ready to launch directly.
 */
export const INSTRUMENT_SIMULATOR_MISSION_MAP: Readonly<Record<string, string>> =
  {
    generic_hplc: 'chem-hplc-paracetamol-assay',
    generic_biological_microscope: 'micro-gram-stain',
    generic_magnetic_stirrer: 'chem-mobile-phase-prep',
    generic_uv_vis: 'uv-vis-calibration-curve',
    generic_pcr_thermal_cycler: 'clinical-pcr-electrophoresis',
    generic_electrophoresis_system: 'clinical-pcr-electrophoresis',
    generic_dissolution: 'usp-dissolution-paddle',
    generic_digital_burette: 'acid-base-titration',
    generic_photometric_titrator: 'acid-base-titration',
  };

/**
 * Complete QC Lab Guide laboratory instrument catalog (100% exact ID & category_id sync).
 */
export const INSTRUMENTS_CATALOG: InstrumentsCatalogSchema = {
  categories: [
    {
      category_id: 'chemical_lab',
      category_name_en: 'Chemical Laboratories',
      category_name_ar: 'المختبرات الكيميائية',
      instruments: [
        {
          id: 'generic_pharma_refrigerator',
          name_en: 'Monitored 2–8 °C Pharmaceutical Quarantine Refrigerator',
          name_ar:
            'ثلاجة حفظ العينات الصيدلانية المراقبة (2–8 °C Pharmaceutical Refrigerator)',
          short_function:
            'Maintains monitored 2–8 °C storage for temperature-sensitive samples',
        },
        {
          id: 'generic_ir_thermometer',
          name_en: 'Calibrated Non-Contact Infrared Cold-Chain Thermometer',
          name_ar:
            'مقياس الحرارة الليزري غير التلامسي لفحص سلسلة التبريد (IR Thermometer)',
          short_function:
            'Measures non-contact surface temperatures for cold-chain receipt checks',
        },
        {
          id: 'generic_vacuum_desiccator',
          name_en:
            'Borosilicate Glass Vacuum Desiccator (Reference Standards & Crucibles)',
          name_ar:
            'المجفف الزجاجي بالتفريغ لحفظ المعايير المرجعية (Glass Vacuum Desiccator)',
          short_function:
            'Preserves hygroscopic reference standards and crucibles under low-humidity vacuum',
        },
        {
          id: 'generic_analytical_balance',
          name_en: 'Electronic Analytical Balance (0.1 mg / 0.01 mg)',
          name_ar: 'الميزان التحليلي الإلكتروني فائق الدقة (Analytical Balance)',
          short_function:
            'Measures precise sub-milligram sample and standard weights',
        },
        {
          id: 'generic_micro_balance',
          name_en: 'Ultra-Micro & Micro Analytical Balance (0.1 µg / 1 µg)',
          name_ar:
            'ميزان الميكرو والألترا-ميكرو فائق الحساسية (Micro Balance 0.1 µg)',
          short_function:
            'Weighs ultra-small microgram reference standards with minimal uncertainty',
        },
        {
          id: 'generic_precision_top_loading_balance',
          name_en: 'Precision Top-Loading Balance (1 mg / 10 mg - 6,200 g)',
          name_ar:
            'ميزان الدقة العلوية للأوزان الكبيرة والمحاليل المنظمة (Precision Top-Loading Balance)',
          short_function:
            'Weighs bulk reagents, buffers, and media at milligram precision',
        },
        {
          id: 'generic_moisture_analyzer_balance',
          name_en:
            'Halogen Moisture Analyzer Balance (Thermogravimetric LOD 0.001% / 0.1 mg)',
          name_ar:
            'ميزان تحديد الرطوبة بالهالوجين والتحليل الحراري الوزني (Halogen Moisture Analyzer)',
          short_function:
            'Determines moisture content via rapid halogen thermogravimetric loss on drying',
        },
        {
          id: 'generic_gravimetric_diluter',
          name_en: 'Automated Gravimetric Diluter & Powder/Liquid Dispenser',
          name_ar: 'جهاز التحضير والتخفيف الوزني الآلي فائق الدقة',
          short_function:
            'Automates exact gravimetric powder dosing and liquid dilution preparation',
        },
        {
          id: 'generic_calibration_weights',
          name_en:
            'OIML E1/E2 & ASTM Class 1 Reference Calibration Weight Set & Metrology Kit',
          name_ar: 'طقم كتل المعايرة المرجعية الخارجية الدستورية (OIML E1/E2)',
          short_function:
            'Verifies and calibrates analytical balance accuracy using traceable weights',
        },
        {
          id: 'generic_antistatic_ionizer',
          name_en: 'Bipolar High-Frequency AC Anti-Static Ionizer',
          name_ar:
            'مؤيّن تفريغ الشحنات الاستاتيكية للوزن الميكروي (Bipolar Anti-Static Ionizer)',
          short_function:
            'Neutralizes electrostatic charges on powders and vessels during weighing',
        },
        {
          id: 'generic_thermo_hygrometer',
          name_en:
            'NIST-Calibrated Digital Thermo-Hygrometer & Air-Buoyancy Barometer',
          name_ar:
            'مقياس الحرارة والرطوبة والضغط الجوي الرقمي المعاير (NIST Thermo-Hygrometer & Barometer)',
          short_function:
            'Monitors lab temperature, relative humidity, and barometric pressure',
        },
        {
          id: 'generic_fume_hood',
          name_en: 'Chemical Fume Hood & Solvent Exhaust Station',
          name_ar: 'خزانة سحب الأبخرة الكيميائية والمذيبات (Chemical Fume Hood)',
          short_function:
            'Captures and exhausts hazardous chemical vapors during sample handling',
        },
        {
          id: 'generic_rotary_evaporator',
          name_en:
            'Precision Laboratory Rotary Evaporator & Solvent Recovery System',
          name_ar:
            'المبخر الدوار المخبري لتركيز واسترجاع المذيبات (Rotary Evaporator)',
          short_function:
            'Evaporates and recovers volatile solvents gently under reduced pressure',
        },
        {
          id: 'generic_centrifuge',
          name_en: 'High-Speed Refrigerated Laboratory Centrifuge (15,000 RPM)',
          name_ar:
            'جهاز الطرد المركزي المخبري عالي السرعة المبرد (Refrigerated Centrifuge)',
          short_function:
            'Separates suspended solids, phases, and biological fractions by centrifugal force',
        },
        {
          id: 'generic_ultrasonic_bath',
          name_en: 'Digital Ultrasonic Sonicator & Degassing Bath (37/80 kHz)',
          name_ar:
            'حمام الموجات فوق الصوتية لإذابة العينات وطرد الغازات (Ultrasonic Bath)',
          short_function:
            'Accelerates sample dissolution, extraction, and solvent degassing via cavitation',
        },
        {
          id: 'generic_spe_manifold',
          name_en:
            'Solid-Phase Extraction (SPE) Vacuum Manifold System (12/24 Port)',
          name_ar: 'وحدة الاستخلاص بالطور الصلب بالتفريغ (SPE Vacuum Manifold)',
          short_function:
            'Performs selective solid-phase sample cleanup and trace analyte enrichment',
        },
        {
          id: 'generic_soxhlet_fat_extractor',
          name_en:
            'Automated 6-Position Soxhlet / Randall Solvent & Fat Extractor',
          name_ar:
            'جهاز سوكسليت / راندال الآلي لاستخلاص الدهون والمذيبات العضوية (6 مواقع)',
          short_function:
            'Extracts total fat and soluble organics using hot solvent reflux',
        },
        {
          id: 'generic_vortex_mixer',
          name_en: 'High-Speed Multi-Tube Vortex Mixer (3000 RPM)',
          name_ar: 'الخلاط الدوامي فائق السرعة للعينات المخبرية (Vortex Mixer)',
          short_function:
            'Rapidly mixes and homogenizes small liquid volumes in tubes',
        },
        {
          id: 'generic_magnetic_stirrer',
          name_en: 'Digital Hotplate Magnetic Stirrer with Pt1000 Probe',
          name_ar:
            'جهاز التحريك المغناطيسي مع التسخين الرقمي ومستشعر الحرارة المغمور',
          short_function:
            'Heats and magnetically stirs chemical solutions with temperature control',
        },
        {
          id: 'generic_solvent_filtration',
          name_en:
            'All-Glass Vacuum Solvent Filtration & Degassing Assembly (47 mm)',
          name_ar:
            'منظومة ترشيح وتفريغ غازات الأطوار المتحركة بالتفريغ (Vacuum Solvent Filtration)',
          short_function:
            'Filters particulates and degasses HPLC mobile phases under vacuum',
        },
        {
          id: 'generic_bottle_top_dispenser',
          name_en: 'Precision Digital Bottle-Top Liquid Dispenser (0.5 – 50 mL)',
          name_ar:
            'موزع السوائل الرقمي عالي الدقة لزجاجات الكواشف (Bottle-Top Dispenser)',
          short_function:
            'Dispenses repeatable reagent and solvent volumes directly from bottles',
        },
        {
          id: 'generic_ultrapure_water',
          name_en: 'Type 1 Ultrapure Water Purification System (18.2 MΩ·cm)',
          name_ar: 'محطة إنتاج المياه فائقة النقاء للصناعات الدوائية Type 1',
          short_function:
            'Produces 18.2 MΩ·cm Type 1 ultrapure analytical water',
        },
        {
          id: 'generic_karl_fischer_titrator',
          name_en:
            'Volumetric & Coulometric Karl Fischer Titrator (KF Moisture Analyzer)',
          name_ar:
            'جهاز معايرة كارل فيشر لتحديد الرطوبة والماء (Karl Fischer Titrator)',
          short_function:
            'Quantifies trace and bulk water content via Karl Fischer titration',
        },
        {
          id: 'generic_kf_oven',
          name_en: 'Karl Fischer Thermal Evaporation Oven Sample Processor',
          name_ar:
            'فرن تبخير عينات كارل فيشر الحراري (Karl Fischer Oven Processor)',
          short_function:
            'Thermally releases moisture from insoluble samples into Karl Fischer titrators',
        },
        {
          id: 'generic_potentiometric_titrator',
          name_en: 'Automated Multi-Parameter Potentiometric Titrator',
          name_ar:
            'جهاز المعايرة الجهدية الآلية متعدد المعاملات (Potentiometric Titrator)',
          short_function:
            'Performs automated acid-base, redox, and precipitation potentiometric titrations',
        },
        {
          id: 'generic_photometric_titrator',
          name_en:
            'Automated Photometric Titration Station & Colorimetric Sensor (Optical Photometric Probe)',
          name_ar:
            'محطة المعايرة اللونية البصرية الآلية والحاقن الآلي (Photometric Titrator)',
          short_function:
            'Detects colorimetric and turbidimetric titration endpoints using fiber-optic absorbance',
        },
        {
          id: 'generic_conductometric_titrator',
          name_en: 'Automated Multi-Frequency Conductometric Titrator',
          name_ar:
            'جهاز المعايرة بالناقلية الكهربائية الآلي (Conductometric Titrator)',
          short_function:
            'Determines titration endpoints by monitoring electrolytic solution conductivity changes',
        },
        {
          id: 'generic_digital_burette',
          name_en: 'Digital Motorized Burette & Electronic Titration Station',
          name_ar:
            'السحاحة الرقمية الميكانيكية ووحدة التوزيع الحجمي الدقيقة (Digital Burette)',
          short_function:
            'Delivers high-precision motorized titrant volumes for manual volumetric titrations',
        },
        {
          id: 'generic_density_refractometer',
          name_en: 'Digital Density Meter & Refractometer',
          name_ar: 'مقياس الكثافة الرقمي ومؤشر الانكسار (Density & Refractometer)',
          short_function:
            'Measures true liquid density, specific gravity, refractive index, and Brix',
        },
        {
          id: 'generic_ph_meter',
          name_en:
            'Research-Grade Benchtop pH / mV / ORP Meter with Glass Electrode',
          name_ar:
            'جهاز قياس الأس الهيدروجيني والجهد الكهربائي المخبري الدقيق (Research-Grade pH / mV / ORP Meter)',
          short_function:
            'Measures solution pH, millivolt potential, and redox ORP accurately',
        },
        {
          id: 'generic_conductivity_meter',
          name_en:
            'Pharmaceutical Water Conductivity, Resistivity & TDS Benchtop Meter',
          name_ar:
            'جهاز قياس التوصيلية الكهربائية والمقاومة النوعية والأملاح الكلية (USP <645> Conductivity & Resistivity Meter)',
          short_function:
            'Measures water electrical conductivity, resistivity, and total dissolved solids',
        },
        {
          id: 'generic_ise_meter',
          name_en: 'Ion-Selective Electrode (ISE) & Potentiometric Ion Analyzer',
          name_ar:
            'جهاز تحليل الأيونات بالأقطاب الانتقائية للأيونات (Ion-Selective Electrode / ISE Analyzer)',
          short_function:
            'Quantifies specific dissolved ions using selective potentiometric membrane electrodes',
        },
        {
          id: 'generic_toc_analyzer',
          name_en:
            'Total Organic Carbon (TOC) Analyzer (UV-Persulfate / Membrane Conductivity)',
          name_ar:
            'جهاز تحليل الكربون العضوي الكلي (Total Organic Carbon / TOC Analyzer)',
          short_function:
            'Quantifies trace organic carbon contamination in water and cleaning swabs',
        },
        {
          id: 'generic_dissolved_oxygen_meter',
          name_en:
            'Optical Luminescence (LDO) & Polarographic Dissolved Oxygen / BOD Meter',
          name_ar:
            'جهاز قياس الأكسجين المذاب البصري والكهروكيميائي (Optical LDO & BOD Meter)',
          short_function:
            'Measures dissolved oxygen concentration in water and BOD samples',
        },
        {
          id: 'generic_turbidity_meter',
          name_en: 'Nephelometric 90° Scattering Turbidity Meter (NTU / FNU)',
          name_ar:
            'مقياس العكارة النفلومتري بزاوية 90° (EPA 180.1 / ISO 7027 / USP <855>)',
          short_function:
            'Measures water and liquid clarity via 90-degree nephelometric light scattering',
        },
        {
          id: 'generic_cod_reactor_photometer',
          name_en:
            'COD Thermoreactor & Multiparameter Water Photometer (EPA 410.4 / ISO 15705)',
          name_ar:
            'مفاعل الهضم الحراري ومقياس الأكسجين المستهلك كيميائياً COD (EPA 410.4 / ISO 15705)',
          short_function:
            'Digests and photometrically measures chemical oxygen demand and water nutrients',
        },
        {
          id: 'generic_thermostatic_water_bath',
          name_en:
            'Precision Circulating Thermostatic Calibration Water Bath (25.0 °C)',
          name_ar:
            'الحمام المائي الحراري الدوراني للمعايرة (Thermostatic Calibration Water Bath 25.0 °C)',
          short_function:
            'Maintains constant isothermal liquid temperatures for calibration and reactions',
        },
        {
          id: 'generic_hplc',
          name_en: 'HPLC System',
          name_ar: 'نظام كروماتوغرافيا السائل عالية الأداء HPLC',
          short_function:
            'Separates, identifies, and quantifies liquid-soluble compounds under high pressure',
        },
        {
          id: 'generic_uhplc',
          name_en: 'UHPLC System (Ultra-High Performance)',
          name_ar: 'نظام كروماتوغرافيا السائل فائقة الأداء UHPLC',
          short_function:
            'Performs ultra-fast, high-resolution liquid chromatographic separations at extreme pressure',
        },
        {
          id: 'generic_lc_ms_ms',
          name_en:
            'LC-MS/MS Triple Quadrupole Mass Spectrometer (PFAS, Pesticides & Ultra-Trace)',
          name_ar:
            'كروماتوغرافيا السائل المقترنة بمطياف الكتلة الترادفي (LC-MS/MS Triple Quadrupole)',
          short_function:
            'Quantifies ultra-trace contaminants, PFAS, pesticides, and drug impurities',
        },
        {
          id: 'generic_gc',
          name_en: 'Gas Chromatography System (GC)',
          name_ar: 'نظام كروماتوغرافيا الغاز (GC)',
          short_function:
            'Separates and quantifies volatile organic compounds and residual solvents',
        },
        {
          id: 'generic_gc_ms',
          name_en:
            'Gas Chromatography–Single/Triple Quadrupole Mass Spectrometer (GC-MS)',
          name_ar: 'كروماتوغرافيا الغاز المقترنة بمطياف الكتلة (GC-MS Quadrupole)',
          short_function:
            'Identifies and quantifies volatile organics using mass spectral fragmentation',
        },
        {
          id: 'generic_ic',
          name_en: 'Ion Chromatography System (IC / HPIC)',
          name_ar: 'نظام كروماتوغرافيا الأيونات (IC / HPIC)',
          short_function:
            'Separates and quantifies inorganic anions, cations, and organic acids',
        },
        {
          id: 'generic_gas_generator',
          name_en:
            'PEM Hydrogen, PSA Nitrogen & Catalytic Zero-Air Gas Generator System',
          name_ar:
            'مولد غاز الهيدروجين والنيتروجين والهواء الصفري (H₂ / N₂ / Zero-Air Gas Generator Stack)',
          short_function:
            'Supplies high-purity hydrogen, nitrogen, and zero air to chromatographs',
        },
        {
          id: 'generic_uv_vis',
          name_en: 'UV-Vis Spectrophotometer (Double-Beam)',
          name_ar:
            'مقياس الطيف الضوئي للأشعة المرئية وفوق البنفسجية (UV-Vis)',
          short_function:
            'Measures ultraviolet and visible light absorbance for assay and identification',
        },
        {
          id: 'generic_ftir',
          name_en: 'FTIR Spectrometer (Fourier Transform Infrared)',
          name_ar: 'مقياس طيف الأشعة تحت الحمراء بتحويل فورييه (FTIR)',
          short_function:
            'Identifies chemical functional groups and raw materials via infrared spectra',
        },
        {
          id: 'generic_raman',
          name_en:
            'Laser Raman Spectrometer (Dispersive, Confocal & Transmission)',
          name_ar: 'مقياس طيف رامان الليزري (المجهري، النفاذي والمحمول)',
          short_function:
            'Identifies molecular structures and polymorphs non-destructively via laser scattering',
        },
        {
          id: 'generic_aas',
          name_en: 'AAS (Atomic Absorption Spectrometer)',
          name_ar: 'جهاز الامتصاص الذري (AAS - Atomic Absorption Spectrometer)',
          short_function:
            'Quantifies trace metallic elements via flame or graphite furnace absorption',
        },
        {
          id: 'generic_mercury_analyzer',
          name_en:
            'Cold-Vapor Atomic Fluorescence Mercury Analyzer (CVAFS / EPA 245.7 & 1631)',
          name_ar:
            'محلل الزئبق الأثري بالبخار البارد والفلورة الذرية (CVAFS Mercury — EPA 245.7 / 1631)',
          short_function:
            'Quantifies ultra-trace mercury levels using cold-vapor atomic fluorescence',
        },
        {
          id: 'generic_icp',
          name_en:
            'Inductively Coupled Plasma Optical Emission Spectrometer with Mass Spectrometry Hyphenation (ICP-OES / ICP-MS)',
          name_ar:
            'مطياف الانبعاث البصري للبلازما المقترنة بالحث مع وحدة مطيافية الكتلة (ICP-OES / ICP-MS)',
          short_function:
            'Performs multi-element ultra-trace metal analysis via high-temperature plasma',
        },
        {
          id: 'generic_xrf_analyzer',
          name_en: 'Energy-Dispersive X-Ray Fluorescence Spectrometer (ED-XRF)',
          name_ar: 'مطياف الأشعة السينية الفلورية مشتت الطاقة (ED-XRF)',
          short_function:
            'Measures sulfur, heavy metals, and elemental composition non-destructively',
        },
        {
          id: 'generic_nir_food_analyzer',
          name_en:
            'FT-NIR Rapid Food, Grain & Dairy Composition Analyzer (ISO 12099 / AOAC 2007.04)',
          name_ar:
            'محلل التركيب الغذائي السريع بالأشعة تحت الحمراء القريبة (FT-NIR — ISO 12099)',
          short_function:
            'Rapidly quantifies moisture, protein, fat, and fiber in food samples',
        },
        {
          id: 'generic_octane_cetane_analyzer',
          name_en:
            'NIR Optical Octane & Cetane Number Fuel Analyzer (ASTM D2699 / D2700 / D613)',
          name_ar:
            'محلل رقم الأوكتان والسيتان الطيفي للوقود (NIR Octane & Cetane Analyzer)',
          short_function:
            'Determines gasoline octane and diesel cetane numbers via NIR chemometrics',
        },
        {
          id: 'generic_dumas_analyzer',
          name_en: 'Dumas Nitrogen / Protein Combustion Analyzer',
          name_ar:
            'جهاز تحليل النيتروجين والبروتين بالاحتراق السريع (Dumas Nitrogen Analyzer)',
          short_function:
            'Quantifies total nitrogen and crude protein via high-temperature flash combustion',
        },
        {
          id: 'generic_kjeldahl_system',
          name_en: 'Kjeldahl Acid Digestion & Steam Distillation System',
          name_ar: 'منظومة كلدال للهضم الحمضي والتقطير بالبخار (Kjeldahl System)',
          short_function:
            'Measures nitrogen and protein via sulfuric acid digestion and distillation',
        },
        {
          id: 'generic_muffle_furnace',
          name_en: 'High-Temperature Ceramic Muffle Furnace (1000–1200 °C)',
          name_ar:
            'فرن الترميد والحرق الكهربائي عالي الحرارة (Muffle Furnace 1000–1200 °C)',
          short_function:
            'Performs gravimetric ashing, calcination, and residue on ignition testing',
        },
        {
          id: 'generic_microwave_digester',
          name_en: 'Closed-Vessel High-Pressure Microwave Acid Digestion System',
          name_ar:
            'جهاز الهضم الحمضي بالميكروويف تحت الضغط المغلق (Microwave Digestion System)',
          short_function:
            'Digests solid matrices under high pressure for elemental metal analysis',
        },
        {
          id: 'generic_fiber_analyzer',
          name_en:
            'Automated Weende / Van Soest Crude & Detergent Fiber Analyzer (AOAC 978.10)',
          name_ar:
            'محلل الألياف الغذائية الخام والمتعادلة (Weende / Van Soest — AOAC 978.10)',
          short_function:
            'Determines crude and detergent dietary fiber via acid-alkali extraction',
        },
        {
          id: 'generic_bomb_calorimeter',
          name_en:
            'Isoperibol Oxygen Bomb Calorimeter (Gross Calorific Value)',
          name_ar: 'المسعر الحراري الأوكسجيني أيزوبيريبول (Bomb Calorimeter)',
          short_function:
            'Measures gross calorific value of fuels and foods via combustion',
        },
        {
          id: 'generic_astm_distillation',
          name_en:
            'Automated Atmospheric Distillation Analyzer (ASTM D86 / ISO 3405)',
          name_ar:
            'جهاز التقطير الجوي الآلي للمشتقات النفطية (ASTM D86 / ISO 3405)',
          short_function:
            'Determines boiling range curves of petroleum fuels at atmospheric pressure',
        },
        {
          id: 'generic_flash_point_tester',
          name_en: 'Automated Pensky-Martens Closed-Cup Flash Point Tester',
          name_ar:
            'جهاز قياس نقطة الوميض بالكأس المغلق الآلي (Pensky-Martens ASTM D93)',
          short_function:
            'Measures closed-cup ignition flash point of fuels, oils, and solvents',
        },
        {
          id: 'generic_ich_climatic_chamber',
          name_en: 'ICH Q1A(R2) Climatic Stability Chamber (Temp & Humidity)',
          name_ar:
            'مقصورة الثبات المناخي الدوائية (ICH Q1A Stability Chamber — الحرارة والرطوبة)',
          short_function:
            'Controls temperature and humidity for pharmaceutical shelf-life stability studies',
        },
        {
          id: 'generic_rancimat_stability',
          name_en:
            'Automated Oil & Fat Oxidative Stability Analyzer (Rancimat — AOCS Cd 12b-92)',
          name_ar:
            'محلل الثبات التأكسدي للزيوت والدهون (Rancimat — AOCS Cd 12b-92 / ISO 6886)',
          short_function:
            'Determines oxidative rancidity induction time of edible oils and biodiesel',
        },
        {
          id: 'generic_photostability_chamber',
          name_en: 'ICH Q1B Photostability Test Chamber (UV-A & Visible Light)',
          name_ar:
            'مقصورة اختبارات الثبات الضوئي الدوائية (ICH Q1B Photostability Chamber)',
          short_function:
            'Evaluates drug photodegradation under calibrated UV-A and visible light',
        },
        {
          id: 'generic_thermal_cycling_chamber',
          name_en:
            'Freeze-Thaw & Cold-Chain Thermal Excursion Chamber (-20 °C to +60 °C)',
          name_ar:
            'مقصورة التدوير الحراري ودراسات التجمد والانصهار (-20 °C إلى +60 °C)',
          short_function:
            'Simulates freeze-thaw cycles and thermal shipping excursions for stability',
        },
        {
          id: 'generic_bod_respirometer',
          name_en:
            'Manometric BOD₅ Respirometer System (6-Position 20 °C Incubated)',
          name_ar:
            'نظام قياس الطلب البيوكيميائي للأكسجين المانومتري BOD₅ (ست محطات عند 20 °C)',
          short_function:
            'Measures five-day biochemical oxygen demand in wastewater samples',
        },
        {
          id: 'generic_glassware_washer',
          name_en:
            'Automatic Laboratory Glassware Washer & Hot-Air Drying Station',
          name_ar: 'غسالة ومجففة الزجاجيات المخبرية الأوتوماتيكية الحرارية',
          short_function:
            'Automatically washes, thermally disinfects, and dries laboratory glassware',
        },
      ],
    },
    {
      category_id: 'physical_lab',
      category_name_en: 'Physical & Galenic QC Laboratories',
      category_name_ar: 'المختبرات الفيزيائية والصيدلانية',
      instruments: [
        {
          id: 'generic_ir_thermometer',
          name_en: 'Calibrated Non-Contact Infrared Cold-Chain Thermometer',
          name_ar:
            'مقياس الحرارة الليزري غير التلامسي لفحص سلسلة التبريد (IR Thermometer)',
          short_function:
            'Measures non-contact surface temperatures for incoming sample inspection',
        },
        {
          id: 'generic_thermo_hygrometer',
          name_en:
            'NIST-Calibrated Digital Thermo-Hygrometer & Air-Buoyancy Barometer',
          name_ar:
            'مقياس الحرارة والرطوبة والضغط الجوي الرقمي المعاير (NIST Thermo-Hygrometer & Barometer)',
          short_function:
            'Monitors laboratory temperature, humidity, and barometric pressure conditions',
        },
        {
          id: 'generic_analytical_balance',
          name_en: 'Electronic Analytical Balance (0.1 mg / 0.01 mg)',
          name_ar: 'الميزان التحليلي الإلكتروني فائق الدقة (Analytical Balance)',
          short_function:
            'Weighs dosage units and samples with sub-milligram analytical precision',
        },
        {
          id: 'generic_hardness',
          name_en: 'Tablet Hardness & Multi-Parameter Tester',
          name_ar:
            'جهاز فحص صلابة وأبعاد الأقراص الدوائية (Tablet Hardness Tester)',
          short_function:
            'Measures tablet breaking force, thickness, diameter, and weight',
        },
        {
          id: 'generic_texture_analyzer',
          name_en:
            'Food & Gel Texture Profile Analyzer (TPA / Bloom Strength — ISO 11036)',
          name_ar:
            'محلل القوام الغذائي والصلابة الجيلاتينية (Texture Profile Analyzer — ISO 11036)',
          short_function:
            'Evaluates mechanical hardness, elasticity, bloom strength, and food texture',
        },
        {
          id: 'generic_friability',
          name_en: 'Tablet Friability & Abrasion Tester',
          name_ar:
            'جهاز فحص الهشاشة والتفتت الدوائي (Tablet Friability Tester)',
          short_function:
            'Tests tablet resistance to mechanical chipping and abrasion loss',
        },
        {
          id: 'generic_disintegration',
          name_en: 'Pharmaceutical Disintegration Tester',
          name_ar:
            'جهاز فحص التفكك الدوائي للأقراص والكبسولات (Disintegration Tester)',
          short_function:
            'Measures time required for tablets and capsules to disintegrate',
        },
        {
          id: 'generic_weight_variation_balance',
          name_en: 'Tablet Weight Variation & Analytical IPC Balance (USP <905>)',
          name_ar:
            'ميزان تجانس الوزن والفحص المرحلي للأقراص والكبسولات (Weight Variation IPC Balance)',
          short_function:
            'Verifies dosage unit mass uniformity and in-process weight compliance',
        },
        {
          id: 'generic_water_activity_meter',
          name_en: 'Chilled-Mirror Dew-Point Water Activity Meter (aw)',
          name_ar: 'جهاز قياس النشاط المائي بالمرآة المبرّدة ونقطة الندى (aw)',
          short_function:
            'Measures free water activity to predict microbial and shelf stability',
        },
        {
          id: 'generic_dissolution',
          name_en: 'USP Dissolution Tester (Apparatus 1 & 2)',
          name_ar:
            'جهاز فحص الانحلال والذوبان الدوائي (USP Dissolution Tester)',
          short_function:
            'Evaluates in-vitro drug release kinetics from solid oral dosage forms',
        },
        {
          id: 'generic_franz_diffusion_tester',
          name_en:
            'Automated 6-Cell Franz Vertical Diffusion & Semisolid Release System (IVRT / IVPT)',
          name_ar:
            'جهاز خلايا فرانز الآلي لتحرر المستحضرات الموضعية والنفاذية الجلدية (Franz Diffusion IVRT/IVPT)',
          short_function:
            'Tests drug release and membrane permeation from creams and patches',
        },
        {
          id: 'generic_media_degasser',
          name_en:
            'Dissolution Media Preparator, Degasser & Heated Dispenser',
          name_ar:
            'وحدة تحضير ونزع الغازات وتوزيع أوساط الانحلال الدوائية (Media Degasser & Dispenser)',
          short_function:
            'Heats, degasses, and dispenses uniform dissolution media into vessels',
        },
        {
          id: 'generic_jar_tester',
          name_en:
            '6-Paddle Jar Test Coagulation & Flocculation Analyzer (ASTM D2035 / AWWA)',
          name_ar:
            'جهاز اختبار الترويب والتخثير سداسي المجاذيف لمحطات المياه (Jar Tester ASTM D2035)',
          short_function:
            'Optimizes chemical coagulant and flocculant dosages for water treatment',
        },
        {
          id: 'generic_viscometer',
          name_en: 'Rotational Viscometer & Rheometer',
          name_ar: 'جهاز قياس اللزوجة والديناميكا الانسيابية (Rotational Viscometer)',
          short_function:
            'Measures dynamic viscosity and rheological flow behavior of fluids',
        },
        {
          id: 'generic_capillary_viscometer',
          name_en: 'Automated Ubbelohde Kinematic Capillary Viscometer',
          name_ar:
            'مقياس اللزوجة الكينماتيكية الشعري الآلي (أوبيلودي Ubbelohde)',
          short_function:
            'Measures high-precision kinematic viscosity of oils, polymers, and liquids',
        },
        {
          id: 'generic_density_refractometer',
          name_en: 'Digital Density Meter & Refractometer',
          name_ar: 'مقياس الكثافة الرقمي ومؤشر الانكسار (Density & Refractometer)',
          short_function:
            'Measures oscillating U-tube density and optical refractive index simultaneously',
        },
        {
          id: 'generic_pour_cloud_point',
          name_en:
            'Automated Pour Point, Cloud Point & CFPP Cryogenic Analyzer (ASTM D97 / D2500 / D6371)',
          name_ar:
            'جهاز نقطة الانسكاب والتغيم والانسداد البارد (Pour / Cloud / CFPP)',
          short_function:
            'Determines low-temperature cloud point, pour point, and diesel CFPP',
        },
        {
          id: 'generic_polarimeter',
          name_en: 'Automatic Digital Optical Polarimeter (USP <781>)',
          name_ar:
            'مقياس الاستقطاب الضوئي الرقمي الآلي (Digital Automatic Polarimeter)',
          short_function:
            'Measures optical rotation to verify chiral API and sugar purity',
        },
        {
          id: 'generic_osmometer',
          name_en: 'Freezing-Point Depression Micro-Osmometer',
          name_ar: 'جهاز قياس الأسمولية بخفض نقطة التجمد (Micro-Osmometer)',
          short_function:
            'Determines solution osmolality and isotonicity via freezing-point depression',
        },
        {
          id: 'generic_melting_point',
          name_en: 'Automatic Melting Point & Boiling Point Apparatus',
          name_ar:
            'جهاز تحديد نقطة الانصهار والغليان الآلي (Melting Point Apparatus)',
          short_function:
            'Determines capillary melting and boiling points for identity and purity',
        },
        {
          id: 'generic_dsc_thermal_analyzer',
          name_en:
            'Differential Scanning Calorimeter (Modulated DSC Thermal Analyzer)',
          name_ar:
            'جهاز المسح الحراري التفاضلي (DSC Thermal Analyzer — USP <891> / ISO 11357)',
          short_function:
            'Analyzes melting enthalpy, glass transition, polymorphism, and thermal stability',
        },
        {
          id: 'generic_rvp_vapor_pressure',
          name_en:
            'Automated Mini-Method Reid Vapor Pressure Analyzer (ASTM D5191 / D6378)',
          name_ar:
            'محلل ضغط البخار الجاف للوقود والنفط الخام (Mini-RVP ASTM D5191 / D6378)',
          short_function:
            'Measures volatile fuel and crude oil Reid vapor pressure',
        },
        {
          id: 'generic_particle_size',
          name_en: 'Laser Diffraction Particle Size Analyzer',
          name_ar:
            'جهاز قياس حجم وتوزع الجسيمات بالحيود الليزري (Particle Size Analyzer)',
          short_function:
            'Measures wet and dry particle size distributions via laser diffraction',
        },
        {
          id: 'generic_tapped_density_sieve',
          name_en:
            'Powder Tapped Density & Analytical Sieve Shaker Suite (USP <616> / <786>)',
          name_ar:
            'جهاز الكثافة المطروقة ومناخل التدرج الحبيبي للمساحيق (Tapped Density & Sieve Shaker)',
          short_function:
            'Measures bulk/tapped powder density, compressibility, and sieve size fractions',
        },
        {
          id: 'generic_powder_flow_tester',
          name_en: 'Powder Flowability, Orifice & Angle of Repose Tester',
          name_ar: 'جهاز فحص انسيابية المساحيق وزاوية الراحة (USP <1174>)',
          short_function: 'Evaluates powder mass flow rate and angle of repose',
        },
        {
          id: 'generic_helium_pycnometer',
          name_en: 'Gas Displacement Helium True Density Pycnometer',
          name_ar: 'بيكنوميتر إزاحة غاز الهيليوم للكثافة الحقيقية (USP <699>)',
          short_function:
            'Measures skeletal true density of powders and porous solids non-destructively',
        },
        {
          id: 'generic_subvisible_particle_counter',
          name_en:
            'Light Obscuration Sub-Visible Liquid Particle Counter (HIAC)',
          name_ar: 'عدّاد الجسيمات دون المرئية بالسوائل بحجب الضوء (USP <788>)',
          short_function:
            'Counts sub-visible particulate matter in injectables and hydraulic oils',
        },
        {
          id: 'generic_dls_zeta_analyzer',
          name_en:
            'Dynamic Light Scattering & Zeta Potential Nanoparticle Analyzer (DLS / ELS)',
          name_ar:
            'محلل تشتت الضوء الديناميكي والجهد السطحي للجسيمات النانوية (DLS / Zeta Potential)',
          short_function:
            'Measures nanoparticle hydrodynamic size, polydispersity, and colloidal zeta potential',
        },
        {
          id: 'generic_vacuum_leak_tester',
          name_en:
            'Blister & Vial Vacuum / Methylene Blue Leak Tester (USP <1207> / ASTM D3078)',
          name_ar:
            'جهاز فحص إحكام التغليف والتسرب بالتفريغ وصبغة الميثيلين (Vacuum Leak Tester)',
          short_function:
            'Detects micro-leaks in blisters, vials, and pouches under vacuum',
        },
        {
          id: 'generic_torque_seal_tester',
          name_en:
            'Digital Cap Torque, Peel/Seal Strength & Foil Thickness Tester',
          name_ar:
            'جهاز قياس عزم أغطية العبوات ومتانة اللحام وسماكة القصدير (USP <671>)',
          short_function:
            'Measures bottle cap torque, heat-seal peel strength, and foil thickness',
        },
        {
          id: 'generic_headspace_gas_analyzer',
          name_en:
            'MAP Packaging Headspace O₂/CO₂ Gas & Carbonation Analyzer (ASTM F2714)',
          name_ar:
            'محلل غازات التغليف المعدّل جوياً O₂/CO₂ للعبوات الغذائية (MAP — ASTM F2714)',
          short_function:
            'Measures residual oxygen and carbon dioxide in sealed package headspace',
        },
      ],
    },
    {
      category_id: 'medical_lab',
      category_name_en: 'Medical Devices & Genetic Diagnostics',
      category_name_ar: 'الأجهزة الطبية والتحاليل الوراثية',
      instruments: [
        {
          id: 'generic_centrifuge',
          name_en: 'High-Speed Refrigerated Laboratory Centrifuge (15,000 RPM)',
          name_ar:
            'جهاز الطرد المركزي المخبري عالي السرعة المبرد (Refrigerated Centrifuge)',
          short_function:
            'Separates serum, plasma, and cellular fractions from clinical specimens',
        },
        {
          id: 'generic_pharma_refrigerator',
          name_en: 'Monitored 2–8 °C Pharmaceutical Quarantine Refrigerator',
          name_ar:
            'ثلاجة حفظ العينات الصيدلانية المراقبة (2–8 °C Pharmaceutical Refrigerator)',
          short_function:
            'Stores clinical specimens, reagents, and blood products at 2–8 °C',
        },
        {
          id: 'generic_ir_thermometer',
          name_en: 'Calibrated Non-Contact Infrared Cold-Chain Thermometer',
          name_ar:
            'مقياس الحرارة الليزري غير التلامسي لفحص سلسلة التبريد (IR Thermometer)',
          short_function:
            'Checks non-contact temperatures during clinical cold-chain specimen intake',
        },
        {
          id: 'generic_abg_ise_analyzer',
          name_en:
            'Arterial Blood Gas, Oximetry & Electrolyte ISE Analyzer (ABG / ISE)',
          name_ar:
            'محلل غازات الدم الشرياني والأكسدة والشوارد الانتقائية (ABG & Electrolyte ISE Analyzer)',
          short_function:
            'Measures critical arterial blood gases, pH, oximetry, and electrolytes',
        },
        {
          id: 'generic_cbc_hematology',
          name_en: 'Automated 5-Part Diff CBC Hematology Analyzer',
          name_ar:
            'محلل أمراض الدم الآلي الخماسي (5-Part Diff CBC Hematology Analyzer)',
          short_function:
            'Performs complete blood counts with five-part white cell differentials',
        },
        {
          id: 'generic_blood_bank_analyzer',
          name_en:
            'Automated Blood Bank Immunohematology Gel-Card Analyzer (ABO/RhD & Crossmatch)',
          name_ar:
            'محلل مصرف الدم والمناعة الدموية ببطاقات الجل (Automated Blood Bank Gel-Card Analyzer)',
          short_function:
            'Automates ABO/RhD blood typing, antibody screening, and crossmatching',
        },
        {
          id: 'generic_coagulation_analyzer',
          name_en:
            'Automated Optical & Mechanical Coagulation Analyzer (PT/aPTT/INR/D-Dimer)',
          name_ar:
            'محلل تخثر الدم الآلي (Automated Coagulation Analyzer - PT / aPTT / INR / D-Dimer)',
          short_function:
            'Measures blood clotting parameters including PT, aPTT, INR, and D-dimer',
        },
        {
          id: 'generic_clinical_chemistry',
          name_en: 'High-Throughput Automated Clinical Chemistry Analyzer',
          name_ar:
            'محلل الكيمياء السريرية الآلي عالي الإنتاجية (Photometric Clinical Chemistry Analyzer)',
          short_function:
            'Quantifies serum enzymes, metabolites, lipids, and electrolytes photometrically',
        },
        {
          id: 'generic_clia_elisa_analyzer',
          name_en: 'CLIA / ELISA Chemiluminescence Immunoassay Analyzer',
          name_ar:
            'محلل المقايسة المناعية الكيميائية الضوئية والإليزا (CLIA / ELISA Immunoassay Analyzer)',
          short_function:
            'Quantifies hormones, tumor markers, and infectious antibodies via chemiluminescence',
        },
        {
          id: 'generic_urinalysis_analyzer',
          name_en:
            'Automated Flow-Cytometry & Digital Microscopy Urinalysis Workstation',
          name_ar:
            'محلل البول الآلي بالتدفق الخلوي والمجهرية الرقمية (Automated Urinalysis System)',
          short_function:
            'Performs automated urine strip chemistry and digital sediment microscopy',
        },
        {
          id: 'generic_dna_rna_extractor',
          name_en:
            'Automated Magnetic-Bead DNA/RNA Nucleic Acid Extraction System',
          name_ar:
            'جهاز الاستخلاص الآلي للحمض النووي (Magnetic-Bead DNA/RNA Extractor)',
          short_function:
            'Purifies high-yield DNA and RNA using automated magnetic beads',
        },
        {
          id: 'generic_microvolume_fluorometer',
          name_en:
            'Micro-Volume Spectrophotometer & Benchtop Fluorometer (UV-Vis / dsDNA)',
          name_ar:
            'مقياس الطيف الميكروي ومقياس الفلورة المكتبي (Micro-Volume Spectrophotometer & Benchtop Fluorometer)',
          short_function:
            'Quantifies nucleic acid concentration and purity from microliter volumes',
        },
        {
          id: 'generic_pcr_thermal_cycler',
          name_en: 'Conventional & Gradient PCR Thermal Cycler (96-Well)',
          name_ar:
            'جهاز تفاعل البوليميراز المتسلسل التقليدي والتدرجي (Gradient PCR Thermal Cycler)',
          short_function:
            'Amplifies target DNA sequences using programmable gradient thermal cycling',
        },
        {
          id: 'generic_qpcr_cycler',
          name_en: 'Real-Time Quantitative PCR Thermal Cycler (qPCR System)',
          name_ar:
            'جهاز تفاعل البوليميراز المتسلسل الكمي في الزمن الحقيقي (Real-Time qPCR Thermal Cycler)',
          short_function:
            'Amplifies and quantifies DNA/RNA in real time via fluorescence',
        },
        {
          id: 'generic_electrophoresis_system',
          name_en:
            'Nucleic Acid Gel & Capillary Electrophoresis System (DNA/RNA Fragment Analyzer)',
          name_ar:
            'نظام الفصل الكهربائي للأحماض النووية (Agarose Gel & Capillary DNA/RNA Electrophoresis)',
          short_function:
            'Separates and sizes DNA/RNA fragments by gel or capillary electrophoresis',
        },
        {
          id: 'generic_sanger_sequencer',
          name_en:
            'Multi-Capillary Sanger Genetic Analyzer & Fragment Sizing System',
          name_ar:
            'محلل التسلسل الجيني والشعيرات الكهربائية (Multi-Capillary Sanger Genetic Analyzer)',
          short_function:
            'Performs capillary Sanger DNA sequencing and fluorescent fragment sizing',
        },
        {
          id: 'generic_ngs_sequencer',
          name_en:
            'Benchtop Next-Generation Sequencing System (NGS / Sequencing-by-Synthesis)',
          name_ar:
            'جهاز التسلسل الجيني من الجيل التالي (Benchtop NGS DNA/RNA Sequencer)',
          short_function:
            'Executes high-throughput parallel DNA/RNA sequencing for genomics diagnostics',
        },
      ],
    },
    {
      category_id: 'microbiology_lab',
      category_name_en:
        'Microbiology & Sterility QC Laboratory (WHO / EU GMP Annex 1)',
      category_name_ar:
        'مخبر الأحياء الدقيقة والرقابة الحيوية (Microbiology QC Lab)',
      instruments: [
        {
          id: 'generic_precision_top_loading_balance',
          name_en: 'Precision Top-Loading Balance (1 mg / 10 mg - 6,200 g)',
          name_ar:
            'ميزان الدقة العلوية للأوزان الكبيرة والمحاليل المنظمة (Precision Top-Loading Balance)',
          short_function:
            'Weighs dehydrated culture media powders and microbiological samples accurately',
        },
        {
          id: 'generic_magnetic_stirrer',
          name_en: 'Digital Hotplate Magnetic Stirrer with Pt1000 Probe',
          name_ar:
            'جهاز التحريك المغناطيسي مع التسخين الرقمي ومستشعر الحرارة المغمور',
          short_function:
            'Dissolves and heats agar media and sterile buffers uniformly',
        },
        {
          id: 'generic_ph_meter',
          name_en:
            'Research-Grade Benchtop pH / mV / ORP Meter with Glass Electrode',
          name_ar:
            'جهاز قياس الأس الهيدروجيني والجهد الكهربائي المخبري الدقيق (Research-Grade pH / mV / ORP Meter)',
          short_function:
            'Verifies and adjusts culture media pH before and after sterilization',
        },
        {
          id: 'generic_thermostatic_water_bath',
          name_en:
            'Precision Circulating Thermostatic Calibration Water Bath (25.0 °C)',
          name_ar:
            'الحمام المائي الحراري الدوراني للمعايرة (Thermostatic Calibration Water Bath 25.0 °C)',
          short_function:
            'Maintains molten agar temperatures and controlled thermal sample incubation',
        },
        {
          id: 'generic_orbital_shaker',
          name_en: 'Orbital Platform Shaker & Media Mixer',
          name_ar: 'الهزاز المداري لتحضير ومجانسة الأوساط (Orbital Shaker)',
          short_function:
            'Provides uniform orbital agitation for liquid cultures and media mixing',
        },
        {
          id: 'generic_steam_autoclave',
          name_en:
            'Segmented Microbiology Steam Autoclaves (121 °C Clean vs. Biohazard Waste)',
          name_ar:
            'أجهزة التعقيم بالبخار المضغوط الأوتوكلاف 121 °C (فصل تام: أوساط نظيفة / نفايات بيولوجية)',
          short_function:
            'Sterilizes clean culture media and decontaminates biohazard waste with steam',
        },
        {
          id: 'generic_dry_heat_oven',
          name_en: 'Dry Heat Sterilization & Depyrogenation Oven (180–250 °C)',
          name_ar:
            'فرن التعقيم الحراري الجاف وإتلاف الذيفانات (Dry Heat Depyrogenation Oven)',
          short_function:
            'Sterilizes and depyrogenates glassware at 180–250 °C dry heat',
        },
        {
          id: 'generic_bi_auto_reader',
          name_en:
            'Rapid Biological Indicator Incubator & Auto-Reader (USP <1229.5>)',
          name_ar:
            'حاضنة وقارئ المؤشرات الحيوية السريع للأوتوكلاف (BI Auto-Reader - Geobacillus)',
          short_function:
            'Incubates and rapidly verifies sterilization spore-kill biological indicators',
        },
        {
          id: 'generic_microbial_incubator',
          name_en:
            'Microbiological Incubators (Bacterial 30–35 °C / Fungal 20–25 °C / Cooling)',
          name_ar:
            'حواضن التحضين الميكروبي (بكتيرية 30–35 °C / فطرية 20–25 °C / مبردة)',
          short_function:
            'Maintains segregated controlled temperatures for bacterial and fungal growth',
        },
        {
          id: 'generic_colony_counter',
          name_en: 'Digital Colony Counter & Illuminated Magnifying Lens',
          name_ar:
            'جهاز عدّ المستعمرات الرقمي مع العدسة المكبّرة المضيئة (Colony Counter)',
          short_function:
            'Illuminates Petri plates and tallies microbial colony forming units',
        },
        {
          id: 'generic_anaerobic_chamber',
          name_en: 'Anaerobic Incubation Chamber & GasPak Jar System (USP <62>/<71>)',
          name_ar:
            'حجرة ونظام التحضين اللاهوائي (Anaerobic Chamber & GasPak System)',
          short_function:
            'Maintains oxygen-free environments for cultivating obligate anaerobic microorganisms',
        },
        {
          id: 'generic_antibiotic_zone_reader',
          name_en:
            'Antibiotic Bioassay Zone Reader (Cylinder-Plate Potency — USP <81> / EP 2.7.2)',
          name_ar:
            'قارئ هالات تثبيط المضادات الحيوية (Antibiotic Bioassay Zone Reader — USP <81>)',
          short_function:
            'Measures microbial inhibition zone diameters to calculate antibiotic potency',
        },
        {
          id: 'generic_biological_microscope',
          name_en:
            'Phase-Contrast & Brightfield Biological Microscope (1000× Oil — USP <1113>)',
          name_ar:
            'المجهر البيولوجي المزدوج بتباين الطور والزيت المغمور 1000× (Biological Microscope)',
          short_function:
            'Visualizes stained bacteria, yeasts, spores, and microbial cell morphology',
        },
        {
          id: 'generic_glassware_washer',
          name_en:
            'Automatic Laboratory Glassware Washer & Hot-Air Drying Station',
          name_ar: 'غسالة ومجففة الزجاجيات المخبرية الأوتوماتيكية الحرارية',
          short_function:
            'Washes, thermally disinfects, and HEPA-dries microbiology laboratory glassware',
        },
        {
          id: 'generic_atp_bioluminometer',
          name_en:
            'ATP Hygiene Surface & Rinse Bioluminometer (ISO 18593 / GMP / HACCP)',
          name_ar:
            'مقياس التلألؤ الحيوي السريع لنظافة الأسطح والمياه (ATP Bioluminometer)',
          short_function:
            'Rapidly detects organic and microbial ATP residues on surfaces',
        },
        {
          id: 'generic_laminar_flow_cabinet',
          name_en:
            'Laminar Airflow (LAF) & Biosafety Cabinet Class II A2 (HEPA H14)',
          name_ar:
            'كابينة التدفق الصفائحي المعقم والأمان الحيوي (LAF / BSC Class II - HEPA H14)',
          short_function:
            'Provides HEPA-filtered sterile airflow protecting samples and operators',
        },
        {
          id: 'generic_media_preparator_pourer',
          name_en:
            'Automated Culture Media Preparator & Petri Dish Stacker-Pourer',
          name_ar:
            'منظومة تحضير الأوساط الآلية وموزع صب الأطباق العقيمة (Media Preparator & Pourer)',
          short_function:
            'Automates sterile culture media dispensing and uniform Petri plate pouring',
        },
        {
          id: 'generic_airborne_particle_counter',
          name_en:
            'Laser Airborne Particle Counter (0.5 / 5.0 µm — ISO 14644 / Annex 1)',
          name_ar:
            'عداد الجسيمات الهوائية الليزري للغرف النظيفة (Airborne Particle Counter 0.5 / 5.0 µm)',
          short_function:
            'Monitors non-viable 0.5 and 5.0 µm airborne cleanroom particles',
        },
        {
          id: 'generic_membrane_filtration_manifold',
          name_en: '0.45 µm Membrane Filtration Manifold & Oil-Free Vacuum Pump',
          name_ar:
            'منظومة الترشيح الغشائي 0.45 µm مع مضخة التفريغ (Water & MLT USP <61>/<1231>)',
          short_function:
            'Captures microorganisms from water and liquid samples onto membrane filters',
        },
        {
          id: 'generic_lal_endotoxin_reader',
          name_en: 'Kinetic Bacterial Endotoxins Reader (LAL / rFC — USP <85>)',
          name_ar:
            'جهاز فحص الذيفانات البكتيرية الداخلي الحركي (LAL Endotoxin Reader - USP <85>)',
          short_function:
            'Quantifies bacterial endotoxins in water and injectables via kinetic LAL',
        },
        {
          id: 'generic_ultrapure_water',
          name_en: 'Type 1 Ultrapure Water Purification System (18.2 MΩ·cm)',
          name_ar: 'محطة إنتاج المياه فائقة النقاء للصناعات الدوائية Type 1',
          short_function:
            'Supplies low-endotoxin, bacteria-free ultrapure water for microbiological testing',
        },
        {
          id: 'generic_paddle_homogenizer',
          name_en: 'Paddle Blender Homogenizer (ISO 7218 / USP <61>)',
          name_ar:
            'جهاز مجانسة العينات بالمجداف المعقم (Paddle Blender Homogenizer)',
          short_function:
            'Homogenizes solid samples inside sterile bags for microbial recovery',
        },
        {
          id: 'generic_microbial_air_sampler',
          name_en:
            'Active Viable Microbial Air Sampler (Impaction — USP <1116> / ISO 14698)',
          name_ar:
            'جهاز سحب العينات الهوائية الميكروبية النشط (Active Viable Air Sampler)',
          short_function:
            'Impacts airborne viable bacteria and fungi onto cleanroom agar plates',
        },
        {
          id: 'generic_microbial_id_system',
          name_en:
            'Automated Microbial ID System & McFarland Densitometer (Biochemical / Mass Spec ID)',
          name_ar:
            'منظومة التعريف الميكروبي الآلي ومقياس عكورة مكفرلاند (Microbial ID & McFarland)',
          short_function:
            'Identifies isolated microbial species and standardizes McFarland suspension turbidity',
        },
        {
          id: 'generic_steritest_pump',
          name_en:
            'Closed Canister Sterility Testing Pump (Closed-System — Grade A/B USP <71>)',
          name_ar:
            'مضخة فحص العقامة المغلقة للعبوات المعقمة (Closed Canister Sterility Pump - Grade A/B)',
          short_function:
            'Performs closed-canister membrane filtration for compendial sterility testing',
        },
        {
          id: 'generic_filter_integrity_tester',
          name_en:
            'Automated Sterilizing Filter Integrity Tester (Bubble Point, Diffusion & WIT — EU GMP Annex 1 PUPSIT)',
          name_ar:
            'جهاز فحص سلامة الفلاتر المعقمة 0.22 µm (نقطة الفقاعة والانتشار — Filter Integrity / PUPSIT)',
          short_function:
            'Verifies sterilizing filter integrity via bubble point and diffusion tests',
        },
        {
          id: 'generic_vhp_biodecontamination_unit',
          name_en:
            'Vaporized Hydrogen Peroxide (VHP) Bio-Decontamination Isolator Generator',
          name_ar:
            'وحدة التعقيم البيولوجي ببخار فوق أكسيد الهيدروجين (VHP Bio-Decontamination Unit)',
          short_function:
            'Bio-decontaminates sterility isolators and cleanrooms using vaporized hydrogen peroxide',
        },
      ],
    },
  ],
};

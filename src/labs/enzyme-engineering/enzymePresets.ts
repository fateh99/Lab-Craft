/**
 * Data-driven Enzyme Engineering presets (indicative textbook reference ranges).
 * Phase 1 Core (4): catalase, amylase, bromelain, invertase.
 * Phase 2 Extended & Applied (5): ppo, lipase, lox, alliinase, citrus_cleaner.
 *
 * Brand-neutral: no institutional names, author names, or copied articles.
 */

export type EnzymePresetId =
  | 'catalase'
  | 'amylase'
  | 'bromelain'
  | 'invertase'
  | 'ppo'
  | 'lipase'
  | 'lox'
  | 'alliinase'
  | 'citrus_cleaner';

export type AssayVisualType =
  | 'o2-foam'
  | 'lugol-shift'
  | 'gelatin-liquefaction'
  | 'benedict-shift'
  | 'browning-slice'
  | 'phenolphthalein-fade'
  | 'lox-a234-aroma'
  | 'alliinase-crush-balloon'
  | 'citrus-stain-tiles';

export type SubstrateTubeId =
  | 'h2o2'
  | 'starch-lugol'
  | 'gelatin'
  | 'sucrose-benedict'
  | 'catechol-o2'
  | 'oil-phenolphthalein'
  | 'linoleic-a234'
  | 'alliin-yeast'
  | 'grease-pectin';

export type PresetGroup = 'core' | 'extended';

export type DiagramVariant =
  | 'heme_tetramer'
  | 'starch_cleft'
  | 'papain_v_cleft'
  | 'glycoside_pocket'
  | 'binuclear_copper'
  | 'lid_hydrolase'
  | 'fatty_acid_tunnel'
  | 'plp_dimer'
  | 'synergy_mixture';

export type ActiveSiteNodeKind = 'residue' | 'cofactor' | 'ion' | 'component';

export interface ActiveSiteNode {
  id: string;
  shortLabel: string;
  roleTitleAr: string;
  roleTitleEn: string;
  roleDescAr: string;
  roleDescEn: string;
  kind: ActiveSiteNodeKind;
  color: string;
}

export interface ActiveSiteHotspot {
  id: string;
  label: { ar: string; en: string };
  role: { ar: string; en: string };
  cx: number;
  cy: number;
  color: string;
  kind: 'cofactor' | 'residue' | 'stabilizer';
}

export interface EnzymePreset {
  id: EnzymePresetId;
  group: PresetGroup;
  diagramVariant: DiagramVariant;
  /** False ONLY for multi-enzyme applied extracts like citrus_cleaner (excluded from single-enzyme ID mystery) */
  isPureEnzyme: boolean;
  /** Optional honesty banner for crude multi-enzyme mixtures */
  honestyLabel?: { ar: string; en: string };
  ecNumber: string;
  name: { ar: string; en: string };
  shortName: { ar: string; en: string };
  headerShortBadge?: { ar: string; en: string };
  source: { ar: string; en: string };
  substrate: { ar: string; en: string };
  substrateFormula: string;
  substrateShortLabel: string;
  product: { ar: string; en: string };
  reactionEquation: string;
  equationLtr: string;
  assayTubeId: SubstrateTubeId;
  assayType: AssayVisualType;
  assayLabel: { ar: string; en: string };
  assayReadoutUnit: string;
  activeSiteSummary: { ar: string; en: string };
  activeSiteResidues: string;
  activeSiteNodes: ActiveSiteNode[];
  hotspots: ActiveSiteHotspot[];
  /** Indicative textbook optimum temperature (°C) */
  optTempC: number;
  optTempRangeLabel: string;
  /** Temperature where thermal denaturation cliff begins (°C) */
  denatureOnsetC: number;
  /** Boiling / full loss threshold (°C) */
  boilThresholdC: number;
  /** Indicative textbook optimum pH */
  optPh: number;
  optPhRangeLabel: string;
  phHalfWidth: number;
  extractionBuffer: {
    name: { ar: string; en: string };
    saltFormula: string;
    saltMw: number;
    targetSaltG: number;
    targetVolumeMl: number;
    targetPh: number;
  };
  targetSampleMassG: number;
  kmMm: number;
  vmaxUml: number;
  proteinConcMgMl: number;
  dilutionFactor: number;
  application: {
    id: string;
    title: { ar: string; en: string };
    summary: { ar: string; en: string };
  };
  accentHex: string;
  badgeBgClass: string;
  badgeTextClass: string;
}

export const ENZYME_PRESETS: readonly EnzymePreset[] = [
  /* ===================== PHASE 1 — CORE (4) ===================== */
  {
    id: 'catalase',
    group: 'core',
    diagramVariant: 'heme_tetramer',
    isPureEnzyme: true,
    ecNumber: 'EC 1.11.1.6',
    name: { ar: 'الكاتالاز (Catalase)', en: 'Catalase' },
    shortName: { ar: 'كاتالاز', en: 'Catalase' },
    source: { ar: 'الكوسا الطازجة', en: 'Fresh Zucchini' },
    substrate: { ar: 'بيروكسيد الهيدروجين (H₂O₂)', en: 'Hydrogen Peroxide (H₂O₂)' },
    substrateFormula: 'H₂O₂',
    substrateShortLabel: '2 H₂O₂',
    product: { ar: 'ماء + أكسجين (H₂O + O₂↑)', en: 'Water + Oxygen (H₂O + O₂↑)' },
    reactionEquation: '2 H₂O₂ → 2 H₂O + O₂↑',
    equationLtr: '2 H₂O₂ → 2 H₂O + O₂↑',
    assayTubeId: 'h2o2',
    assayType: 'o2-foam',
    assayLabel: {
      ar: 'ارتفاع عمود رغوة O₂ المتصاعدة (mm)',
      en: 'Effervescent O₂ foam column height (mm)',
    },
    assayReadoutUnit: 'mm O₂',
    activeSiteSummary: {
      ar: 'مجموعة هيم حديدية (Fe³⁺) مع بقايا His و Asn لتنشيط تفكك H₂O₂ السريع.',
      en: 'Heme (Fe³⁺) prosthetic group assisted by catalytic His and Asn residues.',
    },
    activeSiteResidues: 'Heme (Fe³⁺) + His / Asn',
    activeSiteNodes: [
      {
        id: 'heme',
        shortLabel: 'Heme Fe³⁺',
        roleTitleAr: 'مجموعة الهيم Fe³⁺',
        roleTitleEn: 'Heme (Fe³⁺)',
        roleDescAr: 'المركز التأكسدي الرئيسي الذي يشطر رابطة O–O في H₂O₂ لإطلاق O₂↑.',
        roleDescEn: 'Redox iron center cleaving the O–O peroxide bond to release O₂↑.',
        kind: 'cofactor',
        color: '#DC2626',
      },
      {
        id: 'his',
        shortLabel: 'His',
        roleTitleAr: 'بقايا His',
        roleTitleEn: 'His residue',
        roleDescAr: 'تعمل كحامل بروتوني يثبّت الحالة الانتقالية خلال تفكك البيروكسيد.',
        roleDescEn: 'Proton shuttle stabilizing the peroxide transition state.',
        kind: 'residue',
        color: '#2563EB',
      },
      {
        id: 'asn',
        shortLabel: 'Asn',
        roleTitleAr: 'بقايا Asn',
        roleTitleEn: 'Asn residue',
        roleDescAr: 'تكوّن رابطة هيدروجينية لتوجيه جزيء H₂O₂ بدقة نحو مركز الهيم.',
        roleDescEn: 'Hydrogen-bonds and orients incoming H₂O₂ toward the heme iron.',
        kind: 'residue',
        color: '#0D9488',
      },
    ],
    hotspots: [
      {
        id: 'heme',
        label: { ar: 'مجموعة الهيم Fe³⁺', en: 'Heme (Fe³⁺)' },
        role: {
          ar: 'المركز التأكسدي الرئيسي الذي ينقل الإلكترونات لتفكيك رابطة O–O في H₂O₂.',
          en: 'Primary redox center cleaving the O–O peroxide bond.',
        },
        cx: 170,
        cy: 112,
        color: '#DC2626',
        kind: 'cofactor',
      },
      {
        id: 'his',
        label: { ar: 'بقايا His', en: 'His residue' },
        role: {
          ar: 'تعمل كحامل بروتوني يثبّت الحالة الانتقالية خلال التحفيز.',
          en: 'Acts as proton shuttle stabilizing the transition state.',
        },
        cx: 132,
        cy: 90,
        color: '#2563EB',
        kind: 'residue',
      },
      {
        id: 'asn',
        label: { ar: 'بقايا Asn', en: 'Asn residue' },
        role: {
          ar: 'تكوّن رابطة هيدروجينية لتوجيه جزيء H₂O₂ بدقة نحو الهيم.',
          en: 'Hydrogen-bonds and orients incoming H₂O₂ toward the heme iron.',
        },
        cx: 206,
        cy: 90,
        color: '#0D9488',
        kind: 'residue',
      },
    ],
    optTempC: 32,
    optTempRangeLabel: '25–37 °C',
    denatureOnsetC: 55,
    boilThresholdC: 72,
    optPh: 7.0,
    optPhRangeLabel: 'pH 6.8–7.4',
    phHalfWidth: 2.3,
    extractionBuffer: {
      name: { ar: 'منظّم فوسفات بارد pH 7.0', en: 'Cold Phosphate Buffer pH 7.0' },
      saltFormula: 'KH₂PO₄',
      saltMw: 136.09,
      targetSaltG: 0.68,
      targetVolumeMl: 100,
      targetPh: 7.0,
    },
    targetSampleMassG: 10.0,
    kmMm: 25.0,
    vmaxUml: 120,
    proteinConcMgMl: 2.4,
    dilutionFactor: 10,
    application: {
      id: 'peroxide-remediation',
      title: {
        ar: 'معالجة بقايا البيروكسيد والتبيض الحيوي',
        en: 'Peroxide Remediation & Bio-Bleaching',
      },
      summary: {
        ar: 'إزالة فائض H₂O₂ بعد عمليات التبيض النسيجي وتعقيم خطوط التصنيع الغذائي بفعالية وصداقة للبيئة.',
        en: 'Removes residual H₂O₂ after textile bleaching and aseptic food packaging lines without harsh chemicals.',
      },
    },
    accentHex: '#0284C7',
    badgeBgClass: 'bg-sky-50 border-sky-200',
    badgeTextClass: 'text-sky-800',
  },
  {
    id: 'amylase',
    group: 'core',
    diagramVariant: 'starch_cleft',
    isPureEnzyme: true,
    ecNumber: 'EC 3.2.1.1',
    name: { ar: 'الأميلاز (Amylase)', en: 'α-Amylase' },
    shortName: { ar: 'أميلاز', en: 'Amylase' },
    source: {
      ar: 'الشعير المنبّت / البطاطا / جل الألوفيرا',
      en: 'Malted Barley / Potato / Aloe Vera Gel',
    },
    substrate: { ar: 'النشاء (Starch)', en: 'Starch' },
    substrateFormula: '(C₆H₁₀O₅)ₙ',
    substrateShortLabel: 'Starch',
    product: { ar: 'مالتوز ودكسترينات (Maltose)', en: 'Maltose & Dextrins' },
    reactionEquation: 'Starch + n H₂O → Maltose + Dextrins',
    equationLtr: 'Starch + n H₂O → Maltose + Dextrins',
    assayTubeId: 'starch-lugol',
    assayType: 'lugol-shift',
    assayLabel: {
      ar: 'زوال لون اليود Lugol (أزرق داكن ← كهرماني)',
      en: 'Timed Lugol iodine clearing (blue-black → amber)',
    },
    assayReadoutUnit: 'ΔA₅₈₀',
    activeSiteSummary: {
      ar: 'ثلاثية تحفيزية حمضية Asp–Glu–Asp مع أيون Ca²⁺ كمثبّت بنيوي ضد الحرارة.',
      en: 'Acidic catalytic triad (Asp–Glu–Asp) stabilized structurally by Ca²⁺.',
    },
    activeSiteResidues: 'Asp–Glu–Asp + Ca²⁺',
    activeSiteNodes: [
      {
        id: 'asp1',
        shortLabel: 'Asp',
        roleTitleAr: 'نكليوفيل Asp',
        roleTitleEn: 'Asp nucleophile',
        roleDescAr: 'يبدأ الهجوم النكليوفيلي على رابطة α-1,4 الغليكوسيدية في سلسلة النشاء.',
        roleDescEn: 'Initiates nucleophilic attack on the α-1,4 glycosidic bond.',
        kind: 'residue',
        color: '#D97706',
      },
      {
        id: 'glu',
        shortLabel: 'Glu',
        roleTitleAr: 'مانح بروتون Glu',
        roleTitleEn: 'Glu acid/base',
        roleDescAr: 'يتبرّع ببروتون لشطر السلسلة ثم ينشّط جزيء الماء لتحرير المالتوز.',
        roleDescEn: 'Donates a proton to cleave the chain and activates water for release.',
        kind: 'residue',
        color: '#B45309',
      },
      {
        id: 'asp2',
        shortLabel: 'Asp',
        roleTitleAr: 'مثبّت Asp الانتقالي',
        roleTitleEn: 'Asp transition stabilizer',
        roleDescAr: 'يثبّت ذرة الهيدروجين في الحالة الانتقالية للسكر داخل الشق العميق.',
        roleDescEn: 'Hydrogen-bonds the transition-state sugar inside the deep cleft.',
        kind: 'residue',
        color: '#92400E',
      },
      {
        id: 'ca2',
        shortLabel: 'Ca²⁺',
        roleTitleAr: 'أيون Ca²⁺ المثبّت',
        roleTitleEn: 'Ca²⁺ stabilizer ion',
        roleDescAr: 'يحمي البنية الثلاثية للشق التحفيزي من التفكك الحراري حتى ~60 °C.',
        roleDescEn: 'Stabilizes the cleft architecture against thermal unfolding up to ~60 °C.',
        kind: 'ion',
        color: '#16A34A',
      },
    ],
    hotspots: [
      {
        id: 'asp-nuc',
        label: { ar: 'ثلاثية Asp–Glu–Asp', en: 'Asp–Glu–Asp triad' },
        role: {
          ar: 'تشطر الرابطة الغليكوسيدية α-1,4 بالهجوم النكليوفيلي وتبرّع البروتون.',
          en: 'Cleaves α-1,4 glycosidic bonds via concerted acid-base catalysis.',
        },
        cx: 170,
        cy: 112,
        color: '#D97706',
        kind: 'residue',
      },
      {
        id: 'ca2',
        label: { ar: 'أيون Ca²⁺ المثبّت', en: 'Ca²⁺ stabilizer' },
        role: {
          ar: 'يحمي البنية الثلاثية للجيب التحفيزي من التفكك الحراري أثناء العمل عند 55–65 °C.',
          en: 'Locks the tertiary fold around the pocket, raising thermal stability to ~60 °C.',
        },
        cx: 132,
        cy: 92,
        color: '#16A34A',
        kind: 'stabilizer',
      },
      {
        id: 'subsite',
        label: { ar: 'جيب ارتباط الغلوكوز', en: 'Glycan subsite' },
        role: {
          ar: 'يمسك بسلسلة النشاء ويوجّه الرابطة المستهدفة أمام Glu التحفيزية.',
          en: 'Positions the starch helix directly over the catalytic Glu residue.',
        },
        cx: 206,
        cy: 90,
        color: '#7C3AED',
        kind: 'residue',
      },
    ],
    optTempC: 60,
    optTempRangeLabel: '55–65 °C',
    denatureOnsetC: 72,
    boilThresholdC: 86,
    optPh: 5.6,
    optPhRangeLabel: 'pH 5.2–6.0',
    phHalfWidth: 2.0,
    extractionBuffer: {
      name: { ar: 'منظّم أسيتات بارد pH 5.6 + CaCl₂', en: 'Cold Acetate Buffer pH 5.6 + CaCl₂' },
      saltFormula: 'NaOAc·3H₂O',
      saltMw: 136.08,
      targetSaltG: 0.68,
      targetVolumeMl: 100,
      targetPh: 5.6,
    },
    targetSampleMassG: 10.0,
    kmMm: 4.5,
    vmaxUml: 95,
    proteinConcMgMl: 1.9,
    dilutionFactor: 5,
    application: {
      id: 'starch-hydrolysis',
      title: {
        ar: 'تحليل النشاء والصناعات الغذائية',
        en: 'Starch Hydrolysis & Food Processing',
      },
      summary: {
        ar: 'إسالة النشاء في صناعة الخبز، شراب الغلوكوز، وتحسين قوام المنتجات الغذائية والورق.',
        en: 'Liquefies starch for baking, syrup production, brewing, and biodegradable sizing.',
      },
    },
    accentHex: '#D97706',
    badgeBgClass: 'bg-amber-50 border-amber-200',
    badgeTextClass: 'text-amber-800',
  },
  {
    id: 'bromelain',
    group: 'core',
    diagramVariant: 'papain_v_cleft',
    isPureEnzyme: true,
    ecNumber: 'EC 3.4.22.32',
    name: { ar: 'البروميلين (Bromelain)', en: 'Bromelain' },
    shortName: { ar: 'بروميلين', en: 'Bromelain' },
    source: { ar: 'الأناناس الطازج', en: 'Fresh Pineapple' },
    substrate: { ar: 'الجيلاتين / الكازين (بروتين)', en: 'Gelatin / Casein Protein' },
    substrateFormula: 'Polypeptide',
    substrateShortLabel: 'Peptide',
    product: { ar: 'ببتيدات ذائبة (Peptides)', en: 'Soluble Peptides' },
    reactionEquation: 'Protein (gel) + H₂O → Soluble Peptides',
    equationLtr: 'Protein (gel) + H₂O → Soluble Peptides',
    assayTubeId: 'gelatin',
    assayType: 'gelatin-liquefaction',
    assayLabel: {
      ar: 'تميّع الجيلاتين مقابل تصلّبه في الشاهد المغلي',
      en: 'Gelatin liquefaction vs. solid boiled control',
    },
    assayReadoutUnit: '% liq',
    activeSiteSummary: {
      ar: 'ثنائية بروتياز ثيولية Cys–His تشطر الروابط الببتيدية بكفاءة.',
      en: 'Thiol-protease catalytic dyad (Cys–His) cleaving internal peptide bonds.',
    },
    activeSiteResidues: 'Cys (S⁻) – His (H⁺) dyad',
    activeSiteNodes: [
      {
        id: 'cys',
        shortLabel: 'Cys (S⁻)',
        roleTitleAr: 'ثيول Cys (S⁻)',
        roleTitleEn: 'Catalytic Cys (S⁻)',
        roleDescAr: 'نكليوفيل قوي يهاجم الرابطة الببتيدية لشطر البروتين إلى ببتيدات أصغر.',
        roleDescEn: 'Strong thiolate nucleophile cleaving peptide bonds into fragments.',
        kind: 'residue',
        color: '#059669',
      },
      {
        id: 'his',
        shortLabel: 'His (H⁺)',
        roleTitleAr: 'قاعدة His (H⁺)',
        roleTitleEn: 'Catalytic His (H⁺)',
        roleDescAr: 'تسحب بروتوناً من Cys لتنشيط الهجوم النكليوفيلي داخل الشق V.',
        roleDescEn: 'Deprotonates Cys–SH inside the V-cleft to activate catalysis.',
        kind: 'residue',
        color: '#2563EB',
      },
    ],
    hotspots: [
      {
        id: 'cys',
        label: { ar: 'ثيول Cys المحفّز', en: 'Catalytic Cys–SH' },
        role: {
          ar: 'يعمل كنكليوفيل قوي يهاجم الكربونيل الببتيدي ويكوّن وسيط ثيوإستر.',
          en: 'Nucleophilic thiolate attacks the peptide carbonyl to form a thioester intermediate.',
        },
        cx: 152,
        cy: 112,
        color: '#059669',
        kind: 'residue',
      },
      {
        id: 'his-b',
        label: { ar: 'قاعدة His', en: 'Catalytic His' },
        role: {
          ar: 'تُنشّط مجموعة –SH في Cys بسحب البروتون لتقوية الهجوم التحفيزي.',
          en: 'Deprotonates Cys–SH to boost its nucleophilic strength.',
        },
        cx: 192,
        cy: 108,
        color: '#2563EB',
        kind: 'residue',
      },
      {
        id: 's-pocket',
        label: { ar: 'قناة ربط السلسلة الببتيدية', en: 'Peptide cleft' },
        role: {
          ar: 'تحتضن سلاسل الجيلاتين الغنية بالبرولين والغليسين قبل شطرها.',
          en: 'Binds gelatin polypeptide chains across the cleavage groove.',
        },
        cx: 170,
        cy: 80,
        color: '#EA580C',
        kind: 'stabilizer',
      },
    ],
    optTempC: 50,
    optTempRangeLabel: '45–55 °C',
    denatureOnsetC: 62,
    boilThresholdC: 76,
    optPh: 6.7,
    optPhRangeLabel: 'pH 6.5–7.0',
    phHalfWidth: 2.2,
    extractionBuffer: {
      name: { ar: 'منظّم فوسفات بارد pH 6.7', en: 'Cold Phosphate Buffer pH 6.7' },
      saltFormula: 'KH₂PO₄',
      saltMw: 136.09,
      targetSaltG: 0.68,
      targetVolumeMl: 100,
      targetPh: 6.7,
    },
    targetSampleMassG: 10.0,
    kmMm: 2.0,
    vmaxUml: 80,
    proteinConcMgMl: 2.0,
    dilutionFactor: 4,
    application: {
      id: 'proteolysis-detergents',
      title: {
        ar: 'تطرية البروتينات وتحليل الجيلاتين والمستحضرات الحيوية',
        en: 'Protein Tenderizing, Gelatin Hydrolysis & Biologics',
      },
      summary: {
        ar: 'تطرية البروتينات الغذائية، إزالة البقع البروتينية في المنظّفات الحيوية، واستخدامات صيدلانية متخصصة.',
        en: 'Breaks down protein stains in eco-detergents and enables controlled food protein hydrolysis.',
      },
    },
    accentHex: '#059669',
    badgeBgClass: 'bg-emerald-50 border-emerald-200',
    badgeTextClass: 'text-emerald-800',
  },
  {
    id: 'invertase',
    group: 'core',
    diagramVariant: 'glycoside_pocket',
    isPureEnzyme: true,
    ecNumber: 'EC 3.2.1.26',
    name: { ar: 'الإنفرتاز (Invertase)', en: 'Invertase' },
    shortName: { ar: 'إنفرتاز', en: 'Invertase' },
    source: { ar: 'خميرة الخبز', en: 'Baker’s Yeast' },
    substrate: { ar: 'السكروز (Sucrose — غير مختزل)', en: 'Sucrose (non-reducing)' },
    substrateFormula: 'C₁₂H₂₂O₁₁',
    substrateShortLabel: 'Sucrose',
    product: { ar: 'غلوكوز + فركتوز (سكر مختزل)', en: 'Glucose + Fructose (reducing)' },
    reactionEquation: 'Sucrose + H₂O → Glucose + Fructose',
    equationLtr: 'Sucrose + H₂O → Glucose + Fructose',
    assayTubeId: 'sucrose-benedict',
    assayType: 'benedict-shift',
    assayLabel: {
      ar: 'تحوّل كاشف Benedict (أزرق ← أحمر قرميدي Cu₂O)',
      en: 'Benedict shift (blue → brick-red Cu₂O)',
    },
    assayReadoutUnit: 'Cu₂O',
    activeSiteSummary: {
      ar: 'زوج Asp / Glu هيدرولاز غليكوسيدي يشطر رابطة السكروز غير المختزلة.',
      en: 'Asp / Glu glycoside hydrolase catalytic pair cleaving the sucrose linkage.',
    },
    activeSiteResidues: 'Asp / Glu pair',
    activeSiteNodes: [
      {
        id: 'asp',
        shortLabel: 'Asp',
        roleTitleAr: 'نكليوفيل Asp',
        roleTitleEn: 'Asp nucleophile',
        roleDescAr: 'يهاجم كربون الفركتوز لتشكيل وسيط تساهمي قبل شطر السكروز.',
        roleDescEn: 'Attacks the anomeric fructose carbon to cleave sucrose.',
        kind: 'residue',
        color: '#BE123C',
      },
      {
        id: 'glu',
        shortLabel: 'Glu',
        roleTitleAr: 'مانح بروتون Glu',
        roleTitleEn: 'Glu acid/base',
        roleDescAr: 'يحرّر الغلوكوز بالتبرّع بالبروتون ثم ينشّط الماء لإطلاق الفركتوز.',
        roleDescEn: 'Protonates leaving glucose and activates water to release fructose.',
        kind: 'residue',
        color: '#9333EA',
      },
    ],
    hotspots: [
      {
        id: 'asp-inv',
        label: { ar: 'نكليوفيل Asp', en: 'Asp nucleophile' },
        role: {
          ar: 'يهاجم كربون الفركتوز أنوميرياً لتشكيل وسيط إنزيم–سكر.',
          en: 'Attacks the anomeric carbon of fructose to form a covalent intermediate.',
        },
        cx: 150,
        cy: 112,
        color: '#BE123C',
        kind: 'residue',
      },
      {
        id: 'glu-inv',
        label: { ar: 'مانح بروتون Glu', en: 'Glu acid/base' },
        role: {
          ar: 'يتبرّع ببروتون لتحرير الغلوكوز ثم ينشّط الماء لإطلاق الفركتوز.',
          en: 'Protonates the leaving glucose and later activates water to release fructose.',
        },
        cx: 192,
        cy: 112,
        color: '#9333EA',
        kind: 'residue',
      },
      {
        id: 'fruct-pocket',
        label: { ar: 'جيب الفركتوز', en: 'Fructose pocket' },
        role: {
          ar: 'يحدّد خصوصية الإنزيم نحو وحدة الفركتوفورانوز الطرفية.',
          en: 'Confers strict specificity for terminal fructofuranosyl units.',
        },
        cx: 170,
        cy: 80,
        color: '#0891B2',
        kind: 'stabilizer',
      },
    ],
    optTempC: 52,
    optTempRangeLabel: '50–55 °C',
    denatureOnsetC: 63,
    boilThresholdC: 76,
    optPh: 5.0,
    optPhRangeLabel: 'pH 4.8–5.2',
    phHalfWidth: 1.9,
    extractionBuffer: {
      name: { ar: 'منظّم سيترات/أسيتات بارد pH 5.0', en: 'Cold Citrate/Acetate Buffer pH 5.0' },
      saltFormula: 'NaOAc·3H₂O',
      saltMw: 136.08,
      targetSaltG: 0.68,
      targetVolumeMl: 100,
      targetPh: 5.0,
    },
    targetSampleMassG: 5.0,
    kmMm: 10.0,
    vmaxUml: 100,
    proteinConcMgMl: 2.0,
    dilutionFactor: 10,
    application: {
      id: 'invert-sugar',
      title: {
        ar: 'إنتاج السكر المحوّل والحلويات',
        en: 'Invert Sugar & Confectionery',
      },
      summary: {
        ar: 'تحويل السكروز إلى خليط غلوكوز–فركتوز أكثر حلاوة ومقاوم للتبلور في الحلويات والمربيات.',
        en: 'Converts sucrose to sweeter, non-crystallizing invert syrup for fondants, jams, and beverages.',
      },
    },
    accentHex: '#BE123C',
    badgeBgClass: 'bg-rose-50 border-rose-200',
    badgeTextClass: 'text-rose-800',
  },

  /* ===================== PHASE 2 — EXTENDED & APPLIED (5) ===================== */
  {
    id: 'ppo',
    group: 'extended',
    diagramVariant: 'binuclear_copper',
    isPureEnzyme: true,
    ecNumber: 'EC 1.10.3.1',
    name: { ar: 'البولي فينول أوكسيداز (PPO)', en: 'Polyphenol Oxidase (PPO)' },
    shortName: { ar: 'PPO', en: 'PPO' },
    source: { ar: 'التفاح الطازج', en: 'Fresh Apple' },
    substrate: { ar: 'كاتيكول / بوليفينولات + O₂', en: 'Catechol / Polyphenols + O₂' },
    substrateFormula: 'C₆H₄(OH)₂',
    substrateShortLabel: 'Catechol + O₂',
    product: { ar: 'o-كينونات ← صباغ ميلانين بني', en: 'o-Quinones → Brown Melanin' },
    reactionEquation: 'Catechol + ½ O₂ → o-Quinone → Melanin',
    equationLtr: 'Catechol + ½ O₂ → o-Quinone → Melanin',
    assayTubeId: 'catechol-o2',
    assayType: 'browning-slice',
    assayLabel: {
      ar: 'التسمّر الإنزيمي (كريمي باهت ← كهرماني ← بني داكن)',
      en: 'Enzymatic browning (pale cream → amber → dark brown)',
    },
    assayReadoutUnit: 'ΔA₄₂₀',
    activeSiteSummary: {
      ar: 'مركز نحاس ثنائي النواة (Cu²⁺–Cu²⁺) منسّق ببقايا His لتنشيط O₂ وأكسدة الفينولات.',
      en: 'Binuclear copper (Cu²⁺–Cu²⁺) active site coordinated by His residues to activate O₂.',
    },
    activeSiteResidues: 'Cu²⁺–O₂–Cu²⁺ + His',
    activeSiteNodes: [
      {
        id: 'cua',
        shortLabel: 'Cu²⁺ (A)',
        roleTitleAr: 'مركز النحاس Cu²⁺ (A)',
        roleTitleEn: 'Copper center Cu²⁺ (A)',
        roleDescAr: 'يربط جزيء الأكسجين O₂ بالتعاون مع Cu(B) لأكسدة الكاتيكول إلى o-Quinone.',
        roleDescEn: 'Binds dioxygen with Cu(B) to oxidize catechol into o-quinone.',
        kind: 'cofactor',
        color: '#B45309',
      },
      {
        id: 'cub',
        shortLabel: 'Cu²⁺ (B)',
        roleTitleAr: 'مركز النحاس Cu²⁺ (B)',
        roleTitleEn: 'Copper center Cu²⁺ (B)',
        roleDescAr: 'يكمل الجسر الأكسجيني؛ يتعطّل عند احتجازه بمادة EDTA الخالبية.',
        roleDescEn: 'Completes the O₂ bridge; chelated and inhibited by EDTA.',
        kind: 'cofactor',
        color: '#C2410C',
      },
      {
        id: 'his',
        shortLabel: 'His',
        roleTitleAr: 'بقايا His المنسّقة',
        roleTitleEn: 'Coordinating His',
        roleDescAr: 'تثبّت المسافة الهندسية الدقيقة بين أيوني النحاس داخل الجيب.',
        roleDescEn: 'Maintains exact binuclear Cu–Cu geometry inside the pocket.',
        kind: 'residue',
        color: '#2563EB',
      },
    ],
    hotspots: [
      {
        id: 'cu-a',
        label: { ar: 'أيون Cu²⁺ (A)', en: 'Cu²⁺ (A) center' },
        role: {
          ar: 'يربط الأكسجين الجزيئي O₂ بالتكامل مع النحاس المجاور لأكسدة الكاتيكول.',
          en: 'Binds dioxygen alongside Cu(B) to oxidize catechol to o-quinone.',
        },
        cx: 150,
        cy: 112,
        color: '#B45309',
        kind: 'cofactor',
      },
      {
        id: 'cu-b',
        label: { ar: 'أيون Cu²⁺ (B)', en: 'Cu²⁺ (B) center' },
        role: {
          ar: 'يُثبَّت ببقايا His؛ ويتعطّل الإنزيم عند احتجازه بمادة EDTA الخالبية.',
          en: 'Coordinated by His residues; chelated and inhibited by EDTA.',
        },
        cx: 192,
        cy: 112,
        color: '#C2410C',
        kind: 'cofactor',
      },
      {
        id: 'his-ppo',
        label: { ar: 'بقايا His المنسّقة', en: 'Coordinating His' },
        role: {
          ar: 'تحافظ على المسافة الهندسية الدقيقة بين أيوني النحاس.',
          en: 'Maintains exact binuclear Cu–Cu geometry inside the active pocket.',
        },
        cx: 170,
        cy: 80,
        color: '#2563EB',
        kind: 'residue',
      },
    ],
    optTempC: 30,
    optTempRangeLabel: '25–35 °C',
    denatureOnsetC: 60,
    boilThresholdC: 70,
    optPh: 6.2,
    optPhRangeLabel: 'pH 6.0–6.5',
    phHalfWidth: 1.9,
    extractionBuffer: {
      name: { ar: 'منظّم فوسفات بارد pH 6.2', en: 'Cold Phosphate Buffer pH 6.2' },
      saltFormula: 'KH₂PO₄',
      saltMw: 136.09,
      targetSaltG: 0.68,
      targetVolumeMl: 100,
      targetPh: 6.2,
    },
    targetSampleMassG: 10.0,
    kmMm: 3.5,
    vmaxUml: 68,
    proteinConcMgMl: 1.7,
    dilutionFactor: 5,
    application: {
      id: 'anti-browning',
      title: {
        ar: 'منع التسمّر وحفظ الأغذية الطازجة',
        en: 'Anti-Browning & Fresh Produce Preservation',
      },
      summary: {
        ar: 'تثبيط PPO بحمض الأسكوربيك أو الستريك أو EDTA لإطالة نضارة الفواكه المقطّعة والعصائر.',
        en: 'Controls browning in fresh-cut apples, potatoes, and juices using ascorbate, citrate, or EDTA.',
      },
    },
    accentHex: '#92400E',
    badgeBgClass: 'bg-amber-50 border-amber-300',
    badgeTextClass: 'text-amber-900',
  },
  {
    id: 'lipase',
    group: 'extended',
    diagramVariant: 'lid_hydrolase',
    isPureEnzyme: true,
    ecNumber: 'EC 3.1.1.3',
    name: { ar: 'الليباز (Lipase)', en: 'Lipase' },
    shortName: { ar: 'ليباز', en: 'Lipase' },
    source: { ar: 'نوى التمر', en: 'Date Pits (Date Seeds)' },
    substrate: { ar: 'مستحلب ثلاثي الغليسريد + H₂O', en: 'Triglyceride Oil Emulsion + H₂O' },
    substrateFormula: 'TAG + H₂O',
    substrateShortLabel: 'Triglyceride',
    product: { ar: 'أحماض دهنية حرّة (FFA) + غليسرول', en: 'Free Fatty Acids (FFA) + Glycerol' },
    reactionEquation: 'Triglyceride + 3 H₂O → Glycerol + 3 FFA',
    equationLtr: 'Triglyceride + 3 H₂O → Glycerol + 3 FFA',
    assayTubeId: 'oil-phenolphthalein',
    assayType: 'phenolphthalein-fade',
    assayLabel: {
      ar: 'زوال لون Phenolphthalein الوردي (pH 8.5 → عديم اللون)',
      en: 'Phenolphthalein pink fades to colorless as FFA lowers pH',
    },
    assayReadoutUnit: 'mL NaOH',
    activeSiteSummary: {
      ar: 'ثلاثية تحفيزية Ser–His–Asp ضمن طيّة α/β-hydrolase مع غطاء كاره للماء.',
      en: 'Ser–His–Asp catalytic triad in an α/β-hydrolase fold shielded by a hydrophobic lid.',
    },
    activeSiteResidues: 'Ser–His–Asp triad',
    activeSiteNodes: [
      {
        id: 'ser',
        shortLabel: 'Ser',
        roleTitleAr: 'نكليوفيل Ser',
        roleTitleEn: 'Catalytic Ser',
        roleDescAr: 'يهاجم رابطة الإستر في ثلاثي الغليسريد مكوّناً وسيط أسيل–إنزيم.',
        roleDescEn: 'Attacks the triglyceride ester bond to form an acyl-enzyme intermediate.',
        kind: 'residue',
        color: '#0D9488',
      },
      {
        id: 'his',
        shortLabel: 'His',
        roleTitleAr: 'قاعدة His',
        roleTitleEn: 'Catalytic His',
        roleDescAr: 'تسحب بروتوناً من Ser لتعزيز قوة الهجوم التحفيزي بعد انفتاح الغطاء.',
        roleDescEn: 'Activates Ser–OH as a general base once the hydrophobic lid flips open.',
        kind: 'residue',
        color: '#2563EB',
      },
      {
        id: 'asp',
        shortLabel: 'Asp',
        roleTitleAr: 'مثبّت Asp',
        roleTitleEn: 'Stabilizing Asp',
        roleDescAr: 'يثبّت الشحنة الموجبة على His لإتمام الترحيل البروتوني في الثلاثية.',
        roleDescEn: 'Stabilizes protonated His to sustain the catalytic relay triad.',
        kind: 'residue',
        color: '#7C3AED',
      },
    ],
    hotspots: [
      {
        id: 'ser',
        label: { ar: 'نكليوفيل Ser', en: 'Catalytic Ser' },
        role: {
          ar: 'يهاجم رابطة الإستر في الدهون الثلاثية مكوّناً وسيط أسيل–إنزيم.',
          en: 'Attacks the ester carbonyl of triglycerides to form an acyl-enzyme intermediate.',
        },
        cx: 150,
        cy: 112,
        color: '#0D9488',
        kind: 'residue',
      },
      {
        id: 'his-lip',
        label: { ar: 'قاعدة His', en: 'Catalytic His' },
        role: {
          ar: 'تسحب بروتوناً من Ser لتعزيز الهجوم النكليوفيلي.',
          en: 'Acts as general base activating the Ser hydroxyl.',
        },
        cx: 184,
        cy: 112,
        color: '#2563EB',
        kind: 'residue',
      },
      {
        id: 'asp-lip',
        label: { ar: 'مثبّت Asp والغطاء الدهني', en: 'Asp & hydrophobic lid' },
        role: {
          ar: 'يثبّت شحنة His؛ ويفتح الغطاء عند التماس مع السطح البيني زيت/ماء.',
          en: 'Stabilizes His while the hydrophobic lid opens at the oil–water interface.',
        },
        cx: 170,
        cy: 80,
        color: '#7C3AED',
        kind: 'stabilizer',
      },
    ],
    optTempC: 40,
    optTempRangeLabel: '35–45 °C',
    denatureOnsetC: 58,
    boilThresholdC: 72,
    optPh: 7.5,
    optPhRangeLabel: 'pH 7.0–8.0',
    phHalfWidth: 2.1,
    extractionBuffer: {
      name: { ar: 'منظّم فوسفات بارد pH 7.5', en: 'Cold Phosphate Buffer pH 7.5' },
      saltFormula: 'KH₂PO₄',
      saltMw: 136.09,
      targetSaltG: 0.68,
      targetVolumeMl: 100,
      targetPh: 7.5,
    },
    targetSampleMassG: 10.0,
    kmMm: 6.0,
    vmaxUml: 72,
    proteinConcMgMl: 1.8,
    dilutionFactor: 5,
    application: {
      id: 'lipid-wastewater',
      title: {
        ar: 'تحليل الدهون ومعالجة المخلّفات الزيتية',
        en: 'Lipid Hydrolysis & Oily Wastewater Treatment',
      },
      summary: {
        ar: 'تفكيك بقع الدهون والزيوت الصناعية والمنزلية عند درجات حرارة معتدلة.',
        en: 'Degrades stubborn lipid greases in wastewater treatment and cold-wash bio-detergents.',
      },
    },
    accentHex: '#0F766E',
    badgeBgClass: 'bg-teal-50 border-teal-200',
    badgeTextClass: 'text-teal-800',
  },
  {
    id: 'lox',
    group: 'extended',
    diagramVariant: 'fatty_acid_tunnel',
    isPureEnzyme: true,
    ecNumber: 'EC 1.13.11.12',
    name: { ar: 'الليبووكسيجيناز (LOX)', en: 'Lipoxygenase (LOX)' },
    shortName: { ar: 'LOX', en: 'LOX' },
    source: { ar: 'الحمص', en: 'Chickpea' },
    substrate: { ar: 'حمض اللينوليك (PUFA) + O₂', en: 'Linoleic Acid (PUFA) + O₂' },
    substrateFormula: 'PUFA + O₂',
    substrateShortLabel: 'Linoleic + O₂',
    product: { ar: 'هيدروبيروكسيدات دايين مترافق (A₂₃₄)', en: 'Conjugated Diene Hydroperoxides (A₂₃₄)' },
    reactionEquation: 'Linoleic acid + O₂ → ROOH (A₂₃₄↑)',
    equationLtr: 'Linoleic acid + O₂ → ROOH (A₂₃₄↑)',
    assayTubeId: 'linoleic-a234',
    assayType: 'lox-a234-aroma',
    assayLabel: {
      ar: 'مؤشر الامتصاص UV عند A₂₃₄ وملف الرائحة الخضراء',
      en: 'Simulated A₂₃₄ UV gauge & volatile aroma profile',
    },
    assayReadoutUnit: 'A₂₃₄',
    activeSiteSummary: {
      ar: 'مركز حديد غير هيمي أحادي النواة (Fe²⁺/Fe³⁺) يُنشّط بيروكسدة الأحماض الدهنية غير المشبعة.',
      en: 'Non-heme mononuclear iron center (Fe²⁺/Fe³⁺) catalyzing PUFA hydroperoxidation.',
    },
    activeSiteResidues: 'Non-heme Fe²⁺/Fe³⁺ + His',
    activeSiteNodes: [
      {
        id: 'fe',
        shortLabel: 'Fe²⁺/Fe³⁺',
        roleTitleAr: 'حديد غير هيمي Fe²⁺/Fe³⁺',
        roleTitleEn: 'Non-heme Fe²⁺/Fe³⁺',
        roleDescAr: 'ينزع ذرة H من سلسلة حمض اللينوليك داخل القناة لإدخال O₂ وتكوين ROOH.',
        roleDescEn: 'Abstracts a bis-allylic H inside the tunnel before O₂ insertion into ROOH.',
        kind: 'cofactor',
        color: '#EA580C',
      },
      {
        id: 'his',
        shortLabel: 'His',
        roleTitleAr: 'بقايا His المنسّقة للحديد',
        roleTitleEn: 'Coordinating His',
        roleDescAr: 'تثبّت أيون الحديد غير الهيمي (دون حلقة بورفيرين) داخل القناة الكارهة للماء.',
        roleDescEn: 'Anchors mononuclear non-heme iron inside the L-shaped hydrophobic channel.',
        kind: 'residue',
        color: '#2563EB',
      },
    ],
    hotspots: [
      {
        id: 'fe-lox',
        label: { ar: 'حديد غير هيمي Fe²⁺/Fe³⁺', en: 'Non-heme Fe²⁺/Fe³⁺' },
        role: {
          ar: 'يتأرجح بين Fe³⁺ و Fe²⁺ لنزع ذرة هيدروجين من السلسلة الدهنية وتكوين جذر مترافق.',
          en: 'Cycles Fe³⁺/Fe²⁺ to abstract a bis-allylic H atom before dioxygen insertion.',
        },
        cx: 170,
        cy: 112,
        color: '#EA580C',
        kind: 'cofactor',
      },
      {
        id: 'his-lox',
        label: { ar: 'بقايا His المنسّقة للحديد', en: 'Iron-binding His' },
        role: {
          ar: 'تثبّت أيون الحديد دون حلقة هيم داخل الجيب الكاره للماء.',
          en: 'Coordinates non-heme iron inside the hydrophobic fatty-acid cavity.',
        },
        cx: 136,
        cy: 90,
        color: '#2563EB',
        kind: 'residue',
      },
      {
        id: 'hydro-chan',
        label: { ar: 'قناة PUFA الكارهة للماء', en: 'PUFA channel' },
        role: {
          ar: 'توجّه الرابطة المزدوجة لحمض اللينوليك لانتقاء موضع الأكسدة بدقة.',
          en: 'Guides linoleic acid stereo-selectively for 9- or 13-hydroperoxide formation.',
        },
        cx: 204,
        cy: 90,
        color: '#16A34A',
        kind: 'stabilizer',
      },
    ],
    optTempC: 30,
    optTempRangeLabel: '25–35 °C',
    denatureOnsetC: 56,
    boilThresholdC: 72,
    optPh: 6.5,
    optPhRangeLabel: 'pH 6.0–7.0 (isoforms 6.5–8.0)',
    phHalfWidth: 2.2,
    extractionBuffer: {
      name: { ar: 'منظّم فوسفات بارد pH 6.5', en: 'Cold Phosphate Buffer pH 6.5' },
      saltFormula: 'KH₂PO₄',
      saltMw: 136.09,
      targetSaltG: 0.68,
      targetVolumeMl: 100,
      targetPh: 6.5,
    },
    targetSampleMassG: 10.0,
    kmMm: 0.8,
    vmaxUml: 54,
    proteinConcMgMl: 1.5,
    dilutionFactor: 5,
    application: {
      id: 'aroma-volatiles',
      title: {
        ar: 'إنتاج النوتات العطرية والمنكّهات الحيوية',
        en: 'Green Aroma Notes & Bio-Flavors',
      },
      summary: {
        ar: 'توليد مركّبات خضراء/عشبية طازجة بتحكّم زمني، مع تجنّب الأكسدة المفرطة ذات النكهة البقولية.',
        en: 'Produces fresh grassy/green volatiles under controlled conditions while avoiding beany off-notes.',
      },
    },
    accentHex: '#65A30D',
    badgeBgClass: 'bg-lime-50 border-lime-300',
    badgeTextClass: 'text-lime-900',
  },
  {
    id: 'alliinase',
    group: 'extended',
    diagramVariant: 'plp_dimer',
    isPureEnzyme: true,
    ecNumber: 'EC 4.4.1.4',
    name: { ar: 'الأليناز (Alliinase)', en: 'Alliinase' },
    shortName: { ar: 'أليناز', en: 'Alliinase' },
    source: { ar: 'الثوم الطازج', en: 'Fresh Garlic' },
    substrate: { ar: 'الأليين (Alliin — عديم الرائحة)', en: 'Alliin (odorless)' },
    substrateFormula: 'Alliin',
    substrateShortLabel: 'Alliin',
    product: { ar: 'أليسين (Allicin) + بيروفات + NH₃', en: 'Allicin + Pyruvate + NH₃' },
    reactionEquation: '2 Alliin + H₂O → Allicin + 2 Pyruvate + 2 NH₃',
    equationLtr: '2 Alliin + H₂O → Allicin + 2 Pyruvate + 2 NH₃',
    assayTubeId: 'alliin-yeast',
    assayType: 'alliinase-crush-balloon',
    assayLabel: {
      ar: 'مقايسة تثبيط الخميرة بالون CO₂ (سليم مقابل مهروس طازج)',
      en: 'Yeast CO₂ balloon inhibition (intact vs. crushed fresh garlic)',
    },
    assayReadoutUnit: 'mL CO₂',
    activeSiteSummary: {
      ar: 'مرافق PLP (بيريدوكسال 5′-فوسفات)؛ لا ينطلق التفاعل إلا عند هرس الأنسجة.',
      en: 'PLP (Pyridoxal 5′-phosphate) cofactor; requires tissue crushing to mix with alliin.',
    },
    activeSiteResidues: 'PLP cofactor + Lys',
    activeSiteNodes: [
      {
        id: 'plp',
        shortLabel: 'PLP + PO₄',
        roleTitleAr: 'مرافق PLP (بيريدوكسال فوسفات)',
        roleTitleEn: 'PLP cofactor',
        roleDescAr: 'يشكّل قاعدة شيف مع الأليين لشطر الرابطة C–S وتوليد الأليسين النشط وNH₃.',
        roleDescEn: 'Forms a Schiff base with alliin to cleave C–S and produce allicin + NH₃.',
        kind: 'cofactor',
        color: '#D97706',
      },
      {
        id: 'lys',
        shortLabel: 'Lys',
        roleTitleAr: 'بقايا Lys الرابطة',
        roleTitleEn: 'Anchoring Lys',
        roleDescAr: 'تثبّت مرافق PLP داخل شقّ التناظر الثنائي حتى وصول الأليين.',
        roleDescEn: 'Tethers PLP covalently inside the homodimer interface cleft.',
        kind: 'residue',
        color: '#7E22CE',
      },
      {
        id: 'crush',
        shortLabel: 'Crush Gate',
        roleTitleAr: 'حاجز العزل الخلوي',
        roleTitleEn: 'Tissue Crush Gate',
        roleDescAr: 'يبقى الإنزيم معزولاً عن الأليين في الفصّ السليم ولا ينشط إلا بالهرس.',
        roleDescEn: 'Keeps alliinase separated from alliin in intact cloves until crushed.',
        kind: 'component',
        color: '#DC2626',
      },
    ],
    hotspots: [
      {
        id: 'plp',
        label: { ar: 'مرافق PLP', en: 'PLP cofactor' },
        role: {
          ar: 'يشكّل قاعدة شيف مع الأليين لشطر الرابطة C–S وتوليد الأليسين النشط.',
          en: 'Forms a Schiff base with alliin to cleave the C–S bond and yield allicin.',
        },
        cx: 170,
        cy: 112,
        color: '#9333EA',
        kind: 'cofactor',
      },
      {
        id: 'lys-plp',
        label: { ar: 'بقايا Lys المربوطة', en: 'Anchoring Lys' },
        role: {
          ar: 'تثبّت مرافق PLP داخل الجيب التحفيزي قبل وصول الركيزة.',
          en: 'Tethers PLP covalently until alliin displaces it upon tissue disruption.',
        },
        cx: 136,
        cy: 90,
        color: '#2563EB',
        kind: 'residue',
      },
      {
        id: 'vac-wall',
        label: { ar: 'عزل الفجوة الخلوية', en: 'Tissue compartmentalization' },
        role: {
          ar: 'في الفصّ السليم يكون الأنزيم معزولاً عن الأليين حتى يُهرَس الثوم!',
          en: 'Enzyme and alliin stay separated in intact cloves until crushed.',
        },
        cx: 204,
        cy: 90,
        color: '#DC2626',
        kind: 'stabilizer',
      },
    ],
    optTempC: 34,
    optTempRangeLabel: '30–37 °C',
    denatureOnsetC: 54,
    boilThresholdC: 62,
    optPh: 6.2,
    optPhRangeLabel: 'pH 6.0–6.5',
    phHalfWidth: 1.8,
    extractionBuffer: {
      name: { ar: 'منظّم فوسفات بارد pH 6.2', en: 'Cold Phosphate Buffer pH 6.2' },
      saltFormula: 'KH₂PO₄',
      saltMw: 136.09,
      targetSaltG: 0.68,
      targetVolumeMl: 100,
      targetPh: 6.2,
    },
    targetSampleMassG: 10.0,
    kmMm: 3.0,
    vmaxUml: 62,
    proteinConcMgMl: 1.6,
    dilutionFactor: 5,
    application: {
      id: 'yeast-biopreservation',
      title: {
        ar: 'تثبيط الفطريات والخمائر والحفظ الحيوي',
        en: 'Antifungal / Yeast Inhibition & Biopreservation',
      },
      summary: {
        ar: 'استغلال الأليسين المتكوّن لحظة الهرس لتثبيط نمو الخمائر والفطريات بشكل طبيعي.',
        en: 'Harnesses freshly generated allicin to suppress spoilage yeasts and molds.',
      },
    },
    accentHex: '#7E22CE',
    badgeBgClass: 'bg-purple-50 border-purple-200',
    badgeTextClass: 'text-purple-800',
  },
  {
    id: 'citrus_cleaner',
    group: 'extended',
    diagramVariant: 'synergy_mixture',
    isPureEnzyme: false,
    honestyLabel: {
      ar: 'مستخلص تطبيقي متعدد الإنزيمات (ليس إنزيماً نقياً منفرداً) — مزيج أحماض عضوية + D-limonene + هيدرولازات خام.',
      en: 'Applied Multi-Enzyme Bio-Extract (NOT a single purified enzyme) — organic acids + D-limonene + crude hydrolases.',
    },
    ecNumber: 'Multi-Enzyme Extract',
    name: {
      ar: 'منظّف حيوي متعدد الإنزيمات',
      en: 'Citrus Bio-Enzyme Cleaner',
    },
    shortName: { ar: 'منظّف الحمضيات', en: 'Citrus Bio' },
    headerShortBadge: {
      ar: 'منظّف الحمضيات · مستخلص متعدد',
      en: 'Citrus Bio · Multi-Extract',
    },
    source: { ar: 'قشور البرتقال المخمّرة', en: 'Fermented Orange Peels' },
    substrate: { ar: 'بقع الدهون والبكتين', en: 'Grease & Pectin Stains' },
    substrateFormula: 'Lipid / Pectin',
    substrateShortLabel: 'Grease / Pectin',
    product: { ar: 'إزالة البقع وتفكيك الدهون', en: 'Solubilized & Cleared Stain' },
    reactionEquation: 'Acids + D-limonene + Hydrolases → Clearing %',
    equationLtr: 'Acids + D-limonene + Hydrolases → Clearing %',
    assayTubeId: 'grease-pectin',
    assayType: 'citrus-stain-tiles',
    assayLabel: {
      ar: 'مقارنة إزالة البقع % (مستخلص خام مقابل مغلي مقابل ماء وحمض مخفّف)',
      en: 'Stain clearing % (raw bio-extract vs. boiled vs. water & mild acid)',
    },
    assayReadoutUnit: '% clear',
    activeSiteSummary: {
      ar: 'خليط تآزري غير نقي: بكتيناز/أميلاز/ليباز خام مع أحماض عضوية وتربين D-limonene.',
      en: 'Synergistic crude blend: trace pectinase/amylase/lipase + organic acids + D-limonene.',
    },
    activeSiteResidues: 'Organic acids + D-limonene + Hydrolases',
    activeSiteNodes: [
      {
        id: 'acids',
        shortLabel: 'أحماض عضوية',
        roleTitleAr: 'أحماض عضوية (pH 4–5)',
        roleTitleEn: 'Organic acids (pH 4–5)',
        roleDescAr: 'تذيب الترسبات المعدنية والقلوية وتبقى فعّالة تماماً حتى بعد الغليان.',
        roleDescEn: 'Dissolve alkaline/mineral film and stay active even after boiling.',
        kind: 'component',
        color: '#16A34A',
      },
      {
        id: 'limonene',
        shortLabel: 'D-limonene',
        roleTitleAr: 'تربين D-limonene',
        roleTitleEn: 'D-limonene terpene',
        roleDescAr: 'مذيب دهني طبيعي من قشور الحمضيات يقاوم الحرارة جزئياً ويذيب طبقة الزيت.',
        roleDescEn: 'Natural citrus oil solvent that partially survives heat to dissolve grease.',
        kind: 'cofactor',
        color: '#D97706',
      },
      {
        id: 'hydrolases',
        shortLabel: 'هيدرولازات خام',
        roleTitleAr: 'هيدرولازات خام (بكتيناز/ليباز)',
        roleTitleEn: 'Crude hydrolases',
        roleDescAr: 'الجزء البروتيني الحساس للحرارة: يتعطّل وحده عند الغليان فتبقى إزالة جزئية.',
        roleDescEn: 'Heat-sensitive protein fraction: denatures on boiling, leaving partial clearing.',
        kind: 'residue',
        color: '#EA580C',
      },
    ],
    hotspots: [
      {
        id: 'hydrolases',
        label: { ar: 'الجزء الإنزيمي الخام', en: 'Crude hydrolases' },
        role: {
          ar: 'يتحطّم بالغليان الحراري فتتراجع كفاءة التنظيف دون أن تهبط إلى الصفر.',
          en: 'Denatures upon boiling, cutting clearing power without dropping it to zero.',
        },
        cx: 150,
        cy: 112,
        color: '#EA580C',
        kind: 'residue',
      },
      {
        id: 'terpene',
        label: { ar: 'تربين D-limonene', en: 'D-limonene terpene' },
        role: {
          ar: 'مذيب طبيعي للدهون يقاوم الغليان جزئياً ويفسّر بقاء جزء من الأثر بعد التسخين.',
          en: 'Natural grease solvent that persists partially after protein enzymes denature.',
        },
        cx: 192,
        cy: 112,
        color: '#F59E0B',
        kind: 'cofactor',
      },
      {
        id: 'org-acid',
        label: { ar: 'أحماض عضوية (pH 4.0–5.5)', en: 'Organic acids' },
        role: {
          ar: 'تذيب الترسبات المعدنية وتخفض pH التشغيل إلى نطاق الحمض المعتدل.',
          en: 'Dissolve mineral film and maintain the acidic formulation zone (pH 4.0–5.5).',
        },
        cx: 170,
        cy: 80,
        color: '#16A34A',
        kind: 'stabilizer',
      },
    ],
    optTempC: 35,
    optTempRangeLabel: '25–45 °C',
    denatureOnsetC: 58,
    boilThresholdC: 78,
    optPh: 4.8,
    optPhRangeLabel: 'pH 4.0–5.5',
    phHalfWidth: 2.4,
    extractionBuffer: {
      name: { ar: 'محلول استخلاص حمضي مخفّف pH 4.8', en: 'Dilute Acid Extract Buffer pH 4.8' },
      saltFormula: 'NaOAc·3H₂O',
      saltMw: 136.08,
      targetSaltG: 0.68,
      targetVolumeMl: 100,
      targetPh: 4.8,
    },
    targetSampleMassG: 12.0,
    kmMm: 8.0,
    vmaxUml: 60,
    proteinConcMgMl: 1.4,
    dilutionFactor: 4,
    application: {
      id: 'eco-bio-cleaner',
      title: {
        ar: 'منظّف منزلي متعدد المفعول (إنزيمات + أحماض عضوية وتربينات قشور الحمضيات)',
        en: 'Multi-Action Household Cleaner (Enzymes + Organic Acids & Citrus Terpenes)',
      },
      summary: {
        ar: 'تحويل قشور الحمضيات إلى منظّف حيوي اقتصادي مع التمييز العلمي بين الأثر الإنزيمي والكيميائي.',
        en: 'Upcycles citrus waste into frugal cleaners while separating enzymatic from acid/terpene effects.',
      },
    },
    accentHex: '#EA580C',
    badgeBgClass: 'bg-orange-50 border-orange-200',
    badgeTextClass: 'text-orange-900',
  },
];

export const ENZYME_PRESET_MAP: Record<EnzymePresetId, EnzymePreset> = Object.fromEntries(
  ENZYME_PRESETS.map((p) => [p.id, p])
) as Record<EnzymePresetId, EnzymePreset>;

/** Pure single-enzyme presets eligible for Mode C single-enzyme ID mystery */
export const PURE_ENZYME_PRESETS: readonly EnzymePreset[] = ENZYME_PRESETS.filter(
  (p) => p.isPureEnzyme
);

export const DIAGNOSTIC_SUBSTRATE_TUBES: readonly {
  id: SubstrateTubeId;
  label: { ar: string; en: string };
  formula: string;
  positiveHint: { ar: string; en: string };
}[] = [
  {
    id: 'h2o2',
    label: { ar: 'بيروكسيد H₂O₂', en: 'H₂O₂ Tube' },
    formula: 'H₂O₂',
    positiveHint: { ar: 'فوران رغوة O₂ كثيفة', en: 'Dense O₂ effervescent foam' },
  },
  {
    id: 'starch-lugol',
    label: { ar: 'نشاء + Lugol', en: 'Starch + Lugol' },
    formula: 'I₂ / KI',
    positiveHint: { ar: 'زوال الأزرق الداكن نحو الكهرماني', en: 'Blue-black shifts to amber' },
  },
  {
    id: 'gelatin',
    label: { ar: 'هلام الجيلاتين', en: 'Gelatin Gel' },
    formula: 'Gel',
    positiveHint: { ar: 'تميّع السائل عند الإمالة', en: 'Liquefies when tilted' },
  },
  {
    id: 'sucrose-benedict',
    label: { ar: 'سكروز + Benedict', en: 'Sucrose + Benedict' },
    formula: 'Cu²⁺ → Cu₂O',
    positiveHint: { ar: 'راسب أحمر قرميدي Cu₂O', en: 'Brick-red Cu₂O precipitate' },
  },
  {
    id: 'catechol-o2',
    label: { ar: 'كاتيكول + O₂', en: 'Catechol + O₂' },
    formula: 'o-Quinone',
    positiveHint: { ar: 'تسمّر إلى كهرماني/بني داكن', en: 'Browns amber → dark brown' },
  },
  {
    id: 'oil-phenolphthalein',
    label: { ar: 'زيت + Phenolphthalein', en: 'Oil + Phenolphthalein' },
    formula: 'pH 8.5→↓',
    positiveHint: { ar: 'زوال اللون الوردي عند إطلاق FFA', en: 'Pink fades as FFA lowers pH' },
  },
  {
    id: 'linoleic-a234',
    label: { ar: 'لينوليك (A₂₃₄)', en: 'Linoleic (A₂₃₄)' },
    formula: '234 nm',
    positiveHint: { ar: 'ارتفاع A₂₃₄ ورائحة خضراء', en: 'Rising A₂₃₄ & green aroma' },
  },
  {
    id: 'alliin-yeast',
    label: { ar: 'أليين + خميرة CO₂', en: 'Alliin + Yeast CO₂' },
    formula: 'Allicin',
    positiveHint: { ar: 'انكماش بالون الخميرة بعد الهرس', en: 'Yeast CO₂ inhibited after crush' },
  },
];

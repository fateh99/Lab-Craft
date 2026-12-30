import { LocalizedText, MissionDefinition } from '../types/lab';

export interface SdfAtom {
  x: number;
  y: number;
  z: number;
  element: string;
}

export interface SdfBond {
  from: number;
  to: number;
  order: number;
}

export interface ParsedMolecule {
  atoms: SdfAtom[];
  bonds: SdfBond[];
}

export interface MissionScienceSpec {
  moleculeName: LocalizedText;
  chemicalFormula: string;
  moleculeRole: LocalizedText;
  sdf: string;
  equationLatex: string;
  equationCaption: LocalizedText;
}

/**
 * Compact valid V2000 SDF coordinates for D-Glucose (alpha-D-glucopyranose ring)
 */
export const SDF_GLUCOSE = `D-Glucose
  LabCraft3D

 12 12  0  0  0  0  0  0  0  0999 V2000
    0.7200   -0.4100    0.2500 C   0  0  0  0  0  0  0  0  0  0  0  0
   -0.6800   -0.9600   -0.0200 C   0  0  0  0  0  0  0  0  0  0  0  0
   -1.7200    0.1100    0.2800 C   0  0  0  0  0  0  0  0  0  0  0  0
   -1.3500    1.3900   -0.4600 C   0  0  0  0  0  0  0  0  0  0  0  0
    0.0800    1.8000   -0.1200 C   0  0  0  0  0  0  0  0  0  0  0  0
    1.0100    0.7700   -0.5200 O   0  0  0  0  0  0  0  0  0  0  0  0
    1.6800   -1.3600   -0.1800 O   0  0  0  0  0  0  0  0  0  0  0  0
   -0.9500   -2.1200    0.7500 O   0  0  0  0  0  0  0  0  0  0  0  0
   -3.0200   -0.3600   -0.0400 O   0  0  0  0  0  0  0  0  0  0  0  0
   -2.2500    2.4400   -0.1200 O   0  0  0  0  0  0  0  0  0  0  0  0
    0.4700    3.0800   -0.8400 C   0  0  0  0  0  0  0  0  0  0  0  0
    1.7800    3.4800   -0.4600 O   0  0  0  0  0  0  0  0  0  0  0  0
  1  2  1  0  0  0  0
  2  3  1  0  0  0  0
  3  4  1  0  0  0  0
  4  5  1  0  0  0  0
  5  6  1  0  0  0  0
  6  1  1  0  0  0  0
  1  7  1  0  0  0  0
  2  8  1  0  0  0  0
  3  9  1  0  0  0  0
  4 10  1  0  0  0  0
  5 11  1  0  0  0  0
 11 12  1  0  0  0  0
M  END
$$$$`;

/**
 * Compact valid V2000 SDF coordinates for D-Mannitol (C6H14O6 linear polyol)
 */
export const SDF_MANNITOL = `D-Mannitol
  LabCraft3D

 12 11  0  0  0  0  0  0  0  0999 V2000
   -3.1500   -0.4200    0.1800 C   0  0  0  0  0  0  0  0  0  0  0  0
   -1.8800    0.4200   -0.0800 C   0  0  0  0  0  0  0  0  0  0  0  0
   -0.6200   -0.4400    0.0400 C   0  0  0  0  0  0  0  0  0  0  0  0
    0.6400    0.4300   -0.0600 C   0  0  0  0  0  0  0  0  0  0  0  0
    1.9000   -0.4200    0.0800 C   0  0  0  0  0  0  0  0  0  0  0  0
    3.1600    0.4200   -0.1600 C   0  0  0  0  0  0  0  0  0  0  0  0
   -4.3000    0.3800    0.0500 O   0  0  0  0  0  0  0  0  0  0  0  0
   -1.8600    1.5400    0.7800 O   0  0  0  0  0  0  0  0  0  0  0  0
   -0.6400   -1.4800   -0.9100 O   0  0  0  0  0  0  0  0  0  0  0  0
    0.6500    1.4900    0.8800 O   0  0  0  0  0  0  0  0  0  0  0  0
    1.8800   -1.5200   -0.8000 O   0  0  0  0  0  0  0  0  0  0  0  0
    4.3200   -0.3600   -0.0400 O   0  0  0  0  0  0  0  0  0  0  0  0
  1  2  1  0  0  0  0
  2  3  1  0  0  0  0
  3  4  1  0  0  0  0
  4  5  1  0  0  0  0
  5  6  1  0  0  0  0
  1  7  1  0  0  0  0
  2  8  1  0  0  0  0
  3  9  1  0  0  0  0
  4 10  1  0  0  0  0
  5 11  1  0  0  0  0
  6 12  1  0  0  0  0
M  END
$$$$`;

/**
 * Compact valid V2000 SDF coordinates for Lactose disaccharide core (Galactose-O-Glucose)
 */
export const SDF_LACTOSE = `Lactose
  LabCraft3D

 15 16  0  0  0  0  0  0  0  0999 V2000
   -2.4000   -0.6500    0.2000 C   0  0  0  0  0  0  0  0  0  0  0  0
   -3.6500    0.1500   -0.1200 C   0  0  0  0  0  0  0  0  0  0  0  0
   -3.4500    1.5800    0.3200 C   0  0  0  0  0  0  0  0  0  0  0  0
   -2.0800    2.1200   -0.0600 C   0  0  0  0  0  0  0  0  0  0  0  0
   -0.9600    1.2200    0.4200 C   0  0  0  0  0  0  0  0  0  0  0  0
   -1.2200   -0.1200   -0.0200 O   0  0  0  0  0  0  0  0  0  0  0  0
    0.3200    1.7200   -0.0200 O   0  0  0  0  0  0  0  0  0  0  0  0
    1.4600    0.9400    0.3400 C   0  0  0  0  0  0  0  0  0  0  0  0
    2.7400    1.6200   -0.1200 C   0  0  0  0  0  0  0  0  0  0  0  0
    3.9200    0.7600    0.2800 C   0  0  0  0  0  0  0  0  0  0  0  0
    3.6800   -0.6800   -0.1600 C   0  0  0  0  0  0  0  0  0  0  0  0
    2.3200   -1.2200    0.2600 C   0  0  0  0  0  0  0  0  0  0  0  0
    1.2800   -0.3600   -0.1400 O   0  0  0  0  0  0  0  0  0  0  0  0
   -4.8200   -0.4400    0.3600 O   0  0  0  0  0  0  0  0  0  0  0  0
    5.1000    1.3200   -0.1800 O   0  0  0  0  0  0  0  0  0  0  0  0
  1  2  1  0  0  0  0
  2  3  1  0  0  0  0
  3  4  1  0  0  0  0
  4  5  1  0  0  0  0
  5  6  1  0  0  0  0
  6  1  1  0  0  0  0
  5  7  1  0  0  0  0
  7  8  1  0  0  0  0
  8  9  1  0  0  0  0
  9 10  1  0  0  0  0
 10 11  1  0  0  0  0
 11 12  1  0  0  0  0
 12 13  1  0  0  0  0
 13  8  1  0  0  0  0
  2 14  1  0  0  0  0
 10 15  1  0  0  0  0
M  END
$$$$`;

/**
 * Compact valid V2000 SDF coordinates for D-Xylose (pentose pyranose ring, XLD differential substrate)
 */
export const SDF_XYLOSE = `D-Xylose
  LabCraft3D

 10 10  0  0  0  0  0  0  0  0999 V2000
    0.7000   -0.4200    0.2400 C   0  0  0  0  0  0  0  0  0  0  0  0
   -0.6800   -0.9400   -0.0400 C   0  0  0  0  0  0  0  0  0  0  0  0
   -1.7000    0.1200    0.2600 C   0  0  0  0  0  0  0  0  0  0  0  0
   -1.3200    1.3800   -0.4400 C   0  0  0  0  0  0  0  0  0  0  0  0
    0.0800    1.7600   -0.1000 C   0  0  0  0  0  0  0  0  0  0  0  0
    0.9800    0.7400   -0.4800 O   0  0  0  0  0  0  0  0  0  0  0  0
    1.6600   -1.3400   -0.1600 O   0  0  0  0  0  0  0  0  0  0  0  0
   -0.9600   -2.1000    0.7200 O   0  0  0  0  0  0  0  0  0  0  0  0
   -2.9800   -0.3400   -0.0600 O   0  0  0  0  0  0  0  0  0  0  0  0
   -2.2200    2.4000   -0.1000 O   0  0  0  0  0  0  0  0  0  0  0  0
  1  2  1  0  0  0  0
  2  3  1  0  0  0  0
  3  4  1  0  0  0  0
  4  5  1  0  0  0  0
  5  6  1  0  0  0  0
  6  1  1  0  0  0  0
  1  7  1  0  0  0  0
  2  8  1  0  0  0  0
  3  9  1  0  0  0  0
  4 10  1  0  0  0  0
M  END
$$$$`;

/**
 * Compact valid V2000 SDF coordinates for Pyocyanin phenazine core (P. aeruginosa blue-green pigment on Cetrimide)
 */
export const SDF_PYOCYANIN = `Pyocyanin
  LabCraft3D

 16 18  0  0  0  0  0  0  0  0999 V2000
   -2.4200   -0.7000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
   -2.4200    0.7000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
   -1.2100    1.4000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
    0.0000    0.7000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
    0.0000   -0.7000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
   -1.2100   -1.4000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
    1.2100    1.4000    0.0000 N   0  0  0  0  0  0  0  0  0  0  0  0
    2.4200    0.7000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
    2.4200   -0.7000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
    1.2100   -1.4000    0.0000 N   0  0  0  0  0  0  0  0  0  0  0  0
    3.6300    1.4000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
    4.8400    0.7000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
    4.8400   -0.7000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
    3.6300   -1.4000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
    1.2100    2.8000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0
   -1.2100    2.7800    0.0000 O   0  0  0  0  0  0  0  0  0  0  0  0
  1  2  2  0  0  0  0
  2  3  1  0  0  0  0
  3  4  2  0  0  0  0
  4  5  1  0  0  0  0
  5  6  2  0  0  0  0
  6  1  1  0  0  0  0
  4  7  1  0  0  0  0
  7  8  1  0  0  0  0
  8  9  2  0  0  0  0
  9 10  1  0  0  0  0
 10  5  2  0  0  0  0
  8 11  1  0  0  0  0
 11 12  2  0  0  0  0
 12 13  1  0  0  0  0
 13 14  2  0  0  0  0
 14  9  1  0  0  0  0
  7 15  1  0  0  0  0
  3 16  2  0  0  0  0
M  END
$$$$`;

/**
 * Pure V2000 SDF parser used by the zero-crash interactive 3D Canvas fallback
 * when WebGL or 3Dmol is unavailable.
 */
export function parseSdfStructure(sdf: string): ParsedMolecule {
  const lines = sdf.split(/\r?\n/);
  if (lines.length < 5) return { atoms: [], bonds: [] };

  const countsLine = lines[3] ?? '';
  const atomCount = parseInt(countsLine.slice(0, 3).trim(), 10);
  const bondCount = parseInt(countsLine.slice(3, 6).trim(), 10);

  if (!Number.isFinite(atomCount) || atomCount <= 0) {
    return { atoms: [], bonds: [] };
  }

  const atoms: SdfAtom[] = [];
  for (let i = 0; i < atomCount; i++) {
    const line = lines[4 + i];
    if (!line) break;
    const x = parseFloat(line.slice(0, 10).trim());
    const y = parseFloat(line.slice(10, 20).trim());
    const z = parseFloat(line.slice(20, 30).trim());
    const element = line.slice(31, 34).trim() || 'C';
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
      atoms.push({ x, y, z, element });
    }
  }

  const bonds: SdfBond[] = [];
  const safeBondCount = Number.isFinite(bondCount) && bondCount > 0 ? bondCount : 0;
  for (let j = 0; j < safeBondCount; j++) {
    const line = lines[4 + atomCount + j];
    if (!line) break;
    const from = parseInt(line.slice(0, 3).trim(), 10) - 1;
    const to = parseInt(line.slice(3, 6).trim(), 10) - 1;
    const order = parseInt(line.slice(6, 9).trim(), 10) || 1;
    if (from >= 0 && to >= 0 && from < atoms.length && to < atoms.length) {
      bonds.push({ from, to, order });
    }
  }

  return { atoms, bonds };
}

/**
 * Maps each mission to its scientifically accurate 3D substrate molecule
 * and KaTeX biochemical/kinetics equation for the LabPad Theory tab.
 */
export function getMissionScienceSpec(
  mission: MissionDefinition
): MissionScienceSpec {
  if (mission.id === 'clinical-elisa-diagnostics') {
    return {
      moleculeName: {
        ar: 'معقّد الأجسام المضادة – HRP وركيزة TMB (450 nm)',
        en: 'HRP-Conjugated Antibody & TMB Chromogen (450 nm)',
      },
      chemicalFormula: 'S/CO = Mean OD₄₅₀ / Cutoff OD₄₅₀',
      moleculeRole: {
        ar: 'يُؤكسِد إنزيم بيروكسيداز الفجل (HRP) ركيزة TMB إلى لون أزرق يتحوّل بحمض H₂SO₄ إلى أصفر مستقر يُقاس عند 450 nm. يُسحب الدم في أنبوب SST الذهبي/الأصفر (منشّط تجلّط وهلام فاصل للمصل) وليس أنبوب SPS الأصفر الشاحب لمزارع الدم الميكروبيولوجية.',
        en: 'Horseradish peroxidase (HRP) oxidizes TMB substrate to blue; H₂SO₄ stop solution shifts the reaction to stable yellow read at 450 nm. Serum requires a Gold/Yellow SST tube (clot activator + separator gel), distinct from pale-yellow SPS microbiology blood-culture tubes.',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\mathrm{S/CO} = \\frac{\\overline{\\mathrm{OD}}_{450}(\\mathrm{Pt})}{\\mathrm{OD}_{450}(\\mathrm{Cutoff})}, \\quad \\mathrm{QC}:\\; \\mathrm{NC}\\le 0.20,\\; \\mathrm{PC}\\ge 1.00',
      equationCaption: {
        ar: 'معادلة نسبة العينة إلى الحد الفاصل ومعايير ضبط الجودة الداخلية',
        en: 'Sample-to-Cutoff (S/CO) ratio equation and internal ELISA QC limits',
      },
    };
  }

  if (mission.id === 'clinical-pcr-electrophoresis') {
    return {
      moleculeName: {
        ar: 'الحمض النووي (DNA) وإنزيم البلمرة Taq Polymerase',
        en: 'Genomic DNA & Taq DNA Polymerase',
      },
      chemicalFormula: 'Purity = A₂₆₀ / A₂₈₀  (1.80–2.00)',
      moleculeRole: {
        ar: 'يمتص الحمض النووي عند 260 nm والبروتينات عند 280 nm، ويهاجر DNA السالب نحو القطب الأحمر (+) حسب الطول (bp). يعتمد فحص BCR-ABL1 سريرياً على RT-PCR (تحويل RNA إلى cDNA) بسبب اتساع نقاط الكسر الإنترونية، وتختلف أحجام 250 bp و385 bp باختلاف البادئات؛ بينما يمثّل D21S11 نموذجاً سريعاً لـ QF-PCR (وتُؤكَّد الحالات المتماثلة أو غير الحاسمة بعدة واسمات أو بالتنميط النووي).',
        en: 'Nucleic acids absorb at 260 nm and proteins at 280 nm; negatively charged DNA migrates toward the Red (+) anode by size (bp). Clinical BCR-ABL1 testing requires RT-PCR (RNA → cDNA) because genomic breakpoints span large introns (250/385 bp are primer-dependent), while D21S11 models rapid QF-PCR (homozygous/uninformative profiles require multi-marker panels or confirmatory karyotyping).',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\mathrm{Purity} = \\frac{A_{260}}{A_{280}}, \\quad \\mu \\propto -\\log_{10}(\\mathrm{bp})',
      equationCaption: {
        ar: 'نسبة نقاء DNA وعلاقة الهجرة اللوغاريتمية في هلام 1.5% أجاروز (الأسود − إلى الأحمر +)',
        en: 'Micro-UV DNA purity ratio and logarithmic migration in 1.5% agarose gel (Black − → Red +)',
      },
    };
  }

  if (mission.id === 'clinical-karyotyping-cytogenetics') {
    return {
      moleculeName: {
        ar: 'الكروماتين البشري وأشرطة G-Banding (Giemsa)',
        en: 'Human Metaphase Chromatin & G-Banding (Giemsa)',
      },
      chemicalFormula: 'MI (%) = (Metaphases ÷ Total Cells) × 100',
      moleculeRole: {
        ar: 'توقف مادة Colcemid المغزل في الطور الاستوائي، ويكشف Trypsin + Giemsa الأشرطة المظلمة الغنية بـ A-T والفاتحة الغنية بـ G-C. تصنّف مجموعات Denver الصبغيات من A إلى G+X/Y مع وجود السواتل على 13–15 و21 و22 وغيابها عن Y. تمثّل حالة ليان 47,XX,+21 (مقابل المرجع الذكري 47,XY,+21) وحالة كريم 46,XY,t(9;22)(q34;q11.2).',
        en: 'Colcemid arrests spindle fibers at metaphase; Trypsin + Giemsa expose AT-rich dark and GC-rich light G-bands. Denver groups span A–G + X/Y, with satellites on 13–15, 21, and 22 (absent on Y). Layan demonstrates female 47,XX,+21 (male reference 47,XY,+21), Karim shows 46,XY,t(9;22)(q34;q11.2), and Sami is 46,XY.',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\mathrm{MI\\,(\\%)} = \\frac{N_{\\mathrm{metaphase}}}{N_{\\mathrm{total}}} \\times 100',
      equationCaption: {
        ar: 'معادلة المؤشر الانقسامي لتقييم نجاح زراعة الخلايا اللمفاوية بـ PHA',
        en: 'Mitotic Index equation quantifying PHA-stimulated lymphocyte culture success',
      },
    };
  }

  if (mission.id === 'full-patient-diagnostic-journey') {
    return {
      moleculeName: {
        ar: 'التشخيص السريري المتكامل (CLSI GP41 → ISO 15189)',
        en: 'Integrated Multi-Modal Diagnostics (CLSI GP41 → ISO 15189)',
      },
      chemicalFormula: 'SST (Serum) → Heparin (Cells) → EDTA (DNA)',
      moleculeRole: {
        ar: 'وفق معيار CLSI GP41 تُسحب هذه الأنابيب الثلاثة بترتيب الأصفر SST ثم الأخضر Heparin ثم البنفسجي EDTA (وبعد قوارير مزارع الدم والأنبوب الأزرق الفاتح للسترات إن طُلبا) لمنع انتقال أملاح EDTA إلى المصل والزراعة الحية.',
        en: 'Under CLSI GP41, these three tubes follow Yellow SST → Green Heparin → Purple EDTA (placed after blood-culture bottles and light-blue citrate tubes when ordered) to prevent EDTA carryover into serum and live culture tubes.',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\mathrm{SST}\\;\\rightarrow\\;\\mathrm{Heparin}\\;\\rightarrow\\;\\mathrm{EDTA}',
      equationCaption: {
        ar: 'التسلسل القياسي CLSI GP41 لسحب الأنابيب الثلاثة في وخزة وريدية واحدة',
        en: 'CLSI GP41 3-tube venipuncture order preventing cross-additive contamination',
      },
    };
  }

  if (mission.id === 'standard-solution-dilution') {
    return {
      moleculeName: {
        ar: 'كبريتات النحاس خماسية الهيدرات (CuSO₄·5H₂O)',
        en: 'Copper(II) Sulfate Pentahydrate (CuSO₄·5H₂O)',
      },
      chemicalFormula: 'CuSO₄·5H₂O (249.68 g/mol)',
      moleculeRole: {
        ar: 'مادة قياسية أولية نقية ثابتة الوزن ذات كتلة مولية عالية تعطي محلولاً أزرق يتبع قانون بير-لامبرت.',
        en: 'High-molar-mass primary reference salt forming azure aqueous solutions obeying Beer-Lambert linearity.',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\begin{gathered}m = C \\cdot V \\cdot M = 0.1000 \\times 0.250 \\times 249.68 = 6.2420\\,\\mathrm{g}\\\\ C_1 V_1 = C_2 V_2 \\;\\Rightarrow\\; V_1 = \\frac{0.0200 \\times 100.0}{0.1000} = 20.00\\,\\mathrm{mL}\\end{gathered}',
      equationCaption: {
        ar: 'معادلتا التحضير الوزني للمحلول القياسي والتخفيف الكمي',
        en: 'Gravimetric primary standard mass & quantitative dilution conservation law',
      },
    };
  }

  if (mission.id === 'calorimetry-thermochemistry') {
    return {
      moleculeName: {
        ar: 'نترات الأمونيوم (NH₄NO₃) وتعادل HCl / NaOH',
        en: 'Ammonium Nitrate (NH₄NO₃) & HCl / NaOH Neutralization',
      },
      chemicalFormula: 'NH₄NO₃ (80.04 g/mol)',
      moleculeRole: {
        ar: 'تفكك بلوري ماص للحرارة يخفض حرارة الماء لتعيين ΔH_sol (+25.70 kJ/mol)، مقابل تفاعل تعادل حمض-قاعدة طارد (-57.30 kJ/mol).',
        en: 'Endothermic ionic salt dissolution (ΔH_sol = +25.70 kJ/mol) paired against exothermic strong acid-base neutralization (-57.30 kJ/mol).',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\begin{gathered}q_{\\mathrm{rxn}} = -(m_{\\mathrm{sol}} c + C_{\\mathrm{cal}})\\,\\Delta T\\\\ \\Delta H = \\frac{q_{\\mathrm{rxn}}}{n}\\;\\Big(\\mathrm{kJ\\cdot mol^{-1}}\\Big)\\end{gathered}',
      equationCaption: {
        ar: 'القانون الأول للديناميكا الحرارية وحساب المحتوى الحراري المولي ΔH',
        en: 'First Law heat balance with calorimeter capacity & molar enthalpy ΔH',
      },
    };
  }

  if (mission.id === 'iodine-clock-kinetics') {
    return {
      moleculeName: {
        ar: 'بيروكسوديكبريتات الصوديوم (S₂O₈²⁻) ومعقد النشا–ثلاثي اليوديد',
        en: 'Persulfate (S₂O₈²⁻) & Starch–Triiodide Complex',
      },
      chemicalFormula: 'S₂O₈²⁻ + 2I⁻ → 2SO₄²⁻ + I₂',
      moleculeRole: {
        ar: 'الخطوة البطيئة تحدّد سرعة التفاعل (مرتبة ثانية كلية)، ويزيل S₂O₃²⁻ اليود فور تشكّله حتى يُستهلك كلياً فيظهر الوميض الأزرق-الأسود. تُحوَّل الحرارة إلى كلفن T(K) = T(°C) + 273.15 مع ثابت الغازات R = 8.314 J/(mol·K).',
        en: 'Rate-determining step is overall 2nd order (m=1, n=1); limiting S₂O₃²⁻ delays blue-black starch–triiodide formation until depletion. Arrhenius uses T(K) = T(°C) + 273.15 and R = 8.314 J/(mol·K).',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\begin{gathered}\\mathrm{Rate} = k(T)\\,[\\mathrm{I^-}]^1\\,[\\mathrm{S_2O_8^{2-}}]^1\\\\ \\ln k = -\\frac{E_a}{R}\\left(\\frac{1}{T}\\right) + \\ln A\\end{gathered}',
      equationCaption: {
        ar: 'قانون السرعة من الدرجة الثانية ومعادلة أرينيوس الخطية لاستخراج E_a (R = 8.314 J/(mol·K))',
        en: 'Second-order rate law & linearized Arrhenius equation for activation energy E_a (R = 8.314 J/(mol·K))',
      },
    };
  }

  if (mission.id === 'equilibrium-ksp-qualitative') {
    return {
      moleculeName: {
        ar: 'معقد الكوبالت [Co(H₂O)₆]²⁺ / [CoCl₄]²⁻ ورواسب الكاتيونات',
        en: 'Cobalt Complex [Co(H₂O)₆]²⁺ / [CoCl₄]²⁻ & Selective Precipitates',
      },
      chemicalFormula: 'AgCl · PbI₂ · [Cu(NH₃)₄]²⁺ · [Fe(SCN)]²⁺',
      moleculeRole: {
        ar: 'تعتمد الإزاحة اللونية على مبدأ لو شاتيليه (وردي ⇌ أزرق، ΔH > 0)، بينما يعتمد الفصل النوعي على شرط الترسيب Q > K_sp والتحكم بدرجة الحرارة وpH.',
        en: 'Cobalt color reversal (pink ⇌ blue) demonstrates Le Chatelier stress (ΔH > 0); cation separation exploits Q > K_sp, hot-water solubility, and pH-driven complexation.',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\begin{gathered}[\\mathrm{Co(H_2O)_6}]^{2+} + 4\\mathrm{Cl^-} \\rightleftharpoons [\\mathrm{CoCl_4}]^{2-} + 6\\mathrm{H_2O} \\quad (\\Delta H > 0)\\\\ Q_{\\mathrm{sp}} > K_{\\mathrm{sp}} \\implies \\text{Precipitate Forms}\\end{gathered}',
      equationCaption: {
        ar: 'اتزان الكوبالت الماص للحرارة وشرط بدء الترسيب وفق حاصل الذائبية K_sp',
        en: 'Endothermic cobalt equilibrium and thermodynamic precipitation threshold Q > K_sp',
      },
    };
  }

  if (mission.id === 'redox-titration') {
    return {
      moleculeName: {
        ar: 'أيون البرمنغنات (MnO₄⁻) والثيوكبريتات (S₂O₃²⁻)',
        en: 'Permanganate Ion (MnO₄⁻) & Thiosulfate (S₂O₃²⁻)',
      },
      chemicalFormula: '2MnO₄⁻ + 5C₂O₄²⁻ + 16H⁺ → 2Mn²⁺ + 10CO₂ + 8H₂O',
      moleculeRole: {
        ar: 'يعمل MnO₄⁻ كاشفاً ذاتياً في وسط H₂SO₄ وتُقرأ الحافة العليا لتقعّره المعتم مقابل القاع الشفاف لـ Na₂S₂O₃. يفشل HCl لأن Cl⁻ يتأكسد إلى Cl₂، بينما يتداخل HNO₃ لأنه مؤكسد قوي منافس.',
        en: 'MnO₄⁻ self-indicates in H₂SO₄ (read top-of-meniscus vs bottom for clear Na₂S₂O₃). HCl fails because Cl⁻ oxidizes to Cl₂ gas, and HNO₃ interferes as a competing strong oxidizer.',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\begin{gathered}2\\mathrm{MnO_4^-} + 5\\mathrm{C_2O_4^{2-}} + 16\\mathrm{H^+} \\rightarrow 2\\mathrm{Mn^{2+}} + 10\\mathrm{CO_2} + 8\\mathrm{H_2O}\\\\ \\mathrm{I_2} + 2\\mathrm{S_2O_3^{2-}} \\rightarrow 2\\mathrm{I^-} + \\mathrm{S_4O_6^{2-}}\\end{gathered}',
      equationCaption: {
        ar: 'معادلتا التكافؤ في معايرة الأكسدة والاختزال: البرمنغنومترية (2:5) واليودومترية (1:2)',
        en: 'Balanced redox titration equations: permanganometry (2:5) and iodometry (1:2)',
      },
    };
  }

  if (mission.id === 'uv-vis-beer-lambert') {
    return {
      moleculeName: {
        ar: 'أيون البرمنغنات (\u2066MnO₄⁻\u2069) عند \u2066λ_max = 525 nm\u2069',
        en: 'Permanganate Ion (MnO₄⁻) at λ_max = 525 nm',
      },
      chemicalFormula: 'A = ε · b · C   (ε = 2200 M⁻¹·cm⁻¹, b = 1.00 cm)',
      moleculeRole: {
        ar: 'يمتص \u2066KMnO₄\u2069 الضوء الأخضر بقوة حول \u2066525 nm\u2069 (مع قمتين اهتزازيتين مرافقتين عند \u2066506\u2069 و\u2066546 nm\u2069) فيظهر بنفسجياً للمشاهد (اللون التكميلي). عند تجاوز الامتصاصية \u2066A > 1.0\u2069 يظهر انحراف سلبي بسبب الضوء الشارد، لذا يُخفَّف المحلول المركز بنسبة \u20661:2\u2069 ويُضرب التركيز الناتج في معامل التخفيف \u2066DF = 2\u2069.',
        en: 'KMnO₄ strongly absorbs green light around 525 nm (with vibronic shoulders at 506 and 546 nm), transmitting complementary purple light. Above A = 1.0, stray light causes negative deviation, requiring a 1:2 dilution and DF = 2 back-calculation.',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\begin{gathered}A = -\\log_{10}(T) = \\varepsilon_{\\lambda}\\, b\\, C\\\\ C_{\\text{orig}} = C_{\\text{dil}}\\times \\mathrm{DF}\\quad (\\mathrm{DF} = \\tfrac{V_{\\text{final}}}{V_{\\text{aliquot}}})\\end{gathered}',
      equationCaption: {
        ar: 'قانون بير–لامبرت الخطي (\u2066A ≤ 1.0\u2069) ومعادلة استرجاع التركيز الأصلي بمعامل التخفيف \u2066DF\u2069',
        en: 'Linear Beer-Lambert law (A ≤ 1.0) and original concentration recovery via dilution factor DF',
      },
    };
  }

  if (mission.id === 'biomolecules-qualitative-tests') {
    return {
      moleculeName: {
        ar: 'السكريات المرجِعة والروابط الببتيدية والأميلوز والليبيدات',
        en: 'Reducing Sugars, Peptide Bonds, Amylose & Nonpolar Lipids',
      },
      chemicalFormula: 'Cu²⁺ → Cu₂O↓ (brick-red) · Cu²⁺/OH⁻ (violet) · I₃⁻/Amylose · Sudan III',
      moleculeRole: {
        ar: 'تعتمد الكواشف النوعية الأربعة على خصائص بنيوية محددة: تختزل مجموعة الألدهيد/الكيتون الحرة أيونات \u2066Cu²⁺\u2069 في \u2066Benedict\u2069 إلى راسب \u2066Cu₂O\u2069 قرميدي عند الغليان، بينما ينسّق \u2066Biuret\u2069 مع \u2066≥ 2\u2069 رابطة ببتيدية عند حرارة الغرفة، وتنحشر \u2066I₃⁻\u2069 داخل حلزون الأميلوز في \u2066Lugol\u2069 (يتلاشى عكسياً بالحرارة)، وتتركّز صبغة \u2066Sudan III\u2069 المحبة للدهون في الطور الزيتي الطافي.',
        en: 'Four classic qualitative reagents target distinct molecular motifs: free reducing ends reduce Cu²⁺ in boiled Benedict to brick-red Cu₂O; alkaline Biuret chelates ≥ 2 peptide bonds at room temp; I₃⁻ intercalates into the amylose helix (heat-reversible fade); and lipophilic Sudan III partitions into nonpolar lipid droplets.',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\begin{gathered}\\mathrm{R{-}CHO + 2\\,Cu^{2+} + 5\\,OH^-} \\xrightarrow{\\Delta\\;95^\\circ C} \\mathrm{R{-}COO^- + Cu_2O}\\downarrow_{\\text{(red)}} + \\mathrm{3\\,H_2O}\\\\ \\mathrm{I_3^- + Amylose\\;(helix)} \\xrightleftharpoons[\\Delta]{\\text{cool}} \\mathrm{[Amylose{\\cdot}I_3^-]}\\;(\\text{Blue-Black})\\end{gathered}',
      equationCaption: {
        ar: 'تفاعل اختزال بندكت الحراري (\u2066Cu₂O\u2069) واتزان معقد لوغول–الأميلوز العكسي بالحرارة',
        en: 'Thermal Benedict Cu₂O reduction and reversible Lugol–amylose helix equilibrium',
      },
    };
  }

  if (mission.id === 'bradford-protein-assay') {
    return {
      moleculeName: {
        ar: 'صبغ كوماسي الأزرق اللامع (\u2066Coomassie G-250\u2069) ومصل البقر الزلالي (\u2066BSA\u2069)',
        en: 'Coomassie Brilliant Blue G-250 & Bovine Serum Albumin (BSA)',
      },
      chemicalFormula: 'C₄₇H₄₈N₃NaO₇S₂ · λ_max: 465 nm → 595 nm (H₃PO₄ / MeOH)',
      moleculeRole: {
        ar: 'في الوسط الحمضي يكون صبغ \u2066Coomassie G-250\u2069 بنياً محمراً (قمة \u2066465 nm\u2069). عند ارتباطه بالبقايا الأساسية في البروتين (\u2066Arg, Lys, His\u2069) والتآثرات الكارهة للماء يستقر الشكل الأنيوني الأزرق ذو قمة \u2066595 nm\u2069. ولأن الصبغ الحر نفسه يمتص عند \u2066595 nm (+0.450 A)\u2069 يجب التصفير على \u2066S0\u2069. فوق \u20661.00 mg/mL\u2069 ينفد الصبغ الحر فينحني المنحنى للأسفل.',
        en: 'In acidic H₃PO₄, Coomassie G-250 is reddish-brown (465 nm). Binding to basic residues (Arg, Lys, His) stabilizes its anionic blue form (595 nm). Zeroing on reagent blank S0 removes unbound dye absorbance (+0.450 A). Above 1.00 mg/mL, free-dye depletion bends the curve downward.',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\begin{gathered}\\mathrm{Dye^+_{\\text{brown}}\\;(465\\,nm)} + \\mathrm{Protein} \\rightleftharpoons \\mathrm{[Protein{\\cdot}Dye^-_{\\text{blue}}]\\;(595\\,nm)}\\\\ C_{\\text{orig}} = \\frac{A_{595} - b}{m} \\times \\mathrm{DF}\\;\\;(\\text{linear: } 0\\text{–}1.00\\,\\mathrm{mg/mL})\\end{gathered}',
      equationCaption: {
        ar: 'الانزياح الطيفي لصبغ كوماسي (\u2066465 → 595 nm\u2069) ومعادلة حساب التركيز الأصلي',
        en: 'Coomassie dual-peak shift (465 → 595 nm) and dilution-corrected protein formula',
      },
    };
  }

  if (mission.id === 'plasmid-genetic-circuits') {
    return {
      moleculeName: {
        ar: 'الحمض النووي الدائري البلازميدي (\u2066dsDNA\u2069) وبروتين \u2066GFP\u2069',
        en: 'Circular Plasmid dsDNA & Green Fluorescent Protein (GFP)',
      },
      chemicalFormula: 'Promoter → RBS → CDS → rrnB T1 · ori (pMB1) · AmpR (bla) · λ_ex 365 nm / λ_em 509 nm',
      moleculeRole: {
        ar: 'يعمل البلازميد كحاسوب حيوي داخل \u2066E. coli\u2069: يوجّه المحفّز (\u2066pLac / pBAD / pTet\u2069) إنزيم \u2066RNAP\u2069 باتجاه \u20665\'→3\'\u2069 لنسخ \u2066mRNA\u2069، ويستقبل \u2066RBS\u2069 الريبوسوم لترجمة البروتين، بينما يوقف \u2066rrnB T1\u2069 النسخ لمنع العبء الأيضي (\u2066-55%\u2069 مستعمرات). تُظهر المفاتيح الجينية تسرّباً قاعدياً طبيعياً (\u2066~3–8% RFU\u2069) بخلاف السيليكون الرقمي.',
        en: 'Plasmids execute genetic programs inside E. coli: promoters (pLac / pBAD / pTet) orient RNAP 5\'→3\' to transcribe mRNA, RBS recruits ribosomes, and rrnB T1 halts read-through (-55% colony burden). Living switches exhibit realistic basal leakiness (~3–8% RFU) unlike ideal binary silicon.',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\begin{gathered}\\mathrm{pLac\\;(IPTG)} \\xrightarrow{\\mathrm{RNAP}} \\mathrm{TetR} \\dashv \\mathrm{pTet} \\rightarrow \\mathrm{GFP}\\;(\\text{NOT})\\\\ \\mathrm{GFP_{1-10}\\;(IPTG)} + \\mathrm{GFP_{11}\\;(Ara)} \\rightleftharpoons \\mathrm{GFP_{intact}\\;(509\\,nm)}\\;(\\text{AND})\\end{gathered}',
      equationCaption: {
        ar: 'آليات عاكس الإشارة \u2066NOT (TetR/pTet)\u2069 وبوابة \u2066AND\u2069 المزدوجة عبر \u2066Split-GFP\u2069',
        en: 'Mechanisms of the TetR/pTet NOT inverter and bipartite Split-GFP AND gate',
      },
    };
  }

  if (mission.id === 'rapid-biochem-id') {
    return {
      moleculeName: {
        ar: 'بيروكسيد الهيدروجين (\u2066H₂O₂\u2069) وكاشف \u2066TMPD\u2069',
        en: 'Hydrogen Peroxide (H₂O₂) & TMPD Oxidase Reagent',
      },
      chemicalFormula: '2H₂O₂ → 2H₂O + O₂↑',
      moleculeRole: {
        ar: 'يفكّك إنزيم الكاتالاز \u2066H₂O₂\u2069 إلى ماء وفقاعات \u2066O₂\u2069 فورية، بينما يؤكسد السيتوكروم-c أوكسيداز كاشف \u2066TMPD\u2069 إلى أزرق-بنفسجي خلال \u206610 s\u2069.',
        en: 'Catalase rapidly cleaves H₂O₂ into water and visible O₂ bubbles, while cytochrome c oxidase oxidizes TMPD to deep blue-purple within 10 s.',
      },
      sdf: SDF_PYOCYANIN,
      equationLatex:
        '\\begin{gathered}2\\,\\mathrm{H_2O_2} \\xrightarrow{\\text{Catalase}} 2\\,\\mathrm{H_2O} + \\mathrm{O_2}\\uparrow\\\\ \\mathrm{TMPD_{\\text{red}}} \\xrightarrow{\\text{Cyt } c\\text{ Oxidase}} \\mathrm{TMPD^+_{\\text{ox}}}\\;(\\text{Blue-Purple})\\end{gathered}',
      equationCaption: {
        ar: 'تفاعلا الكاتالاز والأوكسيداز السريعان للتفريق الأولي وفق \u2066CLSI M35-A2\u2069 و\u2066USP <1113>\u2069',
        en: 'Rapid Catalase and Oxidase reactions for primary screening per CLSI M35-A2 / USP <1113>',
      },
    };
  }

  if (mission.id === 'imvic-tsi-id') {
    return {
      moleculeName: {
        ar: 'التريبتوفان والإندول والسكريات الثلاثة وراسب كبريتيد الحديد (\u2066FeS\u2069)',
        en: 'Tryptophan / Indole, Triple Sugars & Ferric Sulfide (FeS)',
      },
      chemicalFormula: 'I · M · Vi · C · TSI (0.1% Glu : 1% Lac : 1% Suc) · FeS↓',
      moleculeRole: {
        ar: 'تفصل سلسلة \u2066IMViC\u2069 أربعة مسارات استقلابية: الإندول (\u2066I\u2069: تريبتوفان ← تريبتوفاناز ← حلقة \u2066DMABA\u2069 حمراء)، وأحمر الميثيل (\u2066M\u2069: تخمير حمضي مختلط \u2066pH < 4.4\u2069)، وفوجس–بروسكاور (\u2066Vi\u2069: أسيتوين ← \u2066α-Naphthol + KOH + O₂\u2069، وغالباً يعاكس \u2066M\u2069)، وسترات سيمون (\u2066C\u2069: مصدر كربون وحيد يرفع الـ\u2066pH\u2069 للأزرق). أمّا \u2066TSI\u2069 (\u20660.1%\u2069 غلوكوز : \u20661%\u2069 لاكتوز : \u20661%\u2069 سكروز) فيميّز \u2066K/K\u2069 و\u2066K/A\u2069 و\u2066A/A\u2069 والغاز (\u2066CO₂/H₂\u2069) و\u2066H₂S\u2069 (راسب \u2066FeS\u2069 الأسود يخفي اصفرار القعر لكنه يُسجَّل \u2066A\u2069) عند القراءة خلال \u206618–24 h\u2069.',
        en: "IMViC separates four pathways: Indole (I: tryptophan → tryptophanase → cherry-red DMABA ring), Methyl Red (M: mixed-acid fermentation, pH < 4.4), Voges-Proskauer (Vi: acetoin → α-Naphthol + KOH + O₂, usually opposite to M), and Simmons Citrate (C: sole carbon source raising pH to blue). TSI (0.1% glucose : 1% lactose : 1% sucrose) differentiates K/K, K/A, A/A, gas (CO₂/H₂), and H₂S (black FeS masks the yellow butt yet is still scored A) when read strictly at 18–24 h.",
      },
      sdf: SDF_LACTOSE,
      equationLatex:
        '\\begin{gathered}\\text{Tryptophan} \\xrightarrow{\\text{Tryptophanase}} \\text{Indole} \\xrightarrow{\\text{DMABA}} \\text{Red Ring}\\\\ \\text{Glucose} \\xrightarrow{\\text{MR: pH<4.4}} \\text{Red} \\quad|\\quad \\text{Acetoin} \\xrightarrow{\\alpha\\text{-Naphthol+KOH+O}_2} \\text{VP Pink}\\\\ \\mathrm{S_2O_3^{2-}} \\xrightarrow{\\mathrm{H_2S + Fe^{2+}}} \\mathrm{FeS}\\downarrow\\;(\\text{Black Butt = A, 18–24 h})\\end{gathered}',
      equationCaption: {
        ar: 'تفاعلات \u2066IMViC\u2069 الأربعة وترسّب \u2066FeS\u2069 الأسود في قعر \u2066TSI\u2069 الحمضي (\u2066A\u2069) عند \u206618–24 h\u2069 وفق \u2066USP <62>\u2069 و\u2066ISO 6579\u2069 و\u2066ISO 21528\u2069',
        en: 'Four IMViC pathways and black FeS precipitation masking the acid (A) TSI butt at 18–24 h per USP <62>, ISO 6579, and ISO 21528',
      },
    };
  }

  if (mission.id === 'ziehl-neelsen-afb') {
    return {
      moleculeName: {
        ar: 'صبغة كاربول فوكسين وأحماض الميكوليك الجدارية',
        en: 'Carbol Fuchsin & Mycolic Acid Cell Wall',
      },
      chemicalFormula: '3% HCl–Ethanol · 60–70 °C',
      moleculeRole: {
        ar: 'يلتفّ غلاف أحماض الميكوليك الشمعي حول العصيات المقاومة للحمض (\u2066AFB\u2069)؛ يسمح التسخين اللطيف (\u206660–70 °C\u2069) بدخول الفوكسين القرمزي الذي يقاوم الإزالة بـ\u20663% HCl\u2069-إيثانول.',
        en: 'Waxy mycolic acids shield acid-fast bacilli (AFB); gentle steaming (60–70 °C) drives Carbol Fuchsin inside so rods resist 3% HCl–ethanol decolorization.',
      },
      sdf: SDF_MANNITOL,
      equationLatex:
        '\\begin{gathered}\\text{Mycolic Wall} + \\text{Carbol Fuchsin} \\xrightarrow{60\\text{–}70^{\\circ}\\mathrm{C}} \\text{Stable Red Complex}\\\\ \\xrightarrow{3\\%\\,\\mathrm{HCl}\\text{-EtOH}} \\text{AFB: Pink-Red} \\mid \\text{Background: Blue}\\end{gathered}',
      equationCaption: {
        ar: 'مقاومة الإزالة اللونية بالحمض–كحول \u20663%\u2069 في صبغة تسيل–نيلسن وفق \u2066WHO / CLSI M48\u2069',
        en: 'Acid-alcohol fastness (3% HCl–ethanol) in hot Ziehl-Neelsen staining per WHO / CLSI M48',
      },
    };
  }

  if (mission.id === 'kirby-bauer-ast') {
    return {
      moleculeName: {
        ar: 'انتشار المضاد الحيوي في آجار مولر–هنتون (\u2066MHA\u2069)',
        en: 'Antimicrobial Disk Diffusion in Mueller-Hinton Agar',
      },
      chemicalFormula: '0.5 McFarland (~1.5×10⁸ CFU/mL)',
      moleculeRole: {
        ar: 'ينتشر المضاد الحيوي شعاعياً من القرص (\u2066≥ 24 mm\u2069 تباعد) لتشكيل تدرّج تركيز؛ يتحدد قطر هالة التثبيط عندما يتعادل التركيز المنتشر مع \u2066MIC\u2069 الحرجة للسلالة.',
        en: 'Antibiotics diffuse radially from discs (≥ 24 mm apart), forming a concentration gradient where the inhibition zone edge matches the isolate critical MIC.',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\begin{gathered}D^2 \\propto \\ln\\!\\left(\\frac{M}{\\mathrm{MIC}}\\right), \\quad T = 35^{\\circ}\\mathrm{C}\\;(\\text{18 h})\\\\ \\text{Zone Diameter (mm)} \\;\\Rightarrow\\; \\mathrm{S\\;/\\;I\\;/\\;R}\\;(\\text{CLSI M100})\\end{gathered}',
      equationCaption: {
        ar: 'علاقة قطر هالة التثبيط بالتركيز المثبط الأدنى \u2066MIC\u2069 وتصنيف \u2066S / I / R\u2069 وفق \u2066CLSI M02 / M100\u2069',
        en: 'Inhibition zone diameter relationship to MIC & S / I / R breakpoints per CLSI M02 / M100',
      },
    };
  }

  if (mission.id === 'urine-culture-cled') {
    return {
      moleculeName: {
        ar: 'لاكتوز وسيستين ومؤشّر أزرق البروموثيمول في \u2066CLED\u2069',
        en: 'Lactose & Bromothymol Blue in CLED Agar',
      },
      chemicalFormula: 'CFU/mL = N × 1000 (1 µL) | N × 100 (10 µL)',
      moleculeRole: {
        ar: 'يمنع انخفاض الكهارل في \u2066CLED\u2069 زحف المتقلبات (\u2066Proteus\u2069)، بينما تحوّل مخمّرات اللاكتوز الوسط من أخضر-أزرق إلى أصفر لعدّ كمي دقيق وفق معايير \u2066Kass\u2069.',
        en: 'Electrolyte deficiency in CLED prevents Proteus swarming, while lactose fermentation turns Bromothymol Blue yellow for accurate Kass quantitative CFU/mL counts.',
      },
      sdf: SDF_LACTOSE,
      equationLatex:
        '\\begin{gathered}\\mathrm{CFU/mL} = N_{\\text{col}} \\times \\frac{1000\\,\\mu\\mathrm{L}}{V_{\\text{loop}}\\,(\\mu\\mathrm{L})}\\\\ \\text{UTI Threshold: } \\ge 10^{5}\\,\\mathrm{CFU/mL}\\;(\\text{Kass})\\end{gathered}',
      equationCaption: {
        ar: 'معادلة التحويل الكمي للوب المعايَر (\u20661 µL / 10 µL\u2069) وحدّ الدلالة السريرية وفق \u2066ASM / UK SMI B 41\u2069',
        en: 'Calibrated-loop quantitative CFU/mL conversion (1 µL / 10 µL) & Kass threshold per ASM / UK SMI B 41',
      },
    };
  }

  if (mission.id === 'mic-broth-microdilution') {
    return {
      moleculeName: {
        ar: 'التخفيف التسلسلي الثنائي للمضاد (\u2066Vancomycin / Meropenem\u2069)',
        en: 'Serial Two-Fold Antimicrobial Dilution (Vancomycin / Meropenem)',
      },
      chemicalFormula: 'Cₙ = C₀ / 2ⁿ · 5×10⁵ CFU/mL',
      moleculeRole: {
        ar: 'يُخفض التخفيف المتسلسل \u20661:2\u2069 في وسط \u2066CAMHB\u2069 التركيز من \u206632\u2069 إلى \u20660.06 µg/mL\u2069؛ يُعدّ \u2066MIC\u2069 أقل بئر رائق خالٍ من الزرّ الجرثومي بعد الحضن عند \u206635 °C\u2069.',
        en: 'Two-fold dilution in CAMHB spans 32 to 0.06 µg/mL; the MIC is the lowest crystal-clear well preventing visible button growth at 35 °C.',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\begin{gathered}C_n = \\frac{C_0}{2^{\\,n-1}}, \\quad C_{\\text{inoc}} = 5 \\times 10^{5}\\,\\mathrm{CFU/mL}\\\\ \\mathrm{MIC} = \\min\\{C_n \\mid \\text{No Visible Growth}\\}\\;(\\text{CLSI M07})\\end{gathered}',
      equationCaption: {
        ar: 'متتالية التخفيف الثنائي \u20661:2\u2069 وتعريف \u2066MIC\u2069 وفق \u2066CLSI M07 / M100\u2069',
        en: 'Two-fold serial dilution progression & MIC definition per CLSI M07 / M100',
      },
    };
  }

  if (mission.id === 'lal-gel-clot') {
    return {
      moleculeName: {
        ar: 'السموم الداخلية (\u2066LPS\u2069) وسلسلة تجلّط الكواغولين (\u2066LAL\u2069)',
        en: 'Lipopolysaccharide (LPS) Endotoxin & LAL Coagulin Cascade',
      },
      chemicalFormula: 'LPS (EU/mL) + LAL → Coagulin Gel',
      moleculeRole: {
        ar: 'ينشّط السم الداخلي (\u2066LPS ≥ λ EU/mL\u2069) إنزيم \u2066Factor C\u2069 في محلول الأميبوسيت لتحويل الكواغولوجين إلى جلطة هلامية ثابتة عند القلب \u2066180°\u2069 بعد \u206660 min\u2069 عند \u206637 °C\u2069.',
        en: 'Endotoxin (LPS ≥ λ EU/mL) activates Factor C in Limulus Amebocyte Lysate to cleave coagulogen into a firm gel clot resisting 180° inversion after 60 min at 37 °C.',
      },
      sdf: SDF_MANNITOL,
      equationLatex:
        '\\begin{gathered}\\mathrm{LPS}\\;(\\ge \\lambda\\,\\mathrm{EU/mL}) \\xrightarrow{\\text{Factor C}} \\text{Coagulogen} \\rightarrow \\text{Coagulin Gel}\\\\ \\mathrm{MVD} = \\frac{\\mathrm{EL} \\times C_{\\text{prod}}}{\\lambda}\\;(\\text{USP } \\langle 85 \\rangle)\\end{gathered}',
      equationCaption: {
        ar: 'آلية تشكّل الجلطة الهلامية ومعادلة أقصى تخفيف مسموح \u2066MVD\u2069 وفق \u2066USP <85>\u2069',
        en: 'LAL gel-clot activation cascade & Maximum Valid Dilution (MVD) per USP <85>',
      },
    };
  }

  if (mission.id === 'sterility-membrane-filtration') {
    return {
      moleculeName: {
        ar: 'مادة الثيوغليكولات في وسط \u2066FTM\u2069 والوسط المزدوج \u2066TSB\u2069',
        en: 'Sodium Thioglycollate (FTM) & Tryptic Soy Broth (TSB)',
      },
      chemicalFormula: '0.45 µm · FTM (30–35 °C) · TSB (20–25 °C)',
      moleculeRole: {
        ar: 'يحتجز غشاء \u20660.45 µm\u2069 الجراثيم بعد شطف المثبّطات بمحلول \u2066Fluid A\u2069؛ يخفض الثيوغليكولات جهد الأكسدة لكشف اللاهوائيات في \u2066FTM\u2069 بينما يدعم \u2066TSB\u2069 الفطريات والهوائيات لمدة \u206614\u2069 يوماً.',
        en: 'The 0.45 µm filter retains microbes after Fluid A rinse; thioglycollate lowers redox potential for anaerobes in FTM while TSB recovers fungi and aerobes over 14 days.',
      },
      sdf: SDF_XYLOSE,
      equationLatex:
        '\\begin{gathered}\\mathrm{Pore\\;Size} = 0.45\\,\\mu\\mathrm{m} \\;\\xrightarrow{\\text{Fluid A Rinse}}\\; \\text{Bisect Membrane}\\\\ \\mathrm{FTM}\\;(30\\text{–}35^{\\circ}\\mathrm{C}) + \\mathrm{TSB}\\;(20\\text{–}25^{\\circ}\\mathrm{C}),\\quad t = 14\\,\\mathrm{d}\\end{gathered}',
      equationCaption: {
        ar: 'شروط الترشيح الغشائي والحضن المزدوج لمدة \u206614\u2069 يوماً وفق \u2066USP <71>\u2069 و\u2066EP 2.6.1\u2069',
        en: 'Dual-medium 14-day sterility incubation criteria per USP <71> and EP 2.6.1',
      },
    };
  }

  if (mission.id === 'water-membrane-filtration') {
    return {
      moleculeName: {
        ar: 'الركائز منخفضة المغذيات في وسط \u2066R2A\u2069 للمياه الدوائية',
        en: 'Low-Nutrient Substrates in R2A Agar (PW / WFI)',
      },
      chemicalFormula: 'WFI ≤ 10 CFU/100 mL · 0.45 µm',
      moleculeRole: {
        ar: 'صُمّم وسط \u2066R2A\u2069 لاستعادة البكتيريا المائيّة المجهَدة البطيئة النمو بعد ترشيح \u2066100 mL\u2069 عبر غشاء \u20660.45 µm\u2069 الشبكي لمدة \u20665\u2069 أيام عند \u206630–35 °C\u2069.',
        en: 'R2A agar recovers stressed, slow-growing aquatic bacteria captured from 100 mL samples on a 0.45 µm gridded membrane during 5-day incubation at 30–35 °C.',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\begin{gathered}\\mathrm{Bioburden} = \\frac{N_{\\text{col}}}{V_{\\text{filt}}}\\times 100\\,\\mathrm{mL}\\;\\Big(\\mathrm{CFU/100\\,mL}\\Big)\\\\ \\mathrm{WFI\\;Action\\;Limit} \\le 10\\,\\mathrm{CFU/100\\,mL}\\;(\\text{USP } \\langle 1231 \\rangle)\\end{gathered}',
      equationCaption: {
        ar: 'حساب الحمل الميكروبي لمياه الحقن وحدّ الفعل الدستوري وفق \u2066USP <1231>\u2069 و\u2066ISO 9308-1\u2069',
        en: 'WFI membrane-filtration bioburden calculation & action limit per USP <1231> / ISO 9308-1',
      },
    };
  }

  if (mission.id === 'usp81-well-diffusion') {
    return {
      moleculeName: {
        ar: 'الانتشار الشعاعي للمضاد في آبار الآغار (\u2066Gentamicin / Nystatin\u2069)',
        en: 'Radial Diffusion in Agar Wells (Gentamicin / Nystatin)',
      },
      chemicalFormula: 'M = (V/W)·log₁₀(R) · %P = 10^M × 100%',
      moleculeRole: {
        ar: 'تُقارَن أقطار الهالات حول \u20664\u2069 آبار متقابلة (\u2066S1, S2, U1, U2 · R = 2\u2069) بحجم \u2066100 µL\u2069 لتقدير الفعالية بتصميم الخطوط المتوازية (\u2066Ph. Eur. 2.7.2\u2069؛ يعتمد \u2066USP <81>\u2069 رسمياً على الأسطوانات).',
        en: 'Opposite well zones (S1, S2, U1, U2 · R = 2 · 100 µL) estimate bioactivity via Ph. Eur. 2.7.2 2+2 parallel lines (USP <81> formally uses cylinders).',
      },
      sdf: SDF_PYOCYANIN,
      equationLatex:
        '\\begin{gathered}V = (U_1+U_2)-(S_1+S_2),\\quad W = (U_2-U_1)+(S_2-S_1)\\\\ M = \\frac{V}{W}\\log_{10}(R),\\quad \\%\\,\\mathrm{Potency} = 10^{M}\\times 100\\end{gathered}',
      equationCaption: {
        ar: 'معادلة الخطوط المتوازية \u20662+2\u2069 وفق \u2066Ph. Eur. 2.7.2\u2069 مع الإشارة لتصميم أسطوانات \u2066USP <81>\u2069',
        en: 'Ph. Eur. 2.7.2 2+2 parallel-line potency formula (with USP <81> cylinder-plate reference note)',
      },
    };
  }

  if (mission.id === 'growth-promotion-test') {
    return {
      moleculeName: {
        ar: 'تأهيل الأوساط المغذية (\u2066TSA / SDA\u2069) ومعدل الاسترداد',
        en: 'Culture Media Qualification (TSA / SDA % Recovery)',
      },
      chemicalFormula: '50% ≤ (N_test / N_ref) × 100 ≤ 200%',
      moleculeRole: {
        ar: 'يُثبت اختبار \u2066GPT\u2069 قدرة الدفعة الجديدة على إنماء لقاح منخفض (\u2066≤ 100 CFU / 0.1 mL\u2069) من سلالات \u2066ATCC\u2069 باسترداد \u206650%–200%\u2069 وشاهد سالب عقيم (\u20660 CFU\u2069).',
        en: 'GPT confirms a new media lot supports low-level ATCC inocula (≤ 100 CFU / 0.1 mL) at 50%–200% recovery vs. a reference lot with a sterile 0 CFU control.',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\begin{gathered}\\%\\,\\mathrm{Recovery} = \\frac{N_{\\text{test}}}{N_{\\text{ref}}} \\times 100\\in [50\\%,\\,200\\%]\\\\ N_{\\text{inoc}} \\le 100\\,\\mathrm{CFU},\\quad N_{\\text{NC}} = 0\\,\\mathrm{CFU}\\;(\\text{USP } \\langle 61 \\rangle)\\end{gathered}',
      equationCaption: {
        ar: 'معادلة نسبة الاسترداد وحدّ القبول الدستوري وفق \u2066USP <61> / USP <71> / ISO 11133\u2069',
        en: 'GPT % Recovery formula & compendial acceptance window per USP <61> / <71> / ISO 11133',
      },
    };
  }

  if (mission.id === 'antimicrobial-effectiveness-test') {
    return {
      moleculeName: {
        ar: 'معادِل \u2066D/E Neutralizing Broth\u2069 وحركية الاختزال اللوغاريتمي',
        en: 'D/E Neutralizing Broth & Preservative Log₁₀ Reduction',
      },
      chemicalFormula: 'LR = log₁₀(N₀) − log₁₀(Nₜ) · NI ≤ +0.5 log₁₀',
      moleculeRole: {
        ar: 'توقف مكوّنات \u2066D/E Broth\u2069 (الليسيثين، \u2066Tween 80\u2069، الثيوكبريتات) فعالية المادة الحافظة لحظياً لمنع السلبية الكاذبة وتقدير \u2066Log₁₀ Reduction\u2069 الحقيقي على مدى \u206628\u2069 يوماً.',
        en: 'Lecithin, Tween 80, and thiosulfate in D/E Broth instantly quench preservatives to prevent false negatives and measure true 28-day Log₁₀ reduction.',
      },
      sdf: SDF_LACTOSE,
      equationLatex:
        '\\begin{gathered}\\mathrm{LR}_t = \\log_{10}(N_0) - \\log_{10}(N_t)\\\\ \\mathrm{NI}:\\; \\log_{10}(N_t) - \\log_{10}(N_{\\text{prev}}) \\le +0.5\\;(\\text{USP } \\langle 51 \\rangle)\\end{gathered}',
      equationCaption: {
        ar: 'حساب الاختزال اللوغاريتمي وشرط عدم الزيادة (\u2066NI\u2069) خلال \u206628\u2069 يوماً وفق \u2066USP <51>\u2069',
        en: '28-day Log₁₀ reduction & No Increase (NI ≤ +0.5 log₁₀) criteria per USP <51>',
      },
    };
  }

  if (mission.id === 'cleanroom-em-usp1116') {
    return {
      moleculeName: {
        ar: 'كحول الأيزوبروبيل \u206670% IPA\u2069 ومعدّل الاسترداد \u2066CRR%\u2069',
        en: '70% Isopropanol (IPA) & Contamination Recovery Rate',
      },
      chemicalFormula: 'CRR% = (N_pos / N_total) × 100 · ISO 5 / 7',
      moleculeRole: {
        ar: 'يُعتمد مؤشر \u2066CRR%\u2069 لمراقبة انحرافات الغرف النظيفة \u2066ISO 5 / Grade A\u2069 و\u2066ISO 7 / Grade B\u2069، بينما يزيل \u206670% IPA\u2069 بقايا الآغار بعد طبق التلامس \u2066RODAC\u2069 لمنع نمو الميكروبات.',
        en: 'CRR% trends aseptic control in ISO 5 / Grade A and ISO 7 / Grade B rooms; post-RODAC 70% IPA wiping removes nutrient agar residues to prevent surface regrowth.',
      },
      sdf: SDF_MANNITOL,
      equationLatex:
        '\\begin{gathered}\\mathrm{CRR\\%} = \\frac{N_{\\text{positive\\;samples}}}{N_{\\text{total\\;samples}}} \\times 100\\;(\\text{USP } \\langle 1116 \\rangle)\\\\ V_{\\text{air}} = 1000\\,\\mathrm{L}\\;(1\\,\\mathrm{m^3}),\\quad \\Delta P \\ge +15\\,\\mathrm{Pa}\\end{gathered}',
      equationCaption: {
        ar: 'معدّل استرداد التلوث \u2066CRR%\u2069 وشروط سحب الهواء النشط وفق \u2066USP <1116>\u2069 و\u2066EU GMP Annex 1\u2069',
        en: 'Contamination Recovery Rate (CRR%) & active air parameters per USP <1116> / EU GMP Annex 1',
      },
    };
  }

  if (mission.id === 'disinfectant-efficacy-en1276') {
    return {
      moleculeName: {
        ar: 'ألبومين المصل البقري (\u2066BSA\u2069) ومعادِل \u2066D/E Broth\u2069',
        en: 'Bovine Serum Albumin (BSA) Soil & D/E Neutralization',
      },
      chemicalFormula: 'R = log₁₀(N₀) − log₁₀(Nₐ) ≥ 5.0 (EN 1276)',
      moleculeRole: {
        ar: 'يحاكي \u2066BSA\u2069 العبء العضوي (\u20660.3 g/L\u2069 نظيف / \u20663.0 g/L\u2069 ملوث) خلال تلامس \u20665:00 min\u2069، ويوقف مرق \u2066D/E\u2069 المطهّر فوراً قبل الزرع على \u2066TSA\u2069.',
        en: 'BSA models organic soiling (0.3 g/L clean / 3.0 g/L dirty) over a 5:00 min contact time, while D/E Broth quenches disinfectant carryover prior to TSA plating.',
      },
      sdf: SDF_XYLOSE,
      equationLatex:
        '\\begin{gathered}\\mathrm{Log_{10}\\,R} = \\log_{10}(N_0) - \\log_{10}(N_a)\\\\ \\text{EN 1276: } R \\ge 5.0 \\;\\mid\\; \\text{EN 13697: } R \\ge 4.0\\;(316\\mathrm{L})\\end{gathered}',
      equationCaption: {
        ar: 'معادلة الخفض اللوغاريتمي ومعايير القبول وفق \u2066EN 1276\u2069 و\u2066EN 13697 / USP <1072>\u2069',
        en: 'Disinfectant Log₁₀ reduction & acceptance thresholds per EN 1276 / EN 13697 / USP <1072>',
      },
    };
  }

  if (mission.id === 'food-plate-count') {
    return {
      moleculeName: {
        ar: 'ماء البيبتون الموقّى (\u2066BPW\u2069) وآغار العدّ الصفائحي (\u2066PCA\u2069)',
        en: 'Buffered Peptone Water (BPW) & Plate Count Agar (PCA)',
      },
      chemicalFormula: 'CFU/g = N_col / (V × d) · 30–300 CFU',
      moleculeRole: {
        ar: 'يحفظ \u2066BPW\u2069 حيوية الميكروبات أثناء المجانسة \u20661:10\u2069 (\u206625.0 g + 225 mL\u2069)، ويدعم \u2066PCA\u2069 غير الانتقائي عدّ الهوائيات عند \u206630 °C\u2069 لمدة \u206672 h\u2069.',
        en: 'BPW preserves microbial viability during 1:10 homogenization (25.0 g + 225 mL), while non-selective PCA enumerates total aerobes over 72 h at 30 °C.',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\begin{gathered}\\mathrm{CFU/g} = \\frac{N_{\\text{col}}}{V_{\\text{plated}} \\cdot d} \\quad (30 \\le N_{\\text{col}} \\le 300)\\\\ \\text{QC Limit} \\le 1.0 \\times 10^{5}\\,\\mathrm{CFU/g}\\;(\\text{ISO 4833-1})\\end{gathered}',
      equationCaption: {
        ar: 'معادلة التعداد الكلي في الأغذية وحدّ القبول وفق \u2066ISO 6887 / ISO 4833-1 / USP <61>\u2069',
        en: 'Food aerobic plate count CFU/g equation & QC limit per ISO 6887 / ISO 4833-1 / USP <61>',
      },
    };
  }

  if (mission.id === 'mpn-coliform-detection') {
    return {
      moleculeName: {
        ar: 'مرق \u2066LST\u2069 وتأكيد اللاكتوز بالصفراء الخضراء (\u2066BGLB 2%\u2069)',
        en: 'Lauryl Sulfate Tryptose (LST) & Brilliant Green Lactose Bile (BGLB 2%)',
      },
      chemicalFormula: 'MPN/100 mL · 3×3 Tubes · Gas ≥ 10%',
      moleculeRole: {
        ar: 'يكشف مرق \u2066LST\u2069 تخمّر اللاكتوز بإنتاج غاز (\u2066≥ 10%\u2069) في أنبوب درهام، بينما يثبّط \u2066BGLB 2%\u2069 البكتيريا موجبة غرام لاستبعاد الإيجابية الكاذبة عند \u206635 °C\u2069.',
        en: 'LST detects lactose fermentation gas (≥ 10%) inside Durham tubes, while emerald BGLB 2% inhibits Gram-positive gas formers at 35 °C.',
      },
      sdf: SDF_LACTOSE,
      equationLatex:
        '\\begin{gathered}\\text{Lactose} \\xrightarrow{\\text{Coliforms}\\;(35^{\\circ}\\mathrm{C})} \\mathrm{Acid} + \\mathrm{CO_2/H_2}\\;(\\ge 10\\%)\\\\ \\mathrm{MPN/100\\,mL} \\leftarrow \\text{Confirmed BGLB Code}\\;(95\\%\\,\\mathrm{CI})\\end{gathered}',
      equationCaption: {
        ar: 'آلية كشف غاز اللاكتوز واستخراج دليل \u2066MPN/100 mL\u2069 وفق \u2066ISO 4831 / APHA 9221\u2069',
        en: 'Durham gas confirmation & 3-tube MPN/100 mL index per ISO 4831 / APHA 9221',
      },
    };
  }

  if (mission.id === 'surface-hygiene-swabbing') {
    return {
      moleculeName: {
        ar: 'ثلاثي فوسفات الأدينوزين (\u2066ATP\u2069) وتفاعل اللوسيفيرين',
        en: 'ATP Bioluminescence (Luciferin–Luciferase) & D/E Elution',
      },
      chemicalFormula: 'ATP + Luciferin + O₂ → Light (RLU)',
      moleculeRole: {
        ar: 'يحوّل إنزيم اللوسيفيراز جزيئات \u2066ATP\u2069 العضوية إلى وميض ضوئي يقاس بوحدة \u2066RLU\u2069 خلال \u206615 s\u2069، بينما يقيس الزرع في \u2066D/E\u2069 الحمل الحي بوحدة \u2066CFU/100 cm²\u2069.',
        en: 'Luciferase converts organic ATP into light measured as RLU within 15 s, while D/E elution culture quantifies viable load in CFU/100 cm².',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\begin{gathered}\\mathrm{ATP} + \\text{Luciferin} + \\mathrm{O_2} \\xrightarrow{\\text{Luciferase}} h\\nu\\;(\\mathrm{RLU})\\\\ \\mathrm{CFU/cm^2} = \\frac{N_{\\text{col}} \\cdot V_{\\text{elute}}}{V_{\\text{plated}} \\cdot A}\\;(A = 100\\,\\mathrm{cm^2})\\end{gathered}',
      equationCaption: {
        ar: 'معادلة التوهّج الحيوي \u2066ATP\u2069 والحمل السطحي وفق \u2066ISO 18593\u2069',
        en: 'ATP bioluminescence (RLU) & ISO 18593 surface CFU/cm² calculation',
      },
    };
  }

  if (mission.id === 'salmonella-detection') {
    return {
      moleculeName: {
        ar: 'ثنائي الإثراء الانتقائي (\u2066RVS / MKTTn\u2069) وراسب \u2066H₂S (FeS)\u2069',
        en: 'Dual Enrichment (RVS / MKTTn) & XLD FeS (H₂S) Differentiation',
      },
      chemicalFormula: 'Absent / 25 g · RVS 41.5 °C · MKTTn 37 °C',
      moleculeRole: {
        ar: 'ينعش \u2066BPW\u2069 الخلايا المجهدة قبل الإثراء في \u2066RVS (41.5 °C)\u2069 و\u2066MKTTn (37 °C)\u2069؛ تُؤكّد السالمونيلا على \u2066XLD\u2069 بمستعمرات حمراء ومركز أسود \u2066FeS\u2069 مع \u2066Urea −\u2069 و\u2066LDC +\u2069.',
        en: 'BPW resuscitates injured cells prior to RVS (41.5 °C) and MKTTn (37 °C); XLD yields red colonies with black FeS centers confirmed by Urea − / LDC +.',
      },
      sdf: SDF_XYLOSE,
      equationLatex:
        '\\begin{gathered}\\mathrm{S_2O_3^{2-}} \\xrightarrow{\\textit{Salmonella}} \\mathrm{H_2S} \\xrightarrow{\\mathrm{Fe^{3+}}} \\mathrm{FeS}\\downarrow\\;(\\text{Black Center})\\\\ \\text{Spec: Absent / 25 g}\\quad (\\text{TSI K/A } \\mathrm{H_2S^+},\\; \\text{Urea}^-,\\; \\text{LDC}^+)\\end{gathered}',
      equationCaption: {
        ar: 'تأكيد السالمونيلا بسياسة الصفر تسامح وفق \u2066ISO 6579-1 / USP <62>\u2069',
        en: 'Zero-tolerance Absent / 25 g Salmonella confirmation per ISO 6579-1 / USP <62>',
      },
    };
  }

  if (mission.id === 'cosmetics-iso11930-challenge') {
    return {
      moleculeName: {
        ar: 'محايد \u2066Eugon LT 100\u2069 والاختزال اللوغاريتمي (\u2066ISO 11930\u2069)',
        en: 'Eugon LT 100 Neutralizer & Cosmetic Log Reduction',
      },
      chemicalFormula: 'Rₓ = log₁₀(N₀) − log₁₀(Nₓ) · Criterion A / B',
      moleculeRole: {
        ar: 'يحيد \u2066Eugon LT 100\u2069 المواد الحافظة عبر \u2066Polysorbate 80\u2069 والليسيثين مع الخرز الزجاجي عند \u2066T0–T28\u2069 لقياس \u2066Rₓ\u2069 وتمييز المعيار \u2066A\u2069 عن \u2066B (Airless)\u2069.',
        en: 'Eugon LT 100 (Polysorbate 80 + Lecithin + glass beads) quenches cosmetic preservatives across T0–T28 to evaluate Criterion A vs. B (Airless Pump).',
      },
      sdf: SDF_MANNITOL,
      equationLatex:
        '\\begin{gathered}R_x = \\log_{10}(N_0) - \\log_{10}(N_x)\\quad (x = 7,\\,14,\\,28\\,\\mathrm{d})\\\\ \\text{Inoculum} \\le 1\\%\\;\\mathrm{w/w},\\quad T = 22.5^{\\circ}\\mathrm{C}\\;(\\text{ISO 11930:2019})\\end{gathered}',
      equationCaption: {
        ar: 'معادلة الاختزال اللوغاريتمي وتصنيف المعيار \u2066A / B\u2069 وفق \u2066ISO 11930:2019\u2069',
        en: '28-day Log Reduction & Criterion A / B evaluation per ISO 11930:2019',
      },
    };
  }

  if (mission.id === 'cosmetics-iso21149-enumeration') {
    return {
      moleculeName: {
        ar: 'آغار \u2066TSA / SDA + Chloramphenicol\u2069 وحدود \u2066ISO 17516\u2069',
        en: 'TSA + Neutralizers & SDA + Chloramphenicol (TAMC / TYMC)',
      },
      chemicalFormula: 'Cat 1 ≤ 10² CFU/g · Cat 2 ≤ 10³ CFU/g',
      moleculeRole: {
        ar: 'يحمي التبريد إلى \u206644–46 °C\u2069 الخلايا عند الصب المصهور في \u2066TSA\u2069 (\u206632.5 °C\u2069) لعدّ \u2066TAMC\u2069 وفي \u2066SDA + Chloramphenicol\u2069 (\u206625 °C\u2069) لعدّ \u2066TYMC\u2069.',
        en: 'Tempering agar to 44–46 °C prevents thermal shock during Pour-Plate enumeration of TAMC (TSA, 32.5 °C) and TYMC (SDA + Chloramphenicol, 25 °C).',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\begin{gathered}N = \\frac{\\sum C}{V \\cdot (n_1 + 0.1\\,n_2) \\cdot d}\\;\\Big(\\mathrm{CFU/g}\\Big)\\\\ \\text{Cat 1} \\le 10^{2}\\;\\mid\\; \\text{Cat 2} \\le 10^{3}\\,\\mathrm{CFU/g}\\;(\\text{ISO 17516})\\end{gathered}',
      equationCaption: {
        ar: 'حساب \u2066TAMC\u2069 و\u2066TYMC\u2069 وحدود الفئتين وفق \u2066ISO 21149 / ISO 16212 / ISO 17516\u2069',
        en: 'TAMC & TYMC Pour-Plate enumeration & Category 1/2 limits per ISO 21149 / 16212 / 17516',
      },
    };
  }

  if (mission.id === 'bod5-water-demand') {
    return {
      moleculeName: {
        ar: 'الأكسجين المذاب (\u2066DO₁ / DO₅\u2069) والأكسدة الحيوية',
        en: 'Dissolved Oxygen (DO₁ / DO₅) Biochemical Demand',
      },
      chemicalFormula: 'BOD₅ = (DO₁ − DO₅) / P · 20 °C (5 d)',
      moleculeRole: {
        ar: 'تقيس قراءة \u2066DO₁ − DO₅\u2069 استهلاك الميكروبات للأكسجين خلال \u20665\u2069 أيام في الظلام عند \u206620 °C\u2069؛ يجب أن يبقى \u2066DO₅ ≥ 1.0 mg/L\u2069 و\u2066ΔBlank ≤ 0.20 mg/L\u2069.',
        en: 'DO₁ − DO₅ quantifies microbial oxygen consumption over 5 dark days at 20 °C, requiring residual DO₅ ≥ 1.0 mg/L and ΔBlank ≤ 0.20 mg/L.',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\begin{gathered}\\mathrm{BOD_5} = \\frac{\\mathrm{DO_1} - \\mathrm{DO_5}}{P}\\;\\Big(\\mathrm{mg/L}\\Big)\\\\ \\Delta\\mathrm{Blank} \\le 0.20,\\quad \\Delta\\mathrm{DO} \\ge 2.0,\\quad \\mathrm{DO_5} \\ge 1.0\\,\\mathrm{mg/L}\\end{gathered}',
      equationCaption: {
        ar: 'معادلة \u2066BOD₅\u2069 وبوابات الصلاحية الثلاث وفق \u2066APHA 5210B / ISO 5815-1\u2069',
        en: 'BOD₅ equation & 3-gate APHA 5210B / ISO 5815-1 validity criteria',
      },
    };
  }

  if (mission.id === 'legionella-iso11731') {
    return {
      moleculeName: {
        ar: 'الحمض الأميني \u2066L-Cysteine\u2069 وأملاح الحديد في \u2066BCYE\u2069',
        en: 'L-Cysteine & Ferric Pyrophosphate in BCYE Charcoal Agar',
      },
      chemicalFormula: '0.2 µm · 50 °C / pH 2.2 · CFU/L',
      moleculeRole: {
        ar: 'تعتمد الليجيونيلا إلزامياً على \u2066L-Cysteine\u2069 والحديد للنمو على \u2066BCYE\u2069 الفحمي، مما يؤكّد الهوية عند مقارنته بغياب النمو على \u2066BCYE (−Cys)\u2069.',
        en: 'Legionella strictly requires L-cysteine and iron on charcoal BCYE agar; failure to grow on BCYE (−Cys) confirms its identity.',
      },
      sdf: SDF_PYOCYANIN,
      equationLatex:
        '\\begin{gathered}\\mathrm{CFU/L} = \\frac{N_{\\text{col}} \\cdot V_{\\text{elute}}}{V_{\\text{plated}} \\cdot V_{\\text{filt}}}\\;\\big(V_{\\text{elute}} = 10\\,\\mathrm{mL}\\big)\\\\ \\text{Confirm: } \\mathrm{BCYE(+Cys)^+} \\;\\wedge\\; \\mathrm{BCYE(-Cys)^-}\\;(\\text{ISO 11731})\\end{gathered}',
      equationCaption: {
        ar: 'معادلة التركيز بوحدة \u2066CFU/L\u2069 وشرط تأكيد \u2066L-Cysteine\u2069 وفق \u2066ISO 11731\u2069',
        en: 'ISO 11731 membrane concentration CFU/L equation & L-cysteine confirmation rule',
      },
    };
  }

  if (mission.id === 'anatomy-cardiac-ecg') {
    return {
      moleculeName: {
        ar: 'جهد الفعل القلبي وموجات \u2066P-QRS-T\u2069',
        en: 'Cardiac Action Potential & P-QRS-T Waveform',
      },
      chemicalFormula: 'PR: 120–200 ms · QRS < 120 ms · mV',
      moleculeRole: {
        ar: 'تمثّل موجة \u2066P\u2069 إزالة استقطاب الأذينين، ومركّب \u2066QRS\u2069 إزالة استقطاب البطينين، بينما تعكس \u2066T\u2069 إعادة استقطاب البطينين بجهد يُقاس بالملي فولت (\u2066mV\u2069).',
        en: 'The P wave tracks atrial depolarization, QRS reflects ventricular depolarization, and T represents ventricular repolarization in mV vs. ms.',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\begin{gathered}\\mathrm{CO} = \\mathrm{HR} \\times \\mathrm{SV}\\;\\Big(\\mathrm{L/min}\\Big), \\quad \\mathrm{HR} = \\frac{60000}{\\mathrm{RR\\,(ms)}}\\\\ \\mathrm{PR} \\in [120,\\,200]\\,\\mathrm{ms},\\quad \\mathrm{QRS} < 120\\,\\mathrm{ms}\\end{gathered}',
      equationCaption: {
        ar: 'معادلة النتاج القلبي وحساب النبض من فترة \u2066RR\u2069 والحدود الفسيولوجية لـ \u2066ECG\u2069',
        en: 'Cardiac output equation, RR-derived heart rate & normal ECG interval bounds',
      },
    };
  }

  if (mission.id === 'micro-gram-stain') {
    return {
      moleculeName: {
        ar: 'معقّد بنفسج الكريستال واليود (\u2066CV–I\u2069) والببتيدوغليكان',
        en: 'Crystal Violet–Iodine (CV–I) Complex & Peptidoglycan Wall',
      },
      chemicalFormula: 'CV⁺ + I₃⁻ → CV–I (95% EtOH · 100× Oil)',
      moleculeRole: {
        ar: 'تحتفظ شبكة الببتيدوغليكان السميكة في موجبات غرام بمعقّد \u2066CV–I\u2069 البنفسجي أمام إزالة اللون بـ\u206695% Ethanol\u2069، بينما تُصبغ سالبات غرام بالسفرانين الوردي وتُفحص بالعدسة الزيتية \u2066100×\u2069.',
        en: 'Thick Gram-positive peptidoglycan traps the purple CV–I complex during 95% ethanol decolorization, whereas thin-walled Gram-negative cells take up pink safranin viewed under 100× oil immersion.',
      },
      sdf: SDF_PYOCYANIN,
      equationLatex:
        '\\begin{gathered}\\mathrm{CV^+} + \\mathrm{I_3^-} \\rightarrow [\\mathrm{CV\\text{-}I}]\\;(\\text{Trapped in Gram}^+)\\\\ \\mathrm{Gram}^+: \\text{Purple} \\;\\mid\\; \\mathrm{Gram}^-: \\text{Pink-Red}\\;(100\\times\\,\\text{Oil})\\end{gathered}',
      equationCaption: {
        ar: 'آلية التمييز الكيميائي لصبغة غرام وقراءة العدسة الزيتية \u2066100×\u2069',
        en: 'Differential Gram CV–I retention mechanism & 100× oil immersion imaging',
      },
    };
  }

  if (mission.id === 'chem-hplc-paracetamol-assay') {
    return {
      moleculeName: {
        ar: 'الباراسيتامول (\u2066Acetaminophen, C₈H₉NO₂\u2069)',
        en: 'Paracetamol / Acetaminophen (C₈H₉NO₂)',
      },
      chemicalFormula: 'C₈H₉NO₂ (151.16 g/mol · 0.45 µm · C18)',
      moleculeRole: {
        ar: 'مادة فعالة دوائية تُفصل على عمود \u2066C18\u2069 بعد ترشيح العينة عبر \u20660.45 µm\u2069؛ تُحسب الفعالية المئوية من نسبة مساحة القمة إلى المعيار القياسي وفق \u2066USP\u2069.',
        en: 'Analgesic API quantified on a C18 reversed-phase column after 0.45 µm filtration; % assay scales linearly with sample-to-standard peak area ratio per USP.',
      },
      sdf: SDF_PYOCYANIN,
      equationLatex:
        '\\begin{gathered}\\mathrm{\\%\\,Assay} = \\frac{A_{\\text{spl}}}{A_{\\text{std}}} \\times \\frac{C_{\\text{std}}}{C_{\\text{spl}}} \\times P_{\\text{std}}\\\\ \\mathrm{RSD} \\le 2.0\\%,\\quad T \\le 2.0\\;(\\text{USP System Suitability})\\end{gathered}',
      equationCaption: {
        ar: 'معادلة الفحص الكمي للباراسيتامول ومعايير ملاءمة نظام \u2066HPLC\u2069 وفق \u2066USP\u2069',
        en: 'Quantitative Paracetamol HPLC assay & USP system suitability thresholds',
      },
    };
  }

  if (mission.id === 'chem-mobile-phase-prep') {
    return {
      moleculeName: {
        ar: 'طور متحرك \u2066MeOH / H₂O (60:40)\u2069 ومحلول منظم (\u2066pH 6.8\u2069)',
        en: 'Methanol / Water (60:40) Mobile Phase & pH 6.8 Buffer',
      },
      chemicalFormula: '60 mL CH₃OH + 40 mL H₂O · pH 6.8 ± 0.1',
      moleculeRole: {
        ar: 'تضبط النسبة الحجمية \u206660:40\u2069 قطبية الطور المتحرك لاستقرار زمن الاحتجاز (\u2066RT\u2069)، بينما يمنع ضبط \u2066pH 6.8 ± 0.1\u2069 تذبذب تأين التحاليل ويزيل التكهف قبل الحقن.',
        en: 'The 60:40 v/v ratio tunes mobile-phase polarity for reproducible retention time, while pH 6.8 ± 0.1 stabilizes analyte ionization with bubble-free mixing (< 1000 RPM).',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\begin{gathered}\\mathrm{pH} = \\mathrm{p}K_a + \\log_{10}\\!\\left(\\frac{[\\mathrm{A^-}]}{[\\mathrm{HA}]}\\right) = 6.8 \\pm 0.1\\\\ \\phi_{\\mathrm{MeOH}} = \\frac{60\\,\\mathrm{mL}}{100\\,\\mathrm{mL}} = 60\\%\\;\\mathrm{v/v}\\;(< 1000\\,\\mathrm{RPM})\\end{gathered}',
      equationCaption: {
        ar: 'معادلة هندرسون–هاسلبالخ للطور المنظم ونسبة الميثانول الحجمية \u206660:40\u2069',
        en: 'Henderson-Hasselbalch buffer tuning & 60:40 v/v methanol mobile-phase composition',
      },
    };
  }

  if (mission.id === 'usp-dissolution-paddle') {
    return {
      moleculeName: {
        ar: 'حركية الانحلال الدوائي (\u2066USP <711>\u2069 · \u2066Q = 80%\u2069)',
        en: 'USP <711> Dissolution Kinetics (Apparatus 1 & 2)',
      },
      chemicalFormula: '900 mL · 37.0 °C · 50 / 100 RPM',
      moleculeRole: {
        ar: 'يُحضَّر وسط الفوسفات بإذابة \u20666.80 g KH₂PO₄\u2069 في \u20661000 mL\u2069 ماء نقي (\u2066~pH 4.58\u2069) ومعايرته بـ \u2066NaOH 0.2 M\u2069 إلى \u2066pH 5.80\u2069 (مع \u2066H₃PO₄ / HCl\u2069 للإنقاذ عند التجاوز)، ثم تفريغ الغازات ونقل \u2066900 mL\u2069 عند \u206637.0 °C\u2069؛ يُوجَّه القياس إلى \u2066UV-Vis\u2069 للمادة الواحدة أو \u2066HPLC\u2069 للمادتين.',
        en: 'Phosphate medium is prepared by dissolving 6.80 g KH₂PO₄ in 1000 mL UPW (~pH 4.58), titrating to pH 5.80 with 0.2 M NaOH (acid rescue on overshoot), degassing, and transferring 900 mL at 37.0 °C; aliquots route to UV-Vis (single API) or HPLC (multi-API).',
      },
      sdf: SDF_MANNITOL,
      equationLatex:
        '\\begin{gathered}\\%\\,Q_t = \\frac{A_t \\cdot V_{\\text{media}}}{A_{\\text{std}} \\cdot D_{\\text{label}}} \\times C_{\\text{std}} \\times 100\\\\ \\mathrm{d}M/\\mathrm{d}t = \\frac{D\\,A}{h}\\,(C_s - C_b)\\;(\\text{Noyes–Whitney})\\end{gathered}',
      equationCaption: {
        ar: 'معادلة نويز–ويتني ونسبة الانحلال المئوية وفق \u2066USP <711>\u2069 (\u2066App. 1 / 2\u2069)',
        en: 'Noyes-Whitney dissolution law & % Q calculation per USP <711>',
      },
    };
  }

  if (mission.id === 'acid-base-titration') {
    return {
      moleculeName: {
        ar: 'تعادل الحمض والقاعدة (\u2066HCl + NaOH\u2069)',
        en: 'Strong Acid-Base Neutralization (HCl + NaOH)',
      },
      chemicalFormula: 'HCl + NaOH → NaCl + H₂O · C₁V₁ = C₂V₂',
      moleculeRole: {
        ar: 'تعتمد المعايرة التحليلية الدقيقة (\u2066±1.5%\u2069) على شطف السحاحة وطرد الفقاعة الهوائية ومعايرة قطب \u2066pH\u2069 ثنائي النقطة (\u206659.16 mV/pH\u2069 عند \u206625.0 °C\u2069) وتحديد ذروة المشتقة الأولى \u2066ΔpH/ΔV\u2069 عند \u2066pH 7.00\u2069.',
        en: 'Precision acid-base titration (±1.5%) combines burette conditioning, tip air-bubble purging, 2-point Nernst pH calibration (59.16 mV/pH at 25.0 °C), faint pale pink phenolphthalein detection (pH 8.2–10.0), and ΔpH/ΔV equivalence peak analysis at pH 7.00.',
      },
      sdf: SDF_LACTOSE,
      equationLatex:
        '\\begin{gathered}\\mathrm{HCl} + \\mathrm{NaOH} \\rightarrow \\mathrm{NaCl} + \\mathrm{H_2O},\\quad K_w = 1.00\\times 10^{-14}\\\\ C_1 V_1 = C_2 V_2 \\;\\Rightarrow\\; E = E^0 - 0.05916\\,\\mathrm{pH}\\end{gathered}',
      equationCaption: {
        ar: 'تعادل الحمض والقاعدة، ثابت تأين الماء \u2066K_w\u2069، ومعادلة نيرنست لمقياس \u2066pH\u2069 عند \u206625.0 °C\u2069',
        en: 'Strong acid-base neutralization, K_w equilibrium, and Nernst electrode response at 25.0 °C',
      },
    };
  }

  const medium = mission.expectedMedium;

  if (medium === 'msa') {
    return {
      moleculeName: {
        ar: 'مانيتول (D-Mannitol)',
        en: 'D-Mannitol Substrate',
      },
      chemicalFormula: 'C₆H₁₄O₆',
      moleculeRole: {
        ar: 'تخمّر S. aureus المانيتول إلى أحماض عضوية تخفض الـ pH فيتحول الفينول الأحمر إلى أصفر.',
        en: 'S. aureus ferments D-mannitol into organic acids, dropping pH and turning Phenol Red yellow.',
      },
      sdf: SDF_MANNITOL,
      equationLatex:
        '\\begin{gathered}\\mathrm{C_6H_{14}O_6} \\xrightarrow{\\text{S. aureus}} 2\\,\\mathrm{C_3H_6O_3} + \\mathrm{H^+}\\\\ \\mathrm{pH} < 6.8 \\;\\Rightarrow\\; \\text{Yellow Halo}\\end{gathered}',
      equationCaption: {
        ar: 'معادلة تخمّر المانيتول وتغيّر لون كاشف الفينول الأحمر',
        en: 'Mannitol fermentation & Phenol Red pH indicator shift',
      },
    };
  }

  if (medium === 'macconkey') {
    return {
      moleculeName: {
        ar: 'لاكتوز (Lactose Disaccharide)',
        en: 'Lactose Disaccharide',
      },
      chemicalFormula: 'C₁₂H₂₂O₁₁',
      moleculeRole: {
        ar: 'تخمّر الإشريكية القولونية اللاكتوز عبر β-galactosidase فتنتج أحماضاً تلوّن المستعمرات بالوردي.',
        en: 'E. coli cleaves lactose via β-galactosidase to yield organic acids and pink Neutral Red colonies.',
      },
      sdf: SDF_LACTOSE,
      equationLatex:
        '\\begin{gathered}\\mathrm{C_{12}H_{22}O_{11}} + \\mathrm{H_2O} \\xrightarrow{\\beta\\text{-gal}} \\mathrm{C_6H_{12}O_6} + \\text{Acid}\\\\ \\mathrm{pH} < 6.8 \\;\\Rightarrow\\; \\text{Pink Colonies}\\end{gathered}',
      equationCaption: {
        ar: 'تفكيك اللاكتوز وتفعيل كاشف الأحمر المتعادل (Neutral Red)',
        en: 'Lactose hydrolysis & Neutral Red colorimetric shift',
      },
    };
  }

  if (medium === 'xld') {
    return {
      moleculeName: {
        ar: 'د-زايلوز (D-Xylose) وتفاعل H₂S',
        en: 'D-Xylose & Ferric Sulfide (H₂S)',
      },
      chemicalFormula: 'C₅H₁₀O₅ / FeS',
      moleculeRole: {
        ar: 'تنزع السالمونيلا كربوكسيل اللايسين لتعيد اللون للأحمر وترسّب كبريتيد الحديد الأسود (FeS) في مركز المستعمرة.',
        en: 'Salmonella decarboxylates lysine back to alkaline red and precipitates black FeS (H₂S) colony centers.',
      },
      sdf: SDF_XYLOSE,
      equationLatex:
        '\\begin{gathered}\\mathrm{S_2O_3^{2-}} \\xrightarrow{\\text{Salmonella}} \\mathrm{H_2S} \\xrightarrow{\\mathrm{Fe^{3+}}} \\mathrm{FeS}\\downarrow\\;(\\text{Black Center})\\\\ \\text{Lysine} \\xrightarrow{\\text{decarboxylase}} \\mathrm{pH}\\uparrow \\Rightarrow \\text{Red Margin}\\end{gathered}',
      equationCaption: {
        ar: 'آلية تمييز السالمونيلا بمركز أسود (H₂S) على آجار XLD وفق USP <62>',
        en: 'Salmonella red colony & black FeS (H₂S) differentiation on XLD (USP <62>)',
      },
    };
  }

  if (medium === 'cetrimide') {
    return {
      moleculeName: {
        ar: 'صبغة البيوسيانين (Pyocyanin)',
        en: 'Pyocyanin Phenazine Pigment',
      },
      chemicalFormula: 'C₁₃H₁₀N₂O',
      moleculeRole: {
        ar: 'يثبّط السيتريميد (0.03%) البكتيريا المنافسة بينما تحفّز أملاح MgCl₂ و K₂SO₄ إنتاج البيوسيانين الأزرق المخضر لـ P. aeruginosa.',
        en: 'Cetrimide (0.03%) inhibits competing flora while MgCl₂/K₂SO₄ induce blue-green pyocyanin in P. aeruginosa.',
      },
      sdf: SDF_PYOCYANIN,
      equationLatex:
        '\\begin{gathered}\\text{Cetrimide } (0.03\\%) \\;\\Rightarrow\\; \\text{Selective for } \\textit{P. aeruginosa}\\\\ \\text{MgCl}_2 + \\text{K}_2\\text{SO}_4 \\xrightarrow{\\textit{P. aeruginosa}} \\mathrm{C_{13}H_{10}N_2O}\\;(\\text{Blue-Green})\\end{gathered}',
      equationCaption: {
        ar: 'انتقائية السيتريميد وإنتاج صبغة البيوسيانين وفق USP <62> و EP 2.6.13',
        en: 'Cetrimide selectivity & pyocyanin synthesis per USP <62> / EP 2.6.13',
      },
    };
  }

  if (medium === 'sda') {
    return {
      moleculeName: {
        ar: 'دكستروز (D-Glucose / Dextrose)',
        en: 'D-Glucose (Dextrose 4%)',
      },
      chemicalFormula: 'C₆H₁₂O₆',
      moleculeRole: {
        ar: 'التركيز العالي للدكستروز (40 g/L) ودرجة الحموضة pH 5.6 يفضّلان نمو الفطريات ويثبطان البكتيريا.',
        en: 'High dextrose (40 g/L) at acidic pH 5.6 selectively favors fungal & yeast growth over bacteria.',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\begin{gathered}\\mathrm{pH} = 5.6 \\pm 0.2, \\quad T_{\\text{opt}} = 28^{\\circ}\\mathrm{C}\\\\ N(t) = N_0 \\cdot 2^{\\,t / g}\\end{gathered}',
      equationCaption: {
        ar: 'الوسط الحمضي وحركية النمو الفطري على Sabouraud Dextrose Agar',
        en: 'Acidic selectivity & fungal growth kinetics on SDA',
      },
    };
  }

  // Default (TSA & general microbiology)
  return {
    moleculeName: {
      ar: 'ألفا-د-غلوكوز (α-D-Glucose)',
      en: 'α-D-Glucose Nutrient',
    },
    chemicalFormula: 'C₆H₁₂O₆',
    moleculeRole: {
      ar: 'مصدر كربون وطاقة أساسي يدعم الانقسام الثنائي المتسارع للبكتيريا على وسط TSA.',
      en: 'Primary carbon & energy source supporting rapid binary fission of pure colonies on TSA.',
    },
    sdf: SDF_GLUCOSE,
    equationLatex:
      '\\begin{gathered}N(t) = N_0 \\cdot 2^{\\,t/g}\\\\ \\log_{10} N(t) = \\log_{10} N_0 + \\frac{t}{g}\\log_{10} 2\\end{gathered}',
    equationCaption: {
      ar: 'معادلة النمو الأسي البكتيري خلال الطور اللوغاريتمي (Log Phase)',
      en: 'Exponential bacterial growth kinetics during Log Phase',
    },
  };
}

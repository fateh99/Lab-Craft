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
        ar: 'الخطوة البطيئة تحدّد سرعة التفاعل (مرتبة ثانية كلية)، ويزيل S₂O₃²⁻ اليود فور تشكّله حتى يُستهلك كلياً فيظهر الوميض الأزرق-الأسود.',
        en: 'Rate-determining step is overall 2nd order (m=1, n=1); limiting S₂O₃²⁻ delays blue-black starch–triiodide formation until depletion.',
      },
      sdf: SDF_GLUCOSE,
      equationLatex:
        '\\begin{gathered}\\mathrm{Rate} = k(T)\\,[\\mathrm{I^-}]^1\\,[\\mathrm{S_2O_8^{2-}}]^1\\\\ \\ln k = -\\frac{E_a}{R}\\left(\\frac{1}{T}\\right) + \\ln A\\end{gathered}',
      equationCaption: {
        ar: 'قانون السرعة من الدرجة الثانية ومعادلة أرينيوس الخطية لاستخراج E_a',
        en: 'Second-order rate law & linearized Arrhenius equation for activation energy E_a',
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
        ar: 'تعتمد الإزاحة اللونية على مبدأ لو شاتيليه (ΔH > 0)، بينما يعتمد الفصل النوعي على شرط الترسيب Q > K_sp والتحكم بدرجة الحرارة وpH.',
        en: 'Cobalt color reversal demonstrates Le Chatelier stress (ΔH > 0); cation separation exploits Q > K_sp, hot-water solubility, and pH-driven complexation.',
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
        ar: 'في البرمنغنومترية يعمل MnO₄⁻ كاشفاً ذاتياً في وسط H₂SO₄ الحامضي (بنفسجي إلى عديم اللون)، بينما تعتمد اليودومترية على كاشف النشا قرب نهاية التفاعل لاقتناص I₂ المتبقي.',
        en: 'In permanganometry, MnO₄⁻ serves as its own self-indicator in acidic H₂SO₄ (purple to colorless); iodometry relies on late starch addition to detect residual I₂.',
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
        ar: 'التريبتوفان والإندول وراسب كبريتيد الحديد (\u2066FeS\u2069)',
        en: 'Indole (Tryptophan) & Ferric Sulfide (FeS) / TSI Sugars',
      },
      chemicalFormula: 'K/A · A/A · H₂S (FeS↓) · CO₂ / H₂',
      moleculeRole: {
        ar: 'تميّز سلسلة \u2066IMViC\u2069 (\u2066Indole / MR / VP / Citrate\u2069) مع وسط \u2066TSI\u2069 ثلاثي السكر أنماط تخمير الغلوكوز واللاكتوز والسكروز وإنتاج \u2066H₂S\u2069 والغاز في الأمعائيات.',
        en: 'The IMViC battery (Indole / MR / VP / Citrate) paired with Triple Sugar Iron (TSI) differentiates sugar fermentation, gas, and H₂S production in Enterobacteriaceae.',
      },
      sdf: SDF_LACTOSE,
      equationLatex:
        '\\begin{gathered}\\text{Tryptophan} \\xrightarrow{\\text{Tryptophanase}} \\text{Indole} \\xrightarrow{\\text{Kovac\'s}} \\text{Red Ring}\\\\ \\mathrm{S_2O_3^{2-}} \\xrightarrow{\\mathrm{H_2S}} \\mathrm{FeS}\\downarrow\\;(\\text{Black Butt})\\end{gathered}',
      equationCaption: {
        ar: 'تفاعل الإندول مع كاشف كوفاكس وترسّب \u2066FeS\u2069 الأسود في وسط \u2066TSI\u2069 وفق \u2066USP <62>\u2069 و\u2066ISO 21528\u2069',
        en: "Kovac's Indole ring reaction & black FeS precipitation on TSI agar per USP <62> / ISO 21528",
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

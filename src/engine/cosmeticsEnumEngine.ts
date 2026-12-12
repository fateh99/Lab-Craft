export type CosmCategoryId = 'category-1' | 'category-2';
export type CosmEnumSceneId = 'prep' | 'pour' | 'verdict';
export type CosmEnumScenarioId = 'clean-pass' | 'bacteria-fail' | 'yeast-mold-fail';
export type CosmEnumVerdictId = 'pass' | 'fail';

export type CosmPlateId = 'tsa-10-1' | 'tsa-10-2' | 'sda-10-1' | 'sda-10-2';
export type CosmMediumId = 'tsa' | 'sda';
export type CosmIncubatorChamberId = 'bacteria-32-5' | 'fungi-25';

export interface BilingualText {
  ar: string;
  en: string;
}

export interface CosmCategorySpec {
  id: CosmCategoryId;
  code: string;
  name: BilingualText;
  productName: BilingualText;
  shortTag: BilingualText;
  description: BilingualText;
  maxTotalCfuPerG: number;
  limitFormulaLabel: string;
  jarAccent: string;
}

export const COSMETIC_CATEGORIES: Record<CosmCategoryId, CosmCategorySpec> = {
  'category-1': {
    id: 'category-1',
    code: 'ISO 17516 · Category 1',
    name: {
      ar: 'الفئة 1 — محيط العين / الأطفال دون 3 سنوات (الأشد صرامة)',
      en: 'Category 1 — Eye Area / Children < 3 yrs (Strictest)',
    },
    productName: {
      ar: 'كريم محيط العين العلاجي',
      en: 'Eye Area Contour Cream',
    },
    shortTag: {
      ar: 'الفئة 1 (≤ 10² CFU/g)',
      en: 'Cat 1 (≤ 10² CFU/g)',
    },
    description: {
      ar: 'مستحضرات مخصّصة لمنطقة حول العينين أو الأغشية المخاطية أو الأطفال دون سن 3 سنوات — الحد الأقصى لمجموع الجراثيم الهوائية والخمائر والأعفان ≤ 1 × 10² CFU/g.',
      en: 'Products specifically intended for children under 3 years, the eye area, or mucous membranes — Total Aerobic Mesophilic Microorganisms (Bacteria + Yeast & Mold) ≤ 1 × 10² CFU/g.',
    },
    maxTotalCfuPerG: 100,
    limitFormulaLabel: '≤ 1 × 10² CFU/g (≤ 100)',
    jarAccent: '#0284C7',
  },
  'category-2': {
    id: 'category-2',
    code: 'ISO 17516 · Category 2',
    name: {
      ar: 'الفئة 2 — مستحضرات البشرة والشعر العامة',
      en: 'Category 2 — General Skin & Hair Products',
    },
    productName: {
      ar: 'لوشن مرطّب عام للبشرة',
      en: 'Hydrating Body Lotion',
    },
    shortTag: {
      ar: 'الفئة 2 (≤ 10³ CFU/g)',
      en: 'Cat 2 (≤ 10³ CFU/g)',
    },
    description: {
      ar: 'كريمات الترطيب العامة واللوشن والشامبو ومستحضرات التجميل الأخرى — الحد الأقصى لمجموع الجراثيم الهوائية والخمائر والأعفان ≤ 1 × 10³ CFU/g.',
      en: 'Other general skin and hair cosmetic products (body lotions, creams, shampoos) — Total Aerobic Mesophilic Microorganisms (Bacteria + Yeast & Mold) ≤ 1 × 10³ CFU/g.',
    },
    maxTotalCfuPerG: 1000,
    limitFormulaLabel: '≤ 1 × 10³ CFU/g (≤ 1,000)',
    jarAccent: '#0D9488',
  },
};

export interface CosmPlateMeta {
  id: CosmPlateId;
  medium: CosmMediumId;
  dilutionLabel: '10⁻¹' | '10⁻²';
  dilutionFactor: 0.1 | 0.01;
  shortLabel: string;
  standardCode: 'ISO 21149' | 'ISO 16212';
  targetChamber: CosmIncubatorChamberId;
  targetTempLabel: '32.5 °C' | '25 °C';
  incubationDuration: BilingualText;
  countableRange: string;
}

export const COSM_PLATE_ORDER: readonly CosmPlateId[] = [
  'tsa-10-1',
  'tsa-10-2',
  'sda-10-1',
  'sda-10-2',
] as const;

export const COSM_PLATE_META: Record<CosmPlateId, CosmPlateMeta> = {
  'tsa-10-1': {
    id: 'tsa-10-1',
    medium: 'tsa',
    dilutionLabel: '10⁻¹',
    dilutionFactor: 0.1,
    shortLabel: 'TSA 10⁻¹',
    standardCode: 'ISO 21149',
    targetChamber: 'bacteria-32-5',
    targetTempLabel: '32.5 °C',
    incubationDuration: { ar: '72 ساعة عند 32.5 °C', en: '72 h at 32.5 °C' },
    countableRange: '30–300 CFU',
  },
  'tsa-10-2': {
    id: 'tsa-10-2',
    medium: 'tsa',
    dilutionLabel: '10⁻²',
    dilutionFactor: 0.01,
    shortLabel: 'TSA 10⁻²',
    standardCode: 'ISO 21149',
    targetChamber: 'bacteria-32-5',
    targetTempLabel: '32.5 °C',
    incubationDuration: { ar: '72 ساعة عند 32.5 °C', en: '72 h at 32.5 °C' },
    countableRange: '30–300 CFU',
  },
  'sda-10-1': {
    id: 'sda-10-1',
    medium: 'sda',
    dilutionLabel: '10⁻¹',
    dilutionFactor: 0.1,
    shortLabel: 'SDA 10⁻¹',
    standardCode: 'ISO 16212',
    targetChamber: 'fungi-25',
    targetTempLabel: '25 °C',
    incubationDuration: { ar: '3–5 أيام عند 25 °C', en: '3–5 days at 25 °C' },
    countableRange: '15–150 CFU',
  },
  'sda-10-2': {
    id: 'sda-10-2',
    medium: 'sda',
    dilutionLabel: '10⁻²',
    dilutionFactor: 0.01,
    shortLabel: 'SDA 10⁻²',
    standardCode: 'ISO 16212',
    targetChamber: 'fungi-25',
    targetTempLabel: '25 °C',
    incubationDuration: { ar: '3–5 أيام عند 25 °C', en: '3–5 days at 25 °C' },
    countableRange: '15–150 CFU',
  },
};

export interface Iso17516LimitRow {
  category: BilingualText;
  totalLimit: string;
  specifiedPathogens: BilingualText;
}

export const ISO_17516_LIMITS_TABLE: readonly Iso17516LimitRow[] = [
  {
    category: {
      ar: 'الفئة 1 (محيط العين، الأغشية المخاطية، الأطفال < 3 سنوات)',
      en: 'Category 1 (Eye area, mucous membranes, children < 3 yrs)',
    },
    totalLimit: '≤ 1 × 10² CFU/g (≤ 100)',
    specifiedPathogens: {
      ar: 'غائبة في 1 g (P. aeruginosa, S. aureus, C. albicans, E. coli)',
      en: 'Absent in 1 g (P. aeruginosa, S. aureus, C. albicans, E. coli)',
    },
  },
  {
    category: {
      ar: 'الفئة 2 (سائر مستحضرات البشرة والشعر العامة)',
      en: 'Category 2 (Other general skin & hair cosmetics)',
    },
    totalLimit: '≤ 1 × 10³ CFU/g (≤ 1,000)',
    specifiedPathogens: {
      ar: 'غائبة في 1 g (P. aeruginosa, S. aureus, C. albicans, E. coli)',
      en: 'Absent in 1 g (P. aeruginosa, S. aureus, C. albicans, E. coli)',
    },
  },
] as const;

export type CosmColonyMorphology = 'bacteria-cream' | 'yeast-opaque' | 'mold-fuzzy';

export interface CosmColonyMarker {
  id: string;
  /** Normalized dish coordinates (-0.78..0.78) */
  nx: number;
  ny: number;
  radiusPx: number;
  morphology: CosmColonyMorphology;
}

export interface CosmPlateResult {
  plateId: CosmPlateId;
  count: number;
  tntc: boolean;
  usedForCalculation: boolean;
  colonies: CosmColonyMarker[];
}

export interface CosmCfuOption {
  id: string;
  label: string;
  numericValue: number;
}

export interface CosmEnumScenarioData {
  id: CosmEnumScenarioId;
  categoryId: CosmCategoryId;
  batchCode: string;
  label: BilingualText;
  plates: Record<CosmPlateId, CosmPlateResult>;
  tamcNumeric: number;
  tamcDisplay: string;
  tymcNumeric: number;
  tymcDisplay: string;
  totalNumeric: number;
  totalDisplay: string;
  expectedVerdict: CosmEnumVerdictId;
  tamcOptions: CosmCfuOption[];
  tymcOptions: CosmCfuOption[];
  microbiologyNote: BilingualText;
  qaConclusion: BilingualText;
}

/**
 * Official ISO 21149 / ISO 16212 pour-plate enumeration math:
 * N (CFU/g) = C / (V × d) where V = 1.0 mL and d = dilution factor (0.1 or 0.01).
 * When 0 colonies appear at 10⁻¹ (d = 0.1, V = 1.0 mL), the ISO report is "< 10 CFU/g" (numeric 0 for sum).
 */
export function calculatePlateCfuPerG(
  colonyCount: number,
  dilutionFactor: 0.1 | 0.01,
  volumeMl = 1.0
): { numericValue: number; display: string; belowDetectionLimit: boolean } {
  const safeCount = Math.max(0, Math.round(colonyCount));
  if (safeCount === 0 && dilutionFactor === 0.1 && volumeMl === 1.0) {
    return { numericValue: 0, display: '< 10 CFU/g', belowDetectionLimit: true };
  }
  const value = Math.round(safeCount / (volumeMl * dilutionFactor));
  return {
    numericValue: value,
    display: `${value.toLocaleString('en-US')} CFU/g`,
    belowDetectionLimit: false,
  };
}

export function evaluateIso17516Compliance(
  categoryId: CosmCategoryId,
  tamcNumeric: number,
  tymcNumeric: number
): { total: number; limit: number; verdict: CosmEnumVerdictId } {
  const limit = COSMETIC_CATEGORIES[categoryId].maxTotalCfuPerG;
  const total = Math.max(0, Math.round(tamcNumeric)) + Math.max(0, Math.round(tymcNumeric));
  return {
    total,
    limit,
    verdict: total <= limit ? 'pass' : 'fail',
  };
}

function generateDeterministicColonies(
  seed: number,
  count: number,
  tntc: boolean,
  medium: CosmMediumId
): CosmColonyMarker[] {
  const visualCount = tntc ? 64 : Math.min(count, 60);
  const out: CosmColonyMarker[] = [];
  let s = seed;
  const nextRand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  for (let i = 0; i < visualCount; i++) {
    // Golden-angle spiral distribution for realistic well-spaced countable colonies
    const angle = i * 2.399963 + nextRand() * 0.35;
    const rad = Math.sqrt((i + 0.5) / (visualCount + 0.5)) * 0.74;
    const nx = Math.cos(angle) * rad;
    const ny = Math.sin(angle) * rad;
    let morphology: CosmColonyMorphology = 'bacteria-cream';
    let radiusPx = 3.2 + nextRand() * 1.4;
    if (medium === 'sda') {
      const isMold = i % 4 === 0;
      morphology = isMold ? 'mold-fuzzy' : 'yeast-opaque';
      radiusPx = isMold ? 6.2 + nextRand() * 2.2 : 3.8 + nextRand() * 1.4;
    }
    out.push({
      id: `col-${seed}-${i}`,
      nx: Number(nx.toFixed(3)),
      ny: Number(ny.toFixed(3)),
      radiusPx: Number(radiusPx.toFixed(2)),
      morphology,
    });
  }
  return out;
}

export function buildCosmEnumScenario(
  categoryId: CosmCategoryId,
  scenarioId: CosmEnumScenarioId
): CosmEnumScenarioData {
  if (categoryId === 'category-1') {
    if (scenarioId === 'clean-pass') {
      const tsa1 = calculatePlateCfuPerG(2, 0.1);
      const sda1 = calculatePlateCfuPerG(0, 0.1);
      const comp = evaluateIso17516Compliance(categoryId, tsa1.numericValue, sda1.numericValue);
      return {
        id: scenarioId,
        categoryId,
        batchCode: 'COS-EYE-2601',
        label: {
          ar: 'دفعة كريم محيط عين نظيفة ومطابقة (PASS)',
          en: 'Clean Compliant Eye Cream Batch (PASS)',
        },
        plates: {
          'tsa-10-1': {
            plateId: 'tsa-10-1',
            count: 2,
            tntc: false,
            usedForCalculation: true,
            colonies: generateDeterministicColonies(101, 2, false, 'tsa'),
          },
          'tsa-10-2': {
            plateId: 'tsa-10-2',
            count: 0,
            tntc: false,
            usedForCalculation: false,
            colonies: [],
          },
          'sda-10-1': {
            plateId: 'sda-10-1',
            count: 0,
            tntc: false,
            usedForCalculation: true,
            colonies: [],
          },
          'sda-10-2': {
            plateId: 'sda-10-2',
            count: 0,
            tntc: false,
            usedForCalculation: false,
            colonies: [],
          },
        },
        tamcNumeric: tsa1.numericValue,
        tamcDisplay: tsa1.display,
        tymcNumeric: sda1.numericValue,
        tymcDisplay: sda1.display,
        totalNumeric: comp.total,
        totalDisplay: '20 CFU/g',
        expectedVerdict: comp.verdict,
        tamcOptions: [
          { id: 'lt10', label: '< 10 CFU/g', numericValue: 0 },
          { id: '20', label: '20 CFU/g', numericValue: 20 },
          { id: '200', label: '200 CFU/g', numericValue: 200 },
          { id: '480', label: '480 CFU/g', numericValue: 480 },
        ],
        tymcOptions: [
          { id: 'lt10', label: '< 10 CFU/g', numericValue: 0 },
          { id: '10', label: '10 CFU/g', numericValue: 10 },
          { id: '100', label: '100 CFU/g', numericValue: 100 },
          { id: '220', label: '220 CFU/g', numericValue: 220 },
        ],
        microbiologyNote: {
          ar: 'مستعمرتان بكتيريتان فقط على TSA 10⁻¹ (= 20 CFU/g) ولا نمو فطري على SDA + Chloramphenicol (< 10 CFU/g).',
          en: 'Only 2 bacterial colonies on TSA 10⁻¹ (20 CFU/g) and zero fungal growth on SDA + Chloramphenicol (< 10 CFU/g).',
        },
        qaConclusion: {
          ar: 'مجموع الكائنات الدقيقة الهوائية (20 CFU/g) أقل بكثير من الحد الصارم للفئة 1 (≤ 100 CFU/g) — الدفعة مطابقة لـ ISO 17516 وجاهزة للإفراج بعد تأكيد غياب الممرضات الأربع المحددة.',
          en: 'Total Aerobic Mesophilic Microorganisms (20 CFU/g) is well below the strict Category 1 limit (≤ 100 CFU/g) — compliant with ISO 17516 and cleared for release pending specified pathogen absence.',
        },
      };
    }

    if (scenarioId === 'bacteria-fail') {
      const tsa1 = calculatePlateCfuPerG(48, 0.1);
      const sda1 = calculatePlateCfuPerG(1, 0.1);
      const comp = evaluateIso17516Compliance(categoryId, tsa1.numericValue, sda1.numericValue);
      return {
        id: scenarioId,
        categoryId,
        batchCode: 'COS-EYE-2604',
        label: {
          ar: 'تلوث بكتيري يتجاوز حد الفئة 1 (ISO 21149 FAIL)',
          en: 'Bacterial Count Exceeds Category 1 Limit (ISO 21149 FAIL)',
        },
        plates: {
          'tsa-10-1': {
            plateId: 'tsa-10-1',
            count: 48,
            tntc: false,
            usedForCalculation: true,
            colonies: generateDeterministicColonies(202, 48, false, 'tsa'),
          },
          'tsa-10-2': {
            plateId: 'tsa-10-2',
            count: 5,
            tntc: false,
            usedForCalculation: false,
            colonies: generateDeterministicColonies(203, 5, false, 'tsa'),
          },
          'sda-10-1': {
            plateId: 'sda-10-1',
            count: 1,
            tntc: false,
            usedForCalculation: true,
            colonies: generateDeterministicColonies(204, 1, false, 'sda'),
          },
          'sda-10-2': {
            plateId: 'sda-10-2',
            count: 0,
            tntc: false,
            usedForCalculation: false,
            colonies: [],
          },
        },
        tamcNumeric: tsa1.numericValue,
        tamcDisplay: tsa1.display,
        tymcNumeric: sda1.numericValue,
        tymcDisplay: sda1.display,
        totalNumeric: comp.total,
        totalDisplay: '490 CFU/g',
        expectedVerdict: comp.verdict,
        tamcOptions: [
          { id: '48', label: '48 CFU/g', numericValue: 48 },
          { id: '480', label: '480 CFU/g', numericValue: 480 },
          { id: '500', label: '500 CFU/g', numericValue: 500 },
          { id: '4800', label: '4,800 CFU/g', numericValue: 4800 },
        ],
        tymcOptions: [
          { id: 'lt10', label: '< 10 CFU/g', numericValue: 0 },
          { id: '10', label: '10 CFU/g', numericValue: 10 },
          { id: '100', label: '100 CFU/g', numericValue: 100 },
          { id: '220', label: '220 CFU/g', numericValue: 220 },
        ],
        microbiologyNote: {
          ar: '48 مستعمرة بكتيرية على TSA 10⁻¹ (ضمن نطاق العد 30–300) = 480 CFU/g، ومستعمرة فطرية واحدة على SDA 10⁻¹ = 10 CFU/g.',
          en: '48 bacterial colonies on TSA 10⁻¹ (within ISO 21149 30–300 countable range) = 480 CFU/g, plus 1 colony on SDA 10⁻¹ = 10 CFU/g.',
        },
        qaConclusion: {
          ar: 'رفض الدفعة! المجموع 490 CFU/g يتجاوز الحد الصارم للفئة 1 (≤ 100 CFU/g) رغم أنه كان سيُقبل في الفئة 2 (≤ 1,000 CFU/g) — يجب إيقاف الدفعة والتحقيق في جودة المياه أو تعقيم خطوط التعبئة.',
          en: 'Batch Rejected! Total 490 CFU/g breaches the strict Category 1 limit (≤ 100 CFU/g) even though it would pass Category 2 (≤ 1,000 CFU/g) — quarantine batch and investigate purified water / filling sanitation.',
        },
      };
    }

    // Category 1 — yeast-mold-fail
    const tsa1 = calculatePlateCfuPerG(3, 0.1);
    const sda1 = calculatePlateCfuPerG(22, 0.1);
    const comp = evaluateIso17516Compliance(categoryId, tsa1.numericValue, sda1.numericValue);
    return {
      id: scenarioId,
      categoryId,
      batchCode: 'COS-EYE-2609',
      label: {
        ar: 'تلف فطري وخمائر على SDA يتجاوز حد الفئة 1 (ISO 16212 FAIL)',
        en: 'Yeast & Mold Spoilage on SDA Fails Category 1 (ISO 16212 FAIL)',
      },
      plates: {
        'tsa-10-1': {
          plateId: 'tsa-10-1',
          count: 3,
          tntc: false,
          usedForCalculation: true,
          colonies: generateDeterministicColonies(301, 3, false, 'tsa'),
        },
        'tsa-10-2': {
          plateId: 'tsa-10-2',
          count: 0,
          tntc: false,
          usedForCalculation: false,
          colonies: [],
        },
        'sda-10-1': {
          plateId: 'sda-10-1',
          count: 22,
          tntc: false,
          usedForCalculation: true,
          colonies: generateDeterministicColonies(302, 22, false, 'sda'),
        },
        'sda-10-2': {
          plateId: 'sda-10-2',
          count: 2,
          tntc: false,
          usedForCalculation: false,
          colonies: generateDeterministicColonies(303, 2, false, 'sda'),
        },
      },
      tamcNumeric: tsa1.numericValue,
      tamcDisplay: tsa1.display,
      tymcNumeric: sda1.numericValue,
      tymcDisplay: sda1.display,
      totalNumeric: comp.total,
      totalDisplay: '250 CFU/g',
      expectedVerdict: comp.verdict,
      tamcOptions: [
        { id: 'lt10', label: '< 10 CFU/g', numericValue: 0 },
        { id: '30', label: '30 CFU/g', numericValue: 30 },
        { id: '300', label: '300 CFU/g', numericValue: 300 },
        { id: '480', label: '480 CFU/g', numericValue: 480 },
      ],
      tymcOptions: [
        { id: '22', label: '22 CFU/g', numericValue: 22 },
        { id: '200', label: '200 CFU/g', numericValue: 200 },
        { id: '220', label: '220 CFU/g', numericValue: 220 },
        { id: '2200', label: '2,200 CFU/g', numericValue: 2200 },
      ],
      microbiologyNote: {
        ar: 'TSA يبدو منخفضاً (30 CFU/g)، لكن SDA + Chloramphenicol عند 25 °C كشف 22 مستعمرة خميرة وعفن خيطي (= 220 CFU/g).',
        en: 'TSA appears low (30 CFU/g), but SDA + Chloramphenicol at 25 °C uncovered 22 creamy yeast & fuzzy mold colonies (220 CFU/g).',
      },
      qaConclusion: {
        ar: 'رفض الدفعة! المجموع 250 CFU/g يتجاوز حد الفئة 1 (≤ 100 CFU/g). يوضح هذا الدور الحاسم لـ SDA + Chloramphenicol عند 25 °C في كشف التلوث الفطري الذي يفوته TSA.',
        en: 'Batch Rejected! Total 250 CFU/g exceeds the Category 1 limit (≤ 100 CFU/g), demonstrating why SDA + Chloramphenicol at 25 °C is essential to detect fungal spoilage missed on TSA.',
      },
    };
  }

  // ================= CATEGORY 2 (≤ 1,000 CFU/g) =================
  if (scenarioId === 'clean-pass') {
    const tsa1 = calculatePlateCfuPerG(14, 0.1);
    const sda1 = calculatePlateCfuPerG(3, 0.1);
    const comp = evaluateIso17516Compliance(categoryId, tsa1.numericValue, sda1.numericValue);
    return {
      id: scenarioId,
      categoryId,
      batchCode: 'COS-LOT-4102',
      label: {
        ar: 'دفعة لوشن مرطّب عام مطابقة للفئة 2 (PASS)',
        en: 'Compliant General Body Lotion Batch (PASS)',
      },
      plates: {
        'tsa-10-1': {
          plateId: 'tsa-10-1',
          count: 14,
          tntc: false,
          usedForCalculation: true,
          colonies: generateDeterministicColonies(401, 14, false, 'tsa'),
        },
        'tsa-10-2': {
          plateId: 'tsa-10-2',
          count: 1,
          tntc: false,
          usedForCalculation: false,
          colonies: generateDeterministicColonies(402, 1, false, 'tsa'),
        },
        'sda-10-1': {
          plateId: 'sda-10-1',
          count: 3,
          tntc: false,
          usedForCalculation: true,
          colonies: generateDeterministicColonies(403, 3, false, 'sda'),
        },
        'sda-10-2': {
          plateId: 'sda-10-2',
          count: 0,
          tntc: false,
          usedForCalculation: false,
          colonies: [],
        },
      },
      tamcNumeric: tsa1.numericValue,
      tamcDisplay: tsa1.display,
      tymcNumeric: sda1.numericValue,
      tymcDisplay: sda1.display,
      totalNumeric: comp.total,
      totalDisplay: '170 CFU/g',
      expectedVerdict: comp.verdict,
      tamcOptions: [
        { id: '14', label: '14 CFU/g', numericValue: 14 },
        { id: '140', label: '140 CFU/g', numericValue: 140 },
        { id: '1000', label: '1,000 CFU/g', numericValue: 1000 },
        { id: '1400', label: '1,400 CFU/g', numericValue: 1400 },
      ],
      tymcOptions: [
        { id: 'lt10', label: '< 10 CFU/g', numericValue: 0 },
        { id: '30', label: '30 CFU/g', numericValue: 30 },
        { id: '300', label: '300 CFU/g', numericValue: 300 },
        { id: '1200', label: '1,200 CFU/g', numericValue: 1200 },
      ],
      microbiologyNote: {
        ar: '14 مستعمرة على TSA 10⁻¹ (= 140 CFU/g) و 3 مستعمرات على SDA 10⁻¹ (= 30 CFU/g)؛ المجموع 170 CFU/g.',
        en: '14 colonies on TSA 10⁻¹ (140 CFU/g) and 3 colonies on SDA 10⁻¹ (30 CFU/g); total 170 CFU/g.',
      },
      qaConclusion: {
        ar: 'المجموع 170 CFU/g ضمن الحد المسموح للفئة 2 (≤ 1,000 CFU/g) — الدفعة مطابقة لـ ISO 17516 ومؤهلة للإفراج (لاحظ أنها كانت سترسب لو صُنّفت ضمن الفئة 1).',
        en: 'Total 170 CFU/g complies with the Category 2 limit (≤ 1,000 CFU/g) — batch released under ISO 17516 (note that this same count would fail Category 1!).',
      },
    };
  }

  if (scenarioId === 'bacteria-fail') {
    const tsa2 = calculatePlateCfuPerG(36, 0.01);
    const sda1 = calculatePlateCfuPerG(4, 0.1);
    const comp = evaluateIso17516Compliance(categoryId, tsa2.numericValue, sda1.numericValue);
    return {
      id: scenarioId,
      categoryId,
      batchCode: 'COS-LOT-4118',
      label: {
        ar: 'تلوث بكتيري مرتفع يتجاوز حد الفئة 2 (ISO 21149 FAIL)',
        en: 'High Bacterial Load Fails Category 2 (ISO 21149 FAIL)',
      },
      plates: {
        'tsa-10-1': {
          plateId: 'tsa-10-1',
          count: 350,
          tntc: true,
          usedForCalculation: false,
          colonies: generateDeterministicColonies(501, 350, true, 'tsa'),
        },
        'tsa-10-2': {
          plateId: 'tsa-10-2',
          count: 36,
          tntc: false,
          usedForCalculation: true,
          colonies: generateDeterministicColonies(502, 36, false, 'tsa'),
        },
        'sda-10-1': {
          plateId: 'sda-10-1',
          count: 4,
          tntc: false,
          usedForCalculation: true,
          colonies: generateDeterministicColonies(503, 4, false, 'sda'),
        },
        'sda-10-2': {
          plateId: 'sda-10-2',
          count: 0,
          tntc: false,
          usedForCalculation: false,
          colonies: [],
        },
      },
      tamcNumeric: tsa2.numericValue,
      tamcDisplay: tsa2.display,
      tymcNumeric: sda1.numericValue,
      tymcDisplay: sda1.display,
      totalNumeric: comp.total,
      totalDisplay: '3,640 CFU/g',
      expectedVerdict: comp.verdict,
      tamcOptions: [
        { id: '360', label: '360 CFU/g', numericValue: 360 },
        { id: '1800', label: '1,800 CFU/g', numericValue: 1800 },
        { id: '3600', label: '3,600 CFU/g', numericValue: 3600 },
        { id: '36000', label: '36,000 CFU/g', numericValue: 36000 },
      ],
      tymcOptions: [
        { id: 'lt10', label: '< 10 CFU/g', numericValue: 0 },
        { id: '40', label: '40 CFU/g', numericValue: 40 },
        { id: '400', label: '400 CFU/g', numericValue: 400 },
        { id: '2400', label: '2,400 CFU/g', numericValue: 2400 },
      ],
      microbiologyNote: {
        ar: 'TSA 10⁻¹ مزدحم (TNTC > 300)، لذا نعتمد طبق TSA 10⁻² (36 مستعمرة ضمن نطاق 30–300) = 3,600 CFU/g، مع 4 مستعمرات على SDA 10⁻¹ = 40 CFU/g.',
        en: 'TSA 10⁻¹ is TNTC (> 300), so ISO 21149 selects TSA 10⁻² (36 colonies within 30–300) = 3,600 CFU/g, plus 4 colonies on SDA 10⁻¹ = 40 CFU/g.',
      },
      qaConclusion: {
        ar: 'رفض الدفعة! المجموع 3,640 CFU/g يتجاوز حد الفئة 2 (≤ 1,000 CFU/g) — افتح تحقيق تلوث بكتيري وفحص كفاءة نظام الحفظ والمواد الخام المائية.',
        en: 'Batch Rejected! Total 3,640 CFU/g exceeds the Category 2 limit (≤ 1,000 CFU/g) — reject batch and investigate raw water bioburden and preservative efficacy.',
      },
    };
  }

  // Category 2 — yeast-mold-fail
  const tsa1 = calculatePlateCfuPerG(12, 0.1);
  const sda2 = calculatePlateCfuPerG(24, 0.01);
  const comp = evaluateIso17516Compliance(categoryId, tsa1.numericValue, sda2.numericValue);
  return {
    id: scenarioId,
    categoryId,
    batchCode: 'COS-LOT-4125',
    label: {
      ar: 'فساد خمائر وأعفان على SDA يتجاوز حد الفئة 2 (ISO 16212 FAIL)',
      en: 'Yeast & Mold Spoilage Exceeds Category 2 (ISO 16212 FAIL)',
    },
    plates: {
      'tsa-10-1': {
        plateId: 'tsa-10-1',
        count: 12,
        tntc: false,
        usedForCalculation: true,
        colonies: generateDeterministicColonies(601, 12, false, 'tsa'),
      },
      'tsa-10-2': {
        plateId: 'tsa-10-2',
        count: 1,
        tntc: false,
        usedForCalculation: false,
        colonies: generateDeterministicColonies(602, 1, false, 'tsa'),
      },
      'sda-10-1': {
        plateId: 'sda-10-1',
        count: 230,
        tntc: true,
        usedForCalculation: false,
        colonies: generateDeterministicColonies(603, 230, true, 'sda'),
      },
      'sda-10-2': {
        plateId: 'sda-10-2',
        count: 24,
        tntc: false,
        usedForCalculation: true,
        colonies: generateDeterministicColonies(604, 24, false, 'sda'),
      },
    },
    tamcNumeric: tsa1.numericValue,
    tamcDisplay: tsa1.display,
    tymcNumeric: sda2.numericValue,
    tymcDisplay: sda2.display,
    totalNumeric: comp.total,
    totalDisplay: '2,520 CFU/g',
    expectedVerdict: comp.verdict,
    tamcOptions: [
      { id: '12', label: '12 CFU/g', numericValue: 12 },
      { id: '120', label: '120 CFU/g', numericValue: 120 },
      { id: '1200', label: '1,200 CFU/g', numericValue: 1200 },
      { id: '2400', label: '2,400 CFU/g', numericValue: 2400 },
    ],
    tymcOptions: [
      { id: '240', label: '240 CFU/g', numericValue: 240 },
      { id: '1200', label: '1,200 CFU/g', numericValue: 1200 },
      { id: '2400', label: '2,400 CFU/g', numericValue: 2400 },
      { id: '24000', label: '24,000 CFU/g', numericValue: 24000 },
    ],
    microbiologyNote: {
      ar: 'نمو بكتيري منخفض على TSA (120 CFU/g)، بينما أظهر SDA 10⁻¹ ازدحاماً فطرياً (TNTC > 150) وأعطى SDA 10⁻² عدد 24 مستعمرة ضمن نطاق 15–150 (= 2,400 CFU/g).',
      en: 'Bacterial count on TSA is low (120 CFU/g), while SDA 10⁻¹ is TNTC (> 150) and SDA 10⁻² yields 24 colonies within ISO 16212 15–150 range (2,400 CFU/g).',
    },
    qaConclusion: {
      ar: 'رفض الدفعة! المجموع 2,520 CFU/g يتجاوز حد الفئة 2 (≤ 1,000 CFU/g) بسبب تلوث الخمائر والأعفان — يجب مراجعة مضادات الفطريات وجودة هواء التعبئة.',
      en: 'Batch Rejected! Total 2,520 CFU/g exceeds the Category 2 limit (≤ 1,000 CFU/g) due to fungal overgrowth — audit antifungal preservation and packaging air hygiene.',
    },
  };
}

export const ALL_COSM_ENUM_SCENARIOS: readonly CosmEnumScenarioId[] = [
  'clean-pass',
  'bacteria-fail',
  'yeast-mold-fail',
] as const;

// ============================================================================
// SCENE 1 STATE MACHINE — 1:10 Eugon LT 100 Neutralization & 10⁻² Dilution
// ============================================================================
export interface CosmScene1State {
  tube1OnBalance: boolean;
  balanceTared: boolean;
  weighedGrams: number; // target 1.00 g (±0.05 g)
  sampleWeighed: boolean;
  vortex1Pct: number; // 0..100 glass beads homogenization
  tube1Homogenized: boolean;
  pipetteHasTip: boolean;
  pipetteVolumeMl: number; // 0 or 1.0
  transferToTube2Done: boolean;
  tipEjectedAfterTransfer: boolean;
  vortex2Pct: number; // 0..100
  tube2Homogenized: boolean;
  completed: boolean;
}

export function createInitialCosmScene1State(): CosmScene1State {
  return {
    tube1OnBalance: false,
    balanceTared: false,
    weighedGrams: 0,
    sampleWeighed: false,
    vortex1Pct: 0,
    tube1Homogenized: false,
    pipetteHasTip: false,
    pipetteVolumeMl: 0,
    transferToTube2Done: false,
    tipEjectedAfterTransfer: false,
    vortex2Pct: 0,
    tube2Homogenized: false,
    completed: false,
  };
}

export function placeTube1OnBalance(state: CosmScene1State): CosmScene1State {
  if (state.tube1OnBalance || state.sampleWeighed) return state;
  return { ...state, tube1OnBalance: true, weighedGrams: 16.42 };
}

export function tareAnalyticalBalance(
  state: CosmScene1State
): { state: CosmScene1State; alert: 'place-tube-first' | 'ok' } {
  if (!state.tube1OnBalance) {
    return { state, alert: 'place-tube-first' };
  }
  return {
    state: { ...state, balanceTared: true, weighedGrams: 0.0 },
    alert: 'ok',
  };
}

export function dispenseCosmeticSample(
  state: CosmScene1State
): { state: CosmScene1State; alert: 'place-tube-first' | 'tare-first' | 'ok' } {
  if (!state.tube1OnBalance) return { state, alert: 'place-tube-first' };
  if (!state.balanceTared) return { state, alert: 'tare-first' };
  if (state.sampleWeighed) return { state, alert: 'ok' };
  return {
    state: {
      ...state,
      weighedGrams: 1.0,
      sampleWeighed: true,
    },
    alert: 'ok',
  };
}

export function vortexTube1GlassBeads(
  state: CosmScene1State,
  deltaPct: number
): { state: CosmScene1State; alert?: 'weigh-first' | 'done' } {
  if (!state.sampleWeighed) return { state, alert: 'weigh-first' };
  if (state.tube1Homogenized) return { state };
  const next = Math.min(100, Math.round(state.vortex1Pct + deltaPct));
  const done = next >= 100;
  return {
    state: {
      ...state,
      vortex1Pct: next,
      tube1Homogenized: done,
    },
    alert: done ? 'done' : undefined,
  };
}

export function attachScene1Tip(state: CosmScene1State): CosmScene1State {
  if (state.pipetteHasTip) return state;
  return { ...state, pipetteHasTip: true };
}

export function aspirateFromTube1(
  state: CosmScene1State
): { state: CosmScene1State; alert: 'homogenize-first' | 'tip-first' | 'ok' } {
  if (!state.tube1Homogenized) return { state, alert: 'homogenize-first' };
  if (!state.pipetteHasTip) return { state, alert: 'tip-first' };
  return {
    state: { ...state, pipetteVolumeMl: 1.0 },
    alert: 'ok',
  };
}

export function dispenseIntoTube2(
  state: CosmScene1State
): { state: CosmScene1State; alert: 'aspirate-first' | 'ok' } {
  if (state.pipetteVolumeMl < 1.0) return { state, alert: 'aspirate-first' };
  return {
    state: {
      ...state,
      pipetteVolumeMl: 0,
      transferToTube2Done: true,
    },
    alert: 'ok',
  };
}

export function ejectScene1Tip(state: CosmScene1State): CosmScene1State {
  if (!state.pipetteHasTip) return state;
  const ejectedAfter = state.transferToTube2Done ? true : state.tipEjectedAfterTransfer;
  return {
    ...state,
    pipetteHasTip: false,
    pipetteVolumeMl: 0,
    tipEjectedAfterTransfer: ejectedAfter,
    completed: ejectedAfter && state.tube2Homogenized,
  };
}

export function shakeTube2Dilution(
  state: CosmScene1State,
  deltaPct: number
): { state: CosmScene1State; alert?: 'transfer-first' | 'done' } {
  if (!state.transferToTube2Done) return { state, alert: 'transfer-first' };
  if (state.tube2Homogenized) return { state };
  const next = Math.min(100, Math.round(state.vortex2Pct + deltaPct));
  const done = next >= 100;
  return {
    state: {
      ...state,
      vortex2Pct: next,
      tube2Homogenized: done,
      completed: done && state.tipEjectedAfterTransfer,
    },
    alert: done ? 'done' : undefined,
  };
}

// ============================================================================
// SCENE 2 STATE MACHINE — 45 °C Pour-Plate, Figure-8 Swirl & Dual Incubation
// ============================================================================
export interface CosmScene2State {
  pipetteHasTip: boolean;
  pipetteTipForDilution: '10-1' | '10-2' | null;
  pipetteLoadedDilution: '10-1' | '10-2' | null;
  aliquotsAdded: Record<CosmPlateId, boolean>;
  waterBathTempC: number; // starts at 58 °C (Too Hot!) -> temper to 44–46 °C
  agarPoured: Record<CosmPlateId, boolean>;
  swirlPct: Record<CosmPlateId, number>;
  swirlDone: Record<CosmPlateId, boolean>;
  incubatedPlates: Record<CosmPlateId, boolean>;
  incubationPct: number; // 0..100
  incubationDone: boolean;
  thermalShockViolations: number;
  lidSplashViolations: number;
  tempSwapViolations: number;
  crossContamTipViolations: number;
  completed: boolean;
}

export function createInitialCosmScene2State(): CosmScene2State {
  return {
    pipetteHasTip: false,
    pipetteTipForDilution: null,
    pipetteLoadedDilution: null,
    aliquotsAdded: {
      'tsa-10-1': false,
      'tsa-10-2': false,
      'sda-10-1': false,
      'sda-10-2': false,
    },
    waterBathTempC: 58,
    agarPoured: {
      'tsa-10-1': false,
      'tsa-10-2': false,
      'sda-10-1': false,
      'sda-10-2': false,
    },
    swirlPct: {
      'tsa-10-1': 0,
      'tsa-10-2': 0,
      'sda-10-1': 0,
      'sda-10-2': 0,
    },
    swirlDone: {
      'tsa-10-1': false,
      'tsa-10-2': false,
      'sda-10-1': false,
      'sda-10-2': false,
    },
    incubatedPlates: {
      'tsa-10-1': false,
      'tsa-10-2': false,
      'sda-10-1': false,
      'sda-10-2': false,
    },
    incubationPct: 0,
    incubationDone: false,
    thermalShockViolations: 0,
    lidSplashViolations: 0,
    tempSwapViolations: 0,
    crossContamTipViolations: 0,
    completed: false,
  };
}

export function attachScene2Tip(state: CosmScene2State): CosmScene2State {
  if (state.pipetteHasTip) return state;
  return {
    ...state,
    pipetteHasTip: true,
    pipetteTipForDilution: null,
    pipetteLoadedDilution: null,
  };
}

export function ejectScene2Tip(state: CosmScene2State): CosmScene2State {
  return {
    ...state,
    pipetteHasTip: false,
    pipetteTipForDilution: null,
    pipetteLoadedDilution: null,
  };
}

export function aspirateScene2Aliquot(
  state: CosmScene2State,
  dilution: '10-1' | '10-2'
): { state: CosmScene2State; alert: 'tip-first' | 'change-tip-for-dilution' | 'ok' } {
  if (!state.pipetteHasTip) return { state, alert: 'tip-first' };
  if (state.pipetteTipForDilution && state.pipetteTipForDilution !== dilution) {
    return {
      state: {
        ...state,
        crossContamTipViolations: state.crossContamTipViolations + 1,
      },
      alert: 'change-tip-for-dilution',
    };
  }
  return {
    state: {
      ...state,
      pipetteTipForDilution: dilution,
      pipetteLoadedDilution: dilution,
    },
    alert: 'ok',
  };
}

export function dispenseScene2Aliquot(
  state: CosmScene2State,
  plateId: CosmPlateId
): { state: CosmScene2State; alert: 'aspirate-first' | 'wrong-dilution' | 'ok' } {
  if (!state.pipetteLoadedDilution) return { state, alert: 'aspirate-first' };
  const expectedDilution: '10-1' | '10-2' = plateId.endsWith('10-1') ? '10-1' : '10-2';
  if (state.pipetteLoadedDilution !== expectedDilution) {
    return { state, alert: 'wrong-dilution' };
  }
  return {
    state: {
      ...state,
      pipetteLoadedDilution: null,
      aliquotsAdded: {
        ...state.aliquotsAdded,
        [plateId]: true,
      },
    },
    alert: 'ok',
  };
}

export function setWaterBathTemperature(
  state: CosmScene2State,
  tempC: number
): CosmScene2State {
  const clamped = Math.max(42, Math.min(60, Math.round(tempC)));
  return { ...state, waterBathTempC: clamped };
}

export function isWaterBathSafeForPouring(tempC: number): boolean {
  return tempC >= 44 && tempC <= 46;
}

export function pourMoltenAgarToPlate(
  state: CosmScene2State,
  medium: CosmMediumId,
  plateId: CosmPlateId
): {
  state: CosmScene2State;
  alert: 'aliquot-first' | 'wrong-medium' | 'too-hot' | 'too-cold' | 'ok';
} {
  if (!state.aliquotsAdded[plateId]) return { state, alert: 'aliquot-first' };
  const targetMedium = COSM_PLATE_META[plateId].medium;
  if (medium !== targetMedium) return { state, alert: 'wrong-medium' };
  if (state.waterBathTempC > 48) {
    return {
      state: {
        ...state,
        thermalShockViolations: state.thermalShockViolations + 1,
      },
      alert: 'too-hot',
    };
  }
  if (state.waterBathTempC > 46) {
    return { state, alert: 'too-hot' };
  }
  if (state.waterBathTempC < 44) {
    return { state, alert: 'too-cold' };
  }
  if (state.agarPoured[plateId]) return { state, alert: 'ok' };
  return {
    state: {
      ...state,
      agarPoured: { ...state.agarPoured, [plateId]: true },
    },
    alert: 'ok',
  };
}

export function swirlPlateFigure8(
  state: CosmScene2State,
  plateId: CosmPlateId,
  deltaPct: number,
  speedPxPerFrame: number
): { state: CosmScene2State; alert?: 'pour-first' | 'splash-lid' | 'done' } {
  if (!state.agarPoured[plateId]) return { state, alert: 'pour-first' };
  if (state.swirlDone[plateId]) return { state };
  if (speedPxPerFrame > 46) {
    return {
      state: {
        ...state,
        lidSplashViolations: state.lidSplashViolations + 1,
      },
      alert: 'splash-lid',
    };
  }
  const next = Math.min(100, Math.round(state.swirlPct[plateId] + deltaPct));
  const done = next >= 100;
  return {
    state: {
      ...state,
      swirlPct: { ...state.swirlPct, [plateId]: next },
      swirlDone: { ...state.swirlDone, [plateId]: done },
    },
    alert: done ? 'done' : undefined,
  };
}

export function loadPlateIntoDualChamber(
  state: CosmScene2State,
  plateId: CosmPlateId,
  chamber: CosmIncubatorChamberId
): { state: CosmScene2State; alert: 'swirl-first' | 'wrong-temp-chamber' | 'ok' } {
  if (!state.swirlDone[plateId]) return { state, alert: 'swirl-first' };
  const expected = COSM_PLATE_META[plateId].targetChamber;
  if (chamber !== expected) {
    return {
      state: {
        ...state,
        tempSwapViolations: state.tempSwapViolations + 1,
      },
      alert: 'wrong-temp-chamber',
    };
  }
  return {
    state: {
      ...state,
      incubatedPlates: { ...state.incubatedPlates, [plateId]: true },
    },
    alert: 'ok',
  };
}

export function allFourPlatesIncubated(state: CosmScene2State): boolean {
  return COSM_PLATE_ORDER.every((id) => state.incubatedPlates[id]);
}

export function advanceCosmDualIncubation(
  state: CosmScene2State,
  deltaPct: number
): CosmScene2State {
  if (!allFourPlatesIncubated(state) || state.incubationDone) return state;
  const next = Math.min(100, Math.round(state.incubationPct + deltaPct));
  const done = next >= 100;
  return {
    ...state,
    incubationPct: next,
    incubationDone: done,
    completed: done,
  };
}

// ============================================================================
// FINAL ISO 21149 / 16212 / 17516 SCORING & DEBRIEF
// ============================================================================
export interface CosmEnumDeduction {
  code: string;
  penalty: number;
  label: BilingualText;
}

export interface CosmEnumDebriefResult {
  passed: boolean;
  score: number;
  xpEarned: number;
  tamcCorrect: boolean;
  tymcCorrect: boolean;
  verdictCorrect: boolean;
  deductions: CosmEnumDeduction[];
  headline: BilingualText;
  summary: BilingualText;
}

export function evaluateCosmeticsEnumFinal(params: {
  scenario: CosmEnumScenarioData;
  scene2: CosmScene2State;
  selectedTamc: number | null;
  selectedTymc: number | null;
  selectedVerdict: CosmEnumVerdictId | null;
}): CosmEnumDebriefResult {
  const { scenario, scene2, selectedTamc, selectedTymc, selectedVerdict } = params;
  let score = 100;
  const deductions: CosmEnumDeduction[] = [];

  const tamcCorrect = selectedTamc === scenario.tamcNumeric;
  if (!tamcCorrect) {
    score -= 22;
    deductions.push({
      code: 'wrong-tamc',
      penalty: 22,
      label: {
        ar: `حساب TAMC (ISO 21149) غير دقيق — القيمة الصحيحة ${scenario.tamcDisplay}.`,
        en: `Inaccurate TAMC (ISO 21149) calculation — expected ${scenario.tamcDisplay}.`,
      },
    });
  }

  const tymcCorrect = selectedTymc === scenario.tymcNumeric;
  if (!tymcCorrect) {
    score -= 22;
    deductions.push({
      code: 'wrong-tymc',
      penalty: 22,
      label: {
        ar: `حساب TYMC (ISO 16212) غير دقيق — القيمة الصحيحة ${scenario.tymcDisplay}.`,
        en: `Inaccurate TYMC (ISO 16212) calculation — expected ${scenario.tymcDisplay}.`,
      },
    });
  }

  const verdictCorrect = selectedVerdict === scenario.expectedVerdict;
  if (!verdictCorrect) {
    score -= 32;
    deductions.push({
      code: 'wrong-verdict',
      penalty: 32,
      label: {
        ar: 'قرار الإفراج وفق حدود ISO 17516 لا يطابق مجموع الكائنات الدقيقة (TAMC + TYMC) وحد الفئة المختارة.',
        en: 'ISO 17516 batch decision does not match Total Microorganisms (TAMC + TYMC) vs. the selected category limit.',
      },
    });
  }

  if (scene2.thermalShockViolations > 0) {
    const pen = Math.min(10, scene2.thermalShockViolations * 5);
    score -= pen;
    deductions.push({
      code: 'thermal-shock',
      penalty: pen,
      label: {
        ar: `محاولة صب الآغار بدرجة حرارة > 48 °C مما يسبب صدمة حرارية تقتل الميكروبات (${scene2.thermalShockViolations}×).`,
        en: `Attempted to pour molten agar > 48 °C risking thermal shock to microbes (${scene2.thermalShockViolations}×).`,
      },
    });
  }

  if (scene2.lidSplashViolations > 0) {
    const pen = Math.min(8, scene2.lidSplashViolations * 4);
    score -= pen;
    deductions.push({
      code: 'lid-splash',
      penalty: pen,
      label: {
        ar: `رجّ الطبق بعنف أدى لتطاير الآغار المصهور على الغطاء (${scene2.lidSplashViolations}×).`,
        en: `Aggressive plate swirling splashed molten agar onto the Petri dish lid (${scene2.lidSplashViolations}×).`,
      },
    });
  }

  if (scene2.tempSwapViolations > 0) {
    const pen = Math.min(8, scene2.tempSwapViolations * 4);
    score -= pen;
    deductions.push({
      code: 'temp-swap',
      penalty: pen,
      label: {
        ar: `تبديل حرارة حضانة ISO 21149 (32.5 °C) و ISO 16212 (25 °C) (${scene2.tempSwapViolations}×).`,
        en: `Swapped ISO 21149 (32.5 °C) and ISO 16212 (25 °C) incubator chambers (${scene2.tempSwapViolations}×).`,
      },
    });
  }

  if (scene2.crossContamTipViolations > 0) {
    const pen = Math.min(6, scene2.crossContamTipViolations * 3);
    score -= pen;
    deductions.push({
      code: 'tip-cross-contam',
      penalty: pen,
      label: {
        ar: `إعادة استخدام نفس طرف الماصة بين تخفيفي 10⁻¹ و 10⁻² (${scene2.crossContamTipViolations}×).`,
        en: `Reused the same pipette tip across 10⁻¹ and 10⁻² dilutions (${scene2.crossContamTipViolations}×).`,
      },
    });
  }

  score = Math.max(0, Math.min(100, score));
  const passed = verdictCorrect && score >= 70;

  return {
    passed,
    score,
    xpEarned: passed ? 620 : 0,
    tamcCorrect,
    tymcCorrect,
    verdictCorrect,
    deductions,
    headline: passed
      ? {
          ar: 'تقرير العدّ الميكروبي معتمد (ISO 17516)',
          en: 'Cosmetics Enumeration Approved (ISO 17516)',
        }
      : {
          ar: 'يحتاج حساب CFU/g وقرار ISO 17516 للمراجعة',
          en: 'CFU/g Math & ISO 17516 Verdict Need Review',
        },
    summary: scenario.qaConclusion,
  };
}

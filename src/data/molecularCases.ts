import type { LocalizedText } from '../types/lab';

export type MolecularCaseId = 'down-tsh' | 'cml-hbsag' | 'healthy-control';

export type VacutainerTubeType = 'sst-yellow' | 'heparin-green' | 'edta-purple';

export type LabQualityVerdictId =
  | 'valid-positive'
  | 'valid-negative'
  | 'invalid-qc-repeat'
  | 'reject-preanalytical-redraw';

export type ClinicalDecisionId =
  | 'endo-genetic-counseling'
  | 'hepatology-prophylaxis-pre-tki'
  | 'reassure-archive-normal'
  | 'start-tki-immediately'
  | 'dismiss-no-followup';

export interface TubeMetadata {
  id: VacutainerTubeType;
  capHex: string;
  capHighlightHex: string;
  capLabel: string;
  additive: LocalizedText;
  shortName: LocalizedText;
  primaryUse: LocalizedText;
  correctForElisa: boolean;
}

export const VACUTAINER_TUBES: Record<VacutainerTubeType, TubeMetadata> = {
  'sst-yellow': {
    id: 'sst-yellow',
    capHex: '#EAB308',
    capHighlightHex: '#FEF08A',
    capLabel: 'SST',
    additive: {
      ar: 'منشّط تجلّط وجل فاصل للمصل (SST)',
      en: 'Clot activator & serum separator gel (SST)',
    },
    shortName: { ar: 'أصفر SST', en: 'Yellow SST' },
    primaryUse: {
      ar: 'مصل نظيف لمقايسات المناعة وELISA',
      en: 'Clean serum for immunoassays & ELISA',
    },
    correctForElisa: true,
  },
  'heparin-green': {
    id: 'heparin-green',
    capHex: '#16A34A',
    capHighlightHex: '#BBF7D0',
    capLabel: 'HEP',
    additive: {
      ar: 'هيبارين الصوديوم (Sodium Heparin)',
      en: 'Sodium Heparin anticoagulant',
    },
    shortName: { ar: 'أخضر Heparin', en: 'Green Heparin' },
    primaryUse: {
      ar: 'زراعة الكروموسومات الحية (Karyotyping)',
      en: 'Live lymphocyte culture (Karyotyping)',
    },
    correctForElisa: false,
  },
  'edta-purple': {
    id: 'edta-purple',
    capHex: '#7C3AED',
    capHighlightHex: '#DDD6FE',
    capLabel: 'EDTA',
    additive: {
      ar: 'حمض EDTA الكيلاتيني (مضاد تجلّط)',
      en: 'K₂-EDTA chelating anticoagulant',
    },
    shortName: { ar: 'بنفسجي EDTA', en: 'Purple EDTA' },
    primaryUse: {
      ar: 'استخلاص DNA وتفاعل PCR',
      en: 'DNA extraction & PCR amplification',
    },
    correctForElisa: false,
  },
};

export const VACUTAINER_ORDER: readonly VacutainerTubeType[] = [
  'sst-yellow',
  'heparin-green',
  'edta-purple',
];

export interface DecisionOption<T extends string> {
  id: T;
  label: LocalizedText;
  description: LocalizedText;
}

export const LAB_VERDICT_OPTIONS: readonly DecisionOption<LabQualityVerdictId>[] = [
  {
    id: 'valid-positive',
    label: {
      ar: 'نتيجة صالحة — إيجابي / مرتفع',
      en: 'Valid QC — Positive / Elevated',
    },
    description: {
      ar: 'المصل سليم، ضابط NC/PC ضمن الحدود، و S/CO ≥ 1.0',
      en: 'Clean serum, NC/PC within limits, and S/CO ≥ 1.0',
    },
  },
  {
    id: 'valid-negative',
    label: {
      ar: 'نتيجة صالحة — سلبي / طبيعي',
      en: 'Valid QC — Negative / Normal',
    },
    description: {
      ar: 'المصل سليم، ضابط NC/PC ضمن الحدود، و S/CO < 1.0',
      en: 'Clean serum, NC/PC within limits, and S/CO < 1.0',
    },
  },
  {
    id: 'invalid-qc-repeat',
    label: {
      ar: 'فشل ضبط الجودة (QC) — يُعاد التحليل',
      en: 'Invalid QC Run — Repeat Assay',
    },
    description: {
      ar: 'تلوّث NC أو غسيل غير مكتمل أو غياب محلول الإيقاف',
      en: 'Contaminated NC, incomplete wash, or missing Stop solution',
    },
  },
  {
    id: 'reject-preanalytical-redraw',
    label: {
      ar: 'رفض العينة قبل التحليل — إعادة سحب الدم',
      en: 'Pre-Analytical Rejection — Redraw Blood',
    },
    description: {
      ar: 'انحلال دموي واضح أو استخدام أنبوب غير مناسب للمصل',
      en: 'Visible hemolysis or wrong anticoagulant tube used',
    },
  },
];

export const CLINICAL_DECISION_OPTIONS: readonly DecisionOption<ClinicalDecisionId>[] = [
  {
    id: 'endo-genetic-counseling',
    label: {
      ar: 'إحالة عاجلة لطب الغدد الصماء للأطفال + استشارة وراثية',
      en: 'Urgent Pediatric Endocrinology + Genetic Counseling',
    },
    description: {
      ar: 'لإدارة قصور الغدة الدرقية الخلقي وتخطيط متابعة Karyotype',
      en: 'Manage suspected hypothyroidism & plan Karyotype follow-up',
    },
  },
  {
    id: 'hepatology-prophylaxis-pre-tki',
    label: {
      ar: 'إدارة مشتركة مع طب الكبد ووقاية مضادة للفيروس قبل TKI',
      en: 'Hepatology Co-Management & Antiviral Prophylaxis Pre-TKI',
    },
    description: {
      ar: 'منع تنشيط التهاب الكبد B عند بدء علاج Imatinib',
      en: 'Prevent HBV reactivation before initiating Imatinib',
    },
  },
  {
    id: 'reassure-archive-normal',
    label: {
      ar: 'طمأنة المريض وأرشفة تقرير الفحص الطبيعي',
      en: 'Reassure Patient & Archive Normal Screening Report',
    },
    description: {
      ar: 'النتيجة سلبية ضمن النطاق المرجعي دون حاجة لعلاج',
      en: 'Negative screening within reference limits; no therapy needed',
    },
  },
  {
    id: 'start-tki-immediately',
    label: {
      ar: 'بدء علاج TKI (Imatinib) فوراً دون وقاية كبدية',
      en: 'Start TKI (Imatinib) Immediately Without Prophylaxis',
    },
    description: {
      ar: 'تجاهل خطر إعادة تنشيط فيروس التهاب الكبد B',
      en: 'Ignores HBV reactivation risk under immunosuppression',
    },
  },
  {
    id: 'dismiss-no-followup',
    label: {
      ar: 'رفض الفحص وإنهاء المتابعة دون إحالة سريرية',
      en: 'Dismiss Results & Discharge Without Follow-Up',
    },
    description: {
      ar: 'تأخير التشخيص أو العلاج الحرج للمريض',
      en: 'Delays critical diagnosis or therapeutic intervention',
    },
  },
];

export interface MolecularCaseElisaSpec {
  targetCode: 'TSH' | 'HBsAg';
  targetLabel: LocalizedText;
  assayType: LocalizedText;
  unit: string;
  cutoffOd: number;
  cutoffDisplay: string;
  referenceRange: LocalizedText;
  ncBaselineOd: number;
  pcBaselineOd: number;
  blankBaselineOd: number;
  cleanPatientOd: number;
  cleanPatientOdDuplicateOffset: number;
  cleanNumericValue?: number; // e.g., 14.8 mIU/L for TSH
  cleanExpectedVerdict: 'valid-positive' | 'valid-negative';
  correctClinicalAction: ClinicalDecisionId;
  positiveWhenAboveCutoff: boolean;
}

export interface MolecularClinicalCase {
  id: MolecularCaseId;
  order: number;
  patientName: LocalizedText;
  patientAge: LocalizedText;
  mrn: string;
  barcodeValue: string;
  clinicalSummary: LocalizedText;
  keyClues: LocalizedText[];
  tubeJourney: {
    elisa: VacutainerTubeType;
    pcr: VacutainerTubeType;
    karyotype: VacutainerTubeType;
  };
  elisa: MolecularCaseElisaSpec;
  futurePathway: {
    pcrTarget: LocalizedText;
    karyotypeFormula: string;
    karyotypeSummary: LocalizedText;
  };
  pcr: MolecularCasePcrSpec;
  karyotype: MolecularCaseKaryotypeSpec;
}

export type KaryotypeGroupId = 'A' | 'B' | 'C1' | 'C2' | 'D' | 'E' | 'F' | 'G';

export type KaryotypeMorphology = 'metacentric' | 'submetacentric' | 'acrocentric';

export type ChromosomeKind =
  | '1' | '2' | '3'
  | '4' | '5'
  | '6' | '7' | '8' | '9' | 'der9'
  | '10' | '11' | '12'
  | '13' | '14' | '15'
  | '16' | '17' | '18'
  | '19' | '20'
  | '21' | '22' | 'der22'
  | 'X' | 'Y';

export type IscnFormulaOptionId =
  | '46,XY'
  | '46,XX'
  | '47,XX,+21'
  | '46,XY,t(9;22)(q34;q11.2)'
  | '45,X'
  | 'unreadable';

export type KaryotypeLabVerdictId =
  | 'approve-normal'
  | 'approve-abnormal'
  | 'reject-redraw-heparin';

export type KaryotypeClinicalDecisionId =
  | 'down-counseling-endo'
  | 'cml-hematology-tki-hep'
  | 'normal-reassure-archive'
  | 'defer-redraw-or-reharvest';

export interface KaryotypeGroupSpec {
  id: KaryotypeGroupId;
  label: string;
  shortRange: string;
  pairs: readonly string[]; // e.g., ['1','2','3'], ['21','22','Sex']
}

export const KARYOTYPE_GROUPS: readonly KaryotypeGroupSpec[] = [
  { id: 'A', label: 'A', shortRange: '1–3', pairs: ['1', '2', '3'] },
  { id: 'B', label: 'B', shortRange: '4–5', pairs: ['4', '5'] },
  { id: 'C1', label: 'C1', shortRange: '6–9', pairs: ['6', '7', '8', '9'] },
  { id: 'C2', label: 'C2', shortRange: '10–12', pairs: ['10', '11', '12'] },
  { id: 'D', label: 'D', shortRange: '13–15', pairs: ['13', '14', '15'] },
  { id: 'E', label: 'E', shortRange: '16–18', pairs: ['16', '17', '18'] },
  { id: 'F', label: 'F', shortRange: '19–20', pairs: ['19', '20'] },
  { id: 'G', label: 'G+Sex', shortRange: '21–22, XY', pairs: ['21', '22', 'Sex'] },
];

export interface ChromosomeVisualSpec {
  kind: ChromosomeKind;
  displayLabel: string;
  group: KaryotypeGroupId;
  expectedPairKey: string; // '1'..'22' | 'Sex'
  morphology: KaryotypeMorphology;
  heightPx: number; // Authentic relative height at 1× scale
  centromereRatio: number; // 0..1 fraction from top (p-arm ratio)
  satellites?: boolean;
  /** Dark G-band stripe positions along [0..1] total height */
  bands: readonly { start: number; end: number; density: number }[];
  /** Optional grafted pale distal segment for der(9) Philadelphia translocation */
  distalGraft?: { start: number; end: number; color: string };
}

export const CHROMOSOME_SPECS: Record<ChromosomeKind, ChromosomeVisualSpec> = {
  '1': { kind: '1', displayLabel: '1', group: 'A', expectedPairKey: '1', morphology: 'metacentric', heightPx: 66, centromereRatio: 0.48, bands: [{ start: 0.08, end: 0.17, density: 0.85 }, { start: 0.28, end: 0.36, density: 0.7 }, { start: 0.54, end: 0.64, density: 0.9 }, { start: 0.76, end: 0.86, density: 0.75 }] },
  '2': { kind: '2', displayLabel: '2', group: 'A', expectedPairKey: '2', morphology: 'submetacentric', heightPx: 63, centromereRatio: 0.39, bands: [{ start: 0.10, end: 0.18, density: 0.75 }, { start: 0.26, end: 0.33, density: 0.65 }, { start: 0.46, end: 0.56, density: 0.85 }, { start: 0.68, end: 0.78, density: 0.8 }, { start: 0.86, end: 0.93, density: 0.6 }] },
  '3': { kind: '3', displayLabel: '3', group: 'A', expectedPairKey: '3', morphology: 'metacentric', heightPx: 58, centromereRatio: 0.47, bands: [{ start: 0.14, end: 0.25, density: 0.9 }, { start: 0.35, end: 0.41, density: 0.55 }, { start: 0.56, end: 0.67, density: 0.85 }, { start: 0.78, end: 0.88, density: 0.7 }] },
  '4': { kind: '4', displayLabel: '4', group: 'B', expectedPairKey: '4', morphology: 'submetacentric', heightPx: 56, centromereRatio: 0.28, bands: [{ start: 0.08, end: 0.16, density: 0.85 }, { start: 0.36, end: 0.49, density: 0.9 }, { start: 0.62, end: 0.73, density: 0.8 }, { start: 0.82, end: 0.92, density: 0.65 }] },
  '5': { kind: '5', displayLabel: '5', group: 'B', expectedPairKey: '5', morphology: 'submetacentric', heightPx: 54, centromereRatio: 0.27, bands: [{ start: 0.09, end: 0.18, density: 0.7 }, { start: 0.34, end: 0.42, density: 0.85 }, { start: 0.55, end: 0.68, density: 0.9 }, { start: 0.79, end: 0.88, density: 0.7 }] },
  '6': { kind: '6', displayLabel: '6', group: 'C1', expectedPairKey: '6', morphology: 'submetacentric', heightPx: 51, centromereRatio: 0.36, bands: [{ start: 0.08, end: 0.18, density: 0.85 }, { start: 0.42, end: 0.53, density: 0.75 }, { start: 0.64, end: 0.77, density: 0.9 }] },
  '7': { kind: '7', displayLabel: '7', group: 'C1', expectedPairKey: '7', morphology: 'submetacentric', heightPx: 49, centromereRatio: 0.38, bands: [{ start: 0.10, end: 0.20, density: 0.75 }, { start: 0.46, end: 0.59, density: 0.88 }, { start: 0.72, end: 0.84, density: 0.85 }] },
  '8': { kind: '8', displayLabel: '8', group: 'C1', expectedPairKey: '8', morphology: 'submetacentric', heightPx: 47, centromereRatio: 0.34, bands: [{ start: 0.08, end: 0.19, density: 0.8 }, { start: 0.44, end: 0.55, density: 0.85 }, { start: 0.69, end: 0.81, density: 0.7 }] },
  '9': { kind: '9', displayLabel: '9', group: 'C1', expectedPairKey: '9', morphology: 'submetacentric', heightPx: 46, centromereRatio: 0.35, bands: [{ start: 0.09, end: 0.19, density: 0.75 }, { start: 0.37, end: 0.50, density: 0.95 }, { start: 0.66, end: 0.76, density: 0.82 }, { start: 0.84, end: 0.92, density: 0.65 }] },
  der9: { kind: 'der9', displayLabel: 'der(9)', group: 'C1', expectedPairKey: '9', morphology: 'submetacentric', heightPx: 54, centromereRatio: 0.30, bands: [{ start: 0.07, end: 0.16, density: 0.75 }, { start: 0.31, end: 0.42, density: 0.95 }, { start: 0.55, end: 0.64, density: 0.82 }, { start: 0.72, end: 0.79, density: 0.62 }], distalGraft: { start: 0.82, end: 0.98, color: '#FEF08A' } },
  '10': { kind: '10', displayLabel: '10', group: 'C2', expectedPairKey: '10', morphology: 'submetacentric', heightPx: 45, centromereRatio: 0.32, bands: [{ start: 0.11, end: 0.21, density: 0.82 }, { start: 0.45, end: 0.56, density: 0.88 }, { start: 0.70, end: 0.82, density: 0.78 }] },
  '11': { kind: '11', displayLabel: '11', group: 'C2', expectedPairKey: '11', morphology: 'submetacentric', heightPx: 44, centromereRatio: 0.39, bands: [{ start: 0.10, end: 0.22, density: 0.7 }, { start: 0.49, end: 0.64, density: 0.92 }, { start: 0.77, end: 0.88, density: 0.65 }] },
  '12': { kind: '12', displayLabel: '12', group: 'C2', expectedPairKey: '12', morphology: 'submetacentric', heightPx: 43, centromereRatio: 0.28, bands: [{ start: 0.08, end: 0.16, density: 0.78 }, { start: 0.38, end: 0.50, density: 0.9 }, { start: 0.63, end: 0.74, density: 0.84 }, { start: 0.83, end: 0.91, density: 0.6 }] },
  '13': { kind: '13', displayLabel: '13', group: 'D', expectedPairKey: '13', morphology: 'acrocentric', heightPx: 41, centromereRatio: 0.18, satellites: true, bands: [{ start: 0.28, end: 0.43, density: 0.88 }, { start: 0.55, end: 0.70, density: 0.92 }, { start: 0.80, end: 0.91, density: 0.72 }] },
  '14': { kind: '14', displayLabel: '14', group: 'D', expectedPairKey: '14', morphology: 'acrocentric', heightPx: 39, centromereRatio: 0.18, satellites: true, bands: [{ start: 0.32, end: 0.48, density: 0.86 }, { start: 0.66, end: 0.81, density: 0.88 }] },
  '15': { kind: '15', displayLabel: '15', group: 'D', expectedPairKey: '15', morphology: 'acrocentric', heightPx: 38, centromereRatio: 0.19, satellites: true, bands: [{ start: 0.26, end: 0.39, density: 0.75 }, { start: 0.52, end: 0.68, density: 0.9 }, { start: 0.79, end: 0.89, density: 0.7 }] },
  '16': { kind: '16', displayLabel: '16', group: 'E', expectedPairKey: '16', morphology: 'metacentric', heightPx: 36, centromereRatio: 0.42, bands: [{ start: 0.12, end: 0.24, density: 0.82 }, { start: 0.47, end: 0.64, density: 0.95 }, { start: 0.76, end: 0.88, density: 0.7 }] },
  '17': { kind: '17', displayLabel: '17', group: 'E', expectedPairKey: '17', morphology: 'submetacentric', heightPx: 35, centromereRatio: 0.32, bands: [{ start: 0.10, end: 0.20, density: 0.75 }, { start: 0.46, end: 0.58, density: 0.82 }, { start: 0.72, end: 0.85, density: 0.88 }] },
  '18': { kind: '18', displayLabel: '18', group: 'E', expectedPairKey: '18', morphology: 'submetacentric', heightPx: 34, centromereRatio: 0.29, bands: [{ start: 0.11, end: 0.20, density: 0.65 }, { start: 0.38, end: 0.56, density: 0.92 }, { start: 0.72, end: 0.88, density: 0.9 }] },
  '19': { kind: '19', displayLabel: '19', group: 'F', expectedPairKey: '19', morphology: 'metacentric', heightPx: 30, centromereRatio: 0.46, bands: [{ start: 0.16, end: 0.28, density: 0.55 }, { start: 0.49, end: 0.62, density: 0.72 }, { start: 0.74, end: 0.85, density: 0.62 }] },
  '20': { kind: '20', displayLabel: '20', group: 'F', expectedPairKey: '20', morphology: 'metacentric', heightPx: 29, centromereRatio: 0.44, bands: [{ start: 0.14, end: 0.29, density: 0.8 }, { start: 0.58, end: 0.74, density: 0.82 }] },
  '21': { kind: '21', displayLabel: '21', group: 'G', expectedPairKey: '21', morphology: 'acrocentric', heightPx: 25, centromereRatio: 0.22, satellites: true, bands: [{ start: 0.34, end: 0.56, density: 0.92 }, { start: 0.70, end: 0.86, density: 0.75 }] },
  '22': { kind: '22', displayLabel: '22', group: 'G', expectedPairKey: '22', morphology: 'acrocentric', heightPx: 27, centromereRatio: 0.21, satellites: true, bands: [{ start: 0.36, end: 0.54, density: 0.85 }, { start: 0.68, end: 0.85, density: 0.88 }] },
  der22: { kind: 'der22', displayLabel: 'Ph', group: 'G', expectedPairKey: '22', morphology: 'acrocentric', heightPx: 18, centromereRatio: 0.28, satellites: true, bands: [{ start: 0.40, end: 0.68, density: 0.94 }] },
  X: { kind: 'X', displayLabel: 'X', group: 'G', expectedPairKey: 'Sex', morphology: 'submetacentric', heightPx: 49, centromereRatio: 0.38, bands: [{ start: 0.12, end: 0.26, density: 0.88 }, { start: 0.48, end: 0.61, density: 0.85 }, { start: 0.73, end: 0.88, density: 0.9 }] },
  Y: { kind: 'Y', displayLabel: 'Y', group: 'G', expectedPairKey: 'Sex', morphology: 'acrocentric', heightPx: 26, centromereRatio: 0.24, satellites: false, bands: [{ start: 0.50, end: 0.92, density: 0.96 }] },
};

export const ISCN_FORMULA_OPTIONS: readonly {
  id: IscnFormulaOptionId;
  label: LocalizedText;
}[] = [
  { id: '46,XY', label: { ar: '46,XY (ذكر طبيعي)', en: '46,XY (Normal Male)' } },
  { id: '46,XX', label: { ar: '46,XX (أنثى طبيعية)', en: '46,XX (Normal Female)' } },
  { id: '47,XX,+21', label: { ar: '47,XX,+21 (تثلث صبغي 21)', en: '47,XX,+21 (Trisomy 21 Female)' } },
  { id: '46,XY,t(9;22)(q34;q11.2)', label: { ar: '46,XY,t(9;22)(q34;q11.2) (صبغي فيلادلفيا Ph)', en: '46,XY,t(9;22)(q34;q11.2) (Philadelphia Ph)' } },
  { id: '45,X', label: { ar: '45,X (متلازمة تيرنر)', en: '45,X (Turner Syndrome)' } },
  { id: 'unreadable', label: { ar: 'تعذّرت القراءة بسبب عينة غير صالحة', en: 'Unreadable — Invalid Specimen / Spread' } },
];

export const KARYOTYPE_LAB_VERDICT_OPTIONS: readonly DecisionOption<KaryotypeLabVerdictId>[] = [
  {
    id: 'approve-normal',
    label: {
      ar: 'اعتماد مخطط صبغي طبيعي (46 صبغياً متماثلاً)',
      en: 'Approve Normal Karyotype (46 Symmetric Chromosomes)',
    },
    description: {
      ar: 'انتشار واضح، أزواج جسمية متناظرة، وزوج جنسي سليم',
      en: 'Crisp spread, symmetric autosomal pairs, normal sex pair',
    },
  },
  {
    id: 'approve-abnormal',
    label: {
      ar: 'اعتماد خلل صبغي (تثلث / انتقال متبادل)',
      en: 'Approve Chromosomal Abnormality (Trisomy / Translocation)',
    },
    description: {
      ar: 'وجود نسخة إضافية +21 أو انتقال فيلادلفيا t(9;22)',
      en: 'Extra +21 copy or reciprocal Philadelphia t(9;22) detected',
    },
  },
  {
    id: 'reject-redraw-heparin',
    label: {
      ar: 'رفض العينة / إعادة السحب بأنبوب Heparin أو إعادة الحصاد',
      en: 'Reject Specimen / Redraw Green Heparin or Re-Harvest',
    },
    description: {
      ar: 'أنبوب خاطئ (0 أطوار)، أو غياب Colcemid/KCl/Giemsa، أو إسقاط منخفض',
      en: 'Wrong tube (0 metaphases), skipped Colcemid/KCl/Giemsa, or low drop',
    },
  },
];

export const KARYOTYPE_CLINICAL_DECISION_OPTIONS: readonly DecisionOption<KaryotypeClinicalDecisionId>[] = [
  {
    id: 'down-counseling-endo',
    label: {
      ar: 'تأكيد التثلث الصبغي 21 — استشارة وراثية ومتابعة TSH لدى الغدد الصماء للأطفال',
      en: 'Confirm Trisomy 21 (47,XX,+21) — Genetic Counseling & Pediatric Endocrinology TSH Care',
    },
    description: {
      ar: 'ربط النتيجة الصبغية بقصور الغدة الدرقية المكتشف عبر ELISA',
      en: 'Integrate karyotype with elevated TSH screening result',
    },
  },
  {
    id: 'cml-hematology-tki-hep',
    label: {
      ar: 'تأكيد صبغي فيلادلفيا t(9;22) (CML) — إحالة لأمراض الدم لـ TKI بالتنسيق مع الكبد (HBsAg+)',
      en: 'Confirm Ph t(9;22) (CML) — Hematology TKI Therapy Coordinated with Hepatology (HBsAg+)',
    },
    description: {
      ar: 'حماية الكبد قبل مثبطات التيروزين كيناز',
      en: 'Protect against HBV reactivation prior to TKI start',
    },
  },
  {
    id: 'normal-reassure-archive',
    label: {
      ar: 'مخطط ذكري طبيعي (46,XY) — طمأنة المريض وأرشفة التقرير',
      en: 'Normal Male Karyotype (46,XY) — Reassure Patient & Archive Report',
    },
    description: {
      ar: 'لا يوجد خلل عددي أو بنيوي صبغي',
      en: 'No numerical or structural chromosomal abnormality',
    },
  },
  {
    id: 'defer-redraw-or-reharvest',
    label: {
      ar: 'تأجيل التشخيص وطلب عينة جديدة بأنبوب Heparin أو إعادة الحصاد المخبري',
      en: 'Defer Diagnosis & Request Fresh Green Heparin Draw or Re-Harvest',
    },
    description: {
      ar: 'منع إصدار قرار علاجي بناءً على شريحة غير صالحة',
      en: 'Prevent clinical decisions from invalid cytogenetic spreads',
    },
  },
];

export interface MolecularCaseKaryotypeSpec {
  shortLabel: LocalizedText;
  iscnFormula: Exclude<IscnFormulaOptionId, 'unreadable'>;
  chromosomeCount: 46 | 47;
  sexChromosomes: ['X', 'X'] | ['X', 'Y'];
  extraChromosomes: ChromosomeKind[];
  hasPhiladelphiaTranslocation: boolean;
  metaphaseCells: number;
  totalCellsCounted: number;
  expectedVerdict: 'approve-normal' | 'approve-abnormal';
  correctClinicalAction: KaryotypeClinicalDecisionId;
  summary: LocalizedText;
}

export type PcrLabVerdictId =
  | 'approve-positive'
  | 'approve-negative'
  | 'reject-rerun';

export type PcrClinicalDecisionId =
  | 'cml-hematology-tki'
  | 'trisomy21-karyotype-endo'
  | 'negative-reassure-archive'
  | 'defer-redraw-or-repeat';

export interface MolecularCasePcrSpec {
  targetCode: 'BCR-ABL1' | 'D21S11';
  assayTitle: LocalizedText;
  shortLabel: LocalizedText;
  internalControlName: string;
  internalControlBp: number;
  targetBandBp: number; // Primary pathogenic band (385 for BCR-ABL1, 360 for D21S11)
  cleanPatientBandsBp: number[];
  pcBandsBp: number[];
  expectedVerdict: 'approve-positive' | 'approve-negative';
  correctClinicalAction: PcrClinicalDecisionId;
  bandSummary: LocalizedText;
}

export const PCR_LAB_VERDICT_OPTIONS: readonly DecisionOption<PcrLabVerdictId>[] = [
  {
    id: 'approve-positive',
    label: {
      ar: 'اعتماد النتيجة (إيجابي — وجود الطفرة / التثلث)',
      en: 'Approve Result (Positive — Pathogenic Target Detected)',
    },
    description: {
      ar: 'الشاهد الداخلي سليم، NTC فارغ، والـ Ladder وPC واضحان',
      en: 'Internal control intact, NTC clean, Ladder & PC valid',
    },
  },
  {
    id: 'approve-negative',
    label: {
      ar: 'اعتماد النتيجة (سلبي — شاهد داخلي سليم فقط)',
      en: 'Approve Result (Negative — Internal Control Only)',
    },
    description: {
      ar: 'ظهور الشاهد الداخلي 250 bp دون الحزمة المرضية، مع NTC فارغ',
      en: 'Internal control present without target band; NTC clean',
    },
  },
  {
    id: 'reject-rerun',
    label: {
      ar: 'رفض التشغيل / إعادة السحب أو الفحص (عينة أو تشغيل غير صالح)',
      en: 'Reject Run / Redraw or Repeat PCR (Invalid Sample or Run)',
    },
    description: {
      ar: 'تلوّث NTC أو تثبيط Heparin أو أنبوب SST أو خطأ حرارة أو عكس أقطاب',
      en: 'NTC contamination, Heparin/SST failure, bad annealing, or reversed poles',
    },
  },
];

export const PCR_CLINICAL_DECISION_OPTIONS: readonly DecisionOption<PcrClinicalDecisionId>[] = [
  {
    id: 'cml-hematology-tki',
    label: {
      ar: 'إحالة لأمراض الدم وتأكيد صبغي فيلادلفيا للعلاج بـ TKI',
      en: 'Refer to Hematology & Confirm Ph t(9;22) for TKI Therapy',
    },
    description: {
      ar: 'تطابق BCR-ABL1 الإيجابي مع المخطط الصبغي t(9;22) وبدء العلاج المستهدف',
      en: 'Correlate BCR-ABL1+ with Karyotype t(9;22) and initiate targeted TKI',
    },
  },
  {
    id: 'trisomy21-karyotype-endo',
    label: {
      ar: 'تأكيد التثلث الصبغي 21 بالمخطط الصبغي ومتابعة الغدة الدرقية',
      en: 'Confirm Trisomy 21 by Karyotype (47,XX,+21) & Endocrine Care',
    },
    description: {
      ar: 'النمط الثلاثي الأليلات لـ D21S11 يتطلب تأكيداً كاملاً بالكروموسومات',
      en: 'Tri-allelic D21S11 requires full metaphase karyotype & TSH follow-up',
    },
  },
  {
    id: 'defer-redraw-or-repeat',
    label: {
      ar: 'تأجيل التقرير الطبي وإعادة السحب بأنبوب EDTA أو إعادة الـ PCR',
      en: 'Defer Medical Report & Redraw EDTA Tube or Repeat PCR',
    },
    description: {
      ar: 'لا يجوز إصدار تشخيص سريري من عينة فاشلة أو تشغيل ملوّث',
      en: 'Never issue a clinical diagnosis from a failed or contaminated run',
    },
  },
  {
    id: 'negative-reassure-archive',
    label: {
      ar: 'طمأنة المريض وأرشفة التقرير الجزيئي السليم',
      en: 'Reassure Patient & Archive Normal Molecular Report',
    },
    description: {
      ar: 'غياب انتقال BCR-ABL1 مع شاهد داخلي ABL1 طبيعي',
      en: 'Negative BCR-ABL1 screen with intact ABL1 internal control',
    },
  },
];

export const DNA_LADDER_BP: readonly number[] = [
  100, 200, 250, 300, 400, 500, 750, 1000,
];

export const MOLECULAR_CASES: Record<MolecularCaseId, MolecularClinicalCase> = {
  'down-tsh': {
    id: 'down-tsh',
    order: 1,
    patientName: { ar: 'ليان', en: 'Layan' },
    patientAge: { ar: '4 أشهر', en: '4 mo' },
    mrn: 'LC-20418',
    barcodeValue: 'LC20418-SST-TSH',
    clinicalSummary: {
      ar: 'رضيعة بعمر 4 أشهر تُظهر ارتخاءً عضلياً وملامح وجهية مميزة، أُحيلت لفحص هرمون TSH تمهيداً لمسار التنميط النووي.',
      en: '4-month-old infant with hypotonia and characteristic facial features, referred for quantitative TSH screening ahead of cytogenetics.',
    },
    keyClues: [
      { ar: 'ارتخاء عضلي ملحوظ (Hypotonia)', en: 'Notable hypotonia' },
      { ar: 'اشتباه سريري بمتلازمة داون (تثلّث الصبغي 21)', en: 'Clinical suspicion of Trisomy 21' },
      { ar: 'فحص إلزامي لقصور الغدة الدرقية الخلقي', en: 'Mandatory screen for congenital hypothyroidism' },
    ],
    tubeJourney: {
      elisa: 'sst-yellow',
      pcr: 'edta-purple',
      karyotype: 'heparin-green',
    },
    elisa: {
      targetCode: 'TSH',
      targetLabel: {
        ar: 'الهرمون المحفّز للدرقية (TSH)',
        en: 'Thyroid-Stimulating Hormone (TSH)',
      },
      assayType: {
        ar: 'مقايسة ELISA كمية بالمصل',
        en: 'Quantitative Serum Sandwich ELISA',
      },
      unit: 'mIU/L',
      cutoffOd: 0.45,
      cutoffDisplay: 'Cutoff = 5.0 mIU/L (OD₄₅₀ = 0.45)',
      referenceRange: {
        ar: 'الطبيعي: 0.5 – 5.0 mIU/L',
        en: 'Normal: 0.5 – 5.0 mIU/L',
      },
      ncBaselineOd: 0.06,
      pcBaselineOd: 1.88,
      blankBaselineOd: 0.04,
      cleanPatientOd: 1.62,
      cleanPatientOdDuplicateOffset: 0.02,
      cleanNumericValue: 14.8,
      cleanExpectedVerdict: 'valid-positive',
      correctClinicalAction: 'endo-genetic-counseling',
      positiveWhenAboveCutoff: true,
    },
    futurePathway: {
      pcrTarget: {
        ar: 'واسمات التثلّث الصبغي (STR21) عبر EDTA',
        en: 'Trisomy 21 STR markers via EDTA',
      },
      karyotypeFormula: '47,XX,+21',
      karyotypeSummary: {
        ar: 'فحص كروموسومات الدم المهيّبرن في المرحلة 4',
        en: 'Heparinized lymphocyte karyotyping in Batch 4',
      },
    },
    pcr: {
      targetCode: 'D21S11',
      assayTitle: {
        ar: 'تفاعل STR متعدد المواقع للصبغي 21 (D21S11)',
        en: 'Chromosome 21 STR Multiplex PCR (D21S11)',
      },
      shortLabel: { ar: 'داون (D21S11)', en: 'Down (D21S11)' },
      internalControlName: 'GAPDH',
      internalControlBp: 180,
      targetBandBp: 360,
      cleanPatientBandsBp: [180, 260, 310, 360],
      pcBandsBp: [180, 260, 310, 360],
      expectedVerdict: 'approve-positive',
      correctClinicalAction: 'trisomy21-karyotype-endo',
      bandSummary: {
        ar: 'GAPDH (180 bp) + 3 أليلات (260، 310، 360 bp) = تثلث صبغي 21',
        en: 'GAPDH (180 bp) + tri-allelic peak (260, 310, 360 bp) = Trisomy 21',
      },
    },
    karyotype: {
      shortLabel: { ar: 'داون (47,XX,+21)', en: 'Down (47,XX,+21)' },
      iscnFormula: '47,XX,+21',
      chromosomeCount: 47,
      sexChromosomes: ['X', 'X'],
      extraChromosomes: ['21'],
      hasPhiladelphiaTranslocation: false,
      metaphaseCells: 8,
      totalCellsCounted: 200,
      expectedVerdict: 'approve-abnormal',
      correctClinicalAction: 'down-counseling-endo',
      summary: {
        ar: '47 صبغياً — ثلاث نسخ من الصبغي 21 في المجموعة G مع صبغيي X.',
        en: '47 chromosomes — extra third copy of chromosome 21 in Group G (XX).',
      },
    },
  },
  'cml-hbsag': {
    id: 'cml-hbsag',
    order: 2,
    patientName: { ar: 'كريم', en: 'Karim' },
    patientAge: { ar: '44 سنة', en: '44 yr' },
    mrn: 'LC-20892',
    barcodeValue: 'LC20892-SST-HBS',
    clinicalSummary: {
      ar: 'مريض بإجهاد وتضخّم طحال وارتفاع كريات بيضاء (88,000/µL) واشتباه CML؛ يُشترط فحص HBsAg قبل بدء مثبطات التيروزين كيناز.',
      en: 'Adult presenting with fatigue, splenomegaly, and WBC 88,000/µL (suspected CML); mandatory HBsAg screening required pre-TKI therapy.',
    },
    keyClues: [
      { ar: 'WBC 88,000/µL وتضخّم طحال', en: 'WBC 88,000/µL & splenomegaly' },
      { ar: 'اشتباه CML (انتقال t(9;22) / BCR-ABL1)', en: 'Suspected CML (t(9;22) / BCR-ABL1)' },
      { ar: 'فحص HBsAg إلزامي قبل علاج TKI', en: 'Mandatory pre-TKI HBsAg screening' },
    ],
    tubeJourney: {
      elisa: 'sst-yellow',
      pcr: 'edta-purple',
      karyotype: 'heparin-green',
    },
    elisa: {
      targetCode: 'HBsAg',
      targetLabel: {
        ar: 'المستضد السطحي لفيروس التهاب الكبد B (HBsAg)',
        en: 'Hepatitis B Surface Antigen (HBsAg)',
      },
      assayType: {
        ar: 'فحص ELISA نوعي قبل TKI',
        en: 'Pre-TKI Qualitative Serum ELISA',
      },
      unit: 'S/CO',
      cutoffOd: 0.35,
      cutoffDisplay: 'Cutoff = 0.35 (S/CO ≥ 1.0 = Positive)',
      referenceRange: {
        ar: 'سلبي: S/CO < 1.0',
        en: 'Negative: S/CO < 1.0',
      },
      ncBaselineOd: 0.05,
      pcBaselineOd: 1.94,
      blankBaselineOd: 0.04,
      cleanPatientOd: 1.85,
      cleanPatientOdDuplicateOffset: -0.02,
      cleanExpectedVerdict: 'valid-positive',
      correctClinicalAction: 'hepatology-prophylaxis-pre-tki',
      positiveWhenAboveCutoff: true,
    },
    futurePathway: {
      pcrTarget: {
        ar: 'جين الاندماج BCR-ABL1 عبر RT-PCR',
        en: 'BCR-ABL1 fusion transcript via RT-PCR',
      },
      karyotypeFormula: '46,XY,t(9;22)(q34;q11)',
      karyotypeSummary: {
        ar: 'صبغي فيلادلفيا في المرحلة 4',
        en: 'Philadelphia chromosome confirmation in Batch 4',
      },
    },
    pcr: {
      targetCode: 'BCR-ABL1',
      assayTitle: {
        ar: 'تفاعل RT-PCR لجين الاندماج BCR-ABL1 (p210)',
        en: 'BCR-ABL1 Fusion RT-PCR Assay (p210)',
      },
      shortLabel: { ar: 'CML (BCR-ABL1)', en: 'CML (BCR-ABL1)' },
      internalControlName: 'ABL1',
      internalControlBp: 250,
      targetBandBp: 385,
      cleanPatientBandsBp: [250, 385],
      pcBandsBp: [250, 385],
      expectedVerdict: 'approve-positive',
      correctClinicalAction: 'cml-hematology-tki',
      bandSummary: {
        ar: 'ABL1 (250 bp) + BCR-ABL1 (385 bp) = إيجابي للاندماج',
        en: 'ABL1 (250 bp) + BCR-ABL1 (385 bp) = Positive fusion',
      },
    },
    karyotype: {
      shortLabel: { ar: 'CML t(9;22)', en: 'CML t(9;22)' },
      iscnFormula: '46,XY,t(9;22)(q34;q11.2)',
      chromosomeCount: 46,
      sexChromosomes: ['X', 'Y'],
      extraChromosomes: [],
      hasPhiladelphiaTranslocation: true,
      metaphaseCells: 9,
      totalCellsCounted: 200,
      expectedVerdict: 'approve-abnormal',
      correctClinicalAction: 'cml-hematology-tki-hep',
      summary: {
        ar: '46 صبغياً — انتقال متبادل متوازن t(9;22): صبغي der(9) متطاول وصبغي فيلادلفيا der(22) [Ph] قصير.',
        en: '46 chromosomes — balanced reciprocal t(9;22): elongated der(9) and shortened Philadelphia der(22) [Ph].',
      },
    },
  },
  'healthy-control': {
    id: 'healthy-control',
    order: 3,
    patientName: { ar: 'سامي', en: 'Sami' },
    patientAge: { ar: '31 سنة', en: '31 yr' },
    mrn: 'LC-21105',
    barcodeValue: 'LC21105-SST-SCR',
    clinicalSummary: {
      ar: 'مراجع بالغ يخضع لفحص دوري وقائي لـ HBsAg ضمن ملف السلامة الطبية، دون أعراض سريرية أو تاريخ أمراض كبدية.',
      en: 'Healthy adult undergoing routine screening for HBsAg with no clinical symptoms or history of hepatic disease.',
    },
    keyClues: [
      { ar: 'فحص وقائي روتيني بدون أعراض', en: 'Routine asymptomatic preventive screening' },
      { ar: 'وظائف كبد وتعداد دم ضمن الطبيعي', en: 'Normal baseline CBC & liver profile' },
      { ar: 'المطلوب التحقق من النتيجة السلبية بدقة', en: 'Verify negative screening result & QC' },
    ],
    tubeJourney: {
      elisa: 'sst-yellow',
      pcr: 'edta-purple',
      karyotype: 'heparin-green',
    },
    elisa: {
      targetCode: 'HBsAg',
      targetLabel: {
        ar: 'المستضد السطحي لفيروس التهاب الكبد B (HBsAg)',
        en: 'Hepatitis B Surface Antigen (HBsAg)',
      },
      assayType: {
        ar: 'فحص ELISA نوعي للمسح الدوري',
        en: 'Routine Screening Serum ELISA',
      },
      unit: 'S/CO',
      cutoffOd: 0.35,
      cutoffDisplay: 'Cutoff = 0.35 (S/CO ≥ 1.0 = Positive)',
      referenceRange: {
        ar: 'سلبي: S/CO < 1.0',
        en: 'Negative: S/CO < 1.0',
      },
      ncBaselineOd: 0.05,
      pcBaselineOd: 1.92,
      blankBaselineOd: 0.04,
      cleanPatientOd: 0.08,
      cleanPatientOdDuplicateOffset: 0.0,
      cleanExpectedVerdict: 'valid-negative',
      correctClinicalAction: 'reassure-archive-normal',
      positiveWhenAboveCutoff: true,
    },
    futurePathway: {
      pcrTarget: {
        ar: 'غير مطلوب — فحص روتيني سليم',
        en: 'Not indicated — healthy control',
      },
      karyotypeFormula: '46,XY',
      karyotypeSummary: {
        ar: 'تنميط نووي طبيعي للذكور',
        en: 'Normal male karyotype reference',
      },
    },
    pcr: {
      targetCode: 'BCR-ABL1',
      assayTitle: {
        ar: 'فحص مسح جين الاندماج BCR-ABL1',
        en: 'BCR-ABL1 Fusion Screening Assay',
      },
      shortLabel: { ar: 'سليم (BCR-ABL1)', en: 'Control (BCR-ABL1)' },
      internalControlName: 'ABL1',
      internalControlBp: 250,
      targetBandBp: 250,
      cleanPatientBandsBp: [250],
      pcBandsBp: [250, 385],
      expectedVerdict: 'approve-negative',
      correctClinicalAction: 'negative-reassure-archive',
      bandSummary: {
        ar: 'ABL1 (250 bp) فقط دون حزمة 385 bp = سلبي سليم',
        en: 'ABL1 (250 bp) only, no 385 bp band = Negative',
      },
    },
    karyotype: {
      shortLabel: { ar: 'سليم (46,XY)', en: 'Control (46,XY)' },
      iscnFormula: '46,XY',
      chromosomeCount: 46,
      sexChromosomes: ['X', 'Y'],
      extraChromosomes: [],
      hasPhiladelphiaTranslocation: false,
      metaphaseCells: 7,
      totalCellsCounted: 200,
      expectedVerdict: 'approve-normal',
      correctClinicalAction: 'normal-reassure-archive',
      summary: {
        ar: '46 صبغياً طبيعياً — جميع الأزواج الجسمية متناظرة مع XY.',
        en: '46 normal chromosomes — all autosomal pairs symmetric with XY.',
      },
    },
  },
};

export const TRAINING_CASE_IDS: readonly MolecularCaseId[] = ['down-tsh', 'cml-hbsag'];
export const PCR_TRAINING_CASE_IDS: readonly MolecularCaseId[] = ['cml-hbsag', 'down-tsh'];
export const KARYOTYPE_TRAINING_CASE_IDS: readonly MolecularCaseId[] = ['down-tsh', 'cml-hbsag'];
export const EXAM_CASE_POOL: readonly MolecularCaseId[] = [
  'down-tsh',
  'cml-hbsag',
  'healthy-control',
];

export function selectExamCaseId(rng: () => number = Math.random): MolecularCaseId {
  const idx = Math.min(EXAM_CASE_POOL.length - 1, Math.max(0, Math.floor(rng() * EXAM_CASE_POOL.length)));
  return EXAM_CASE_POOL[idx];
}

export function getMolecularCase(id: MolecularCaseId): MolecularClinicalCase {
  return MOLECULAR_CASES[id];
}

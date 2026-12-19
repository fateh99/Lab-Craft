import type { LocalizedText } from './lab';

export const ALL_LAB_IDS = [
  'micro-isolation-identification',
  'micro-gram-stain',
  'chem-hplc-paracetamol-assay',
  'chem-mobile-phase-prep',
  'pcr-gel-electrophoresis',
  'usp-dissolution-paddle',
  'acid-base-titration',
  'pharma-hplc-assay',
  'sandwich-elisa',
  'bio-mitosis-microscopy',
  'uv-vis-calibration-curve',
  'lal-gel-clot',
  'sterility-membrane-filtration',
  'water-membrane-filtration',
  'physics-uv-vis-optics',
  'troubleshoot-hplc-gc',
  'instrument-pcr-cycler',
  'rapid-biochem-id',
  'food-plate-count',
  'kirby-bauer-ast',
  'usp81-well-diffusion',
  'imvic-tsi-id',
  'ziehl-neelsen-afb',
  'growth-promotion-test',
  'antimicrobial-effectiveness-test',
  'mpn-coliform-detection',
  'surface-hygiene-swabbing',
  'salmonella-detection',
  'urine-culture-cled',
  'mic-broth-microdilution',
  'cosmetics-iso11930-challenge',
  'cleanroom-em-usp1116',
  'cosmetics-iso21149-enumeration',
  'bod5-water-demand',
  'disinfectant-efficacy-en1276',
  'legionella-iso11731',
  'standard-solution-dilution',
  'calorimetry-thermochemistry',
  'iodine-clock-kinetics',
  'equilibrium-ksp-qualitative',
  'redox-titration',
] as const;

export type LabId = (typeof ALL_LAB_IDS)[number];

export type LabRunMode = 'guided' | 'realistic';

/** Standardized user-facing dual-mode union across LabCraft. */
export type LabMode = 'training' | 'exam';

/**
 * Labs whose physics/evaluation engines compute real quantitative deviations
 * from every user action/mistake in Exam Mode (Wave-1+ architecture).
 */
export const FULL_CONSEQUENCE_PHYSICS_LAB_IDS: ReadonlySet<LabId> =
  new Set<LabId>([
    'standard-solution-dilution',
    'calorimetry-thermochemistry',
    'iodine-clock-kinetics',
    'equilibrium-ksp-qualitative',
    'redox-titration',
  ]);

export function toLabMode(runMode: LabRunMode): LabMode {
  return runMode === 'realistic' ? 'exam' : 'training';
}

export function toLabRunMode(labMode: LabMode): LabRunMode {
  return labMode === 'exam' ? 'realistic' : 'guided';
}

export function isFullConsequencePhysicsLab(
  labId: string | null | undefined
): boolean {
  if (!labId) return false;
  return FULL_CONSEQUENCE_PHYSICS_LAB_IDS.has(labId as LabId);
}

/**
 * Labs requiring quantitative calculations (Wave-1 Chemistry + quantitative legacy labs).
 * Qualitative/microscopy-only labs stay excluded so top bars remain clean.
 */
export const CALCULATOR_LAB_IDS: ReadonlySet<LabId> = new Set<LabId>([
  // Wave-1 Chemistry labs
  'standard-solution-dilution',
  'calorimetry-thermochemistry',
  'iodine-clock-kinetics',
  'equilibrium-ksp-qualitative',
  'redox-titration',
  // Quantitative legacy Analytical, Pharma QC, Water & Microbiology labs
  'acid-base-titration',
  'chem-hplc-paracetamol-assay',
  'pharma-hplc-assay',
  'chem-mobile-phase-prep',
  'usp-dissolution-paddle',
  'uv-vis-calibration-curve',
  'physics-uv-vis-optics',
  'troubleshoot-hplc-gc',
  'bod5-water-demand',
  'food-plate-count',
  'water-membrane-filtration',
  'sterility-membrane-filtration',
  'mpn-coliform-detection',
  'cosmetics-iso21149-enumeration',
  'cosmetics-iso11930-challenge',
  'disinfectant-efficacy-en1276',
  'mic-broth-microdilution',
  'usp81-well-diffusion',
  'antimicrobial-effectiveness-test',
  'sandwich-elisa',
  'legionella-iso11731',
  'cleanroom-em-usp1116',
  'surface-hygiene-swabbing',
]);

export function shouldShowCalculator(
  labId: string | null | undefined
): boolean {
  if (!labId) return false;
  return CALCULATOR_LAB_IDS.has(labId as LabId);
}

export type LabPadTabId = 'overview' | 'missions' | 'theory';

export interface LabMistakeEntry {
  id: string;
  code: string;
  severity: 'critical' | 'major' | 'minor';
  stepNumber?: number;
  pointsLost?: number;
  /** 1) What Went Wrong (Red block) */
  whatWentWrong: LocalizedText;
  /** 2) Why This Happened & Scientific Impact (Amber block) */
  whyThisHappened: LocalizedText;
  /** 3) What Is Correct / Standard SOP (Emerald block) */
  whatIsCorrect: LocalizedText;
}

export interface LabPadStepItem {
  id: string;
  order: number;
  /** High-level actionable step shown in Guided mode */
  guidedTitle: LocalizedText;
  /** Non-spoiler step description shown in Realistic / Exam mode */
  realisticTitle: LocalizedText;
  /** Optional concise tip hidden automatically in Realistic mode */
  guidedHint?: LocalizedText;
}

export interface LabPadAcceptanceCriterion {
  parameter: LocalizedText;
  limit: string;
  note?: LocalizedText;
}

export interface LabPadContent {
  labId: LabId;
  title: LocalizedText;
  trackLabel: LocalizedText;
  standardCode: string;
  overview: {
    objective: LocalizedText;
    importance: LocalizedText;
    specimenContext: LocalizedText;
    keyEquipment: LocalizedText[];
  };
  missions: LabPadStepItem[];
  theory: {
    principle: LocalizedText;
    mechanism: LocalizedText;
    equations: Array<{
      formula: string;
      description: LocalizedText;
    }>;
    acceptanceCriteria: LabPadAcceptanceCriterion[];
    pitfalls: LocalizedText[];
  };
}

export interface AutopsySynthesisRow {
  id: string;
  parameter: string;
  target: string;
  yours: string;
  inSpec: boolean;
}

export interface AutopsySynthesisDiagnosis {
  id: string;
  severity: 'success' | 'warning' | 'error';
  title?: string;
  body: string;
}

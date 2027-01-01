import type { LocalizedText } from './lab';
import {
  CALCULATOR_LAB_IDS as REGISTRY_CALCULATOR_LAB_IDS,
  FULL_EXAM_PHYSICS_LAB_IDS as REGISTRY_FULL_EXAM_PHYSICS_LAB_IDS,
  getLabById,
} from '../data/labRegistry';

export const ALL_LAB_IDS = [
  'micro-isolation-identification',
  'micro-gram-stain',
  'chem-hplc-paracetamol-assay',
  'chem-mobile-phase-prep',
  'usp-dissolution-paddle',
  'acid-base-titration',
  'pharma-hplc-assay',
  'bio-mitosis-microscopy',
  'uv-vis-calibration-curve',
  'lal-gel-clot',
  'sterility-membrane-filtration',
  'water-membrane-filtration',
  'physics-uv-vis-optics',
  'troubleshoot-hplc-gc',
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
  'uv-vis-beer-lambert',
  'biomolecules-qualitative-tests',
  'bradford-protein-assay',
  'tlc-rf-chromatography',
  'aspirin-synthesis-lab',
  'anatomy-cardiac-ecg',
  'clinical-elisa-diagnostics',
  'clinical-pcr-electrophoresis',
  'clinical-karyotyping-cytogenetics',
  'plasmid-genetic-circuits',
  'enzyme-engineering-lab',
  'distillation-lle',
  'full-patient-diagnostic-journey',
] as const;

export type LabId = (typeof ALL_LAB_IDS)[number];

export type LabRunMode = 'guided' | 'realistic';

/** Standardized user-facing dual-mode union across LabCraft. */
export type LabMode = 'training' | 'exam';

const KNOWN_LAB_ID_SET: ReadonlySet<string> = new Set<string>(ALL_LAB_IDS);

/**
 * Compatibility shim derived from `LAB_REGISTRY` (`hasFullExamPhysics`).
 * Labs whose physics/evaluation engines compute real quantitative deviations
 * from every user action/mistake in Exam Mode (Wave-1+ architecture).
 */
export const FULL_CONSEQUENCE_PHYSICS_LAB_IDS: ReadonlySet<LabId> = new Set<LabId>(
  Array.from(REGISTRY_FULL_EXAM_PHYSICS_LAB_IDS).filter((id): id is LabId =>
    KNOWN_LAB_ID_SET.has(id)
  )
);

export function toLabMode(runMode: LabRunMode): LabMode {
  return runMode === 'realistic' ? 'exam' : 'training';
}

export function toLabRunMode(labMode: LabMode): LabRunMode {
  return labMode === 'exam' ? 'realistic' : 'guided';
}

export function isFullConsequencePhysicsLab(
  labId: string | null | undefined
): boolean {
  return Boolean(getLabById(labId)?.hasFullExamPhysics);
}

/**
 * Compatibility shim derived from `LAB_REGISTRY` (`hasCalculator`).
 * Qualitative/microscopy-only labs stay excluded so top bars remain clean.
 */
export const CALCULATOR_LAB_IDS: ReadonlySet<LabId> = new Set<LabId>(
  Array.from(REGISTRY_CALCULATOR_LAB_IDS).filter((id): id is LabId =>
    KNOWN_LAB_ID_SET.has(id)
  )
);

export function shouldShowCalculator(
  labId: string | null | undefined
): boolean {
  return Boolean(getLabById(labId)?.hasCalculator);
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

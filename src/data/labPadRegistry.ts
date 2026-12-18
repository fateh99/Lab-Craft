import { ALL_LAB_IDS, type LabId, type LabPadContent } from '../types/labDiagnostics';
import { MICRO_AND_CLINICAL_LAB_PAD } from './labPad/microAndClinicalLabs';
import { CLINICAL_AND_FOOD_LAB_PAD } from './labPad/clinicalAndFoodLabs';
import { PHARMA_CHEM_LAB_PAD } from './labPad/pharmaChemLabs';
import { PHARMA_MICRO_AND_QC_LAB_PAD } from './labPad/pharmaMicroAndQcLabs';

/**
 * Exhaustive 36-lab strict TypeScript registry covering 100% of active LabCraft
 * mission IDs. Missing any `LabId` is a compile-time type error.
 */
export const LAB_PAD_REGISTRY: Record<LabId, LabPadContent> = {
  ...MICRO_AND_CLINICAL_LAB_PAD,
  ...CLINICAL_AND_FOOD_LAB_PAD,
  ...PHARMA_CHEM_LAB_PAD,
  ...PHARMA_MICRO_AND_QC_LAB_PAD,
};

const KNOWN_LAB_ID_SET = new Set<string>(ALL_LAB_IDS);

export function isKnownLabId(id: string | null | undefined): id is LabId {
  return Boolean(id && KNOWN_LAB_ID_SET.has(id));
}

export function getLabPadContent(labId: LabId): LabPadContent {
  return LAB_PAD_REGISTRY[labId];
}

export function getLabPadContentSafe(
  labId: string | null | undefined
): LabPadContent | null {
  if (!isKnownLabId(labId)) return null;
  return LAB_PAD_REGISTRY[labId];
}

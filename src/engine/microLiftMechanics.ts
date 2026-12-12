import { InoculumSourceId } from '../types/lab';
import { isLoopHazardousTemp } from './workflowEngine';

export type EquippedMicroTool = 'loop' | 'swab' | 'none';

export interface DrawPermissionInput {
  equippedTool: EquippedMicroTool;
  targetLidOpen: boolean;
  swabDisposed: boolean;
  loopTempC: number;
}

export interface DrawPermissionResult {
  allowed: boolean;
  reason?: 'no_tool' | 'lid_closed' | 'swab_disposed' | 'loop_too_hot';
}

/**
 * Pure guard determining whether touching inside the Petri dish should start a
 * streak stroke or trigger a specific physical/aseptic hazard.
 * Decouples "holding/equipping the loop" from "drawing on agar".
 */
export function canDrawOnPetriDish(
  input: DrawPermissionInput
): DrawPermissionResult {
  if (input.equippedTool === 'none') {
    return { allowed: false, reason: 'no_tool' };
  }
  if (!input.targetLidOpen) {
    return { allowed: false, reason: 'lid_closed' };
  }
  if (input.equippedTool === 'swab' && input.swabDisposed) {
    return { allowed: false, reason: 'swab_disposed' };
  }
  if (input.equippedTool === 'loop' && isLoopHazardousTemp(input.loopTempC)) {
    return { allowed: false, reason: 'loop_too_hot' };
  }
  return { allowed: true };
}

export interface FlameHeatingInput {
  isHoldingFlame: boolean;
  isDraggingLoopInFlame: boolean;
  burnerLit: boolean;
}

/**
 * Pure check for whether the inoculating loop should heat in the Bunsen flame
 * during a 40ms thermal physics tick. Supports both press-and-hold sterilizing
 * (mobile & desktop) and dragging the loop through the flame.
 */
export function shouldHeatLoopInFlame(input: FlameHeatingInput): boolean {
  if (!input.burnerLit) return false;
  return input.isHoldingFlame || input.isDraggingLoopInFlame;
}

export interface SourceTapInput {
  sourceId: InoculumSourceId;
  equippedTool: EquippedMicroTool;
  loopTempC: number;
  tsbUncapped: boolean;
  slantUncapped: boolean;
  masterLidOpen: boolean;
  swabDisposed: boolean;
}

export type SourceTapOutcome =
  | 'equip_swab'
  | 'swab_disposed'
  | 'need_loop'
  | 'need_uncap'
  | 'need_open_lid'
  | 'sizzle_hot'
  | 'dip_tsb'
  | 'dip_slant'
  | 'pick_colony';

/**
 * Pure resolver for tapping an inoculum source (TSB, Slant, Master Plate, or Swab)
 * with the equipped-tool workflow.
 */
export function resolveSourceTapAction(input: SourceTapInput): SourceTapOutcome {
  if (input.sourceId === 'clinical-swab') {
    return input.swabDisposed ? 'swab_disposed' : 'equip_swab';
  }

  if (input.equippedTool !== 'loop') {
    return 'need_loop';
  }

  if (input.sourceId === 'tsb-broth') {
    if (!input.tsbUncapped) return 'need_uncap';
    if (isLoopHazardousTemp(input.loopTempC)) return 'sizzle_hot';
    return 'dip_tsb';
  }

  if (input.sourceId === 'slant-agar') {
    if (!input.slantUncapped) return 'need_uncap';
    if (isLoopHazardousTemp(input.loopTempC)) return 'sizzle_hot';
    return 'dip_slant';
  }

  // master-plate
  if (!input.masterLidOpen) return 'need_open_lid';
  if (isLoopHazardousTemp(input.loopTempC)) return 'sizzle_hot';
  return 'pick_colony';
}

import { LabStationId } from './lab3dEngine';

export type LabCraftNavRoute =
  | 'dashboard'
  | 'dashboard_modal'
  | 'mission_bench'
  | 'microscope_studio'
  | 'hplc_overview'
  | 'hplc_station'
  | 'hplc_overlay'
  | 'mobile_phase_studio'
  | 'mobile_phase_result'
  | 'pcr_gel_scene'
  | 'pcr_gel_overlay'
  | 'dissolution_scene'
  | 'dissolution_overlay'
  | 'titration_studio'
  | 'titration_overlay'
  | 'mitosis_scene'
  | 'mitosis_overlay'
  | 'uvvis_scene'
  | 'uvvis_overlay'
  | 'lal_scene'
  | 'lal_overlay'
  | 'sterility_scene'
  | 'sterility_overlay'
  | 'water_scene'
  | 'water_overlay'
  | 'elisa_scene'
  | 'elisa_overlay'
  | 'rapid_biochem_scene'
  | 'rapid_biochem_overlay'
  | 'food_count_scene'
  | 'food_count_overlay'
  | 'kirby_scene'
  | 'kirby_overlay'
  | 'usp81_scene'
  | 'usp81_overlay'
  | 'imvic_scene'
  | 'imvic_overlay'
  | 'zn_scene'
  | 'zn_overlay'
  | 'gpt_scene'
  | 'gpt_overlay'
  | 'aet_scene'
  | 'aet_overlay'
  | 'mpn_scene'
  | 'mpn_overlay'
  | 'surface_hygiene_scene'
  | 'surface_hygiene_overlay'
  | 'salmonella_scene'
  | 'salmonella_overlay'
  | 'urine_cled_scene'
  | 'urine_cled_overlay'
  | 'mic_scene'
  | 'mic_overlay'
  | 'cosmetics_scene'
  | 'cosmetics_overlay'
  | 'cleanroom_em_scene'
  | 'cleanroom_em_overlay'
  | 'cosmetics_enum_scene'
  | 'cosmetics_enum_overlay'
  | 'test_guide_overlay';

export interface LabCraftHistoryState {
  __labcraft: true;
  depth: number;
  route: LabCraftNavRoute;
  station?: LabStationId;
  overlay?: string;
}

export interface MicroBackContext {
  labPadOpen: boolean;
  microscopeOpen: boolean;
  incubatorOpen: boolean;
}

export type MicroBackAction =
  | { type: 'close_labpad' }
  | { type: 'close_microscope' }
  | { type: 'close_incubator' }
  | { type: 'exit_to_dashboard' };

/**
 * Deterministic back-step resolver for Microbiology + Linked Optical Microscope:
 * LabPad -> Microscope -> Incubator/Debrief -> Petri Dish -> Dashboard.
 */
export function resolveMicroBackAction(ctx: MicroBackContext): MicroBackAction {
  if (ctx.microscopeOpen) return { type: 'close_microscope' };
  if (ctx.incubatorOpen) return { type: 'close_incubator' };
  if (ctx.labPadOpen) return { type: 'close_labpad' };
  return { type: 'exit_to_dashboard' };
}

export interface HplcBackContext {
  labPadOpen: boolean;
  foldOverlayOpen: boolean;
  syringeOverlayOpen: boolean;
  showReportSheet: boolean;
  activeStation: LabStationId;
}

export type HplcBackAction =
  | { type: 'close_report' }
  | { type: 'close_syringe' }
  | { type: 'close_fold' }
  | { type: 'close_labpad' }
  | { type: 'zoom_overview' }
  | { type: 'exit_to_dashboard' };

/**
 * Pure priority resolver for Android/iOS swipe-back, browser Back button,
 * and the top-bar back arrow button inside the 3D HPLC Workbench.
 * Priority: Open modal/LabPad -> Zoomed 3D Station -> Full Lab Overview -> Dashboard.
 */
export function resolveHplcBackAction(ctx: HplcBackContext): HplcBackAction {
  if (ctx.showReportSheet) return { type: 'close_report' };
  if (ctx.syringeOverlayOpen) return { type: 'close_syringe' };
  if (ctx.foldOverlayOpen) return { type: 'close_fold' };
  if (ctx.labPadOpen) return { type: 'close_labpad' };
  if (ctx.activeStation !== 'overview') return { type: 'zoom_overview' };
  return { type: 'exit_to_dashboard' };
}

/**
 * Computes the canonical navigation depth for an HPLC workbench state.
 * - depth 1: Full Lab Bench Overview
 * - depth 2: Zoomed into a 3D Station
 * - depth 3: Any modal / LabPad / close-up overlay open on top
 */
export function getHplcNavDepth(ctx: HplcBackContext): number {
  const hasOverlay =
    ctx.showReportSheet ||
    ctx.syringeOverlayOpen ||
    ctx.foldOverlayOpen ||
    ctx.labPadOpen;
  if (hasOverlay) return ctx.activeStation === 'overview' ? 2 : 3;
  if (ctx.activeStation !== 'overview') return 2;
  return 1;
}

export function createHistoryState(
  depth: number,
  route: LabCraftNavRoute,
  extra?: { station?: LabStationId; overlay?: string }
): LabCraftHistoryState {
  return {
    __labcraft: true,
    depth,
    route,
    ...(extra?.station ? { station: extra.station } : {}),
    ...(extra?.overlay ? { overlay: extra.overlay } : {}),
  };
}

export function isLabCraftHistoryState(
  state: unknown
): state is LabCraftHistoryState {
  return (
    typeof state === 'object' &&
    state !== null &&
    (state as Record<string, unknown>).__labcraft === true &&
    typeof (state as Record<string, unknown>).depth === 'number' &&
    typeof (state as Record<string, unknown>).route === 'string'
  );
}

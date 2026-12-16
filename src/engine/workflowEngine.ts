import {
  AsepticLog,
  InoculumSourceId,
  LoopThermalState,
  QuadrantNumber,
  StreakStroke,
  WorkflowEvent,
} from '../types/lab';

export interface SimpleRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export const AMBIENT_TEMP_C = 26;
export const SAFE_COOL_TEMP_C = 85;
export const HAZARD_TEMP_C = 81;
export const RED_HOT_TEMP_C = 500;
export const MAX_FLAME_TEMP_C = 850;

/** Heating rate in °C per second while held inside the blue Bunsen cone */
const HEAT_RATE_C_PER_SEC = 1050;
/** Natural air cooling rate in °C per second (~2.55s from 850°C to 85°C, <45°C in ~2.7s) */
const COOL_RATE_C_PER_SEC = 300;

/**
 * Classifies inoculating loop temperature (°C) into Cold, Cooling/Warm, or Red-Hot Sterile.
 */
export function getThermalStateFromTemp(tempC: number): LoopThermalState {
  if (tempC >= RED_HOT_TEMP_C) return 'red-hot';
  if (tempC > SAFE_COOL_TEMP_C) return 'cooling';
  return 'cold';
}

/** Returns true if a loop at tempC is hot enough to incinerate bacteria or scorch agar. */
export function isLoopHazardousTemp(tempC: number): boolean {
  return tempC >= HAZARD_TEMP_C;
}

/**
 * Advances inoculating loop temperature deterministically for a given dtMs tick.
 */
export function stepLoopThermalPhysics(
  tempC: number,
  inFlame: boolean,
  dtMs: number
): number {
  const dtSec = Math.max(0, dtMs) / 1000;
  if (inFlame) {
    return Math.min(MAX_FLAME_TEMP_C, tempC + HEAT_RATE_C_PER_SEC * dtSec);
  }
  if (tempC > AMBIENT_TEMP_C) {
    return Math.max(AMBIENT_TEMP_C, tempC - COOL_RATE_C_PER_SEC * dtSec);
  }
  return AMBIENT_TEMP_C;
}

/**
 * Computes visible cooling progress (0..1) and estimated remaining seconds until safe (<= 85°C).
 */
export function getCoolingStatus(tempC: number): {
  isCooling: boolean;
  secondsRemaining: number;
  progress: number;
} {
  if (tempC <= SAFE_COOL_TEMP_C) {
    return { isCooling: false, secondsRemaining: 0, progress: 1 };
  }
  const deltaAboveSafe = tempC - SAFE_COOL_TEMP_C;
  const maxSpan = MAX_FLAME_TEMP_C - SAFE_COOL_TEMP_C;
  const progress = Math.max(0, Math.min(1, 1 - deltaAboveSafe / maxSpan));
  const secondsRemaining = Number(
    (deltaAboveSafe / COOL_RATE_C_PER_SEC).toFixed(1)
  );
  return {
    isCooling: true,
    secondsRemaining,
    progress,
  };
}

/** Hit-tests whether viewport coordinates (x, y) lie inside a DOMRect-compatible box. */
export function isPointInRect(
  x: number,
  y: number,
  rect: SimpleRect | null | undefined,
  padding = 0
): boolean {
  if (!rect) return false;
  return (
    x >= rect.left - padding &&
    x <= rect.right + padding &&
    y >= rect.top - padding &&
    y <= rect.bottom + padding
  );
}

/**
 * Computes normalized Petri dish coordinates (-1..1) from viewport pointer coordinates.
 * Returns null if outside the circular agar surface.
 */
export function viewportToDishPoint(
  clientX: number,
  clientY: number,
  rect: SimpleRect | null | undefined
): { x: number; y: number } | null {
  if (!rect) return null;
  const width = rect.right - rect.left;
  const height = rect.bottom - rect.top;
  if (width <= 0 || height <= 0) return null;

  const cx = rect.left + width / 2;
  const cy = rect.top + height / 2;
  const agarRadius = Math.min(width, height) * 0.425;

  const nx = (clientX - cx) / agarRadius;
  const ny = (clientY - cy) / agarRadius;
  if (nx * nx + ny * ny > 0.93 * 0.93) return null;
  return { x: nx, y: ny };
}

/**
 * Derives an accurate scientific AsepticLog from the player's freeform workflowLog and recorded strokes.
 */
export function deriveAsepticLogFromWorkflow(
  workflowLog: WorkflowEvent[],
  strokes: StreakStroke[],
  inferredSource: InoculumSourceId
): AsepticLog {
  const loopSterilizations = workflowLog.filter(
    (e) => e.type === 'flamedLoop' || e.type === 'finalFlamedLoop'
  ).length;

  const sizzleIncidents = workflowLog.filter(
    (e) =>
      e.type === 'sizzleTSB' ||
      e.type === 'sizzleSlant' ||
      e.type === 'sizzleMasterPlate' ||
      e.type === 'scorchedAgar'
  ).length;

  const unsterileDips = workflowLog.filter(
    (e) => e.type === 'unsterileDip'
  ).length;

  const gougeCount = strokes.filter((s) => s.gouged).length;

  const isTubeSource =
    inferredSource === 'tsb-broth' || inferredSource === 'slant-agar';

  const tubeNeckFlamedBefore =
    !isTubeSource ||
    workflowLog.some((e) => e.type === 'flamedTubeNeckBefore');
  const tubeNeckFlamedAfter =
    !isTubeSource ||
    workflowLog.some((e) => e.type === 'flamedTubeNeckAfter');
  const tubeRecapped =
    !isTubeSource || workflowLog.some((e) => e.type === 'recappedTube');

  const tubeFlamedProperly =
    !isTubeSource || (tubeNeckFlamedBefore && tubeNeckFlamedAfter);

  const swabDisposedProperly =
    inferredSource !== 'clinical-swab' ||
    workflowLog.some((e) => e.type === 'disposedSwab');

  const plateEdgeCooled =
    inferredSource !== 'master-plate' ||
    workflowLog.some(
      (e) => e.type === 'cooledOnEdge' || e.type === 'cooledLoop'
    );

  const masterLidContaminated = workflowLog.some(
    (e) => e.type === 'masterLidOnBench'
  );

  // Check last target lid event
  const targetLidEvents = workflowLog.filter(
    (e) => e.type === 'openedTargetLid' || e.type === 'closedTargetLid'
  );
  const targetLidClosed =
    targetLidEvents.length > 0 &&
    targetLidEvents[targetLidEvents.length - 1].type === 'closedTargetLid';

  const plateInvertedBeforeIncubation =
    workflowLog.some((e) => e.type === 'invertedPlate') &&
    !workflowLog.some((e) => e.type === 'incubatedUpright');

  const finalLoopSterilized = workflowLog.some(
    (e) => e.type === 'finalFlamedLoop'
  );

  const disinfectedBench = workflowLog.some(
    (e) => e.type === 'disinfectedBench'
  );

  const inoculumPicked =
    workflowLog.some(
      (e) =>
        e.type === 'dippedTSB' ||
        e.type === 'pickedSlantGrowth' ||
        e.type === 'pickedColony' ||
        e.type === 'swabbedQ1'
    ) || strokes.some((s) => s.hasInoculum);

  const sterilizedBetweenQuadrants: Record<QuadrantNumber, boolean> = {
    1: false,
    2: false,
    3: false,
    4: false,
  };

  ([1, 2, 3, 4] as QuadrantNumber[]).forEach((q) => {
    const qStrokes = strokes.filter((s) => s.quadrant === q);
    if (qStrokes.length > 0) {
      sterilizedBetweenQuadrants[q] = qStrokes.some(
        (s) => s.sterilizedBeforeQuadrant
      );
    }
  });

  return {
    loopSterilizations,
    sizzleIncidents,
    unsterileDips,
    gougeCount,
    swabDisposedProperly,
    tubeFlamedProperly,
    tubeNeckFlamedBefore,
    tubeNeckFlamedAfter,
    tubeRecapped,
    masterLidContaminated,
    targetLidClosed,
    plateInvertedBeforeIncubation,
    finalLoopSterilized,
    disinfectedBench,
    plateEdgeCooled,
    inoculumPicked,
    sterilizedBetweenQuadrants,
  };
}

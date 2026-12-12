/**
 * PERMANENT ARCHITECTURE RULE — ZERO-BUTTON TACTILE LAB POLICY
 *
 * Governs EVERY existing and future simulation in LabCraft.
 * LabCraft is a direct-manipulation hands-on virtual laboratory: physical actions
 * must be performed by grabbing and moving visual tools with unified Pointer Events,
 * never by clicking static procedural action buttons or tap-to-execute cards.
 */

export const TACTILE_LAB_POLICY = {
  /** Touch pointer Y-lift in CSS pixels so the user's finger never occludes tool tips. */
  touchPointerYOffsetPx: -24,

  /** Mandatory CSS touch-action rule on every interactive lab bench container. */
  benchTouchActionClass: 'touch-none',

  /** Required Pointer Events lifecycle for every draggable bench tool. */
  requiredPointerEvents: [
    'onPointerDown',
    'onPointerMove',
    'onPointerUp',
    'setPointerCapture',
  ] as const,

  /** Physical lab actions that MUST NEVER be implemented as click-to-execute buttons. */
  forbiddenProceduralButtonActions: [
    'swab',
    'rub',
    'pour',
    'rinse',
    'cut',
    'slice',
    'pipette',
    'aspirate',
    'dispense',
    'attach-tip',
    'eject-tip',
    'transfer',
    'streak',
    'rock',
    'swirl',
    'wash',
    'wire-connect',
    'insert-strip',
    'load-incubator',
  ] as const,

  /** The ONLY categories where clickable <button> elements are permitted inside a simulation. */
  allowedButtonCategories: [
    'HARDWARE_SWITCH', // Real physical switches: Power, Vacuum Valve, Tare, UV Lamp, Incubator Start/Temp
    'SCIENTIFIC_VERDICT', // Final analytical readings & verdicts: PASS / FAIL, Sterile / Non-Sterile, + / -, CFU/g choice
    'NAVIGATION', // Back to catalog, LabPad drawer, Scene Next/Prev, Reset, Audio mute
  ] as const,

  /** Standard continuous kinetic gesture thresholds (in SVG viewBox units or ms). */
  gestureThresholds: {
    swabRubDistanceSvg: 185,
    pourHoldDurationMs: 1150,
    scissorSliceProgressTarget: 0.85,
    tubeSwirlInspectDistanceSvg: 110,
    washSwipeCyclesRequired: 3,
  } as const,
} as const;

export type AllowedLabButtonCategory =
  (typeof TACTILE_LAB_POLICY.allowedButtonCategories)[number];

export type ForbiddenProceduralAction =
  (typeof TACTILE_LAB_POLICY.forbiddenProceduralButtonActions)[number];

/**
 * Runtime/test assertion helper confirming whether a button category is permitted
 * under LabCraft's Zero-Button Tactile Lab Policy.
 */
export function isAllowedLabButtonCategory(
  category: string
): category is AllowedLabButtonCategory {
  return (TACTILE_LAB_POLICY.allowedButtonCategories as readonly string[]).includes(
    category
  );
}

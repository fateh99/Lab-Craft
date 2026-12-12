import { OBJECTIVE_SEQUENCE, ObjectivePower } from './microscopeEngine';

export type Microscope3DPartId =
  | 'ocular'
  | 'nosepiece'
  | 'stage'
  | 'coarse-knob'
  | 'fine-knob'
  | 'power'
  | 'light-dial';

export const MICROSCOPE_3D_PART_IDS: readonly Microscope3DPartId[] = [
  'ocular',
  'nosepiece',
  'stage',
  'coarse-knob',
  'fine-knob',
  'light-dial',
  'power',
] as const;

export interface ProjectedLabelPoint {
  partId: Microscope3DPartId;
  /** Viewport-relative X coordinate inside the 3D container (px) */
  x: number;
  /** Viewport-relative Y coordinate inside the 3D container (px) */
  y: number;
  /** True when the 3D point is in front of the camera */
  visible: boolean;
}

/**
 * Pure helper to step sequentially left (-1) or right (+1) across the
 * 4x -> 10x -> 40x -> 100x Oil revolving nosepiece objectives.
 */
export function stepObjectivePower(
  current: ObjectivePower,
  direction: -1 | 1
): ObjectivePower {
  const idx = OBJECTIVE_SEQUENCE.indexOf(current);
  const safeIdx = idx === -1 ? 0 : idx;
  const nextIdx =
    (safeIdx + direction + OBJECTIVE_SEQUENCE.length) %
    OBJECTIVE_SEQUENCE.length;
  return OBJECTIVE_SEQUENCE[nextIdx];
}

export type EquippedMicroscopeTool =
  | 'lens-paper'
  | 'slide'
  | 'oil-dropper'
  | null;

export type MicroscopeToolApplyAction =
  | 'clean-ocular'
  | 'clean-objective'
  | 'mount-slide'
  | 'apply-oil';

/**
 * Returns the glowing 3D target parts that accept the currently equipped
 * microscope dock tool when tapped.
 */
export function getMicroscopeToolTargets(
  tool: EquippedMicroscopeTool
): Microscope3DPartId[] {
  switch (tool) {
    case 'lens-paper':
      return ['ocular', 'nosepiece'];
    case 'slide':
      return ['stage'];
    case 'oil-dropper':
      return ['stage', 'nosepiece'];
    default:
      return [];
  }
}

/**
 * Resolves which physical lab action should fire when the user taps a 3D part
 * (or its floating label) while holding an equipped tool from the dock.
 */
export function resolveMicroscopeToolTap(
  tool: EquippedMicroscopeTool,
  part: Microscope3DPartId
): MicroscopeToolApplyAction | null {
  if (tool === 'lens-paper') {
    if (part === 'ocular') return 'clean-ocular';
    if (part === 'nosepiece') return 'clean-objective';
    return null;
  }
  if (tool === 'slide' && part === 'stage') {
    return 'mount-slide';
  }
  if (tool === 'oil-dropper' && (part === 'stage' || part === 'nosepiece')) {
    return 'apply-oil';
  }
  return null;
}

/**
 * Clamps a contextual control popover anchor so it stays cleanly inside the
 * 3D stage bounds on both mobile (390px) and desktop (1440px) viewports.
 */
export function clampPopoverPosition(
  anchorX: number,
  anchorY: number,
  containerWidth: number,
  containerHeight: number,
  popoverWidth = 178,
  popoverHeight = 112,
  topSafeMargin = 58,
  bottomSafeMargin = 46
): { x: number; y: number } {
  const halfW = popoverWidth / 2 + 10;
  const halfH = popoverHeight / 2 + 10;

  const minX = halfW;
  const maxX = Math.max(minX, containerWidth - halfW);
  const minY = topSafeMargin + halfH;
  const maxY = Math.max(minY, containerHeight - bottomSafeMargin - halfH);

  // Offset slightly above or beside the tapped part so the part stays visible
  const preferredY = anchorY < containerHeight * 0.34 ? anchorY + 58 : anchorY - 56;

  return {
    x: Math.round(Math.max(minX, Math.min(maxX, anchorX))),
    y: Math.round(Math.max(minY, Math.min(maxY, preferredY))),
  };
}

/**
 * Resolves slight vertical separation between nearby projected 2D labels
 * (for example Coarse Focus & Fine Focus on the coaxial arm) so floating pills
 * remain crisp and non-overlapping at any orbit angle.
 */
export function resolveLabelOverlaps(
  rawPoints: ProjectedLabelPoint[],
  containerWidth: number,
  containerHeight: number,
  minVerticalGap = 30,
  horizontalThreshold = 112
): ProjectedLabelPoint[] {
  const topPad = containerWidth < 640 ? 126 : 56;
  const bottomPad = 54;
  const sidePad = containerWidth < 640 ? 82 : 68;

  const clamped = rawPoints.map((pt) => ({
    ...pt,
    x: Math.max(sidePad, Math.min(Math.max(sidePad, containerWidth - sidePad), pt.x)),
    y: Math.max(topPad, Math.min(Math.max(topPad, containerHeight - bottomPad), pt.y)),
  }));

  // Sort top-to-bottom and nudge colliding pairs gently apart
  const sorted = [...clamped].sort((a, b) => a.y - b.y);
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    if (!prev.visible || !curr.visible) continue;
    if (
      Math.abs(curr.x - prev.x) < horizontalThreshold &&
      curr.y - prev.y < minVerticalGap
    ) {
      curr.y = Math.min(
        Math.max(topPad, containerHeight - bottomPad),
        prev.y + minVerticalGap
      );
    }
  }

  // Return in canonical part order
  const byId = new Map(sorted.map((p) => [p.partId, p]));
  return rawPoints.map((orig) => byId.get(orig.partId) ?? orig);
}

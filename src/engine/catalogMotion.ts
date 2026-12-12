/**
 * Pure, testable motion math utilities for LabCraft's Interactive Lab Catalog:
 * - Fast 700ms cubic ease-out XP count-up interpolation
 * - RTL/LTR-agnostic physical sliding indicator metrics
 */

export interface SlidingIndicatorMetrics {
  left: number;
  width: number;
  ready: boolean;
}

/**
 * Cubic ease-out interpolation from `from` to `to` for t in [0, 1].
 */
export function computeEaseOutCount(
  from: number,
  to: number,
  progress01: number
): number {
  const clamped = Math.max(0, Math.min(1, progress01));
  const eased = 1 - Math.pow(1 - clamped, 3);
  return Math.round(from + (to - from) * eased);
}

/**
 * Computes physical left offset & width relative to the segmented container.
 * Because `getBoundingClientRect().left` is always measured from the viewport's
 * physical left edge, `left: targetLeft - containerLeft` with CSS `left-0`
 * works identically in both `dir="rtl"` (Arabic) and `dir="ltr"` (English).
 */
export function computeIndicatorMetrics(
  containerLeft: number,
  targetLeft: number,
  targetWidth: number
): SlidingIndicatorMetrics {
  if (!Number.isFinite(containerLeft) || !Number.isFinite(targetLeft) || targetWidth <= 0) {
    return { left: 0, width: 0, ready: false };
  }
  return {
    left: Math.max(0, Math.round((targetLeft - containerLeft) * 100) / 100),
    width: Math.max(0, Math.round(targetWidth * 100) / 100),
    ready: true,
  };
}

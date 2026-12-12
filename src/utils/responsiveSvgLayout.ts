import type { Point2D, Rect2D } from './kineticPointer';

/**
 * Responsive SVG Portrait/Landscape layout primitives for LabCraft tactile benches.
 *
 * Portrait standard (`< 640px`):
 * - Tall portrait viewBox (`420 x 560` or `440 x 560`) filling 90%+ of mobile canvas height.
 * - Top Zone (~55%): Hero apparatus / reaction rack.
 * - Bottom Zone (~45%): Large, thumb-friendly 2-3 item/row tools & reagents tray.
 * - Typography standard on 390px viewport (scale ~0.85–0.88):
 *   - Primary labels >= 15 SVG units (~13.2px rendered)
 *   - Secondary sub-labels / units >= 12.5 SVG units (~11px rendered)
 */
export const PORTRAIT_BENCH_VB = {
  width: 420,
  height: 560,
} as const;

export const MOBILE_FONT_STANDARDS = {
  minRenderedPrimaryPx: 13,
  minRenderedSecondaryPx: 11,
  minPortraitFillRatio: 0.85,
  referenceMobileWidthPx: 370, // 390px viewport minus 20px horizontal padding
} as const;

export interface ZoneTransform {
  /** Destination X translation inside target SVG viewBox */
  tx: number;
  /** Destination Y translation inside target SVG viewBox */
  ty: number;
  /** Uniform scale applied to local group coordinates */
  scale: number;
}

export function formatSvgTransform(t: ZoneTransform): string {
  return `translate(${t.tx}, ${t.ty}) scale(${t.scale})`;
}

/**
 * Maps a point from a transformed group's local coordinate system into
 * the root SVG viewBox coordinate system (so hit-testing matches the rendered SVG 1:1).
 */
export function mapLocalPointToRoot(pt: Point2D, t: ZoneTransform): Point2D {
  return {
    x: t.tx + pt.x * t.scale,
    y: t.ty + pt.y * t.scale,
  };
}

/**
 * Maps a rectangle from a transformed group's local coordinate system into
 * the root SVG viewBox coordinate system.
 */
export function mapLocalRectToRoot(rect: Rect2D, t: ZoneTransform): Rect2D {
  return {
    x: t.tx + rect.x * t.scale,
    y: t.ty + rect.y * t.scale,
    width: rect.width * t.scale,
    height: rect.height * t.scale,
  };
}

/**
 * Computes the rendered CSS pixel size of an SVG font size given the SVG viewBox
 * and container dimensions (matching `preserveAspectRatio="xMidYMid meet"`).
 */
export function computeRenderedSvgFontPx(
  svgFontSize: number,
  vbWidth: number,
  vbHeight: number,
  containerWidthPx: number,
  containerHeightPx: number
): number {
  const scale = Math.min(containerWidthPx / vbWidth, containerHeightPx / vbHeight);
  return Math.round(svgFontSize * scale * 100) / 100;
}

/**
 * Computes the fraction of the container height occupied by the rendered SVG
 * under `preserveAspectRatio="xMidYMid meet"`.
 */
export function computeSvgHeightFillRatio(
  vbWidth: number,
  vbHeight: number,
  containerWidthPx: number,
  containerHeightPx: number
): number {
  const scale = Math.min(containerWidthPx / vbWidth, containerHeightPx / vbHeight);
  const renderedH = vbHeight * scale;
  return Math.min(1, Math.round((renderedH / containerHeightPx) * 1000) / 1000);
}

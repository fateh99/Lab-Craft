/**
 * Shared SVG coordinate conversion and safe pointer-capture utilities
 * for LabCraft interactive SVG benches (desktop, rotated, and 390×844 mobile touch).
 */

export interface SvgPoint {
  x: number;
  y: number;
}

export interface SvgViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface GetSvgPointOptions {
  /** Optional explicit viewBox fallback when `svg.viewBox` is absent (e.g. unit tests). */
  viewBox?: Partial<SvgViewBox>;
  /** Optional pointer Y lift in CSS pixels applied before mapping (e.g. -24 on touch). */
  offsetY?: number;
}

/**
 * Minimal structural interface accepted by `getSvgPoint`, allowing both real
 * `SVGSVGElement` instances and lightweight mocks in Node unit tests.
 */
export interface SvgMatrixLike {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

export interface SvgCoordinateTarget {
  getScreenCTM?: () => (SvgMatrixLike & {
    inverse: () => SvgMatrixLike;
  }) | null;
  createSVGPoint?: () => {
    x: number;
    y: number;
    matrixTransform: (matrix?: SvgMatrixLike) => { x: number; y: number };
  };
  getBoundingClientRect: () => {
    left: number;
    top: number;
    width: number;
    height: number;
  };
  viewBox?: {
    baseVal?: {
      x: number;
      y: number;
      width: number;
      height: number;
    };
  };
  getAttribute?: (name: string) => string | null;
}

const MATRIX_DET_EPSILON = 1e-10;

function parseViewBox(
  svg: SvgCoordinateTarget,
  fallback?: Partial<SvgViewBox>
): SvgViewBox {
  const baseVal = svg.viewBox?.baseVal;
  if (
    baseVal &&
    Number.isFinite(baseVal.width) &&
    Number.isFinite(baseVal.height) &&
    baseVal.width > 0 &&
    baseVal.height > 0
  ) {
    return {
      x: Number.isFinite(baseVal.x) ? baseVal.x : 0,
      y: Number.isFinite(baseVal.y) ? baseVal.y : 0,
      width: baseVal.width,
      height: baseVal.height,
    };
  }

  const attr = svg.getAttribute?.('viewBox');
  if (attr) {
    const parts = attr
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (
      parts.length === 4 &&
      parts.every((n) => Number.isFinite(n)) &&
      parts[2] > 0 &&
      parts[3] > 0
    ) {
      return {
        x: parts[0],
        y: parts[1],
        width: parts[2],
        height: parts[3],
      };
    }
  }

  const width =
    fallback?.width && Number.isFinite(fallback.width) && fallback.width > 0
      ? fallback.width
      : 0;
  const height =
    fallback?.height && Number.isFinite(fallback.height) && fallback.height > 0
      ? fallback.height
      : 0;

  return {
    x: fallback?.x && Number.isFinite(fallback.x) ? fallback.x : 0,
    y: fallback?.y && Number.isFinite(fallback.y) ? fallback.y : 0,
    width,
    height,
  };
}

/**
 * Converts browser client coordinates `(clientX, clientY)` into the SVG element's
 * local user/viewBox coordinate system.
 *
 * 1. Primary path: `svg.getScreenCTM()?.inverse()` with full determinant check so
 *    rotated (e.g. 90°/270° where `a === 0 && d === 0`), scaled, and translated
 *    viewports map accurately.
 * 2. Safe fallback: bounding-box mapping honoring `viewBox` (including negative
 *    origins) and `preserveAspectRatio` (`xMidYMid meet`, `none`, `slice`) when
 *    `getScreenCTM()` is null, singular, throws, or yields non-finite coordinates.
 */
export function getSvgPoint(
  svg: SvgCoordinateTarget | null | undefined,
  clientX: number,
  clientY: number,
  options?: GetSvgPointOptions
): SvgPoint {
  const adjX = clientX;
  const adjY = clientY + (options?.offsetY ?? 0);

  if (!svg) {
    const x = (options?.viewBox?.x ?? 0) + (options?.viewBox?.width ?? 0) / 2;
    const y = (options?.viewBox?.y ?? 0) + (options?.viewBox?.height ?? 0) / 2;
    return { x, y };
  }

  // Primary path: native screen CTM inverse (handles scale, translate, rotate, skew)
  try {
    const ctm = svg.getScreenCTM?.();
    if (ctm) {
      const det = ctm.a * ctm.d - ctm.b * ctm.c;
      const isValidDet = Number.isFinite(det) && Math.abs(det) > MATRIX_DET_EPSILON;
      if (isValidDet) {
        const inv = ctm.inverse();
        let mapped: SvgPoint;
        if (typeof svg.createSVGPoint === 'function') {
          const pt = svg.createSVGPoint();
          pt.x = adjX;
          pt.y = adjY;
          const res = pt.matrixTransform(inv);
          mapped = { x: res.x, y: res.y };
        } else {
          mapped = {
            x: adjX * inv.a + adjY * inv.c + inv.e,
            y: adjX * inv.b + adjY * inv.d + inv.f,
          };
        }
        if (Number.isFinite(mapped.x) && Number.isFinite(mapped.y)) {
          return mapped;
        }
      }
    }
  } catch {
    // Fall through to bounding-box fallback when CTM is singular or throws
  }

  // Safe bounding-box fallback when getScreenCTM() is unavailable or non-invertible
  const rect = svg.getBoundingClientRect();
  const vb = parseViewBox(svg, options?.viewBox);

  if (
    !Number.isFinite(rect.width) ||
    !Number.isFinite(rect.height) ||
    rect.width <= 0 ||
    rect.height <= 0
  ) {
    return {
      x: vb.x + vb.width / 2,
      y: vb.y + vb.height / 2,
    };
  }

  if (vb.width <= 0 || vb.height <= 0) {
    return {
      x: adjX - rect.left,
      y: adjY - rect.top,
    };
  }

  const preserveAttr = svg.getAttribute?.('preserveAspectRatio')?.trim() ?? '';
  if (preserveAttr === 'none') {
    return {
      x: vb.x + ((adjX - rect.left) / rect.width) * vb.width,
      y: vb.y + ((adjY - rect.top) / rect.height) * vb.height,
    };
  }

  const isSlice = preserveAttr.includes('slice');
  const scaleX = rect.width / vb.width;
  const scaleY = rect.height / vb.height;
  const scale = isSlice ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);

  const renderedW = vb.width * scale;
  const renderedH = vb.height * scale;
  const alignToken = preserveAttr.split(/\s+/)[0] || 'xMidYMid';

  let offsetX = (rect.width - renderedW) / 2;
  if (alignToken.includes('xMin')) offsetX = 0;
  else if (alignToken.includes('xMax')) offsetX = rect.width - renderedW;

  let offsetY = (rect.height - renderedH) / 2;
  if (alignToken.includes('YMin')) offsetY = 0;
  else if (alignToken.includes('YMax')) offsetY = rect.height - renderedH;

  return {
    x: vb.x + (adjX - (rect.left + offsetX)) / scale,
    y: vb.y + (adjY - (rect.top + offsetY)) / scale,
  };
}

/**
 * Safely captures a pointer on an SVG/HTML container without throwing on
 * synthetic events or detached/stale pointer IDs (common on mobile WebViews).
 */
export function safeSetPointerCapture(
  target: Element | null | undefined,
  pointerId: number
): void {
  if (!target || typeof target.setPointerCapture !== 'function') return;
  try {
    target.setPointerCapture(pointerId);
  } catch {
    // Ignore invalid/inactive pointerId errors on synthetic or canceled touches
  }
}

/**
 * Safely releases a captured pointer without throwing if capture was already lost.
 */
export function safeReleasePointerCapture(
  target: Element | null | undefined,
  pointerId: number
): void {
  if (!target || typeof target.releasePointerCapture !== 'function') return;
  try {
    if (
      typeof target.hasPointerCapture === 'function' &&
      !target.hasPointerCapture(pointerId)
    ) {
      return;
    }
    target.releasePointerCapture(pointerId);
  } catch {
    // Ignore release errors after pointer cancellation or unmount
  }
}

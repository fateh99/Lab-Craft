/**
 * Unified Kinetic Pointer Engine for LabCraft tactile hands-on benches.
 *
 * Provides:
 * - Automatic `-24px` Y-offset on touch (`pointerType === 'touch'`) so fingers never hide tool tips.
 * - Accurate client -> SVG viewBox coordinate mapping (respecting `preserveAspectRatio`).
 * - Pure, unit-tested gesture & physics trackers:
 *   - Cumulative back-and-forth rubbing (`advanceRubProgress`)
 *   - Circular emulsification swirl (`advanceCircularSwirl`)
 *   - Alternating horizontal slide rocking with 2.5D tilt & liquid slosh (`advanceAlternatingRock`)
 *   - Hit-testing helpers (`isPointInCircle`, `isPointInRect`, `distance2D`)
 */

export const TOUCH_POINTER_Y_OFFSET_PX = -24;

export interface Point2D {
  x: number;
  y: number;
}

export interface Rect2D {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Returns the visual client coordinate with `-24px` Y lift on touch input so
 * the user's finger never occludes pipette tips, loops, forceps, or droppers.
 */
export function applyTouchPointerOffset(
  clientX: number,
  clientY: number,
  pointerType: string
): Point2D {
  return {
    x: clientX,
    y: pointerType === 'touch' ? clientY + TOUCH_POINTER_Y_OFFSET_PX : clientY,
  };
}

/**
 * Maps browser client pointer coordinates (with automatic touch Y-offset) into
 * SVG viewBox coordinates, accurately accounting for `preserveAspectRatio="xMidYMid meet"`.
 */
export function clientToSvgPoint(
  svg: SVGSVGElement | null,
  clientX: number,
  clientY: number,
  pointerType: string,
  viewBoxWidth: number,
  viewBoxHeight: number
): Point2D {
  const adjusted = applyTouchPointerOffset(clientX, clientY, pointerType);
  if (!svg) {
    return { x: viewBoxWidth / 2, y: viewBoxHeight / 2 };
  }

  // Prefer native SVG CTM when available for exact letterbox + transform mapping
  const ctm = svg.getScreenCTM?.();
  if (ctm && ctm.a !== 0 && ctm.d !== 0) {
    const inv = ctm.inverse();
    return {
      x: adjusted.x * inv.a + adjusted.y * inv.c + inv.e,
      y: adjusted.x * inv.b + adjusted.y * inv.d + inv.f,
    };
  }

  // Fallback for environments where getScreenCTM() is unavailable
  const rect = svg.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return { x: viewBoxWidth / 2, y: viewBoxHeight / 2 };
  }
  const scale = Math.min(rect.width / viewBoxWidth, rect.height / viewBoxHeight);
  const renderedW = viewBoxWidth * scale;
  const renderedH = viewBoxHeight * scale;
  const offsetX = rect.left + (rect.width - renderedW) / 2;
  const offsetY = rect.top + (rect.height - renderedH) / 2;
  return {
    x: (adjusted.x - offsetX) / scale,
    y: (adjusted.y - offsetY) / scale,
  };
}

export function distance2D(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function isPointInCircle(
  pt: Point2D,
  cx: number,
  cy: number,
  radius: number
): boolean {
  return Math.hypot(pt.x - cx, pt.y - cy) <= radius;
}

export function isPointInRect(pt: Point2D, rect: Rect2D): boolean {
  return (
    pt.x >= rect.x &&
    pt.x <= rect.x + rect.width &&
    pt.y >= rect.y &&
    pt.y <= rect.y + rect.height
  );
}

// ==================== CUMULATIVE RUBBING TRACKER ====================

export interface RubTrackerState {
  lastPoint: Point2D | null;
  accumulatedDist: number;
  progress: number; // 0..1
}

export function createRubTracker(): RubTrackerState {
  return { lastPoint: null, accumulatedDist: 0, progress: 0 };
}

/**
 * Advances a back-and-forth rub gesture inside a pad/smear target zone.
 * Caps per-event jump to avoid single-frame teleport completion.
 */
export function advanceRubProgress(
  tracker: RubTrackerState,
  pt: Point2D,
  insideZone: boolean,
  targetDist: number
): RubTrackerState {
  if (!insideZone) {
    return { ...tracker, lastPoint: null };
  }
  if (!tracker.lastPoint) {
    return { ...tracker, lastPoint: pt };
  }
  const rawStep = distance2D(tracker.lastPoint, pt);
  if (rawStep < 0.8) {
    return tracker;
  }
  const clampedStep = Math.min(28, rawStep);
  const accumulatedDist = tracker.accumulatedDist + clampedStep;
  const progress = Math.min(1, Number((accumulatedDist / Math.max(1, targetDist)).toFixed(3)));
  return {
    lastPoint: pt,
    accumulatedDist,
    progress,
  };
}

// ==================== CIRCULAR SWIRL TRACKER ====================

export interface SwirlTrackerState {
  lastAngleRad: number | null;
  accumulatedRad: number;
  progress: number; // 0..1
}

export function createSwirlTracker(): SwirlTrackerState {
  return { lastAngleRad: null, accumulatedRad: 0, progress: 0 };
}

/**
 * Tracks cumulative circular swirling around `(cx, cy)` inside a plasma drop.
 * Default target is ~1.5 turns (`3 * Math.PI` rad) for smooth responsive emulsification.
 */
export function advanceCircularSwirl(
  tracker: SwirlTrackerState,
  pt: Point2D,
  cx: number,
  cy: number,
  maxRadius: number,
  targetRad = Math.PI * 2.5
): SwirlTrackerState {
  const dist = Math.hypot(pt.x - cx, pt.y - cy);
  if (dist > maxRadius) {
    return { ...tracker, lastAngleRad: null };
  }
  if (dist < 3.5) {
    // Too close to dead center where angle jitters wildly
    return tracker;
  }
  const angle = Math.atan2(pt.y - cy, pt.x - cx);
  if (tracker.lastAngleRad === null) {
    return { ...tracker, lastAngleRad: angle };
  }
  let delta = angle - tracker.lastAngleRad;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  const absDelta = Math.min(0.85, Math.abs(delta));
  if (absDelta < 0.03) {
    return tracker;
  }
  const accumulatedRad = tracker.accumulatedRad + absDelta;
  const progress = Math.min(1, Number((accumulatedRad / Math.max(0.5, targetRad)).toFixed(3)));
  return {
    lastAngleRad: angle,
    accumulatedRad,
    progress,
  };
}

// ==================== ALTERNATING HORIZONTAL ROCK TRACKER ====================

export interface RockTrackerState {
  anchorX: number | null;
  lastDirection: -1 | 0 | 1;
  rockCount: number;
  tiltDeg: number; // -11..+11
  sloshOffsetPx: number; // -9..+9
}

export function createRockTracker(): RockTrackerState {
  return {
    anchorX: null,
    lastDirection: 0,
    rockCount: 0,
    tiltDeg: 0,
    sloshOffsetPx: 0,
  };
}

/**
 * Tracks true alternating left-right slide rocking (`-1 <-> +1` reversals).
 * Each reversal past `thresholdPx` counts as 1 physical rock (target 6 rocks = 10s).
 */
export function advanceAlternatingRock(
  tracker: RockTrackerState,
  currentX: number,
  originX: number,
  thresholdPx = 22
): { next: RockTrackerState; rockTriggered: boolean } {
  const dxFromOrigin = currentX - originX;
  const tiltDeg = Math.max(-11, Math.min(11, Number((dxFromOrigin * 0.16).toFixed(2))));
  const sloshOffsetPx = Math.max(-9, Math.min(9, Number((tiltDeg * 0.78).toFixed(2))));

  if (tracker.anchorX === null) {
    return {
      next: {
        ...tracker,
        anchorX: currentX,
        tiltDeg,
        sloshOffsetPx,
      },
      rockTriggered: false,
    };
  }

  const delta = currentX - tracker.anchorX;
  if (Math.abs(delta) < thresholdPx) {
    return {
      next: {
        ...tracker,
        tiltDeg,
        sloshOffsetPx,
      },
      rockTriggered: false,
    };
  }

  const dir: -1 | 1 = delta > 0 ? 1 : -1;
  // First directional push OR alternating opposite direction counts as a rock!
  if (tracker.lastDirection === 0 || dir !== tracker.lastDirection) {
    return {
      next: {
        anchorX: currentX,
        lastDirection: dir,
        rockCount: tracker.rockCount + 1,
        tiltDeg,
        sloshOffsetPx,
      },
      rockTriggered: true,
    };
  }

  // Continuing further in the same direction updates extreme anchor so reversing back triggers crisply
  return {
    next: {
      ...tracker,
      anchorX: currentX,
      tiltDeg,
      sloshOffsetPx,
    },
    rockTriggered: false,
  };
}

// ==================== HOLD-TO-POUR CONTINUOUS TRACKER ====================

/**
 * Advances continuous tilt-and-pour liquid transfer progress (`0..1`)
 * while a bottle/vial is held over a valid funnel or vessel drop zone.
 */
export function advanceHoldPour(
  currentProgress: number,
  deltaMs: number,
  targetDurationMs = 1150
): number {
  if (deltaMs <= 0 || targetDurationMs <= 0) return Math.max(0, Math.min(1, currentProgress));
  const next = currentProgress + deltaMs / targetDurationMs;
  return Math.max(0, Math.min(1, Number(next.toFixed(4))));
}

// ==================== SCISSOR LINE-SLICE TRACKER ====================

export interface LineSliceTrackerState {
  minT: number | null;
  maxT: number | null;
  progress: number; // 0..1 span sliced across the center line
  complete: boolean;
}

export function createLineSliceTracker(): LineSliceTrackerState {
  return {
    minT: null,
    maxT: null,
    progress: 0,
    complete: false,
  };
}

/**
 * Projects a pointer point onto a directed cutting line segment (`start -> end`).
 * As the user drags sterile scissors across the membrane center line within `corridorHalfWidth`,
 * continuously tracks the sliced span `0..1` and triggers `complete` at `>= 0.85`.
 */
export function advanceLineSlice(
  tracker: LineSliceTrackerState,
  pt: Point2D,
  lineStart: Point2D,
  lineEnd: Point2D,
  corridorHalfWidth = 34,
  completeThreshold = 0.85
): LineSliceTrackerState {
  if (tracker.complete) return tracker;
  const vx = lineEnd.x - lineStart.x;
  const vy = lineEnd.y - lineStart.y;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 0.0001) return tracker;

  const rawT = ((pt.x - lineStart.x) * vx + (pt.y - lineStart.y) * vy) / lenSq;
  const t = Math.max(0, Math.min(1, rawT));
  const projX = lineStart.x + t * vx;
  const projY = lineStart.y + t * vy;
  const perpDist = Math.hypot(pt.x - projX, pt.y - projY);

  if (perpDist > corridorHalfWidth) {
    return tracker;
  }

  const minT = tracker.minT === null ? t : Math.min(tracker.minT, t);
  const maxT = tracker.maxT === null ? t : Math.max(tracker.maxT, t);
  const span = Math.max(0, Math.min(1, Number((maxT - minT).toFixed(3))));
  const progress = Math.max(tracker.progress, span);
  const complete = progress >= completeThreshold;

  return {
    minT,
    maxT,
    progress: complete ? 1 : progress,
    complete,
  };
}

// ==================== TUBE TILT / SWIRL INSPECTION TRACKER ====================

export interface TubeInspectTrackerState {
  lastPoint: Point2D | null;
  accumulatedDist: number;
  tiltDeg: number; // -26..+26
  swirlPhase: number; // 0..1 visual swirl agitation
  inspected: boolean;
}

export function createTubeInspectTracker(): TubeInspectTrackerState {
  return {
    lastPoint: null,
    accumulatedDist: 0,
    tiltDeg: 0,
    swirlPhase: 0,
    inspected: false,
  };
}

/**
 * Tracks direct touch-and-tilt / gentle swirling of a culture tube to inspect
 * for turbidity/cloudiness against a contrast card.
 */
export function advanceTubeSwirlInspect(
  tracker: TubeInspectTrackerState,
  pt: Point2D,
  originX: number,
  targetDist = 110
): TubeInspectTrackerState {
  const dxFromOrigin = pt.x - originX;
  const tiltDeg = Math.max(-26, Math.min(26, Math.round(dxFromOrigin * 0.28)));

  if (!tracker.lastPoint) {
    return {
      ...tracker,
      lastPoint: pt,
      tiltDeg,
    };
  }

  const step = Math.min(26, distance2D(tracker.lastPoint, pt));
  const accumulatedDist = tracker.accumulatedDist + (step >= 0.8 ? step : 0);
  const swirlPhase = Math.min(1, Number((accumulatedDist / Math.max(1, targetDist)).toFixed(3)));
  const inspected = tracker.inspected || swirlPhase >= 0.65;

  return {
    lastPoint: pt,
    accumulatedDist,
    tiltDeg,
    swirlPhase,
    inspected,
  };
}


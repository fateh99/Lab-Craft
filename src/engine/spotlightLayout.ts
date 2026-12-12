import { narrate, stopNarration } from '../utils/voiceNarrator';

export interface RectBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export interface TooltipSize {
  width: number;
  height: number;
}

export interface SpotlightCutout {
  left: number;
  top: number;
  width: number;
  height: number;
  radius: number;
}

export type TooltipPlacement = 'below' | 'above' | 'center';

export interface SpotlightLayoutResult {
  cutout: SpotlightCutout | null;
  tooltip: {
    left: number;
    top: number;
    width: number;
    placement: TooltipPlacement;
    /** Horizontal center of the caret relative to the tooltip's left edge */
    arrowLeft: number;
  };
}

export function isValidTargetRect(rect: RectBox | null | undefined): rect is RectBox {
  if (!rect) return false;
  return (
    Number.isFinite(rect.left) &&
    Number.isFinite(rect.top) &&
    Number.isFinite(rect.width) &&
    Number.isFinite(rect.height) &&
    rect.width >= 8 &&
    rect.height >= 8
  );
}

/**
 * Pure layout solver for the Spotlight Walkthrough Overlay.
 * Clamps the spotlight cutout inside the viewport and places the floating tooltip
 * above or below the highlighted element so it NEVER clips off-screen on 390x844
 * mobile or desktop 100dvh viewports.
 */
export function computeSpotlightLayout(
  targetRect: RectBox | null,
  viewport: ViewportSize,
  tooltipSize: TooltipSize,
  options: {
    cutoutPadding?: number;
    cutoutRadius?: number;
    gap?: number;
    margin?: number;
  } = {}
): SpotlightLayoutResult {
  const margin = options.margin ?? 12;
  const gap = options.gap ?? 12;
  const cutoutPadding = options.cutoutPadding ?? 6;
  const cutoutRadius = options.cutoutRadius ?? 16;

  const safeViewportW = Math.max(280, viewport.width);
  const safeViewportH = Math.max(360, viewport.height);
  const tooltipW = Math.min(tooltipSize.width, safeViewportW - margin * 2);
  const tooltipH = Math.min(tooltipSize.height, safeViewportH - margin * 2);

  if (!isValidTargetRect(targetRect)) {
    return {
      cutout: null,
      tooltip: {
        left: Math.round((safeViewportW - tooltipW) / 2),
        top: Math.round((safeViewportH - tooltipH) / 2),
        width: Math.round(tooltipW),
        placement: 'center',
        arrowLeft: Math.round(tooltipW / 2),
      },
    };
  }

  // Clamp cutout rectangle inside viewport with small safe padding
  const rawLeft = Math.max(4, targetRect.left - cutoutPadding);
  const rawTop = Math.max(4, targetRect.top - cutoutPadding);
  const rawRight = Math.min(
    safeViewportW - 4,
    targetRect.left + targetRect.width + cutoutPadding
  );
  const rawBottom = Math.min(
    safeViewportH - 4,
    targetRect.top + targetRect.height + cutoutPadding
  );

  const cutout: SpotlightCutout = {
    left: Math.round(rawLeft),
    top: Math.round(rawTop),
    width: Math.max(16, Math.round(rawRight - rawLeft)),
    height: Math.max(16, Math.round(rawBottom - rawTop)),
    radius: cutoutRadius,
  };

  const spaceBelow = safeViewportH - (cutout.top + cutout.height) - gap - margin;
  const spaceAbove = cutout.top - gap - margin;

  let placement: TooltipPlacement;
  let tooltipTop: number;

  if (spaceBelow >= tooltipH) {
    placement = 'below';
    tooltipTop = cutout.top + cutout.height + gap;
  } else if (spaceAbove >= tooltipH) {
    placement = 'above';
    tooltipTop = cutout.top - gap - tooltipH;
  } else if (spaceBelow >= spaceAbove && spaceBelow >= 110) {
    placement = 'below';
    tooltipTop = Math.min(
      safeViewportH - tooltipH - margin,
      cutout.top + cutout.height + gap
    );
  } else if (spaceAbove >= 110) {
    placement = 'above';
    tooltipTop = Math.max(margin, cutout.top - gap - tooltipH);
  } else {
    // Target spans almost the full viewport height — float cleanly near bottom safe zone
    placement = 'center';
    tooltipTop = Math.round(safeViewportH - tooltipH - margin - 12);
  }

  // Final hard vertical clamp so tooltip can never escape 100dvh
  tooltipTop = Math.max(
    margin,
    Math.min(safeViewportH - tooltipH - margin, Math.round(tooltipTop))
  );

  // Horizontally align tooltip center with target center, clamped to viewport margins
  const targetCenterX = cutout.left + cutout.width / 2;
  const unclampedLeft = targetCenterX - tooltipW / 2;
  const tooltipLeft = Math.max(
    margin,
    Math.min(safeViewportW - tooltipW - margin, Math.round(unclampedLeft))
  );

  const arrowLeft = Math.max(
    20,
    Math.min(Math.round(tooltipW) - 20, Math.round(targetCenterX - tooltipLeft))
  );

  return {
    cutout,
    tooltip: {
      left: tooltipLeft,
      top: tooltipTop,
      width: Math.round(tooltipW),
      placement,
      arrowLeft,
    },
  };
}

export interface TourStepTargetLike {
  id: string;
  target: string;
}

/**
 * Resolves the subset of tour steps whose target element is currently mounted.
 * If no targets are currently mounted in a sub-scene, returns all steps with
 * `fallbackMode: true` so the user still gets a clean mini-card guide without crashing.
 */
export function resolveMountedTourSteps<T extends TourStepTargetLike>(
  steps: readonly T[],
  isTargetMounted: (target: string) => boolean
): { steps: T[]; fallbackMode: boolean } {
  const mounted = steps.filter((step) => isTargetMounted(step.target));
  if (mounted.length > 0) {
    return { steps: mounted, fallbackMode: false };
  }
  return { steps: [...steps], fallbackMode: true };
}

/**
 * Cancels any active voiceover narration (MP3 or Web Speech) safely.
 */
export function cancelSpotlightSpeech(): void {
  stopNarration();
}

/**
 * Speaks a spotlight instruction using the hybrid MP3-first + Smart Web Speech
 * engine in Arabic or English when app sound is unmuted.
 */
export function speakSpotlightStep(
  text: string,
  lang: 'ar' | 'en',
  enabled: boolean,
  cueId = 'spotlight_step'
): void {
  stopNarration();
  if (!enabled || !text.trim()) return;
  void narrate(
    cueId,
    { ar: lang === 'ar' ? text : '', en: lang === 'en' ? text : '' },
    lang
  );
}

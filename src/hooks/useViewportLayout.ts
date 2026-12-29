import { useEffect, useState } from 'react';

export type ViewportLayoutMode =
  | 'phone-portrait'
  | 'phone-landscape'
  | 'tablet-portrait'
  | 'tablet-landscape';

export interface ViewportLayoutState {
  width: number;
  height: number;
  isLandscape: boolean;
  isShortLandscape: boolean;
  isTabletPortrait: boolean;
  isTabletLandscape: boolean;
  isCompactPhone: boolean;
  layoutMode: ViewportLayoutMode;
  /** Increments on orientation/breakpoint changes to invalidate cached geometry in overlays & drag hooks */
  orientationVersion: number;
}

/**
 * Pure, deterministic viewport classifier shared by runtime hooks and unit tests.
 * - 390×844  -> 'phone-portrait'
 * - 844×390  -> 'phone-landscape' (isShortLandscape = true)
 * - 768×1024 -> 'tablet-portrait'
 * - 1024×768 -> 'tablet-landscape'
 */
export function classifyViewportLayout(
  width: number,
  height: number
): Omit<ViewportLayoutState, 'orientationVersion'> {
  const safeW = Math.max(1, Math.round(width));
  const safeH = Math.max(1, Math.round(height));
  const isLandscape = safeW > safeH;
  const isShortLandscape = isLandscape && safeH <= 560;
  const isTabletPortrait = !isLandscape && safeW >= 600 && safeW < 1024;
  const isTabletLandscape = isLandscape && safeW >= 900 && safeH > 560;
  const isCompactPhone = safeW < 430 && !isLandscape;

  let layoutMode: ViewportLayoutMode;
  if (isShortLandscape) {
    layoutMode = 'phone-landscape';
  } else if (isLandscape) {
    layoutMode = 'tablet-landscape';
  } else if (isTabletPortrait || safeW >= 1024) {
    layoutMode = 'tablet-portrait';
  } else {
    layoutMode = 'phone-portrait';
  }

  return {
    width: safeW,
    height: safeH,
    isLandscape,
    isShortLandscape,
    isTabletPortrait,
    isTabletLandscape,
    isCompactPhone,
    layoutMode,
  };
}

function readViewportSize(): { width: number; height: number } {
  if (typeof window === 'undefined') {
    return { width: 390, height: 844 };
  }
  const vv = window.visualViewport;
  return {
    width: vv ? Math.round(vv.width) : window.innerWidth,
    height: vv ? Math.round(vv.height) : window.innerHeight,
  };
}

/**
 * Live responsive viewport hook reacting to resize, orientationchange,
 * visualViewport.resize, and matchMedia('(orientation: landscape)').
 */
export function useViewportLayout(): ViewportLayoutState {
  const [state, setState] = useState<ViewportLayoutState>(() => {
    const { width, height } = readViewportSize();
    return {
      ...classifyViewportLayout(width, height),
      orientationVersion: 0,
    };
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let settleTimer: number | null = null;

    const update = (bumpIfOrientationChanged = true) => {
      const { width, height } = readViewportSize();
      const next = classifyViewportLayout(width, height);
      setState((prev) => {
        const modeChanged = prev.layoutMode !== next.layoutMode;
        const orientChanged = prev.isLandscape !== next.isLandscape;
        if (
          prev.width === next.width &&
          prev.height === next.height &&
          !modeChanged &&
          !orientChanged
        ) {
          return prev;
        }
        return {
          ...next,
          orientationVersion:
            bumpIfOrientationChanged && (modeChanged || orientChanged)
              ? prev.orientationVersion + 1
              : prev.orientationVersion,
        };
      });
    };

    const handleOrientation = () => {
      update(true);
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => update(true), 140);
    };

    const onResize = () => update(true);
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('orientationchange', handleOrientation, { passive: true });
    window.visualViewport?.addEventListener('resize', handleOrientation, { passive: true });

    const mql = window.matchMedia?.('(orientation: landscape)');
    const handleMql = () => handleOrientation();
    mql?.addEventListener?.('change', handleMql);

    return () => {
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', handleOrientation);
      window.visualViewport?.removeEventListener('resize', handleOrientation);
      mql?.removeEventListener?.('change', handleMql);
    };
  }, []);

  return state;
}

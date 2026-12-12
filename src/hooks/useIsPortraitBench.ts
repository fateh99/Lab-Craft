import { useEffect, useState } from 'react';

/**
 * Detects narrow mobile portrait viewports (< 640px) so interactive SVG workbenches
 * switch cleanly from wide horizontal layouts to 2-zone vertical portrait layouts
 * (Top ~55% Hero Apparatus + Bottom ~45% Thumb-Friendly Tools & Reagents Tray).
 */
export function useIsPortraitBench(breakpointPx = 640): boolean {
  const [isPortrait, setIsPortrait] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < breakpointPx;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia(`(max-width: ${breakpointPx - 1}px)`);
    const update = () => {
      setIsPortrait(window.innerWidth < breakpointPx);
    };
    update();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', update);
    }
    window.addEventListener('resize', update);
    return () => {
      if (typeof mq.removeEventListener === 'function') {
        mq.removeEventListener('change', update);
      }
      window.removeEventListener('resize', update);
    };
  }, [breakpointPx]);

  return isPortrait;
}

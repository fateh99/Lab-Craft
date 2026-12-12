import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import {
  SlidingIndicatorMetrics,
  computeIndicatorMetrics,
} from '../engine/catalogMotion';

/**
 * Measures the currently active tab/button inside a segmented control container
 * and returns GPU-ready `{ left, width, ready }` metrics for a sliding pill
 * (`transform: translate3d(left, 0, 0)`). Works cleanly in both AR RTL & EN LTR.
 */
export function useSlidingIndicator<T extends string>(
  activeKey: T | null,
  recomputeDeps: ReadonlyArray<unknown> = []
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [metrics, setMetrics] = useState<SlidingIndicatorMetrics>({
    left: 0,
    width: 0,
    ready: false,
  });

  const setItemRef = useCallback(
    (key: T) => (el: HTMLButtonElement | null) => {
      itemRefs.current[key] = el;
    },
    []
  );

  const measure = useCallback(() => {
    const container = containerRef.current;
    if (!container || !activeKey) {
      setMetrics((prev) => (prev.ready ? { left: 0, width: 0, ready: false } : prev));
      return;
    }
    const target = itemRefs.current[activeKey];
    if (!target) {
      setMetrics((prev) => (prev.ready ? { left: 0, width: 0, ready: false } : prev));
      return;
    }
    const cRect = container.getBoundingClientRect();
    const tRect = target.getBoundingClientRect();
    const paddingLeftEdge =
      cRect.left + container.clientLeft - container.scrollLeft;
    const next = computeIndicatorMetrics(
      paddingLeftEdge,
      tRect.left,
      tRect.width
    );
    setMetrics((prev) =>
      prev.left === next.left &&
      prev.width === next.width &&
      prev.ready === next.ready
        ? prev
        : next
    );
  }, [activeKey]);

  useLayoutEffect(() => {
    measure();
    const container = containerRef.current;
    let observer: ResizeObserver | null = null;
    if (container && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => measure());
      observer.observe(container);
    }
    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) measure();
      });
    }
    window.addEventListener('resize', measure);
    return () => {
      cancelled = true;
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure, ...recomputeDeps]);

  return { containerRef, setItemRef, metrics };
}

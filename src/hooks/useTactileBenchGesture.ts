import { useCallback, useState } from 'react';
import { useGesture } from '@use-gesture/react';
import { useMotionValue, useSpring } from 'framer-motion';

interface UseTactileBenchGestureOptions {
  minScale?: number;
  maxScale?: number;
  enablePinch?: boolean;
  enableDragSpring?: boolean;
}

/**
 * Multi-device touch, pinch-to-zoom, and spring-back gesture hook powered by
 * @use-gesture/react + framer-motion. Prevents accidental page scrolling
 * when paired with `touch-none` on lab bench items.
 */
export function useTactileBenchGesture({
  minScale = 0.9,
  maxScale = 1.45,
  enablePinch = true,
  enableDragSpring = false,
}: UseTactileBenchGestureOptions = {}) {
  const [zoomScale, setZoomScale] = useState(1);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const rawScale = useMotionValue(1);

  const x = useSpring(rawX, { stiffness: 360, damping: 28 });
  const y = useSpring(rawY, { stiffness: 360, damping: 28 });
  const scale = useSpring(rawScale, { stiffness: 320, damping: 26 });

  const resetTransform = useCallback(() => {
    rawX.set(0);
    rawY.set(0);
    rawScale.set(1);
    setZoomScale(1);
  }, [rawScale, rawX, rawY]);

  const handlers: Parameters<typeof useGesture>[0] = {};
  if (enablePinch) {
    handlers.onPinch = ({ offset: [s] }) => {
      const clamped = Math.max(minScale, Math.min(maxScale, s));
      rawScale.set(clamped);
      setZoomScale(Number(clamped.toFixed(2)));
    };
  }
  if (enableDragSpring) {
    handlers.onDrag = ({ active, movement: [mx, my] }) => {
      if (active) {
        rawX.set(mx);
        rawY.set(my);
      } else {
        rawX.set(0);
        rawY.set(0);
      }
    };
  }

  const bind = useGesture(handlers, {
    pinch: {
      scaleBounds: { min: minScale, max: maxScale },
      rubberband: true,
    },
    drag: {
      filterTaps: true,
    },
  });

  return {
    bind,
    style: { x, y, scale },
    zoomScale,
    resetTransform,
  };
}

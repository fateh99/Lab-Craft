import { useEffect } from 'react';

/**
 * Enables smooth inertia scrolling via Lenis ONLY when enabled (Catalog view).
 * Automatically destroys Lenis and restores native scroll/touch handling
 * whenever entering the full-screen Interactive Lab Workspace.
 */
export function useCatalogSmoothScroll(enabled: boolean): void {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    const prefersReduced = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (prefersReduced) return;

    let cancelled = false;
    let rafId: number | null = null;
    let destroyLenis: (() => void) | null = null;

    import('lenis')
      .then((mod) => {
        if (cancelled) return;
        const LenisCtor = mod.default;
        if (!LenisCtor) return;

        const lenis = new LenisCtor({
          duration: 0.95,
          easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
          smoothWheel: true,
          touchMultiplier: 1.2,
        });

        const raf = (time: number) => {
          if (cancelled) return;
          lenis.raf(time);
          rafId = window.requestAnimationFrame(raf);
        };
        rafId = window.requestAnimationFrame(raf);

        destroyLenis = () => {
          try {
            lenis.destroy();
          } catch {
            // Ignore cleanup errors on fast unmount
          }
        };
      })
      .catch(() => {
        // Fallback cleanly to native browser scrolling if Lenis fails to load
      });

    return () => {
      cancelled = true;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      destroyLenis?.();
    };
  }, [enabled]);
}

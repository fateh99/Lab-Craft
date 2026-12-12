import gsap from 'gsap';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return true;
  return Boolean(
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Smooth tactile settle animation when a Petri dish or vessel lands on the mat.
 * Returns a cleanup callback suitable for React useEffect.
 */
export function animatePlateSettle(target: HTMLElement | null): () => void {
  if (!target || prefersReducedMotion()) return () => {};
  const ctx = gsap.context(() => {
    gsap.fromTo(
      target,
      { scale: 0.92, opacity: 0.85, y: 6 },
      {
        scale: 1,
        opacity: 1,
        y: 0,
        duration: 0.36,
        ease: 'back.out(1.6)',
      }
    );
  });
  return () => ctx.revert();
}

/**
 * Smooth camera zoom / focus transition onto an active bench instrument.
 */
export function animateCameraFocus(
  target: HTMLElement | null,
  focused: boolean,
  scaleFactor = 1.04
): () => void {
  if (!target || prefersReducedMotion()) return () => {};
  const ctx = gsap.context(() => {
    gsap.to(target, {
      scale: focused ? scaleFactor : 1,
      duration: 0.32,
      ease: 'power2.out',
    });
  });
  return () => ctx.revert();
}

export interface InstrumentStepTween {
  target: HTMLElement | null;
  vars: gsap.TweenVars;
  position?: gsap.Position;
}

/**
 * Runs a choreographed multi-step instrument animation timeline safely.
 */
export function animateInstrumentSequence(
  steps: InstrumentStepTween[],
  onComplete?: () => void
): () => void {
  const valid = steps.filter((s) => Boolean(s.target));
  if (valid.length === 0 || prefersReducedMotion()) {
    onComplete?.();
    return () => {};
  }

  const ctx = gsap.context(() => {
    const tl = gsap.timeline({ onComplete });
    valid.forEach((step) => {
      if (step.target) {
        tl.to(step.target, step.vars, step.position);
      }
    });
  });
  return () => ctx.revert();
}

import { Component, ReactNode, useMemo } from 'react';
import { Lottie } from 'lottie-react';

export interface MicroReactionLottieProps {
  variant?: 'microbe-pulse' | 'reaction-bubbles';
  size?: number;
  className?: string;
  label?: string;
}

class LottieErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

/**
 * Lightweight embedded Lottie JSON (zero external network fetches)
 * representing a pulsing microscopic colony / bio-reaction ring.
 */
function buildMicroPulseAnimation(primaryRgb: [number, number, number]) {
  return {
    v: '5.7.4',
    fr: 30,
    ip: 0,
    op: 60,
    w: 64,
    h: 64,
    nm: 'LabCraftMicroPulse',
    ddd: 0,
    assets: [],
    layers: [
      {
        ddd: 0,
        ind: 1,
        ty: 4,
        nm: 'PulseRing',
        sr: 1,
        ks: {
          o: {
            a: 1,
            k: [
              { t: 0, s: [85], e: [10] },
              { t: 59, s: [10] },
            ],
          },
          r: { a: 0, k: 0 },
          p: { a: 0, k: [32, 32, 0] },
          a: { a: 0, k: [0, 0, 0] },
          s: {
            a: 1,
            k: [
              { t: 0, s: [45, 45, 100], e: [125, 125, 100] },
              { t: 59, s: [125, 125, 100] },
            ],
          },
        },
        shapes: [
          {
            ty: 'el',
            p: { a: 0, k: [0, 0] },
            s: { a: 0, k: [34, 34] },
            nm: 'OuterEllipse',
          },
          {
            ty: 'st',
            c: { a: 0, k: [...primaryRgb, 1] },
            o: { a: 0, k: 100 },
            w: { a: 0, k: 4 },
            nm: 'Stroke',
          },
        ],
        ip: 0,
        op: 60,
        st: 0,
      },
      {
        ddd: 0,
        ind: 2,
        ty: 4,
        nm: 'CoreCell',
        sr: 1,
        ks: {
          o: { a: 0, k: 100 },
          r: { a: 0, k: 0 },
          p: { a: 0, k: [32, 32, 0] },
          a: { a: 0, k: [0, 0, 0] },
          s: {
            a: 1,
            k: [
              { t: 0, s: [92, 92, 100], e: [108, 108, 100] },
              { t: 30, s: [108, 108, 100], e: [92, 92, 100] },
              { t: 59, s: [92, 92, 100] },
            ],
          },
        },
        shapes: [
          {
            ty: 'el',
            p: { a: 0, k: [0, 0] },
            s: { a: 0, k: [18, 18] },
            nm: 'CoreEllipse',
          },
          {
            ty: 'fl',
            c: { a: 0, k: [...primaryRgb, 1] },
            o: { a: 0, k: 100 },
            nm: 'Fill',
          },
        ],
        ip: 0,
        op: 60,
        st: 0,
      },
    ],
  };
}

function CssPulseFallback({
  size,
  colorClass,
}: {
  size: number;
  colorClass: string;
}) {
  return (
    <span
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <span
        className={`animate-ping absolute inline-flex h-2/3 w-2/3 rounded-full opacity-50 ${colorClass}`}
      />
      <span
        className={`relative inline-flex rounded-full h-1/3 w-1/3 ${colorClass}`}
      />
    </span>
  );
}

/**
 * Reusable lightweight Lottie micro-animation for microscopic growth or
 * biochemical reaction overlays, with automatic CSS fallback.
 */
export default function MicroReactionLottie({
  variant = 'microbe-pulse',
  size = 28,
  className = '',
  label,
}: MicroReactionLottieProps) {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const animationData = useMemo(
    () =>
      buildMicroPulseAnimation(
        variant === 'reaction-bubbles'
          ? [0.96, 0.62, 0.04] // Amber #F59E0B
          : [0.06, 0.72, 0.51] // Emerald #10B981
      ),
    [variant]
  );

  const fallback = (
    <CssPulseFallback
      size={size}
      colorClass={
        variant === 'reaction-bubbles' ? 'bg-amber-400' : 'bg-emerald-400'
      }
    />
  );

  return (
    <span
      data-testid="micro-reaction-lottie"
      aria-label={label}
      className={`inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      {prefersReduced ? (
        fallback
      ) : (
        <LottieErrorBoundary fallback={fallback}>
          <Lottie
            src={animationData}
            loop
            autoplay
            style={{ width: size, height: size }}
          />
        </LottieErrorBoundary>
      )}
    </span>
  );
}

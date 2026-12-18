export interface MicroReactionLottieProps {
  variant?: 'microbe-pulse' | 'reaction-bubbles';
  size?: number;
  className?: string;
  label?: string;
}

/**
 * Lightweight CSS/SVG micro-animation for microscopic growth or
 * biochemical reaction overlays (replaces heavy lottie-web runtime).
 */
export default function MicroReactionLottie({
  variant = 'microbe-pulse',
  size = 28,
  className = '',
  label,
}: MicroReactionLottieProps) {
  const colorClass =
    variant === 'reaction-bubbles' ? 'bg-amber-400' : 'bg-emerald-400';

  return (
    <span
      data-testid="micro-reaction-lottie"
      aria-label={label}
      className={`relative inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      <span
        className={`animate-ping motion-reduce:animate-none absolute inline-flex h-2/3 w-2/3 rounded-full opacity-50 ${colorClass}`}
        aria-hidden="true"
      />
      <span
        className={`relative inline-flex rounded-full h-1/3 w-1/3 ${colorClass}`}
        aria-hidden="true"
      />
    </span>
  );
}

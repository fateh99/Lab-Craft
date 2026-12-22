import React from 'react';
import { Eye, Sparkles } from 'lucide-react';

export type PinnedStepBannerTone = 'sky' | 'emerald' | 'amber' | 'purple' | 'fuchsia';

export interface PinnedStepBannerProps {
  /** Active mode — "Show Me" button is strictly hidden in exam mode */
  mode: 'training' | 'exam';
  /** Concise, ultra-scannable action instruction (5–9 words) */
  instruction: React.ReactNode;
  /** Replays GhostDragCue on the SVG workbench (only rendered in training mode) */
  onShowMe?: () => void;
  /** Arabic locale toggle for Show Me pill copy */
  isAr?: boolean;
  /** Accent palette matching the host lab */
  tone?: PinnedStepBannerTone;
  /** Optional right-side live metric pills or Next buttons */
  rightSlot?: React.ReactNode;
  /** Optional extra classes on the outer container */
  className?: string;
  /** Preserves lab-specific test IDs */
  testId?: string;
  /** Custom test ID for the Show Me button */
  showMeTestId?: string;
}

const TONE_CLASSES: Readonly<Record<PinnedStepBannerTone, { bar: string; icon: string }>> = {
  sky: { bar: 'border-sky-200 bg-sky-50 text-sky-950', icon: 'text-sky-600' },
  emerald: { bar: 'border-emerald-300 bg-emerald-50 text-emerald-950', icon: 'text-emerald-600' },
  amber: { bar: 'border-amber-300 bg-amber-50 text-amber-950', icon: 'text-amber-600' },
  purple: { bar: 'border-purple-200 bg-purple-50 text-purple-950', icon: 'text-purple-700' },
  fuchsia: { bar: 'border-fuchsia-100 bg-fuchsia-50/90 text-fuchsia-950', icon: 'text-fuchsia-700' },
};

/**
 * Compact pinned instruction strip for 100dvh zero-scroll lab workbenches.
 * Displays a scannable action prompt plus a Training-only "Show Me" replay pill.
 */
export const PinnedStepBanner: React.FC<PinnedStepBannerProps> = ({
  mode,
  instruction,
  onShowMe,
  isAr = false,
  tone = 'sky',
  rightSlot,
  className = '',
  testId = 'pinned-step-banner',
  showMeTestId = 'ghost-show-me-btn',
}) => {
  const effectiveTone: PinnedStepBannerTone = mode === 'exam' ? 'amber' : tone;
  const palette = TONE_CLASSES[effectiveTone];

  return (
    <div
      data-testid={testId}
      className={`border-t px-2.5 sm:px-4 py-1.5 ${palette.bar} ${className}`}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Sparkles className={`w-3.5 h-3.5 shrink-0 ${palette.icon}`} aria-hidden="true" />
          <p className="text-[11px] sm:text-xs font-extrabold leading-snug min-w-0">
            {instruction}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {mode === 'training' && onShowMe && (
            <button
              type="button"
              data-testid={showMeTestId}
              onClick={onShowMe}
              className="h-6 px-2 rounded-full border border-teal-300 bg-teal-600 hover:bg-teal-700 active:scale-95 text-white text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shadow-2xs transition-all"
            >
              <Eye className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{isAr ? '؟ أرني' : '? Show Me'}</span>
            </button>
          )}
          {rightSlot}
        </div>
      </div>
    </div>
  );
};

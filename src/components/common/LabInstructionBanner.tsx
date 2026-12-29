import React from 'react';
import { Eye, Sparkles } from 'lucide-react';

export type LabInstructionTone = 'sky' | 'emerald' | 'amber' | 'purple' | 'rose';

export interface LabInstructionBannerProps {
  /** Active mode — "؟ أرني" / "? Show Me" button is strictly hidden in exam mode */
  mode: 'training' | 'exam';
  /** Clear, scannable active step instruction */
  instruction: React.ReactNode;
  /** Replays GhostDragCue on the SVG workbench (training mode only) */
  onShowMe?: () => void;
  /** Arabic locale toggle */
  isAr?: boolean;
  /** Optional isolated LTR status pill (e.g. "2.0 mL", "3 / 4", "95.0 °C") */
  statusPill?: string;
  /** Visual accent palette */
  tone?: LabInstructionTone;
  /** Optional trailing slot (e.g. Next scene pill) */
  rightSlot?: React.ReactNode;
  /** Layout mode: 'inline' (portrait/top bar) or 'stacked' (landscape side rail) */
  layout?: 'inline' | 'stacked';
  /** Optional extra classes on outer sticky bar */
  className?: string;
  /** Custom test IDs */
  testId?: string;
  showMeTestId?: string;
}

const TONE_MAP: Readonly<
  Record<LabInstructionTone, { bar: string; icon: string; pill: string }>
> = {
  sky: {
    bar: 'border-sky-200 bg-sky-50/95 text-sky-950',
    icon: 'text-sky-600',
    pill: 'bg-white border-sky-200 text-sky-900',
  },
  emerald: {
    bar: 'border-emerald-300 bg-emerald-50/95 text-emerald-950',
    icon: 'text-emerald-600',
    pill: 'bg-white border-emerald-300 text-emerald-900',
  },
  amber: {
    bar: 'border-amber-300 bg-amber-50/95 text-amber-950',
    icon: 'text-amber-600',
    pill: 'bg-white border-amber-300 text-amber-950',
  },
  purple: {
    bar: 'border-purple-200 bg-purple-50/95 text-purple-950',
    icon: 'text-purple-700',
    pill: 'bg-white border-purple-200 text-purple-900',
  },
  rose: {
    bar: 'border-rose-200 bg-rose-50/95 text-rose-950',
    icon: 'text-rose-600',
    pill: 'bg-white border-rose-200 text-rose-900',
  },
};

/**
 * Gold-standard top-pinned instruction banner for all LabCraft tactile scenes.
 * Supports:
 * - 'inline': single horizontal bar directly below scene tabs (phone/tablet portrait)
 * - 'stacked': full-width readable instruction row + compact bottom action row (landscape side rail)
 * Strictly hides "؟ أرني" / "? Show Me" in exam mode.
 */
export const LabInstructionBanner: React.FC<LabInstructionBannerProps> = ({
  mode,
  instruction,
  onShowMe,
  isAr = false,
  statusPill,
  tone = 'sky',
  rightSlot,
  layout = 'inline',
  className = '',
  testId = 'lab-instruction-banner',
  showMeTestId = 'lab-show-me-btn',
}) => {
  const effectiveTone: LabInstructionTone = mode === 'exam' ? 'amber' : tone;
  const palette = TONE_MAP[effectiveTone];

  if (layout === 'stacked') {
    return (
      <div
        data-testid={testId}
        data-banner-layout="stacked"
        className={`shrink-0 flex-none h-auto w-full border-b px-2.5 py-2 flex flex-col items-stretch gap-2 shadow-2xs ${palette.bar} ${className}`}
      >
        <div className="flex items-start gap-1.5 w-full shrink-0">
          <Sparkles className={`w-4 h-4 mt-0.5 shrink-0 ${palette.icon}`} aria-hidden="true" />
          <p
            className={`text-[13px] font-bold leading-snug w-full ${
              isAr ? 'text-right' : 'text-left'
            }`}
          >
            {instruction}
          </p>
        </div>

        {(statusPill || (mode === 'training' && onShowMe) || rightSlot) && (
          <div className="flex items-center justify-between gap-2 w-full shrink-0 flex-none">
            <div className="flex items-center gap-1.5 shrink-0">
              {mode === 'training' && onShowMe && (
                <button
                  type="button"
                  data-testid={showMeTestId}
                  onClick={onShowMe}
                  className="h-9 px-3 rounded-xl border border-teal-700/20 bg-teal-600 hover:bg-teal-700 active:scale-95 text-white text-[12.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 flex-none shadow-xs transition-all"
                >
                  <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{isAr ? '؟ أرني' : '? Show Me'}</span>
                </button>
              )}
              {rightSlot}
            </div>

            {statusPill && (
              <span
                dir="ltr"
                className={`inline-block [unicode-bidi:isolate] rounded-lg border px-2 py-0.5 text-[11.5px] font-black font-lab-mono whitespace-nowrap shrink-0 flex-none ${palette.pill}`}
              >
                {statusPill}
              </span>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      data-testid={testId}
      data-banner-layout="inline"
      className={`shrink-0 sticky top-0 z-30 w-full border-b px-2.5 sm:px-4 py-1.5 backdrop-blur-xs shadow-2xs ${palette.bar} ${className}`}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <Sparkles className={`w-4 h-4 shrink-0 ${palette.icon}`} aria-hidden="true" />
          <p className="text-[14.5px] sm:text-[15.5px] font-bold leading-snug min-w-0">
            {instruction}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {statusPill && (
            <span
              dir="ltr"
              className={`inline-block [unicode-bidi:isolate] rounded-lg border px-2 py-0.5 text-[12px] font-black font-lab-mono whitespace-nowrap shrink-0 flex-none ${palette.pill}`}
            >
              {statusPill}
            </span>
          )}

          {mode === 'training' && onShowMe && (
            <button
              type="button"
              data-testid={showMeTestId}
              onClick={onShowMe}
              className="h-9 min-h-[36px] px-3 rounded-xl border border-teal-700/20 bg-teal-600 hover:bg-teal-700 active:scale-95 text-white text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 flex-none shadow-xs transition-all"
            >
              <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{isAr ? '؟ أرني' : '? Show Me'}</span>
            </button>
          )}

          {rightSlot}
        </div>
      </div>
    </div>
  );
};

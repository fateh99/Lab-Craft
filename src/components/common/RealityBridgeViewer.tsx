import React, { useState } from 'react';
import { ExternalLink, Eye, Lock, Sparkles } from 'lucide-react';
import {
  AI_ILLUSTRATIVE_BADGE,
  type RealityCreditEntry,
} from '../../data/realityCredits';

export interface RealityBridgeImageSlotProps {
  credit: RealityCreditEntry;
  isAr: boolean;
  alt: string;
  heading: React.ReactNode;
  iconClassName?: string;
  frameBgClassName?: string;
  fallbackSvg: React.ReactNode;
  testId?: string;
}

/**
 * Reusable single image slot for LabCraft Reality Bridge comparisons.
 * - Shows photorealistic AI-generated images with mandatory crisp bilingual badge
 *   when `credit.sourceType === 'ai_illustrative'`.
 * - Preserves full source attribution (`sourceName`, `author`, `license`, `sourceUrl`)
 *   when `credit.sourceType === 'verified_real'`.
 * - Gracefully collapses missing/failed images into a clean schematic SVG fallback.
 */
export const RealityBridgeImageSlot: React.FC<RealityBridgeImageSlotProps> = ({
  credit,
  isAr,
  alt,
  heading,
  iconClassName = 'text-emerald-700',
  frameBgClassName = 'bg-slate-900',
  fallbackSvg,
  testId,
}) => {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');

  const isAi = credit.sourceType === 'ai_illustrative';
  const hasRealAttribution =
    !isAi &&
    Boolean(credit.sourceName || credit.author || credit.license || credit.sourceUrl);

  return (
    <div
      data-testid={testId ?? `reality-slot-${credit.id}`}
      className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 space-y-2 min-w-0"
    >
      <div
        className={`relative rounded-lg overflow-hidden ${frameBgClassName} aspect-[16/10] flex items-center justify-center`}
      >
        {status !== 'error' && (
          <img
            src={credit.path}
            alt={alt}
            referrerPolicy="no-referrer"
            loading="lazy"
            onLoad={() => setStatus('loaded')}
            onError={() => setStatus('error')}
            className={`w-full h-full object-cover ${
              status === 'loaded' ? 'block' : 'hidden'
            }`}
          />
        )}
        {status !== 'loaded' && fallbackSvg}

        {status === 'loaded' && isAi && (
          <span
            data-testid={`reality-ai-badge-${credit.id}`}
            className="absolute bottom-1.5 start-1.5 inline-flex items-center gap-1 rounded-md bg-slate-950/75 backdrop-blur-xs border border-white/20 px-1.5 py-0.5 text-[10px] sm:text-[10.5px] font-bold text-white leading-tight shadow-sm max-w-[calc(100%-0.75rem)]"
          >
            <Sparkles className="w-2.5 h-2.5 text-amber-300 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {isAr ? AI_ILLUSTRATIVE_BADGE.ar : AI_ILLUSTRATIVE_BADGE.en}
            </span>
          </span>
        )}
      </div>

      <div className="space-y-1 min-w-0">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
          <Eye className={`w-3.5 h-3.5 shrink-0 ${iconClassName}`} aria-hidden="true" />
          <span className="min-w-0">{heading}</span>
        </div>

        {status === 'loaded' ? (
          isAi ? (
            <p className="text-[10.5px] font-semibold text-slate-600 leading-snug">
              {isAr ? (
                <>
                  {AI_ILLUSTRATIVE_BADGE.ar}{' '}
                  <span
                    dir="ltr"
                    className="inline-block [unicode-bidi:isolate] text-slate-500"
                  >
                    ({AI_ILLUSTRATIVE_BADGE.en})
                  </span>
                </>
              ) : (
                AI_ILLUSTRATIVE_BADGE.en
              )}
            </p>
          ) : hasRealAttribution ? (
            <p
              data-testid={`reality-real-credit-${credit.id}`}
              className="text-[10.5px] font-semibold text-slate-600 leading-snug break-words"
            >
              {[credit.sourceName, credit.author, credit.license]
                .filter(Boolean)
                .join(' • ')}
              {credit.sourceUrl && (
                <>
                  {' '}
                  <a
                    href={credit.sourceUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-0.5 text-sky-700 hover:underline [unicode-bidi:isolate]"
                    dir="ltr"
                  >
                    <span>Source</span>
                    <ExternalLink className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                  </a>
                </>
              )}
            </p>
          ) : null
        ) : (
          <p className="text-[10.5px] font-semibold text-slate-600 leading-snug">
            {isAr ? (
              <>
                رسم توضيحي • الصورة المرجعية قيد الإضافة{' '}
                <span
                  dir="ltr"
                  className="inline-block [unicode-bidi:isolate] text-slate-500 break-all"
                >
                  ({credit.path})
                </span>
              </>
            ) : (
              <>
                Schematic view • Reference image pending{' '}
                <span
                  dir="ltr"
                  className="inline-block [unicode-bidi:isolate] text-slate-500 break-all"
                >
                  ({credit.path})
                </span>
              </>
            )}
          </p>
        )}
      </div>
    </div>
  );
};

export interface RealityBridgeViewerProps {
  isAr: boolean;
  mode: 'training' | 'exam';
  submitted: boolean;
  title?: string;
  subtitle: React.ReactNode;
  accentBorderClass?: string;
  accentIconBgClass?: string;
  accentIconTextClass?: string;
  lockedTitle?: string;
  lockedDescription?: React.ReactNode;
  ariaLabel?: string;
  testId?: string;
  lockedTestId?: string;
  children: React.ReactNode;
}

/**
 * Shared Reality Bridge section shell.
 * Enforces strict Exam Mode post-submit locking (`mode === 'exam' && !submitted`)
 * across every simulation that mounts it.
 */
export const RealityBridgeViewer: React.FC<RealityBridgeViewerProps> = ({
  isAr,
  mode,
  submitted,
  title,
  subtitle,
  accentBorderClass = 'border-emerald-200',
  accentIconBgClass = 'bg-emerald-100',
  accentIconTextClass = 'text-emerald-700',
  lockedTitle,
  lockedDescription,
  ariaLabel,
  testId = 'reality-bridge-viewer',
  lockedTestId = 'reality-bridge-locked',
  children,
}) => {
  const locked = mode === 'exam' && !submitted;

  return (
    <section
      data-testid={testId}
      aria-label={
        ariaLabel ?? (isAr ? 'جسر الواقع المخبري' : 'Laboratory Reality Bridge')
      }
      className={`rounded-2xl border ${accentBorderClass} bg-white p-3.5 sm:p-4 space-y-3`}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`w-8 h-8 rounded-xl ${accentIconBgClass} ${accentIconTextClass} flex items-center justify-center shrink-0`}
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-slate-900">
              {title ?? (isAr ? 'جسر الواقع المخبري' : 'Laboratory Reality Bridge')}
            </h3>
            <p className="text-[11.5px] font-semibold text-slate-500">{subtitle}</p>
          </div>
        </div>
        {locked && (
          <span
            data-testid={lockedTestId}
            className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-300 px-2.5 py-1 text-[11px] font-extrabold text-amber-900"
          >
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            {isAr ? 'مقفل حتى التسليم' : 'Locked Until Submit'}
          </span>
        )}
      </div>

      {locked ? (
        <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 p-4 text-center space-y-1">
          <p className="text-xs font-extrabold text-amber-950">
            {lockedTitle ??
              (isAr
                ? 'وضع الامتحان يُخفي صور المقارنة المرجعية حتى اعتماد التقرير'
                : 'Exam Mode hides reference comparison images until you submit')}
          </p>
          {lockedDescription && (
            <p className="text-[11px] font-semibold text-amber-800">
              {lockedDescription}
            </p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{children}</div>
      )}
    </section>
  );
};

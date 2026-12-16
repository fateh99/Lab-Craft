import { RefreshCw, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

export interface PwaUpdateBannerProps {
  open: boolean;
  onRefresh: () => void;
  onDismiss: () => void;
}

/**
 * Clean, non-intrusive bilingual toast/banner displayed when a new LabCraft
 * deployment activates while the user is mid-experiment.
 */
export function PwaUpdateBanner({
  open,
  onRefresh,
  onDismiss,
}: PwaUpdateBannerProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  if (!open) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="pwa-update-banner"
      className="fixed top-[4.25rem] sm:top-auto sm:bottom-5 inset-x-3 sm:inset-x-0 z-[95] mx-auto max-w-md pointer-events-none"
    >
      <div className="pointer-events-auto flex items-center justify-between gap-3 rounded-2xl border border-sky-200/90 bg-white/95 px-3.5 py-2.5 shadow-[0_12px_30px_rgba(13,42,99,0.14)] backdrop-blur-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-[#0284c7] border border-sky-100"
          >
            <RefreshCw className="h-4 w-4" />
          </span>
          <p className="text-xs sm:text-sm font-semibold text-[#0d2a63] leading-snug truncate">
            {isAr ? 'يتوفر تحديث جديد' : 'New update available'}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            data-testid="pwa-update-refresh-btn"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0284c7] px-3 py-1.5 text-xs sm:text-sm font-bold text-white shadow-xs transition hover:bg-[#0369a1] active:scale-[0.98] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isAr ? 'تحديث الآن' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={onDismiss}
            data-testid="pwa-update-dismiss-btn"
            aria-label={isAr ? 'إغلاق إشعار التحديث' : 'Dismiss update notice'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

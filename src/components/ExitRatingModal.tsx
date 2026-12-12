import { useEffect, useState } from 'react';
import { LogOut, Sparkles, Star, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { labAudio } from '../utils/audio';
import { loadExitRating, saveExitRating } from '../engine/exitSessionEngine';

interface ExitRatingModalProps {
  open: boolean;
  onClose: () => void;
  onConfirmExit: () => void;
}

const STAR_VALUES = [1, 2, 3, 4, 5] as const;

const RATING_LABELS_AR: Record<number, string> = {
  1: 'نحتاج لتحسين التجربة',
  2: 'مقبول ويمكن تطويره',
  3: 'تجربة جيدة ومفيدة',
  4: 'رائع جداً وممتع',
  5: 'ممتاز — محاكاة مخبرية احترافية!',
};

const RATING_LABELS_EN: Record<number, string> = {
  1: 'Needs improvement',
  2: 'Fair — room to grow',
  3: 'Good and helpful',
  4: 'Great lab experience',
  5: 'Excellent — professional lab craft!',
};

export function ExitRatingModal({
  open,
  onClose,
  onConfirmExit,
}: ExitRatingModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const [selectedRating, setSelectedRating] = useState<number>(0);
  const [hoveredRating, setHoveredRating] = useState<number>(0);

  useEffect(() => {
    if (!open) return;
    const saved = loadExitRating();
    setSelectedRating(saved?.rating ?? 0);
    setHoveredRating(0);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        labAudio.playClick();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activeStars = hoveredRating || selectedRating;
  const ratingCaption =
    activeStars > 0
      ? isAr
        ? RATING_LABELS_AR[activeStars]
        : RATING_LABELS_EN[activeStars]
      : isAr
        ? 'اختر تقييمك من 1 إلى 5 نجوم (اختياري)'
        : 'Tap 1 to 5 stars to rate your session (optional)';

  const handleConfirm = () => {
    labAudio.playClick();
    if (selectedRating >= 1 && selectedRating <= 5) {
      saveExitRating(selectedRating);
    }
    onConfirmExit();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="exit-rating-modal-title"
      data-testid="exit-rating-modal"
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          labAudio.playClick();
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md rounded-3xl bg-[#FFFDF9] border-2 border-slate-200 border-b-4 shadow-2xl overflow-hidden">
        {/* Header with explicit flex spacing so the QA badge and X close icon never overlap in RTL or LTR */}
        <div
          data-testid="exit-modal-header"
          className="px-5 pt-5 pb-4 border-b border-slate-200/80 bg-gradient-to-br from-sky-50/80 via-[#FFFDF9] to-amber-50/50 flex items-center justify-between gap-3"
        >
          <span
            data-testid="exit-modal-qa-badge"
            className="inline-flex items-center gap-1.5 min-w-0 px-3 py-1.5 rounded-full bg-sky-100/90 border border-sky-200/90 text-sky-900 text-xs font-extrabold leading-none"
          >
            <Sparkles
              className="w-3.5 h-3.5 text-sky-600 shrink-0"
              aria-hidden="true"
            />
            <span className="truncate">
              {isAr ? 'تقييم الجودة والتجربة' : 'QA & User Experience'}
            </span>
          </span>

          <button
            type="button"
            data-testid="exit-modal-close-btn"
            aria-label={isAr ? 'إغلاق نافذة الخروج' : 'Close exit dialog'}
            onClick={() => {
              labAudio.playClick();
              onClose();
            }}
            className="tactile-btn w-9 h-9 rounded-xl bg-white border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50 flex items-center justify-center shrink-0 transition-transform duration-150 active:scale-95 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-5 space-y-5">
          <div className="text-start">
            <h2
              id="exit-rating-modal-title"
              className="text-lg sm:text-xl font-extrabold text-slate-900 leading-snug"
            >
              {isAr
                ? 'هل تود مغادرة مختبر LabCraft؟'
                : 'Leave LabCraft Lab Session?'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              {isAr
                ? 'سيتم حفظ تقدمك ونقاط الخبرة تلقائياً. شاركنا تقييمك السريع للتجربة المخبرية قبل الخروج.'
                : 'Your lab progress and XP are saved automatically. Share a quick star rating before leaving.'}
            </p>
          </div>

          {/* 5-Star QA Rating Selector */}
          <div className="rounded-2xl bg-slate-50/90 border border-slate-200/90 p-4 text-center">
            <div
              role="radiogroup"
              aria-label={
                isAr ? 'تقييم جودة تجربة المختبر' : 'Rate your LabCraft experience'
              }
              className="flex items-center justify-center gap-2"
            >
              {STAR_VALUES.map((star) => {
                const isFilled = star <= activeStars;
                return (
                  <button
                    key={star}
                    type="button"
                    role="radio"
                    aria-checked={selectedRating === star}
                    data-testid={`exit-star-${star}`}
                    aria-label={
                      isAr ? `${star} من 5 نجوم` : `${star} out of 5 stars`
                    }
                    onMouseEnter={() => setHoveredRating(star)}
                    onMouseLeave={() => setHoveredRating(0)}
                    onClick={() => {
                      labAudio.playClick();
                      setSelectedRating(star);
                    }}
                    className={`w-11 h-11 rounded-xl flex items-center justify-center transition-all duration-150 cursor-pointer active:scale-90 focus-visible:outline-2 focus-visible:outline-sky-500 ${
                      isFilled
                        ? 'bg-amber-50 border-2 border-amber-300 text-amber-500 shadow-xs'
                        : 'bg-white border-2 border-slate-200 text-slate-300 hover:border-amber-200 hover:text-amber-400'
                    }`}
                  >
                    <Star
                      className={`w-6 h-6 ${isFilled ? 'fill-amber-400 text-amber-500' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
            <p
              data-testid="exit-rating-caption"
              className={`mt-2.5 text-xs font-bold ${
                activeStars > 0 ? 'text-amber-700' : 'text-slate-500'
              }`}
            >
              {ratingCaption}
            </p>
          </div>

          {/* Footer Actions */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              data-testid="exit-modal-stay-btn"
              onClick={() => {
                labAudio.playClick();
                onClose();
              }}
              className="tactile-btn px-4 py-2.5 rounded-xl bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-bold text-sm cursor-pointer transition-transform duration-150 active:scale-95"
            >
              {isAr ? 'البقاء في المختبر' : 'Stay in Lab'}
            </button>

            <button
              type="button"
              data-testid="exit-modal-confirm-btn"
              onClick={handleConfirm}
              className="tactile-btn px-5 py-2.5 rounded-xl bg-rose-600 border-rose-700 text-white hover:bg-rose-700 font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-transform duration-150 active:scale-95"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{isAr ? 'نعم، خروج' : 'Yes, Exit'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

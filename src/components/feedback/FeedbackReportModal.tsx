import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bug,
  FlaskConical,
  Lightbulb,
  Palette,
  Send,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useFirebase } from '../../firebase/FirebaseContext';
import {
  FEEDBACK_CONTACT_MAX,
  FEEDBACK_MESSAGE_MAX,
  FEEDBACK_MESSAGE_MIN,
  FEEDBACK_TYPES,
  FEEDBACK_TYPE_LABELS,
  FeedbackContextSnapshot,
  FeedbackReportType,
  captureAutoFeedbackMetadata,
  getFeedbackCooldownRemainingMs,
  submitFeedbackReport,
} from '../../firebase/feedbackReports';
import { labAudio } from '../../utils/audio';
import { renderChemBidi } from '../common/ChemText';

interface FeedbackReportModalProps {
  open: boolean;
  onClose: () => void;
  onSubmitted: () => void;
  context: FeedbackContextSnapshot;
}

const TYPE_ICONS: Record<FeedbackReportType, typeof Bug> = {
  technical: Bug,
  scientific: FlaskConical,
  design: Palette,
  suggestion: Lightbulb,
};

const TYPE_ACTIVE_CLASSES: Record<FeedbackReportType, string> = {
  technical: 'bg-rose-50 border-rose-500 text-rose-800 ring-2 ring-rose-200',
  scientific: 'bg-amber-50 border-amber-500 text-amber-900 ring-2 ring-amber-200',
  design: 'bg-indigo-50 border-indigo-500 text-indigo-800 ring-2 ring-indigo-200',
  suggestion: 'bg-emerald-50 border-emerald-500 text-emerald-800 ring-2 ring-emerald-200',
};

export function FeedbackReportModal({
  open,
  onClose,
  onSubmitted,
  context,
}: FeedbackReportModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const { user } = useFirebase();

  const [type, setType] = useState<FeedbackReportType>('technical');
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [metaPreview, setMetaPreview] = useState(() =>
    captureAutoFeedbackMetadata(context)
  );

  // Refresh metadata snapshot & cooldown countdown whenever modal opens
  useEffect(() => {
    if (!open) return;
    setErrorText(null);
    setMetaPreview(captureAutoFeedbackMetadata(context));
    if (user?.email && !contact) {
      setContact('');
    }
    const tick = () => {
      const remMs = getFeedbackCooldownRemainingMs();
      setCooldownSec(remMs > 0 ? Math.ceil(remMs / 1000) : 0);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, context.labId, context.labMode, context.stageIndex, context.lang]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const trimmedLen = message.trim().length;
  const canSubmit =
    !submitting &&
    cooldownSec === 0 &&
    trimmedLen >= FEEDBACK_MESSAGE_MIN &&
    trimmedLen <= FEEDBACK_MESSAGE_MAX;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorText(null);

    if (trimmedLen < FEEDBACK_MESSAGE_MIN) {
      setErrorText(
        isAr
          ? `يرجى كتابة ${FEEDBACK_MESSAGE_MIN} أحرف على الأقل لوصف الملاحظة.`
          : `Please enter at least ${FEEDBACK_MESSAGE_MIN} characters.`
      );
      return;
    }

    setSubmitting(true);
    const res = await submitFeedbackReport({
      type,
      message,
      contact: contact.trim() || undefined,
      context,
      user,
    });
    setSubmitting(false);

    if (res.ok) {
      labAudio.playSuccess();
      setMessage('');
      setContact('');
      setType('technical');
      setCooldownSec(30);
      onSubmitted();
      onClose();
      return;
    }

    labAudio.playError();
    if (res.reason === 'cooldown') {
      const rem = Math.ceil(getFeedbackCooldownRemainingMs() / 1000);
      setCooldownSec(Math.max(1, rem));
      setErrorText(
        isAr
          ? `يرجى الانتظار ${Math.max(1, rem)} ثانية قبل إرسال بلاغ آخر.`
          : `Please wait ${Math.max(1, rem)}s before sending another report.`
      );
    } else if (res.reason === 'offline') {
      setErrorText(
        isAr
          ? 'يبدو أنك غير متصل بالإنترنت حالياً. يرجى المحاولة عند عودة الاتصال.'
          : 'You appear to be offline right now. Please try again when connected.'
      );
    } else if (res.reason === 'permission_denied') {
      setErrorText(
        isAr
          ? 'تعذّر إرسال البلاغ بسبب صلاحيات قاعدة البيانات.'
          : 'Could not submit report due to database permissions.'
      );
    } else {
      setErrorText(
        isAr
          ? 'حدث خطأ أثناء إرسال البلاغ. حاول مرة أخرى.'
          : 'An error occurred while sending your report. Please try again.'
      );
    }
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      data-testid="feedback-report-modal"
      className="fixed inset-0 z-[110] bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedback-modal-title"
        className="w-full max-w-lg max-h-[calc(100dvh-20px)] flex flex-col rounded-3xl bg-white border-2 border-slate-200 shadow-2xl overflow-hidden text-slate-900"
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50/90">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
              <Bug className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="feedback-modal-title"
                className="text-sm sm:text-base font-extrabold text-slate-900 truncate"
              >
                {isAr ? 'بلاغ / ملاحظة' : 'Report / Feedback'}
              </h2>
              <p className="text-[11px] font-medium text-slate-500 truncate">
                {isAr
                  ? 'نرفق تفاصيل المختبر والشاشة تلقائياً لتسريع الإصلاح'
                  : 'Lab and screen details are attached automatically'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="w-8 h-8 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-3"
        >
          {/* Auto-captured context preview pill */}
          <div className="rounded-xl bg-slate-100/90 border border-slate-200 px-3 py-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] font-bold text-slate-700">
            <span className="truncate max-w-[220px]">
              {renderChemBidi(metaPreview.labTitle, isAr, 'font-lab-mono')}
            </span>
            {metaPreview.stageIndex && (
              <span className="inline-flex items-center gap-1.5 max-w-[160px]">
                <span className="text-slate-300" aria-hidden="true">•</span>
                <span className="truncate">
                  {renderChemBidi(metaPreview.stageIndex, isAr, 'font-lab-mono')}
                </span>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="text-slate-300" aria-hidden="true">•</span>
              <span>
                {metaPreview.labMode === 'exam'
                  ? isAr
                    ? 'امتحان'
                    : 'Exam'
                  : isAr
                    ? 'تدريب'
                    : 'Training'}
              </span>
            </span>
            <span
              dir="ltr"
              className="font-lab-mono text-[10px] px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 whitespace-nowrap"
            >
              {metaPreview.viewport} • {metaPreview.orientation}
            </span>
          </div>

          {/* Issue Type Selector */}
          <div className="space-y-1.5">
            <label className="block text-xs font-extrabold text-slate-800">
              {isAr ? 'نوع البلاغ' : 'Report Type'}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {FEEDBACK_TYPES.map((itemType) => {
                const Icon = TYPE_ICONS[itemType];
                const active = type === itemType;
                return (
                  <button
                    key={itemType}
                    type="button"
                    data-testid={`feedback-type-${itemType}`}
                    aria-pressed={active}
                    onClick={() => {
                      labAudio.playClick();
                      setType(itemType);
                    }}
                    className={`rounded-xl border-2 px-2 py-2 flex flex-col items-center justify-center gap-1 text-[11px] font-extrabold transition-all cursor-pointer ${
                      active
                        ? TYPE_ACTIVE_CLASSES[itemType]
                        : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="leading-tight text-center">
                      {isAr
                        ? FEEDBACK_TYPE_LABELS[itemType].ar
                        : FEEDBACK_TYPE_LABELS[itemType].en}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Message Textarea */}
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="feedback-message-input"
                className="text-xs font-extrabold text-slate-800"
              >
                {isAr ? 'وصف المشكلة أو الملاحظة' : 'Description'} *
              </label>
              <span
                dir="ltr"
                className={`font-lab-mono text-[10px] font-bold tabular-nums ${
                  trimmedLen >= FEEDBACK_MESSAGE_MAX
                    ? 'text-rose-600'
                    : trimmedLen >= FEEDBACK_MESSAGE_MIN
                      ? 'text-emerald-600'
                      : 'text-slate-400'
                }`}
              >
                {message.length} / {FEEDBACK_MESSAGE_MAX}
              </span>
            </div>
            <textarea
              id="feedback-message-input"
              data-testid="feedback-message-input"
              rows={4}
              maxLength={FEEDBACK_MESSAGE_MAX}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                isAr
                  ? 'اشرح بإيجاز ما حدث أو ما تقترح تحسينه...'
                  : 'Briefly describe what happened or what could be improved...'
              }
              className="w-full rounded-2xl border-2 border-slate-200 focus:border-sky-500 focus:outline-none px-3 py-2 text-xs sm:text-sm font-medium text-slate-900 placeholder:text-slate-400 resize-y min-h-[88px]"
            />
          </div>

          {/* Optional Contact Field (prominent for guests, editable for signed-in users) */}
          <div className="space-y-1">
            <label
              htmlFor="feedback-contact-input"
              className="block text-xs font-extrabold text-slate-800"
            >
              {user
                ? isAr
                  ? 'وسيلة تواصل إضافية (اختياري)'
                  : 'Additional contact (optional)'
                : isAr
                  ? 'اسمك أو بريدك أو حسابك للتواصل (اختياري)'
                  : 'Name, email, or handle for follow-up (optional)'}
            </label>
            <input
              id="feedback-contact-input"
              data-testid="feedback-contact-input"
              type="text"
              maxLength={FEEDBACK_CONTACT_MAX}
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder={
                user?.email
                  ? user.email
                  : isAr
                    ? 'مثال: @username أو name@example.com'
                    : 'e.g. @username or name@example.com'
              }
              className="w-full rounded-xl border-2 border-slate-200 focus:border-sky-500 focus:outline-none px-3 py-2 text-xs sm:text-sm font-medium text-slate-900 placeholder:text-slate-400"
            />
          </div>

          {errorText && (
            <div
              role="alert"
              data-testid="feedback-error-alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 flex items-start gap-2 text-xs font-bold text-rose-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorText}</span>
            </div>
          )}

          {/* Footer Submit Row */}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="h-9 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold cursor-pointer disabled:opacity-50"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              data-testid="feedback-submit-btn"
              disabled={!canSubmit}
              className="tactile-btn h-9 px-4 rounded-xl bg-sky-500 hover:bg-sky-600 border-sky-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {submitting
                  ? isAr
                    ? 'جارٍ الإرسال...'
                    : 'Sending...'
                  : cooldownSec > 0
                    ? isAr
                      ? `انتظر (${cooldownSec} ث)`
                      : `Wait (${cooldownSec}s)`
                    : isAr
                      ? 'إرسال البلاغ'
                      : 'Send Report'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

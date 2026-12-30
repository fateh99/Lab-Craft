import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Inbox,
  Loader2,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import {
  FEEDBACK_STATUSES,
  FEEDBACK_STATUS_LABELS,
  FEEDBACK_TYPES,
  FEEDBACK_TYPE_LABELS,
  FeedbackReportRecord,
  FeedbackReportStatus,
  FeedbackReportType,
  deleteFeedbackReport,
  formatFeedbackAiSummary,
  updateFeedbackReportStatus,
} from '../../firebase/feedbackReports';
import { labAudio } from '../../utils/audio';
import { renderChemBidi } from '../common/ChemText';

interface AdminReportsInboxModalProps {
  open: boolean;
  onClose: () => void;
  reports: FeedbackReportRecord[];
  loading: boolean;
  errorCode: 'offline' | 'permission_denied' | 'error' | null;
}

const STATUS_BADGE_CLASSES: Record<FeedbackReportStatus, string> = {
  new: 'bg-rose-100 text-rose-800 border-rose-200',
  in_progress: 'bg-amber-100 text-amber-900 border-amber-200',
  resolved: 'bg-emerald-100 text-emerald-800 border-emerald-200',
};

const TYPE_BADGE_CLASSES: Record<FeedbackReportType, string> = {
  technical: 'bg-rose-50 text-rose-700 border-rose-200',
  scientific: 'bg-amber-50 text-amber-800 border-amber-200',
  design: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  suggestion: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export function AdminReportsInboxModal({
  open,
  onClose,
  reports,
  loading,
  errorCode,
}: AdminReportsInboxModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const [statusFilter, setStatusFilter] = useState<
    'all' | FeedbackReportStatus
  >('all');
  const [typeFilter, setTypeFilter] = useState<'all' | FeedbackReportType>(
    'all'
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!copiedId) return;
    const id = window.setTimeout(() => setCopiedId(null), 1800);
    return () => window.clearTimeout(id);
  }, [copiedId]);

  const counts = useMemo(() => {
    const out: Record<'all' | FeedbackReportStatus, number> = {
      all: reports.length,
      new: 0,
      in_progress: 0,
      resolved: 0,
    };
    for (const r of reports) {
      out[r.status] += 1;
    }
    return out;
  }, [reports]);

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (typeFilter !== 'all' && r.type !== typeFilter) return false;
      return true;
    });
  }, [reports, statusFilter, typeFilter]);

  if (!open) return null;

  const handleStatusChange = async (
    reportId: string,
    nextStatus: FeedbackReportStatus
  ) => {
    setBusyId(reportId);
    const ok = await updateFeedbackReportStatus(reportId, nextStatus);
    setBusyId(null);
    if (ok) labAudio.playClick();
    else labAudio.playError();
  };

  const handleDelete = async (reportId: string) => {
    setBusyId(reportId);
    const ok = await deleteFeedbackReport(reportId);
    setBusyId(null);
    setConfirmDeleteId(null);
    if (ok) labAudio.playSoftPop();
    else labAudio.playError();
  };

  const handleCopySummary = async (report: FeedbackReportRecord) => {
    const summary = formatFeedbackAiSummary(report);
    try {
      await navigator.clipboard.writeText(summary);
      labAudio.playClick();
      setCopiedId(report.id);
    } catch {
      // Fallback textarea copy for restricted iframe contexts
      try {
        const el = document.createElement('textarea');
        el.value = summary;
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
        labAudio.playClick();
        setCopiedId(report.id);
      } catch {
        labAudio.playError();
      }
    }
  };

  const formatTimestamp = (ms: number) => {
    try {
      return new Intl.DateTimeFormat(isAr ? 'ar-SA' : 'en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(ms));
    } catch {
      return new Date(ms).toLocaleString();
    }
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      data-testid="admin-reports-inbox-modal"
      className="fixed inset-0 z-[115] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-inbox-title"
        className="w-full max-w-4xl max-h-[calc(100dvh-16px)] sm:max-h-[88dvh] flex flex-col rounded-3xl bg-slate-50 border-2 border-slate-200 shadow-2xl overflow-hidden text-slate-900"
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-2 px-4 py-2.5 bg-white border-b border-slate-200">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-slate-900 text-sky-400 flex items-center justify-center shrink-0">
              <Inbox className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2
              id="admin-inbox-title"
              className="text-sm sm:text-base font-extrabold text-slate-900 truncate"
            >
              {isAr ? 'لوحة البلاغات' : 'Reports Inbox'}
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200 font-lab-mono text-[11px] font-extrabold shrink-0">
              {counts.new} {isAr ? 'جديد' : 'new'}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Filter Bar: Status Tabs + Type Filter Pills */}
        <div className="shrink-0 px-3 sm:px-4 py-2 bg-white/95 border-b border-slate-200 space-y-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(['all', ...FEEDBACK_STATUSES] as const).map((statusKey) => {
              const active = statusFilter === statusKey;
              const label =
                statusKey === 'all'
                  ? isAr
                    ? 'الكل'
                    : 'All'
                  : isAr
                    ? FEEDBACK_STATUS_LABELS[statusKey].ar
                    : FEEDBACK_STATUS_LABELS[statusKey].en;
              return (
                <button
                  key={statusKey}
                  type="button"
                  data-testid={`inbox-status-tab-${statusKey}`}
                  onClick={() => {
                    labAudio.playClick();
                    setStatusFilter(statusKey);
                  }}
                  className={`shrink-0 px-3 py-1 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                  }`}
                >
                  <span>{label}</span>
                  <span
                    className={`font-lab-mono text-[10px] px-1.5 py-0.2 rounded-full ${
                      active ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
                    }`}
                  >
                    {counts[statusKey]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {(['all', ...FEEDBACK_TYPES] as const).map((tKey) => {
              const active = typeFilter === tKey;
              const label =
                tKey === 'all'
                  ? isAr
                    ? 'كل الأنواع'
                    : 'All types'
                  : isAr
                    ? FEEDBACK_TYPE_LABELS[tKey].ar
                    : FEEDBACK_TYPE_LABELS[tKey].en;
              return (
                <button
                  key={tKey}
                  type="button"
                  data-testid={`inbox-type-filter-${tKey}`}
                  onClick={() => {
                    labAudio.playClick();
                    setTypeFilter(tKey);
                  }}
                  className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-bold border cursor-pointer transition-colors ${
                    active
                      ? 'bg-sky-600 text-white border-sky-700'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-sky-300'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Reports List */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-2.5">
          {errorCode && (
            <div
              role="alert"
              className="rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-3 flex items-start gap-2 text-xs font-bold text-amber-900"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {errorCode === 'permission_denied'
                  ? isAr
                    ? 'تم رفض القراءة — تأكد من نشر firestore.rules مع معرّف UID الصحيح لحساب الأدمن.'
                    : 'Permission denied — ensure firestore.rules is published with your admin UID.'
                  : errorCode === 'offline'
                    ? isAr
                      ? 'تعذّر الوصول إلى Firestore حالياً (وضع غير متصل).'
                      : 'Cannot reach Firestore right now (offline mode).'
                    : isAr
                      ? 'حدث خطأ أثناء تحميل البلاغات.'
                      : 'Failed to load reports.'}
              </span>
            </div>
          )}

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-sky-600" aria-hidden="true" />
              <span className="text-xs font-bold">
                {isAr ? 'جارٍ تحميل البلاغات...' : 'Loading reports...'}
              </span>
            </div>
          ) : filteredReports.length === 0 ? (
            <div className="py-12 flex flex-col items-center justify-center gap-1.5 text-slate-400">
              <Inbox className="w-8 h-8" aria-hidden="true" />
              <span className="text-sm font-extrabold text-slate-600">
                {isAr ? 'لا توجد بلاغات مطابقة' : 'No matching reports'}
              </span>
            </div>
          ) : (
            filteredReports.map((report) => {
              const isBusy = busyId === report.id;
              const isConfirmingDelete = confirmDeleteId === report.id;
              const isCopied = copiedId === report.id;

              return (
                <article
                  key={report.id}
                  data-testid={`inbox-report-card-${report.id}`}
                  className="rounded-2xl bg-white border-2 border-slate-200 p-3 shadow-xs space-y-2"
                >
                  {/* Card Top Meta Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10.5px] font-extrabold ${TYPE_BADGE_CLASSES[report.type]}`}
                      >
                        {isAr
                          ? FEEDBACK_TYPE_LABELS[report.type].ar
                          : FEEDBACK_TYPE_LABELS[report.type].en}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10.5px] font-extrabold ${STATUS_BADGE_CLASSES[report.status]}`}
                      >
                        {isAr
                          ? FEEDBACK_STATUS_LABELS[report.status].ar
                          : FEEDBACK_STATUS_LABELS[report.status].en}
                      </span>
                      <span
                        dir="ltr"
                        className="font-lab-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700"
                      >
                        {report.viewport} • {report.orientation}
                      </span>
                    </div>

                    <span className="font-lab-mono text-[10.5px] font-bold text-slate-400 shrink-0">
                      {formatTimestamp(report.createdAtMs)}
                    </span>
                  </div>

                  {/* Reporter + Lab / Scene / Mode */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-bold text-slate-600">
                    <span className="inline-flex items-center gap-1 min-w-0">
                      <UserIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                      {report.isGuest ? (
                        <span>
                          {isAr ? 'ضيف' : 'Guest'}
                          {report.contact ? (
                            <>
                              {' '}
                              <span dir="ltr" className="font-lab-mono text-sky-700">
                                ({report.contact})
                              </span>
                            </>
                          ) : null}
                        </span>
                      ) : (
                        <span className="truncate">
                          {report.userName || (isAr ? 'مستخدم' : 'User')}{' '}
                          {report.userEmail && (
                            <span dir="ltr" className="font-lab-mono text-slate-500">
                              ({report.userEmail})
                            </span>
                          )}
                          {report.contact && (
                            <span dir="ltr" className="font-lab-mono text-sky-700">
                              {' '}
                              · {report.contact}
                            </span>
                          )}
                        </span>
                      )}
                    </span>

                    <span className="text-slate-300">|</span>

                    <span className="truncate">
                      {renderChemBidi(report.labTitle, isAr, 'font-lab-mono')}
                      {report.stageIndex ? (
                        <>
                          {' '}
                          · {renderChemBidi(report.stageIndex, isAr, 'font-lab-mono')}
                        </>
                      ) : null}
                      {' '}
                      ·{' '}
                      <span className="text-slate-800">
                        {report.labMode === 'exam'
                          ? isAr
                            ? 'امتحان'
                            : 'Exam'
                          : isAr
                            ? 'تدريب'
                            : 'Training'}
                      </span>
                    </span>
                  </div>

                  {/* Report Message */}
                  <p className="text-xs sm:text-sm font-medium text-slate-900 whitespace-pre-wrap break-words bg-slate-50 rounded-xl px-3 py-2 border border-slate-100 leading-relaxed">
                    {report.message}
                  </p>

                  {/* Actions Row: Status Toggles + Copy AI Summary + Delete */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <div className="flex flex-wrap items-center gap-1">
                      {FEEDBACK_STATUSES.map((st) => {
                        const active = report.status === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            disabled={isBusy || active}
                            onClick={() => handleStatusChange(report.id, st)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition-colors cursor-pointer disabled:cursor-default ${
                              active
                                ? STATUS_BADGE_CLASSES[st]
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100 disabled:opacity-50'
                            }`}
                          >
                            {isAr
                              ? FEEDBACK_STATUS_LABELS[st].ar
                              : FEEDBACK_STATUS_LABELS[st].en}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        data-testid={`inbox-copy-ai-${report.id}`}
                        onClick={() => handleCopySummary(report)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border inline-flex items-center gap-1 cursor-pointer transition-colors ${
                          isCopied
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                            : 'bg-sky-50 hover:bg-sky-100 border-sky-200 text-sky-800'
                        }`}
                      >
                        {isCopied ? (
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {isCopied
                            ? isAr
                              ? 'تم النسخ'
                              : 'Copied'
                            : isAr
                              ? 'نسخ ملخص للـ AI'
                              : 'Copy AI Summary'}
                        </span>
                      </button>

                      {isConfirmingDelete ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(report.id)}
                            className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                          >
                            {isAr ? 'تأكيد' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold cursor-pointer"
                          >
                            {isAr ? 'لا' : 'No'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(report.id)}
                          aria-label={isAr ? 'حذف البلاغ' : 'Delete report'}
                          className="px-2 py-1 rounded-lg bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-slate-500 hover:text-rose-700 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isAr ? 'حذف' : 'Delete'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

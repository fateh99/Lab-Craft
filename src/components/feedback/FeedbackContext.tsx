import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useFirebase } from '../../firebase/FirebaseContext';
import {
  FeedbackLabMode,
  FeedbackReportRecord,
  isFeedbackAdminUser,
  subscribeFeedbackReports,
} from '../../firebase/feedbackReports';
import { FeedbackReportModal } from './FeedbackReportModal';
import { AdminReportsInboxModal } from './AdminReportsInboxModal';

export interface FeedbackOpenOverrides {
  labId?: string | null;
  labTitle?: string | null;
  stageIndex?: string | null;
  labMode?: FeedbackLabMode | null;
}

interface FeedbackContextValue {
  openFeedback: (overrides?: FeedbackOpenOverrides) => void;
  openInbox: () => void;
  isFeedbackAdmin: boolean;
  unreadCount: number;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

interface FeedbackProviderProps {
  children: React.ReactNode;
  activeLabId?: string | null;
  activeLabTitle?: string | null;
  activeLabMode?: FeedbackLabMode;
}

export function FeedbackProvider({
  children,
  activeLabId,
  activeLabTitle,
  activeLabMode = 'training',
}: FeedbackProviderProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const { user, authReady } = useFirebase();

  const isFeedbackAdmin = useMemo(() => isFeedbackAdminUser(user), [user]);

  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackOverrides, setFeedbackOverrides] =
    useState<FeedbackOpenOverrides | null>(null);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [reports, setReports] = useState<FeedbackReportRecord[]>([]);
  const [reportsError, setReportsError] = useState<
    'offline' | 'permission_denied' | 'error' | null
  >(null);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Subscribe to feedback_reports STRICTLY for the verified admin account.
  // Zero reads for guests or regular learners.
  useEffect(() => {
    if (!authReady || !isFeedbackAdmin) {
      setReports([]);
      setReportsError(null);
      setReportsLoading(false);
      setInboxOpen(false);
      return;
    }

    setReportsLoading(true);
    setReportsError(null);
    const unsub = subscribeFeedbackReports(
      (items) => {
        setReports(items);
        setReportsError(null);
        setReportsLoading(false);
      },
      (code) => {
        setReportsError(code);
        setReportsLoading(false);
      }
    );
    return () => unsub();
  }, [authReady, isFeedbackAdmin]);

  // Auto-dismiss success toast
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(id);
  }, [toast]);

  const unreadCount = useMemo(
    () => reports.filter((r) => r.status === 'new').length,
    [reports]
  );

  const openFeedback = useCallback((overrides?: FeedbackOpenOverrides) => {
    setFeedbackOverrides(overrides ?? null);
    setFeedbackOpen(true);
  }, []);

  const closeFeedback = useCallback(() => {
    setFeedbackOpen(false);
    setFeedbackOverrides(null);
  }, []);

  const openInbox = useCallback(() => {
    if (!isFeedbackAdmin) return;
    setInboxOpen(true);
  }, [isFeedbackAdmin]);

  const closeInbox = useCallback(() => {
    setInboxOpen(false);
  }, []);

  const handleSubmitted = useCallback(() => {
    setToast(
      isAr
        ? 'تم استلام بلاغك — شكراً لمساعدتك في تطوير LabCraft!'
        : 'Report received — thank you for helping improve LabCraft!'
    );
  }, [isAr]);

  const value = useMemo<FeedbackContextValue>(
    () => ({
      openFeedback,
      openInbox,
      isFeedbackAdmin,
      unreadCount,
    }),
    [openFeedback, openInbox, isFeedbackAdmin, unreadCount]
  );

  const resolvedLabId = feedbackOverrides?.labId ?? activeLabId ?? 'catalog';
  const resolvedLabTitle =
    feedbackOverrides?.labTitle ??
    activeLabTitle ??
    (resolvedLabId === 'catalog'
      ? isAr
        ? 'فهرس مختبرات LabCraft'
        : 'LabCraft Catalog'
      : resolvedLabId);
  const resolvedMode: FeedbackLabMode =
    feedbackOverrides?.labMode ?? activeLabMode;

  return (
    <FeedbackContext.Provider value={value}>
      {children}

      <FeedbackReportModal
        open={feedbackOpen}
        onClose={closeFeedback}
        onSubmitted={handleSubmitted}
        context={{
          labId: resolvedLabId,
          labTitle: resolvedLabTitle,
          stageIndex: feedbackOverrides?.stageIndex ?? null,
          labMode: resolvedMode,
          lang,
        }}
      />

      {isFeedbackAdmin && (
        <AdminReportsInboxModal
          open={inboxOpen}
          onClose={closeInbox}
          reports={reports}
          loading={reportsLoading}
          errorCode={reportsError}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="feedback-success-toast"
          dir={isAr ? 'rtl' : 'ltr'}
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[120] max-w-[calc(100vw-24px)] rounded-2xl bg-emerald-600 text-white border-2 border-emerald-700 shadow-2xl px-4 py-2.5 flex items-center gap-2 text-xs sm:text-sm font-extrabold"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">
            {isAr ? (
              <>
                تم استلام بلاغك — شكراً لمساعدتك في تطوير{' '}
                <span dir="ltr" className="inline-block font-lab-mono">
                  LabCraft
                </span>
                !
              </>
            ) : (
              toast
            )}
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label={isAr ? 'إغلاق الإشعار' : 'Dismiss notification'}
            className="p-0.5 rounded-lg hover:bg-emerald-700/70 shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </FeedbackContext.Provider>
  );
}

export function useFeedbackOptional(): FeedbackContextValue | null {
  return useContext(FeedbackContext);
}

export function useFeedback(): FeedbackContextValue {
  const ctx = useContext(FeedbackContext);
  if (!ctx) {
    throw new Error('useFeedback must be used inside FeedbackProvider');
  }
  return ctx;
}

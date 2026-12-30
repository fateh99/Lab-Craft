import { useEffect, useRef, useState } from 'react';
import {
  Award,
  Bug,
  Check,
  CheckCircle2,
  Cloud,
  Eye,
  Inbox,
  LogIn,
  LogOut,
  RotateCw,
  ShieldCheck,
  Unlock,
  User as UserIcon,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useFirebase } from '../firebase/FirebaseContext';
import { labAudio } from '../utils/audio';
import { PlayerProgress } from '../types/lab';
import { getMissionById } from '../data/missions';
import { useFeedbackOptional } from './feedback/FeedbackContext';

interface AccountMenuButtonProps {
  progress: PlayerProgress;
  isAdmin?: boolean;
  adminUsername?: string | null;
  simulateNormalUser?: boolean;
  onOpenAdminModal?: () => void;
  onSetSimulateNormalUser?: (simulate: boolean) => void;
  onAdminLogout?: () => void;
  onReset?: () => void;
  onRequestExit?: () => void;
}

export function AccountMenuButton({
  progress,
  isAdmin = false,
  adminUsername = null,
  simulateNormalUser = false,
  onOpenAdminModal,
  onSetSimulateNormalUser,
  onAdminLogout,
  onReset,
  onRequestExit,
}: AccountMenuButtonProps) {
  const { lang, t } = useI18n();
  const isAr = lang === 'ar';
  const feedback = useFeedbackOptional();
  const {
    user,
    authReady,
    signingIn,
    authError,
    recentRuns,
    signInWithGoogle,
    signOutUser,
    clearAuthError,
  } = useFirebase();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const firstName = user
    ? (user.displayName || (isAr ? 'متدرّب' : 'Learner')).split(' ')[0]
    : '';

  const renderAdminDot = () =>
    isAdmin ? (
      <span
        data-testid="mobile-admin-dot"
        aria-hidden="true"
        className="sm:hidden absolute -top-0.5 -end-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white"
      />
    ) : null;

  return (
    <div className="relative shrink-0" ref={menuRef}>
      {/* Trigger Row: Mobile always renders compact w-9 h-9 Avatar/Menu trigger; Desktop preserves exact signed-in/signed-out UI */}
      {user ? (
        <button
          type="button"
          data-testid="firebase-account-btn"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label={isAr ? 'حساب المتدرّب والقائمة' : 'Learner account and menu'}
          onClick={() => {
            labAudio.playClick();
            setMenuOpen((v) => !v);
          }}
          className="relative tactile-btn w-8 h-8 sm:w-auto sm:h-10 p-0 sm:px-2.5 rounded-xl bg-sky-50 border-sky-200 text-sky-900 hover:bg-sky-100/80 flex items-center justify-center gap-1.5 shrink-0 transition-colors cursor-pointer"
        >
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt=""
              referrerPolicy="no-referrer"
              className="w-6 h-6 rounded-lg object-cover border border-sky-200 shrink-0"
            />
          ) : (
            <span className="w-6 h-6 rounded-lg bg-sky-500 text-white flex items-center justify-center shrink-0">
              <UserIcon className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          )}
          <span className="hidden md:inline text-xs font-extrabold max-w-[84px] truncate">
            {firstName}
          </span>
          {renderAdminDot()}
        </button>
      ) : (
        <>
          {/* Mobile (<640px): Always-available Profile & Controls Menu Trigger */}
          <button
            type="button"
            data-testid="mobile-profile-menu-btn"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label={isAr ? 'القائمة والحساب والإعدادات' : 'Account and menu controls'}
            onClick={() => {
              labAudio.playClick();
              setMenuOpen((v) => !v);
            }}
            className="sm:hidden relative tactile-btn w-8 h-8 rounded-xl bg-sky-50 border-sky-200 text-sky-700 hover:bg-sky-100/80 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <UserIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
            {renderAdminDot()}
          </button>

          {/* Desktop (>=640px): Preserve exact existing Sign-In button / loading placeholder */}
          {!authReady ? (
            <div
              aria-hidden="true"
              className="hidden sm:block w-10 h-10 rounded-xl bg-slate-100 border-2 border-slate-200 shrink-0"
            />
          ) : (
            <button
              type="button"
              data-testid="firebase-signin-btn"
              disabled={signingIn}
              onClick={() => {
                labAudio.playClick();
                void signInWithGoogle();
              }}
              aria-label={
                isAr
                  ? 'تسجيل الدخول بحساب Google لحفظ التقدّم'
                  : 'Sign in with Google to sync progress'
              }
              title={
                isAr
                  ? 'تسجيل الدخول بحساب Google لحفظ التقدّم سحابياً'
                  : 'Sign in with Google for cloud progress sync'
              }
              className="hidden sm:flex tactile-btn h-10 px-3 rounded-xl bg-white border-slate-200 text-slate-700 hover:bg-sky-50 hover:border-sky-300 hover:text-sky-700 items-center justify-center gap-1.5 shrink-0 transition-colors disabled:opacity-60 cursor-pointer"
            >
              <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline text-xs font-extrabold whitespace-nowrap">
                {signingIn
                  ? isAr
                    ? 'جارٍ الدخول...'
                    : 'Signing in...'
                  : isAr
                    ? 'دخول'
                    : 'Sign in'}
              </span>
            </button>
          )}
        </>
      )}

      {/* Viewport-Safe Floating Popover Menu (Centered fixed card on mobile, end-aligned logical dropdown on desktop) */}
      {menuOpen && (
        <>
          <div
            aria-hidden="true"
            data-testid="profile-popover-backdrop"
            onClick={() => setMenuOpen(false)}
            className="fixed inset-0 bg-black/20 z-40 sm:hidden"
          />

          <div
            role="menu"
            data-testid="firebase-account-menu"
            className="fixed inset-x-3 top-16 z-50 mx-auto max-w-sm max-h-[calc(100dvh-5rem)] overflow-y-auto sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-2 sm:w-80 sm:max-w-none sm:mx-0 sm:max-h-[82vh] rounded-2xl bg-[#FFFDF9] border-2 border-slate-200 border-b-4 shadow-xl p-3.5"
          >
            {/* 1. User Header (Avatar, Name, Wrapped Email, Compact ADMIN Badge) */}
            <div className="flex items-start gap-2.5 pb-3 border-b border-slate-200/80 min-w-0">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <span className="w-10 h-10 rounded-xl bg-sky-500 text-white flex items-center justify-center shrink-0">
                  <UserIcon className="w-5 h-5" aria-hidden="true" />
                </span>
              )}

              <div className="min-w-0 flex-1 overflow-hidden">
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <div className="text-xs font-extrabold text-slate-900 min-w-0 break-words overflow-hidden">
                    {user
                      ? user.displayName ||
                        (isAr ? 'متدرّب LabCraft' : 'LabCraft Learner')
                      : isAr
                        ? 'متدرّب ضيف'
                        : 'Guest Learner'}
                  </div>
                  {isAdmin && (
                    <span
                      data-testid="popover-admin-badge"
                      className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-lab-mono text-[10px] font-extrabold text-white ${
                        simulateNormalUser ? 'bg-violet-600' : 'bg-emerald-600'
                      }`}
                    >
                      <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>{t('admin.badgeLabel')}</span>
                    </span>
                  )}
                </div>

                {user?.email ? (
                  <div
                    dir="ltr"
                    className="text-[11px] font-medium text-slate-500 min-w-0 break-words overflow-hidden text-start mt-0.5"
                  >
                    {user.email}
                  </div>
                ) : (
                  <div className="text-[11px] font-medium text-slate-500 min-w-0 break-words overflow-hidden mt-0.5">
                    {isAr
                      ? 'سجّل دخولك لمزامنة تقدّمك سحابياً'
                      : 'Sign in to sync your progress across devices'}
                  </div>
                )}

                {!user && authReady && (
                  <button
                    type="button"
                    data-testid="popover-google-signin-btn"
                    disabled={signingIn}
                    onClick={() => {
                      labAudio.playClick();
                      setMenuOpen(false);
                      void signInWithGoogle();
                    }}
                    className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-[11px] font-extrabold transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {signingIn
                        ? isAr
                          ? 'جارٍ الدخول...'
                          : 'Signing in...'
                        : isAr
                          ? 'تسجيل الدخول بـ Google'
                          : 'Sign in with Google'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* 2. Progress Summary Card + Cleanly Wrapped Sync Notice */}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-2.5 py-2 min-w-0 overflow-hidden">
                <div className="text-[10px] font-bold text-slate-500 flex items-center gap-1 min-w-0">
                  <Award className="w-3 h-3 text-amber-500 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {user
                      ? isAr
                        ? 'النقاط السحابية'
                        : 'Cloud XP'
                      : isAr
                        ? 'نقاط الخبرة'
                        : 'Total XP'}
                  </span>
                </div>
                <div className="text-sm font-extrabold font-lab-mono text-slate-900 mt-0.5">
                  {progress.totalXp} XP
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-2.5 py-2 min-w-0 overflow-hidden">
                <div className="text-[10px] font-bold text-slate-500 flex items-center gap-1 min-w-0">
                  <CheckCircle2
                    className="w-3 h-3 text-emerald-600 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">
                    {isAr ? 'التجارب المكتملة' : 'Completed'}
                  </span>
                </div>
                <div className="text-sm font-extrabold font-lab-mono text-slate-900 mt-0.5">
                  {progress.completedMissionIds.length}
                </div>
              </div>
            </div>

            <div className="mt-2.5 rounded-xl bg-sky-50/70 border border-sky-200/70 px-2.5 py-2 flex items-start gap-2 text-[11px] font-bold text-sky-800 min-w-0 overflow-hidden">
              <Cloud className="w-3.5 h-3.5 shrink-0 mt-0.5 text-sky-600" aria-hidden="true" />
              <span className="min-w-0 flex-1 break-words overflow-hidden leading-snug">
                {user
                  ? isAr
                    ? 'تقدّمك محفوظ ومتزامن تلقائياً عبر الأجهزة'
                    : 'Progress automatically synced across devices'
                  : isAr
                    ? 'التقدّم محفوظ محلياً على هذا الجهاز'
                    : 'Progress saved locally on this device'}
              </span>
            </div>

            {user && recentRuns.length > 0 && (
              <div className="mt-2.5 pt-2.5 border-t border-slate-200/80">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 px-1 mb-1.5">
                  {isAr ? 'آخر التجارب المسجّلة' : 'Recent Saved Runs'}
                </div>
                <div className="space-y-1 max-h-28 overflow-y-auto">
                  {recentRuns.slice(0, 4).map((run) => {
                    const mission = getMissionById(run.missionId);
                    const title = mission
                      ? isAr
                        ? mission.title.ar
                        : mission.title.en
                      : run.missionId;
                    return (
                      <div
                        key={run.runId}
                        className="px-2 py-1.5 rounded-lg bg-slate-50 flex items-center justify-between gap-2 text-[11px] min-w-0"
                      >
                        <span className="font-bold text-slate-700 truncate min-w-0">
                          {title}
                        </span>
                        <span
                          className={`font-lab-mono font-extrabold shrink-0 ${
                            run.passed ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {run.score}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {authError && (
              <div
                role="alert"
                className="mt-2.5 rounded-xl bg-rose-50 border border-rose-200 p-2.5 text-[11px] font-semibold text-rose-700 flex items-start justify-between gap-2 min-w-0 overflow-hidden"
              >
                <span className="min-w-0 flex-1 break-words overflow-hidden leading-snug">
                  {authError === 'quota_exceeded' || authError.includes('Quota exceeded')
                    ? isAr
                      ? 'تم تجاوز الحصة اليومية المجانية لقاعدة البيانات، وسيُعاد ضبطها غداً.'
                      : 'Daily free database quota exceeded. It resets tomorrow.'
                    : isAr
                      ? 'تعذّرت مزامنة السحابة مؤقتاً — تقدّمك محفوظ محلياً.'
                      : 'Cloud sync temporarily unavailable — saved locally.'}
                </span>
                <button
                  type="button"
                  onClick={clearAuthError}
                  aria-label={isAr ? 'إغلاق التنبيه' : 'Dismiss notice'}
                  className="text-rose-500 hover:text-rose-800 font-bold shrink-0 px-1 cursor-pointer"
                >
                  ×
                </button>
              </div>
            )}

            {/* 3. Quick Mobile Controls Section (<640px only: ADMIN, Reset, Exit) */}
            <div
              data-testid="mobile-popover-controls"
              className="sm:hidden mt-3 pt-2.5 border-t border-slate-200/80 space-y-1.5"
            >
              {/* Admin Controls Row(s) */}
              {!isAdmin && onOpenAdminModal ? (
                <button
                  type="button"
                  role="menuitem"
                  data-testid="mobile-admin-trigger-btn"
                  onClick={() => {
                    labAudio.playClick();
                    setMenuOpen(false);
                    onOpenAdminModal();
                  }}
                  className="w-full px-2.5 py-2.5 rounded-xl text-xs font-extrabold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <ShieldCheck
                      className="w-4 h-4 text-emerald-600 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate">
                      {isAr ? 'وضع المدير (ADMIN)' : 'Admin Access'}
                    </span>
                  </span>
                  <span className="text-[10px] font-lab-mono font-bold text-slate-400">
                    {t('admin.badgeLabel')}
                  </span>
                </button>
              ) : isAdmin ? (
                <div className="rounded-xl bg-emerald-50/60 border border-emerald-200/80 p-2 space-y-1">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <span className="text-[10px] font-extrabold text-emerald-800 truncate">
                      {t('admin.signedInAs')}:{' '}
                      <span className="font-lab-mono">{adminUsername ?? 'Admin'}</span>
                    </span>
                    {onAdminLogout && (
                      <button
                        type="button"
                        data-testid="mobile-admin-logout-btn"
                        onClick={() => {
                          labAudio.playClick();
                          setMenuOpen(false);
                          onAdminLogout();
                        }}
                        className="text-[10px] font-extrabold text-rose-700 hover:underline shrink-0 cursor-pointer"
                      >
                        {t('admin.logoutBtn')}
                      </button>
                    )}
                  </div>
                  {onSetSimulateNormalUser && (
                    <div className="grid grid-cols-2 gap-1 pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          labAudio.playClick();
                          onSetSimulateNormalUser(false);
                        }}
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                          !simulateNormalUser
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white text-slate-700 border border-slate-200'
                        }`}
                      >
                        <Unlock className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {isAr ? 'فتح الكل' : 'Unlocked'}
                        </span>
                        {!simulateNormalUser && (
                          <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          labAudio.playClick();
                          onSetSimulateNormalUser(true);
                        }}
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                          simulateNormalUser
                            ? 'bg-violet-600 text-white'
                            : 'bg-white text-slate-700 border border-slate-200'
                        }`}
                      >
                        <Eye className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {isAr ? 'معاينة' : 'Preview'}
                        </span>
                        {simulateNormalUser && (
                          <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  )}
                </div>
              ) : null}

              {/* Reset Row */}
              {onReset && (
                <button
                  type="button"
                  role="menuitem"
                  data-testid="mobile-reset-btn"
                  onClick={() => {
                    labAudio.playClick();
                    setMenuOpen(false);
                    onReset();
                  }}
                  className="w-full px-2.5 py-2.5 rounded-xl text-xs font-extrabold text-slate-700 hover:bg-slate-100 flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <RotateCw className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
                  <span>{isAr ? 'إعادة تعيين' : 'Reset'}</span>
                </button>
              )}

              {/* Exit Row */}
              {onRequestExit && (
                <button
                  type="button"
                  role="menuitem"
                  data-testid="mobile-exit-btn"
                  onClick={() => {
                    labAudio.playClick();
                    setMenuOpen(false);
                    onRequestExit();
                  }}
                  className="w-full px-2.5 py-2.5 rounded-xl text-xs font-extrabold text-rose-700 hover:bg-rose-50 flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{isAr ? 'خروج' : 'Exit'}</span>
                </button>
              )}
            </div>

            {/* Feedback & Admin-Only Reports Inbox (all breakpoints) */}
            {feedback && (
              <div className="mt-2.5 pt-2 border-t border-slate-200/80 space-y-1">
                <button
                  type="button"
                  role="menuitem"
                  data-testid="menu-feedback-btn"
                  onClick={() => {
                    labAudio.playClick();
                    setMenuOpen(false);
                    feedback.openFeedback();
                  }}
                  className="w-full px-2.5 py-2 rounded-xl text-xs font-extrabold text-slate-700 hover:bg-rose-50 hover:text-rose-700 flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Bug className="w-4 h-4 text-rose-500 shrink-0" aria-hidden="true" />
                  <span>{isAr ? 'إبلاغ عن مشكلة' : 'Report an issue'}</span>
                </button>

                {feedback.isFeedbackAdmin && (
                  <button
                    type="button"
                    role="menuitem"
                    data-testid="menu-admin-reports-btn"
                    onClick={() => {
                      labAudio.playClick();
                      setMenuOpen(false);
                      feedback.openInbox();
                    }}
                    className="w-full px-2.5 py-2 rounded-xl text-xs font-extrabold text-slate-900 bg-slate-100 hover:bg-slate-200 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Inbox className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
                      <span>{isAr ? 'لوحة البلاغات' : 'Reports Inbox'}</span>
                    </span>
                    {feedback.unreadCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white font-lab-mono text-[10px] font-extrabold">
                        {feedback.unreadCount > 99 ? '99+' : feedback.unreadCount}
                      </span>
                    )}
                  </button>
                )}
              </div>
            )}

            {/* Google Account Sign Out Row (when signed in) */}
            {user && (
              <div className="mt-2.5 pt-2 border-t border-slate-200/80">
                <button
                  type="button"
                  role="menuitem"
                  data-testid="firebase-signout-btn"
                  onClick={() => {
                    labAudio.playClick();
                    setMenuOpen(false);
                    void signOutUser();
                  }}
                  className="w-full px-2.5 py-2 rounded-xl text-xs font-extrabold text-rose-700 hover:bg-rose-50 flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isAr ? 'تسجيل الخروج' : 'Sign out'}</span>
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

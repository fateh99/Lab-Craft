import { useEffect, useRef, useState } from 'react';
import {
  Bug,
  Check,
  Cpu,
  Eye,
  FlaskConical,
  Inbox,
  Languages,
  LogOut,
  ShieldCheck,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MissionCategory, PlayerProgress } from '../types/lab';
import { useI18n } from '../i18n/I18nContext';
import { labAudio } from '../utils/audio';
import { AccountMenuButton } from './AccountMenuButton';
import { LabCraftLogo } from './LabCraftLogo';
import { VoiceNarratorIndicator } from './studio/VoiceNarratorIndicator';
import { useSlidingIndicator } from '../hooks/useSlidingIndicator';
import { shouldShowMediaGuide } from '../data/labRegistry';
import { useFeedbackOptional } from './feedback/FeedbackContext';

interface TopBarProps {
  muted: boolean;
  activeView: 'dashboard' | 'mission';
  activeCategory: MissionCategory;
  activeLabId?: string | null;
  progress: PlayerProgress;
  isAdmin: boolean;
  adminUsername: string | null;
  simulateNormalUser: boolean;
  onChangeCategory: (category: MissionCategory) => void;
  onGoHome: () => void;
  onOpenMediaGuide: () => void;
  onToggleMute: () => void;
  onOpenAdminModal: () => void;
  onSetSimulateNormalUser: (simulate: boolean) => void;
  onAdminLogout: () => void;
  onReset?: () => void;
  onRequestExit?: () => void;
}

export function TopBar({
  muted,
  activeView,
  activeCategory,
  activeLabId,
  progress,
  isAdmin,
  adminUsername,
  simulateNormalUser,
  onChangeCategory,
  onGoHome,
  onOpenMediaGuide,
  onToggleMute,
  onOpenAdminModal,
  onSetSimulateNormalUser,
  onAdminLogout,
  onReset,
  onRequestExit,
}: TopBarProps) {
  const showMediaGuide =
    activeView === 'dashboard' || shouldShowMediaGuide(activeLabId);
  const { lang, setLang, t } = useI18n();
  const feedback = useFeedbackOptional();
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const adminMenuRef = useRef<HTMLDivElement>(null);
  const categoryIndicator = useSlidingIndicator<MissionCategory>(
    activeView === 'dashboard' ? activeCategory : null,
    [lang, activeView]
  );

  useEffect(() => {
    if (!isAdmin) {
      setAdminMenuOpen(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!adminMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        adminMenuRef.current &&
        !adminMenuRef.current.contains(e.target as Node)
      ) {
        setAdminMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAdminMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [adminMenuOpen]);

  const categoryTabs: Array<{
    id: MissionCategory;
    label: string;
    icon: typeof FlaskConical;
  }> = [
    {
      id: 'tests',
      label: t('header.tabTests'),
      icon: FlaskConical,
    },
    {
      id: 'instruments',
      label: t('header.tabInstruments'),
      icon: Cpu,
    },
  ];

  return (
    <header className="sticky top-0 z-30">
      {/* Separate frosted backdrop layer so descendant position:fixed popovers anchor to true viewport */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-white/88 backdrop-blur-md border-b border-slate-200/90"
      />
      <div className="max-w-7xl mx-auto px-2.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-1.5 sm:gap-4">
        {/* Zone 1: Brand Animated Compact Logo (calm mini flask on mobile, flask + LabCraft on sm+) */}
        <button
          type="button"
          onClick={() => {
            labAudio.playClick();
            onGoHome();
          }}
          aria-label="LabCraft"
          className="flex items-center whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#2f86e8] rounded-xl cursor-pointer transition-transform duration-150 active:scale-95"
        >
          <LabCraftLogo compact hideWordmarkOnMobile />
        </button>

        {/* Zone 2: Tactile Two-Category Switcher (Lab Tests | Instruments) + Secondary Guide Link */}
        <nav
          aria-label={t('header.navAria')}
          className="flex items-center gap-1.5 sm:gap-5 min-w-0"
        >
          <div
            ref={categoryIndicator.containerRef}
            role="tablist"
            aria-label={t('header.categorySwitcherAria')}
            data-testid="header-category-switcher"
            className="relative inline-flex items-center p-0.5 rounded-xl bg-slate-100 border-2 border-slate-200 border-b-4 shrink-0"
          >
            {categoryIndicator.metrics.ready && (
              <span
                aria-hidden="true"
                data-testid="header-category-slider"
                className="pointer-events-none absolute top-0.5 bottom-0.5 left-0 rounded-lg bg-sky-500 border border-sky-600/80 border-b-2 shadow-xs transition-[transform,width] duration-300 ease-out will-change-transform"
                style={{
                  width: `${categoryIndicator.metrics.width}px`,
                  transform: `translate3d(${categoryIndicator.metrics.left}px, 0, 0)`,
                }}
              />
            )}
            {categoryTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive =
                activeView === 'dashboard' && activeCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={categoryIndicator.setItemRef(tab.id)}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`header-tab-${tab.id}`}
                  onClick={() => {
                    if (
                      activeCategory !== tab.id ||
                      activeView !== 'dashboard'
                    ) {
                      labAudio.playClick();
                      onChangeCategory(tab.id);
                      if (activeView !== 'dashboard') {
                        onGoHome();
                      }
                    }
                  }}
                  className={`relative z-10 px-2 sm:px-3.5 h-8 sm:h-9 rounded-lg text-[11px] sm:text-xs font-extrabold inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap cursor-pointer transition-[color,transform] duration-150 active:scale-95 ${
                    isActive
                      ? categoryIndicator.metrics.ready
                        ? 'text-white border border-transparent'
                        : 'bg-sky-500 text-white border border-sky-600/80 border-b-2 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 border border-transparent'
                  }`}
                >
                  <Icon
                    className="hidden sm:block w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {showMediaGuide && (
            <button
              type="button"
              onClick={() => {
                labAudio.playClick();
                onOpenMediaGuide();
              }}
              className="hidden md:inline-block whitespace-nowrap shrink-0 py-1 text-xs sm:text-sm font-semibold text-slate-600 border-b-2 border-transparent hover:text-slate-900 hover:border-slate-300 transition-[color,transform] duration-150 active:scale-95 cursor-pointer"
            >
              {t('header.mediaGuide')}
            </button>
          )}
        </nav>

        {/* Zone 3: Mobile keeps Audio, Language & Account Avatar inline; Desktop shows all inline controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="order-3 sm:order-none">
            <AccountMenuButton
              progress={progress}
              isAdmin={isAdmin}
              adminUsername={adminUsername}
              simulateNormalUser={simulateNormalUser}
              onOpenAdminModal={onOpenAdminModal}
              onSetSimulateNormalUser={onSetSimulateNormalUser}
              onAdminLogout={onAdminLogout}
              onReset={onReset}
              onRequestExit={onRequestExit}
            />
          </div>

          {/* Compact Feedback Trigger (Desktop inline; Mobile also available in Account Menu) */}
          {feedback && (
            <button
              type="button"
              data-testid="feedback-open-btn"
              onClick={() => {
                labAudio.playClick();
                feedback.openFeedback();
              }}
              aria-label={lang === 'ar' ? 'إبلاغ عن مشكلة' : 'Report an issue'}
              title={lang === 'ar' ? 'إبلاغ عن مشكلة' : 'Report an issue'}
              className="hidden sm:inline-flex tactile-btn h-8 sm:h-10 px-2 sm:px-2.5 rounded-xl bg-white border-slate-200 text-slate-600 hover:text-rose-600 hover:border-rose-300 hover:bg-rose-50/60 items-center justify-center gap-1 shrink-0 transition-[color,transform] duration-150 active:scale-95 cursor-pointer"
            >
              <Bug className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline text-xs font-extrabold whitespace-nowrap">
                {lang === 'ar' ? 'إبلاغ' : 'Report'}
              </span>
            </button>
          )}

          {/* Admin-Only Reports Inbox Button with Live Unread Badge */}
          {feedback?.isFeedbackAdmin && (
            <button
              type="button"
              data-testid="admin-reports-btn"
              onClick={() => {
                labAudio.playClick();
                feedback.openInbox();
              }}
              aria-label={lang === 'ar' ? 'لوحة البلاغات' : 'Reports Inbox'}
              title={lang === 'ar' ? 'لوحة البلاغات' : 'Reports Inbox'}
              className="hidden sm:inline-flex relative tactile-btn h-8 sm:h-10 px-2 sm:px-2.5 rounded-xl bg-slate-900 border-slate-900 text-white hover:bg-slate-800 items-center justify-center gap-1 shrink-0 transition-[color,transform] duration-150 active:scale-95 cursor-pointer"
            >
              <Inbox className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline text-xs font-extrabold whitespace-nowrap">
                {lang === 'ar' ? 'البلاغات' : 'Inbox'}
              </span>
              {feedback.unreadCount > 0 && (
                <span
                  data-testid="admin-reports-unread-badge"
                  className="absolute -top-1.5 -end-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white border-2 border-white font-lab-mono text-[10px] font-extrabold flex items-center justify-center"
                >
                  {feedback.unreadCount > 99 ? '99+' : feedback.unreadCount}
                </span>
              )}
            </button>
          )}

          {/* Admin Trigger or Active ADMIN Badge + Quick Dropdown (Desktop inline only; Mobile lives in Profile Popover) */}
          <div className="hidden sm:block relative" ref={adminMenuRef}>
            {!isAdmin ? (
              <button
                type="button"
                data-testid="admin-trigger-btn"
                onClick={() => {
                  labAudio.playClick();
                  onOpenAdminModal();
                }}
                aria-label={t('admin.triggerAria')}
                title={t('admin.triggerAria')}
                className="tactile-btn w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-white border-slate-200 text-slate-400 hover:text-emerald-600 hover:border-emerald-300 hover:bg-emerald-50/60 flex items-center justify-center shrink-0 transition-[color,transform] duration-150 active:scale-95 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  data-testid="admin-badge-btn"
                  aria-haspopup="menu"
                  aria-expanded={adminMenuOpen}
                  aria-label={t('admin.badgeAria')}
                  onClick={() => {
                    labAudio.playClick();
                    setAdminMenuOpen((v) => !v);
                  }}
                  className={`tactile-btn h-8 sm:h-9 px-2 sm:px-3 rounded-full font-lab-mono text-[10px] sm:text-xs font-extrabold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-[color,transform] duration-150 active:scale-95 cursor-pointer ${
                    simulateNormalUser
                      ? 'bg-violet-600 border-violet-700 text-white hover:bg-violet-700'
                      : 'bg-emerald-600 border-emerald-700 text-white hover:bg-emerald-700'
                  }`}
                >
                  <ShieldCheck
                    className="hidden sm:block w-3.5 h-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{t('admin.badgeLabel')}</span>
                </button>

                {adminMenuOpen && (
                  <div
                    role="menu"
                    data-testid="admin-menu"
                    className="absolute end-0 mt-2 w-64 rounded-2xl bg-[#FFFDF9] border-2 border-slate-200 border-b-4 shadow-xl p-2 z-50"
                  >
                    <div className="px-2.5 py-2 border-b border-slate-200/80 mb-1.5">
                      <div className="text-[11px] font-bold text-slate-500">
                        {t('admin.signedInAs')}
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <span className="text-xs font-extrabold text-slate-900 truncate font-lab-mono">
                          {adminUsername ?? 'Admin'}
                        </span>
                        {simulateNormalUser && (
                          <span className="px-1.5 py-0.5 rounded-md bg-violet-100 text-violet-800 text-[10px] font-extrabold whitespace-nowrap">
                            {t('admin.previewActiveTag')}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      {t('admin.viewModeLabel')}
                    </div>

                    <button
                      type="button"
                      role="menuitemradio"
                      aria-checked={!simulateNormalUser}
                      data-testid="admin-mode-unlocked-btn"
                      onClick={() => {
                        labAudio.playClick();
                        onSetSimulateNormalUser(false);
                        setAdminMenuOpen(false);
                      }}
                      className={`w-full px-2.5 py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 text-start transition-colors ${
                        !simulateNormalUser
                          ? 'bg-emerald-50 text-emerald-900'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <Unlock
                          className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="truncate">
                          {t('admin.modeAdminUnlocked')}
                        </span>
                      </span>
                      {!simulateNormalUser && (
                        <Check
                          className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </button>

                    <button
                      type="button"
                      role="menuitemradio"
                      aria-checked={simulateNormalUser}
                      data-testid="admin-mode-preview-btn"
                      onClick={() => {
                        labAudio.playClick();
                        onSetSimulateNormalUser(true);
                        setAdminMenuOpen(false);
                      }}
                      className={`w-full mt-1 px-2.5 py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 text-start transition-colors ${
                        simulateNormalUser
                          ? 'bg-violet-50 text-violet-900'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <Eye
                          className="w-3.5 h-3.5 text-violet-600 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="truncate">
                          {t('admin.modePreviewNormal')}
                        </span>
                      </span>
                      {simulateNormalUser && (
                        <Check
                          className="w-3.5 h-3.5 text-violet-600 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </button>

                    <div className="my-1.5 border-t border-slate-200/80" />

                    <button
                      type="button"
                      role="menuitem"
                      data-testid="admin-logout-btn"
                      onClick={() => {
                        labAudio.playClick();
                        setAdminMenuOpen(false);
                        onAdminLogout();
                      }}
                      className="w-full px-2.5 py-2 rounded-xl text-xs font-extrabold text-rose-700 hover:bg-rose-50 flex items-center gap-2 transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t('admin.logoutBtn')}</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="hidden sm:inline-flex">
            <VoiceNarratorIndicator muted={muted} variant="catalog" />
          </div>

          <button
            type="button"
            data-testid="topbar-mute-btn"
            onClick={onToggleMute}
            aria-label={muted ? t('header.unmuteAudio') : t('header.muteAudio')}
            className="order-1 sm:order-none tactile-btn w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-white border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center justify-center shrink-0 transition-transform duration-150 active:scale-95 cursor-pointer"
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-slate-400" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4 text-sky-600" aria-hidden="true" />
            )}
          </button>

          {/* Compact Mobile Language Switcher (outside Account Management menu) */}
          <button
            type="button"
            data-testid="mobile-topbar-lang-btn"
            onClick={() => {
              labAudio.playClick();
              setLang(lang === 'ar' ? 'en' : 'ar');
            }}
            aria-label={t('header.switchLanguageAria')}
            title={t('header.switchLanguageAria')}
            className="order-2 sm:hidden tactile-btn h-8 px-2 rounded-xl bg-white border-slate-200 text-slate-700 hover:bg-sky-50 hover:border-sky-300 hover:text-sky-700 inline-flex items-center justify-center gap-1 shrink-0 transition-[color,transform] duration-150 active:scale-95 cursor-pointer"
          >
            <Languages className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
            <span
              className={`text-[11px] font-extrabold leading-none ${
                lang === 'ar' ? 'font-display-en' : 'font-display-ar'
              }`}
            >
              {lang === 'ar' ? 'EN' : 'عربي'}
            </span>
          </button>

          <div
            dir="ltr"
            role="group"
            aria-label={t('header.switchLanguageAria')}
            className="hidden sm:inline-flex items-center p-0.5 rounded-xl bg-slate-100 border-2 border-slate-200 border-b-4 shrink-0"
          >
            <button
              type="button"
              aria-pressed={lang === 'ar'}
              onClick={() => {
                if (lang !== 'ar') {
                  labAudio.playClick();
                  setLang('ar');
                }
              }}
              className={`px-3 h-8 rounded-lg font-display-ar text-xs font-bold whitespace-nowrap transition-[color,transform] duration-150 active:scale-95 cursor-pointer ${
                lang === 'ar'
                  ? 'bg-sky-500 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              عربي
            </button>
            <span
              aria-hidden="true"
              className="text-slate-300 text-xs select-none px-0.5"
            >
              |
            </span>
            <button
              type="button"
              aria-pressed={lang === 'en'}
              onClick={() => {
                if (lang !== 'en') {
                  labAudio.playClick();
                  setLang('en');
                }
              }}
              className={`px-3 h-8 rounded-lg font-display-en text-xs font-bold whitespace-nowrap transition-[color,transform] duration-150 active:scale-95 cursor-pointer ${
                lang === 'en'
                  ? 'bg-sky-500 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              EN
            </button>
          </div>

          {onRequestExit && (
            <button
              type="button"
              data-testid="topbar-exit-btn"
              onClick={() => {
                labAudio.playClick();
                onRequestExit();
              }}
              aria-label={
                lang === 'ar' ? 'خروج من المختبر' : 'Exit LabCraft'
              }
              title={lang === 'ar' ? 'خروج من المختبر' : 'Exit LabCraft'}
              className="hidden sm:flex tactile-btn w-10 h-10 rounded-xl bg-white border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-300 hover:bg-rose-50/70 items-center justify-center shrink-0 transition-[color,transform] duration-150 active:scale-95 cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

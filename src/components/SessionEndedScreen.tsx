import { CheckCircle2, Lock, RotateCcw } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { labAudio } from '../utils/audio';
import { LabCraftLogo } from './LabCraftLogo';

interface SessionEndedScreenProps {
  onReenter: () => void;
}

export function SessionEndedScreen({ onReenter }: SessionEndedScreenProps) {
  const { lang, setLang } = useI18n();
  const isAr = lang === 'ar';

  return (
    <div
      data-testid="session-ended-screen"
      dir={isAr ? 'rtl' : 'ltr'}
      className="min-h-[100dvh] h-[100dvh] w-full studio-backdrop text-slate-900 flex flex-col overflow-y-auto"
    >
      {/* Minimal Top Header */}
      <header className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-4 pb-2 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center">
          <LabCraftLogo compact />
        </div>

        <div
          dir="ltr"
          role="group"
          aria-label={isAr ? 'تبديل اللغة' : 'Switch language'}
          className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 border-2 border-slate-200 border-b-4 shrink-0"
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
            className={`px-2.5 h-7 rounded-lg font-display-ar text-xs font-bold whitespace-nowrap transition-[color,transform] duration-150 active:scale-95 cursor-pointer ${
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
            className={`px-2.5 h-7 rounded-lg font-display-en text-xs font-bold whitespace-nowrap transition-[color,transform] duration-150 active:scale-95 cursor-pointer ${
              lang === 'en'
                ? 'bg-sky-500 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            EN
          </button>
        </div>
      </header>

      {/* Centered Calm Session Ended Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <section className="w-full max-w-md rounded-3xl bg-[#FFFDF9] border-2 border-slate-200 border-b-4 shadow-xl p-6 sm:p-8 text-center">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-emerald-50 border-2 border-emerald-200 flex items-center justify-center relative">
            <CheckCircle2
              className="w-9 h-9 text-emerald-600"
              aria-hidden="true"
            />
            <span className="absolute -bottom-1.5 -end-1.5 w-7 h-7 rounded-full bg-white border-2 border-emerald-200 flex items-center justify-center shadow-xs">
              <Lock className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            </span>
          </div>

          <h1
            data-testid="session-ended-title"
            className="mt-5 text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight"
          >
            {isAr ? 'تم إنهاء الجلسة بأمان' : 'Session Ended Safely'}
          </h1>

          <p
            data-testid="session-ended-message"
            className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed"
          >
            {isAr
              ? 'تم إنهاء جلستك في مختبر LabCraft بأمان. يمكنك إغلاق هذه الصفحة أو التبويب الآن.'
              : 'Your LabCraft session has ended safely. You may now close this tab or browser window.'}
          </p>

          <div className="mt-6 pt-5 border-t border-slate-200/80 flex justify-center">
            <button
              type="button"
              data-testid="session-ended-reenter-btn"
              onClick={() => {
                labAudio.playClick();
                onReenter();
              }}
              className="tactile-btn px-5 py-2.5 rounded-xl bg-white border-slate-300 text-slate-700 hover:bg-sky-50 hover:border-sky-300 hover:text-sky-800 font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-transform duration-150 active:scale-95"
            >
              <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{isAr ? 'العودة إلى المختبر' : 'Re-enter LabCraft'}</span>
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}

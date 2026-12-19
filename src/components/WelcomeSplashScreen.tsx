import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { labAudio } from '../utils/audio';
import { narrateCue } from '../utils/voiceNarrator';
import { LabCraftLogo } from './LabCraftLogo';

interface WelcomeSplashScreenProps {
  onEnter: () => void;
}

const FLOATING_MICRO_BUBBLES: ReadonlyArray<{
  left: string;
  bottom: string;
  size: number;
  delay: string;
  duration: string;
}> = [
  { left: '12%', bottom: '10%', size: 10, delay: '0s', duration: '8.5s' },
  { left: '24%', bottom: '4%', size: 7, delay: '2.1s', duration: '10.2s' },
  { left: '38%', bottom: '8%', size: 9, delay: '4.3s', duration: '9.4s' },
  { left: '62%', bottom: '6%', size: 8, delay: '1.2s', duration: '8.8s' },
  { left: '76%', bottom: '12%', size: 11, delay: '3.4s', duration: '11.0s' },
  { left: '88%', bottom: '5%', size: 7, delay: '5.1s', duration: '9.8s' },
  { left: '50%', bottom: '3%', size: 6, delay: '2.9s', duration: '10.6s' },
];

/**
 * High-craft Single-Hero Tactile Studio Welcome Splash Screen.
 * Strictly 100dvh zero-scroll across mobile and desktop, 100% bilingual (AR RTL / EN LTR),
 * featuring a living GPU-composited scientific backdrop, staggered entrance choreography,
 * animated LabCraftLogo hero emblem, shimmer CTA, and crisp 250ms fade + upward-scale exit.
 */
export function WelcomeSplashScreen({ onEnter }: WelcomeSplashScreenProps) {
  const { lang, dir, isRtl, setLang, t } = useI18n();
  const [isExiting, setIsExiting] = useState(false);
  const isExitingRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);
  const onEnterRef = useRef(onEnter);
  onEnterRef.current = onEnter;

  const triggerExit = useCallback(() => {
    if (isExitingRef.current) return;
    isExitingRef.current = true;
    labAudio.playClick();
    void narrateCue('goal_tests', lang);
    setIsExiting(true);
    exitTimerRef.current = window.setTimeout(() => {
      exitTimerRef.current = null;
      onEnterRef.current();
    }, 250);
  }, [lang]);

  // Clear pending exit timeout only on actual unmount
  useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;

    const prevHtmlOverflow = html.style.overflow;
    const prevHtmlOverscroll = html.style.overscrollBehavior;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyOverscroll = body.style.overscrollBehavior;

    html.classList.add('overflow-hidden', 'overscroll-none');
    body.classList.add('overflow-hidden', 'overscroll-none');
    html.style.overflow = 'hidden';
    html.style.overscrollBehavior = 'none';
    body.style.overflow = 'hidden';
    body.style.overscrollBehavior = 'none';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        triggerExit();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      html.classList.remove('overflow-hidden', 'overscroll-none');
      body.classList.remove('overflow-hidden', 'overscroll-none');
      html.style.overflow = prevHtmlOverflow;
      html.style.overscrollBehavior = prevHtmlOverscroll;
      body.style.overflow = prevBodyOverflow;
      body.style.overscrollBehavior = prevBodyOverscroll;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [triggerExit]);

  return (
    <section
      dir={dir}
      role="dialog"
      aria-modal="true"
      aria-label={t('welcome.splashRegionAria')}
      data-testid="welcome-splash-screen"
      className={`fixed inset-0 z-50 h-[100dvh] w-full overflow-hidden overscroll-none touch-none bg-gradient-to-b from-[#F8FAFC] to-[#EFF6FF] studio-backdrop text-slate-900 flex flex-col justify-between select-none transition-[opacity,transform] duration-[250ms] ease-out will-change-[opacity,transform] ${
        isExiting
          ? 'opacity-0 -translate-y-2 scale-[1.02] pointer-events-none'
          : 'opacity-100 translate-y-0 scale-100'
      }`}
    >
      {/* Living Scientific Backdrop (Strictly pointer-events-none, GPU transform & opacity only) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {/* Soft glowing drifting blue orbs */}
        <div
          className="lc-bg-orb-a absolute -top-24 left-1/2 -translate-x-1/2 w-[540px] h-[340px] rounded-full"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(47, 134, 232, 0.16) 0%, rgba(47, 134, 232, 0.04) 55%, transparent 76%)',
          }}
        />
        <div
          className="lc-bg-orb-b absolute -bottom-28 -start-24 w-[380px] h-[380px] rounded-full"
          style={{
            background:
              'radial-gradient(circle at center, rgba(14, 165, 233, 0.14) 0%, rgba(13, 42, 99, 0.03) 56%, transparent 74%)',
          }}
        />
        <div
          className="lc-bg-orb-a absolute top-[32%] -end-20 w-[300px] h-[300px] rounded-full"
          style={{
            background:
              'radial-gradient(circle at center, rgba(47, 134, 232, 0.12) 0%, transparent 72%)',
          }}
        />

        {/* Floating Molecular Hexagon Lattice (Top-Start) */}
        <svg
          viewBox="0 0 220 220"
          fill="none"
          className="animate-splash-drift-a absolute -top-4 -start-8 sm:top-8 sm:start-10 w-44 h-44 sm:w-64 sm:h-64 text-[#2f86e8]/22"
        >
          <polygon
            points="110,22 174,59 174,133 110,170 46,133 46,59"
            stroke="currentColor"
            strokeWidth="1.6"
            fill="rgba(255,255,255,0.44)"
          />
          <polygon
            points="110,44 155,70 155,122 110,148 65,122 65,70"
            stroke="currentColor"
            strokeWidth="1.1"
            strokeDasharray="4 5"
          />
          <circle cx="110" cy="22" r="4.5" fill="rgba(47,134,232,0.45)" />
          <circle cx="174" cy="133" r="4.5" fill="rgba(13,42,99,0.28)" />
          <circle cx="46" cy="133" r="4.5" fill="rgba(47,134,232,0.38)" />
          <line
            x1="174"
            y1="59"
            x2="206"
            y2="41"
            stroke="currentColor"
            strokeWidth="1.3"
          />
          <circle cx="206" cy="41" r="3.2" fill="rgba(47,134,232,0.38)" />
        </svg>

        {/* Floating Secondary Molecular Hexagon & Optical Rings (Bottom-End) */}
        <svg
          viewBox="0 0 240 240"
          fill="none"
          className="animate-splash-drift-b absolute bottom-12 -end-10 sm:bottom-10 sm:end-10 w-48 h-48 sm:w-72 sm:h-72 text-[#0d2a63]/14"
        >
          <circle
            cx="120"
            cy="120"
            r="84"
            stroke="currentColor"
            strokeWidth="1.4"
            fill="rgba(255,255,255,0.36)"
          />
          <polygon
            points="120,58 174,89 174,151 120,182 66,151 66,89"
            stroke="rgba(47,134,232,0.3)"
            strokeWidth="1.3"
            strokeDasharray="5 5"
          />
          <circle
            cx="168"
            cy="74"
            r="15"
            stroke="rgba(47,134,232,0.34)"
            strokeWidth="1.4"
            fill="rgba(224,242,254,0.45)"
          />
          <circle cx="72" cy="166" r="6" fill="rgba(47,134,232,0.3)" />
        </svg>

        {/* Faint Rising Micro-Bubbles across canvas */}
        {FLOATING_MICRO_BUBBLES.map((bubble, idx) => (
          <span
            key={idx}
            className="lc-bg-micro-bubble absolute rounded-full border border-[#2f86e8]/30 bg-white/55"
            style={{
              left: bubble.left,
              bottom: bubble.bottom,
              width: `${bubble.size}px`,
              height: `${bubble.size}px`,
              animationDelay: bubble.delay,
              animationDuration: bubble.duration,
            }}
          />
        ))}
      </div>

      {/* Step 1 (0.1s): Top Compact Studio Bar — Compact Animated Corner Logo + Language Switcher */}
      <header
        style={{ animationDelay: '0.1s' }}
        className="lc-splash-enter relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-8 pt-3.5 sm:pt-6 flex items-center justify-between gap-4 shrink-0"
      >
        <LabCraftLogo compact />

        <div
          dir="ltr"
          role="group"
          aria-label={t('header.switchLanguageAria')}
          data-testid="welcome-lang-switcher"
          className="inline-flex items-center p-0.5 rounded-xl bg-white/85 backdrop-blur-md border-2 border-slate-200/90 border-b-4 shadow-xs shrink-0"
        >
          <button
            type="button"
            data-testid="welcome-lang-ar"
            aria-pressed={lang === 'ar'}
            onClick={() => {
              if (lang !== 'ar') {
                labAudio.playClick();
                setLang('ar');
              }
            }}
            className={`px-2.5 sm:px-3.5 h-8 rounded-lg font-display-ar text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
              lang === 'ar'
                ? 'bg-[#2f86e8] text-white shadow-xs'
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
            data-testid="welcome-lang-en"
            aria-pressed={lang === 'en'}
            onClick={() => {
              if (lang !== 'en') {
                labAudio.playClick();
                setLang('en');
              }
            }}
            className={`px-2.5 sm:px-3.5 h-8 rounded-lg font-display-en text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
              lang === 'en'
                ? 'bg-[#2f86e8] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            EN
          </button>
        </div>
      </header>

      {/* Center Hero Content (Single Focal Anchor) */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-5 sm:px-8 text-center min-h-0">
        {/* Step 2 (0.2s): Full Hero Animated LabCraftLogo */}
        <div
          style={{ animationDelay: '0.2s' }}
          className="lc-splash-enter mb-3 sm:mb-4"
        >
          <LabCraftLogo />
        </div>

        {/* Step 3 (0.5s): Welcome Heading & Scientific Standards Badge */}
        <div
          style={{ animationDelay: '0.5s' }}
          className="lc-splash-enter flex flex-col items-center"
        >
          <h1
            data-testid="welcome-heading"
            className={`max-w-2xl text-xl sm:text-3xl font-extrabold text-[#0d2a63] tracking-tight leading-[1.22] ${
              isRtl ? 'font-display-ar' : 'font-display-en'
            }`}
          >
            {t('welcome.heading')}
          </h1>

          <div
            data-testid="welcome-standards-badge"
            className="mt-3 sm:mt-4 max-w-[min(94vw,560px)] inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 rounded-full bg-white/85 backdrop-blur-md border border-sky-200/80 shadow-xs text-[10px] sm:text-[13px] font-semibold text-slate-600 leading-snug text-center whitespace-nowrap"
          >
            <ShieldCheck
              className="w-3.5 h-3.5 text-[#2f86e8] shrink-0"
              aria-hidden="true"
            />
            <span>
              {isRtl ? (
                <>
                  محاكاة مخبرية تفاعلية وفق معايير
                  <span
                    dir="ltr"
                    className="inline-block [unicode-bidi:isolate] font-bold text-slate-700 ms-1"
                  >
                    USP • ISO • ASTM
                  </span>
                </>
              ) : (
                t('welcome.standardsBadge')
              )}
            </span>
          </div>
        </div>

        {/* Step 4 (0.7s): Primary CTA Button with Periodic Light-Shimmer & Springy Press */}
        <div
          style={{ animationDelay: '0.7s' }}
          className="lc-splash-enter mt-5 sm:mt-7"
        >
          <button
            type="button"
            data-testid="welcome-enter-btn"
            onClick={triggerExit}
            className="group relative overflow-hidden tactile-btn min-h-[50px] sm:min-h-[56px] px-8 sm:px-11 rounded-2xl bg-[#2f86e8] border-[#1d64b8] hover:bg-[#3a92f5] text-white font-extrabold text-base sm:text-lg shadow-[0_14px_30px_-10px_rgba(47,134,232,0.58)] inline-flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer active:scale-95 transition-transform"
          >
            {/* Periodic GPU-accelerated diagonal light-shimmer sweep */}
            <span
              aria-hidden="true"
              className="lc-cta-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/55 to-transparent"
            />
            <span className="relative z-10">{t('welcome.enterCta')}</span>
            {isRtl ? (
              <ArrowLeft
                className="relative z-10 w-5 h-5 shrink-0 animate-splash-arrow-rtl transition-transform group-hover:-translate-x-1"
                aria-hidden="true"
              />
            ) : (
              <ArrowRight
                className="relative z-10 w-5 h-5 shrink-0 animate-splash-arrow-ltr transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              />
            )}
          </button>
        </div>
      </main>

      {/* Step 5 (0.85s): Bottom Distinctive Frosted-Glass Designer Credit Card */}
      <footer className="relative z-10 w-full px-4 sm:px-8 pb-3.5 sm:pb-6 pt-2 shrink-0">
        <div
          style={{ animationDelay: '0.85s' }}
          data-testid="welcome-creator-card"
          className="lc-splash-enter relative max-w-md mx-auto rounded-2xl bg-white/78 backdrop-blur-md border border-white/95 ring-1 ring-sky-200/75 shadow-[0_16px_38px_-16px_rgba(13,42,99,0.16)] px-5 py-3 sm:px-7 sm:py-3.5 text-center overflow-hidden"
        >
          {/* Refined top architectural accent line */}
          <div
            aria-hidden="true"
            className="absolute top-0 left-1/2 -translate-x-1/2 h-[2px] w-28 bg-gradient-to-r from-transparent via-[#2f86e8] to-transparent"
          />

          <p
            data-testid="welcome-creator-name"
            className="font-signature font-bold text-lg sm:text-[1.4rem] text-[#0d2a63] leading-snug tracking-normal"
          >
            {t('welcome.creatorName')}
          </p>

          <p
            data-testid="welcome-creator-subtitle"
            className={`mt-0.5 text-xs sm:text-sm font-semibold text-[#2f86e8] ${
              isRtl ? 'font-display-ar' : 'font-display-en'
            }`}
          >
            {t('welcome.creatorSubtitle')}
          </p>
        </div>
      </footer>
    </section>
  );
}

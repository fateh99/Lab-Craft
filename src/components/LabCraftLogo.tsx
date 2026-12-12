import { useId, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { labAudio } from '../utils/audio';

export interface LabCraftLogoProps {
  /**
   * Compact mode for TopBar / corner brand badges:
   * Calm mini Erlenmeyer flask (gentle wave + occasional eye blink, no hop or arrow shoot)
   * + crisp LabCraft wordmark (no tagline).
   */
  compact?: boolean;
  /** Hide the wordmark text on narrow (<sm) mobile headers when space is tight */
  hideWordmarkOnMobile?: boolean;
  className?: string;
}

const WORDMARK_LETTERS: ReadonlyArray<{ char: string; isCraft: boolean }> = [
  { char: 'L', isCraft: false },
  { char: 'a', isCraft: false },
  { char: 'b', isCraft: false },
  { char: 'C', isCraft: true },
  { char: 'r', isCraft: true },
  { char: 'a', isCraft: true },
  { char: 'f', isCraft: true },
  { char: 't', isCraft: true },
];

/**
 * Custom animated Erlenmeyer flask SVG logo for LabCraft.
 * - Hero mode (default): hopping flask, continuous liquid wave, rising bubbles,
 *   blinking eyes, upward-shooting arrow, letter-by-letter pop-in wordmark (dir="ltr"),
 *   and bilingual tagline ("ادخل. اختبر. ارتقِ." / "Step In. Test. Level Up.").
 *   Tapping replays the full entrance animation.
 * - Compact mode: calm mini flask with gentle liquid wave and occasional eye blink,
 *   zero hopping/arrow-shoot so it stays non-distracting in the app header.
 */
export function LabCraftLogo({
  compact = false,
  hideWordmarkOnMobile = false,
  className = '',
}: LabCraftLogoProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const uid = useId().replace(/:/g, '');
  const [replayKey, setReplayKey] = useState(0);

  const clipId = `lc-flask-clip-${uid}`;
  const liquidGradId = `lc-liquid-grad-${uid}`;
  const glassGradId = `lc-glass-grad-${uid}`;
  const arrowGradId = `lc-arrow-grad-${uid}`;

  if (compact) {
    return (
      <span
        data-testid="labcraft-logo-compact"
        className={`inline-flex items-center gap-2 select-none ${className}`}
      >
        {/* Calm Mini Animated Flask (wave + occasional blink only) */}
        <span className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-white via-[#F8FAFC] to-[#EFF6FF] border border-sky-200/90 shadow-xs flex items-center justify-center shrink-0 overflow-hidden">
          <svg
            viewBox="0 0 120 120"
            fill="none"
            aria-hidden="true"
            className="w-7 h-7 sm:w-8 sm:h-8"
          >
            <defs>
              <clipPath id={clipId}>
                <path d="M47 26 L47 48 L22 93 C19 98.5 23 105 29.5 105 L90.5 105 C97 105 101 98.5 98 93 L73 48 L73 26 Z" />
              </clipPath>
              <linearGradient
                id={liquidGradId}
                x1="60"
                y1="62"
                x2="60"
                y2="108"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#56a7ff" />
                <stop offset="55%" stopColor="#2f86e8" />
                <stop offset="100%" stopColor="#1b67c4" />
              </linearGradient>
            </defs>

            {/* Interior gentle continuous wave */}
            <g clipPath={`url(#${clipId})`}>
              <rect x="16" y="24" width="88" height="84" fill="#ffffff" fillOpacity="0.88" />
              <g className="lc-logo-wave-calm">
                <path
                  d="M 8 72 Q 19 66, 30 72 T 52 72 T 74 72 T 96 72 T 118 72 T 140 72 T 162 72 L 162 114 L 8 114 Z"
                  fill={`url(#${liquidGradId})`}
                />
                <path
                  d="M 8 74 Q 19 69, 30 74 T 52 74 T 74 74 T 96 74 T 118 74 T 140 74 T 162 74"
                  stroke="#93c5fd"
                  strokeOpacity="0.65"
                  strokeWidth="2"
                  fill="none"
                />
              </g>
            </g>

            {/* Flask Borosilicate Outline */}
            <path
              d="M47 26 L47 48 L22 93 C19 98.5 23 105 29.5 105 L90.5 105 C97 105 101 98.5 98 93 L73 48 L73 26"
              stroke="#0d2a63"
              strokeWidth="5.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Flask Rim Collar */}
            <rect
              x="40"
              y="19"
              width="40"
              height="9"
              rx="4.5"
              fill="#EFF6FF"
              stroke="#0d2a63"
              strokeWidth="4.5"
            />

            {/* Calm occasional blinking eyes */}
            <circle cx="49" cy="85" r="3.6" fill="#0d2a63" className="lc-logo-eye" />
            <circle cx="71" cy="85" r="3.6" fill="#0d2a63" className="lc-logo-eye" />
            <path
              d="M55 91 Q60 95 65 91"
              stroke="#0d2a63"
              strokeWidth="2.8"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        </span>

        {/* Crisp Brand Wordmark (forced LTR) */}
        <span
          dir="ltr"
          className={`font-display-en font-extrabold tracking-tight text-base sm:text-lg leading-none [direction:ltr] [unicode-bidi:isolate] ${
            hideWordmarkOnMobile ? 'hidden sm:inline-flex' : 'inline-flex'
          } items-baseline`}
        >
          <span className="text-[#0d2a63]">Lab</span>
          <span className="text-[#2f86e8]">Craft</span>
        </span>
      </span>
    );
  }

  return (
    <button
      key={replayKey}
      type="button"
      data-testid="labcraft-logo-hero"
      onClick={() => {
        labAudio.playSoftPop();
        setReplayKey((k) => k + 1);
      }}
      aria-label={
        isAr
          ? 'شعار LabCraft المتحرك — انقر لإعادة تشغيل الحركة'
          : 'Animated LabCraft logo — tap to replay animation'
      }
      title={isAr ? 'انقر لإعادة تشغيل الشعار' : 'Tap to replay logo animation'}
      className={`group flex flex-col items-center justify-center focus-visible:outline-2 focus-visible:outline-[#2f86e8] focus-visible:outline-offset-4 rounded-3xl cursor-pointer select-none ${className}`}
    >
      {/* Hero Animated Erlenmeyer Flask + Diagonal 40° Light-Blue Gradient Arrow SVG */}
      <div className="relative w-24 h-32 sm:w-28 sm:h-36 flex items-center justify-center">
        {/* Soft luminous studio halo behind flask */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-5 bottom-2 rounded-full opacity-75 blur-xl"
          style={{
            background:
              'radial-gradient(circle, rgba(47, 134, 232, 0.24) 0%, rgba(108, 192, 255, 0.08) 60%, transparent 78%)',
          }}
        />

        <svg
          viewBox="0 0 200 280"
          overflow="visible"
          fill="none"
          aria-hidden="true"
          className="relative w-full h-full drop-shadow-[0_14px_22px_rgba(13,42,99,0.16)] overflow-visible"
        >
          <defs>
            <clipPath id={clipId}>
              <path d="M78 88 L78 134 L34 236 C28.5 248.5 37.5 262 51 262 L149 262 C162.5 262 171.5 248.5 166 236 L122 134 L122 88 Z" />
            </clipPath>
            <linearGradient
              id={liquidGradId}
              x1="100"
              y1="176"
              x2="100"
              y2="266"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#60b0ff" />
              <stop offset="52%" stopColor="#2f86e8" />
              <stop offset="100%" stopColor="#1b63bd" />
            </linearGradient>
            <linearGradient
              id={glassGradId}
              x1="44"
              y1="88"
              x2="156"
              y2="262"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
              <stop offset="100%" stopColor="#EFF6FF" stopOpacity="0.9" />
            </linearGradient>
            <linearGradient id={arrowGradId} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#bfe3ff" stopOpacity="0" />
              <stop offset="100%" stopColor="#6cc0ff" />
            </linearGradient>
          </defs>

          {/* Hopping Flask Body Group */}
          <g className="lc-logo-flask-hero">
            {/* Clipped interior: liquid wave + rising bubbles */}
            <g clipPath={`url(#${clipId})`}>
              <rect
                x="24"
                y="84"
                width="152"
                height="184"
                fill={`url(#${glassGradId})`}
              />

              {/* Continuous Sliding Liquid Wave */}
              <g className="lc-logo-wave">
                <path
                  d="M 0 186 Q 22 174, 44 186 T 88 186 T 132 186 T 176 186 T 220 186 T 264 186 L 264 274 L 0 274 Z"
                  fill={`url(#${liquidGradId})`}
                />
                <path
                  d="M 0 189 Q 22 178, 44 189 T 88 189 T 132 189 T 176 189 T 220 189 T 264 189"
                  stroke="#bae6fd"
                  strokeOpacity="0.8"
                  strokeWidth="3.8"
                  fill="none"
                />
              </g>

              {/* Rising Micro-Bubbles */}
              <circle
                cx="70"
                cy="236"
                r="5.6"
                fill="#E0F2FE"
                className="lc-logo-bubble-1"
              />
              <circle
                cx="106"
                cy="244"
                r="4.2"
                fill="#FFFFFF"
                className="lc-logo-bubble-2"
              />
              <circle
                cx="128"
                cy="230"
                r="5"
                fill="#BAE6FD"
                className="lc-logo-bubble-3"
              />
            </g>

            {/* Borosilicate Glass Specular Highlight */}
            <path
              d="M58 214 L76 168"
              stroke="#FFFFFF"
              strokeOpacity="0.78"
              strokeWidth="5.5"
              strokeLinecap="round"
            />

            {/* Crisp Navy Flask Outline */}
            <path
              d="M78 88 L78 134 L34 236 C28.5 248.5 37.5 262 51 262 L149 262 C162.5 262 171.5 248.5 166 236 L122 134 L122 88"
              stroke="#0d2a63"
              strokeWidth="8.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Rounded Collar Rim */}
            <rect
              x="66"
              y="74"
              width="68"
              height="16"
              rx="8"
              fill="#FFFFFF"
              stroke="#0d2a63"
              strokeWidth="7.5"
            />

            {/* Expressive Blinking Eyes & Friendly Smile */}
            <circle cx="81" cy="222" r="6" fill="#0d2a63" className="lc-logo-eye" />
            <circle cx="119" cy="222" r="6" fill="#0d2a63" className="lc-logo-eye" />
            <circle cx="78.8" cy="219.8" r="2" fill="#ffffff" />
            <circle cx="116.8" cy="219.8" r="2" fill="#ffffff" />
            <path
              d="M92 233 Q100 241 108 233"
              stroke="#0d2a63"
              strokeWidth="4.6"
              strokeLinecap="round"
              fill="none"
            />
          </g>

          {/* Exact 40° Diagonal Light-Blue Gradient Arrow shooting out of the right side of the flask */}
          <g className="lc-logo-arrow" data-testid="labcraft-logo-arrow">
            <g transform="translate(105, 185) rotate(40)">
              <rect
                x="-6"
                y="-62"
                width="12"
                height="62"
                rx="6"
                fill={`url(#${arrowGradId})`}
              />
              <polygon
                points="0,-92 -20,-60 20,-60"
                fill="#6cc0ff"
                stroke="#6cc0ff"
                strokeWidth="4"
                strokeLinejoin="round"
              />
            </g>
          </g>
        </svg>
      </div>

      {/* Soft contact shadow grounded under flask */}
      <div
        aria-hidden="true"
        className="studio-contact-shadow w-16 sm:w-20 h-2.5 mt-0.5 rounded-full opacity-70"
      />

      {/* Letter-by-Letter Pop-In Wordmark (Strictly dir="ltr") */}
      <div
        dir="ltr"
        data-testid="labcraft-logo-wordmark"
        className="mt-2 font-display-en text-3xl sm:text-4xl font-extrabold tracking-tight leading-none [direction:ltr] [unicode-bidi:isolate]"
      >
        {WORDMARK_LETTERS.map((item, idx) => (
          <span
            key={`${item.char}-${idx}`}
            style={{ animationDelay: `${0.16 + idx * 0.045}s` }}
            className={`lc-logo-letter ${
              item.isCraft ? 'text-[#2f86e8]' : 'text-[#0d2a63]'
            }`}
          >
            {item.char}
          </span>
        ))}
      </div>

      {/* Bilingual Animated Tagline */}
      <div
        data-testid="labcraft-logo-tagline"
        className={`lc-logo-tagline mt-1.5 text-xs sm:text-sm font-extrabold tracking-wide text-[#0d2a63]/80 ${
          isAr ? 'font-display-ar' : 'font-display-en'
        }`}
      >
        {isAr ? 'ادخل. اختبر. ارتقِ.' : 'Step In. Test. Level Up.'}
      </div>
    </button>
  );
}

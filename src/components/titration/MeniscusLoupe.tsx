import React from 'react';
import { useI18n } from '../../i18n/I18nContext';

interface MeniscusLoupeProps {
  volumeDispensedMl: number;
  compact?: boolean;
}

/**
 * Circular Optical Meniscus Loupe positioned beside the 50 mL glass burette.
 * Renders magnified 0.1 mL graduations at eye level with the concave meniscus
 * tangent centered directly on the sightline and a JetBrains Mono 0.05 mL readout.
 */
export function MeniscusLoupe({
  volumeDispensedMl,
  compact = false,
}: MeniscusLoupeProps) {
  const { t } = useI18n();

  // Render ticks spanning [vol - 1.2, vol + 1.2] mL around center y = 55
  const pxPerMl = 36;
  const centerY = 55;
  const minTickTenth = Math.max(0, Math.floor((volumeDispensedMl - 1.5) * 10));
  const maxTickTenth = Math.min(500, Math.ceil((volumeDispensedMl + 1.5) * 10));

  const ticks: Array<{ val: number; y: number; isMajor: boolean; isHalf: boolean }> = [];
  for (let tenth = minTickTenth; tenth <= maxTickTenth; tenth++) {
    const val = tenth / 10;
    // Burette scale reads 0 at top -> 50 at bottom
    const y = centerY + (val - volumeDispensedMl) * pxPerMl;
    ticks.push({
      val,
      y,
      isMajor: tenth % 10 === 0,
      isHalf: tenth % 5 === 0 && tenth % 10 !== 0,
    });
  }

  return (
    <div
      data-testid="titration-meniscus-loupe"
      className="flex flex-col items-center gap-1 select-none"
    >
      <div className="text-[9.5px] sm:text-[10px] font-extrabold text-slate-600 whitespace-nowrap">
        {t('titration.loupeTitle')}
      </div>

      {/* Circular Optical Lens */}
      <div
        dir="ltr"
        className={`relative rounded-full border-2 border-slate-700 bg-white shadow-[0_10px_22px_-8px_rgba(15,23,42,0.28)] overflow-hidden ${
          compact ? 'w-[78px] h-[78px]' : 'w-[88px] h-[88px] sm:w-[104px] sm:h-[104px]'
        }`}
      >
        <svg
          direction="ltr"
          style={{ direction: 'ltr' }}
          viewBox="0 0 110 110"
          className="w-full h-full block"
          role="img"
          aria-label={`Burette meniscus at ${volumeDispensedMl.toFixed(2)} mL`}
        >
          <defs>
            <clipPath id="meniscusLensClip">
              <circle cx="55" cy="55" r="53" />
            </clipPath>
            <linearGradient id="loupeLiquidGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.46" />
              <stop offset="100%" stopColor="#0284C7" stopOpacity="0.32" />
            </linearGradient>
            <linearGradient id="loupeGlassSheen" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
              <stop offset="22%" stopColor="#FFFFFF" stopOpacity="0.06" />
              <stop offset="80%" stopColor="#0F172A" stopOpacity="0.03" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.3" />
            </linearGradient>
          </defs>

          <g clipPath="url(#meniscusLensClip)">
            {/* Burette Tube Inner Backdrop */}
            <rect x="0" y="0" width="110" height="110" fill="#F8FAFC" />
            <rect x="18" y="0" width="74" height="110" fill="#FFFFFF" />

            {/* Liquid Column Below Concave Meniscus (bottom tangent at y = 55) */}
            <path
              d="M 18 47 Q 55 63 92 47 L 92 110 L 18 110 Z"
              fill="url(#loupeLiquidGrad)"
            />

            {/* Dark Refracted Concave Meniscus Band (bottom tangent sits exactly at y = 55) */}
            <path
              d="M 18 47 Q 55 63 92 47"
              fill="none"
              stroke="#0369A1"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M 18 49.5 Q 55 65 92 49.5"
              fill="none"
              stroke="#38BDF8"
              strokeWidth="1.2"
              opacity="0.7"
            />

            {/* Burette Glass Walls */}
            <line x1="18" y1="0" x2="18" y2="110" stroke="#64748B" strokeWidth="2.2" />
            <line x1="92" y1="0" x2="92" y2="110" stroke="#64748B" strokeWidth="2.2" />
            <rect x="18" y="0" width="74" height="110" fill="url(#loupeGlassSheen)" />

            {/* Magnified Graduated Scale Ticks (0.1 mL precision) */}
            {ticks.map((tk) => (
              <g key={tk.val.toFixed(1)}>
                <line
                  x1={22}
                  y1={tk.y}
                  x2={tk.isMajor ? 48 : tk.isHalf ? 40 : 33}
                  y2={tk.y}
                  stroke="#0F172A"
                  strokeWidth={tk.isMajor ? 1.5 : 0.95}
                  opacity={tk.isMajor ? 0.92 : 0.65}
                />
                {tk.isMajor && (
                  <text
                    x="66"
                    y={tk.y + 3.5}
                    fill="#0F172A"
                    stroke="#FFFFFF"
                    strokeWidth="3"
                    paintOrder="stroke"
                    fontSize="10.5"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="800"
                  >
                    {tk.val.toFixed(0)}
                  </text>
                )}
              </g>
            ))}

            {/* Eye-Level Calibration Reticle Line (exact tangent at y = 55) */}
            <line
              x1="4"
              y1="55"
              x2="106"
              y2="55"
              stroke="#EF4444"
              strokeWidth="1.15"
              strokeDasharray="3 2"
              opacity="0.88"
            />
            <polygon points="4,52 10,55 4,58" fill="#EF4444" />
            <polygon points="106,52 100,55 106,58" fill="#EF4444" />
          </g>
        </svg>
      </div>

      {/* Crisp JetBrains Mono Digital Readout to 0.05 mL */}
      <div
        dir="ltr"
        data-testid="titration-meniscus-readout"
        className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-700 text-sky-300 font-lab-mono text-xs sm:text-sm font-extrabold tabular-nums tracking-tight"
      >
        {volumeDispensedMl.toFixed(2)}{' '}
        <span className="text-[10px] text-slate-400 font-bold">
          {t('titration.loupeUnit')}
        </span>
      </div>
    </div>
  );
}

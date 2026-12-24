import React from 'react';

/**
 * Brand-neutral SVG lab equipment primitives for the LAL Endotoxin Gel-Clot (USP <85>) workbench.
 * Visual style, palette, and anatomy cleanly mirror `src/components/molecular/MolecularPrimitives.tsx`
 * (`MicropipetteSVG`, `TipBoxSVG`, `WasteBinSVG`) upgraded for standalone DOM/portal 1:1 dragging.
 */

export interface LalMicropipetteSvgProps {
  hasTip: boolean;
  liquidColor?: string | null;
  volumeText?: string;
  angleDeg?: number;
  className?: string;
  ejectingTip?: boolean;
  popScale?: boolean;
}

/**
 * Single-channel 100 µL ergonomic micropipette mirrored from MolecularPrimitives.MicropipetteSVG,
 * upgraded with a finger hook, digital `100` volume window, ejector collar, and liquid meniscus.
 */
export const LalMicropipetteSvg: React.FC<LalMicropipetteSvgProps> = ({
  hasTip,
  liquidColor = null,
  volumeText = '100',
  angleDeg = 0,
  className = 'w-12 h-24',
  ejectingTip = false,
  popScale = false,
}) => {
  const showLiquid = hasTip && Boolean(liquidColor);
  return (
    <svg
      viewBox="0 0 64 134"
      className={`${className} overflow-visible transition-transform duration-150 ${
        popScale ? 'scale-110' : 'scale-100'
      }`}
      aria-hidden="true"
      style={{ direction: 'ltr', transform: angleDeg ? `rotate(${angleDeg}deg)` : undefined }}
    >
      <defs>
        <linearGradient id="lal-pipette-body" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#F1F5F9" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <linearGradient id="lal-pipette-shaft" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#E2E8F0" />
          <stop offset="50%" stopColor="#F8FAFC" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
      </defs>

      {/* Top plunger cap (mirrors MolecularPrimitives #0284C7 / #0C4A6E) */}
      <rect
        x="24"
        y="3"
        width="16"
        height="9"
        rx="4"
        fill="#0284C7"
        stroke="#0C4A6E"
        strokeWidth="1.4"
      />
      <rect x="28" y="12" width="8" height="7" fill="#94A3B8" />

      {/* Ergonomic finger rest hook */}
      <path
        d="M 41 25 Q 52 24 52 32 Q 52 38 42 38"
        fill="none"
        stroke="#0284C7"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <path
        d="M 41 25 Q 51 24 51 32 Q 51 38 42 38"
        fill="none"
        stroke="#38BDF8"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.7"
      />

      {/* Side tip-ejector button */}
      <rect
        x="17"
        y="26"
        width="6"
        height="13"
        rx="2"
        fill="#0D9488"
        stroke="#115E59"
        strokeWidth="1.1"
      />

      {/* Main handle body */}
      <path
        d="M 22 19 L 42 19 L 44 50 L 39 71 L 25 71 L 20 50 Z"
        fill="url(#lal-pipette-body)"
        stroke="#334155"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Highlight strip */}
      <path
        d="M 26 23 L 24.5 49 L 27.5 67"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.8"
      />

      {/* Recessed digital volume window reading 100 */}
      <rect x="25" y="31" width="14" height="22" rx="2.6" fill="#0F172A" stroke="#475569" strokeWidth="1" />
      <text
        x="32"
        y="45"
        textAnchor="middle"
        fontSize="7.4"
        fontWeight="900"
        fontFamily="ui-monospace, monospace"
        fill="#7DD3FC"
        direction="ltr"
      >
        {volumeText}
      </text>
      <text
        x="32"
        y="50.5"
        textAnchor="middle"
        fontSize="3.8"
        fontWeight="700"
        fontFamily="ui-monospace, monospace"
        fill="#94A3B8"
        direction="ltr"
      >
        µL
      </text>

      {/* Teal tip-ejector collar (mirrors MolecularPrimitives #0D9488) */}
      <rect
        x="24"
        y="71"
        width="16"
        height="8"
        rx="2"
        fill="#0D9488"
        stroke="#115E59"
        strokeWidth="1.2"
      />

      {/* Tapered polypropylene lower shaft / bare nozzle */}
      <path
        d="M 27 79 L 37 79 L 34.4 101 L 29.6 101 Z"
        fill="url(#lal-pipette-shaft)"
        stroke="#475569"
        strokeWidth="1.2"
      />

      {/* Disposable sterile pipette tip */}
      {hasTip && (
        <g>
          <path
            d="M 28.4 98 L 35.6 98 L 33.1 129 L 30.9 129 Z"
            fill="rgba(240, 249, 255, 0.88)"
            stroke="#0284C7"
            strokeWidth="1.3"
          />
          {showLiquid && liquidColor && (
            <g>
              <path
                d="M 29.6 111 L 34.4 111 L 33.0 128 L 31.0 128 Z"
                fill={liquidColor}
              />
              {/* Crisp curved meniscus */}
              <ellipse cx="32" cy="111" rx="2.4" ry="0.9" fill="#FFFFFF" opacity="0.85" />
            </g>
          )}
          {/* Vertical tip specular highlight */}
          <line x1="30.2" y1="101" x2="31.3" y2="124" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.85" />
        </g>
      )}

      {/* Brief falling-tip animation when ejecting into the waste bin */}
      {ejectingTip && (
        <g className="animate-bounce">
          <path
            d="M 28.4 104 L 35.6 104 L 33.1 131 L 30.9 131 Z"
            fill="rgba(224,242,254,0.85)"
            stroke="#DC2626"
            strokeWidth="1.1"
          />
        </g>
      )}
    </svg>
  );
};

/**
 * Open hinged polypropylene sterile pipette tip rack (5×4 = 20 legible slots).
 * Mirrors `MolecularPrimitives.TipBoxSVG` grid, adding a tilted translucent hinged lid
 * and an empty tip socket whenever a tip is mounted on the pipette.
 */
export const LalTipBoxSvg: React.FC<{
  hasEmptySlot: boolean;
  emptyCount?: number;
  highlight?: boolean;
  hoverActive?: boolean;
  className?: string;
}> = ({
  hasEmptySlot,
  emptyCount = 0,
  highlight = false,
  hoverActive = false,
  className = 'w-[76px] h-[62px]',
}) => {
  const filledRemoved = Math.min(4, Math.max(hasEmptySlot ? 1 : 0, emptyCount));
  return (
    <svg
      viewBox="0 0 92 74"
      className={`${className} overflow-visible`}
      aria-hidden="true"
      style={{ direction: 'ltr' }}
    >
      {/* Tilted hinged translucent lid opened behind the rack */}
      <path
        d="M 10 22 L 82 22 L 77 4 L 15 4 Z"
        fill="rgba(224, 242, 254, 0.72)"
        stroke={highlight || hoverActive ? '#0284C7' : '#64748B'}
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <line x1="18" y1="8" x2="74" y2="8" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.85" />
      <line x1="18" y1="15" x2="74" y2="15" stroke="#BAE6FD" strokeWidth="1" opacity="0.7" />
      {/* Hinge knuckles */}
      <rect x="20" y="20" width="12" height="3.5" rx="1" fill="#475569" />
      <rect x="60" y="20" width="12" height="3.5" rx="1" fill="#475569" />

      {/* Outer polypropylene box tray */}
      <rect
        x="6"
        y="22"
        width="80"
        height="48"
        rx="7"
        fill={hoverActive ? '#BAE6FD' : highlight ? '#E0F2FE' : '#0284C7'}
        stroke={highlight || hoverActive ? '#0369A1' : '#0C4A6E'}
        strokeWidth={highlight || hoverActive ? '2.2' : '1.5'}
      />
      {/* Front bevel highlight */}
      <rect x="8" y="62" width="76" height="6" rx="2.5" fill="#0369A1" opacity="0.35" />

      {/* Inner sterile tip grid plate */}
      <rect x="11" y="26" width="70" height="35" rx="4" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1" />

      {/* 5 × 4 grid of sterile pipette tip collars */}
      {[0, 1, 2, 3].map((row) =>
        [0, 1, 2, 3, 4].map((col) => {
          const slotIdx = row * 5 + col;
          const isEmpty = slotIdx < filledRemoved;
          const cx = 19 + col * 13.5;
          const cy = 32 + row * 7.6;
          return isEmpty ? (
            <g key={slotIdx}>
              <circle cx={cx} cy={cy} r="3.4" fill="#CBD5E1" stroke="#64748B" strokeWidth="0.9" />
              <circle cx={cx} cy={cy} r="1.4" fill="#64748B" />
            </g>
          ) : (
            <g key={slotIdx}>
              <circle cx={cx} cy={cy} r="3.5" fill="#FFFFFF" stroke="#0284C7" strokeWidth="1.2" />
              <circle cx={cx} cy={cy} r="1.3" fill="#7DD3FC" />
            </g>
          );
        })
      )}
    </svg>
  );
};

/**
 * Compact red/slate benchtop tip-disposal bin with angled flip-top lid & subtle bio/sharps emblem.
 * Mirrors `MolecularPrimitives.WasteBinSVG` palette upgraded with 3D lid & biohazard motif.
 */
export const LalWasteBinSvg: React.FC<{
  highlight?: boolean;
  hoverActive?: boolean;
  lidOpen?: boolean;
  className?: string;
}> = ({
  highlight = false,
  hoverActive = false,
  lidOpen = false,
  className = 'w-[60px] h-[62px]',
}) => (
  <svg
    viewBox="0 0 74 74"
    className={`${className} overflow-visible`}
    aria-hidden="true"
    style={{ direction: 'ltr' }}
  >
    {/* Ground shadow */}
    <ellipse cx="37" cy="69" rx="22" ry="3.2" fill="#94A3B8" opacity="0.3" />

    {/* Tapered benchtop bin body */}
    <path
      d="M 13 24 L 61 24 L 55 66 Q 54 69 50 69 L 24 69 Q 20 69 19 66 Z"
      fill={hoverActive ? '#FECACA' : highlight ? '#FEF2F2' : '#F1F5F9'}
      stroke={hoverActive || highlight ? '#DC2626' : '#64748B'}
      strokeWidth={hoverActive || highlight ? '2' : '1.5'}
      strokeLinejoin="round"
    />
    {/* Front red warning panel */}
    <path
      d="M 18 33 L 56 33 L 52.5 59 L 21.5 59 Z"
      fill="#FEE2E2"
      stroke="#DC2626"
      strokeWidth="1.2"
    />
    {/* Subtle bio/sharps emblem */}
    <g transform="translate(37, 46)" fill="none" stroke="#B91C1C" strokeWidth="1.6">
      <circle cx="0" cy="-3.6" r="4.2" />
      <circle cx="-3.3" cy="2.1" r="4.2" />
      <circle cx="3.3" cy="2.1" r="4.2" />
      <circle cx="0" cy="0.2" r="2.1" fill="#FEE2E2" />
    </g>

    {/* Angled flip-top red lid */}
    <g
      style={{
        transformOrigin: '14px 23px',
        transform: lidOpen || hoverActive ? 'rotate(-16deg)' : 'rotate(0deg)',
        transition: 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      <path
        d="M 10 24 L 64 24 L 60 11 Q 59 8 55 8 L 19 8 Q 15 8 14 11 Z"
        fill="#DC2626"
        stroke="#991B1B"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Dark drop slot opening */}
      <rect x="23" y="13" width="28" height="6" rx="2.5" fill="#7F1D1D" />
      <rect x="16" y="21.5" width="42" height="2" rx="1" fill="#FCA5A5" opacity="0.55" />
    </g>
  </svg>
);

/**
 * Standing borosilicate glass reagent bottle/vial with screw cap, shoulder geometry,
 * curved meniscus liquid level, subtle label band, and specular glass highlight.
 */
export const LalReagentVialSvg: React.FC<{
  capColor: string;
  liquidColor: string;
  labelCode: string;
  fillPct?: number;
  className?: string;
}> = ({
  capColor,
  liquidColor,
  labelCode,
  fillPct = 66,
  className = 'w-11 h-14',
}) => {
  const clamped = Math.max(20, Math.min(82, fillPct));
  const liqHeight = (clamped / 100) * 32;
  const liqY = 58 - liqHeight;
  const clipId = `lal-vial-clip-${labelCode.replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <svg
      viewBox="0 0 46 66"
      className={`${className} overflow-visible`}
      aria-hidden="true"
      style={{ direction: 'ltr' }}
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M 14 21 L 9 27 L 9 57 Q 9 61 13 61 L 33 61 Q 37 61 37 57 L 37 27 L 32 21 Z" />
        </clipPath>
      </defs>

      {/* Soft ground shadow */}
      <ellipse cx="23" cy="62.5" rx="14" ry="2.2" fill="#94A3B8" opacity="0.3" />

      {/* Knurled polypropylene screw cap */}
      <rect x="14" y="4" width="18" height="10" rx="2.5" fill={capColor} stroke="#0F172A" strokeWidth="1.2" />
      <line x1="18" y1="6" x2="18" y2="12" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.45" />
      <line x1="23" y1="6" x2="23" y2="12" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.45" />
      <line x1="28" y1="6" x2="28" y2="12" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.45" />
      {/* Cap neck ring */}
      <rect x="13" y="14" width="20" height="3.2" rx="1.2" fill={capColor} opacity="0.88" stroke="#0F172A" strokeWidth="0.8" />

      {/* Shouldered borosilicate glass bottle */}
      <path
        d="M 15 17 L 15 21 L 8.5 27.5 L 8.5 57 Q 8.5 61.5 13 61.5 L 33 61.5 Q 37.5 61.5 37.5 57 L 37.5 27.5 L 31 21 L 31 17 Z"
        fill="rgba(255,255,255,0.9)"
        stroke="#64748B"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />

      {/* Interior liquid + meniscus */}
      <g clipPath={`url(#${clipId})`}>
        <rect x="8" y={liqY} width="30" height={liqHeight + 5} fill={liquidColor} />
        <ellipse cx="23" cy={liqY} rx="14.5" ry="2.2" fill="#FFFFFF" opacity="0.72" />
        {/* Crisp front bottle label band */}
        <rect x="10" y="34" width="26" height="15" rx="2" fill="rgba(255,255,255,0.92)" stroke="#CBD5E1" strokeWidth="0.9" />
        <rect x="10" y="34" width="26" height="3.2" fill={capColor} opacity="0.9" />
        <text
          x="23"
          y="45.2"
          textAnchor="middle"
          fontSize="6.4"
          fontWeight="900"
          fontFamily="ui-monospace, monospace"
          fill="#0F172A"
          direction="ltr"
        >
          {labelCode}
        </text>
      </g>

      {/* Glass specular vertical highlight */}
      <path d="M 12.2 29 L 12.2 56" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" opacity="0.82" />
      <path d="M 33.8 31 L 33.8 54" stroke="#CBD5E1" strokeWidth="1" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
};

/**
 * Standalone borosilicate glass reaction tube used both inside the depyrogenated rack
 * and in the topmost 1:1 drag portal when transferring prepared tubes into the Dry-Block.
 */
export const LalReactionTubeSvg: React.FC<{
  id: string;
  code: string;
  collarColor: string;
  fillPct: number;
  liquidColor: string;
  splashing?: boolean;
  className?: string;
}> = ({
  id,
  code,
  collarColor,
  fillPct,
  liquidColor,
  splashing = false,
  className = 'w-12 h-24',
}) => {
  const clamped = Math.max(0, Math.min(100, fillPct));
  const colHeight = clamped * 0.72;
  const topY = 132 - colHeight;

  return (
    <svg
      viewBox="0 0 64 146"
      className={`${className} drop-shadow-xs overflow-visible`}
      aria-hidden="true"
      style={{ direction: 'ltr' }}
    >
      <defs>
        <clipPath id={`lal-tube-clip-${id}`}>
          <path d="M16 14 L16 116 A16 16 0 0 0 48 116 L48 14 Z" />
        </clipPath>
      </defs>

      {/* Glass body backdrop */}
      <path
        d="M15 14 L15 116 A17 17 0 0 0 49 116 L49 14"
        fill="rgba(255,255,255,0.78)"
        stroke="#64748B"
        strokeWidth="2.1"
      />

      {/* Rising animated liquid column */}
      {clamped > 0 && (
        <g clipPath={`url(#lal-tube-clip-${id})`}>
          <rect
            x="14"
            y={topY}
            width="36"
            height={colHeight + 12}
            fill={liquidColor}
            style={{ transition: 'y 320ms cubic-bezier(0.22, 1, 0.36, 1), height 320ms cubic-bezier(0.22, 1, 0.36, 1)' }}
          />
          <ellipse
            cx="32"
            cy={topY}
            rx="16"
            ry="3.1"
            fill="#FFFFFF"
            opacity="0.7"
            style={{ transition: 'cy 320ms cubic-bezier(0.22, 1, 0.36, 1)' }}
          />
        </g>
      )}

      {/* Falling droplets animation while dispensing */}
      {splashing && (
        <g>
          <circle cx="32" cy="48" r="3.4" fill={collarColor} opacity="0.85" />
          <circle cx="30" cy="68" r="2.6" fill={collarColor} opacity="0.65" />
          <circle cx="34" cy="84" r="2.1" fill="#FFFFFF" opacity="0.9" />
        </g>
      )}

      {/* Colored rim & identification collar band */}
      <rect x="13" y="21" width="38" height="15" rx="3" fill={collarColor} />
      <text
        x="32"
        y="32"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="10.2"
        fontWeight="900"
        fontFamily="ui-monospace, monospace"
        direction="ltr"
      >
        {code}
      </text>

      {/* Top lip rim */}
      <ellipse cx="32" cy="14" rx="18.5" ry="4.5" fill="#F8FAFC" stroke="#64748B" strokeWidth="2" />
      <ellipse cx="32" cy="14" rx="14.5" ry="2.6" fill="#E2E8F0" opacity="0.65" />

      {/* Etched volume graduation lines (100 µL & 200 µL) */}
      <line x1="18" y1="98" x2="26" y2="98" stroke="#64748B" strokeWidth="1.2" opacity="0.65" />
      <line x1="18" y1="68" x2="28" y2="68" stroke="#64748B" strokeWidth="1.2" opacity="0.65" />

      {/* Glass specular reflections */}
      <path d="M21 19 L21 113" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" opacity="0.78" />
      <path d="M43 40 L43 110" stroke="#CBD5E1" strokeWidth="1.2" strokeLinecap="round" opacity="0.5" />
    </svg>
  );
};

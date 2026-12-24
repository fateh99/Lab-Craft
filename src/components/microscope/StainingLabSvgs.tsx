import React from 'react';
import type { StainingBenchState } from '../../engine/stainingEngine';

export interface ReagentVisualSpec {
  id: 'crystal-violet' | 'iodine' | 'decolorizer' | 'safranin' | 'lpcb';
  liquidHex: string;
  liquidHighlight: string;
  liquidDeep: string;
  bulbHex: string;
  bulbRim: string;
  labelShort: string;
  ringColor: string;
  timingText: string;
  timingWarn?: boolean;
}

export const GRAM_BOTTLE_SPECS: Record<
  'crystal-violet' | 'iodine' | 'decolorizer' | 'safranin',
  ReagentVisualSpec
> = {
  'crystal-violet': {
    id: 'crystal-violet',
    liquidHex: '#6D28D9',
    liquidHighlight: '#A78BFA',
    liquidDeep: '#4C1D95',
    bulbHex: '#5B21B6',
    bulbRim: '#3B0764',
    labelShort: 'CV',
    ringColor: '#8B5CF6',
    timingText: '60 s',
  },
  iodine: {
    id: 'iodine',
    liquidHex: '#B45309',
    liquidHighlight: '#F59E0B',
    liquidDeep: '#78350F',
    bulbHex: '#92400E',
    bulbRim: '#451A03',
    labelShort: 'I₂',
    ringColor: '#D97706',
    timingText: '60 s',
  },
  decolorizer: {
    id: 'decolorizer',
    liquidHex: '#BAE6FD',
    liquidHighlight: '#F0F9FF',
    liquidDeep: '#38BDF8',
    bulbHex: '#0284C7',
    bulbRim: '#075985',
    labelShort: '95%',
    ringColor: '#0EA5E9',
    timingText: '10–15 s',
    timingWarn: true,
  },
  safranin: {
    id: 'safranin',
    liquidHex: '#E11D48',
    liquidHighlight: '#FB7185',
    liquidDeep: '#9F1239',
    bulbHex: '#BE123C',
    bulbRim: '#881337',
    labelShort: 'SAF',
    ringColor: '#F43F5E',
    timingText: '45–60 s',
  },
};

export const LPCB_BOTTLE_SPEC: ReagentVisualSpec = {
  id: 'lpcb',
  liquidHex: '#2563EB',
  liquidHighlight: '#60A5FA',
  liquidDeep: '#1E3A8A',
  bulbHex: '#1D4ED8',
  bulbRim: '#1E3A8A',
  labelShort: 'LPCB',
  ringColor: '#3B82F6',
  timingText: 'Mount',
};

export function getPuddleVisual(stainState: StainingBenchState): {
  fill: string;
  stroke: string;
  gloss: string;
  isWet: boolean;
} {
  if (stainState.activeReagent === 'crystal-violet') {
    return {
      fill: 'rgba(109, 40, 217, 0.78)',
      stroke: '#4C1D95',
      gloss: 'rgba(221, 214, 254, 0.65)',
      isWet: true,
    };
  }
  if (stainState.activeReagent === 'iodine') {
    return {
      fill: 'rgba(180, 83, 9, 0.74)',
      stroke: '#78350F',
      gloss: 'rgba(254, 243, 199, 0.6)',
      isWet: true,
    };
  }
  if (stainState.activeReagent === 'decolorizer') {
    return {
      fill: 'rgba(186, 230, 253, 0.62)',
      stroke: '#0284C7',
      gloss: 'rgba(255, 255, 255, 0.85)',
      isWet: true,
    };
  }
  if (stainState.activeReagent === 'safranin') {
    return {
      fill: 'rgba(225, 29, 72, 0.72)',
      stroke: '#9F1239',
      gloss: 'rgba(255, 228, 230, 0.62)',
      isWet: true,
    };
  }
  if (stainState.activeReagent === 'lpcb' || stainState.lpcbDropApplied) {
    return {
      fill: 'rgba(37, 99, 235, 0.56)',
      stroke: '#1D4ED8',
      gloss: 'rgba(219, 234, 254, 0.7)',
      isWet: true,
    };
  }
  if (stainState.safraninSec > 0 && stainState.blottedDry) {
    return {
      fill: 'rgba(109, 40, 217, 0.42)',
      stroke: '#5B21B6',
      gloss: 'rgba(255, 255, 255, 0.25)',
      isWet: false,
    };
  }
  if (stainState.safraninSec > 0) {
    return {
      fill: 'rgba(168, 85, 247, 0.34)',
      stroke: '#7E22CE',
      gloss: 'rgba(243, 232, 255, 0.42)',
      isWet: false,
    };
  }
  if (stainState.decolorizerSec > 0) {
    return {
      fill: 'rgba(109, 40, 217, 0.24)',
      stroke: '#6D28D9',
      gloss: 'rgba(255, 255, 255, 0.35)',
      isWet: false,
    };
  }
  if (stainState.iodineSec > 0) {
    return {
      fill: 'rgba(120, 53, 15, 0.32)',
      stroke: '#78350F',
      gloss: 'rgba(254, 243, 199, 0.3)',
      isWet: false,
    };
  }
  if (stainState.crystalVioletSec > 0) {
    return {
      fill: 'rgba(109, 40, 217, 0.36)',
      stroke: '#5B21B6',
      gloss: 'rgba(237, 233, 254, 0.35)',
      isWet: false,
    };
  }
  return {
    fill: 'rgba(203, 213, 225, 0.34)',
    stroke: '#94A3B8',
    gloss: 'rgba(255, 255, 255, 0.45)',
    isWet: false,
  };
}

/**
 * Brand-neutral realistic SVG Bunsen Burner with glowing animated blue inner cone.
 */
export function BunsenBurnerSvg({
  hot = false,
  guided = false,
}: {
  hot?: boolean;
  guided?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 64 78"
      direction="ltr"
      style={{ direction: 'ltr' }}
      className="w-12 h-[58px] sm:w-14 sm:h-[66px] overflow-visible select-none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="bunsen-halo" cx="50%" cy="40%" r="55%">
          <stop offset="0%" stopColor={hot ? '#F59E0B' : '#38BDF8'} stopOpacity={hot ? 0.52 : 0.32} />
          <stop offset="60%" stopColor={hot ? '#F97316' : '#0EA5E9'} stopOpacity={hot ? 0.16 : 0.08} />
          <stop offset="100%" stopColor="#0EA5E9" stopOpacity={0} />
        </radialGradient>
        <linearGradient id="bunsen-barrel" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="32%" stopColor="#94A3B8" />
          <stop offset="65%" stopColor="#64748B" />
          <stop offset="100%" stopColor="#1E293B" />
        </linearGradient>
        <linearGradient id="bunsen-base" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id="flame-outer" x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor={hot ? '#FDE68A' : '#7DD3FC'} stopOpacity="0.92" />
          <stop offset="55%" stopColor={hot ? '#F97316' : '#0EA5E9'} stopOpacity="0.82" />
          <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.6" />
        </linearGradient>
      </defs>

      {/* Ambient glow */}
      <circle
        cx="32"
        cy="26"
        r={hot ? 26 : guided ? 22 : 17}
        fill="url(#bunsen-halo)"
        style={{ transition: 'r 180ms ease-out, opacity 180ms ease-out' }}
      />

      {/* Animated Bunsen Flame */}
      <g className="animate-flame" style={{ transformOrigin: '32px 46px' }}>
        <path
          d={
            hot
              ? 'M32 1 C44 17, 46 37, 32 46 C18 37, 20 17, 32 1 Z'
              : 'M32 5 C42 19, 44 37, 32 46 C20 37, 22 19, 32 5 Z'
          }
          fill="url(#flame-outer)"
        />
        <path
          d="M32 19 C38 28, 38 38, 32 44 C26 38, 26 28, 32 19 Z"
          fill="#E0F2FE"
          fillOpacity="0.95"
        />
        <ellipse cx="32" cy="40" rx="3.2" ry="3.8" fill="#FFFFFF" fillOpacity="0.85" />
      </g>

      {/* Gas inlet nozzle */}
      <path d="M18 65 H11 C9 65 8 66 8 68 V70" fill="none" stroke="#475569" strokeWidth="3.5" strokeLinecap="round" />

      {/* Chimney barrel */}
      <rect x="26" y="44" width="12" height="23" rx="1.8" fill="url(#bunsen-barrel)" />
      {/* Rim lip */}
      <rect x="24.5" y="43.5" width="15" height="2.8" rx="1" fill="#334155" />
      {/* Brass air-control collar & slot */}
      <rect x="25" y="59" width="14" height="5" rx="1" fill="#B45309" opacity="0.9" />
      <rect x="29.5" y="60.3" width="5" height="2.4" rx="1" fill="#0F172A" />

      {/* Weighted iron base */}
      <path d="M15 73 C15 68.5 19.5 66 25 66 H39 C44.5 66 49 68.5 49 73 Z" fill="url(#bunsen-base)" />
      <rect x="13" y="72.5" width="38" height="3.5" rx="1.75" fill="#0F172A" />
    </svg>
  );
}

/**
 * Brand-neutral SVG Glass Dropper Bottle with matching rubber bulb, liquid meniscus,
 * specular reflection, and optional hanging droplet when tilted over the slide.
 */
export function DropperBottleSvg({
  spec,
  tilted = false,
  className = 'w-10 h-12',
}: {
  spec: ReagentVisualSpec;
  tilted?: boolean;
  className?: string;
}) {
  const gradId = `dropper-liq-${spec.id}`;
  const glassId = `dropper-glass-${spec.id}`;
  return (
    <svg
      viewBox="0 0 44 58"
      direction="ltr"
      style={{ direction: 'ltr' }}
      className={`${className} overflow-visible select-none`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={spec.liquidDeep} />
          <stop offset="32%" stopColor={spec.liquidHex} />
          <stop offset="72%" stopColor={spec.liquidHighlight} stopOpacity="0.92" />
          <stop offset="100%" stopColor={spec.liquidDeep} />
        </linearGradient>
        <linearGradient id={glassId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#E2E8F0" stopOpacity="0.7" />
          <stop offset="28%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="78%" stopColor="#F1F5F9" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#CBD5E1" stopOpacity="0.8" />
        </linearGradient>
      </defs>

      {/* Rubber dropper squeeze bulb */}
      <path
        d="M17 13 C17 6.5 18.8 3 22 3 C25.2 3 27 6.5 27 13 Z"
        fill={spec.bulbHex}
        stroke={spec.bulbRim}
        strokeWidth="1"
      />
      <path
        d="M19.5 11.5 C19.5 7.5 20.3 5.5 21.5 5"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.35"
        strokeWidth="1.4"
        strokeLinecap="round"
      />

      {/* Ribbed collar cap */}
      <rect x="14.5" y="13" width="15" height="6" rx="1.6" fill="#1E293B" />
      <line x1="17" y1="14" x2="17" y2="18" stroke="#475569" strokeWidth="0.8" />
      <line x1="20" y1="14" x2="20" y2="18" stroke="#475569" strokeWidth="0.8" />
      <line x1="24" y1="14" x2="24" y2="18" stroke="#475569" strokeWidth="0.8" />
      <line x1="27" y1="14" x2="27" y2="18" stroke="#475569" strokeWidth="0.8" />

      {/* Bottle neck & shoulder */}
      <path
        d="M16 19 H28 V23 C33 24.5 35.5 27.5 35.5 32 V49 C35.5 52 33 54 30 54 H14 C11 54 8.5 52 8.5 49 V32 C8.5 27.5 11 24.5 16 23 Z"
        fill={`url(#${glassId})`}
        stroke="#94A3B8"
        strokeWidth="1.2"
      />

      {/* Liquid volume inside bottle */}
      <path
        d="M10.2 33.5 Q22 36 33.8 33.5 V48.8 C33.8 50.8 32.1 52.3 30 52.3 H14 C11.9 52.3 10.2 50.8 10.2 48.8 Z"
        fill={`url(#${gradId})`}
        opacity={spec.id === 'decolorizer' ? 0.85 : 0.94}
      />
      {/* Meniscus rim highlight */}
      <ellipse
        cx="22"
        cy="33.8"
        rx="11.6"
        ry="2"
        fill={spec.liquidHighlight}
        fillOpacity="0.68"
      />

      {/* Clean minimalist frosted label band */}
      <rect
        x="10.2"
        y="37"
        width="23.6"
        height="10.5"
        rx="1.2"
        fill="#FFFFFF"
        fillOpacity="0.92"
        stroke={spec.ringColor}
        strokeWidth="0.7"
      />
      <text
        x="22"
        y="43.5"
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={spec.labelShort.length > 3 ? 6.4 : 7.4}
        fontWeight="800"
        fill="#0F172A"
        fontFamily="JetBrains Mono, ui-monospace, monospace"
      >
        {spec.labelShort}
      </text>

      {/* Glass specular highlights */}
      <path
        d="M12.5 29 V49"
        stroke="#FFFFFF"
        strokeOpacity="0.72"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M31.5 29.5 V34"
        stroke="#FFFFFF"
        strokeOpacity="0.45"
        strokeWidth="1"
        strokeLinecap="round"
      />

      {/* Hanging droplet when actively tilted over the slide */}
      {tilted && (
        <path
          d="M22 -2 C25 2.5, 25 5, 22 5.2 C19 5, 19 2.5, 22 -2 Z"
          fill={spec.liquidHex}
          stroke={spec.liquidDeep}
          strokeWidth="0.5"
          transform="rotate(180 22 1.5) translate(0, 1)"
        />
      )}
    </svg>
  );
}

/**
 * Brand-neutral LDPE Distilled Water Rinse Wash Bottle with bent delivery spout.
 */
export function WashBottleSvg({
  pouring = false,
  className = 'w-11 h-14',
}: {
  pouring?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 54 62"
      direction="ltr"
      style={{ direction: 'ltr' }}
      className={`${className} overflow-visible select-none`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="wash-water" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0284C7" stopOpacity="0.65" />
          <stop offset="45%" stopColor="#7DD3FC" stopOpacity="0.62" />
          <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.72" />
        </linearGradient>
      </defs>

      {/* Bent gooseneck nozzle tube */}
      <path
        d="M24 14 V6 C24 3.5 26 2 29 2 H38 C40.5 2 42.5 3.5 43.5 6.5 L45 11"
        fill="none"
        stroke="#0284C7"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M24 14 V6 C24 3.5 26 2 29 2 H38 C40.5 2 42.5 3.5 43.5 6.5 L45 11"
        fill="none"
        stroke="#E0F2FE"
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* Active water stream when hovering slide */}
      {pouring && (
        <path
          d="M45 12 Q47.5 22 47 30"
          fill="none"
          stroke="#38BDF8"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeDasharray="4 3"
          className="animate-hplc-stream"
        />
      )}

      {/* Ribbed screw cap */}
      <rect x="17" y="13" width="14" height="7" rx="1.8" fill="#0369A1" />
      <line x1="20" y1="14" x2="20" y2="19" stroke="#38BDF8" strokeWidth="0.9" strokeOpacity="0.6" />
      <line x1="24" y1="14" x2="24" y2="19" stroke="#38BDF8" strokeWidth="0.9" strokeOpacity="0.6" />
      <line x1="28" y1="14" x2="28" y2="19" stroke="#38BDF8" strokeWidth="0.9" strokeOpacity="0.6" />

      {/* Translucent squeeze body */}
      <path
        d="M17.5 20 H30.5 V24 C35.5 25.5 37.5 28.5 37.5 32.5 V52 C37.5 55 35 57 32 57 H16 C13 57 10.5 55 10.5 52 V32.5 C10.5 28.5 12.5 25.5 17.5 24 Z"
        fill="#F0F9FF"
        stroke="#7DD3FC"
        strokeWidth="1.3"
      />

      {/* Water liquid fill */}
      <path
        d="M11.8 33 Q24 35.5 36.2 33 V51.8 C36.2 53.9 34.4 55.4 32 55.4 H16 C13.6 55.4 11.8 53.9 11.8 51.8 Z"
        fill="url(#wash-water)"
      />
      <ellipse cx="24" cy="33.2" rx="12" ry="1.8" fill="#BAE6FD" fillOpacity="0.9" />

      {/* Minimalist H2O label */}
      <rect x="13" y="38.5" width="22" height="10" rx="1.4" fill="#FFFFFF" fillOpacity="0.92" />
      <text
        x="24"
        y="44"
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize="7"
        fontWeight="800"
        fill="#0369A1"
        fontFamily="JetBrains Mono, ui-monospace, monospace"
      >
        H₂O
      </text>

      {/* Specular vertical sheen */}
      <path d="M14.5 29 V50" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Stacked absorbent bibulous blotting paper pad.
 */
export function BlottingPaperSvg({ className = 'w-10 h-12' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 46 54"
      direction="ltr"
      style={{ direction: 'ltr' }}
      className={`${className} overflow-visible select-none`}
      aria-hidden="true"
    >
      {/* Back fanned sheet */}
      <rect
        x="11"
        y="10"
        width="28"
        height="36"
        rx="2.5"
        fill="#FEF3C7"
        stroke="#D97706"
        strokeOpacity="0.45"
        strokeWidth="1"
        transform="rotate(7 25 28)"
      />
      {/* Middle sheet */}
      <rect
        x="8"
        y="11"
        width="28"
        height="36"
        rx="2.5"
        fill="#FFFBEB"
        stroke="#D97706"
        strokeOpacity="0.55"
        strokeWidth="1"
        transform="rotate(-3 22 29)"
      />
      {/* Top textured sheet */}
      <rect
        x="9"
        y="12"
        width="28"
        height="35"
        rx="2.5"
        fill="#FFFDF5"
        stroke="#B45309"
        strokeOpacity="0.5"
        strokeWidth="1.2"
      />
      {/* Subtle fiber dots */}
      <circle cx="16" cy="21" r="0.9" fill="#D97706" fillOpacity="0.35" />
      <circle cx="24" cy="25" r="0.9" fill="#D97706" fillOpacity="0.35" />
      <circle cx="30" cy="20" r="0.9" fill="#D97706" fillOpacity="0.3" />
      <circle cx="19" cy="31" r="0.9" fill="#D97706" fillOpacity="0.32" />
      <circle cx="27" cy="34" r="0.9" fill="#D97706" fillOpacity="0.35" />
      <circle cx="15" cy="38" r="0.9" fill="#D97706" fillOpacity="0.28" />
      {/* Binding strip at top */}
      <rect x="9" y="12" width="28" height="4.5" rx="1.5" fill="#FDE68A" />
      <line x1="9" y1="16.5" x2="37" y2="16.5" stroke="#D97706" strokeOpacity="0.35" strokeWidth="0.8" />
    </svg>
  );
}

/**
 * Beveled square borosilicate glass coverslip for fungal LPCB mounting.
 */
export function CoverslipSvg({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 46 46"
      direction="ltr"
      style={{ direction: 'ltr' }}
      className={`${className} overflow-visible select-none`}
      aria-hidden="true"
    >
      <g transform="rotate(-14 23 23)">
        <rect
          x="8"
          y="8"
          width="30"
          height="30"
          rx="2"
          fill="rgba(224, 242, 254, 0.72)"
          stroke="#0284C7"
          strokeWidth="1.5"
        />
        <line x1="12" y1="30" x2="30" y2="12" stroke="#FFFFFF" strokeWidth="2.4" strokeOpacity="0.85" strokeLinecap="round" />
        <line x1="18" y1="33" x2="33" y2="18" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.65" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/**
 * Compact Radial SVG Countdown / Progress Ring for reaction timing.
 */
export function ReactionTimerRing({
  elapsedSec,
  targetSec,
  accentColor,
  size = 38,
  warn = false,
}: {
  elapsedSec: number;
  targetSec: number;
  accentColor: string;
  size?: number;
  warn?: boolean;
}) {
  const stroke = 3.5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = targetSec > 0 ? Math.min(1, elapsedSec / targetSec) : 0;
  const dashOffset = circumference * (1 - ratio);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      direction="ltr"
      style={{ direction: 'ltr' }}
      className="shrink-0 -rotate-90"
      aria-hidden="true"
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={warn ? 'rgba(244, 63, 94, 0.25)' : 'rgba(148, 163, 184, 0.28)'}
        strokeWidth={stroke}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={warn ? '#E11D48' : accentColor}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={dashOffset}
        style={{ transition: 'stroke-dashoffset 120ms linear' }}
      />
    </svg>
  );
}

export interface GlassSlideArtworkProps {
  organismShortName: string;
  stainState: StainingBenchState;
  protocol: 'gram' | 'lpcb';
  isAr: boolean;
  heatingShimmer?: boolean;
  rinseAnim?: boolean;
  blotAnim?: boolean;
  className?: string;
}

/**
 * Full realistic Frosted Borosilicate Glass Microscope Slide.
 * Reused identically on the two-rod rack AND inside the topmost fixed drag layer
 * so dragging physically moves the ACTUAL slide 1:1 with live stain/heat state.
 */
export function GlassSlideArtwork({
  organismShortName,
  stainState,
  protocol,
  isAr,
  heatingShimmer = false,
  rinseAnim = false,
  blotAnim = false,
  className = 'w-[244px] h-[74px] sm:w-[296px] sm:h-[88px]',
}: GlassSlideArtworkProps) {
  const puddle = getPuddleVisual(stainState);

  const smearLabel = (() => {
    if (stainState.blottedDry) return isAr ? 'جافة ✓' : 'DRY ✓';
    if (stainState.coverslipPlaced) {
      return stainState.airBubbles
        ? isAr
          ? 'فقاعات!'
          : 'BUBBLES!'
        : '45° OK ✓';
    }
    if (stainState.activeReagent === 'crystal-violet') return 'CV';
    if (stainState.activeReagent === 'iodine') return 'I₂';
    if (stainState.activeReagent === 'decolorizer') return 'Alc 95%';
    if (stainState.activeReagent === 'safranin') return isAr ? 'صفرانين' : 'Safranin';
    if (stainState.activeReagent === 'lpcb') return 'LPCB';
    return protocol === 'lpcb' ? (isAr ? 'فطر' : 'FUNGI') : isAr ? 'لطخة' : 'SMEAR';
  })();

  const darkSmearText =
    stainState.activeReagent === 'crystal-violet' ||
    stainState.activeReagent === 'iodine' ||
    stainState.activeReagent === 'safranin' ||
    stainState.activeReagent === 'lpcb';

  return (
    <div
      className={`relative rounded-[10px] border-[1.5px] border-sky-200/90 bg-gradient-to-br from-sky-50/95 via-white/95 to-cyan-50/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_8px_20px_-10px_rgba(15,23,42,0.3)] flex items-center overflow-hidden select-none ${className}`}
      style={{
        boxShadow: heatingShimmer
          ? '0 0 22px rgba(245, 158, 11, 0.55), inset 0 0 18px rgba(251, 191, 36, 0.42)'
          : undefined,
      }}
    >
      {/* Subtle diagonal borosilicate sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,rgba(255,255,255,0.7)_0%,rgba(255,255,255,0)_32%,rgba(186,230,253,0.18)_62%,rgba(255,255,255,0.45)_100%)]"
      />

      {/* Frosted Specimen Tab (always anchored cleanly at start) */}
      <div className="relative z-10 h-full w-[66px] sm:w-[78px] shrink-0 bg-gradient-to-b from-slate-200/90 via-slate-100/90 to-slate-200/80 border-e border-slate-300/90 flex flex-col items-center justify-center px-1 text-center">
        <span
          dir="ltr"
          className="inline-block [unicode-bidi:isolate] font-lab-mono text-[9.5px] sm:text-[10.5px] font-extrabold text-slate-800 leading-tight"
        >
          {organismShortName}
        </span>
        {stainState.heatFixed && (
          <span
            dir="ltr"
            className="mt-1 inline-block [unicode-bidi:isolate] px-1.5 py-0.5 rounded bg-emerald-100/95 text-emerald-800 text-[7.5px] font-extrabold leading-none"
          >
            FIX ✓
          </span>
        )}
        {stainState.heatScorched && (
          <span className="mt-0.5 text-[7.5px] font-extrabold text-rose-700 leading-none">
            {isAr ? 'محروقة' : 'SCORCH'}
          </span>
        )}
      </div>

      {/* Clear Optical Viewing Field with Centered Oval Smear */}
      <div className="relative z-10 flex-1 h-full flex items-center justify-center">
        {/* Live Liquid Stain Pool / Smear Oval */}
        <div
          className="relative w-[108px] sm:w-[132px] h-[44px] sm:h-[52px] rounded-full border-[1.5px] flex items-center justify-center transition-all duration-300"
          style={{
            backgroundColor: puddle.fill,
            borderColor: puddle.stroke,
            boxShadow: puddle.isWet
              ? `inset 0 2px 6px rgba(255,255,255,0.45), 0 4px 12px -4px ${puddle.stroke}`
              : 'inset 0 1px 3px rgba(15,23,42,0.08)',
          }}
        >
          {/* Specular liquid dome highlight */}
          {puddle.isWet && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1.5 left-4 right-8 h-2.5 rounded-full blur-[1px]"
              style={{ backgroundColor: puddle.gloss }}
            />
          )}

          {/* Faint rod texture when stained & blotted */}
          {stainState.blottedDry && (
            <svg
              viewBox="0 0 80 32"
              className="pointer-events-none absolute inset-0 w-full h-full opacity-55"
              aria-hidden="true"
            >
              <g fill={stainState.decolorizerSec > 20 ? '#E11D48' : '#4C1D95'}>
                <rect x="14" y="10" width="9" height="2.4" rx="1.2" transform="rotate(-14 18 11)" />
                <rect x="52" y="9" width="8" height="2.4" rx="1.2" transform="rotate(20 56 10)" />
                <rect x="20" y="21" width="9" height="2.4" rx="1.2" transform="rotate(8 24 22)" />
                <rect x="58" y="20" width="8" height="2.4" rx="1.2" transform="rotate(-16 62 21)" />
              </g>
            </svg>
          )}

          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
            <span
              dir={
                stainState.activeReagent === 'safranin' ||
                stainState.activeReagent === 'none'
                  ? isAr
                    ? 'rtl'
                    : 'ltr'
                  : 'ltr'
              }
              className={`inline-block [unicode-bidi:isolate] text-center leading-none text-[10.5px] sm:text-[11.5px] font-extrabold tracking-tight ${
                darkSmearText
                  ? 'text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]'
                  : 'text-slate-800'
              }`}
            >
              {smearLabel}
            </span>
          </div>
        </div>

        {/* Mounted Glass Coverslip Overlay (LPCB) */}
        {stainState.coverslipPlaced && (
          <div className="pointer-events-none absolute w-[88px] sm:w-[104px] h-[56px] sm:h-[66px] rounded-xs border-2 border-sky-400/80 bg-sky-100/20 shadow-xs">
            {stainState.airBubbles && (
              <>
                <span className="absolute top-2 left-3 w-3 h-3 rounded-full border-2 border-slate-900 bg-white/85" />
                <span className="absolute bottom-2 right-3 w-2.5 h-2.5 rounded-full border-2 border-slate-900 bg-white/85" />
              </>
            )}
          </div>
        )}
      </div>

      {/* Golden Heat-Fix Shimmer Sweep */}
      {heatingShimmer && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20"
          style={{
            background:
              'linear-gradient(105deg, rgba(251,191,36,0) 15%, rgba(251,191,36,0.45) 48%, rgba(249,115,22,0.35) 56%, rgba(251,191,36,0) 85%)',
          }}
        />
      )}

      {/* Brief Water Rinse Trickle Overlay */}
      {rinseAnim && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-b from-sky-300/60 via-cyan-200/35 to-transparent"
        >
          <svg viewBox="0 0 240 74" className="w-full h-full" preserveAspectRatio="none">
            <path d="M90 0 Q105 32 98 74" stroke="#38BDF8" strokeWidth="4" strokeOpacity="0.65" fill="none" />
            <path d="M128 0 Q140 30 132 74" stroke="#7DD3FC" strokeWidth="5" strokeOpacity="0.55" fill="none" />
            <path d="M164 0 Q154 34 166 74" stroke="#0EA5E9" strokeWidth="3.5" strokeOpacity="0.5" fill="none" />
          </svg>
        </div>
      )}

      {/* Gentle Absorbent Blot Press Overlay */}
      {blotAnim && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-1 inset-x-10 z-20 rounded-md bg-amber-100/75 border border-amber-400/70 shadow-md flex items-center justify-center"
        >
          <span className="text-[10px] font-extrabold text-amber-900">
            {isAr ? 'تنشيف لطيف...' : 'Blotting...'}
          </span>
        </div>
      )}
    </div>
  );
}

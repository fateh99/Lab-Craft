import React from 'react';
import { InoculumSourceId, LoopThermalState } from '../../types/lab';

interface BunsenBurnerGraphicProps {
  lit: boolean;
  isHoldingFlame?: boolean;
  className?: string;
}

/**
 * High-craft scientific SVG Bunsen burner with cast-iron beveled base,
 * brass gas inlet, brushed stainless barrel + air-intake collar, and an
 * animated flickering blue/orange dual-cone flame when ignited.
 */
export function BunsenBurnerGraphic({
  lit,
  isHoldingFlame = false,
  className = 'w-11 h-11',
}: BunsenBurnerGraphicProps) {
  const uid = React.useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 64 76"
      className={`${className} overflow-visible shrink-0`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`barrel-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="38%" stopColor="#CBD5E1" />
          <stop offset="68%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
        <linearGradient id={`base-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id={`outerFlame-${uid}`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="52%" stopColor="#38BDF8" />
          <stop offset="82%" stopColor="#FB923C" />
          <stop offset="100%" stopColor="#FDE047" />
        </linearGradient>
        <linearGradient id={`innerFlame-${uid}`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#1D4ED8" />
          <stop offset="58%" stopColor="#7DD3FC" />
          <stop offset="100%" stopColor="#FFFFFF" />
        </linearGradient>
        <radialGradient id={`flameHalo-${uid}`} cx="50%" cy="55%" r="50%">
          <stop
            offset="0%"
            stopColor={isHoldingFlame ? '#FB923C' : '#38BDF8'}
            stopOpacity={isHoldingFlame ? '0.6' : '0.35'}
          />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Lit Animated Flickering Blue + Orange Tip Flame */}
      {lit && (
        <g
          className="animate-flame"
          style={{
            transformOrigin: '32px 42px',
          }}
        >
          {/* Ambient thermal halo */}
          <ellipse
            cx="32"
            cy="24"
            rx={isHoldingFlame ? 21 : 16}
            ry={isHoldingFlame ? 23 : 18}
            fill={`url(#flameHalo-${uid})`}
          />
          {/* Outer blue-to-amber mantle */}
          <path
            d={
              isHoldingFlame
                ? 'M32 2 C44 17, 45 34, 32 42 C19 34, 20 17, 32 2 Z'
                : 'M32 6 C42 20, 43 35, 32 42 C21 35, 22 20, 32 6 Z'
            }
            fill={`url(#outerFlame-${uid})`}
          />
          {/* Hot flickering amber-orange outer wisp */}
          <path
            d={
              isHoldingFlame
                ? 'M32 4 C37 12, 39 19, 32 23 C25 19, 27 12, 32 4 Z'
                : 'M32 8 C36 14, 37 19, 32 22 C27 19, 28 14, 32 8 Z'
            }
            fill="#FDBA74"
            opacity={isHoldingFlame ? '0.95' : '0.78'}
          />
          {/* Inner oxidizing bright cyan-white cone */}
          <path
            d={
              isHoldingFlame
                ? 'M32 16 C38 26, 38 37, 32 41 C26 37, 26 26, 32 16 Z'
                : 'M32 20 C37 28, 37 37, 32 41 C27 37, 27 28, 32 20 Z'
            }
            fill={`url(#innerFlame-${uid})`}
          />
        </g>
      )}

      {/* Brass Gas Inlet Hose Nozzle */}
      <rect x="40" y="59" width="12" height="4" rx="1.5" fill="#B45309" />
      <rect x="49" y="58" width="4" height="6" rx="1" fill="#D97706" />

      {/* Stainless Chimney / Barrel */}
      <rect
        x="26.5"
        y="40"
        width="11"
        height="25"
        rx="2"
        fill={`url(#barrel-${uid})`}
        stroke="#334155"
        strokeWidth="1.2"
      />
      {/* Top Rim Lip */}
      <rect x="25.5" y="39" width="13" height="2.8" rx="1.2" fill="#94A3B8" />

      {/* Knurled Air-Intake Collar + Vent Slot */}
      <rect
        x="24.5"
        y="55"
        width="15"
        height="6"
        rx="1.5"
        fill="#64748B"
        stroke="#334155"
        strokeWidth="1"
      />
      <rect x="29.5" y="56.5" width="5" height="3" rx="1.5" fill="#0F172A" />

      {/* Weighted Cast-Iron Beveled Base */}
      <path
        d="M14 69 C14 65.5, 18 64, 23 64 L41 64 C46 64, 50 65.5, 50 69 L52 72.5 C52 73.5, 51 74, 49.5 74 L14.5 74 C13 74, 12 73.5, 12 72.5 Z"
        fill={`url(#base-${uid})`}
        stroke="#1E293B"
        strokeWidth="1.2"
      />
      {/* Base top highlight */}
      <line
        x1="19"
        y1="66.2"
        x2="45"
        y2="66.2"
        stroke="#94A3B8"
        strokeOpacity="0.45"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface InoculatingLoopGraphicProps {
  tempC: number;
  thermalState: LoopThermalState;
  hasInoculum: boolean;
  className?: string;
}

/**
 * Computes realistic thermal glow palette for the nichrome wire & loop ring
 * from cool steel (~25°C) -> warm amber -> bright orange -> incandescent red-hot (900°C).
 */
export function getLoopThermalVisuals(
  tempC: number,
  thermalState: LoopThermalState
): {
  wireStroke: string;
  ringStroke: string;
  glowColor: string | null;
  glowOpacity: number;
} {
  if (thermalState === 'red-hot' || tempC >= 500) {
    return {
      wireStroke: '#EF4444',
      ringStroke: '#FEF08A',
      glowColor: '#EF4444',
      glowOpacity: 0.85,
    };
  }
  if (thermalState === 'cooling' || tempC >= 160) {
    return {
      wireStroke: '#EA580C',
      ringStroke: '#FB923C',
      glowColor: '#F97316',
      glowOpacity: 0.52,
    };
  }
  if (tempC >= 70) {
    return {
      wireStroke: '#D97706',
      ringStroke: '#F59E0B',
      glowColor: '#F59E0B',
      glowOpacity: 0.28,
    };
  }
  return {
    wireStroke: '#64748B',
    ringStroke: '#475569',
    glowColor: null,
    glowOpacity: 0,
  };
}

/**
 * High-craft scientific SVG Inoculating Loop (`العروة`) featuring an ergonomic
 * anodized handle, brass chuck collet, nichrome wire, incandescent red-hot
 * thermal glow + smooth cooling color transition, and visible microbial
 * droplet/colony film inside the loop ring when loaded.
 */
export function InoculatingLoopGraphic({
  tempC,
  thermalState,
  hasInoculum,
  className = 'w-14 h-8',
}: InoculatingLoopGraphicProps) {
  const uid = React.useId().replace(/:/g, '');
  const visuals = getLoopThermalVisuals(tempC, thermalState);

  return (
    <svg
      viewBox="0 0 120 36"
      className={`${className} overflow-visible shrink-0`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`handle-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="48%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#0369A1" />
        </linearGradient>
        <linearGradient id={`chuck-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E2E8F0" />
          <stop offset="50%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <radialGradient id={`heatGlow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop
            offset="0%"
            stopColor="#FEF08A"
            stopOpacity={visuals.glowOpacity}
          />
          <stop
            offset="48%"
            stopColor={visuals.glowColor ?? '#EF4444'}
            stopOpacity={visuals.glowOpacity * 0.85}
          />
          <stop
            offset="100%"
            stopColor={visuals.glowColor ?? '#EF4444'}
            stopOpacity="0"
          />
        </radialGradient>
      </defs>

      {/* Ergonomic Anodized Handle */}
      <rect
        x="4"
        y="12"
        width="44"
        height="12"
        rx="6"
        fill={`url(#handle-${uid})`}
        stroke="#0369A1"
        strokeWidth="1.4"
      />
      {/* Grip ribbing lines */}
      <line x1="14" y1="13.5" x2="14" y2="22.5" stroke="#BAE6FD" strokeOpacity="0.45" strokeWidth="1.2" />
      <line x1="20" y1="13.5" x2="20" y2="22.5" stroke="#BAE6FD" strokeOpacity="0.45" strokeWidth="1.2" />
      <line x1="26" y1="13.5" x2="26" y2="22.5" stroke="#BAE6FD" strokeOpacity="0.45" strokeWidth="1.2" />

      {/* Metallic Chuck Collet */}
      <path
        d="M48 13 L58 15 L58 21 L48 23 Z"
        fill={`url(#chuck-${uid})`}
        stroke="#475569"
        strokeWidth="1"
      />

      {/* Radiant Thermal Glow Halo Around Hot Nichrome Tip */}
      {visuals.glowColor && (
        <ellipse
          cx="102"
          cy="18"
          rx={thermalState === 'red-hot' ? 18 : 13}
          ry={thermalState === 'red-hot' ? 16 : 11}
          fill={`url(#heatGlow-${uid})`}
          className={thermalState === 'red-hot' ? 'animate-pulse' : ''}
        />
      )}

      {/* Nichrome Wire Shaft */}
      <line
        x1="58"
        y1="18"
        x2="96"
        y2="18"
        stroke={visuals.wireStroke}
        strokeWidth="2.8"
        strokeLinecap="round"
        style={{ transition: 'stroke 220ms ease' }}
      />

      {/* Precision Circular Loop Ring */}
      <circle
        cx="104"
        cy="18"
        r="7.5"
        fill={
          hasInoculum && !visuals.glowColor
            ? 'rgba(16, 185, 129, 0.34)'
            : visuals.glowColor
              ? 'rgba(254, 240, 138, 0.25)'
              : 'none'
        }
        stroke={visuals.ringStroke}
        strokeWidth={thermalState === 'red-hot' ? '3.4' : '2.8'}
        style={{ transition: 'stroke 220ms ease, fill 220ms ease' }}
      />

      {/* Outer Red-Hot Ring Rim for Incandescent Contrast */}
      {thermalState === 'red-hot' && (
        <circle
          cx="104"
          cy="18"
          r="9"
          fill="none"
          stroke="#EF4444"
          strokeWidth="1.5"
          strokeOpacity="0.75"
        />
      )}

      {/* Visible Microbial Inoculum Droplet / Colony Bead Inside Loaded Ring */}
      {hasInoculum && !visuals.glowColor && (
        <g>
          <circle cx="104" cy="18" r="4.2" fill="#10B981" opacity="0.88" />
          <circle cx="102.5" cy="16.4" r="1.4" fill="#ECFDF5" opacity="0.92" />
        </g>
      )}
    </svg>
  );
}

/**
 * Crisp mini laboratory vessel graphic matching the active Inoculum Source
 * (`tsb-broth`, `slant-agar`, `master-plate`, or `clinical-swab`).
 */
export function SourceVesselGraphic({
  sourceId,
  isOpen,
  className = 'w-8 h-8',
}: {
  sourceId: InoculumSourceId;
  isOpen: boolean;
  className?: string;
}) {
  if (sourceId === 'master-plate') {
    return (
      <svg viewBox="0 0 36 36" className={`${className} shrink-0`} aria-hidden="true">
        <circle cx="18" cy="19" r="13" fill="#FEF3C7" stroke="#0284C7" strokeWidth="2" />
        <circle cx="13" cy="17" r="2.2" fill="#F59E0B" />
        <circle cx="21" cy="15" r="1.8" fill="#D97706" />
        <circle cx="18" cy="23" r="2" fill="#F59E0B" />
        <circle cx="23" cy="21" r="1.5" fill="#B45309" />
        {isOpen && (
          <path
            d="M8 10 Q18 4 28 10"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2"
            strokeLinecap="round"
          />
        )}
      </svg>
    );
  }
  if (sourceId === 'clinical-swab') {
    return (
      <svg viewBox="0 0 36 36" className={`${className} shrink-0`} aria-hidden="true">
        <line x1="7" y1="29" x2="24" y2="12" stroke="#CBD5E1" strokeWidth="2.8" strokeLinecap="round" />
        <ellipse
          cx="26"
          cy="10"
          rx="4.2"
          ry="5.8"
          transform="rotate(45 26 10)"
          fill="#FEF3C7"
          stroke="#D97706"
          strokeWidth="1.4"
        />
      </svg>
    );
  }
  // TSB Broth or Slant Agar Glass Test Tube
  const isSlant = sourceId === 'slant-agar';
  return (
    <svg viewBox="0 0 36 36" className={`${className} shrink-0`} aria-hidden="true">
      {/* Tube glass body */}
      <path
        d="M12 8 L24 8 L24 25 C24 29, 21 32, 18 32 C15 32, 12 29, 12 25 Z"
        fill="#F0F9FF"
        stroke="#0284C7"
        strokeWidth="1.8"
      />
      {/* Broth or diagonal Slant Agar */}
      {isSlant ? (
        <path
          d="M13.2 21 L22.8 14 L22.8 25 C22.8 28.2, 20.6 30.8, 18 30.8 C15.4 30.8, 13.2 28.2, 13.2 25 Z"
          fill="#FDE68A"
        />
      ) : (
        <path
          d="M13.2 18 L22.8 18 L22.8 25 C22.8 28.2, 20.6 30.8, 18 30.8 C15.4 30.8, 13.2 28.2, 13.2 25 Z"
          fill="#FBBF24"
          opacity="0.82"
        />
      )}
      {/* Screw cap (lifted if open) */}
      <rect
        x="11"
        y={isOpen ? '1.5' : '4'}
        width="14"
        height="4.5"
        rx="1.5"
        fill={isOpen ? '#38BDF8' : '#0F172A'}
        transform={isOpen ? 'rotate(-14 18 4)' : undefined}
      />
    </svg>
  );
}

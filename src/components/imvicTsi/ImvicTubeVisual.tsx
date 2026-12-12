import React from 'react';
import {
  ImvicOrganismProfile,
  ImvicTsiState,
  ImvicTubeId,
  REQUIRED_REAGENT_DROPS,
} from '../../engine/imvicTsiEngine';

export interface ImvicTubeVisualProps {
  tubeId: ImvicTubeId;
  state: ImvicTsiState;
  profile: ImvicOrganismProfile;
  cx: number;
  topY: number;
  width?: number;
  height?: number;
  /** When true, show live post-incubation colors (Scene 2 & Scene 3). */
  incubated: boolean;
  /** Optional unique ID prefix for SVG clipPaths when rendering multiple instances (e.g. magnified view). */
  idPrefix?: string;
}

/**
 * Scientifically accurate glass test-tube vector renderer for the 5 IMViC + TSI tubes.
 * Renders unincubated media (Scene 1), post-incubation agar shifts (TSI / Citrate),
 * chemical reagent rings & color changes (Kovac's, Methyl Red, Barritt's A+B + aeration),
 * stab channels, fishtail streaks, gas splits/lift, and heavy black FeS (H2S) precipitate.
 */
export function ImvicTubeVisual({
  tubeId,
  state,
  profile,
  cx,
  topY,
  width = 36,
  height = 114,
  incubated,
  idPrefix = 'imvic',
}: ImvicTubeVisualProps) {
  const halfW = width / 2;
  const radius = halfW;
  const bodyBottom = topY + height - radius;
  const clipId = `${idPrefix}-clip-${tubeId}-${Math.round(cx)}-${Math.round(width)}`;

  const innerPath = `M ${cx - halfW + 2} ${topY + 4}
    L ${cx + halfW - 2} ${topY + 4}
    L ${cx + halfW - 2} ${bodyBottom}
    A ${halfW - 2} ${halfW - 2} 0 0 1 ${cx - halfW + 2} ${bodyBottom} Z`;

  const outerPath = `M ${cx - halfW} ${topY + 2}
    L ${cx + halfW} ${topY + 2}
    L ${cx + halfW} ${bodyBottom}
    A ${halfW} ${halfW} 0 0 1 ${cx - halfW} ${bodyBottom} Z`;

  // Liquid / agar geometry metrics
  const liquidTop = topY + height * 0.42;
  const liquidH = topY + height - liquidTop;

  // Agar slant geometry (Citrate & TSI)
  const slantHighY = topY + height * 0.25;
  const slantLowY = topY + height * 0.56;
  const buttTopY = topY + height * 0.56;
  const hasTsiGas = incubated && tubeId === 'tsi' && profile.tsi.gas === '+';
  const hasTsiH2s = incubated && tubeId === 'tsi' && profile.tsi.h2s === '+';

  // Compute live media colors
  const renderContents = () => {
    if (tubeId === 'tryptone') {
      const kFrac = Math.min(1, state.kovacsDrops / REQUIRED_REAGENT_DROPS);
      const isPos = profile.imvic.I === '+';
      const ringColor = isPos ? '#DC2626' : '#EAB308';
      const ringH = Math.max(4, height * 0.1 * kFrac);
      return (
        <g>
          {/* Straw-amber Tryptone Broth (turbid when incubated) */}
          <rect
            x={cx - halfW}
            y={liquidTop}
            width={width}
            height={liquidH}
            fill={incubated ? '#FDE68A' : '#FEF3C7'}
            fillOpacity={incubated ? 0.92 : 0.78}
          />
          {/* Subtle turbidity cloud after incubation */}
          {incubated && (
            <rect
              x={cx - halfW}
              y={liquidTop + 4}
              width={width}
              height={liquidH - 4}
              fill="#F59E0B"
              fillOpacity="0.16"
            />
          )}
          {/* Kovac's Reagent Top Ring (Isoamyl alcohol layer) */}
          {kFrac > 0 && (
            <rect
              x={cx - halfW}
              y={liquidTop - ringH * 0.35}
              width={width}
              height={ringH}
              fill={ringColor}
              fillOpacity={0.35 + kFrac * 0.6}
            />
          )}
          {/* Meniscus sheen */}
          <ellipse
            cx={cx}
            cy={liquidTop}
            rx={halfW - 2}
            ry="2.6"
            fill="#FFFFFF"
            fillOpacity="0.45"
          />
        </g>
      );
    }

    if (tubeId === 'mr') {
      const mrFrac = Math.min(1, state.mrDrops / REQUIRED_REAGENT_DROPS);
      const isPos = profile.imvic.M === '+';
      // Base broth -> transitions smoothly to bright cherry red (+) or golden yellow (-)
      const fillHex =
        mrFrac === 0
          ? incubated
            ? '#FDE68A'
            : '#FEF3C7'
          : isPos
            ? mrFrac >= 0.8
              ? '#DC2626'
              : '#EF4444'
            : '#FACC15';
      return (
        <g>
          <rect
            x={cx - halfW}
            y={liquidTop}
            width={width}
            height={liquidH}
            fill={fillHex}
            fillOpacity={mrFrac > 0 ? 0.45 + mrFrac * 0.48 : incubated ? 0.9 : 0.76}
          />
          <ellipse
            cx={cx}
            cy={liquidTop}
            rx={halfW - 2}
            ry="2.6"
            fill="#FFFFFF"
            fillOpacity="0.42"
          />
        </g>
      );
    }

    if (tubeId === 'vp') {
      const aFrac = Math.min(1, state.barrittsADrops / REQUIRED_REAGENT_DROPS);
      const bFrac = Math.min(1, state.barrittsBDrops / REQUIRED_REAGENT_DROPS);
      const aerFrac = Math.min(1, state.vpAerationPct / 100);
      const isPos = profile.imvic.Vi === '+';
      const topBandH = height * 0.16;

      return (
        <g>
          {/* Base MR-VP Broth */}
          <rect
            x={cx - halfW}
            y={liquidTop}
            width={width}
            height={liquidH}
            fill={incubated ? '#FDE68A' : '#FEF3C7'}
            fillOpacity={incubated ? 0.9 : 0.76}
          />
          {/* Barritt's A amber tint */}
          {aFrac > 0 && (
            <rect
              x={cx - halfW}
              y={liquidTop}
              width={width}
              height={topBandH * 0.8}
              fill="#D97706"
              fillOpacity={0.2 * aFrac}
            />
          )}
          {/* Post-Barritt's A+B + Physical Aeration Top Layer (Crimson-Pink if VP +, Copper-Yellow if VP -) */}
          {bFrac > 0 && (
            <rect
              x={cx - halfW}
              y={liquidTop - 1}
              width={width}
              height={topBandH * (0.45 + aerFrac * 0.75)}
              fill={isPos ? '#BE123C' : '#B45309'}
              fillOpacity={isPos ? 0.2 + aerFrac * 0.76 : 0.25 + aerFrac * 0.35}
            />
          )}
          <ellipse
            cx={cx}
            cy={liquidTop}
            rx={halfW - 2}
            ry="2.6"
            fill="#FFFFFF"
            fillOpacity="0.4"
          />
        </g>
      );
    }

    if (tubeId === 'citrate') {
      const isPos = incubated && profile.imvic.C === '+';
      const agarFill = isPos ? '#1D4ED8' : '#16A34A';
      const slantShade = isPos ? '#2563EB' : '#22C55E';
      return (
        <g>
          {/* Simmons Citrate Agar Slant Body */}
          <path
            d={`M ${cx - halfW} ${slantLowY}
               L ${cx + halfW} ${slantHighY}
               L ${cx + halfW} ${topY + height + 2}
               L ${cx - halfW} ${topY + height + 2} Z`}
            fill={agarFill}
            fillOpacity="0.9"
          />
          {/* Slant Surface Sheen */}
          <polygon
            points={`${cx - halfW},${slantLowY} ${cx + halfW},${slantHighY} ${cx + halfW},${slantHighY + 12} ${cx - halfW},${slantLowY + 10}`}
            fill={slantShade}
            fillOpacity="0.5"
          />
          {/* Fishtail Zigzag Streak Trace */}
          {(state.citrateStreakPct > 10 || incubated) && (
            <path
              d={`M ${cx - halfW * 0.45} ${slantLowY + 2}
                 L ${cx + halfW * 0.25} ${slantLowY - 7}
                 L ${cx - halfW * 0.25} ${slantLowY - 15}
                 L ${cx + halfW * 0.35} ${slantHighY + 10}
                 L ${cx + halfW * 0.05} ${slantHighY + 4}`}
              fill="none"
              stroke={isPos ? '#DBEAFE' : '#DCFCE7'}
              strokeWidth={width > 48 ? '2.4' : '1.6'}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={incubated ? 0.92 : Math.max(0.35, state.citrateStreakPct / 100)}
            />
          )}
        </g>
      );
    }

    // TSI AGAR SLANT
    const slantAcid = incubated && profile.tsi.slantButt === 'A/A';
    const buttAcid =
      incubated && (profile.tsi.slantButt === 'A/A' || profile.tsi.slantButt === 'K/A');
    const slantColor = incubated ? (slantAcid ? '#FACC15' : '#DC2626') : '#E11D48';
    const buttColor = incubated ? (buttAcid ? '#EAB308' : '#DC2626') : '#BE123C';
    const liftOffset = hasTsiGas ? height * 0.075 : 0;

    return (
      <g>
        {/* Gas lift void pocket at bottom of TSI tube when Gas + */}
        {hasTsiGas && (
          <rect
            x={cx - halfW}
            y={topY + height - radius - liftOffset * 0.5}
            width={width}
            height={radius + liftOffset}
            fill="#F8FAFC"
            fillOpacity="0.92"
          />
        )}

        {/* Slant + Butt Agar Mass (lifted slightly if Gas +) */}
        <g transform={hasTsiGas ? `translate(0, ${-liftOffset})` : undefined}>
          {/* Upper Aerobic Slant Zone */}
          <path
            d={`M ${cx - halfW} ${slantLowY}
               L ${cx + halfW} ${slantHighY}
               L ${cx + halfW} ${buttTopY + 3}
               L ${cx - halfW} ${buttTopY + 3} Z`}
            fill={slantColor}
            fillOpacity="0.94"
          />
          {/* Deep Anaerobic Butt Zone */}
          <rect
            x={cx - halfW}
            y={buttTopY}
            width={width}
            height={topY + height - buttTopY - (hasTsiGas ? liftOffset * 0.45 : 0)}
            fill={buttColor}
            fillOpacity="0.95"
          />

          {/* Heavy Black FeS Precipitate in Butt when H2S + */}
          {hasTsiH2s && (
            <g>
              <rect
                x={cx - halfW}
                y={buttTopY + 4}
                width={width}
                height={height * 0.34}
                fill="#0F172A"
                fillOpacity="0.88"
              />
              <ellipse
                cx={cx}
                cy={buttTopY + 6}
                rx={halfW}
                ry="5"
                fill="#1E293B"
                fillOpacity="0.9"
              />
            </g>
          )}

          {/* Gas Bubbles & Agar Split Cracks when Gas + */}
          {hasTsiGas && (
            <g stroke="#FFFBEB" strokeWidth={width > 48 ? '2.2' : '1.4'} fill="#FFFFFF" fillOpacity="0.72">
              <path
                d={`M ${cx - halfW * 0.65} ${buttTopY + height * 0.22}
                   L ${cx - halfW * 0.1} ${buttTopY + height * 0.19}
                   L ${cx + halfW * 0.55} ${buttTopY + height * 0.24}`}
                fill="none"
              />
              <circle cx={cx - halfW * 0.35} cy={buttTopY + height * 0.12} r={width > 48 ? 3.2 : 2.1} />
              <circle cx={cx + halfW * 0.32} cy={buttTopY + height * 0.28} r={width > 48 ? 2.8 : 1.9} />
              <circle cx={cx + halfW * 0.08} cy={buttTopY + height * 0.16} r={width > 48 ? 2.2 : 1.5} />
            </g>
          )}

          {/* Visible Central Butt Stab Channel */}
          {(state.tsiStabDepthPct > 10 || state.tsiStabbed) && (
            <line
              x1={cx}
              y1={buttTopY - 4}
              x2={cx}
              y2={buttTopY + (height * 0.36) * Math.min(1, state.tsiStabDepthPct / 100)}
              stroke={hasTsiH2s ? '#94A3B8' : '#FFFFFF'}
              strokeWidth={width > 48 ? '2.2' : '1.4'}
              strokeDasharray="3 2"
              opacity={incubated ? 0.5 : 0.88}
            />
          )}

          {/* Visible Fishtail Zigzag Streak on TSI Slant */}
          {(state.tsiStreakPct > 10 || state.tsiStreaked) && (
            <path
              d={`M ${cx - halfW * 0.42} ${slantLowY - 1}
                 L ${cx + halfW * 0.28} ${slantLowY - 9}
                 L ${cx - halfW * 0.22} ${slantLowY - 17}
                 L ${cx + halfW * 0.36} ${slantHighY + 9}`}
              fill="none"
              stroke={slantAcid ? '#713F12' : '#FEE2E2'}
              strokeWidth={width > 48 ? '2.2' : '1.5'}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={incubated ? 0.72 : Math.max(0.4, state.tsiStreakPct / 100)}
            />
          )}
        </g>
      </g>
    );
  };

  // Cap color coding matching microbiology bench conventions
  const capFill =
    tubeId === 'tsi'
      ? '#DC2626'
      : tubeId === 'citrate'
        ? '#15803D'
        : tubeId === 'tryptone'
          ? '#D97706'
          : tubeId === 'mr'
            ? '#0284C7'
            : '#7C3AED';

  return (
    <g>
      <defs>
        <clipPath id={clipId}>
          <path d={innerPath} />
        </clipPath>
      </defs>

      {/* Glass Tube Interior Background */}
      <path d={outerPath} fill="#F8FAFC" fillOpacity="0.88" />

      {/* Clipped Media, Slants, Rings & Precipitates */}
      <g clipPath={`url(#${clipId})`}>{renderContents()}</g>

      {/* Glass Tube Outline & Vertical Specular Highlight */}
      <path
        d={outerPath}
        fill="none"
        stroke="#334155"
        strokeWidth={width > 48 ? '2.4' : '1.8'}
      />
      <line
        x1={cx - halfW + 5}
        y1={topY + 10}
        x2={cx - halfW + 5}
        y2={bodyBottom - 4}
        stroke="#FFFFFF"
        strokeWidth={width > 48 ? '3' : '2'}
        strokeLinecap="round"
        opacity="0.55"
        pointerEvents="none"
      />

      {/* Loose-fitting Breathable Culture Tube Cap / Rim */}
      <rect
        x={cx - halfW - 2.5}
        y={topY - 7}
        width={width + 5}
        height="10"
        rx="3.5"
        fill={capFill}
        stroke="#0F172A"
        strokeWidth="1.2"
      />
    </g>
  );
}

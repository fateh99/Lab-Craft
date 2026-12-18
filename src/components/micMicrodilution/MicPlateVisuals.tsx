import React from 'react';
import {
  MIC_FINAL_CONCENTRATIONS,
  MIC_TWO_X_CONCENTRATIONS,
  MicPipetteState,
  MicWellState,
  formatMicConcentration,
} from '../../engine/micMicrodilutionEngine';

/**
 * Compact 96-Well Microtiter Plate Mini-Map (8 rows A–H × 12 columns 1–12)
 * highlighting the active assay row (Row A: A1–A12) so the user always retains
 * spatial context of the full 96-well plate while pipetting into spacious magnified wells.
 */
export function Mic96WellMiniMap({
  x,
  y,
  width,
  height,
  wells,
  activeWellIndex,
  sealed = false,
  isAr,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  wells: MicWellState[];
  activeWellIndex?: number | null;
  sealed?: boolean;
  isAr: boolean;
}) {
  const padX = width * 0.11;
  const padY = height * 0.18;
  const gridW = width - padX * 1.45;
  const gridH = height - padY * 1.45;
  const colStep = gridW / 12;
  const rowStep = gridH / 8;
  const wellR = Math.min(colStep, rowStep) * 0.34;
  const rowLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Polystyrene 96-Well Frame with chamfered A1 corner */}
      <path
        d={`M 8 0 L ${width - 6} 0 Q ${width} 0 ${width} 6 L ${width} ${height - 6} Q ${width} ${height} ${
          width - 6
        } ${height} L 6 ${height} Q 0 ${height} 0 ${height - 6} L 0 8 Z`}
        fill="#f8fafc"
        stroke="#64748b"
        strokeWidth="1.4"
      />
      {/* Highlight band for active Row A */}
      <rect
        x={padX - 3}
        y={padY - 2.5}
        width={gridW + 6}
        height={rowStep + 3}
        rx="4"
        fill="#ccfbf1"
        stroke="#0d9488"
        strokeWidth="1.2"
      />

      {/* Row A–H & Col 1–12 Mini Wells */}
      {rowLetters.map((letter, rIdx) => (
        <g key={letter}>
          {rIdx === 0 || rIdx === 7 ? (
            <text
              x={padX * 0.45}
              y={padY + rIdx * rowStep + rowStep * 0.65}
              textAnchor="middle"
              fill={rIdx === 0 ? '#0f766e' : '#94a3b8'}
              fontSize={Math.max(7, height * 0.085)}
              fontWeight="800"
              fontFamily="monospace"
            >
              {letter}
            </text>
          ) : null}
          {Array.from({ length: 12 }).map((_, cIdx) => {
            const cx = padX + cIdx * colStep + colStep / 2;
            const cy = padY + rIdx * rowStep + rowStep / 2;
            if (rIdx > 0) {
              return (
                <circle
                  key={cIdx}
                  cx={cx}
                  cy={cy}
                  r={wellR}
                  fill="#ffffff"
                  stroke="#cbd5e1"
                  strokeWidth="0.7"
                />
              );
            }
            const w = wells[cIdx];
            const isActive = activeWellIndex === cIdx;
            const fillColor = !w || w.volumeUl === 0
              ? '#ffffff'
              : w.role === 'sc'
              ? '#fef3c7'
              : w.role === 'gc'
              ? w.inoculated
                ? '#fde68a'
                : '#fef9c3'
              : w.hasAntibiotic
              ? '#38bdf8'
              : '#fef3c7';
            return (
              <circle
                key={cIdx}
                cx={cx}
                cy={cy}
                r={isActive ? wellR * 1.25 : wellR}
                fill={fillColor}
                stroke={isActive ? '#0284c7' : '#0f766e'}
                strokeWidth={isActive ? '1.3' : '0.8'}
              />
            );
          })}
        </g>
      ))}

      {/* Translucent Adhesive Seal Gloss when sealed */}
      {sealed && (
        <rect
          x="2"
          y="2"
          width={width - 4}
          height={height - 4}
          rx="5"
          fill="#38bdf8"
          fillOpacity="0.14"
          stroke="#0284c7"
          strokeWidth="1.2"
          strokeDasharray="4 2"
        />
      )}

      {/* Footer caption */}
      <text
        x={width / 2}
        y={height + 13}
        textAnchor="middle"
        fill="#334155"
        fontSize="10.5"
        fontWeight="800"
      >
        {isAr ? 'صفيحة 96 بئراً (الصف A)' : '96-Well Plate (Row A)'}
      </text>
    </g>
  );
}

/**
 * Computes exact SVG centers for all 12 magnified wells arranged in two spacious 6-well banks:
 * Bank 1: A1–A6 (indices 0..5)
 * Bank 2: A7–A12 (indices 6..11)
 */
export function getMagnifiedWellPositions(isMobile: boolean): Array<{ x: number; y: number; r: number }> {
  if (isMobile) {
    // Mobile portrait 420×560 -> Top Zone y=12..324
    const r = 21;
    const xs = [52, 115, 178, 241, 304, 367];
    const row1Y = 166;
    const row2Y = 258;
    return [
      ...xs.map((x) => ({ x, y: row1Y, r })),
      ...xs.map((x) => ({ x, y: row2Y, r })),
    ];
  }
  // Desktop 880×500 -> Top Zone y=14..314, Active Row Bench right of 96-well mini-map
  const r = 29;
  const xs = [264, 364, 464, 564, 664, 764];
  const row1Y = 122;
  const row2Y = 234;
  return [
    ...xs.map((x) => ({ x, y: row1Y, r })),
    ...xs.map((x) => ({ x, y: row2Y, r })),
  ];
}

/**
 * High-Detail Magnified U-Bottom Well Renderer for Scene 1 & Scene 2
 */
export function MicMagnifiedWell({
  well,
  cx,
  cy,
  r,
  isTarget,
  isMixing,
  showFinalConc,
  isMobile,
}: {
  well: MicWellState;
  cx: number;
  cy: number;
  r: number;
  isTarget: boolean;
  isMixing: boolean;
  showFinalConc: boolean;
  isMobile: boolean;
}) {
  const fillFraction = well.volumeUl >= 100 ? 0.92 : well.volumeUl >= 50 ? 0.56 : 0;
  // Color blends from pale amber CAMHB to cool cyan-amber according to antibiotic dilution
  const antibioticRatio =
    well.role === 'dilution' && well.hasAntibiotic
      ? Math.max(0.14, 1 - well.index * 0.088)
      : 0;

  const liquidColor =
    well.role === 'sc'
      ? '#fde68a'
      : well.role === 'gc'
      ? well.inoculated
        ? '#facc15'
        : '#fef08a'
      : well.hasAntibiotic
      ? antibioticRatio > 0.55
        ? '#7dd3fc'
        : antibioticRatio > 0.3
        ? '#a5f3fc'
        : '#d9f99d'
      : '#fef08a';

  const topLabel =
    well.role === 'gc'
      ? 'A11·GC'
      : well.role === 'sc'
      ? 'A12·SC'
      : well.id;

  const subLabel =
    well.role === 'gc'
      ? 'GC (+)'
      : well.role === 'sc'
      ? 'SC (−)'
      : showFinalConc && well.inoculated
      ? `${formatMicConcentration(MIC_FINAL_CONCENTRATIONS[well.index])}`
      : well.hasAntibiotic && well.preInocConcUgMl !== null
      ? `2×:${formatMicConcentration(MIC_TWO_X_CONCENTRATIONS[well.index])}`
      : `${formatMicConcentration(MIC_FINAL_CONCENTRATIONS[well.index])}`;

  const clipId = `mic-well-clip-${well.id}-${isMobile ? 'm' : 'd'}`;
  const liquidTopY = r - 2 * r * fillFraction;

  return (
    <g transform={`translate(${cx}, ${cy})`} data-testid={`mic-well-${well.id}`}>
      <defs>
        <clipPath id={clipId}>
          <circle cx="0" cy="0" r={r - 3} />
        </clipPath>
      </defs>

      {/* Active Target Guidance Ring */}
      {isTarget && (
        <circle
          cx="0"
          cy="0"
          r={r + 5}
          fill="none"
          stroke={isMixing ? '#f59e0b' : '#0d9488'}
          strokeWidth="2.6"
          strokeDasharray="5 3"
        />
      )}

      {/* Outer Polystyrene Well Rim */}
      <circle
        cx="0"
        cy="0"
        r={r}
        fill="#f8fafc"
        stroke={
          well.role === 'sc'
            ? '#0284c7'
            : well.role === 'gc'
            ? '#d97706'
            : isTarget
            ? '#0d9488'
            : '#94a3b8'
        }
        strokeWidth={isTarget ? '2.4' : '1.8'}
      />

      {/* Inner U-Bottom Cavity */}
      <circle cx="0" cy="0" r={r - 3} fill="#e2e8f0" fillOpacity="0.45" />

      {/* Liquid Volume Fill inside U-Bottom */}
      {fillFraction > 0 && (
        <g clipPath={`url(#${clipId})`}>
          <rect
            x={-r}
            y={liquidTopY}
            width={r * 2}
            height={r * 2}
            fill={liquidColor}
            fillOpacity={well.inoculated ? '0.86' : '0.78'}
          />
          {/* Meniscus Rim */}
          <ellipse
            cx="0"
            cy={liquidTopY + 1}
            rx={r - 3}
            ry="3.2"
            fill="#ffffff"
            fillOpacity="0.62"
          />
          {/* Subtle Mixing Swirl Arc when pumping */}
          {isMixing && (
            <circle
              cx="0"
              cy="2"
              r={r * 0.45}
              fill="none"
              stroke="#0369a1"
              strokeWidth="2"
              strokeDasharray="6 4"
            />
          )}
        </g>
      )}

      {/* Polystyrene Specular Glass Highlight */}
      <path
        d={`M ${-r * 0.62} ${-r * 0.35} A ${r * 0.72} ${r * 0.72} 0 0 1 ${r * 0.25} ${-r * 0.66}`}
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.4"
        strokeOpacity="0.82"
        strokeLinecap="round"
      />

      {/* Volume µL Readout inside Well */}
      <text
        x="0"
        y={isMixing ? '-2' : '4'}
        textAnchor="middle"
        fill="#0f172a"
        fontSize={isMobile ? 9.5 : 11}
        fontWeight="900"
        fontFamily="monospace"
        direction="ltr"
      >
        {well.volumeUl > 0 ? `${well.volumeUl}µL` : '0µL'}
      </text>

      {/* Mix Pump Counter (0/3 -> 3/3) when pending vertical mixing */}
      {isMixing && (
        <text
          x="0"
          y={isMobile ? '11' : '14'}
          textAnchor="middle"
          fill="#b45309"
          fontSize={isMobile ? 9.5 : 10.5}
          fontWeight="900"
          fontFamily="monospace"
          direction="ltr"
        >
          ↕ {well.mixPumps}/3
        </text>
      )}

      {/* Top Well ID Label */}
      <text
        x="0"
        y={-r - 6}
        textAnchor="middle"
        fill={well.role === 'sc' ? '#0369a1' : well.role === 'gc' ? '#b45309' : '#0f172a'}
        fontSize={isMobile ? 11 : 12.5}
        fontWeight="900"
        direction="ltr"
      >
        {topLabel}
      </text>

      {/* Bottom Concentration / Role Label */}
      <text
        x="0"
        y={r + (isMobile ? 13 : 15)}
        textAnchor="middle"
        fill={
          well.role === 'sc'
            ? '#0369a1'
            : well.role === 'gc'
            ? '#b45309'
            : well.inoculated
            ? '#047857'
            : '#334155'
        }
        fontSize={isMobile ? 10 : 11.5}
        fontWeight="800"
        fontFamily="monospace"
        direction="ltr"
      >
        {subLabel}
      </text>
    </g>
  );
}

/**
 * Ergonomic Brand-Neutral Single-Channel Micropipette (50 / 100 µL)
 * Tip point sits cleanly at local (0, +58) so the user's finger sits well above the tip.
 */
export function MicPipetteGraphic({
  pipette,
  volumeLabel,
  isDragging,
  hideParkedLabel = false,
  isAr = false,
}: {
  pipette: MicPipetteState;
  volumeLabel: string;
  isDragging: boolean;
  hideParkedLabel?: boolean;
  isAr?: boolean;
}) {
  const liquidColor =
    pipette.liquid === 'camhb'
      ? '#facc15'
      : pipette.liquid === 'stock'
      ? '#0284c7'
      : pipette.liquid === 'serial-50'
      ? '#38bdf8'
      : pipette.liquid === 'inoculum'
      ? '#f59e0b'
      : 'transparent';

  return (
    <g>
      {/* Generous invisible hit area */}
      <rect x="-32" y="-66" width="64" height="132" fill="transparent" />

      {/* Plunger Thumb Cap */}
      <rect x="-7" y="-62" width="14" height="9" rx="3" fill="#0d9488" stroke="#115e59" strokeWidth="1.4" />
      <rect x="-3" y="-53" width="6" height="8" fill="#cbd5e1" />

      {/* Ergonomic Grip Body */}
      <path
        d="M -11 -45 L 11 -45 L 9 -4 L -9 -4 Z"
        rx="5"
        fill="#f8fafc"
        stroke="#334155"
        strokeWidth="1.8"
      />
      {/* Finger Hook */}
      <path
        d="M 10 -40 Q 22 -38 19 -28 Q 16 -22 10 -24"
        fill="none"
        stroke="#0f766e"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      {/* Digital Volume Display Window */}
      <rect x="-7.5" y="-36" width="15" height="22" rx="2.5" fill="#0f172a" />
      <text
        x="0"
        y="-22"
        textAnchor="middle"
        fill="#2dd4bf"
        fontSize="7.2"
        fontWeight="900"
        fontFamily="monospace"
        direction="ltr"
      >
        {volumeLabel}
      </text>

      {/* Lower Shaft Collar */}
      <rect x="-6" y="-4" width="12" height="22" rx="2" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.4" />
      <rect x="-4" y="18" width="8" height="10" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.2" />

      {/* Attached Sterile Yellow Polypropylene Tip (tip apex at y = +58) */}
      {pipette.hasTip && (
        <g>
          <path
            d="M -4.2 28 L 4.2 28 L 1.4 58 L -1.4 58 Z"
            fill="#fef08a"
            fillOpacity="0.88"
            stroke="#ca8a04"
            strokeWidth="1.3"
          />
          {pipette.liquid !== 'empty' && (
            <path
              d="M -2.7 39 L 2.7 39 L 1.3 57 L -1.3 57 Z"
              fill={liquidColor}
              fillOpacity="0.92"
            />
          )}
        </g>
      )}

      {/* Subtle status badge when parked */}
      {!isDragging && !hideParkedLabel && (
        <text
          x="0"
          y="72"
          textAnchor="middle"
          fill="#0f172a"
          fontSize="11"
          fontWeight="900"
          direction={pipette.liquid === 'empty' && pipette.hasTip && isAr ? 'rtl' : 'ltr'}
        >
          {pipette.liquid !== 'empty'
            ? `${pipette.volumeUl} µL`
            : pipette.hasTip
            ? isAr
              ? 'طرف ✓'
              : 'Tip ✓'
            : '50/100 µL'}
        </text>
      )}
    </g>
  );
}

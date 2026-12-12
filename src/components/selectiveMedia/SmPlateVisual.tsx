import React from 'react';
import {
  SM_ORGANISMS,
  SmOrganismId,
  SmPlateId,
} from '../../engine/selectiveMediaEngine';

interface SmPlateVisualProps {
  x: number;
  y: number;
  radius: number;
  plateId: SmPlateId;
  organismId: SmOrganismId;
  streakPct?: number;
  incubated?: boolean;
  backlit?: boolean;
  highlight?: boolean;
  label?: string;
  subLabel?: string;
  isAr?: boolean;
  showCodeBadge?: boolean;
}

// Deterministic realistic colony positions arranged along a classic zigzag streak pattern
const ZIGZAG_COLONIES: Array<{ dx: number; dy: number; r: number }> = [
  // Primary heavy streak (top-left)
  { dx: -0.44, dy: -0.34, r: 0.052 },
  { dx: -0.31, dy: -0.4, r: 0.048 },
  { dx: -0.17, dy: -0.35, r: 0.05 },
  { dx: -0.02, dy: -0.41, r: 0.046 },
  { dx: 0.14, dy: -0.36, r: 0.049 },
  { dx: 0.28, dy: -0.3, r: 0.045 },
  // Second zigzag sweep (mid)
  { dx: -0.38, dy: -0.12, r: 0.05 },
  { dx: -0.2, dy: -0.06, r: 0.055 },
  { dx: -0.01, dy: -0.11, r: 0.052 },
  { dx: 0.18, dy: -0.04, r: 0.048 },
  { dx: 0.35, dy: -0.09, r: 0.044 },
  // Isolated colonies (lower half)
  { dx: -0.28, dy: 0.18, r: 0.056 },
  { dx: -0.06, dy: 0.22, r: 0.054 },
  { dx: 0.15, dy: 0.19, r: 0.058 },
  { dx: 0.33, dy: 0.24, r: 0.05 },
  { dx: -0.12, dy: 0.42, r: 0.055 },
  { dx: 0.12, dy: 0.41, r: 0.052 },
];

export const SmPlateVisual: React.FC<SmPlateVisualProps> = ({
  x,
  y,
  radius,
  plateId,
  organismId,
  streakPct = 0,
  incubated = false,
  backlit = false,
  highlight = false,
  label,
  subLabel,
  isAr = false,
  showCodeBadge = true,
}) => {
  const profile = SM_ORGANISMS[organismId];
  const innerR = radius * 0.87;
  const uid = `sm-plate-${plateId}-${Math.round(radius)}-${backlit ? 'lit' : 'amb'}`;

  // Determine agar fill color depending on medium, incubation & backlight
  const isMsaYellow = incubated && plateId === 'msa' && profile.expectedMsa === 'yellow_man_pos';
  const hasGrowth =
    incubated &&
    ((plateId === 'mac' && profile.macGrowth) ||
      (plateId === 'msa' && profile.msaGrowth) ||
      (plateId === 'blood' && profile.bloodGrowth));

  const agarColors = (() => {
    if (plateId === 'mac') {
      return backlit
        ? { center: '#d97193', edge: '#9d3659' }
        : { center: '#b9486b', edge: '#832342' };
    }
    if (plateId === 'msa') {
      if (isMsaYellow) {
        return backlit
          ? { center: '#fef08a', edge: '#f59e0b' }
          : { center: '#fde047', edge: '#e1637e' };
      }
      return backlit
        ? { center: '#f47292', edge: '#c63b5e' }
        : { center: '#e05375', edge: '#ab2d4d' };
    }
    // 5% Sheep Blood Agar
    return backlit
      ? { center: '#c8232c', edge: '#8a141b' }
      : { center: '#9f1c24', edge: '#6d0e15' };
  })();

  const codeText = plateId === 'mac' ? 'MAC' : plateId === 'msa' ? 'MSA' : 'SBA';

  // Wet zigzag path reveal while streaking in Scene 1
  const showWetStreak = !incubated && streakPct > 4;

  return (
    <g transform={`translate(${x}, ${y})`}>
      <defs>
        <radialGradient id={`${uid}-agar`} cx="45%" cy="40%" r="60%">
          <stop offset="0%" stopColor={agarColors.center} />
          <stop offset="100%" stopColor={agarColors.edge} />
        </radialGradient>
        <radialGradient id={`${uid}-beta`} cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor={backlit ? '#ffffff' : '#fef3c7'} stopOpacity={backlit ? 0.96 : 0.45} />
          <stop offset="58%" stopColor={backlit ? '#fef08a' : '#fca5a5'} stopOpacity={backlit ? 0.88 : 0.32} />
          <stop offset="100%" stopColor="#dc2626" stopOpacity={0} />
        </radialGradient>
      </defs>

      {/* Backlit luminous halo under dish when resting on glowing Transilluminator */}
      {backlit && (
        <circle
          cx={0}
          cy={0}
          r={radius + 7}
          fill="#fef9c3"
          opacity={0.48}
        />
      )}

      {/* Soft drop shadow */}
      <circle cx={2} cy={4} r={radius} fill="#0f172a" opacity={backlit ? 0.1 : 0.16} />

      {/* Outer clear polystyrene Petri rim */}
      <circle
        cx={0}
        cy={0}
        r={radius}
        fill="#f8fafc"
        stroke={highlight ? '#0284c7' : '#94a3b8'}
        strokeWidth={highlight ? 2.8 : 1.8}
      />

      {/* Agar bed */}
      <circle
        cx={0}
        cy={0}
        r={innerR}
        fill={`url(#${uid}-agar)`}
        stroke="#0f172a"
        strokeOpacity={0.12}
        strokeWidth={1.2}
      />

      {/* MSA yellow mannitol fermentation aura around streaked zone */}
      {isMsaYellow && (
        <ellipse
          cx={0}
          cy={0}
          rx={innerR * 0.72}
          ry={innerR * 0.68}
          fill="#fef08a"
          opacity={backlit ? 0.65 : 0.55}
        />
      )}

      {/* Wet glistening zigzag streak marks before incubation */}
      {showWetStreak && (
        <path
          d={`M ${-innerR * 0.52} ${-innerR * 0.38} L ${innerR * 0.36} ${-innerR * 0.34} L ${-innerR * 0.44} ${-innerR * 0.08} L ${innerR * 0.42} ${-innerR * 0.04} L ${-innerR * 0.34} ${innerR * 0.22} L ${innerR * 0.32} ${innerR * 0.26} L ${-innerR * 0.14} ${innerR * 0.44}`}
          fill="none"
          stroke="#ffffff"
          strokeWidth={Math.max(2, radius * 0.04)}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={0.32 + (streakPct / 100) * 0.36}
          strokeDasharray={`${Math.round((streakPct / 100) * 320)} 400`}
        />
      )}

      {/* Incubated Colonies & Differential Halos */}
      {hasGrowth && (
        <g>
          {/* Subtle streak-line base under heavy primary growth */}
          <path
            d={`M ${-innerR * 0.46} ${-innerR * 0.36} Q ${-innerR * 0.05} ${-innerR * 0.4} ${innerR * 0.3} ${-innerR * 0.32}`}
            fill="none"
            stroke={
              plateId === 'mac'
                ? profile.expectedMac === 'pink_lac_pos'
                  ? '#f472b6'
                  : '#f8fafc'
                : plateId === 'msa'
                ? profile.expectedMsa === 'yellow_man_pos'
                  ? '#fbbf24'
                  : '#fbcfe8'
                : '#f8fafc'
            }
            strokeWidth={Math.max(2.5, radius * 0.06)}
            strokeLinecap="round"
            opacity={plateId === 'mac' && profile.expectedMac === 'colorless_lac_neg' ? 0.38 : 0.65}
          />

          {ZIGZAG_COLONIES.map((col, idx) => {
            const cx = col.dx * innerR;
            const cy = col.dy * innerR;
            const cr = Math.max(2.4, col.r * innerR);

            // 1. MacConkey Colonies
            if (plateId === 'mac') {
              if (profile.expectedMac === 'pink_lac_pos') {
                return (
                  <g key={idx}>
                    {/* Bile-salt precipitation pink haze */}
                    <circle cx={cx} cy={cy} r={cr * 1.9} fill="#fbcfe8" opacity={0.34} />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={cr}
                      fill="#ec4899"
                      stroke="#9d174d"
                      strokeWidth={0.9}
                    />
                    <circle cx={cx - cr * 0.3} cy={cy - cr * 0.3} r={cr * 0.32} fill="#fdf2f8" opacity={0.85} />
                  </g>
                );
              }
              // Colorless / pale translucent Lac- colonies (Salmonella)
              return (
                <g key={idx}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={cr}
                    fill="#f8fafc"
                    fillOpacity={0.58}
                    stroke="#e2e8f0"
                    strokeWidth={1}
                  />
                  <circle cx={cx - cr * 0.28} cy={cy - cr * 0.28} r={cr * 0.28} fill="#ffffff" opacity={0.9} />
                </g>
              );
            }

            // 2. MSA Colonies
            if (plateId === 'msa') {
              if (profile.expectedMsa === 'yellow_man_pos') {
                return (
                  <g key={idx}>
                    <circle cx={cx} cy={cy} r={cr * 2.1} fill="#fef08a" opacity={0.45} />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={cr}
                      fill="#f59e0b"
                      stroke="#b45309"
                      strokeWidth={0.9}
                    />
                    <circle cx={cx - cr * 0.3} cy={cy - cr * 0.3} r={cr * 0.32} fill="#fef9c3" opacity={0.9} />
                  </g>
                );
              }
              // Non-mannitol-fermenting halotolerant pink/white colonies (S. epidermidis)
              return (
                <g key={idx}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={cr * 0.92}
                    fill="#fce7f3"
                    stroke="#be185d"
                    strokeWidth={0.8}
                  />
                  <circle cx={cx - cr * 0.26} cy={cy - cr * 0.26} r={cr * 0.28} fill="#ffffff" />
                </g>
              );
            }

            // 3. 5% Sheep Blood Agar Colonies + Backlit Hemolysis Halo
            const isBeta = profile.expectedBlood === 'beta';
            const colFill =
              organismId === 's_aureus'
                ? '#fef08a'
                : organismId === 's_epidermidis'
                ? '#ffffff'
                : '#e2e8f0';
            const colStroke =
              organismId === 's_aureus' ? '#ca8a04' : '#94a3b8';

            return (
              <g key={idx}>
                {isBeta && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={cr * (backlit ? 2.85 : 2.1)}
                    fill={`url(#${uid}-beta)`}
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={cr}
                  fill={colFill}
                  stroke={colStroke}
                  strokeWidth={0.9}
                />
                <circle cx={cx - cr * 0.28} cy={cy - cr * 0.28} r={cr * 0.3} fill="#ffffff" opacity={0.9} />
              </g>
            );
          })}
        </g>
      )}

      {/* Subtle glass lid curved specular reflection */}
      <path
        d={`M ${-innerR * 0.65} ${-innerR * 0.55} A ${innerR * 0.82} ${innerR * 0.82} 0 0 1 ${innerR * 0.55} ${-innerR * 0.62}`}
        fill="none"
        stroke="#ffffff"
        strokeWidth={Math.max(1.8, radius * 0.045)}
        strokeLinecap="round"
        opacity={0.35}
      />

      {/* Crisp Plate Code Tag on bottom rim */}
      {showCodeBadge && (
        <g transform={`translate(0, ${radius - 4})`}>
          <rect
            x={-22}
            y={-10}
            width={44}
            height={18}
            rx={6}
            fill="#0f172a"
            fillOpacity={0.86}
            stroke="#ffffff"
            strokeWidth={1.2}
          />
          <text
            x={0}
            y={3}
            textAnchor="middle"
            fontSize={11}
            fontWeight={900}
            fill="#ffffff"
            direction="ltr"
            unicodeBidi="isolate"
          >
            {codeText}
          </text>
        </g>
      )}

      {/* Optional external labels below dish */}
      {label && (
        <text
          x={0}
          y={radius + 24}
          textAnchor="middle"
          fontSize={14}
          fontWeight={800}
          fill="#0f172a"
          direction={isAr ? 'rtl' : 'ltr'}
          unicodeBidi="isolate"
        >
          {label}
        </text>
      )}
      {subLabel && (
        <text
          x={0}
          y={radius + 41}
          textAnchor="middle"
          fontSize={12}
          fontWeight={600}
          fill="#475569"
          direction={isAr ? 'rtl' : 'ltr'}
          unicodeBidi="isolate"
        >
          {subLabel}
        </text>
      )}
    </g>
  );
};

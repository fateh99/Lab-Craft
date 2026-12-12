import React from 'react';
import {
  GPT_TRACKS,
  GptPlateId,
  GptPlateState,
  GptTrackId,
} from '../../engine/gptEngine';

interface GptPlateVisualProps {
  x: number;
  y: number;
  radius: number;
  trackId: GptTrackId;
  plate: GptPlateState;
  incubated?: boolean;
  highlight?: boolean;
  label?: string;
  subLabel?: string;
  subLabelColor?: string;
  isAr?: boolean;
  showCodeBadge?: boolean;
}

export const GptPlateVisual: React.FC<GptPlateVisualProps> = ({
  x,
  y,
  radius,
  trackId,
  plate,
  incubated = false,
  highlight = false,
  label,
  subLabel,
  subLabelColor = '#475569',
  isAr = false,
  showCodeBadge = true,
}) => {
  const profile = GPT_TRACKS[trackId];
  const innerR = radius * 0.87;
  const uid = `gpt-plate-${trackId}-${plate.id}-${Math.round(radius)}`;

  const badgeText =
    plate.id === 'test'
      ? isAr
        ? 'جديدة'
        : 'TEST'
      : plate.id === 'control'
      ? isAr
        ? 'مرجعية'
        : 'CTRL'
      : isAr
      ? 'سالب'
      : 'NEG';

  const badgeBg =
    plate.id === 'test'
      ? '#0369a1'
      : plate.id === 'control'
      ? '#0f766e'
      : '#475569';

  return (
    <g transform={`translate(${x}, ${y})`}>
      <defs>
        <radialGradient id={`${uid}-agar`} cx="42%" cy="38%" r="62%">
          <stop offset="0%" stopColor={profile.agarFill} />
          <stop offset="100%" stopColor={profile.agarRim} />
        </radialGradient>
        <radialGradient id={`${uid}-drop`} cx="35%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
          <stop offset="65%" stopColor="#bae6fd" stopOpacity="0.68" />
          <stop offset="100%" stopColor="#0284c7" stopOpacity="0.35" />
        </radialGradient>
      </defs>

      {/* Soft ambient shadow */}
      <circle cx={2} cy={4} r={radius} fill="#0f172a" opacity={0.14} />

      {/* Polystyrene dish rim */}
      <circle
        cx={0}
        cy={0}
        r={radius}
        fill="#f8fafc"
        stroke={highlight ? '#0284c7' : '#94a3b8'}
        strokeWidth={highlight ? 2.6 : 1.7}
      />

      {/* TSA / SDA agar bed */}
      <circle
        cx={0}
        cy={0}
        r={innerR}
        fill={`url(#${uid}-agar)`}
        stroke="#78350f"
        strokeOpacity={0.18}
        strokeWidth={1.1}
      />

      {/* Visible 0.1 mL droplet before spreading completes */}
      {!incubated && plate.dropletDeposited && !plate.spreadDone && (
        <g>
          <circle
            cx={0}
            cy={0}
            r={Math.max(7, innerR * (0.24 + (plate.spreadPct / 100) * 0.56))}
            fill={`url(#${uid}-drop)`}
            opacity={Math.max(0.28, 0.9 - (plate.spreadPct / 100) * 0.52)}
          />
          {plate.spreadPct < 15 && (
            <circle cx={-3} cy={-3} r={2.5} fill="#ffffff" opacity={0.9} />
          )}
        </g>
      )}

      {/* Uniform glistening liquid film during/after circular L-spreader sweep */}
      {!incubated && plate.spreadPct > 6 && (
        <g opacity={0.28 + (plate.spreadPct / 100) * 0.34}>
          <circle
            cx={0}
            cy={0}
            r={innerR * 0.78}
            fill="none"
            stroke="#ffffff"
            strokeWidth={Math.max(1.8, radius * 0.04)}
            strokeDasharray={`${Math.round((plate.spreadPct / 100) * 260)} 300`}
            strokeLinecap="round"
          />
          <circle
            cx={0}
            cy={0}
            r={innerR * 0.48}
            fill="none"
            stroke="#e0f2fe"
            strokeWidth={Math.max(1.5, radius * 0.032)}
            strokeDasharray={`${Math.round((plate.spreadPct / 100) * 160)} 200`}
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Incubated Discrete Countable Colonies */}
      {incubated && plate.colonies.length > 0 && (
        <g>
          {plate.colonies.map((col) => {
            const cx = col.x * innerR * 0.95;
            const cy = col.y * innerR * 0.95;
            const cr = Math.max(1.5, (col.r / 100) * innerR * 1.32);
            return (
              <g key={col.id}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={cr}
                  fill={profile.colonyFill}
                  stroke={profile.colonyStroke}
                  strokeWidth={0.65}
                />
                <circle
                  cx={cx - cr * 0.28}
                  cy={cy - cr * 0.28}
                  r={cr * 0.3}
                  fill="#ffffff"
                  opacity={0.9}
                />
              </g>
            );
          })}
        </g>
      )}

      {/* Subtle glass lid specular arc */}
      <path
        d={`M ${-innerR * 0.64} ${-innerR * 0.54} A ${innerR * 0.8} ${innerR * 0.8} 0 0 1 ${innerR * 0.54} ${-innerR * 0.62}`}
        fill="none"
        stroke="#ffffff"
        strokeWidth={Math.max(1.6, radius * 0.042)}
        strokeLinecap="round"
        opacity={0.42}
      />

      {/* Plate Code Tag */}
      {showCodeBadge && (
        <g transform={`translate(0, ${radius - 3})`}>
          <rect
            x={-23}
            y={-9}
            width={46}
            height={17}
            rx={6}
            fill={badgeBg}
            stroke="#ffffff"
            strokeWidth={1.2}
          />
          <text
            x={0}
            y={3}
            textAnchor="middle"
            fontSize={10.5}
            fontWeight={900}
            fill="#ffffff"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
          >
            {badgeText}
          </text>
        </g>
      )}

      {/* Primary & Secondary Labels below dish */}
      {label && (
        <text
          x={0}
          y={radius + 23}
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
          y={radius + 39}
          textAnchor="middle"
          fontSize={12}
          fontWeight={700}
          fill={subLabelColor}
          direction={isAr ? 'rtl' : 'ltr'}
          unicodeBidi="isolate"
        >
          {subLabel}
        </text>
      )}
    </g>
  );
};

export function getGptPlateShortLabel(id: GptPlateId, isAr: boolean): string {
  if (id === 'test') return isAr ? 'الدفعة الجديدة' : 'Test Batch';
  if (id === 'control') return isAr ? 'الدفعة المرجعية' : 'Control Batch';
  return isAr ? 'الشاهد السالب' : 'Neg Control';
}

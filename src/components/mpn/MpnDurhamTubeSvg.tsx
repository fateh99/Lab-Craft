import React from 'react';

export interface MpnDurhamTubeSvgProps {
  /** 'lst' = golden amber broth, 'bglb' = emerald-green Brilliant Green Lactose Bile 2% */
  brothKind: 'lst' | 'bglb';
  /** Double strength 2x LST gets a slightly deeper amber tint and cap band */
  doubleStrength?: boolean;
  /** Whether broth is turbid after incubation */
  turbid?: boolean;
  /** Trapped gas height as percentage of inverted Durham tube (0..45; >= 10% = positive) */
  gasPct?: number;
  /** Pre-existing trapped air bubble before inoculation (warning state) */
  preExistingBubble?: boolean;
  /** Visual tilt angle in degrees (-30..+30) shifts gas bubble realistically along the inverted dome */
  tiltDeg?: number;
  /** Optional scale multiplier (1 for rack tubes, ~2.2 for magnified lens) */
  scale?: number;
  /** Subtle inoculated highlight or status ring */
  inoculated?: boolean;
  /** Optional highlight stroke color (e.g. flagged positive, active target, confirmed) */
  highlightStroke?: string;
  /** Optional short badge rendered on cap (e.g. '2×', '1×', '+') */
  capBadge?: string;
  /** Cap color */
  capColor?: string;
}

/**
 * High-detail layered borosilicate fermentation tube with submerged inverted
 * glass Durham tube, liquid meniscus, turbidity cloud, specular glass highlights,
 * and dynamic gas pocket rendering.
 */
export const MpnDurhamTubeSvg: React.FC<MpnDurhamTubeSvgProps> = ({
  brothKind,
  doubleStrength = false,
  turbid = false,
  gasPct = 0,
  preExistingBubble = false,
  tiltDeg = 0,
  scale = 1,
  inoculated = false,
  highlightStroke,
  capBadge,
  capColor,
}) => {
  const isLst = brothKind === 'lst';

  const brothFill = isLst
    ? turbid
      ? '#eab308'
      : doubleStrength
      ? '#d97706'
      : '#f59e0b'
    : turbid
    ? '#10b981'
    : '#059669';

  const brothOpacity = turbid ? 0.86 : doubleStrength ? 0.66 : 0.56;
  const meniscusStroke = isLst ? '#fef3c7' : '#a7f3d0';
  const resolvedCapColor =
    capColor ?? (isLst ? (doubleStrength ? '#0284c7' : '#475569') : '#047857');

  // Inverted Durham tube sits submerged from y = -12 to y = +29 (height 41px, width 10px)
  const durhamTop = -11;
  const durhamH = 38;
  const effectiveGasPct = preExistingBubble ? 19 : Math.max(0, Math.min(48, gasPct));
  const gasH = effectiveGasPct > 0 ? Math.max(5.5, (effectiveGasPct / 100) * durhamH) : 0;
  // Horizontal shift of trapped gas pocket when tube is gently tilted inside the magnifier
  const bubbleShiftX = Math.max(-2.2, Math.min(2.2, -tiltDeg * 0.08));

  return (
    <g transform={`scale(${scale}) rotate(${tiltDeg})`}>
      {/* Soft contact shadow */}
      <ellipse cx={0} cy={38} rx={12} ry={3} fill="#0f172a" fillOpacity={0.1} />

      {/* Outer highlight halo when active/flagged */}
      {highlightStroke && (
        <rect
          x={-16}
          y={-47}
          width={32}
          height={87}
          rx={14}
          fill={highlightStroke}
          fillOpacity={0.12}
          stroke={highlightStroke}
          strokeWidth={1.8}
          strokeDasharray="4 3"
        />
      )}

      {/* Borosilicate Glass Tube Wall */}
      <path
        d="M -11 -34 L 11 -34 L 11 24 A 11 11 0 0 1 -11 24 Z"
        fill="#f8fafc"
        stroke={highlightStroke ?? (inoculated ? '#0284c7' : '#64748b')}
        strokeWidth={highlightStroke ? 1.8 : 1.35}
      />

      {/* Broth Liquid Volume */}
      <path
        d="M -9.8 -18 L 9.8 -18 L 9.8 24 A 9.8 9.8 0 0 1 -9.8 24 Z"
        fill={brothFill}
        fillOpacity={brothOpacity}
      />

      {/* Turbid Microbial Haze & Fine Sediment */}
      {turbid && (
        <g>
          <path
            d="M -9.2 -16 L 9.2 -16 L 9.2 23 A 9.2 9.2 0 0 1 -9.2 23 Z"
            fill="#fefce8"
            fillOpacity={0.34}
          />
          <ellipse cx={0} cy={30.5} rx={6.5} ry={2.2} fill="#fef08a" fillOpacity={0.75} />
          <circle cx={-4} cy={4} r={1.1} fill="#ffffff" fillOpacity={0.55} />
          <circle cx={4.5} cy={12} r={1.0} fill="#ffffff" fillOpacity={0.5} />
          <circle cx={-3.5} cy={18} r={0.9} fill="#ffffff" fillOpacity={0.5} />
        </g>
      )}

      {/* Translucent Liquid Meniscus */}
      <path
        d="M -9.6 -18 Q 0 -15.5 9.6 -18"
        fill="none"
        stroke={meniscusStroke}
        strokeWidth={1.7}
      />

      {/* SUBMERGED INVERTED GLASS DURHAM TUBE */}
      <g>
        {/* Durham glass outline (closed dome at top, open mouth at bottom) */}
        <path
          d={`M -4.8 ${durhamTop + 4.8} A 4.8 4.8 0 0 1 4.8 ${durhamTop + 4.8} L 4.8 ${durhamTop + durhamH} L -4.8 ${durhamTop + durhamH} Z`}
          fill="#ffffff"
          fillOpacity={0.22}
          stroke="#ffffff"
          strokeOpacity={0.92}
          strokeWidth={1.15}
        />
        {/* Crisp dark outer contrast rim so Durham tube stands out clearly inside amber & green broth */}
        <path
          d={`M -5.1 ${durhamTop + 4.8} A 5.1 5.1 0 0 1 5.1 ${durhamTop + 4.8} L 5.1 ${durhamTop + durhamH}`}
          fill="none"
          stroke="#0f172a"
          strokeOpacity={0.28}
          strokeWidth={0.75}
        />

        {/* Trapped Gas Pocket at Inverted Dome (>= 10% height or pre-existing warning bubble) */}
        {gasH > 0 && (
          <g>
            <path
              d={`M ${-4.2 + bubbleShiftX * 0.35} ${durhamTop + 4.4} A 4.2 4.2 0 0 1 ${4.2 + bubbleShiftX * 0.35} ${durhamTop + 4.4} L ${4.2 + bubbleShiftX * 0.2} ${durhamTop + gasH} Q ${bubbleShiftX} ${durhamTop + gasH + 1.8} ${-4.2 + bubbleShiftX * 0.2} ${durhamTop + gasH} Z`}
              fill={preExistingBubble ? '#fecdd3' : '#ffffff'}
              fillOpacity={0.95}
              stroke={preExistingBubble ? '#e11d48' : '#0284c7'}
              strokeWidth={0.95}
            />
            {/* Gas-liquid meniscus curve inside Durham tube */}
            <path
              d={`M -3.9 ${durhamTop + gasH} Q ${bubbleShiftX} ${durhamTop + gasH + 1.8} 3.9 ${durhamTop + gasH}`}
              fill="none"
              stroke={preExistingBubble ? '#be123c' : '#38bdf8'}
              strokeWidth={1}
            />
          </g>
        )}

        {/* Micro effervescence bubbles rising when actively gas-positive */}
        {!preExistingBubble && gasPct >= 10 && (
          <g fill="#ffffff" fillOpacity={0.85}>
            <circle cx={-1.6} cy={durhamTop + gasH + 5} r={0.95} />
            <circle cx={1.8} cy={durhamTop + gasH + 9.5} r={0.85} />
          </g>
        )}
      </g>

      {/* Left Borosilicate Specular Highlight Strip */}
      <rect
        x={-8.4}
        y={-30}
        width={2.5}
        height={52}
        rx={1.2}
        fill="#ffffff"
        fillOpacity={0.55}
      />

      {/* Screw Cap / Sterile Closure */}
      <rect
        x={-12.5}
        y={-43}
        width={25}
        height={10.5}
        rx={3}
        fill={resolvedCapColor}
        stroke="#0f172a"
        strokeWidth={1.1}
      />
      {capBadge && (
        <text
          x={0}
          y={-35.3}
          textAnchor="middle"
          fontSize={6.8}
          fontWeight={900}
          fill="#ffffff"
          direction="ltr"
        >
          {capBadge}
        </text>
      )}
    </g>
  );
};

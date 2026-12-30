import React from 'react';
import {
  DISSOLUTION_MAX_VOLUME_ML,
  DISSOLUTION_TARGET_VOLUME_ML,
  isBathTempInSpec,
} from '../../engine/dissolutionEngine';

interface DissolutionBathSvgProps {
  mediaVolumeMl: number;
  bathTempC: number;
  degasProgress: number;
  degassed: boolean;
  degassingActive: boolean;
  pouring: boolean;
  saltAddedToVessel: boolean;
  acidInVesselFirst: boolean;
  waterOnAcidVaporActive: boolean;
  compact?: boolean;
}

/**
 * Upgraded lab-grade USP Type I/II Dissolution Vessel & Thermostated Acrylic Water Bath.
 * Features clamped stainless temperature probe, bottom heater coil, beveled borosilicate
 * vessel with sharp graduation ticks, emerald 900 mL calibration ring, curved pour stream,
 * heat shimmer waves, rising micro-bubbles, and HEAT / READY status LED.
 */
export function DissolutionBathSvg({
  mediaVolumeMl,
  bathTempC,
  degasProgress,
  degassed,
  degassingActive,
  pouring,
  saltAddedToVessel,
  acidInVesselFirst,
  waterOnAcidVaporActive,
  compact = false,
}: DissolutionBathSvgProps) {
  const fillRatio = Math.max(0, Math.min(1, mediaVolumeMl / DISSOLUTION_MAX_VOLUME_ML));
  const liquidTopY = 172 - fillRatio * 124; // 1000 mL -> y=48, 900 mL -> y=60.4, 0 mL -> y=172
  const tempReady = isBathTempInSpec(bathTempC);
  const heating = bathTempC >= 35.5;
  const bubbleOpacity = degassed
    ? 0
    : Math.max(0.08, (1 - degasProgress / 100) * 0.85);

  return (
    <div dir="ltr" className="w-full h-full flex items-center justify-center">
      <svg
        direction="ltr"
        style={{ direction: 'ltr' }}
        viewBox="8 12 284 198"
        preserveAspectRatio="xMidYMid meet"
        className={`w-full h-full ${compact ? 'max-h-[168px]' : 'max-h-[245px]'} overflow-visible`}
        role="img"
        aria-label="USP 1000 mL Dissolution Vessel in Thermostated Acrylic Water Bath"
      >
        <defs>
          <linearGradient id="dissBathOuter" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F0F9FF" stopOpacity="0.88" />
            <stop offset="55%" stopColor="#BAE6FD" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#7DD3FC" stopOpacity="0.82" />
          </linearGradient>
          <linearGradient id="dissMediaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.38" />
            <stop offset="65%" stopColor="#0EA5E9" stopOpacity="0.54" />
            <stop offset="100%" stopColor="#0284C7" stopOpacity="0.68" />
          </linearGradient>
          <linearGradient id="dissMetalShaft" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="35%" stopColor="#CBD5E1" />
            <stop offset="65%" stopColor="#94A3B8" />
            <stop offset="100%" stopColor="#1E293B" />
          </linearGradient>
          <linearGradient id="dissGlassRim" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#E2E8F0" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#CBD5E1" stopOpacity="0.95" />
          </linearGradient>
          <clipPath id="dissVesselClip">
            <path d="M 96 42 L 204 42 L 204 140 A 54 38 0 0 1 96 140 Z" />
          </clipPath>
        </defs>

        {/* Bath Base Platform */}
        <rect
          x="18"
          y="194"
          width="264"
          height="12"
          rx="6"
          fill="#1E293B"
          stroke="#0F172A"
          strokeWidth="1.2"
        />
        {/* Live HEAT / READY LED */}
        <g>
          <rect
            x="222"
            y="196.5"
            width="46"
            height="7"
            rx="3.5"
            fill="#0F172A"
            stroke="#334155"
            strokeWidth="0.7"
          />
          <circle
            cx="230"
            cy="200"
            r="2.4"
            fill={tempReady ? '#10B981' : '#F59E0B'}
          />
          <text
            x="236"
            y="202.3"
            fill={tempReady ? '#6EE7B7' : '#FCD34D'}
            fontSize="5.4"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="800"
          >
            {tempReady ? 'READY' : 'HEAT'}
          </text>
        </g>

        {/* Rounded Acrylic Thermostated Water Bath Tank */}
        <rect
          x="22"
          y="66"
          width="256"
          height="129"
          rx="14"
          fill="url(#dissBathOuter)"
          stroke="#64748B"
          strokeWidth="2"
        />
        {/* Acrylic corner highlights */}
        <path
          d="M 30 74 L 30 182"
          stroke="#FFFFFF"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.55"
        />
        <path
          d="M 270 76 L 270 180"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.35"
        />

        {/* Waterline shine across bath */}
        <path
          d="M 24 82 Q 90 79 150 82 T 276 82"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.8"
          opacity="0.75"
        />

        {/* Bottom Heating Element Coil */}
        <path
          d="M 42 183 Q 56 177 70 183 T 98 183 T 126 183 T 154 183 T 182 183 T 210 183 T 238 183 T 258 183"
          fill="none"
          stroke={tempReady ? '#F97316' : heating ? '#FB923C' : '#64748B'}
          strokeWidth="3.5"
          strokeLinecap="round"
          opacity={tempReady ? 0.9 : 0.72}
        />

        {/* Subtle Heat Shimmer Waves when bath reaches operating temperature */}
        {tempReady && (
          <g opacity="0.48">
            {[64, 82, 218, 238].map((wx, i) => (
              <path
                key={wx}
                d={`M ${wx} 168 Q ${wx - 3} 148 ${wx + 2} 130 T ${wx - 1} 96`}
                fill="none"
                stroke="#F59E0B"
                strokeWidth="1.1"
                strokeDasharray="4 4"
                strokeLinecap="round"
                opacity={i % 2 === 0 ? 0.55 : 0.35}
              />
            ))}
          </g>
        )}

        {/* Animated Curved Pouring Stream Entering Vessel */}
        {pouring && mediaVolumeMl < DISSOLUTION_MAX_VOLUME_ML && (
          <g>
            <path
              d={`M 118 14 Q 144 16 149 ${Math.max(48, liquidTopY)}`}
              fill="none"
              stroke="#38BDF8"
              strokeWidth="6.5"
              strokeLinecap="round"
              opacity="0.88"
            />
            <path
              d={`M 120 14 Q 144 16 149 ${Math.max(48, liquidTopY)}`}
              fill="none"
              stroke="#E0F2FE"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.8"
            />
            <ellipse
              cx="149"
              cy={liquidTopY}
              rx="18"
              ry="3.6"
              fill="#BAE6FD"
              opacity="0.8"
            />
          </g>
        )}

        {/* Beveled Borosilicate 1000 mL Hemispherical Dissolution Vessel */}
        <g clipPath="url(#dissVesselClip)">
          {acidInVesselFirst && mediaVolumeMl < 50 && (
            <rect
              x="96"
              y="164"
              width="108"
              height="16"
              fill="#F59E0B"
              opacity="0.62"
            />
          )}

          {mediaVolumeMl > 0 && (
            <>
              <rect
                x="94"
                y={liquidTopY}
                width="112"
                height={186 - liquidTopY}
                fill="url(#dissMediaFill)"
              />
              <ellipse
                cx="150"
                cy={liquidTopY}
                rx="53"
                ry="4.2"
                fill="#E0F2FE"
                opacity="0.92"
              />
              <ellipse
                cx="150"
                cy={liquidTopY + 1}
                rx="46"
                ry="2.2"
                fill="none"
                stroke="#0284C7"
                strokeWidth="0.7"
                opacity="0.4"
              />

              {/* Dissolved Air Micro-Bubbles */}
              {bubbleOpacity > 0.05 &&
                [
                  [114, 156, 2.5],
                  [130, 134, 2.0],
                  [144, 148, 2.6],
                  [160, 128, 2.2],
                  [174, 150, 2.4],
                  [186, 120, 1.9],
                  [124, 110, 2.0],
                  [168, 108, 2.2],
                  [150, 162, 2.1],
                ].map(([bx, by, br], idx) => {
                  const shift = degassingActive ? (degasProgress / 100) * 44 : 0;
                  const cy = Math.max(liquidTopY + 4, by - shift);
                  return cy > liquidTopY + 2 ? (
                    <circle
                      key={idx}
                      cx={bx}
                      cy={cy}
                      r={degassingActive ? br + 0.5 : br}
                      fill="#FFFFFF"
                      stroke="#0284C7"
                      strokeWidth="0.6"
                      opacity={bubbleOpacity}
                    />
                  ) : null;
                })}
            </>
          )}

          {saltAddedToVessel && mediaVolumeMl < 250 && (
            <g opacity="0.9">
              {[128, 138, 148, 158, 168].map((cx, i) => (
                <circle
                  key={cx}
                  cx={cx}
                  cy={169 - (i % 2) * 3}
                  r={2.8}
                  fill="#FFFFFF"
                />
              ))}
            </g>
          )}
        </g>

        {/* Glass Specular Reflection */}
        <path
          d="M 103 48 L 103 136 A 46 31 0 0 0 116 158"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinecap="round"
          opacity="0.58"
        />

        {/* Exothermic Vapor Plume if Water Hits Concentrated Acid */}
        {waterOnAcidVaporActive && (
          <g data-testid="diss-acid-vapor-svg" className="pointer-events-none">
            {[
              { cx: 132, cy: 28, r: 15, o: 0.72 },
              { cx: 152, cy: 18, r: 19, o: 0.8 },
              { cx: 170, cy: 28, r: 14, o: 0.65 },
            ].map((p, idx) => (
              <circle
                key={idx}
                cx={p.cx}
                cy={p.cy}
                r={p.r}
                fill="#F1F5F9"
                stroke="#F43F5E"
                strokeOpacity="0.4"
                strokeWidth="1"
                opacity={p.o}
              />
            ))}
          </g>
        )}

        {/* Vessel Rim Flange */}
        <rect
          x="84"
          y="34"
          width="132"
          height="8"
          rx="4"
          fill="url(#dissGlassRim)"
          stroke="#64748B"
          strokeWidth="1.6"
        />
        {/* Outer Vessel Wall */}
        <path
          d="M 96 42 L 96 140 A 54 38 0 0 0 204 140 L 204 42"
          fill="none"
          stroke="#475569"
          strokeWidth="2.2"
        />

        {/* Emerald 900 mL Calibration Target Ring */}
        <path
          d="M 97 60.4 Q 150 64.5 203 60.4"
          fill="none"
          stroke={Math.abs(mediaVolumeMl - 900) <= 15 ? '#059669' : '#10B981'}
          strokeWidth={Math.abs(mediaVolumeMl - 900) <= 15 ? '2.6' : '1.7'}
          strokeDasharray={Math.abs(mediaVolumeMl - 900) <= 15 ? undefined : '4 2.5'}
          opacity={Math.abs(mediaVolumeMl - 900) <= 15 ? 1 : 0.78}
        />

        {/* Sharp Volume Graduation Ticks */}
        {[
          { ml: 1000, y: 48 },
          { ml: 900, y: 60.4 },
          { ml: 700, y: 85.2 },
          { ml: 500, y: 110 },
          { ml: 300, y: 134.8 },
        ].map(({ ml, y }) => {
          const isTarget = ml === DISSOLUTION_TARGET_VOLUME_ML;
          return (
            <g key={ml}>
              <line
                x1={isTarget ? 185 : 193}
                y1={y}
                x2="203"
                y2={y}
                stroke={isTarget ? '#059669' : '#475569'}
                strokeWidth={isTarget ? 2.2 : 1.2}
              />
              <text
                x="211"
                y={y + 3}
                textAnchor="start"
                fill={isTarget ? '#059669' : '#475569'}
                fontSize={isTarget ? '9.2' : '8'}
                fontFamily="JetBrains Mono, monospace"
                fontWeight={isTarget ? '800' : '600'}
              >
                {ml} mL
              </text>
            </g>
          );
        })}

        {/* Metallic Temperature Probe Mounted in a Real Acrylic Edge Clamp Bracket */}
        <g>
          {/* Clamp mounting bracket gripping top wall of acrylic bath */}
          <rect
            x="38"
            y="54"
            width="22"
            height="14"
            rx="3.5"
            fill="#475569"
            stroke="#1E293B"
            strokeWidth="1.1"
          />
          <rect x="42" y="57.5" width="14" height="7" rx="1.5" fill="#94A3B8" />
          {/* Cable strain relief & head */}
          <rect x="46" y="42" width="6" height="12" rx="2" fill="#1E293B" />
          <path
            d="M 49 42 Q 49 28 34 26 Q 22 25 22 36"
            fill="none"
            stroke="#334155"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Stainless steel immersion shaft */}
          <rect
            x="46"
            y="68"
            width="6"
            height="88"
            rx="2.5"
            fill="url(#dissMetalShaft)"
            stroke="#334155"
            strokeWidth="0.7"
          />
          {/* Sensing tip capsule */}
          <rect
            x="45.2"
            y="152"
            width="7.6"
            height="10"
            rx="3.8"
            fill={tempReady ? '#10B981' : '#0EA5E9'}
            stroke="#1E293B"
            strokeWidth="0.8"
          />
          {/* Live probe readout badge */}
          <rect
            x="24"
            y="196.5"
            width="52"
            height="7"
            rx="3.5"
            fill="#0F172A"
          />
          <text
            x="50"
            y="202.2"
            textAnchor="middle"
            fill={tempReady ? '#6EE7B7' : '#FCD34D'}
            fontSize="5.4"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="800"
          >
            {bathTempC.toFixed(1)} °C
          </text>
        </g>
      </svg>
    </div>
  );
}

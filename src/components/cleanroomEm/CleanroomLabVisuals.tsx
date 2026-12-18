import React from 'react';
import {
  CleanroomZoneId,
  DualIncubationPhase,
  EmColonyMarker,
  EmSamplingPointId,
  FINGER_ORDER,
  FingerId,
} from '../../engine/cleanroomEmEngine';

export function svgTextDir(text?: string): 'rtl' | 'ltr' {
  return text && /[\u0600-\u06FF]/.test(text) ? 'rtl' : 'ltr';
}

export function CleanroomSvgDefs() {
  return (
    <defs>
      <linearGradient id="cr-steel-bench" x1="0" y1="0" x2="1" y2="0.25">
        <stop offset="0%" stopColor="#E2E8F0" />
        <stop offset="28%" stopColor="#F8FAFC" />
        <stop offset="56%" stopColor="#CBD5E1" />
        <stop offset="82%" stopColor="#F1F5F9" />
        <stop offset="100%" stopColor="#CBD5E1" />
      </linearGradient>
      <linearGradient id="cr-steel-cyl" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#64748B" />
        <stop offset="22%" stopColor="#E2E8F0" />
        <stop offset="48%" stopColor="#F8FAFC" />
        <stop offset="76%" stopColor="#94A3B8" />
        <stop offset="100%" stopColor="#475569" />
      </linearGradient>
      <linearGradient id="cr-steel-head" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#F8FAFC" />
        <stop offset="45%" stopColor="#CBD5E1" />
        <stop offset="100%" stopColor="#64748B" />
      </linearGradient>
      <radialGradient id="cr-tsa-agar" cx="38%" cy="34%" r="68%">
        <stop offset="0%" stopColor="#FEF3C7" />
        <stop offset="65%" stopColor="#FDE68A" />
        <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.82" />
      </radialGradient>
      <radialGradient id="cr-rodac-dome" cx="35%" cy="28%" r="70%">
        <stop offset="0%" stopColor="#FFFBEB" />
        <stop offset="52%" stopColor="#FDE68A" />
        <stop offset="85%" stopColor="#F59E0B" stopOpacity="0.92" />
        <stop offset="100%" stopColor="#D97706" />
      </radialGradient>
      <linearGradient id="cr-lid-glass" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.72" />
        <stop offset="50%" stopColor="#E0F2FE" stopOpacity="0.28" />
        <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.45" />
      </linearGradient>
      <linearGradient id="cr-hepa-flow" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#0284C7" stopOpacity="0.52" />
        <stop offset="65%" stopColor="#38BDF8" stopOpacity="0.22" />
        <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="cr-ipa-wipe" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="60%" stopColor="#E0F2FE" />
        <stop offset="100%" stopColor="#BAE6FD" />
      </linearGradient>
      <linearGradient id="cr-glove-nitrile" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#F0F9FF" />
        <stop offset="55%" stopColor="#E0F2FE" />
        <stop offset="100%" stopColor="#BAE6FD" />
      </linearGradient>
      <radialGradient id="cr-darkfield-bg" cx="50%" cy="45%" r="60%">
        <stop offset="0%" stopColor="#1E293B" />
        <stop offset="75%" stopColor="#0F172A" />
        <stop offset="100%" stopColor="#020617" />
      </radialGradient>
    </defs>
  );
}

/** Realistic circular Differential Pressure Gauge (+15 Pa cascade) */
export function DiffPressureGaugeSvg({
  x,
  y,
  pressurePa = 15,
  scale = 1,
}: {
  x: number;
  y: number;
  pressurePa?: number;
  scale?: number;
}) {
  // Angle maps 0..30 Pa -> -130..+130 deg (15 Pa = straight up 0 deg)
  const angleDeg = ((Math.max(0, Math.min(30, pressurePa)) - 15) / 15) * 120;
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      <circle cx="0" cy="0" r="24" fill="#334155" stroke="#94A3B8" strokeWidth="2.2" />
      <circle cx="0" cy="0" r="20" fill="#F8FAFC" />
      {/* Red low-pressure zone (<10 Pa) and Green nominal arc (10..22 Pa) */}
      <path
        d="M -14 10 A 17 17 0 0 1 -9 -14"
        fill="none"
        stroke="#E11D48"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M -8 -15 A 17 17 0 0 1 12 -12"
        fill="none"
        stroke="#059669"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Ticks */}
      {[-110, -55, 0, 55, 110].map((deg) => (
        <line
          key={deg}
          x1="0"
          y1="-17"
          x2="0"
          y2="-13.5"
          stroke="#475569"
          strokeWidth="1.2"
          transform={`rotate(${deg})`}
        />
      ))}
      {/* Needle */}
      <g transform={`rotate(${angleDeg})`}>
        <line x1="0" y1="3" x2="0" y2="-14" stroke="#0F172A" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="0" cy="0" r="2.6" fill="#0284C7" />
      </g>
      <rect x="-15" y="6" width="30" height="10" rx="3" fill="#0F172A" />
      <text
        x="0"
        y="13.5"
        textAnchor="middle"
        fontSize="6.8"
        fontWeight="800"
        fill="#38BDF8"
        fontFamily="monospace"
        direction="ltr"
      >
        +{pressurePa} Pa
      </text>
      <text
        x="0"
        y="34"
        textAnchor="middle"
        fontSize="8.5"
        fontWeight="800"
        fill="#334155"
        direction="ltr"
      >
        ΔP +{pressurePa} Pa
      </text>
    </g>
  );
}

/** Open Sterile Vials under Unidirectional LAF (First Air protection zone) */
export function SterileVialsZoneSvg({
  x,
  y,
  firstAirAlert,
  label,
}: {
  x: number;
  y: number;
  firstAirAlert: boolean;
  label: string;
}) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* First Air protective cone */}
      <rect
        x="-56"
        y="-78"
        width="112"
        height="108"
        rx="10"
        fill={firstAirAlert ? '#FFE4E6' : '#E0F2FE'}
        fillOpacity={firstAirAlert ? 0.52 : 0.25}
        stroke={firstAirAlert ? '#E11D48' : '#0284C7'}
        strokeWidth={firstAirAlert ? 2.2 : 1.3}
        strokeDasharray="5 4"
      />
      <text
        x="0"
        y="-63"
        textAnchor="middle"
        fontSize="9.5"
        fontWeight="900"
        fill={firstAirAlert ? '#BE123C' : '#0369A1'}
        direction={svgTextDir(label)}
      >
        {label}
      </text>
      {/* Stainless tray holding 4 open sterile glass filling vials */}
      <rect x="-46" y="10" width="92" height="14" rx="4" fill="#94A3B8" stroke="#475569" strokeWidth="1.2" />
      {[-30, -10, 10, 30].map((vx, i) => (
        <g key={i} transform={`translate(${vx}, 10)`}>
          {/* Glass vial body */}
          <rect
            x="-7"
            y="-28"
            width="14"
            height="28"
            rx="3"
            fill="#F8FAFC"
            fillOpacity="0.88"
            stroke="#64748B"
            strokeWidth="1.2"
          />
          {/* Sterile injectable liquid */}
          <rect x="-5.8" y="-15" width="11.6" height="13.5" rx="1.5" fill="#BAE6FD" fillOpacity="0.72" />
          {/* Open neck without stopper */}
          <rect x="-4.5" y="-34" width="9" height="6" rx="1" fill="#E2E8F0" stroke="#64748B" strokeWidth="1.1" />
          <ellipse cx="0" cy="-34" rx="4.5" ry="1.6" fill="#0EA5E9" fillOpacity="0.35" stroke="#0284C7" strokeWidth="0.8" />
          {/* Specular highlight */}
          <line x1="-3.5" y1="-25" x2="-3.5" y2="-4" stroke="#FFFFFF" strokeWidth="1.4" strokeOpacity="0.85" />
        </g>
      ))}
    </g>
  );
}

/** High-Detail Impaction Active Air Sampler with removable 300-hole stainless head */
export function ImpactionAirSamplerSvg({
  x,
  y,
  headOpen,
  plateSeated,
  headLocked,
  volumeL,
  samplingActive,
  onSensorDown,
  onHeadPointerDown,
  onSeatedPlatePointerDown,
  sensorLabel,
  scale = 1,
}: {
  x: number;
  y: number;
  headOpen: boolean;
  plateSeated: boolean;
  headLocked: boolean;
  volumeL: number;
  samplingActive: boolean;
  onSensorDown?: (e: React.PointerEvent) => void;
  onHeadPointerDown?: (e: React.PointerEvent) => void;
  onSeatedPlatePointerDown?: (e: React.PointerEvent) => void;
  sensorLabel: string;
  scale?: number;
}) {
  const pct = Math.min(100, Math.round((volumeL / 1000) * 100));
  const readyToSample = plateSeated && headLocked && volumeL < 1000;

  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      {/* Soft shadow */}
      <ellipse cx="0" cy="64" rx="44" ry="8" fill="#0F172A" fillOpacity="0.14" />

      {/* Main metallic instrument body */}
      <path
        d="M -38 -14 L 38 -14 L 42 56 Q 42 63 34 63 L -34 63 Q -42 63 -42 56 Z"
        fill="url(#cr-steel-cyl)"
        stroke="#475569"
        strokeWidth="1.8"
      />
      {/* Top collar / internal 90 mm Petri dish seat */}
      <ellipse cx="0" cy="-14" rx="38" ry="10" fill="#CBD5E1" stroke="#475569" strokeWidth="1.5" />
      <ellipse cx="0" cy="-14" rx="31" ry="7.5" fill="#334155" />

      {/* Seated 90 mm TSA agar plate visible when head is open */}
      {plateSeated && headOpen && (
        <g
          onPointerDown={onSeatedPlatePointerDown}
          style={{ cursor: volumeL >= 1000 ? 'grab' : 'default' }}
          data-testid="cleanroom-seated-active-plate"
        >
          <ellipse cx="0" cy="-15" rx="28" ry="6.8" fill="url(#cr-tsa-agar)" stroke="#D97706" strokeWidth="1.4" />
          <ellipse cx="-6" cy="-16.5" rx="10" ry="2" fill="#FFFFFF" fillOpacity="0.45" />
        </g>
      )}

      {/* LCD Screen: Flow Volume (0..1000 L / 1 m³) */}
      <rect x="-29" y="2" width="58" height="26" rx="5" fill="#0F172A" stroke="#64748B" strokeWidth="1.3" />
      <text
        x="0"
        y="13.5"
        textAnchor="middle"
        fontSize="10.5"
        fontWeight="900"
        fill={volumeL >= 1000 ? '#34D399' : '#38BDF8'}
        fontFamily="monospace"
        direction="ltr"
      >
        {volumeL} L
      </text>
      <text
        x="0"
        y="23.5"
        textAnchor="middle"
        fontSize="7"
        fontWeight="700"
        fill="#94A3B8"
        fontFamily="monospace"
        direction="ltr"
      >
        100 L/min · {pct}%
      </text>

      {/* Tactile Press-and-Hold Start Sensor Ring (Zero-button Pointer Event surface) */}
      <g
        onPointerDown={onSensorDown}
        data-testid="cleanroom-sampler-sensor"
        style={{ cursor: readyToSample ? 'pointer' : 'default' }}
      >
        <rect
          x="-28"
          y="34"
          width="56"
          height="21"
          rx="10.5"
          fill={
            volumeL >= 1000
              ? '#059669'
              : samplingActive
                ? '#0284C7'
                : readyToSample
                  ? '#0D9488'
                  : '#475569'
          }
          stroke={readyToSample ? '#99F6E4' : '#94A3B8'}
          strokeWidth={readyToSample ? 1.8 : 1.1}
        />
        <text
          x="0"
          y="47.5"
          textAnchor="middle"
          fontSize="8.2"
          fontWeight="900"
          fill="#FFFFFF"
          direction={volumeL >= 1000 ? 'ltr' : svgTextDir(sensorLabel)}
        >
          {volumeL >= 1000 ? '1 m³ ✓' : sensorLabel}
        </text>
      </g>

      {/* Perforated Stainless-Steel Impaction Head (300-hole sieve) */}
      {!headOpen && (
        <g
          onPointerDown={onHeadPointerDown}
          data-testid="cleanroom-sampler-head"
          style={{ cursor: 'grab' }}
        >
          {/* Intake streamlines when actively sampling */}
          {samplingActive && (
            <g>
              {[-24, -12, 0, 12, 24].map((sx, idx) => (
                <path
                  key={idx}
                  d={`M ${sx} -72 Q ${sx * 0.7} -52 ${sx * 0.65} -36`}
                  fill="none"
                  stroke="#0284C7"
                  strokeWidth="2"
                  strokeDasharray="4 3"
                  strokeLinecap="round"
                />
              ))}
            </g>
          )}
          <path
            d="M -40 -14 L -40 -30 Q -40 -38 0 -38 Q 40 -38 40 -30 L 40 -14 Z"
            fill="url(#cr-steel-head)"
            stroke="#475569"
            strokeWidth="1.8"
          />
          <ellipse cx="0" cy="-31" rx="39" ry="9" fill="#E2E8F0" stroke="#475569" strokeWidth="1.4" />
          {/* Perforated 300-hole sieve dots */}
          {[-24, -16, -8, 0, 8, 16, 24].map((hx) =>
            [-34, -31, -28].map((hy) => (
              <circle
                key={`${hx}-${hy}`}
                cx={hx}
                cy={hy}
                r="1.1"
                fill="#1E293B"
              />
            ))
          )}
          {/* Lock indicator dot */}
          <circle cx="31" cy="-21" r="2.8" fill={headLocked ? '#10B981' : '#F59E0B'} />
        </g>
      )}
    </g>
  );
}

/** Detached Perforated Stainless Head resting on cleanroom bench */
export function DetachedSamplerHeadSvg({
  x,
  y,
  onPointerDown,
  label,
}: {
  x: number;
  y: number;
  onPointerDown?: (e: React.PointerEvent) => void;
  label: string;
}) {
  return (
    <g
      transform={`translate(${x}, ${y})`}
      onPointerDown={onPointerDown}
      data-testid="cleanroom-detached-head"
      style={{ cursor: 'grab' }}
    >
      <ellipse cx="0" cy="14" rx="36" ry="7" fill="#0F172A" fillOpacity="0.12" />
      <path
        d="M -35 12 L -35 -4 Q -35 -12 0 -12 Q 35 -12 35 -4 L 35 12 Z"
        fill="url(#cr-steel-head)"
        stroke="#475569"
        strokeWidth="1.7"
      />
      <ellipse cx="0" cy="-5" rx="34" ry="8" fill="#E2E8F0" stroke="#475569" strokeWidth="1.3" />
      {[-20, -10, 0, 10, 20].map((hx) =>
        [-7, -4].map((hy) => <circle key={`${hx}-${hy}`} cx={hx} cy={hy} r="1.1" fill="#1E293B" />)
      )}
      <text x="0" y="27" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#334155">
        {label}
      </text>
    </g>
  );
}

/** High-Detail 90 mm TSA Plate (Active Air / Settle Plate / Glove Print) */
export function TsaPetriPlateSvg({
  x,
  y,
  radius = 30,
  lidOn = true,
  label,
  subLabel,
  badgeColor = '#0284C7',
  exposurePct,
  fingersPrinted,
  onPointerDown,
  testId,
}: {
  x: number;
  y: number;
  radius?: number;
  lidOn?: boolean;
  label: string;
  subLabel?: string;
  badgeColor?: string;
  exposurePct?: number;
  fingersPrinted?: Record<FingerId, boolean>;
  onPointerDown?: (e: React.PointerEvent) => void;
  testId?: string;
}) {
  const fingerSpots: Record<FingerId, [number, number]> = {
    thumb: [-radius * 0.56, radius * 0.2],
    index: [-radius * 0.34, -radius * 0.34],
    middle: [0, -radius * 0.45],
    ring: [radius * 0.34, -radius * 0.32],
    little: [radius * 0.55, 0],
  };

  return (
    <g
      transform={`translate(${x}, ${y})`}
      onPointerDown={onPointerDown}
      data-testid={testId}
      style={{ cursor: onPointerDown ? 'grab' : 'default' }}
    >
      {/* Drop shadow */}
      <circle cx="0" cy="4" r={radius + 2} fill="#0F172A" fillOpacity="0.12" />
      {/* Polystyrene base wall */}
      <circle cx="0" cy="0" r={radius + 2} fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.6" />
      {/* Golden-amber TSA agar */}
      <circle cx="0" cy="0" r={radius - 2.5} fill="url(#cr-tsa-agar)" stroke="#D97706" strokeWidth="1" />

      {/* Optional 5-finger imprints */}
      {fingersPrinted &&
        FINGER_ORDER.map((f) => {
          const [fx, fy] = fingerSpots[f];
          const done = fingersPrinted[f];
          return (
            <ellipse
              key={f}
              cx={fx}
              cy={fy}
              rx={radius * 0.14}
              ry={radius * 0.19}
              fill={done ? '#FFFFFF' : 'none'}
              fillOpacity={done ? 0.52 : 0}
              stroke={done ? '#0D9488' : '#B45309'}
              strokeWidth={done ? 1.5 : 1}
              strokeDasharray={done ? undefined : '2.5 2'}
            />
          );
        })}

      {/* Translucent glass lid specular if closed */}
      {lidOn && (
        <g pointerEvents="none">
          <circle cx="0" cy="0" r={radius + 3.2} fill="url(#cr-lid-glass)" stroke="#64748B" strokeWidth="1.4" />
          <path
            d={`M ${-radius * 0.58} ${-radius * 0.48} Q 0 ${-radius * 0.85} ${radius * 0.55} ${-radius * 0.4}`}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeOpacity="0.82"
          />
        </g>
      )}

      {/* Optional exposure radial ring */}
      {typeof exposurePct === 'number' && exposurePct > 0 && (
        <circle
          cx="0"
          cy="0"
          r={radius + 6}
          fill="none"
          stroke={exposurePct >= 100 ? '#059669' : '#0284C7'}
          strokeWidth="3.2"
          strokeDasharray={`${(exposurePct / 100) * (2 * Math.PI * (radius + 6))} 300`}
          transform="rotate(-90)"
          strokeLinecap="round"
        />
      )}

      {/* Clean crisp label */}
      <text
        x="0"
        y={radius + 17}
        textAnchor="middle"
        fontSize="10.5"
        fontWeight="900"
        fill="#0F172A"
        direction={svgTextDir(label)}
      >
        {label}
      </text>
      {subLabel && (
        <text
          x="0"
          y={radius + 29}
          textAnchor="middle"
          fontSize="8.8"
          fontWeight="800"
          fill={badgeColor}
          direction={svgTextDir(subLabel)}
        >
          {subLabel}
        </text>
      )}
    </g>
  );
}

/** 55 mm Convex RODAC Contact Plate showing domed meniscus + Lecithin/Tween 80 neutralizers */
export function RodacContactPlateSvg({
  x,
  y,
  lidOn = true,
  inverted = false,
  pressPct = 0,
  label,
  subLabel,
  onPointerDown,
  testId,
}: {
  x: number;
  y: number;
  lidOn?: boolean;
  inverted?: boolean;
  pressPct?: number;
  label?: string;
  subLabel?: string;
  onPointerDown?: (e: React.PointerEvent) => void;
  testId?: string;
}) {
  const r = 24;
  return (
    <g
      transform={`translate(${x}, ${y})`}
      onPointerDown={onPointerDown}
      data-testid={testId}
      style={{ cursor: onPointerDown ? 'grab' : 'default' }}
    >
      <ellipse cx="0" cy="11" rx={r + 2} ry="8" fill="#0F172A" fillOpacity="0.16" />

      {/* Side-angle 2.5D view emphasizing the CONVEX agar dome */}
      {inverted ? (
        <g>
          {/* Base grid visible on top when inverted onto stainless steel */}
          <rect x={-r} y="-12" width={r * 2} height="16" rx="6" fill="#F8FAFC" stroke="#64748B" strokeWidth="1.6" />
          <ellipse cx="0" cy="-12" rx={r} ry="8" fill="#F1F5F9" stroke="#64748B" strokeWidth="1.5" />
          {/* Counting grid lines on RODAC underside */}
          <line x1="-14" y1="-12" x2="14" y2="-12" stroke="#94A3B8" strokeWidth="0.8" />
          <line x1="0" y1="-18" x2="0" y2="-6" stroke="#94A3B8" strokeWidth="0.8" />
          {/* Pressed convex amber agar edge making contact with steel */}
          <path d={`M ${-r + 2} 4 Q 0 11 ${r - 2} 4`} fill="#F59E0B" fillOpacity="0.85" />
        </g>
      ) : (
        <g>
          {/* Polystyrene cup base */}
          <path
            d={`M ${-r} 0 L ${-r} 9 Q 0 16 ${r} 9 L ${r} 0 Z`}
            fill="#E2E8F0"
            stroke="#64748B"
            strokeWidth="1.5"
          />
          {/* Convex Meniscus Dome protruding clearly above rim */}
          <ellipse cx="0" cy="0" rx={r} ry="9" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.3" />
          <path
            d={`M ${-r + 2} -1 Q 0 -18 ${r - 2} -1 Z`}
            fill="url(#cr-rodac-dome)"
            stroke="#D97706"
            strokeWidth="1.2"
          />
          {/* Specular dome gloss */}
          <path
            d="M -11 -6 Q -2 -12 8 -6"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeOpacity="0.85"
          />
          {/* Translucent lid if capped */}
          {lidOn && (
            <path
              d={`M ${-r - 2} 2 L ${-r - 2} -9 Q 0 -22 ${r + 2} -9 L ${r + 2} 2 Z`}
              fill="url(#cr-lid-glass)"
              stroke="#64748B"
              strokeWidth="1.3"
            />
          )}
        </g>
      )}

      {/* Radial press-and-hold ring (5-10s steady downward pressure) */}
      {pressPct > 0 && (
        <circle
          cx="0"
          cy="-2"
          r={r + 8}
          fill="none"
          stroke={pressPct >= 100 ? '#059669' : '#0D9488'}
          strokeWidth="3.5"
          strokeDasharray={`${(pressPct / 100) * (2 * Math.PI * (r + 8))} 300`}
          transform="rotate(-90 0 -2)"
          strokeLinecap="round"
        />
      )}

      {label && (
        <text
          x="0"
          y="29"
          textAnchor="middle"
          fontSize="10.5"
          fontWeight="900"
          fill="#0F172A"
          direction={svgTextDir(label)}
        >
          {label}
        </text>
      )}
      {subLabel && (
        <text
          x="0"
          y="41"
          textAnchor="middle"
          fontSize="8.5"
          fontWeight="800"
          fill="#0D9488"
          direction={svgTextDir(subLabel)}
        >
          {subLabel}
        </text>
      )}
    </g>
  );
}

/** Sterile 70% IPA Cleanroom Wipe */
export function SterileIpaWipeSvg({
  x,
  y,
  active = false,
  done = false,
  label,
  onPointerDown,
}: {
  x: number;
  y: number;
  active?: boolean;
  done?: boolean;
  label?: string;
  onPointerDown?: (e: React.PointerEvent) => void;
}) {
  return (
    <g
      transform={`translate(${x}, ${y})`}
      onPointerDown={onPointerDown}
      data-testid="cleanroom-ipa-wipe"
      style={{ cursor: onPointerDown ? 'grab' : 'default' }}
    >
      <rect
        x="-28"
        y="-18"
        width="56"
        height="36"
        rx="7"
        fill="url(#cr-ipa-wipe)"
        stroke={done ? '#059669' : active ? '#0284C7' : '#38BDF8'}
        strokeWidth={active ? 2.4 : 1.7}
      />
      {/* Folded lint-free cloth creases */}
      <line x1="-22" y1="-4" x2="22" y2="-4" stroke="#7DD3FC" strokeWidth="1.2" strokeDasharray="3 2" />
      <line x1="-22" y1="6" x2="22" y2="6" stroke="#7DD3FC" strokeWidth="1.2" strokeDasharray="3 2" />
      <text
        x="0"
        y="3"
        textAnchor="middle"
        fontSize="10"
        fontWeight="900"
        fill="#0369A1"
        direction="ltr"
      >
        70% IPA
      </text>
      {label && (
        <text
          x="0"
          y="31"
          textAnchor="middle"
          fontSize="9.5"
          fontWeight="800"
          fill="#0F172A"
          direction={svgTextDir(label)}
        >
          {label}
        </text>
      )}
    </g>
  );
}

/** Dual-Temperature Incubator (30–35 °C bacteria -> 20–25 °C fungi) */
export function DualIncubatorSvg({
  x,
  y,
  loadedPlates,
  phase,
  pct,
  title,
  isAr = false,
}: {
  x: number;
  y: number;
  loadedPlates: Record<EmSamplingPointId, boolean>;
  phase: DualIncubationPhase;
  pct: number;
  title: string;
  isAr?: boolean;
}) {
  const loadedCount = Object.values(loadedPlates).filter(Boolean).length;
  const tempDisplay =
    phase === 'fungi-20-25'
      ? isAr
        ? '22.5 °C (فطريات)'
        : '22.5 °C (Fungi)'
      : phase === 'done'
        ? isAr
          ? 'مكتمل · 120 س'
          : 'DONE · 120 h'
        : isAr
          ? '32.5 °C (بكتيريا)'
          : '32.5 °C (Bacteria)';

  return (
    <g transform={`translate(${x}, ${y})`} data-testid="cleanroom-dual-incubator">
      {/* Outer cabinet */}
      <rect x="-64" y="-58" width="128" height="116" rx="12" fill="#E2E8F0" stroke="#475569" strokeWidth="2" />
      {/* Digital header bar */}
      <rect x="-56" y="-51" width="112" height="22" rx="5" fill="#0F172A" />
      <text
        x="0"
        y="-36.5"
        textAnchor="middle"
        fontSize="8.8"
        fontWeight="900"
        fill={phase === 'done' ? '#34D399' : phase === 'fungi-20-25' ? '#FBBF24' : '#38BDF8'}
        fontFamily="monospace"
        direction={svgTextDir(tempDisplay)}
        unicodeBidi="embed"
      >
        {tempDisplay}
      </text>

      {/* Glass observation door */}
      <rect
        x="-54"
        y="-24"
        width="108"
        height="64"
        rx="7"
        fill={phase === 'fungi-20-25' ? '#FEF3C7' : '#F0F9FF'}
        fillOpacity="0.88"
        stroke="#64748B"
        strokeWidth="1.5"
      />

      {/* 4 plate slots inside incubator */}
      {(
        [
          ['activeAir', -26, -6, isAr ? 'هواء' : 'Air'],
          ['settle', 26, -6, isAr ? 'ترسيب' : 'Settle'],
          ['rodac', -26, 22, isAr ? 'مسحة' : 'RODAC'],
          ['glove', 26, 22, isAr ? 'قفاز' : 'Glove'],
        ] as Array<[EmSamplingPointId, number, number, string]>
      ).map(([id, sx, sy, tag]) => {
        const loaded = loadedPlates[id];
        return (
          <g key={id} transform={`translate(${sx}, ${sy})`}>
            <ellipse
              cx="0"
              cy="0"
              rx="18"
              ry="9"
              fill={loaded ? '#FDE68A' : '#E2E8F0'}
              stroke={loaded ? '#059669' : '#94A3B8'}
              strokeWidth={loaded ? 1.8 : 1.1}
              strokeDasharray={loaded ? undefined : '3 2'}
            />
            <text
              x="0"
              y="3"
              textAnchor="middle"
              fontSize="7.4"
              fontWeight="800"
              fill={loaded ? '#065F46' : '#64748B'}
              direction={svgTextDir(tag)}
              unicodeBidi="embed"
            >
              {loaded ? `${tag} ✓` : tag}
            </text>
          </g>
        );
      })}

      {/* Progress Bar */}
      <rect x="-54" y="45" width="108" height="7" rx="3.5" fill="#CBD5E1" />
      <rect
        x="-54"
        y="45"
        width={Math.round((pct / 100) * 108)}
        height="7"
        rx="3.5"
        fill={phase === 'done' ? '#059669' : '#0284C7'}
      />

      <text
        x="0"
        y="71"
        textAnchor="middle"
        fontSize="10"
        fontWeight="900"
        fill="#0F172A"
        direction={svgTextDir(title)}
      >
        {title} ({loadedCount}/4)
      </text>
    </g>
  );
}

/** Realistic Colony Marker for Plate Cards & Magnified Dark-Field Counter */
export function EmColonySvg({
  colony,
  cx,
  cy,
  scale = 1,
  counted = false,
  onClick,
}: {
  colony: EmColonyMarker;
  cx: number;
  cy: number;
  scale?: number;
  counted?: boolean;
  onClick?: () => void;
}) {
  const r = colony.radiusPx * scale;
  const isMold = colony.morphology === 'mold-fuzzy';
  const isBacillus = colony.morphology === 'bacillus-wrinkled';

  return (
    <g
      transform={`translate(${cx}, ${cy})`}
      onClick={onClick}
      style={{ cursor: onClick ? 'pointer' : 'default' }}
    >
      {isMold ? (
        <g>
          {/* White fuzzy filamentous mycelial halo */}
          <circle cx="0" cy="0" r={r * 1.35} fill="#F8FAFC" fillOpacity="0.68" stroke="#CBD5E1" strokeWidth="1.2" strokeDasharray="2 1.5" />
          {/* Dark charcoal Aspergillus spore head */}
          <circle cx="0" cy="0" r={r * 0.78} fill="#334155" stroke="#0F172A" strokeWidth="1" />
          <circle cx={-r * 0.22} cy={-r * 0.22} r={r * 0.22} fill="#64748B" />
        </g>
      ) : isBacillus ? (
        <g>
          {/* Matte wrinkled irregular Bacillus colony */}
          <ellipse cx="0" cy="0" rx={r * 1.15} ry={r * 0.92} fill="#FEF9C3" stroke="#CA8A04" strokeWidth="1.2" />
          <path
            d={`M ${-r * 0.5} 0 Q 0 ${-r * 0.4} ${r * 0.5} 0 Q 0 ${r * 0.4} ${-r * 0.5} 0`}
            fill="none"
            stroke="#A16207"
            strokeWidth="0.9"
            strokeOpacity="0.6"
          />
        </g>
      ) : (
        <g>
          {/* Smooth creamy-white Staphylococcus epidermidis */}
          <circle cx="0" cy="0" r={r} fill="#FFFBEB" stroke="#E2E8F0" strokeWidth="1.2" />
          <circle cx={-r * 0.28} cy={-r * 0.28} r={r * 0.3} fill="#FFFFFF" fillOpacity="0.9" />
        </g>
      )}

      {/* Counter ring when user taps colony in dark-field counter */}
      {counted && (
        <g>
          <circle cx="0" cy="0" r={r + 5} fill="none" stroke="#34D399" strokeWidth="2.4" />
          <circle cx={r + 4} cy={-r - 2} r="4.5" fill="#10B981" />
        </g>
      )}
    </g>
  );
}

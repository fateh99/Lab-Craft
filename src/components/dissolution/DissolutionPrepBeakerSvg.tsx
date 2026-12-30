import React from 'react';
import {
  DISSOLUTION_BUFFER_TARGET_PH,
  DISSOLUTION_PREP_FLASK_VOLUME_ML,
  computeHendersonHasselbalchBufferPh,
} from '../../engine/dissolutionEngine';

interface DissolutionPrepBeakerSvgProps {
  waterMl: number;
  saltAdded: boolean;
  dissolutionPct: number;
  stirBarInBeaker: boolean;
  stirRpm: number;
  pouringWater?: boolean;
  phProbeInBeaker?: boolean;
  dropRippleKind?: 'base' | 'acid' | null;
  phValue?: number;
  phInSpec?: boolean;
  compact?: boolean;
}

/**
 * Interactive 1,000 mL Prep Beaker resting on a mini magnetic stirrer plate.
 * Renders rising UPW meniscus, cloudy KH₂PO₄ crystals dissolving to 100% clarity,
 * spinning PTFE stir bar + vortex cone, glass pH electrode, and animated drop ripples.
 */
export function DissolutionPrepBeakerSvg({
  waterMl,
  saltAdded,
  dissolutionPct,
  stirBarInBeaker,
  stirRpm,
  pouringWater = false,
  phProbeInBeaker = false,
  dropRippleKind = null,
  phValue,
  phInSpec = false,
  compact = false,
}: DissolutionPrepBeakerSvgProps) {
  const fillRatio = Math.max(0, Math.min(1, waterMl / DISSOLUTION_PREP_FLASK_VOLUME_ML));
  const topY = 148 - fillRatio * 102; // 1000 mL -> y=46, 0 mL -> y=148
  const spinning = stirBarInBeaker && stirRpm >= 120 && waterMl >= 150;
  const vortexDepth = spinning ? Math.min(16, (stirRpm / 600) * 16) : 0;
  const cloudOpacity = saltAdded && waterMl > 20 ? Math.max(0, (1 - dissolutionPct / 100) * 0.62) : 0;
  const liquidColor = phInSpec
    ? '#10B981'
    : dropRippleKind === 'base'
      ? '#06B6D4'
      : dropRippleKind === 'acid'
        ? '#F59E0B'
        : '#38BDF8';

  return (
    <div dir="ltr" className="w-full h-full flex items-center justify-center">
      <svg
        direction="ltr"
        style={{ direction: 'ltr' }}
        viewBox="12 10 216 178"
        preserveAspectRatio="xMidYMid meet"
        className={`w-full h-full ${compact ? 'max-h-[156px]' : 'max-h-[210px]'} overflow-visible`}
        role="img"
        aria-label="1000 mL Prep Beaker on Magnetic Stirrer"
      >
        <defs>
          <clipPath id="prepBeakerClip">
            <rect x="64" y="34" width="112" height="118" rx="6" />
          </clipPath>
          <linearGradient id="prepLiquidGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={liquidColor} stopOpacity="0.32" />
            <stop offset="100%" stopColor={liquidColor} stopOpacity="0.6" />
          </linearGradient>
        </defs>

        {/* Mini Magnetic Stirrer Plate */}
        <rect
          x="44"
          y="152"
          width="152"
          height="26"
          rx="8"
          fill="#1E293B"
          stroke="#0F172A"
          strokeWidth="1.5"
        />
        <rect x="52" y="150" width="136" height="4" rx="2" fill="#CBD5E1" />
        {/* Stirrer RPM Readout */}
        <rect x="62" y="159" width="54" height="12" rx="3" fill="#0F172A" />
        <text
          x="89"
          y="167.5"
          textAnchor="middle"
          fill={spinning ? '#38BDF8' : '#94A3B8'}
          fontSize="7"
          fontFamily="JetBrains Mono, monospace"
          fontWeight="800"
        >
          {stirRpm} RPM
        </text>
        {/* Rotary dial */}
        <circle cx="170" cy="165" r="7" fill="#334155" stroke="#64748B" strokeWidth="1" />
        <line
          x1="170"
          y1="165"
          x2={170 + Math.cos((-2.2 + (stirRpm / 600) * 4.4)) * 5.2}
          y2={165 + Math.sin((-2.2 + (stirRpm / 600) * 4.4)) * 5.2}
          stroke="#38BDF8"
          strokeWidth="1.8"
          strokeLinecap="round"
        />

        {/* Animated Pouring UPW Stream */}
        {pouringWater && waterMl < DISSOLUTION_PREP_FLASK_VOLUME_ML && (
          <g>
            <path
              d={`M 32 14 Q 82 14 106 ${Math.max(44, topY)}`}
              fill="none"
              stroke="#38BDF8"
              strokeWidth="6"
              strokeLinecap="round"
              opacity="0.88"
            />
            <ellipse cx="106" cy={topY} rx="14" ry="3" fill="#E0F2FE" opacity="0.85" />
          </g>
        )}

        {/* Beaker Contents */}
        <g clipPath="url(#prepBeakerClip)">
          {waterMl > 0 && (
            <>
              <path
                d={`M 62 ${topY} Q 120 ${topY + vortexDepth} 178 ${topY} L 178 156 L 62 156 Z`}
                fill="url(#prepLiquidGrad)"
              />
              {/* Meniscus highlight */}
              <path
                d={`M 64 ${topY} Q 120 ${topY + vortexDepth} 176 ${topY}`}
                fill="none"
                stroke="#E0F2FE"
                strokeWidth="2.4"
                opacity="0.92"
              />
              {/* Vortex swirl streaks */}
              {spinning && (
                <g opacity="0.52">
                  <ellipse
                    cx="120"
                    cy={topY + 18}
                    rx="28"
                    ry="4.5"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="1.4"
                    strokeDasharray="16 8"
                  >
                    <animateTransform
                      attributeName="transform"
                      type="rotate"
                      from={`0 120 ${topY + 18}`}
                      to={`360 120 ${topY + 18}`}
                      dur="0.8s"
                      repeatCount="indefinite"
                    />
                  </ellipse>
                  <ellipse
                    cx="120"
                    cy={Math.min(138, topY + 42)}
                    rx="18"
                    ry="3.5"
                    fill="none"
                    stroke="#E0F2FE"
                    strokeWidth="1.2"
                    strokeDasharray="10 6"
                  />
                </g>
              )}

              {/* Drop ripple on titration */}
              {dropRippleKind && (
                <ellipse
                  cx="126"
                  cy={topY + 1.5}
                  rx="20"
                  ry="4"
                  fill="none"
                  stroke={dropRippleKind === 'base' ? '#0891B2' : '#D97706'}
                  strokeWidth="2"
                  opacity="0.85"
                />
              )}
            </>
          )}

          {/* Cloudy KH₂PO₄ Crystals Dissolving (0% -> 100% clarity) */}
          {saltAdded && cloudOpacity > 0.04 && (
            <g opacity={cloudOpacity}>
              {[
                [82, 144], [96, 146], [108, 142], [122, 146], [134, 143], [148, 146],
                [102, 134], [118, 130], [138, 132], [90, 124], [144, 122],
              ].map(([cx, cy], i) => (
                <circle
                  key={i}
                  cx={cx}
                  cy={spinning ? cy - (dissolutionPct / 100) * 18 : cy}
                  r={waterMl < 50 ? 3.2 : 2.5}
                  fill="#FFFFFF"
                  stroke="#CBD5E1"
                  strokeWidth="0.6"
                />
              ))}
            </g>
          )}

          {/* White PTFE Magnetic Stir Bar */}
          {stirBarInBeaker && (
            <g transform="translate(120, 144)">
              <rect
                x="-14"
                y="-3.5"
                width="28"
                height="7"
                rx="3.5"
                fill="#FFFFFF"
                stroke="#64748B"
                strokeWidth="1"
              >
                {spinning && (
                  <animateTransform
                    attributeName="transform"
                    type="scale"
                    values="1 1; 0.35 1; 1 1"
                    dur={`${Math.max(0.18, 0.7 - stirRpm / 1100)}s`}
                    repeatCount="indefinite"
                  />
                )}
              </rect>
            </g>
          )}
        </g>

        {/* Borosilicate 1,000 mL Beaker Rim & Walls */}
        <path
          d="M 58 34 L 64 38 L 64 146 Q 64 152 72 152 L 168 152 Q 176 152 176 146 L 176 38 L 180 34"
          fill="none"
          stroke="#475569"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <line x1="70" y1="42" x2="70" y2="142" stroke="#FFFFFF" strokeWidth="3" opacity="0.6" strokeLinecap="round" />

        {/* Beaker Graduations */}
        {[
          { ml: 1000, y: 46 },
          { ml: 800, y: 66.4 },
          { ml: 600, y: 86.8 },
          { ml: 400, y: 107.2 },
        ].map(({ ml, y }) => (
          <g key={ml}>
            <line x1="164" y1={y} x2="175" y2={y} stroke="#475569" strokeWidth="1.2" />
            <text
              x="182"
              y={y + 2.8}
              fill="#475569"
              fontSize="7.8"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="700"
            >
              {ml}
            </text>
          </g>
        ))}

        {/* Glass pH Electrode (when inserted) */}
        {phProbeInBeaker && (
          <g>
            {/* Stand clamp arm */}
            <path d="M 192 22 L 146 22" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
            <rect x="138" y="16" width="12" height="12" rx="3" fill="#475569" />
            {/* Electrode body */}
            <rect
              x="141"
              y="26"
              width="7"
              height="92"
              rx="3"
              fill="#E2E8F0"
              stroke="#334155"
              strokeWidth="1.1"
            />
            <rect x="142.8" y="34" width="3.4" height="68" fill="#0F172A" opacity="0.22" />
            {/* Glass sensing bulb */}
            <circle
              cx="144.5"
              cy="121"
              r="5"
              fill={phInSpec ? '#34D399' : '#38BDF8'}
              fillOpacity="0.85"
              stroke="#0F172A"
              strokeWidth="1"
            />
            {typeof phValue === 'number' && (
              <g>
                <rect x="160" y="12" width="56" height="20" rx="5" fill="#0F172A" />
                <text
                  x="188"
                  y="25.5"
                  textAnchor="middle"
                  fill={phInSpec ? '#34D399' : '#7DD3FC'}
                  fontSize="9.5"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="800"
                >
                  {phValue.toFixed(2)}
                </text>
              </g>
            )}
          </g>
        )}
      </svg>
    </div>
  );
}

interface DissolutionPhCurveMiniProps {
  currentBaseDrops: number;
  currentAcidDrops: number;
  currentPh: number;
  showTargetBand: boolean;
}

/**
 * Compact Henderson-Hasselbalch buffering curve showing native KH₂PO₄ (~4.58)
 * rising through the 5.80 target zone with NaOH 0.2 M (and rescue back with acid).
 */
export function DissolutionPhCurveMini({
  currentBaseDrops,
  currentAcidDrops,
  currentPh,
  showTargetBand,
}: DissolutionPhCurveMiniProps) {
  const w = 180;
  const h = 56;
  const padX = 18;
  const padY = 6;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;

  const toX = (drops: number) => padX + (Math.max(0, Math.min(24, drops)) / 24) * innerW;
  const toY = (ph: number) => padY + ((9.0 - Math.max(3.5, Math.min(9.0, ph))) / 5.5) * innerH;

  const pathD = Array.from({ length: 25 }, (_, d) => {
    const ph = computeHendersonHasselbalchBufferPh({
      saltMassG: 6.8,
      baseDrops: d,
      acidDrops: 0,
      acidChoice: 'H3PO4',
    });
    return `${d === 0 ? 'M' : 'L'} ${toX(d).toFixed(1)} ${toY(ph).toFixed(1)}`;
  }).join(' ');

  const netDrops = Math.max(0, Math.min(24, currentBaseDrops - currentAcidDrops));
  const targetY = toY(DISSOLUTION_BUFFER_TARGET_PH);

  return (
    <svg
      direction="ltr"
      style={{ direction: 'ltr' }}
      viewBox={`0 0 ${w} ${h}`}
      className="w-full h-13 bg-slate-950 rounded-xl border border-slate-800"
      role="img"
      aria-label="Henderson-Hasselbalch phosphate buffer titration curve"
    >
      {/* Green Target Band (Training mode ONLY — hidden in Exam!) */}
      {showTargetBand && (
        <>
          <rect
            x={padX}
            y={toY(5.9)}
            width={innerW}
            height={Math.max(4, toY(5.7) - toY(5.9))}
            fill="#10B981"
            opacity="0.22"
          />
          <line
            x1={padX}
            y1={targetY}
            x2={w - padX}
            y2={targetY}
            stroke="#10B981"
            strokeWidth="0.9"
            strokeDasharray="3 2"
          />
          <text x={w - padX + 2} y={targetY + 2.5} fill="#34D399" fontSize="6" fontFamily="JetBrains Mono, monospace">
            5.8
          </text>
        </>
      )}

      {/* Axis labels */}
      <text x={2} y={toY(8.5) + 2} fill="#64748B" fontSize="5.5" fontFamily="JetBrains Mono, monospace">
        8.5
      </text>
      <text x={2} y={toY(4.6) + 2} fill="#64748B" fontSize="5.5" fontFamily="JetBrains Mono, monospace">
        4.6
      </text>

      {/* Theoretical H-H Curve */}
      <path d={pathD} fill="none" stroke="#38BDF8" strokeWidth="1.6" strokeLinecap="round" />

      {/* Live Position Marker */}
      <circle
        cx={toX(netDrops)}
        cy={toY(currentPh)}
        r="3.4"
        fill={showTargetBand && Math.abs(currentPh - 5.8) <= 0.05 ? '#34D399' : '#FBBF24'}
        stroke="#0F172A"
        strokeWidth="1"
      />
    </svg>
  );
}

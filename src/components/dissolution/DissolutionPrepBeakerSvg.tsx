import React from 'react';
import {
  DISSOLUTION_BUFFER_TARGET_PH,
  DISSOLUTION_PREP_FLASK_VOLUME_ML,
  computeHendersonHasselbalchBufferPh,
} from '../../engine/dissolutionEngine';
import { MagneticStirrerBeakerSvg } from '../bench/MagneticStirrerBeaker';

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
 * Interactive 1,000 mL Prep Beaker powered by canonical `<MagneticStirrerBeakerSvg />`.
 * Renders BORO 3.3 glass, dark navy stirrer chassis, glowing cyan rotary RPM knob,
 * spinning white PTFE stir bar, and real parabolic conical funnel vortex.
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
  const topY = 148 - fillRatio * 102;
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
        viewBox="12 10 216 206"
        preserveAspectRatio="xMidYMid meet"
        className={`w-full h-full ${compact ? 'max-h-[168px]' : 'max-h-[224px]'} overflow-visible`}
        role="img"
        aria-label="1000 mL Prep Beaker on Magnetic Stirrer"
      >
        {/* Animated Pouring UPW Stream */}
        {pouringWater && waterMl < DISSOLUTION_PREP_FLASK_VOLUME_ML && (
          <g className="pointer-events-none">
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

        <MagneticStirrerBeakerSvg
          cx={120}
          plateTopY={148}
          beakerWidth={112}
          beakerHeight={114}
          volumeMl={waterMl}
          maxVolumeMl={DISSOLUTION_PREP_FLASK_VOLUME_ML}
          rpm={stirRpm}
          maxRpm={600}
          minSpinRpm={120}
          homogeneityPct={dissolutionPct}
          hasStirBar={stirBarInBeaker}
          liquidColor={liquidColor}
          cloudOpacity={cloudOpacity}
          showElectrode={phProbeInBeaker}
          electrodeBulbColor={phInSpec ? '#34D399' : '#38BDF8'}
        >
          {dropRippleKind && (
            <ellipse
              cx={126}
              cy={topY + 1.5}
              rx={20}
              ry={4}
              fill="none"
              stroke={dropRippleKind === 'base' ? '#0891B2' : '#D97706'}
              strokeWidth={2}
              opacity={0.85}
            />
          )}
        </MagneticStirrerBeakerSvg>

        {phProbeInBeaker && typeof phValue === 'number' && (
          <g className="pointer-events-none">
            <rect x="160" y="12" width="56" height="20" rx="5" fill="#0F172A" />
            <text
              x="188"
              y="25.5"
              textAnchor="middle"
              fill={phInSpec ? '#34D399' : '#7DD3FC'}
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
              direction="ltr"
            >
              {phValue.toFixed(2)}
            </text>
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
 * Compact Henderson-Hasselbalch buffering curve (~78px tall) showing native KH₂PO₄ (~4.58)
 * rising through the 5.80 target zone with NaOH 0.2 M (and rescue back with H₃PO₄ 0.2 M).
 * Strictly hides the emerald 5.80 ± 0.05 band in Exam mode.
 */
export function DissolutionPhCurveMini({
  currentBaseDrops,
  currentAcidDrops,
  currentPh,
  showTargetBand,
}: DissolutionPhCurveMiniProps) {
  const w = 260;
  const h = 76;
  const padL = 30;
  const padR = showTargetBand ? 32 : 12;
  const padT = 10;
  const padB = 12;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const toX = (drops: number) =>
    padL + (Math.max(0, Math.min(24, drops)) / 24) * innerW;
  const toY = (ph: number) =>
    padT + ((9.0 - Math.max(3.8, Math.min(9.0, ph))) / 5.2) * innerH;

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
  const inBand = Math.abs(currentPh - DISSOLUTION_BUFFER_TARGET_PH) <= 0.05;

  return (
    <svg
      direction="ltr"
      style={{ direction: 'ltr' }}
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="xMidYMid meet"
      className="w-full h-[74px] sm:h-[82px] bg-slate-950 rounded-xl border border-slate-800 shadow-inner"
      role="img"
      aria-label="Henderson-Hasselbalch phosphate buffer titration curve"
    >
      {/* Subtle horizontal grid guides */}
      <line x1={padL} y1={toY(8.5)} x2={w - padR} y2={toY(8.5)} stroke="#1E293B" strokeWidth="1" />
      <line x1={padL} y1={toY(4.5)} x2={w - padR} y2={toY(4.5)} stroke="#1E293B" strokeWidth="1" />

      {/* Emerald 5.80 ± 0.05 Target Band (Training mode ONLY — strictly hidden in Exam!) */}
      {showTargetBand && (
        <>
          <rect
            x={padL}
            y={toY(5.92)}
            width={innerW}
            height={Math.max(6, toY(5.68) - toY(5.92))}
            fill="#10B981"
            opacity="0.24"
            rx="2"
          />
          <line
            x1={padL}
            y1={targetY}
            x2={w - padR}
            y2={targetY}
            stroke="#10B981"
            strokeWidth="1.2"
            strokeDasharray="4 2.5"
          />
          <text
            x={w - padR + 5}
            y={targetY + 3.5}
            fill="#34D399"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="800"
          >
            5.8
          </text>
        </>
      )}

      {/* Axis Frame */}
      <line x1={padL} y1={padT} x2={padL} y2={h - padB} stroke="#475569" strokeWidth="1" />
      <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke="#475569" strokeWidth="1" />

      {/* Crisp Readable Y-Axis Numbers (4.5 / 8.5) */}
      <text
        x={padL - 5}
        y={toY(8.5) + 3.5}
        textAnchor="end"
        fill="#CBD5E1"
        fontSize="10"
        fontFamily="JetBrains Mono, monospace"
        fontWeight="700"
      >
        8.5
      </text>
      <text
        x={padL - 5}
        y={toY(4.5) + 3.5}
        textAnchor="end"
        fill="#CBD5E1"
        fontSize="10"
        fontFamily="JetBrains Mono, monospace"
        fontWeight="700"
      >
        4.5
      </text>

      {/* Theoretical H-H Curve */}
      <path d={pathD} fill="none" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />

      {/* Live Drop Count Axis Caption */}
      <text
        x={padL + innerW / 2}
        y={h - 2}
        textAnchor="middle"
        fill="#94A3B8"
        fontSize="8.5"
        fontFamily="JetBrains Mono, monospace"
        fontWeight="700"
      >
        NaOH 0.2 M drops → ({netDrops})
      </text>

      {/* Live Position Marker with subtle glow */}
      <circle
        cx={toX(netDrops)}
        cy={toY(currentPh)}
        r="6.2"
        fill={showTargetBand && inBand ? '#10B981' : '#F59E0B'}
        opacity="0.28"
      />
      <circle
        cx={toX(netDrops)}
        cy={toY(currentPh)}
        r="4"
        fill={showTargetBand && inBand ? '#34D399' : '#FBBF24'}
        stroke="#0F172A"
        strokeWidth="1.2"
      />
    </svg>
  );
}

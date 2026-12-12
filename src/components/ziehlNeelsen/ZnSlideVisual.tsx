import React from 'react';
import { ZnStainStage } from '../../engine/ziehlNeelsenEngine';

interface ZnSlideVisualProps {
  x: number;
  y: number;
  width?: number;
  height?: number;
  sampleCode: string;
  smearProgressPct: number;
  fixPasses: number;
  stainStage?: ZnStainStage;
  cfFloodPct?: number;
  slideTempC?: number;
  stainBoiledDry?: boolean;
  rinse1Pct?: number;
  decolorSec?: number;
  rinse2Pct?: number;
  mbFloodPct?: number;
  rinse3Pct?: number;
  oilApplied?: boolean;
  showForceps?: boolean;
  highlightTarget?: boolean;
  scorchFlash?: boolean;
}

export const ZnSlideVisual: React.FC<ZnSlideVisualProps> = ({
  x,
  y,
  width = 216,
  height = 68,
  sampleCode,
  smearProgressPct,
  fixPasses,
  stainStage = 'flood_cf',
  cfFloodPct = 0,
  slideTempC = 24,
  stainBoiledDry = false,
  rinse1Pct = 0,
  decolorSec = 0,
  rinse2Pct = 0,
  mbFloodPct = 0,
  rinse3Pct = 0,
  oilApplied = false,
  showForceps = false,
  highlightTarget = false,
  scorchFlash = false,
}) => {
  const halfW = width / 2;
  const halfH = height / 2;
  const frostedW = Math.round(width * 0.25);
  const smearCx = frostedW * 0.42;
  const smearRx = Math.round(width * 0.27);
  const smearRy = Math.round(height * 0.29);

  // Determine Carbol Fuchsin visual opacity across Scene 2 stages
  let cfOpacity = 0;
  if (stainStage === 'flood_cf') {
    cfOpacity = (cfFloodPct / 100) * 0.92;
  } else if (stainStage === 'steam_slide') {
    cfOpacity = 0.94;
  } else if (stainStage === 'rinse_1') {
    cfOpacity = 0.94 - (rinse1Pct / 100) * 0.2;
  } else if (stainStage === 'decolorize') {
    const fadeRatio = Math.min(1, decolorSec / 30);
    cfOpacity = Math.max(0.16, 0.74 - fadeRatio * 0.54);
  } else if (stainStage === 'rinse_2') {
    const fadeRatio = Math.min(1, decolorSec / 30);
    cfOpacity = Math.max(0.14, 0.74 - fadeRatio * 0.56) * (1 - (rinse2Pct / 100) * 0.15);
  } else if (stainStage === 'counterstain' || stainStage === 'rinse_3' || stainStage === 'complete') {
    cfOpacity = 0.16;
  }

  // Determine Methylene Blue visual opacity
  let mbOpacity = 0;
  if (stainStage === 'counterstain') {
    mbOpacity = (mbFloodPct / 100) * 0.88;
  } else if (stainStage === 'rinse_3') {
    mbOpacity = 0.88 - (rinse3Pct / 100) * 0.34;
  } else if (stainStage === 'complete') {
    mbOpacity = 0.56;
  }

  const isSteaming = slideTempC >= 56 && stainStage === 'steam_slide' && !stainBoiledDry;
  const isHotWarning = slideTempC >= 78 && stainStage === 'steam_slide';

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Soft bench shadow */}
      <rect
        x={-halfW + 3}
        y={-halfH + 5}
        width={width}
        height={height}
        rx={6}
        fill="#0f172a"
        opacity={0.14}
      />

      {/* Glass slide body */}
      <rect
        x={-halfW}
        y={-halfH}
        width={width}
        height={height}
        rx={5}
        fill="url(#znGlassGrad)"
        stroke={
          scorchFlash
            ? '#dc2626'
            : highlightTarget
            ? '#0284c7'
            : fixPasses >= 3
            ? '#0f766e'
            : '#64748b'
        }
        strokeWidth={highlightTarget || scorchFlash ? 2.5 : 1.6}
      />

      {/* Specular glass edge highlight */}
      <line
        x1={-halfW + 6}
        y1={-halfH + 4}
        x2={halfW - 6}
        y2={-halfH + 4}
        stroke="#ffffff"
        strokeWidth={2}
        opacity={0.85}
        strokeLinecap="round"
      />

      {/* Frosted specimen label zone on left */}
      <rect
        x={-halfW + 2}
        y={-halfH + 2}
        width={frostedW}
        height={height - 4}
        rx={3}
        fill="#e2e8f0"
        opacity={0.9}
      />
      <line
        x1={-halfW + frostedW + 2}
        y1={-halfH + 3}
        x2={-halfW + frostedW + 2}
        y2={halfH - 3}
        stroke="#94a3b8"
        strokeWidth={1}
        strokeDasharray="3 2"
      />
      <text
        x={-halfW + frostedW / 2 + 2}
        y={4}
        textAnchor="middle"
        fontSize={12}
        fontWeight={800}
        fill="#334155"
        direction="ltr"
        unicodeBidi="isolate"
      >
        {sampleCode}
      </text>

      {/* Oval 2x1 cm smear guide outline */}
      <ellipse
        cx={smearCx}
        cy={0}
        rx={smearRx}
        ry={smearRy}
        fill="none"
        stroke={highlightTarget ? '#0284c7' : '#94a3b8'}
        strokeWidth={highlightTarget ? 1.8 : 1.1}
        strokeDasharray="5 4"
        opacity={smearProgressPct >= 100 ? 0.35 : 0.78}
      />

      {/* Mucoid sputum smear layer */}
      {smearProgressPct > 0 && (
        <g opacity={Math.min(1, 0.25 + (smearProgressPct / 100) * 0.75)}>
          <ellipse
            cx={smearCx}
            cy={0}
            rx={smearRx * (0.45 + 0.53 * (smearProgressPct / 100))}
            ry={smearRy * (0.45 + 0.53 * (smearProgressPct / 100))}
            fill={fixPasses >= 3 ? '#f5f0dc' : '#f1f5f9'}
            stroke={fixPasses >= 3 ? '#d6c79c' : '#cbd5e1'}
            strokeWidth={1.2}
          />
          {/* Subtle mucoid swirl streaks */}
          <path
            d={`M ${smearCx - smearRx * 0.55} -4 Q ${smearCx} -11 ${smearCx + smearRx * 0.52} -2`}
            fill="none"
            stroke="#cbd5e1"
            strokeWidth={2}
            strokeLinecap="round"
            opacity={0.7}
          />
          <path
            d={`M ${smearCx - smearRx * 0.45} 6 Q ${smearCx + 4} 11 ${smearCx + smearRx * 0.48} 4`}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth={2}
            strokeLinecap="round"
            opacity={0.75}
          />
        </g>
      )}

      {/* Carbol Fuchsin ruby-magenta stain flood */}
      {cfOpacity > 0.01 && (
        <g>
          <ellipse
            cx={smearCx}
            cy={0}
            rx={smearRx + 14}
            ry={smearRy + 8}
            fill="url(#znCarbolGrad)"
            opacity={cfOpacity}
          />
          {/* Liquid glossy specular meniscus */}
          {stainStage === 'flood_cf' || stainStage === 'steam_slide' ? (
            <ellipse
              cx={smearCx - 12}
              cy={-8}
              rx={smearRx * 0.45}
              ry={4.5}
              fill="#fbcfe8"
              opacity={cfOpacity * 0.42}
            />
          ) : null}
        </g>
      )}

      {/* Boiled-dry crystalline crust ring mistake indicator */}
      {stainBoiledDry && (
        <g>
          <ellipse
            cx={smearCx}
            cy={0}
            rx={smearRx + 10}
            ry={smearRy + 5}
            fill="none"
            stroke="#881337"
            strokeWidth={3.2}
            strokeDasharray="4 3"
          />
          <circle cx={smearCx - 18} cy={-5} r={2.8} fill="#4c0519" />
          <circle cx={smearCx + 22} cy={4} r={2.4} fill="#4c0519" />
          <circle cx={smearCx + 3} cy={-9} r={2.2} fill="#4c0519" />
        </g>
      )}

      {/* Methylene Blue counterstain flood */}
      {mbOpacity > 0.01 && (
        <g>
          <ellipse
            cx={smearCx}
            cy={0}
            rx={smearRx + 11}
            ry={smearRy + 6}
            fill="url(#znMethyleneGrad)"
            opacity={mbOpacity}
          />
          {stainStage === 'counterstain' && (
            <ellipse
              cx={smearCx - 10}
              cy={-7}
              rx={smearRx * 0.42}
              ry={4}
              fill="#bae6fd"
              opacity={mbOpacity * 0.4}
            />
          )}
        </g>
      )}

      {/* Gentle white/mist steam wisps rising from warm Carbol Fuchsin */}
      {isSteaming && (
        <g opacity={isHotWarning ? 0.95 : 0.86}>
          <path
            d={`M ${smearCx - 24} ${-halfH - 4} Q ${smearCx - 30} ${-halfH - 22} ${smearCx - 18} ${-halfH - 38}`}
            fill="none"
            stroke={isHotWarning ? '#f43f5e' : '#94a3b8'}
            strokeWidth={3.2}
            strokeLinecap="round"
          />
          <path
            d={`M ${smearCx} ${-halfH - 6} Q ${smearCx + 9} ${-halfH - 26} ${smearCx - 2} ${-halfH - 46}`}
            fill="none"
            stroke={isHotWarning ? '#e11d48' : '#64748b'}
            strokeWidth={3.6}
            strokeLinecap="round"
          />
          <path
            d={`M ${smearCx + 24} ${-halfH - 4} Q ${smearCx + 32} ${-halfH - 20} ${smearCx + 20} ${-halfH - 36}`}
            fill="none"
            stroke={isHotWarning ? '#f43f5e' : '#94a3b8'}
            strokeWidth={3.2}
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Glistening Immersion Oil drop */}
      {oilApplied && (
        <g>
          <circle
            cx={smearCx}
            cy={0}
            r={12}
            fill="#fef9c3"
            fillOpacity={0.72}
            stroke="#eab308"
            strokeWidth={1.6}
          />
          <circle cx={smearCx - 3.5} cy={-3.5} r={3.5} fill="#ffffff" opacity={0.9} />
        </g>
      )}

      {/* Scorch flash overlay if overheated during Scene 1 fixation */}
      {scorchFlash && (
        <ellipse
          cx={smearCx}
          cy={0}
          rx={smearRx + 6}
          ry={smearRy + 4}
          fill="#f97316"
          opacity={0.35}
        />
      )}

      {/* Stainless steel staining forceps clamped on frosted end when held */}
      {showForceps && (
        <g>
          <path
            d={`M ${-halfW - 72} -9 L ${-halfW + 12} -3 L ${-halfW + 12} 3 L ${-halfW - 72} 9 Z`}
            fill="#94a3b8"
            stroke="#334155"
            strokeWidth={1.6}
          />
          <line
            x1={-halfW - 64}
            y1={0}
            x2={-halfW + 6}
            y2={0}
            stroke="#e2e8f0"
            strokeWidth={1.8}
          />
          <circle cx={-halfW - 14} cy={0} r={3} fill="#475569" />
        </g>
      )}
    </g>
  );
};

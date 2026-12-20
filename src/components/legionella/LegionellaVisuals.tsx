import React from 'react';
import { LegionellaPlateId, LegionellaScenario } from '../../engine/legionellaEngine';
import { Language } from '../../types/lab';

export const svgTextDir: React.CSSProperties = {
  direction: 'ltr',
  unicodeBidi: 'embed',
};

export function svgDirStyle(text?: string): React.CSSProperties {
  return {
    direction: text && /[\u0600-\u06FF]/.test(text) ? 'rtl' : 'ltr',
    unicodeBidi: 'embed',
  };
}

export const LegionellaSvgDefs: React.FC = () => (
  <defs>
    <linearGradient id="legGlassGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stopColor="#E0F2FE" stopOpacity={0.78} />
      <stop offset="22%" stopColor="#FFFFFF" stopOpacity={0.42} />
      <stop offset="78%" stopColor="#E2E8F0" stopOpacity={0.32} />
      <stop offset="100%" stopColor="#BAE6FD" stopOpacity={0.72} />
    </linearGradient>
    <linearGradient id="legSteelGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stopColor="#94A3B8" />
      <stop offset="30%" stopColor="#F1F5F9" />
      <stop offset="65%" stopColor="#CBD5E1" />
      <stop offset="100%" stopColor="#64748B" />
    </linearGradient>
    <linearGradient id="legWaterGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#38BDF8" stopOpacity={0.62} />
      <stop offset="100%" stopColor="#0284C7" stopOpacity={0.82} />
    </linearGradient>
    <linearGradient id="legAcidGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FBBF24" stopOpacity={0.78} />
      <stop offset="100%" stopColor="#D97706" stopOpacity={0.92} />
    </linearGradient>
    <radialGradient id="legCharcoalAgar" cx="42%" cy="38%" r="65%">
      <stop offset="0%" stopColor="#1F2937" />
      <stop offset="65%" stopColor="#111827" />
      <stop offset="100%" stopColor="#030712" />
    </radialGradient>
    <linearGradient id="legObliqueBeam" x1="0" y1="0" x2="1" y2="0.6">
      <stop offset="0%" stopColor="#FEF08A" stopOpacity={0.42} />
      <stop offset="55%" stopColor="#E0F2FE" stopOpacity={0.18} />
      <stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
    </linearGradient>
    <radialGradient id="legGroundGlassColony" cx="35%" cy="35%" r="65%">
      <stop offset="0%" stopColor="#FFFFFF" />
      <stop offset="48%" stopColor="#D1FAE5" />
      <stop offset="82%" stopColor="#94A3B8" />
      <stop offset="100%" stopColor="#475569" />
    </radialGradient>
    <filter id="legSoftShadow" x="-15%" y="-15%" width="130%" height="135%">
      <feDropShadow dx="0" dy="3" stdDeviation="2.8" floodColor="#0F172A" floodOpacity="0.16" />
    </filter>
  </defs>
);

export const FiltrationManifoldSvg: React.FC<{
  x: number;
  y: number;
  scale?: number;
  lang?: Language;
  membraneMounted: boolean;
  funnelLocked: boolean;
  funnelRemoved: boolean;
  waterPct: number;
  vacuumPct: number;
  highlight?: 'active' | 'done' | 'idle';
  onFunnelPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  onMembranePointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  funnelCursor?: string;
}> = ({
  x,
  y,
  scale = 1,
  lang = 'en',
  membraneMounted,
  funnelLocked,
  funnelRemoved,
  waterPct,
  vacuumPct,
  highlight = 'idle',
  onFunnelPointerDown,
  onMembranePointerDown,
  funnelCursor,
}) => {
  const isAr = lang === 'ar';
  const remainingWater = Math.max(0, waterPct * (1 - vacuumPct / 100));
  const waterHeight = (remainingWater / 100) * 76;
  const stroke =
    highlight === 'done' ? '#10B981' : highlight === 'active' ? '#0284C7' : '#64748B';

  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`} filter="url(#legSoftShadow)">
      {/* Stainless Manifold Base Block */}
      <rect x={-52} y={78} width={104} height={32} rx={7} fill="url(#legSteelGrad)" stroke="#475569" strokeWidth={1.6} />
      <rect x={-20} y={44} width={40} height={36} rx={4} fill="url(#legSteelGrad)" stroke="#475569" strokeWidth={1.4} />
      {/* Vacuum Hose Port */}
      <path d="M 52 94 L 84 94 Q 98 94 106 106" fill="none" stroke="#334155" strokeWidth={6} strokeLinecap="round" />
      <path d="M 52 94 L 84 94 Q 98 94 106 106" fill="none" stroke="#0EA5E9" strokeWidth={2} strokeDasharray="4 4" strokeLinecap="round" opacity={vacuumPct > 0 && vacuumPct < 100 ? 0.9 : 0.35} />

      {/* Sintered Support Holder Plate */}
      <ellipse cx={0} cy={44} rx={36} ry={9} fill="#CBD5E1" stroke={stroke} strokeWidth={2} />
      <ellipse cx={0} cy={44} rx={24} ry={5.5} fill="#94A3B8" stroke="#64748B" strokeWidth={1} />

      {/* 0.2 um Polycarbonate Membrane Filter on holder */}
      {membraneMounted && (
        <g
          onPointerDown={onMembranePointerDown}
          style={{ cursor: onMembranePointerDown ? 'grab' : 'default' }}
        >
          <ellipse cx={0} cy={43} rx={25} ry={6.5} fill="#FFFFFF" stroke="#0284C7" strokeWidth={1.6} />
          <line x1={-15} y1={43} x2={15} y2={43} stroke="#CBD5E1" strokeWidth={0.8} />
          <line x1={0} y1={38} x2={0} y2={48} stroke="#CBD5E1" strokeWidth={0.8} />
          {vacuumPct >= 100 && (
            <g opacity={0.85}>
              <circle cx={-8} cy={43} r={1.8} fill="#0D9488" />
              <circle cx={6} cy={42} r={1.6} fill="#F59E0B" />
              <circle cx={1} cy={45} r={1.8} fill="#0284C7" />
            </g>
          )}
        </g>
      )}

      {/* Clamp Arms */}
      {funnelLocked && !funnelRemoved && (
        <g>
          <rect x={-44} y={34} width={10} height={16} rx={3} fill="#475569" />
          <rect x={34} y={34} width={10} height={16} rx={3} fill="#475569" />
        </g>
      )}

      {/* Glass Filtration Funnel */}
      {funnelLocked && !funnelRemoved && (
        <g
          onPointerDown={onFunnelPointerDown}
          style={{ cursor: funnelCursor ?? 'default' }}
        >
          {/* Funnel Body */}
          <path
            d="M -38 -48 L 38 -48 L 31 38 Q 0 46 -31 38 Z"
            fill="url(#legGlassGrad)"
            stroke="#38BDF8"
            strokeWidth={1.8}
          />
          {/* Water Column */}
          {waterHeight > 1 && (
            <path
              d={`M ${-32 - (waterHeight / 86) * 5} ${37 - waterHeight} L ${32 + (waterHeight / 86) * 5} ${37 - waterHeight} L 30 37 Q 0 44 -30 37 Z`}
              fill="url(#legWaterGrad)"
            />
          )}
          {/* Graduation lines */}
          <line x1={-22} y1={14} x2={-10} y2={14} stroke="#0369A1" strokeWidth={1.1} />
          <line x1={-24} y1={-12} x2={-10} y2={-12} stroke="#0369A1" strokeWidth={1.1} />
          <ellipse cx={0} cy={-48} rx={38} ry={8} fill="#E0F2FE" fillOpacity={0.5} stroke="#0284C7" strokeWidth={1.6} />
          <text
            x={0}
            y={-60}
            textAnchor="middle"
            fontSize="12"
            fontWeight="800"
            fill="#0F172A"
            style={vacuumPct >= 100 && isAr ? svgDirStyle('افتح القمع') : svgTextDir}
          >
            {vacuumPct >= 100 ? (isAr ? 'افتح القمع' : 'Unlock Funnel') : `${Math.round(remainingWater)}%`}
          </text>
        </g>
      )}

      {/* Highlight Target Ring when awaiting filter or funnel */}
      {(!membraneMounted || (!funnelLocked && !funnelRemoved)) && (
        <ellipse
          cx={0}
          cy={38}
          rx={42}
          ry={14}
          fill="none"
          stroke="#0284C7"
          strokeWidth={2}
          strokeDasharray="5 4"
        />
      )}

      <text
        x={0}
        y={128}
        textAnchor="middle"
        fontSize="13"
        fontWeight="800"
        fill="#0F172A"
        style={svgDirStyle(isAr ? 'منظومة الترشيح 0.2 µm' : '0.2 µm Filtration Manifold')}
      >
        {isAr ? 'منظومة الترشيح 0.2 µm' : '0.2 µm Filtration Manifold'}
      </text>
    </g>
  );
};

export const WaterSampleBottleSvg: React.FC<{
  x: number;
  y: number;
  lang?: Language;
  volumeMl: number;
  waterPctRemaining: number;
  tilted?: boolean;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  cursor?: string;
}> = ({ x, y, lang = 'en', volumeMl, waterPctRemaining, tilted = false, onPointerDown, cursor = 'grab' }) => {
  const isAr = lang === 'ar';
  const levelH = Math.max(4, (waterPctRemaining / 100) * 58);
  return (
    <g
      transform={`translate(${x}, ${y}) rotate(${tilted ? -52 : 0})`}
      onPointerDown={onPointerDown}
      style={{ cursor }}
      filter="url(#legSoftShadow)"
    >
      {/* Bottle Neck & Blue Screw Cap */}
      <rect x={-13} y={-44} width={26} height={14} rx={3} fill="#0284C7" stroke="#0369A1" strokeWidth={1.3} />
      <rect x={-11} y={-30} width={22} height={14} fill="url(#legGlassGrad)" stroke="#64748B" strokeWidth={1.3} />
      {/* Main Bottle Body */}
      <path
        d="M -11 -16 L -32 -2 L -32 62 Q -32 70 -24 70 L 24 70 Q 32 70 32 62 L 32 -2 L 11 -16 Z"
        fill="url(#legGlassGrad)"
        stroke="#0284C7"
        strokeWidth={1.6}
      />
      {/* Water fill */}
      {waterPctRemaining > 0 && (
        <rect
          x={-30}
          y={68 - levelH}
          width={60}
          height={levelH}
          rx={4}
          fill="url(#legWaterGrad)"
        />
      )}
      {/* Label */}
      <rect x={-28} y={13} width={56} height={32} rx={4} fill="#FFFFFF" stroke="#BAE6FD" strokeWidth={1.2} />
      <text x={0} y={27} textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#0369A1" style={svgTextDir}>
        {volumeMl} mL
      </text>
      <text
        x={0}
        y={39}
        textAnchor="middle"
        fontSize="7.4"
        fontWeight="700"
        fill="#475569"
        style={svgDirStyle(isAr ? 'عينة Na₂S₂O₃' : 'Na₂S₂O₃ Sample')}
      >
        {isAr ? 'عينة Na₂S₂O₃' : 'Na₂S₂O₃ Sample'}
      </text>
    </g>
  );
};

export const PagesSalineTubeSvg: React.FC<{
  x: number;
  y: number;
  lang?: Language;
  hasMembrane: boolean;
  shakePct: number;
  highlight?: 'active' | 'done' | 'idle';
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  cursor?: string;
}> = ({ x, y, lang = 'en', hasMembrane, shakePct, highlight = 'idle', onPointerDown, cursor }) => {
  const isAr = lang === 'ar';
  const stroke =
    highlight === 'done' ? '#10B981' : highlight === 'active' ? '#0284C7' : '#64748B';
  return (
    <g
      transform={`translate(${x}, ${y})`}
      onPointerDown={onPointerDown}
      style={{ cursor: cursor ?? 'default' }}
      filter="url(#legSoftShadow)"
    >
      {/* Conical 50 mL Tube with 10 mL Page's Saline */}
      <rect x={-18} y={-50} width={36} height={10} rx={3} fill="#0F766E" stroke="#115E59" strokeWidth={1.2} />
      <path
        d="M -17 -40 L 17 -40 L 17 42 L 4 68 Q 0 74 -4 68 L -17 42 Z"
        fill="url(#legGlassGrad)"
        stroke={stroke}
        strokeWidth={2}
      />
      {/* 10 mL Page's Saline */}
      <path
        d="M -15 8 L 15 8 L 15 41 L 3 66 Q 0 71 -3 66 L -15 41 Z"
        fill={shakePct >= 100 ? '#5EEAD4' : '#99F6E4'}
        fillOpacity={0.62}
      />
      {/* Rolled 0.2 um membrane inside */}
      {hasMembrane && (
        <path
          d="M -9 14 Q -4 36 -8 54 L 6 52 Q 10 34 4 16 Z"
          fill="#FFFFFF"
          fillOpacity={0.92}
          stroke="#0284C7"
          strokeWidth={1.2}
        />
      )}
      <rect x={-35} y={-24} width={70} height={28} rx={4} fill="#FFFFFF" stroke="#CCFBF1" strokeWidth={1.2} />
      <text
        x={0}
        y={-12}
        textAnchor="middle"
        fontSize="8.2"
        fontWeight="800"
        fill="#0F766E"
        style={svgDirStyle(isAr ? 'محلول دارئ' : 'Page’s Buffer')}
      >
        {isAr ? 'محلول دارئ' : 'Page’s Buffer'}
      </text>
      <text
        x={0}
        y={-1}
        textAnchor="middle"
        fontSize="8"
        fontWeight="800"
        fill="#0D9488"
        style={svgTextDir}
      >
        10 mL
      </text>
      <text
        x={0}
        y={92}
        textAnchor="middle"
        fontSize="12"
        fontWeight="800"
        fill="#0F172A"
        style={svgDirStyle(
          isAr
            ? shakePct >= 100
              ? 'استخلاص 100% ✓'
              : hasMembrane
                ? `رجّ ${Math.round(shakePct)}%`
                : 'أنبوب الاستخلاص'
            : shakePct >= 100
              ? 'Eluted 100% ✓'
              : hasMembrane
                ? `Shake ${Math.round(shakePct)}%`
                : 'Elution Tube'
        )}
      >
        {shakePct >= 100
          ? isAr
            ? 'استخلاص 100% ✓'
            : 'Eluted 100% ✓'
          : hasMembrane
            ? isAr
              ? `رجّ ${Math.round(shakePct)}%`
              : `Shake ${Math.round(shakePct)}%`
            : isAr
              ? 'أنبوب الاستخلاص'
              : 'Elution Tube'}
      </text>
    </g>
  );
};

export const PretreatTubeSvg: React.FC<{
  x: number;
  y: number;
  label: string;
  subLabel: string;
  hasEluate: boolean;
  liquidColor?: string;
  badge?: string;
  highlight?: 'active' | 'done' | 'warn' | 'idle';
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  cursor?: string;
}> = ({
  x,
  y,
  label,
  subLabel,
  hasEluate,
  liquidColor = '#38BDF8',
  badge,
  highlight = 'idle',
  onPointerDown,
  cursor,
}) => {
  const stroke =
    highlight === 'warn'
      ? '#DC2626'
      : highlight === 'done'
        ? '#10B981'
        : highlight === 'active'
          ? '#0284C7'
          : '#64748B';
  return (
    <g
      transform={`translate(${x}, ${y})`}
      onPointerDown={onPointerDown}
      style={{ cursor: cursor ?? 'default' }}
      filter="url(#legSoftShadow)"
    >
      <rect x={-13} y={-40} width={26} height={8} rx={2.5} fill="#334155" />
      <path
        d="M -12 -32 L 12 -32 L 12 34 Q 12 48 0 50 Q -12 48 -12 34 Z"
        fill="url(#legGlassGrad)"
        stroke={stroke}
        strokeWidth={2}
      />
      {hasEluate && (
        <path
          d="M -10 8 L 10 8 L 10 34 Q 10 46 0 47 Q -10 46 -10 34 Z"
          fill={liquidColor}
          fillOpacity={0.78}
        />
      )}
      {badge && (
        <g transform="translate(0, -54)">
          <rect x={-34} y={-10} width={68} height={20} rx={6} fill={highlight === 'warn' ? '#DC2626' : '#0F172A'} />
          <text x={0} y={4} textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#FFFFFF" style={svgTextDir}>
            {badge}
          </text>
        </g>
      )}
      <text x={0} y={68} textAnchor="middle" fontSize="12" fontWeight="800" fill="#0F172A" style={svgDirStyle(label)}>
        {label}
      </text>
      <text x={0} y={83} textAnchor="middle" fontSize="10.2" fontWeight="700" fill="#475569" style={svgDirStyle(subLabel)}>
        {subLabel}
      </text>
    </g>
  );
};

export const ThermostaticWaterBathSvg: React.FC<{
  x: number;
  y: number;
  lang?: Language;
  tempC: number;
  hasHeatTube: boolean;
  progressPct: number;
  heatDone: boolean;
  onTempChange: (delta: number) => void;
}> = ({ x, y, lang = 'en', tempC, hasHeatTube, progressPct, heatDone, onTempChange }) => {
  const isAr = lang === 'ar';
  const overheated = tempC > 55;
  return (
    <g transform={`translate(${x}, ${y})`} filter="url(#legSoftShadow)">
      {/* Bath Housing */}
      <rect
        x={-68}
        y={-32}
        width={136}
        height={102}
        rx={12}
        fill="#E2E8F0"
        stroke={overheated ? '#DC2626' : heatDone ? '#10B981' : '#0284C7'}
        strokeWidth={2.2}
      />
      {/* Warm Water Basin */}
      <rect x={-56} y={-20} width={112} height={48} rx={7} fill="#BAE6FD" stroke="#7DD3FC" strokeWidth={1.2} />
      <rect x={-54} y={-6} width={108} height={32} rx={5} fill="#38BDF8" fillOpacity={0.45} />

      {/* Tube Slot */}
      {hasHeatTube ? (
        <g transform="translate(0, -14)">
          <rect x={-10} y={-24} width={20} height={54} rx={8} fill="url(#legGlassGrad)" stroke={overheated ? '#DC2626' : '#0284C7'} strokeWidth={1.8} />
          <rect x={-8} y={6} width={16} height={22} rx={6} fill="#0EA5E9" fillOpacity={0.75} />
        </g>
      ) : (
        <ellipse cx={0} cy={4} rx={18} ry={6} fill="none" stroke="#0369A1" strokeWidth={1.6} strokeDasharray="4 3" />
      )}

      {/* Digital Controller Panel */}
      <rect x={-56} y={34} width={68} height={28} rx={6} fill="#0F172A" />
      <text
        x={-22}
        y={52}
        textAnchor="middle"
        fontSize="14"
        fontWeight="900"
        fill={overheated ? '#FCA5A5' : '#34D399'}
        style={svgTextDir}
      >
        {tempC} °C
      </text>

      {/* Hardware +/- Temperature Buttons */}
      <g
        transform="translate(24, 48)"
        onPointerDown={(e) => {
          e.stopPropagation();
          onTempChange(-2);
        }}
        style={{ cursor: 'pointer' }}
      >
        <rect x={-12} y={-12} width={24} height={24} rx={6} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={1.4} />
        <text x={0} y={5} textAnchor="middle" fontSize="16" fontWeight="900" fill="#0F172A">
          −
        </text>
      </g>
      <g
        transform="translate(52, 48)"
        onPointerDown={(e) => {
          e.stopPropagation();
          onTempChange(2);
        }}
        style={{ cursor: 'pointer' }}
      >
        <rect x={-12} y={-12} width={24} height={24} rx={6} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={1.4} />
        <text x={0} y={5} textAnchor="middle" fontSize="16" fontWeight="900" fill="#0F172A">
          +
        </text>
      </g>

      <text
        x={0}
        y={88}
        textAnchor="middle"
        fontSize="12"
        fontWeight="800"
        fill="#0F172A"
        style={svgDirStyle(
          heatDone
            ? isAr
              ? '50 °C / 30 د ✓'
              : '50 °C / 30 min ✓'
            : hasHeatTube
              ? isAr
                ? `تسخين ${Math.round(progressPct)}%`
                : `Heating ${Math.round(progressPct)}%`
              : isAr
                ? 'حمام مائي 50 °C'
                : '50 °C Water Bath'
        )}
      >
        {heatDone
          ? isAr
            ? '50 °C / 30 د ✓'
            : '50 °C / 30 min ✓'
          : hasHeatTube
            ? isAr
              ? `تسخين ${Math.round(progressPct)}%`
              : `Heating ${Math.round(progressPct)}%`
            : isAr
              ? 'حمام مائي 50 °C'
              : '50 °C Water Bath'}
      </text>
    </g>
  );
};

export const AcidBufferBottleSvg: React.FC<{
  x: number;
  y: number;
  lang?: Language;
  highlight?: 'active' | 'idle';
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
}> = ({ x, y, lang = 'en', highlight = 'idle', onPointerDown }) => {
  const isAr = lang === 'ar';
  return (
    <g
      transform={`translate(${x}, ${y})`}
      onPointerDown={onPointerDown}
      style={{ cursor: onPointerDown ? 'pointer' : 'default' }}
      filter="url(#legSoftShadow)"
    >
      <rect x={-11} y={-38} width={22} height={11} rx={3} fill="#92400E" />
      <path
        d="M -10 -27 L -24 -14 L -24 38 Q -24 44 -18 44 L 18 44 Q 24 44 24 38 L 24 -14 L 10 -27 Z"
        fill="#B45309"
        stroke={highlight === 'active' ? '#F59E0B' : '#78350F'}
        strokeWidth={2}
      />
      <rect x={-21} y={0} width={42} height={28} rx={4} fill="#FEF3C7" stroke="#F59E0B" strokeWidth={1.2} />
      <text x={0} y={13} textAnchor="middle" fontSize="8.8" fontWeight="900" fill="#92400E" style={svgTextDir}>
        HCl–KCl
      </text>
      <text x={0} y={24} textAnchor="middle" fontSize="9" fontWeight="800" fill="#B45309" style={svgTextDir}>
        pH 2.2
      </text>
      <text
        x={0}
        y={60}
        textAnchor="middle"
        fontSize="11.5"
        fontWeight="800"
        fill="#0F172A"
        style={svgDirStyle(isAr ? 'محلول حمضي' : 'Acid Buffer')}
      >
        {isAr ? 'محلول حمضي' : 'Acid Buffer'}
      </text>
    </g>
  );
};

export const CharcoalAgarPlateSvg: React.FC<{
  x: number;
  y: number;
  radius?: number;
  plateId: LegionellaPlateId;
  label: string;
  subLabel: string;
  hasDrop: boolean;
  spreadPct: number;
  incubated: boolean;
  obliqueLightOn?: boolean;
  scenario?: LegionellaScenario;
  highlight?: 'active' | 'done' | 'idle';
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  cursor?: string;
}> = ({
  x,
  y,
  radius = 42,
  plateId,
  label,
  subLabel,
  hasDrop,
  spreadPct,
  incubated,
  obliqueLightOn = false,
  scenario,
  highlight = 'idle',
  onPointerDown,
  cursor,
}) => {
  const stroke =
    highlight === 'done' ? '#10B981' : highlight === 'active' ? '#0284C7' : '#475569';

  return (
    <g
      transform={`translate(${x}, ${y})`}
      onPointerDown={onPointerDown}
      style={{ cursor: cursor ?? 'default' }}
      filter="url(#legSoftShadow)"
    >
      {/* Clear Plastic Dish Rim */}
      <circle cx={0} cy={0} r={radius + 4} fill="#E2E8F0" fillOpacity={0.65} stroke={stroke} strokeWidth={2.2} />
      {/* Jet-Black Charcoal BCYE/GVPC Agar */}
      <circle cx={0} cy={0} r={radius} fill="url(#legCharcoalAgar)" stroke="#334155" strokeWidth={1.2} />

      {/* 0.1 mL Drop */}
      {hasDrop && spreadPct < 100 && (
        <ellipse cx={-4} cy={3} rx={9} ry={7} fill="#38BDF8" fillOpacity={0.75} stroke="#BAE6FD" strokeWidth={1} />
      )}

      {/* L-spreader dispersion sheen */}
      {spreadPct > 0 && !incubated && (
        <circle
          cx={0}
          cy={0}
          r={radius - 5}
          fill="#E0F2FE"
          fillOpacity={Math.min(0.24, (spreadPct / 100) * 0.24)}
        />
      )}

      {/* Incubated Colony Patterns */}
      {incubated && scenario && (
        <g>
          {plateId === 'bcye' ? (
            // Heavy background non-Legionella spreader colonies on Untreated BCYE
            <g opacity={0.9}>
              {[
                [-18, -14, 7],
                [14, -18, 8],
                [-6, 12, 9],
                [18, 10, 7],
                [-22, 6, 6],
                [2, -4, 8],
                [-10, -22, 5.5],
                [10, 22, 6.5],
              ].map(([cx, cy, r], idx) => (
                <circle
                  key={idx}
                  cx={(cx / 42) * radius}
                  cy={(cy / 42) * radius}
                  r={(r / 42) * radius}
                  fill="#FDE68A"
                  fillOpacity={0.76}
                  stroke="#F59E0B"
                  strokeWidth={0.8}
                />
              ))}
            </g>
          ) : (
            // Suppressed background flora on GVPC-Heat / GVPC-Acid -> Iridescent ground-glass colonies
            <g>
              {[
                [-14, -10],
                [12, -14],
                [-8, 14],
                [16, 8],
                [0, -2],
                [-20, 4],
                [6, 20],
              ]
                .slice(
                  0,
                  scenario.id === 'alert-confirmed' ? 4 : 7
                )
                .map(([cx, cy], idx) => (
                  <g key={idx}>
                    <circle
                      cx={(cx / 42) * radius}
                      cy={(cy / 42) * radius}
                      r={(3.4 / 42) * radius}
                      fill="url(#legGroundGlassColony)"
                      stroke={obliqueLightOn ? '#A7F3D0' : '#94A3B8'}
                      strokeWidth={obliqueLightOn ? 1.2 : 0.7}
                    />
                    {obliqueLightOn && (
                      <circle
                        cx={(cx / 42) * radius - 1.2}
                        cy={(cy / 42) * radius - 1.2}
                        r={(1.3 / 42) * radius}
                        fill="#FFFFFF"
                      />
                    )}
                  </g>
                ))}
            </g>
          )}
        </g>
      )}

      {/* Oblique Light Sheen Overlay */}
      {obliqueLightOn && (
        <ellipse
          cx={-radius * 0.15}
          cy={-radius * 0.15}
          rx={radius * 0.9}
          ry={radius * 0.68}
          fill="url(#legObliqueBeam)"
          pointerEvents="none"
        />
      )}

      <text x={0} y={radius + 20} textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#0F172A" style={svgDirStyle(label)}>
        {label}
      </text>
      <text x={0} y={radius + 34} textAnchor="middle" fontSize="10.2" fontWeight="700" fill="#475569" style={svgDirStyle(subLabel)}>
        {subLabel}
      </text>
    </g>
  );
};

export const SplitConfirmPlateSvg: React.FC<{
  x: number;
  y: number;
  radius?: number;
  streakedPlusPct: number;
  streakedMinusPct: number;
  incubated: boolean;
  isTrueLegionella: boolean;
  highlightHalf: 'plus' | 'minus' | null;
}> = ({
  x,
  y,
  radius = 66,
  streakedPlusPct,
  streakedMinusPct,
  incubated,
  isTrueLegionella,
  highlightHalf,
}) => (
  <g transform={`translate(${x}, ${y})`} filter="url(#legSoftShadow)">
    {/* Clear Dish Outer Ring */}
    <circle cx={0} cy={0} r={radius + 5} fill="#E2E8F0" stroke="#475569" strokeWidth={2.4} />

    {/* Left Half: BCYE (+ L-Cysteine) */}
    <path
      d={`M -1 ${-radius} A ${radius} ${radius} 0 0 0 -1 ${radius} Z`}
      fill="url(#legCharcoalAgar)"
      stroke={highlightHalf === 'plus' ? '#10B981' : '#334155'}
      strokeWidth={highlightHalf === 'plus' ? 2.6 : 1.2}
    />

    {/* Right Half: BCYE-Cys (No L-Cysteine) */}
    <path
      d={`M 1 ${-radius} A ${radius} ${radius} 0 0 1 1 ${radius} Z`}
      fill="url(#legCharcoalAgar)"
      stroke={highlightHalf === 'minus' ? '#F59E0B' : '#334155'}
      strokeWidth={highlightHalf === 'minus' ? 2.6 : 1.2}
    />

    {/* Center Split Plastic Wall */}
    <rect x={-2.5} y={-radius} width={5} height={radius * 2} rx={1.5} fill="#CBD5E1" stroke="#64748B" strokeWidth={1} />

    {/* Left Streak Zig-Zag */}
    {streakedPlusPct > 0 && (
      <path
        d={`M ${-radius * 0.72} -28 Q ${-radius * 0.28} -20 ${-radius * 0.7} -8 Q ${-radius * 0.25} 4 ${-radius * 0.65} 18 Q ${-radius * 0.3} 28 ${-radius * 0.55} 36`}
        fill="none"
        stroke="#E0F2FE"
        strokeOpacity={0.58}
        strokeWidth={3}
        strokeLinecap="round"
        strokeDasharray="160"
        strokeDashoffset={160 - (streakedPlusPct / 100) * 160}
      />
    )}

    {/* Right Streak Zig-Zag */}
    {streakedMinusPct > 0 && (
      <path
        d={`M ${radius * 0.3} -28 Q ${radius * 0.72} -20 ${radius * 0.28} -8 Q ${radius * 0.72} 4 ${radius * 0.32} 18 Q ${radius * 0.65} 28 ${radius * 0.45} 36`}
        fill="none"
        stroke="#E0F2FE"
        strokeOpacity={0.58}
        strokeWidth={3}
        strokeLinecap="round"
        strokeDasharray="160"
        strokeDashoffset={160 - (streakedMinusPct / 100) * 160}
      />
    )}

    {/* Growth After 24-48h Split Incubation */}
    {incubated && (
      <>
        {/* Left Half (+ L-Cysteine) ALWAYS grows */}
        <g>
          {[
            [-radius * 0.52, -24],
            [-radius * 0.36, -14],
            [-radius * 0.55, -2],
            [-radius * 0.38, 10],
            [-radius * 0.5, 24],
            [-radius * 0.32, 32],
          ].map(([cx, cy], idx) => (
            <circle
              key={`plus-${idx}`}
              cx={cx}
              cy={cy}
              r={4.2}
              fill="url(#legGroundGlassColony)"
              stroke="#A7F3D0"
              strokeWidth={0.9}
            />
          ))}
        </g>

        {/* Right Half (No L-Cysteine): Clean ZERO growth if True Legionella, vigorous growth if Contaminant */}
        {!isTrueLegionella && (
          <g>
            {[
              [radius * 0.38, -22],
              [radius * 0.56, -12],
              [radius * 0.35, 0],
              [radius * 0.54, 14],
              [radius * 0.4, 28],
            ].map(([cx, cy], idx) => (
              <circle
                key={`minus-${idx}`}
                cx={cx}
                cy={cy}
                r={4.6}
                fill="#FDE68A"
                stroke="#F59E0B"
                strokeWidth={0.9}
              />
            ))}
          </g>
        )}
      </>
    )}

    {/* Labels */}
    <text x={-radius * 0.64} y={-radius - 12} textAnchor="middle" fontSize="10.8" fontWeight="900" fill="#047857" style={svgTextDir}>
      BCYE (+Cys)
    </text>
    <text x={radius * 0.64} y={-radius - 12} textAnchor="middle" fontSize="10.8" fontWeight="900" fill="#B45309" style={svgTextDir}>
      BCYE (−Cys)
    </text>
  </g>
);

export const HumidifiedIncubatorSvg: React.FC<{
  x: number;
  y: number;
  lang?: Language;
  platesCount: number;
  incubationDays: number;
  complete: boolean;
}> = ({ x, y, lang = 'en', platesCount, incubationDays, complete }) => {
  const isAr = lang === 'ar';
  const headerText = complete
    ? isAr
      ? '36 °C • 8 أيام ✓'
      : '36 °C • 8 DAYS ✓'
    : platesCount === 3
      ? isAr
        ? `36 °C • يوم ${incubationDays}/8`
        : `36 °C • Day ${incubationDays}/8`
      : isAr
        ? `رطب 36 °C (${platesCount}/3)`
        : `Humid 36 °C (${platesCount}/3)`;
  return (
    <g transform={`translate(${x}, ${y})`} filter="url(#legSoftShadow)">
      <rect
        x={-78}
        y={-56}
        width={156}
        height={126}
        rx={12}
        fill="#F1F5F9"
        stroke={complete ? '#10B981' : '#0284C7'}
        strokeWidth={2.4}
      />
      {/* Chamber Window */}
      <rect x={-64} y={-34} width={128} height={74} rx={8} fill="#0F172A" stroke="#334155" strokeWidth={1.6} />
      {/* Bottom Moisture Pan for High Humidity */}
      <rect x={-56} y={24} width={112} height={11} rx={3} fill="#38BDF8" fillOpacity={0.65} />
      {/* Moisture Droplets on glass */}
      <circle cx={-48} cy={-18} r={2} fill="#BAE6FD" fillOpacity={0.55} />
      <circle cx={42} cy={-22} r={2.2} fill="#BAE6FD" fillOpacity={0.55} />
      <circle cx={-30} cy={12} r={1.8} fill="#BAE6FD" fillOpacity={0.55} />
      <circle cx={34} cy={8} r={2.1} fill="#BAE6FD" fillOpacity={0.55} />

      {/* Incubated Plates Stacked/Shelved */}
      {Array.from({ length: platesCount }).map((_, idx) => (
        <g key={idx} transform={`translate(${-34 + idx * 34}, 0)`}>
          <ellipse cx={0} cy={0} rx={13} ry={5} fill="#111827" stroke="#94A3B8" strokeWidth={1.3} />
        </g>
      ))}

      {/* Digital Header Bar */}
      <rect x={-54} y={-50} width={108} height={14} rx={4} fill="#0284C7" />
      <text x={0} y={-39.5} textAnchor="middle" fontSize="9.2" fontWeight="900" fill="#FFFFFF" style={svgDirStyle(headerText)}>
        {headerText}
      </text>
      <text
        x={0}
        y={56}
        textAnchor="middle"
        fontSize="11.5"
        fontWeight="800"
        fill="#0F172A"
        style={svgDirStyle(isAr ? 'حاضنة رطبة' : 'Humidified Box')}
      >
        {isAr ? 'حاضنة رطبة' : 'Humidified Box'}
      </text>
    </g>
  );
};

export const MicropipetteSvg: React.FC<{
  x: number;
  y: number;
  hasTip: boolean;
  liquidColor?: string;
  tipContaminated?: boolean;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  cursor?: string;
}> = ({ x, y, hasTip, liquidColor, tipContaminated = false, onPointerDown, cursor = 'grab' }) => (
  <g
    transform={`translate(${x}, ${y})`}
    onPointerDown={onPointerDown}
    style={{ cursor }}
    filter="url(#legSoftShadow)"
  >
    <rect x={-8} y={-68} width={16} height={12} rx={3} fill="#0284C7" />
    <rect x={-13} y={-56} width={26} height={46} rx={5} fill="#F8FAFC" stroke="#475569" strokeWidth={1.6} />
    <rect x={-10} y={-44} width={20} height={18} rx={2} fill="#0F172A" />
    <text x={0} y={-32} textAnchor="middle" fontSize="6.6" fontWeight="800" fill="#38BDF8" style={svgTextDir}>
      100µL
    </text>
    <rect x={-5} y={-10} width={10} height={32} rx={2} fill="#CBD5E1" stroke="#64748B" strokeWidth={1.2} />
    {hasTip && (
      <g>
        <path
          d="M -5 22 L 5 22 L 1.6 54 L -1.6 54 Z"
          fill={tipContaminated ? '#FECACA' : '#E0F2FE'}
          stroke={tipContaminated ? '#DC2626' : '#0284C7'}
          strokeWidth={1.3}
        />
        {liquidColor && (
          <path d="M -3.5 34 L 3.5 34 L 1.4 53 L -1.4 53 Z" fill={liquidColor} fillOpacity={0.9} />
        )}
      </g>
    )}
  </g>
);

export const SterileTipBoxSvg: React.FC<{
  x: number;
  y: number;
  lang?: Language;
  highlight?: boolean;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
}> = ({ x, y, lang = 'en', highlight = false, onPointerDown }) => {
  const isAr = lang === 'ar';
  return (
    <g
      transform={`translate(${x}, ${y})`}
      onPointerDown={onPointerDown}
      style={{ cursor: 'pointer' }}
      filter="url(#legSoftShadow)"
    >
      <rect
        x={-34}
        y={-22}
        width={68}
        height={44}
        rx={7}
        fill="#E0F2FE"
        stroke={highlight ? '#0284C7' : '#64748B'}
        strokeWidth={highlight ? 2.4 : 1.6}
      />
      {[-18, -6, 6, 18].map((cx) =>
        [-8, 6].map((cy) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={3.5} fill="#0284C7" fillOpacity={0.85} />
        ))
      )}
      <text
        x={0}
        y={36}
        textAnchor="middle"
        fontSize="11"
        fontWeight="800"
        fill="#0F172A"
        style={svgDirStyle(isAr ? 'أطراف معقمة' : 'Sterile Tips')}
      >
        {isAr ? 'أطراف معقمة' : 'Sterile Tips'}
      </text>
    </g>
  );
};

export const TipEjectBinSvg: React.FC<{
  x: number;
  y: number;
  lang?: Language;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
}> = ({ x, y, lang = 'en', onPointerDown }) => {
  const isAr = lang === 'ar';
  return (
    <g
      transform={`translate(${x}, ${y})`}
      onPointerDown={onPointerDown}
      style={{ cursor: 'pointer' }}
      filter="url(#legSoftShadow)"
    >
      <path d="M -22 -18 L 22 -18 L 18 24 L -18 24 Z" fill="#FEF3C7" stroke="#D97706" strokeWidth={1.8} />
      <rect x={-25} y={-24} width={50} height={8} rx={3} fill="#F59E0B" />
      <text
        x={0}
        y={6}
        textAnchor="middle"
        fontSize="9.5"
        fontWeight="900"
        fill="#92400E"
        style={svgDirStyle(isAr ? 'تخلص' : 'EJECT')}
      >
        {isAr ? 'تخلص' : 'EJECT'}
      </text>
      <text
        x={0}
        y={38}
        textAnchor="middle"
        fontSize="11"
        fontWeight="800"
        fill="#0F172A"
        style={svgDirStyle(isAr ? 'سلة الأطراف' : 'Waste Bin')}
      >
        {isAr ? 'سلة الأطراف' : 'Waste Bin'}
      </text>
    </g>
  );
};

export const SterileLSpreaderSvg: React.FC<{
  x: number;
  y: number;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  cursor?: string;
}> = ({ x, y, onPointerDown, cursor = 'grab' }) => (
  <g
    transform={`translate(${x}, ${y})`}
    onPointerDown={onPointerDown}
    style={{ cursor }}
    filter="url(#legSoftShadow)"
  >
    <rect x={-3} y={-44} width={6} height={58} rx={3} fill="#0D9488" stroke="#0F766E" strokeWidth={1.2} />
    <path d="M 0 14 L 0 28 L 22 28" fill="none" stroke="#14B8A6" strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" />
  </g>
);

export const SterileLoopSvg: React.FC<{
  x: number;
  y: number;
  hasColony: boolean;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  cursor?: string;
}> = ({ x, y, hasColony, onPointerDown, cursor = 'grab' }) => (
  <g
    transform={`translate(${x}, ${y})`}
    onPointerDown={onPointerDown}
    style={{ cursor }}
    filter="url(#legSoftShadow)"
  >
    <rect x={-3} y={-50} width={6} height={56} rx={3} fill="#0284C7" stroke="#0369A1" strokeWidth={1.2} />
    <line x1={0} y1={6} x2={0} y2={30} stroke="#475569" strokeWidth={2.2} />
    <circle cx={0} cy={35} r={5.5} fill="none" stroke="#475569" strokeWidth={2.2} />
    {hasColony && <circle cx={0} cy={35} r={3.5} fill="#E2E8F0" stroke="#10B981" strokeWidth={1} />}
  </g>
);

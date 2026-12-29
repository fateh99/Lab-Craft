import React from 'react';
import {
  AgarPlateId,
  ConditionEvalResult,
  DNA_PARTS,
  DnaPartId,
  DnaPartRole,
  InspectableSynbioItemKey,
  OVERHANG_COLORS,
  PlateVerificationResult,
  StrandPolarity,
  SynbioAtlasSlot,
  SynbioMissionId,
} from './synbioEngine';

/**
 * Shared SVG Definitions for glow filters, metallic gradients, and realistic agar shading.
 */
export const SynbioSvgDefs: React.FC = () => (
  <defs>
    <filter id="synbio-gfp-glow" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="5" result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
    <filter id="synbio-uv-glow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="6" result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
    <linearGradient id="synbio-bench-grad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#f8fafc" />
      <stop offset="65%" stopColor="#e2e8f0" />
      <stop offset="100%" stopColor="#cbd5e1" />
    </linearGradient>
    <linearGradient id="synbio-ice-grad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#e0f2fe" />
      <stop offset="55%" stopColor="#bae6fd" />
      <stop offset="100%" stopColor="#7dd3fc" />
    </linearGradient>
    <radialGradient id="synbio-agar-plain" cx="45%" cy="40%" r="60%">
      <stop offset="0%" stopColor="#fef9e7" />
      <stop offset="80%" stopColor="#f3e5ab" />
      <stop offset="100%" stopColor="#dfcb7e" />
    </radialGradient>
    <radialGradient id="synbio-agar-amp" cx="45%" cy="40%" r="60%">
      <stop offset="0%" stopColor="#f0fdfa" />
      <stop offset="78%" stopColor="#e6e9c8" />
      <stop offset="100%" stopColor="#cbd5b1" />
    </radialGradient>
    <radialGradient id="synbio-agar-kan" cx="45%" cy="40%" r="60%">
      <stop offset="0%" stopColor="#f5f3ff" />
      <stop offset="78%" stopColor="#e5e0c8" />
      <stop offset="100%" stopColor="#c7c2b0" />
    </radialGradient>
    <radialGradient id="synbio-uv-well" cx="50%" cy="50%" r="60%">
      <stop offset="0%" stopColor="#312e81" />
      <stop offset="60%" stopColor="#1e1b4b" />
      <stop offset="100%" stopColor="#0f172a" />
    </radialGradient>
    <linearGradient id="synbio-metal" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#475569" />
      <stop offset="50%" stopColor="#334155" />
      <stop offset="100%" stopColor="#1e293b" />
    </linearGradient>
  </defs>
);

export interface SbolGlyphProps {
  role: DnaPartRole;
  color: string;
  stroke?: string;
  polarity?: StrandPolarity;
  ghost?: boolean;
  scale?: number;
}

/**
 * Crisp SBOL-inspired functional glyph centered around (0, 0) in a ~36×26 box.
 */
export const SbolGlyphSVG: React.FC<SbolGlyphProps> = ({
  role,
  color,
  stroke = '#0f172a',
  polarity = 'forward',
  ghost = false,
  scale = 1,
}) => {
  const flip = polarity === 'reverse' ? 'scale(-1, 1)' : '';
  const opacity = ghost ? 0.35 : 1;

  return (
    <g transform={`scale(${scale}) ${flip}`} opacity={opacity}>
      {role === 'promoter' && (
        <g>
          <path
            d="M -11,9 L -11,-5 L 8,-5"
            fill="none"
            stroke={color}
            strokeWidth={3.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polygon points="6,-11 14,-5 6,1" fill={color} />
        </g>
      )}
      {role === 'rbs' && (
        <g>
          <line x1="-13" y1="8" x2="13" y2="8" stroke={stroke} strokeWidth={2.2} strokeLinecap="round" />
          <path
            d="M -9,8 A 9,10 0 0,1 9,8 Z"
            fill={color}
            stroke={stroke}
            strokeWidth={1.6}
          />
        </g>
      )}
      {role === 'cds' && (
        <path
          d="M -14,-7 L 4,-7 L 14,0 L 4,7 L -14,7 Z"
          fill={color}
          stroke={stroke}
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
      )}
      {role === 'terminator' && (
        <g>
          <line x1="-13" y1="9" x2="13" y2="9" stroke={stroke} strokeWidth={2} strokeLinecap="round" />
          <line x1="0" y1="9" x2="0" y2="-8" stroke={color} strokeWidth={3.4} strokeLinecap="round" />
          <line x1="-10" y1="-8" x2="10" y2="-8" stroke={color} strokeWidth={3.4} strokeLinecap="round" />
        </g>
      )}
      {role === 'ori' && (
        <g>
          <circle cx="0" cy="0" r="9" fill="none" stroke={color} strokeWidth={2.8} strokeDasharray="36 12" />
          <polygon points="6,-8 13,-4 6,0" fill={color} transform="rotate(28 9 -4)" />
        </g>
      )}
      {role === 'marker' && (
        <path
          d="M 0,-10 L 10,-6 L 10,1 C 10,7 5,10 0,12 C -5,10 -10,7 -10,1 L -10,-6 Z"
          fill={color}
          stroke={stroke}
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
      )}
    </g>
  );
};

export interface DnaPartBadgeSVGProps {
  partId: DnaPartId;
  polarity?: StrandPolarity;
  width?: number;
  height?: number;
  showOverhangs?: boolean;
  selected?: boolean;
  compact?: boolean;
  showFlipBadge?: boolean;
  onFlipClick?: () => void;
}

/**
 * Tactile DNA part tile used both inside the bottom tray and while actively dragged 1:1.
 */
export const DnaPartTileSVG: React.FC<DnaPartBadgeSVGProps> = ({
  partId,
  polarity = 'forward',
  width = 80,
  height = 56,
  showOverhangs = true,
  selected = false,
  compact = false,
  showFlipBadge = false,
  onFlipClick,
}) => {
  const part = DNA_PARTS[partId];
  const isRev = polarity === 'reverse';
  const leftCol = OVERHANG_COLORS[part.leftOverhang];
  const rightCol = OVERHANG_COLORS[part.rightOverhang];
  const hasInsetBadge = Boolean(showFlipBadge && onFlipClick && !compact);

  // 3 strictly non-overlapping vertical bands across tile heights (48..64+)
  const stripY = -height / 2 + 2.5;
  const stripH = height >= 54 ? 12 : 10.5;
  const stripX = -width / 2 + 5;
  const stripW = hasInsetBadge ? width - 25 : width - 10;
  const stripCenterX = stripX + stripW / 2;
  const stripFontSize = height >= 54 ? 8.2 : 7.4;
  const stripTextY = stripY + stripH - (height >= 54 ? 2.6 : 2.1);

  const glyphScale = height >= 58 ? 0.6 : height >= 52 ? 0.5 : 0.42;
  const glyphCy = height >= 54 ? 0.5 : 1.5;

  const codeFontSize = compact
    ? 11
    : width >= 96
      ? 12
      : width >= 74
        ? 11.2
        : 10.2;
  const codeY = compact ? 4 : height / 2 - (height >= 54 ? 5.5 : 5);

  return (
    <g>
      <rect
        x={-width / 2}
        y={-height / 2}
        width={width}
        height={height}
        rx={10}
        fill={isRev ? '#fff7ed' : '#ffffff'}
        stroke={selected ? '#0f172a' : isRev ? '#ea580c' : part.stroke}
        strokeWidth={selected ? 2.4 : 1.8}
      />
      {/* Complementary sticky-end color tabs (training mode only) */}
      {showOverhangs && (
        <>
          <rect
            x={-width / 2}
            y={-7}
            width={4.5}
            height={14}
            rx={2}
            fill={isRev ? rightCol : leftCol}
          />
          <rect
            x={width / 2 - 4.5}
            y={-7}
            width={4.5}
            height={14}
            rx={2}
            fill={isRev ? leftCol : rightCol}
          />
        </>
      )}

      {/* Band 1: Top polarity strip (isolated LTR, generous gap above glyph) */}
      {!compact && (
        <>
          <rect
            x={stripX}
            y={stripY}
            width={stripW}
            height={stripH}
            rx={3.5}
            fill={isRev ? '#ffedd5' : '#f1f5f9'}
          />
          <text
            x={stripCenterX}
            y={stripTextY}
            textAnchor="middle"
            direction="ltr"
            unicodeBidi="isolate"
            fontSize={stripFontSize}
            fontWeight={800}
            fill={isRev ? '#c2410c' : '#334155'}
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          >
            {isRev ? '3′←5′' : '5′→3′'}
          </text>
        </>
      )}

      {/* Band 2: Middle SBOL glyph (strictly clear of Band 1 & Band 3) */}
      <g transform={`translate(${compact ? -width * 0.24 : 0}, ${compact ? 0 : glyphCy})`}>
        <SbolGlyphSVG
          role={part.role}
          color={isRev ? '#ea580c' : part.color}
          stroke={isRev ? '#9a3412' : '#0f172a'}
          polarity={polarity}
          scale={compact ? 0.64 : glyphScale}
        />
      </g>

      {/* Band 3: Bottom part code symbol (>= 5 SVG units bottom padding) */}
      <text
        x={compact ? 8 : 0}
        y={codeY}
        textAnchor="middle"
        direction="ltr"
        unicodeBidi="isolate"
        fontSize={codeFontSize}
        fontWeight={800}
        fill={isRev ? '#9a3412' : '#0f172a'}
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
      >
        {part.code}
      </text>

      {/* Inset circular ↻ flip badge anchored strictly INSIDE top-right corner */}
      {hasInsetBadge && onFlipClick && (
        <g
          transform={`translate(${width / 2 - 10.5}, ${-height / 2 + 9.5})`}
          data-testid={`flip-badge-${partId}`}
          style={{ cursor: 'pointer' }}
          onPointerDown={(e) => {
            e.stopPropagation();
          }}
          onClick={(e) => {
            e.stopPropagation();
            onFlipClick();
          }}
        >
          <circle cx={0} cy={0} r={7.2} fill="#0f172a" stroke="#ffffff" strokeWidth={1.3} />
          <text
            x={0}
            y={3}
            textAnchor="middle"
            fontSize={9.5}
            fontWeight={900}
            fill="#34d399"
          >
            ↻
          </text>
        </g>
      )}
    </g>
  );
};

export interface T4LigaseVialSVGProps {
  ligated: boolean;
  isDragging?: boolean;
}

/**
 * Cold-block T4 DNA Ligase enzyme vial (drag across plasmid ring to seal nicks).
 */
export const T4LigaseVialSVG: React.FC<T4LigaseVialSVGProps> = ({
  ligated,
  isDragging = false,
}) => (
  <g>
    {/* Ice-block base only when resting */}
    {!isDragging && (
      <g>
        <rect
          x={-36}
          y={10}
          width={72}
          height={24}
          rx={6}
          fill="url(#synbio-ice-grad)"
          stroke="#0284c7"
          strokeWidth={1.6}
        />
        <text
          x={0}
          y={26}
          textAnchor="middle"
          direction="ltr"
          unicodeBidi="isolate"
          fontSize={10}
          fontWeight={800}
          fill="#0c4a6e"
          fontFamily="ui-monospace, monospace"
        >
          4 °C ICE
        </text>
      </g>
    )}
    {/* Microtube body */}
    <g transform="translate(0, -14)">
      <path
        d="M -15,-18 L 15,-18 L 14,12 Q 0,30 -14,12 Z"
        fill={ligated ? '#d1fae5' : '#e0f2fe'}
        stroke={ligated ? '#059669' : '#0369a1'}
        strokeWidth={2}
      />
      {/* Enzyme liquid */}
      <path
        d="M -12,0 L 12,0 L 11,11 Q 0,24 -11,11 Z"
        fill={ligated ? '#10b981' : '#38bdf8'}
        opacity={0.85}
      />
      {/* Hinged cap */}
      <rect
        x={-17}
        y={-25}
        width={34}
        height={8}
        rx={3}
        fill={ligated ? '#047857' : '#0284c7'}
        stroke="#0f172a"
        strokeWidth={1.2}
      />
      {/* Widened white label pill with generous side padding */}
      <rect x={-26} y={-14} width={52} height={17} rx={5} fill="#ffffff" stroke="#64748b" strokeWidth={1.1} />
      <text
        x={0}
        y={-2.5}
        textAnchor="middle"
        direction="ltr"
        unicodeBidi="isolate"
        fontSize={8.5}
        fontWeight={900}
        fill="#0f172a"
        fontFamily="ui-monospace, monospace"
      >
        T4 Lig
      </text>
    </g>
  </g>
);

export interface InducerDropperSVGProps {
  kind: 'iptg' | 'ara' | 'wash';
  isPouring?: boolean;
}

/**
 * Tactile chemical dropper bottle for Scene 2 microfluidic wells & Scene 3 plates.
 */
export const InducerDropperSVG: React.FC<InducerDropperSVGProps> = ({
  kind,
  isPouring = false,
}) => {
  const palette =
    kind === 'iptg'
      ? { cap: '#0d9488', liquid: '#5eead4', stroke: '#115e59', label: 'IPTG' }
      : kind === 'ara'
        ? { cap: '#d97706', liquid: '#fcd34d', stroke: '#92400e', label: 'Ara' }
        : { cap: '#64748b', liquid: '#bae6fd', stroke: '#334155', label: 'Wash' };

  return (
    <g transform={isPouring ? 'rotate(-145)' : undefined}>
      {/* Dropper rubber bulb & tip */}
      <path d="M -8,-30 C -8,-42 8,-42 8,-30 L 6,-22 L -6,-22 Z" fill={palette.cap} stroke="#0f172a" strokeWidth={1.2} />
      {/* Glass bottle body */}
      <rect
        x={-19}
        y={-22}
        width={38}
        height={44}
        rx={9}
        fill="#f8fafc"
        stroke={palette.stroke}
        strokeWidth={2}
      />
      {/* Visible liquid */}
      <rect
        x={-16}
        y={-2}
        width={32}
        height={21}
        rx={5}
        fill={palette.liquid}
        opacity={0.82}
      />
      {/* Crisp white specular */}
      <line x1={-12} y1={-14} x2={-12} y2={14} stroke="#ffffff" strokeWidth={2.4} opacity={0.7} strokeLinecap="round" />
      {/* Label plate */}
      <rect x={-16} y={-13} width={32} height={17} rx={3} fill="#ffffff" stroke="#cbd5e1" strokeWidth={0.9} />
      <text
        x={0}
        y={-1}
        textAnchor="middle"
        fontSize={10}
        fontWeight={900}
        fill="#0f172a"
        fontFamily="ui-monospace, monospace"
      >
        {palette.label}
      </text>
      {isPouring && (
        <circle cx={0} cy={-44} r={3.5} fill={palette.cap} opacity={0.95} />
      )}
    </g>
  );
};

export interface EcoliCellCrossSectionSVGProps {
  missionId: SynbioMissionId;
  evalResult: ConditionEvalResult;
  isAr: boolean;
  cx: number;
  cy: number;
  width?: number;
  height?: number;
  onInspectItem?: (key: InspectableSynbioItemKey) => void;
}

/**
 * Animated living E. coli cross-section showing:
 * - compiled plasmid ring
 * - RNAP gliding along active promoters (or shooting backward if inverted!)
 * - wavy mRNA ribbon
 * - ribosomes docking on RBS (or bouncing away if missing!)
 * - GFP fluorescence halo (509 nm), TetR red padlocks flying to pTet,
 *   GFP1-10 + GFP11 puzzle halves snapping together!
 * - Read-through spiral when terminator is missing
 * - Plasmid-free daughter cell split when ori is missing
 */
export const EcoliCellCrossSectionSVG: React.FC<EcoliCellCrossSectionSVGProps> = ({
  missionId,
  evalResult,
  isAr,
  cx,
  cy,
  width = 334,
  height = 148,
  onInspectItem,
}) => {
  const glow = evalResult.gfpLevel;
  const isBright = glow >= 0.45;
  const cellFill = isBright
    ? `rgba(16, 185, 129, ${(0.12 + glow * 0.28).toFixed(2)})`
    : 'rgba(226, 232, 240, 0.45)';
  const cellStroke = isBright ? '#059669' : '#64748b';
  const rnapActive = evalResult.c1Status === 'active' || evalResult.c1Status === 'read-through' || evalResult.c2Status === 'active';
  const rnapInverted = evalResult.c1Status === 'inverted-promoter' || evalResult.c2Status === 'inverted-promoter';
  const noRbs = evalResult.c1Status === 'no-rbs' || evalResult.c1Status === 'inverted-rbs';

  return (
    <g transform={`translate(${cx}, ${cy})`}>
      {/* Ambient 509 nm fluorescence aura */}
      {glow > 0.18 && (
        <rect
          x={-width / 2 - 8}
          y={-height / 2 - 8}
          width={width + 16}
          height={height + 16}
          rx={(height + 16) / 2}
          fill="#10b981"
          opacity={Number((glow * 0.28).toFixed(2))}
          filter="url(#synbio-gfp-glow)"
        />
      )}

      {/* Outer membrane capsule */}
      <rect
        x={-width / 2}
        y={-height / 2}
        width={width}
        height={height}
        rx={height / 2}
        fill={cellFill}
        stroke={cellStroke}
        strokeWidth={4}
      />
      {/* Inner membrane */}
      <rect
        x={-width / 2 + 8}
        y={-height / 2 + 8}
        width={width - 16}
        height={height - 16}
        rx={(height - 16) / 2}
        fill="#f8fafc"
        fillOpacity={isBright ? 0.35 : 0.72}
        stroke={isBright ? '#34d399' : '#94a3b8'}
        strokeWidth={1.6}
        strokeDasharray="6 4"
      />

      {/* Subtle flagella tail */}
      <path
        d={`M ${-width / 2},0 Q ${-width / 2 - 14},-12 ${-width / 2 - 22},0 Q ${-width / 2 - 30},12 ${-width / 2 - 36},2`}
        fill="none"
        stroke="#94a3b8"
        strokeWidth={2}
        strokeLinecap="round"
        opacity={0.7}
      />

      {/* Plasmid ring inside cell (left-center) */}
      <g transform="translate(-82, 0)">
        {evalResult.plasmidLost ? (
          <g>
            {/* Dividing cell ghost showing empty plasmid-free daughter */}
            <circle cx="0" cy="0" r="30" fill="none" stroke="#dc2626" strokeWidth={2.5} strokeDasharray="5 5" opacity={0.7} />
            <text x="0" y="-4" textAnchor="middle" fontSize={11} fontWeight={800} fill="#b91c1c">
              No ori!
            </text>
            <text x="0" y="11" textAnchor="middle" fontSize={10} fontWeight={700} fill="#991b1b">
              0 CFU
            </text>
          </g>
        ) : (
          <g>
            <circle
              cx="0"
              cy="0"
              r="34"
              fill="none"
              stroke={evalResult.readThrough ? '#ef4444' : isBright ? '#059669' : '#0284c7'}
              strokeWidth={4.5}
            />
            <circle cx="0" cy="0" r="27" fill="none" stroke="#cbd5e1" strokeWidth={1.2} />
            {/* Read-through spiral when terminator missing */}
            {evalResult.readThrough && (
              <circle
                cx="0"
                cy="0"
                r="41"
                fill="none"
                stroke="#f59e0b"
                strokeWidth={2.4}
                strokeDasharray="10 6"
              >
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  from="0 0 0"
                  to="360 0 0"
                  dur="2.4s"
                  repeatCount="indefinite"
                />
              </circle>
            )}
            {/* RNAP enzyme gliding */}
            <g
              data-anchor="cell-rnap"
              style={onInspectItem ? { cursor: 'pointer' } : undefined}
              onClick={(e) => {
                if (!onInspectItem) return;
                e.stopPropagation();
                onInspectItem('rnap');
              }}
            >
              {rnapActive && (
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  from="0 0 0"
                  to="360 0 0"
                  dur="3.2s"
                  repeatCount="indefinite"
                />
              )}
              {rnapInverted && (
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  from="0 0 0"
                  to="-120 0 0"
                  dur="1.8s"
                  repeatCount="indefinite"
                />
              )}
              <circle cx="0" cy="-34" r="15" fill="transparent" />
              <ellipse
                cx="0"
                cy="-34"
                rx="10"
                ry="6.5"
                fill={rnapInverted ? '#dc2626' : rnapActive ? '#0284c7' : '#94a3b8'}
                stroke="#0f172a"
                strokeWidth={1.2}
              />
              <text x="0" y="-31.5" textAnchor="middle" fontSize={6.5} fontWeight={900} fill="#ffffff">
                RNAP
              </text>
            </g>
            {/* Central plasmid tag */}
            <text x="0" y="4" textAnchor="middle" fontSize={10} fontWeight={800} fill="#0f172a" fontFamily="ui-monospace, monospace">
              DNA
            </text>
          </g>
        )}
      </g>

      {/* Wavy mRNA ribbon + ribosome action (middle) */}
      <g transform="translate(-14, -4)">
        <g
          data-anchor="cell-mrna"
          style={onInspectItem ? { cursor: 'pointer' } : undefined}
          onClick={(e) => {
            if (!onInspectItem) return;
            e.stopPropagation();
            onInspectItem('mrna');
          }}
        >
          <rect x="-26" y="-28" width="76" height="36" fill="transparent" />
          <path
            d="M -24,0 Q -12,-14 0,0 Q 12,14 24,0 Q 36,-14 48,0"
            fill="none"
            stroke={rnapActive ? '#0284c7' : '#cbd5e1'}
            strokeWidth={3}
            strokeLinecap="round"
            strokeDasharray={rnapActive ? 'none' : '4 4'}
          />
          <text x="12" y="-18" textAnchor="middle" fontSize={10} fontWeight={800} fill={rnapActive ? '#0369a1' : '#64748b'}>
            mRNA
          </text>
        </g>
        {/* Ribosome */}
        <g
          data-anchor="cell-ribosome"
          style={onInspectItem ? { cursor: 'pointer' } : undefined}
          onClick={(e) => {
            if (!onInspectItem) return;
            e.stopPropagation();
            onInspectItem('ribosome');
          }}
        >
          <g transform={noRbs ? 'translate(10, -24)' : 'translate(12, 16)'}>
            <circle r="16" fill="transparent" />
            <ellipse rx="11" ry="6.5" fill={noRbs ? '#fca5a5' : '#f59e0b'} stroke="#0f172a" strokeWidth={1.2} />
            <ellipse cy="-5" rx="7" ry="4" fill={noRbs ? '#ef4444' : '#fbbf24'} stroke="#0f172a" strokeWidth={1} />
            {rnapActive && !noRbs && (
              <animateTransform
                attributeName="transform"
                type="translate"
                values="-8 16; 32 16; -8 16"
                dur="2.8s"
                repeatCount="indefinite"
              />
            )}
          </g>
          <text x="12" y="34" textAnchor="middle" fontSize={9.5} fontWeight={800} fill={noRbs ? '#b91c1c' : '#92400e'}>
            {noRbs ? (isAr ? 'ارتداد (بلا RBS)' : 'Bounce (no RBS)') : 'Ribosome'}
          </text>
        </g>
      </g>

      {/* Output proteins zone (right) */}
      <g transform="translate(92, 0)">
        {/* NOT Inverter TetR red padlock indicator */}
        {missionId === 'not-inverter' && evalResult.tetRLevel > 0.35 && (
          <g
            data-anchor="cell-tetr"
            transform="translate(-14, -22)"
            style={onInspectItem ? { cursor: 'pointer' } : undefined}
            onClick={(e) => {
              if (!onInspectItem) return;
              e.stopPropagation();
              onInspectItem('protein-tetr');
            }}
          >
            <rect x="-12" y="-2" width="24" height="18" rx={4} fill="#dc2626" stroke="#7f1d1d" strokeWidth={1.4} />
            <path d="M -6,-2 L -6,-9 A 6,6 0 0,1 6,-9 L 6,-2" fill="none" stroke="#7f1d1d" strokeWidth={2.6} />
            <text x="0" y="10" textAnchor="middle" fontSize={7.5} fontWeight={900} fill="#ffffff">
              TetR
            </text>
          </g>
        )}

        {/* AND Split-GFP complementation puzzle halves */}
        {missionId === 'and-split-gfp' ? (
          <g
            data-anchor="cell-split-gfp"
            style={onInspectItem ? { cursor: 'pointer' } : undefined}
            onClick={(e) => {
              if (!onInspectItem) return;
              e.stopPropagation();
              onInspectItem('protein-split-gfp');
            }}
          >
            <rect x="-32" y="-28" width="64" height="68" fill="transparent" />
            {/* Large half GFP1-10 */}
            <path
              d="M -22,-16 A 18,18 0 1,0 -22,16 L -12,10 A 8,8 0 1,1 -12,-10 Z"
              fill={evalResult.gfp1_10Level > 0.35 ? (isBright ? '#10b981' : '#64748b') : '#cbd5e1'}
              stroke="#0f172a"
              strokeWidth={1.3}
              opacity={evalResult.gfp1_10Level > 0.25 ? 1 : 0.3}
              transform={isBright ? 'translate(8, 0)' : 'translate(-8, 0)'}
            />
            {/* Short tag GFP11 */}
            <rect
              x={isBright ? -8 : 8}
              y={-9}
              width={10}
              height={18}
              rx={4}
              fill={evalResult.gfp11Level > 0.35 ? (isBright ? '#34d399' : '#94a3b8') : '#cbd5e1'}
              stroke="#0f172a"
              strokeWidth={1.3}
              opacity={evalResult.gfp11Level > 0.25 ? 1 : 0.3}
            />
            <text x="0" y="34" textAnchor="middle" fontSize={10} fontWeight={800} fill={isBright ? '#065f46' : '#475569'}>
              {isBright ? 'GFP1-10+11' : evalResult.gfp1_10Level > 0.35 ? 'GFP1-10' : evalResult.gfp11Level > 0.35 ? 'GFP11' : 'OFF'}
            </text>
          </g>
        ) : (
          <g
            data-anchor="cell-gfp"
            style={onInspectItem ? { cursor: 'pointer' } : undefined}
            onClick={(e) => {
              if (!onInspectItem) return;
              e.stopPropagation();
              onInspectItem('protein-gfp');
            }}
          >
            <rect x="-32" y="-32" width="64" height="74" fill="transparent" />
            {/* Glowing GFP barrels */}
            {[
              { x: -16, y: -16 },
              { x: 14, y: -10 },
              { x: -2, y: 12 },
            ].map((b, i) => (
              <g key={i} transform={`translate(${b.x}, ${b.y})`} opacity={isBright ? 0.96 : 0.22}>
                <rect
                  x={-11}
                  y={-13}
                  width={22}
                  height={26}
                  rx={7}
                  fill={isBright ? '#10b981' : '#94a3b8'}
                  stroke={isBright ? '#064e3b' : '#475569'}
                  strokeWidth={1.5}
                />
                {isBright && (
                  <circle cx={0} cy={0} r={5} fill="#a7f3d0" opacity={0.9}>
                    <animate attributeName="opacity" values="0.5;1;0.5" dur={`${1.4 + i * 0.3}s`} repeatCount="indefinite" />
                  </circle>
                )}
              </g>
            ))}
            <text x="0" y="38" textAnchor="middle" fontSize={10.5} fontWeight={900} fill={isBright ? '#065f46' : '#475569'}>
              {isBright ? '509 nm ON' : 'OFF'}
            </text>
          </g>
        )}
      </g>

      {/* Bottom status badge inside cell frame */}
      <rect x={-58} y={height / 2 - 22} width={116} height={20} rx={10} fill={isBright ? '#065f46' : '#1e293b'} />
      <text
        x={0}
        y={height / 2 - 8}
        textAnchor="middle"
        fontSize={11.5}
        fontWeight={900}
        fill={isBright ? '#6ee7b7' : '#e2e8f0'}
        fontFamily="ui-monospace, monospace"
      >
        {`RFU: ${evalResult.rfu}%`}
      </text>
    </g>
  );
};

export interface AgarPlateSVGProps {
  plateId: AgarPlateId;
  radius?: number;
  inoculated?: boolean;
  spreadProgress?: number;
  incubated?: boolean;
  uvMode?: boolean;
  result?: PlateVerificationResult;
  iptgSupplemented?: boolean;
  araSupplemented?: boolean;
  highlight?: boolean;
}

const COLONY_OFFSETS = [
  [-18, -14], [10, -20], [22, -6], [-24, 6], [-6, 4], [12, 14],
  [-12, 22], [2, -8], [20, 12], [-18, -2], [6, 22], [-4, -22],
  [16, -15], [-25, -8], [4, 6], [18, 2], [-10, -10], [24, -14],
];

/**
 * Realistic petri dish supporting LB, LB + Amp, LB + Kan under White Room Light and 365 nm UV.
 */
export const AgarPlateSVG: React.FC<AgarPlateSVGProps> = ({
  plateId,
  radius = 38,
  inoculated = false,
  spreadProgress = 0,
  incubated = false,
  uvMode = false,
  result,
  iptgSupplemented = false,
  araSupplemented = false,
  highlight = false,
}) => {
  const rimStroke =
    plateId === 'lb-amp' ? '#0891b2' : plateId === 'lb-kan' ? '#6366f1' : '#94a3b8';
  const agarFill = uvMode
    ? '#0f172a'
    : plateId === 'lb-amp'
      ? 'url(#synbio-agar-amp)'
      : plateId === 'lb-kan'
        ? 'url(#synbio-agar-kan)'
        : 'url(#synbio-agar-plain)';
  const labelText = plateId === 'lb-amp' ? 'LB + Amp' : plateId === 'lb-kan' ? 'LB + Kan' : 'LB';

  const visibleColonies = (() => {
    if (!incubated || !result) return [];
    if (result.outcome === 'confluent-lawn' || result.outcome === 'no-growth' || result.outcome === 'not-tested') {
      return [];
    }
    const maxDots = result.outcome === 'nicked-few' ? Math.min(4, result.colonyCount) : Math.min(COLONY_OFFSETS.length, Math.max(4, Math.round(result.colonyCount / 4)));
    return COLONY_OFFSETS.slice(0, maxDots);
  })();

  const glows = uvMode && Boolean(result?.fluorescesUnderUv);

  return (
    <g>
      {/* Rim & outer dish */}
      <circle
        cx="0"
        cy="0"
        r={radius}
        fill={uvMode ? '#1e293b' : '#ffffff'}
        stroke={highlight ? '#10b981' : rimStroke}
        strokeWidth={highlight ? 4 : 2.8}
      />
      {/* Agar surface */}
      <circle cx="0" cy="0" r={radius - 4.5} fill={agarFill} stroke={uvMode ? '#334155' : '#cbd5e1'} strokeWidth={1} />

      {/* Confluent bacterial lawn on non-selective plain LB */}
      {incubated && result?.outcome === 'confluent-lawn' && (
        <circle
          cx="0"
          cy="0"
          r={radius - 6}
          fill={uvMode ? '#475569' : '#e5d5a7'}
          opacity={uvMode ? 0.55 : 0.85}
        />
      )}

      {/* Un-incubated droplet / spread streaks */}
      {inoculated && !incubated && (
        <g opacity={0.75}>
          {spreadProgress < 0.25 ? (
            <ellipse cx="0" cy="0" rx={8} ry={6} fill="#bae6fd" stroke="#0284c7" strokeWidth={1} />
          ) : (
            <path
              d={`M ${-radius * 0.45},${-radius * 0.25} Q 0,${-radius * 0.4} ${radius * 0.45},${-radius * 0.2} Q 0,0 ${-radius * 0.4},4 Q 0,${radius * 0.35} ${radius * 0.4},${radius * 0.2}`}
              fill="none"
              stroke="#7dd3fc"
              strokeWidth={2.5}
              strokeLinecap="round"
              opacity={Math.min(1, spreadProgress)}
            />
          )}
        </g>
      )}

      {/* Colonies */}
      {visibleColonies.map(([ox, oy], i) => (
        <circle
          key={i}
          cx={ox * (radius / 42)}
          cy={oy * (radius / 42)}
          r={result?.outcome === 'colonies-dim-readthrough' ? 2.6 : 3.2}
          fill={glows ? '#34d399' : uvMode ? '#94a3b8' : '#fef3c7'}
          stroke={glows ? '#a7f3d0' : uvMode ? '#cbd5e1' : '#b45309'}
          strokeWidth={glows ? 1 : 0.7}
          filter={glows ? 'url(#synbio-gfp-glow)' : undefined}
        />
      ))}

      {/* Subtle glass highlight */}
      <path
        d={`M ${-radius * 0.55},${-radius * 0.52} A ${radius * 0.72},${radius * 0.72} 0 0,1 ${radius * 0.25},${-radius * 0.68}`}
        fill="none"
        stroke="#ffffff"
        strokeWidth={2}
        opacity={uvMode ? 0.16 : 0.55}
        strokeLinecap="round"
      />

      {/* Supplement badges */}
      {(iptgSupplemented || araSupplemented) && (
        <g transform={`translate(${radius - 6}, ${-radius + 8})`}>
          <rect x={-18} y={-8} width={34} height={14} rx={7} fill="#0f766e" />
          <text x={-1} y={2} textAnchor="middle" fontSize={7.5} fontWeight={900} fill="#ffffff" fontFamily="ui-monospace, monospace">
            {iptgSupplemented && araSupplemented ? '+I+A' : iptgSupplemented ? '+IPTG' : '+Ara'}
          </text>
        </g>
      )}

      {/* Crisp bottom rim plate label */}
      <g transform={`translate(0, ${radius + 13})`}>
        <rect x={-32} y={-10} width={64} height={18} rx={6} fill="#ffffff" stroke={rimStroke} strokeWidth={1.2} />
        <text
          x={0}
          y={2.5}
          textAnchor="middle"
          fontSize={10.5}
          fontWeight={900}
          fill="#0f172a"
          fontFamily="ui-monospace, monospace"
        >
          {labelText}
        </text>
      </g>
    </g>
  );
};

/**
 * Sterile blue L-shaped agar spreader.
 */
export const LSpreaderSVG: React.FC = () => (
  <g>
    <path
      d="M 0,-26 L 0,14 L 18,14"
      fill="none"
      stroke="#0284c7"
      strokeWidth={6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M 0,-26 L 0,14 L 18,14"
      fill="none"
      stroke="#7dd3fc"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </g>
);

/**
 * Benchtop 37.0 °C digital incubator for Scene 3.
 */
export const SynbioIncubatorSVG: React.FC<{
  active?: boolean;
  hours?: number;
  highlight?: boolean;
}> = ({ active = false, hours = 0, highlight = false }) => (
  <g>
    <rect
      x={-54}
      y={-36}
      width={108}
      height={72}
      rx={10}
      fill="#e2e8f0"
      stroke={highlight ? '#10b981' : '#475569'}
      strokeWidth={highlight ? 3.2 : 2.2}
    />
    {/* Digital display */}
    <rect x={-44} y={-28} width={58} height={20} rx={4} fill="#0f172a" />
    <text x={-15} y={-14} textAnchor="middle" fontSize={11} fontWeight={900} fill="#34d399" fontFamily="ui-monospace, monospace">
      37.0 °C
    </text>
    {/* HEAT LED */}
    <circle cx={28} cy={-18} r={5} fill={active ? '#f59e0b' : '#94a3b8'} stroke="#0f172a" strokeWidth={1} />
    <text x={40} y={-15} textAnchor="start" fontSize={8} fontWeight={800} fill="#334155">
      H
    </text>
    {/* Chamber door */}
    <rect
      x={-44}
      y={-2}
      width={88}
      height={28}
      rx={6}
      fill={active ? '#fef3c7' : '#cbd5e1'}
      stroke="#64748b"
      strokeWidth={1.6}
    />
    <text x={0} y={16} textAnchor="middle" fontSize={10.5} fontWeight={900} fill="#1e293b" fontFamily="ui-monospace, monospace">
      {hours > 0 ? `${hours} / 16 h` : '16 h'}
    </text>
  </g>
);

/**
 * Dark 365 nm UV transilluminator with physical clickable on-device UV ON/OFF switch.
 */
export const UvTransilluminatorSVG: React.FC<{
  lampOn: boolean;
  highlight?: boolean;
  switchAnchor?: string;
  onToggleSwitch?: () => void;
}> = ({ lampOn, highlight = false, switchAnchor, onToggleSwitch }) => (
  <g>
    <rect
      x={-60}
      y={-40}
      width={120}
      height={80}
      rx={10}
      fill="url(#synbio-metal)"
      stroke={highlight ? '#10b981' : '#0f172a'}
      strokeWidth={highlight ? 3.2 : 2.2}
    />
    {/* UV glass stage */}
    <rect
      x={-48}
      y={-30}
      width={96}
      height={50}
      rx={7}
      fill={lampOn ? '#312e81' : '#1e293b'}
      stroke={lampOn ? '#818cf8' : '#475569'}
      strokeWidth={2}
    />
    {lampOn && (
      <rect
        x={-44}
        y={-26}
        width={88}
        height={42}
        rx={5}
        fill="#4f46e5"
        opacity={0.35}
        filter="url(#synbio-uv-glow)"
      />
    )}
    <text x={-32} y={32} fontSize={10} fontWeight={900} fill="#c7d2fe" fontFamily="ui-monospace, monospace">
      365 nm UV
    </text>
    {/* Physical SVG switch */}
    <g
      data-anchor={switchAnchor}
      onClick={(e) => {
        e.stopPropagation();
        onToggleSwitch?.();
      }}
      style={{ cursor: 'pointer' }}
      transform="translate(34, 29)"
    >
      <rect
        x={-20}
        y={-9}
        width={40}
        height={18}
        rx={9}
        fill={lampOn ? '#10b981' : '#475569'}
        stroke="#0f172a"
        strokeWidth={1.2}
      />
      <circle cx={lampOn ? 10 : -10} cy={0} r={6} fill="#ffffff" />
      <text
        x={lampOn ? -6 : 6}
        y={3}
        textAnchor="middle"
        fontSize={6.5}
        fontWeight={900}
        fill={lampOn ? '#064e3b' : '#e2e8f0'}
      >
        {lampOn ? 'ON' : 'OFF'}
      </text>
    </g>
  </g>
);

/**
 * 100 µL micropipette with optional sterile tip & bacterial suspension droplet.
 */
export const BioPipetteSVG: React.FC<{
  hasTip: boolean;
  hasCulture: boolean;
}> = ({ hasTip, hasCulture }) => (
  <g>
    {/* Plunger */}
    <rect x={-5} y={-40} width={10} height={10} rx={3} fill="#0284c7" stroke="#0f172a" strokeWidth={1.1} />
    {/* Body */}
    <rect x={-9} y={-30} width={18} height={38} rx={6} fill="#f8fafc" stroke="#334155" strokeWidth={1.8} />
    <rect x={-7} y={-20} width={14} height={14} rx={2} fill="#0f172a" />
    <text x={0} y={-10} textAnchor="middle" fontSize={6.8} fontWeight={900} fill="#38bdf8" fontFamily="ui-monospace, monospace">
      100
    </text>
    {/* Shaft */}
    <polygon points="-5,8 5,8 3,26 -3,26" fill="#cbd5e1" stroke="#334155" strokeWidth={1.2} />
    {/* Sterile tip */}
    {hasTip && (
      <g>
        <polygon points="-3.5,25 3.5,25 0.9,44 -0.9,44" fill="#fef3c7" stroke="#d97706" strokeWidth={1} />
        {hasCulture && (
          <polygon points="-2.3,31 2.3,31 0.8,43 -0.8,43" fill="#eab308" opacity={0.9} />
        )}
      </g>
    )}
  </g>
);

/**
 * Reality Bridge schematic fallbacks — rendered whenever local .webp assets are missing/loading.
 * Clean, scientifically accurate, zero fake Wikimedia/CC BY credits.
 */
export const SynbioSchematicFallbackSVG: React.FC<{
  slotId: SynbioAtlasSlot['id'];
  isAr: boolean;
}> = ({ slotId, isAr }) => {
  if (slotId === 'gfp-uv-colonies') {
    return (
      <svg viewBox="0 0 360 150" className="w-full h-auto block rounded-xl border border-slate-200" direction="ltr">
        <rect width="360" height="150" fill="#0f172a" />
        {/* White light dish */}
        <g transform="translate(95, 76)">
          <circle r="48" fill="#fef9e7" stroke="#cbd5e1" strokeWidth="4" />
          {[[-18, -14], [12, -20], [22, 6], [-20, 12], [-2, -2], [8, 18], [2, -24]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="4.2" fill="#f5e6b3" stroke="#b45309" strokeWidth="1" />
          ))}
          <text x="0" y="64" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#e2e8f0">
            {isAr ? 'ضوء عادي' : 'White Light'}
          </text>
        </g>
        {/* Arrow */}
        <path d="M 160,76 L 198,76" stroke="#818cf8" strokeWidth="3" strokeLinecap="round" />
        <polygon points="196,69 208,76 196,83" fill="#818cf8" />
        {/* 365 nm UV dish */}
        <g transform="translate(265, 76)">
          <circle r="48" fill="#1e1b4b" stroke="#818cf8" strokeWidth="4" />
          {[[-18, -14], [12, -20], [22, 6], [-20, 12], [-2, -2], [8, 18], [2, -24]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="4.5" fill="#34d399" stroke="#a7f3d0" strokeWidth="1" />
          ))}
          <text x="0" y="64" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#6ee7b7">
            365 nm UV → 509 nm
          </text>
        </g>
      </svg>
    );
  }

  if (slotId === 'plasmid-map-addgene') {
    return (
      <svg viewBox="0 0 360 150" className="w-full h-auto block rounded-xl border border-slate-200" direction="ltr">
        <rect width="360" height="150" fill="#0f172a" />
        <g transform="translate(115, 75)">
          <circle r="50" fill="none" stroke="#334155" strokeWidth="8" />
          <path d="M -35,-35 A 50,50 0 0,1 35,-35" fill="none" stroke="#0ea5e9" strokeWidth="8" strokeLinecap="round" />
          <path d="M 40,-28 A 50,50 0 0,1 40,28" fill="none" stroke="#10b981" strokeWidth="8" strokeLinecap="round" />
          <path d="M 35,35 A 50,50 0 0,1 -35,35" fill="none" stroke="#0891b2" strokeWidth="8" strokeLinecap="round" />
          <path d="M -42,26 A 50,50 0 0,1 -42,-26" fill="none" stroke="#8b5cf6" strokeWidth="8" strokeLinecap="round" />
          <text x="0" y="-4" textAnchor="middle" fontSize="12" fontWeight="900" fill="#f8fafc" fontFamily="ui-monospace, monospace">
            pLC-GFP
          </text>
          <text x="0" y="13" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#38bdf8" fontFamily="ui-monospace, monospace">
            3,440 bp
          </text>
        </g>
        <g transform="translate(205, 38)" fontSize="11.5" fontWeight="800" fontFamily="ui-monospace, monospace">
          <rect x="0" y="0" width="12" height="12" rx="3" fill="#0ea5e9" />
          <text x="18" y="10" fill="#e2e8f0">pLac • RBS (5′→3′)</text>
          <rect x="0" y="24" width="12" height="12" rx="3" fill="#10b981" />
          <text x="18" y="34" fill="#e2e8f0">GFP (~720 bp)</text>
          <rect x="0" y="48" width="12" height="12" rx="3" fill="#0891b2" />
          <text x="18" y="58" fill="#e2e8f0">AmpR (bla ~860 bp)</text>
          <rect x="0" y="72" width="12" height="12" rx="3" fill="#8b5cf6" />
          <text x="18" y="82" fill="#e2e8f0">ori pMB1 (~600 bp)</text>
        </g>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 360 150" className="w-full h-auto block rounded-xl border border-slate-200" direction="ltr">
      <rect width="360" height="150" fill="#0f172a" />
      {/* Sigmoidal analog NOT response curve */}
      <g transform="translate(46, 20)">
        <line x1="0" y1="98" x2="268" y2="98" stroke="#64748b" strokeWidth="2" />
        <line x1="0" y1="4" x2="0" y2="98" stroke="#64748b" strokeWidth="2" />
        {/* Ideal digital dashed */}
        <path d="M 0,14 L 134,14 L 134,94 L 268,94" fill="none" stroke="#475569" strokeWidth="2" strokeDasharray="5 5" />
        {/* Real analog sigmoidal curve with basal leak */}
        <path
          d="M 0,14 C 95,14 115,24 134,54 C 153,84 175,90 268,90"
          fill="none"
          stroke="#34d399"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <text x="8" y="28" fontSize="11" fontWeight="800" fill="#6ee7b7">~94% RFU (ON)</text>
        <text x="174" y="82" fontSize="11" fontWeight="800" fill="#fbbf24">~6% leak (OFF)</text>
        <text x="134" y="118" textAnchor="middle" fontSize="11" fontWeight="800" fill="#cbd5e1">
          [IPTG] Input →
        </text>
      </g>
    </svg>
  );
};

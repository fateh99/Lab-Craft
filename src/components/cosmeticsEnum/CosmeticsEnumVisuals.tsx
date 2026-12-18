import React from 'react';
import {
  CosmCategoryId,
  CosmColonyMarker,
  CosmMediumId,
  CosmPlateId,
  COSMETIC_CATEGORIES,
} from '../../engine/cosmeticsEnumEngine';

/**
 * Ensures mixed Arabic + numeric/Latin labels inside an `<svg direction="ltr">`
 * lay out in natural RTL reading order without reversing words or units.
 */
export function svgTextDir(text?: string): 'rtl' | 'ltr' {
  return text && /[\u0600-\u06FF]/.test(text) ? 'rtl' : 'ltr';
}

export function CosmEnumSvgDefs() {
  return (
    <defs>
      {/* Brushed stainless steel */}
      <linearGradient id="ce-steel" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#F8FAFC" />
        <stop offset="40%" stopColor="#CBD5E1" />
        <stop offset="70%" stopColor="#E2E8F0" />
        <stop offset="100%" stopColor="#94A3B8" />
      </linearGradient>

      {/* Dark instrument housing */}
      <linearGradient id="ce-housing" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#1E293B" />
        <stop offset="100%" stopColor="#0F172A" />
      </linearGradient>

      {/* Glass tube specular highlight */}
      <linearGradient id="ce-glass" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.65" />
        <stop offset="22%" stopColor="#FFFFFF" stopOpacity="0.18" />
        <stop offset="82%" stopColor="#E2E8F0" stopOpacity="0.12" />
        <stop offset="100%" stopColor="#94A3B8" stopOpacity="0.45" />
      </linearGradient>

      {/* Eugon LT 100 Neutralizer Broth */}
      <linearGradient id="ce-eugon" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FEF9C3" stopOpacity="0.88" />
        <stop offset="100%" stopColor="#FDE68A" stopOpacity="0.95" />
      </linearGradient>

      {/* Emulsified cosmetic suspension in Eugon LT 100 */}
      <linearGradient id="ce-emulsion" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FFFBEB" stopOpacity="0.94" />
        <stop offset="100%" stopColor="#FDE68A" stopOpacity="0.98" />
      </linearGradient>

      {/* Molten TSA + Neutralizers (amber translucent) */}
      <radialGradient id="ce-tsa-agar" cx="38%" cy="35%" r="68%">
        <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.92" />
        <stop offset="65%" stopColor="#F59E0B" stopOpacity="0.82" />
        <stop offset="100%" stopColor="#D97706" stopOpacity="0.9" />
      </radialGradient>

      {/* Molten SDA + Chloramphenicol (pale golden) */}
      <radialGradient id="ce-sda-agar" cx="38%" cy="35%" r="68%">
        <stop offset="0%" stopColor="#FEFCE8" stopOpacity="0.94" />
        <stop offset="65%" stopColor="#FACC15" stopOpacity="0.72" />
        <stop offset="100%" stopColor="#CA8A04" stopOpacity="0.82" />
      </radialGradient>

      {/* Water bath liquid (safe teal vs hot amber) */}
      <linearGradient id="ce-bath-hot" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FCA5A5" stopOpacity="0.55" />
        <stop offset="100%" stopColor="#EF4444" stopOpacity="0.45" />
      </linearGradient>
      <linearGradient id="ce-bath-safe" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#67E8F9" stopOpacity="0.52" />
        <stop offset="100%" stopColor="#0D9488" stopOpacity="0.45" />
      </linearGradient>

      {/* Petri rim specular */}
      <radialGradient id="ce-petri-glass" cx="30%" cy="25%" r="75%">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.72" />
        <stop offset="55%" stopColor="#F1F5F9" stopOpacity="0.35" />
        <stop offset="100%" stopColor="#CBD5E1" stopOpacity="0.55" />
      </radialGradient>

      {/* Soft lab shadow */}
      <filter id="ce-shadow" x="-15%" y="-15%" width="130%" height="135%">
        <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#0F172A" floodOpacity="0.14" />
      </filter>
    </defs>
  );
}

// ============================================================================
// 1. DIGITAL ANALYTICAL BALANCE (0.01 g) WITH HARDWARE TARE SWITCH
// ============================================================================
export function AnalyticalBalanceSvg({
  x,
  y,
  grams,
  tared,
  tubeOnPan,
  highlightTare,
  onTare,
  isAr,
}: {
  x: number;
  y: number;
  grams: number;
  tared: boolean;
  tubeOnPan: boolean;
  highlightTare?: boolean;
  onTare: () => void;
  isAr: boolean;
}) {
  const displayValue = `${grams.toFixed(2)} g`;
  const tareLabel = isAr ? 'تصفير' : 'TARE';
  const panLabel = isAr ? 'كفّة الميزان 0.01 g' : 'Balance Pan 0.01 g';

  return (
    <g transform={`translate(${x}, ${y})`} filter="url(#ce-shadow)">
      {/* Draft-shield back glass */}
      <rect
        x="-74"
        y="-78"
        width="148"
        height="78"
        rx="8"
        fill="#E0F2FE"
        fillOpacity="0.32"
        stroke="#94A3B8"
        strokeWidth="1.4"
      />
      {/* Stainless weighing pan */}
      <ellipse cx="0" cy="-6" rx="52" ry="9" fill="url(#ce-steel)" stroke="#64748B" strokeWidth="1.4" />
      <ellipse cx="0" cy="-8" rx="44" ry="6" fill="#F8FAFC" opacity="0.85" />
      {!tubeOnPan && (
        <ellipse
          cx="0"
          cy="-8"
          rx="26"
          ry="4.5"
          fill="none"
          stroke="#0284C7"
          strokeWidth="1.4"
          strokeDasharray="4 3"
        />
      )}

      {/* Balance base body */}
      <path
        d="M -78 2 L 78 2 L 88 54 Q 88 64 76 64 L -76 64 Q -88 64 -88 54 Z"
        fill="#F8FAFC"
        stroke="#94A3B8"
        strokeWidth="1.6"
      />
      {/* Front sloped control bezel */}
      <path
        d="M -72 10 L 72 10 L 78 54 L -78 54 Z"
        fill="url(#ce-housing)"
        stroke="#334155"
        strokeWidth="1.2"
      />

      {/* LCD Readout */}
      <rect x="-64" y="16" width="84" height="30" rx="5" fill="#064E3B" stroke="#10B981" strokeWidth="1.2" />
      <text
        x="-22"
        y="36"
        textAnchor="middle"
        fontSize="14"
        fontWeight="900"
        fontFamily="monospace"
        fill="#A7F3D0"
        direction="ltr"
      >
        {displayValue}
      </text>
      {tared && (
        <text
          x="-58"
          y="24"
          textAnchor="start"
          fontSize="6.5"
          fontWeight="800"
          fontFamily={isAr ? undefined : 'monospace'}
          fill="#34D399"
          direction={isAr ? 'rtl' : 'ltr'}
        >
          {isAr ? 'صافي' : 'NET'}
        </text>
      )}

      {/* Tactile Hardware TARE Switch */}
      <g
        data-testid="balance-tare-btn"
        onPointerDown={(e) => {
          e.stopPropagation();
          onTare();
        }}
        style={{ cursor: 'pointer' }}
      >
        <rect
          x="26"
          y="16"
          width="42"
          height="30"
          rx="6"
          fill={highlightTare ? '#0D9488' : '#334155'}
          stroke={highlightTare ? '#5EEAD4' : '#64748B'}
          strokeWidth={highlightTare ? 2.2 : 1.4}
        />
        <text
          x="47"
          y="35"
          textAnchor="middle"
          fontSize="10"
          fontWeight="900"
          fill="#FFFFFF"
          direction={svgTextDir(tareLabel)}
        >
          {tareLabel}
        </text>
      </g>

      {/* Subtle pan caption */}
      <text
        x="0"
        y="78"
        textAnchor="middle"
        fontSize="10.5"
        fontWeight="800"
        fill="#334155"
        direction={svgTextDir(panLabel)}
      >
        {panLabel}
      </text>
    </g>
  );
}

// ============================================================================
// 2. COSMETIC JAR (EYE CREAM / BODY LOTION)
// ============================================================================
export function CosmeticJarSvg({
  x,
  y,
  categoryId,
  highlight,
  isAr,
}: {
  x: number;
  y: number;
  categoryId: CosmCategoryId;
  highlight?: boolean;
  isAr: boolean;
}) {
  const spec = COSMETIC_CATEGORIES[categoryId];
  const accent = spec.jarAccent;
  const label = isAr
    ? categoryId === 'category-1'
      ? 'كريم العين (فئة 1)'
      : 'لوشن البشرة (فئة 2)'
    : categoryId === 'category-1'
      ? 'Eye Cream (Cat 1)'
      : 'Body Lotion (Cat 2)';

  return (
    <g transform={`translate(${x}, ${y})`} filter="url(#ce-shadow)">
      {highlight && (
        <rect
          x="-46"
          y="-32"
          width="92"
          height="78"
          rx="14"
          fill="none"
          stroke="#0D9488"
          strokeWidth="2.2"
          strokeDasharray="5 3"
        />
      )}
      {/* Jar body */}
      <path
        d="M -36 -10 L 36 -10 L 32 34 Q 31 42 20 42 L -20 42 Q -31 42 -32 34 Z"
        fill="#FFFFFF"
        stroke="#94A3B8"
        strokeWidth="1.5"
      />
      {/* Brand-neutral cosmetic label band */}
      <rect x="-32" y="4" width="64" height="24" rx="4" fill={accent} fillOpacity="0.14" stroke={accent} strokeWidth="1" />
      <text
        x="0"
        y="19"
        textAnchor="middle"
        fontSize="8.5"
        fontWeight="900"
        fill={accent}
        direction={isAr ? 'rtl' : 'ltr'}
      >
        {isAr
          ? categoryId === 'category-1'
            ? 'فئة 1 · 1.0 g'
            : 'فئة 2 · 1.0 g'
          : categoryId === 'category-1'
            ? 'CAT 1 · 1.0 g'
            : 'CAT 2 · 1.0 g'}
      </text>

      {/* Open rim & silky cream emulsion swirl */}
      <ellipse cx="0" cy="-10" rx="36" ry="11" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1.4" />
      <ellipse cx="0" cy="-10" rx="31" ry="8.5" fill="#FFFDF5" />
      <path
        d="M -18 -11 Q -6 -17 6 -10 Q 16 -5 20 -11 Q 10 -15 0 -11 Q -8 -7 -16 -10"
        fill="none"
        stroke="#E2E8F0"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <text
        x="0"
        y="56"
        textAnchor="middle"
        fontSize="10"
        fontWeight="800"
        fill="#334155"
        direction={svgTextDir(label)}
      >
        {label}
      </text>
    </g>
  );
}

// ============================================================================
// 3. STERILE STAINLESS SPATULA (WITH OPTIONAL 1.0 g CREAM SCOOP)
// ============================================================================
export function SterileSpatulaSvg({
  x,
  y,
  hasCream,
  dragging,
  label,
}: {
  x: number;
  y: number;
  hasCream: boolean;
  dragging?: boolean;
  label?: string;
}) {
  return (
    <g
      transform={`translate(${x}, ${y}) rotate(${dragging ? -18 : -8})`}
      filter="url(#ce-shadow)"
      style={{ cursor: dragging ? 'grabbing' : 'grab' }}
    >
      {/* Brushed stainless shaft */}
      <rect x="-46" y="-4" width="76" height="8" rx="4" fill="url(#ce-steel)" stroke="#64748B" strokeWidth="1.2" />
      {/* Ribbed grip */}
      <line x1="-32" y1="-2" x2="-12" y2="-2" stroke="#64748B" strokeWidth="1" />
      <line x1="-32" y1="2" x2="-12" y2="2" stroke="#64748B" strokeWidth="1" />
      {/* Scoop tip */}
      <path
        d="M 28 -4 Q 44 -7 48 0 Q 44 7 28 4 Z"
        fill="url(#ce-steel)"
        stroke="#475569"
        strokeWidth="1.2"
      />
      {hasCream && (
        <g>
          <ellipse cx="40" cy="-3" rx="9" ry="5.5" fill="#FFFDF5" stroke="#CBD5E1" strokeWidth="1.1" />
          <ellipse cx="41" cy="-5" rx="5" ry="2.5" fill="#FFFFFF" />
        </g>
      )}
      {label && !dragging && (
        <text
          x="0"
          y="22"
          textAnchor="middle"
          fontSize="10"
          fontWeight="800"
          fill="#334155"
          direction={svgTextDir(label)}
        >
          {label}
        </text>
      )}
    </g>
  );
}

// ============================================================================
// 4. EUGON LT 100 NEUTRALIZER TUBE (9 mL + POLYSORBATE 80 + GLASS BEADS)
// ============================================================================
export function EugonTubeSvg({
  x,
  y,
  code,
  subLabel,
  hasGlassBeads,
  hasCreamDrop,
  homogenized,
  vortexPct,
  filledMl,
  highlight,
  dragging,
}: {
  x: number;
  y: number;
  code: '10⁻¹' | '10⁻²';
  subLabel?: string;
  hasGlassBeads: boolean;
  hasCreamDrop?: boolean;
  homogenized?: boolean;
  vortexPct?: number;
  filledMl: number; // 9 or 10
  highlight?: boolean;
  dragging?: boolean;
}) {
  const liquidTopY = filledMl >= 10 ? -24 : -18;
  const pct = vortexPct ?? 0;
  const shakeTilt = dragging && pct > 0 && pct < 100 ? (pct % 20 < 10 ? -12 : 12) : 0;

  return (
    <g
      transform={`translate(${x}, ${y}) rotate(${shakeTilt})`}
      filter="url(#ce-shadow)"
      style={{ cursor: dragging ? 'grabbing' : 'grab' }}
    >
      {highlight && (
        <rect
          x="-28"
          y="-62"
          width="56"
          height="118"
          rx="14"
          fill="none"
          stroke="#0D9488"
          strokeWidth="2.2"
          strokeDasharray="5 3"
        />
      )}

      {/* Screw cap */}
      <rect
        x="-14"
        y="-56"
        width="28"
        height="13"
        rx="3"
        fill={code === '10⁻¹' ? '#0284C7' : '#0D9488'}
        stroke="#0F172A"
        strokeWidth="1.1"
      />
      <line x1="-10" y1="-54" x2="-10" y2="-45" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1" />
      <line x1="0" y1="-54" x2="0" y2="-45" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1" />
      <line x1="10" y1="-54" x2="10" y2="-45" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1" />

      {/* Tube glass body */}
      <path
        d="M -15 -43 L 15 -43 L 15 26 Q 15 44 0 44 Q -15 44 -15 26 Z"
        fill="#FFFFFF"
        fillOpacity="0.5"
        stroke="#64748B"
        strokeWidth="1.5"
      />

      {/* Eugon LT 100 Liquid */}
      <path
        d={`M -13.5 ${liquidTopY} L 13.5 ${liquidTopY} L 13.5 26 Q 13.5 42 0 42 Q -13.5 42 -13.5 26 Z`}
        fill={homogenized ? 'url(#ce-emulsion)' : 'url(#ce-eugon)'}
      />
      {/* Meniscus */}
      <ellipse
        cx="0"
        cy={liquidTopY}
        rx="13.5"
        ry="3.2"
        fill="#FEFCE8"
        stroke="#EAB308"
        strokeWidth="0.9"
        strokeOpacity="0.7"
      />

      {/* Unmixed cosmetic cream globule before glass-bead vortex */}
      {hasCreamDrop && !homogenized && (
        <ellipse
          cx="2"
          cy={liquidTopY + 8}
          rx="7.5"
          ry="4.5"
          fill="#FFFFFF"
          stroke="#CBD5E1"
          strokeWidth="1"
        />
      )}

      {/* Emulsion swirl lines during shaking */}
      {pct > 0 && pct < 100 && (
        <g opacity="0.8">
          <path d="M -9 0 Q 0 -6 9 0" fill="none" stroke="#FFFFFF" strokeWidth="1.8" />
          <path d="M -8 12 Q 0 6 8 12" fill="none" stroke="#FFFFFF" strokeWidth="1.6" />
        </g>
      )}

      {/* Visible sterile white glass beads at the bottom */}
      {hasGlassBeads && (
        <g>
          <circle cx="-6" cy="34" r="3.4" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="0.9" />
          <circle cx="0" cy="36.5" r="3.4" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.9" />
          <circle cx="6.2" cy="34" r="3.4" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="0.9" />
          <circle cx="-3" cy="29.5" r="3.2" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.9" />
          <circle cx="3.5" cy="29.5" r="3.2" fill="#F1F5F9" stroke="#94A3B8" strokeWidth="0.9" />
        </g>
      )}

      {/* Glass specular overlay */}
      <path
        d="M -15 -43 L 15 -43 L 15 26 Q 15 44 0 44 Q -15 44 -15 26 Z"
        fill="url(#ce-glass)"
        pointerEvents="none"
      />

      {/* Tube dilution label badge */}
      <rect x="-19" y="-12" width="38" height="17" rx="4" fill="#0F172A" fillOpacity="0.88" />
      <text
        x="0"
        y="0"
        textAnchor="middle"
        fontSize="9.5"
        fontWeight="900"
        fontFamily="monospace"
        fill={homogenized ? '#6EE7B7' : '#F8FAFC'}
        direction="ltr"
      >
        {code}
      </text>

      {/* Live vortex progress bar */}
      {pct > 0 && pct < 100 && (
        <g transform="translate(0, -68)">
          <rect x="-24" y="-5" width="48" height="8" rx="4" fill="#0F172A" />
          <rect x="-22" y="-3" width={(44 * pct) / 100} height="4" rx="2" fill="#14B8A6" />
        </g>
      )}

      {homogenized && (
        <g transform="translate(15, -36)">
          <circle r="7" fill="#059669" />
          <path d="M -3 0 L -1 2.5 L 3.5 -2.5" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}

      {subLabel && (
        <text
          x="0"
          y="58"
          textAnchor="middle"
          fontSize="9.5"
          fontWeight="800"
          fill="#334155"
          direction={svgTextDir(subLabel)}
        >
          {subLabel}
        </text>
      )}
    </g>
  );
}

// ============================================================================
// 5. PRECISION 1.0 mL (1000 µL) MICROPIPETTE
// ============================================================================
export function MicropipetteSvg({
  x,
  y,
  hasTip,
  loaded,
  loadedLabel,
  dragging,
  highlight,
  label,
}: {
  x: number;
  y: number;
  hasTip: boolean;
  loaded: boolean;
  loadedLabel?: string;
  dragging?: boolean;
  highlight?: boolean;
  label?: string;
}) {
  return (
    <g
      transform={`translate(${x}, ${y}) rotate(${dragging ? -12 : 0})`}
      filter="url(#ce-shadow)"
      style={{ cursor: dragging ? 'grabbing' : 'grab' }}
    >
      {highlight && (
        <rect
          x="-24"
          y="-61"
          width="48"
          height="130"
          rx="14"
          fill="none"
          stroke="#0284C7"
          strokeWidth="2.2"
          strokeDasharray="5 3"
        />
      )}
      {/* Plunger button */}
      <rect x="-6" y="-58" width="12" height="10" rx="3" fill="#0284C7" stroke="#0369A1" strokeWidth="1.1" />
      <rect x="-3.5" y="-48" width="7" height="7" fill="#94A3B8" />
      {/* Ergonomic handle */}
      <path
        d="M -10 -41 L 10 -41 L 12 -6 L 8 16 L -8 16 L -12 -6 Z"
        fill="#F8FAFC"
        stroke="#475569"
        strokeWidth="1.4"
      />
      {/* Finger hook */}
      <path d="M 10 -34 Q 18 -34 18 -26 Q 18 -20 11 -20" fill="none" stroke="#0284C7" strokeWidth="3.5" strokeLinecap="round" />
      {/* Volume window */}
      <rect x="-7" y="-26" width="14" height="22" rx="3" fill="#0F172A" />
      <text
        x="0"
        y="-12"
        textAnchor="middle"
        fontSize="6.5"
        fontWeight="900"
        fontFamily="monospace"
        fill="#38BDF8"
        direction="ltr"
      >
        1mL
      </text>
      {/* Lower shaft */}
      <path d="M -5 16 L 5 16 L 3.5 38 L -3.5 38 Z" fill="#E2E8F0" stroke="#64748B" strokeWidth="1.1" />

      {/* Sterile 1000 µL blue/translucent tip */}
      {hasTip && (
        <g>
          <path
            d="M -4.2 36 L 4.2 36 L 1.6 68 L -1.6 68 Z"
            fill="#E0F2FE"
            fillOpacity="0.88"
            stroke="#0284C7"
            strokeWidth="1.2"
          />
          {loaded && (
            <path
              d="M -3.1 46 L 3.1 46 L 1.4 66.5 L -1.4 66.5 Z"
              fill="#FDE047"
              fillOpacity="0.92"
            />
          )}
        </g>
      )}

      {loaded && loadedLabel && (
        <g transform="translate(22, 46)">
          <rect x="-15" y="-8" width="30" height="15" rx="4" fill="#0F172A" />
          <text
            x="0"
            y="2.5"
            textAnchor="middle"
            fontSize="7.5"
            fontWeight="900"
            fontFamily="monospace"
            fill="#FDE047"
            direction="ltr"
          >
            {loadedLabel}
          </text>
        </g>
      )}

      {label && !dragging && (
        <text
          x="0"
          y="82"
          textAnchor="middle"
          fontSize="9.5"
          fontWeight="800"
          fill="#334155"
          direction={svgTextDir(label)}
        >
          {label}
        </text>
      )}
    </g>
  );
}

// ============================================================================
// 6. STERILE TIP BOX & BIOHAZARD TIP WASTE BIN
// ============================================================================
export function TipBoxSvg({
  x,
  y,
  highlight,
  isAr,
}: {
  x: number;
  y: number;
  highlight?: boolean;
  isAr: boolean;
}) {
  const label = isAr ? 'أطراف معقمة' : 'Sterile Tips';
  return (
    <g transform={`translate(${x}, ${y})`} filter="url(#ce-shadow)">
      {highlight && (
        <rect
          x="-37"
          y="-27"
          width="74"
          height="54"
          rx="11"
          fill="none"
          stroke="#0284C7"
          strokeWidth="2.2"
          strokeDasharray="5 3"
        />
      )}
      <rect x="-32" y="-22" width="64" height="44" rx="7" fill="#0284C7" stroke="#0369A1" strokeWidth="1.4" />
      <rect x="-27" y="-17" width="54" height="28" rx="4" fill="#E0F2FE" />
      {/* Tip grid dots */}
      {[-18, -6, 6, 18].map((tx) =>
        [-9, 1].map((ty) => (
          <circle
            key={`${tx}-${ty}`}
            cx={tx}
            cy={ty}
            r="3.2"
            fill="#FFFFFF"
            stroke="#0284C7"
            strokeWidth="1.2"
          />
        ))
      )}
      <text
        x="0"
        y="40"
        textAnchor="middle"
        fontSize="9.5"
        fontWeight="800"
        fill="#334155"
        direction={svgTextDir(label)}
      >
        {label}
      </text>
    </g>
  );
}

export function TipWasteBinSvg({
  x,
  y,
  highlight,
  isAr,
}: {
  x: number;
  y: number;
  highlight?: boolean;
  isAr: boolean;
}) {
  const label = isAr ? 'حاوية الأطراف' : 'Tip Waste';
  return (
    <g transform={`translate(${x}, ${y})`} filter="url(#ce-shadow)">
      {highlight && (
        <rect
          x="-34"
          y="-32"
          width="68"
          height="68"
          rx="12"
          fill="none"
          stroke="#DC2626"
          strokeWidth="2.2"
          strokeDasharray="5 3"
        />
      )}
      <path
        d="M -24 -18 L 24 -18 L 20 26 Q 19 30 14 30 L -14 30 Q -19 30 -20 26 Z"
        fill="#FEF2F2"
        stroke="#DC2626"
        strokeWidth="1.5"
      />
      <rect x="-27" y="-25" width="54" height="9" rx="3" fill="#DC2626" />
      <rect x="-12" y="-23" width="24" height="4" rx="2" fill="#7F1D1D" />
      <text
        x="0"
        y="10"
        textAnchor="middle"
        fontSize="8"
        fontWeight="900"
        fill="#B91C1C"
        direction={isAr ? 'rtl' : 'ltr'}
      >
        {isAr ? 'طرد' : 'EJECT'}
      </text>
      <text
        x="0"
        y="44"
        textAnchor="middle"
        fontSize="9.5"
        fontWeight="800"
        fill="#334155"
        direction={svgTextDir(label)}
      >
        {label}
      </text>
    </g>
  );
}

// ============================================================================
// 7. THERMOSTATIC WATER BATH (42–60 °C TACTILE SLIDER) + MOLTEN AGAR BOTTLES
// ============================================================================
export function MoltenAgarBottleSvg({
  x,
  y,
  medium,
  tilted,
  pouring,
  highlight,
  dragging,
}: {
  x: number;
  y: number;
  medium: CosmMediumId;
  tilted?: boolean;
  pouring?: boolean;
  highlight?: boolean;
  dragging?: boolean;
}) {
  const isTsa = medium === 'tsa';
  return (
    <g
      transform={`translate(${x}, ${y}) rotate(${tilted ? -52 : dragging ? -14 : 0})`}
      filter="url(#ce-shadow)"
      style={{ cursor: dragging ? 'grabbing' : 'grab' }}
    >
      {highlight && (
        <rect
          x="-28"
          y="-46"
          width="56"
          height="92"
          rx="12"
          fill="none"
          stroke={isTsa ? '#D97706' : '#CA8A04'}
          strokeWidth="2.2"
          strokeDasharray="5 3"
        />
      )}

      {/* Molten agar pouring stream */}
      {pouring && (
        <path
          d="M 0 -44 Q -12 -64 -26 -42"
          fill="none"
          stroke={isTsa ? '#F59E0B' : '#FACC15'}
          strokeWidth="4.5"
          strokeLinecap="round"
        />
      )}

      {/* Bottle screw neck & cap */}
      <rect x="-9" y="-42" width="18" height="9" rx="2.5" fill={isTsa ? '#B45309' : '#0D9488'} />
      <rect x="-8" y="-33" width="16" height="9" fill="#E2E8F0" stroke="#64748B" strokeWidth="1" />

      {/* Duran glass shoulder & body */}
      <path
        d="M -8 -24 Q -22 -16 -22 -4 L -22 30 Q -22 38 -14 38 L 14 38 Q 22 38 22 30 L 22 -4 Q 22 -16 8 -24 Z"
        fill="#FFFFFF"
        fillOpacity="0.6"
        stroke="#64748B"
        strokeWidth="1.5"
      />

      {/* Molten agar fill */}
      <path
        d="M -20 0 L 20 0 L 20 30 Q 20 36 14 36 L -14 36 Q -20 36 -20 30 Z"
        fill={isTsa ? 'url(#ce-tsa-agar)' : 'url(#ce-sda-agar)'}
      />

      {/* Media Label */}
      <rect x="-18" y="4" width="36" height="24" rx="4" fill="#FFFFFF" fillOpacity="0.94" stroke="#CBD5E1" strokeWidth="0.9" />
      <text
        x="0"
        y="15"
        textAnchor="middle"
        fontSize="8.5"
        fontWeight="900"
        fontFamily="monospace"
        fill="#0F172A"
        direction="ltr"
      >
        {isTsa ? 'TSA' : 'SDA'}
      </text>
      <text
        x="0"
        y="24"
        textAnchor="middle"
        fontSize="6.5"
        fontWeight="800"
        fill={isTsa ? '#B45309' : '#0F766E'}
        direction="ltr"
      >
        {isTsa ? '+Neut' : '+CHL'}
      </text>

      {/* Antibiotic shield badge on SDA + Chloramphenicol */}
      {!isTsa && (
        <g transform="translate(18, -14)">
          <circle r="8" fill="#0D9488" stroke="#FFFFFF" strokeWidth="1.2" />
          <text x="0" y="2.5" textAnchor="middle" fontSize="6" fontWeight="900" fill="#FFFFFF" direction="ltr">
            AB
          </text>
        </g>
      )}
    </g>
  );
}

export function WaterBathSvg({
  x,
  y,
  width,
  height,
  tempC,
  sliderDragging,
  onSliderPointerDown,
  isAr,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  tempC: number;
  sliderDragging: boolean;
  onSliderPointerDown: (e: React.PointerEvent<SVGGElement>) => void;
  isAr: boolean;
}) {
  const isSafe = tempC >= 44 && tempC <= 46;
  const isHot = tempC > 46;
  const statusText = isSafe
    ? isAr
      ? 'آمن للصب ✓ (44–46 °C)'
      : 'SAFE TO POUR ✓ (44–46 °C)'
    : isHot
      ? isAr
        ? 'ساخن جداً! خفّض الحرارة'
        : 'TOO HOT! COOL TO 45 °C'
      : isAr
        ? 'بارد — قد يتجمد الآغار'
        : 'TOO COLD — SOLIDIFYING';

  // Slider geometry inside local coords
  const trackLeft = 18;
  const trackWidth = width - 36;
  const norm = (tempC - 42) / (60 - 42); // 0..1
  const knobX = trackLeft + norm * trackWidth;
  const safeStartX = trackLeft + ((44 - 42) / 18) * trackWidth;
  const safeWidth = ((46 - 44) / 18) * trackWidth;
  const sliderY = height - 24;

  return (
    <g transform={`translate(${x}, ${y})`} filter="url(#ce-shadow)">
      {/* Brushed stainless housing */}
      <rect
        x="0"
        y="0"
        width={width}
        height={height}
        rx="12"
        fill="url(#ce-steel)"
        stroke="#64748B"
        strokeWidth="1.6"
      />
      {/* Water bath interior chamber */}
      <rect
        x="8"
        y="26"
        width={width - 16}
        height={height - 68}
        rx="7"
        fill={isSafe ? 'url(#ce-bath-safe)' : 'url(#ce-bath-hot)'}
        stroke="#475569"
        strokeWidth="1.2"
      />
      {/* Shimmering water surface waves */}
      <path
        d={`M 14 ${height - 54} Q ${width * 0.3} ${height - 60} ${width * 0.5} ${height - 54} T ${width - 14} ${height - 54}`}
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.65"
        strokeWidth="1.6"
      />

      {/* Top digital temperature header bar */}
      <rect x="8" y="5" width={width - 16} height="18" rx="5" fill="#0F172A" />
      <text
        x="16"
        y="17.5"
        textAnchor="start"
        fontSize="10"
        fontWeight="900"
        fontFamily="monospace"
        fill={isSafe ? '#34D399' : isHot ? '#FCA5A5' : '#7DD3FC'}
        direction="ltr"
      >
        {`${tempC.toFixed(0)} °C`}
      </text>
      <text
        x={width - 14}
        y="17"
        textAnchor={svgTextDir(statusText) === 'rtl' ? 'start' : 'end'}
        fontSize="8.5"
        fontWeight="800"
        fill={isSafe ? '#6EE7B7' : isHot ? '#FDA4AF' : '#BAE6FD'}
        direction={svgTextDir(statusText)}
      >
        {statusText}
      </text>

      {/* Tactile Water Bath Temperature Slider */}
      <g
        data-testid="water-bath-temp-slider"
        onPointerDown={onSliderPointerDown}
        style={{ cursor: sliderDragging ? 'grabbing' : 'ew-resize' }}
      >
        {/* Hit area for easy mobile touch drag */}
        <rect x={trackLeft - 10} y={sliderY - 16} width={trackWidth + 20} height="34" fill="transparent" />
        {/* Track background */}
        <rect x={trackLeft} y={sliderY - 4} width={trackWidth} height="8" rx="4" fill="#1E293B" />
        {/* Safe green target window (44–46 °C) */}
        <rect x={safeStartX} y={sliderY - 4} width={safeWidth} height="8" rx="2" fill="#10B981" />
        {/* Tick labels with generous vertical clearance below thumb */}
        <text x={trackLeft} y={sliderY + 17} textAnchor="start" fontSize="7.5" fontWeight="800" fill="#334155" direction="ltr">
          42°C
        </text>
        <text x={safeStartX + safeWidth / 2} y={sliderY + 17} textAnchor="middle" fontSize="7.5" fontWeight="900" fill="#047857" direction="ltr">
          45°C
        </text>
        <text x={trackLeft + trackWidth} y={sliderY + 17} textAnchor="end" fontSize="7.5" fontWeight="800" fill="#B91C1C" direction="ltr">
          60°C
        </text>
        {/* Draggable Thumb */}
        <circle
          cx={knobX}
          cy={sliderY}
          r={sliderDragging ? 10 : 8.5}
          fill={isSafe ? '#059669' : isHot ? '#DC2626' : '#0284C7'}
          stroke="#FFFFFF"
          strokeWidth="2.2"
        />
      </g>
    </g>
  );
}

// ============================================================================
// 8. STERILE POUR-PLATE PETRI DISH (90 mm)
// ============================================================================
export function PourPetriDishSvg({
  x,
  y,
  radius = 34,
  plateId,
  label,
  hasAliquot,
  hasAgar,
  swirlPct,
  swirlDone,
  highlight,
  dragging,
}: {
  x: number;
  y: number;
  radius?: number;
  plateId: CosmPlateId;
  label: string;
  hasAliquot: boolean;
  hasAgar: boolean;
  swirlPct: number;
  swirlDone: boolean;
  highlight?: boolean;
  dragging?: boolean;
}) {
  const isTsa = plateId.startsWith('tsa');
  const innerR = radius - 4;
  return (
    <g
      transform={`translate(${x}, ${y})`}
      filter="url(#ce-shadow)"
      style={{ cursor: dragging ? 'grabbing' : hasAgar ? 'grab' : 'default' }}
    >
      {highlight && (
        <circle
          cx="0"
          cy="0"
          r={radius + 6}
          fill="none"
          stroke="#0D9488"
          strokeWidth="2.2"
          strokeDasharray="5 3"
        />
      )}

      {/* Outer sterile glass rim */}
      <circle cx="0" cy="0" r={radius} fill="#F8FAFC" stroke="#64748B" strokeWidth="1.6" />

      {/* Dish interior */}
      <circle
        cx="0"
        cy="0"
        r={innerR}
        fill={
          hasAgar
            ? isTsa
              ? 'url(#ce-tsa-agar)'
              : 'url(#ce-sda-agar)'
            : '#FFFFFF'
        }
        stroke="#CBD5E1"
        strokeWidth="1"
      />

      {/* 1.0 mL emulsion aliquot droplet before pouring agar */}
      {hasAliquot && !hasAgar && (
        <g>
          <ellipse cx="0" cy="2" rx={innerR * 0.42} ry={innerR * 0.34} fill="#FEF08A" fillOpacity="0.88" stroke="#EAB308" strokeWidth="1" />
          <ellipse cx="-4" cy="-1" rx={innerR * 0.14} ry={innerR * 0.09} fill="#FFFFFF" fillOpacity="0.7" />
        </g>
      )}

      {/* Figure-8 swirl guide & wave animation when molten agar poured */}
      {hasAgar && !swirlDone && (
        <g>
          <path
            d={`M ${-innerR * 0.48} 0 C ${-innerR * 0.48} ${-innerR * 0.46}, 0 ${-innerR * 0.46}, 0 0 C 0 ${innerR * 0.46}, ${innerR * 0.48} ${innerR * 0.46}, ${innerR * 0.48} 0 C ${innerR * 0.48} ${-innerR * 0.46}, 0 ${-innerR * 0.46}, 0 0 C 0 ${innerR * 0.46}, ${-innerR * 0.48} ${innerR * 0.46}, ${-innerR * 0.48} 0`}
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.85"
            strokeWidth="1.8"
            strokeDasharray="4 3"
          />
          {swirlPct > 0 && (
            <circle
              cx="0"
              cy="0"
              r={innerR - 2}
              fill="none"
              stroke="#0F766E"
              strokeWidth="3"
              strokeDasharray={`${((2 * Math.PI * (innerR - 2)) * swirlPct) / 100} 999`}
              transform="rotate(-90)"
            />
          )}
        </g>
      )}

      {/* Specular lid reflection */}
      <circle cx="0" cy="0" r={innerR} fill="url(#ce-petri-glass)" opacity="0.45" pointerEvents="none" />

      {/* Done badge */}
      {swirlDone && (
        <g transform={`translate(${radius - 7}, ${-radius + 7})`}>
          <circle r="8" fill="#059669" stroke="#FFFFFF" strokeWidth="1.2" />
          <path d="M -3 0 L -1 2.5 L 3.5 -2.5" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}

      {/* Plate code pill underneath */}
      <rect x="-32" y={radius + 4} width="64" height="16" rx="5" fill="#0F172A" fillOpacity="0.9" />
      <text
        x="0"
        y={radius + 15}
        textAnchor="middle"
        fontSize="8.5"
        fontWeight="900"
        fontFamily="monospace"
        fill={isTsa ? '#FDE68A' : '#A7F3D0'}
        direction="ltr"
      >
        {label}
      </text>
    </g>
  );
}

// ============================================================================
// 9. DUAL-TEMPERATURE INCUBATOR (32.5 °C BACTERIA / 25 °C YEAST & MOLD)
// ============================================================================
export function DualTempIncubatorSvg({
  x,
  y,
  width,
  height,
  incubatedPlates,
  incubationPct,
  incubationDone,
  highlightBacteria,
  highlightFungi,
  isAr,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  incubatedPlates: Record<CosmPlateId, boolean>;
  incubationPct: number;
  incubationDone: boolean;
  highlightBacteria?: boolean;
  highlightFungi?: boolean;
  isAr: boolean;
}) {
  const halfW = (width - 22) / 2;
  const chamberH = height - 38;
  const tsaCount = (incubatedPlates['tsa-10-1'] ? 1 : 0) + (incubatedPlates['tsa-10-2'] ? 1 : 0);
  const sdaCount = (incubatedPlates['sda-10-1'] ? 1 : 0) + (incubatedPlates['sda-10-2'] ? 1 : 0);
  const headerText = isAr ? 'حاضنة ثنائية الحرارة (ISO 21149 / 16212)' : 'Dual Incubator (ISO 21149 / 16212)';

  return (
    <g transform={`translate(${x}, ${y})`} filter="url(#ce-shadow)">
      <rect x="0" y="0" width={width} height={height} rx="12" fill="url(#ce-housing)" stroke="#475569" strokeWidth="1.6" />
      <text
        x={width / 2}
        y="15"
        textAnchor="middle"
        fontSize="9"
        fontWeight="900"
        fill="#E2E8F0"
        direction={svgTextDir(headerText)}
      >
        {headerText}
      </text>

      {/* Chamber 1: 32.5 °C Bacteria (ISO 21149 - TSA) */}
      <g transform="translate(8, 22)">
        <rect
          x="0"
          y="0"
          width={halfW}
          height={chamberH}
          rx="8"
          fill="#451A03"
          fillOpacity="0.6"
          stroke={highlightBacteria ? '#F59E0B' : '#92400E'}
          strokeWidth={highlightBacteria ? 2.4 : 1.3}
          strokeDasharray={highlightBacteria ? '5 3' : undefined}
        />
        <text x={halfW / 2} y="15" textAnchor="middle" fontSize="10.5" fontWeight="900" fontFamily="monospace" fill="#FDE68A" direction="ltr">
          32.5 °C · 72 h
        </text>
        <text x={halfW / 2} y="27" textAnchor="middle" fontSize="8" fontWeight="800" fill="#FCD34D" direction="ltr">
          TSA ({tsaCount}/2)
        </text>
        {/* Mini seated plates */}
        {incubatedPlates['tsa-10-1'] && (
          <circle cx={halfW * 0.34} cy={chamberH - 18} r="10" fill="url(#ce-tsa-agar)" stroke="#FDE68A" strokeWidth="1.2" />
        )}
        {incubatedPlates['tsa-10-2'] && (
          <circle cx={halfW * 0.66} cy={chamberH - 18} r="10" fill="url(#ce-tsa-agar)" stroke="#FDE68A" strokeWidth="1.2" />
        )}
      </g>

      {/* Chamber 2: 25 °C Yeast & Mold (ISO 16212 - SDA) */}
      <g transform={`translate(${14 + halfW}, 22)`}>
        <rect
          x="0"
          y="0"
          width={halfW}
          height={chamberH}
          rx="8"
          fill="#064E3B"
          fillOpacity="0.55"
          stroke={highlightFungi ? '#14B8A6' : '#0F766E'}
          strokeWidth={highlightFungi ? 2.4 : 1.3}
          strokeDasharray={highlightFungi ? '5 3' : undefined}
        />
        <text x={halfW / 2} y="15" textAnchor="middle" fontSize="10.5" fontWeight="900" fontFamily="monospace" fill="#A7F3D0" direction="ltr">
          25 °C · 3–5 d
        </text>
        <text x={halfW / 2} y="27" textAnchor="middle" fontSize="8" fontWeight="800" fill="#5EEAD4" direction="ltr">
          SDA ({sdaCount}/2)
        </text>
        {incubatedPlates['sda-10-1'] && (
          <circle cx={halfW * 0.34} cy={chamberH - 18} r="10" fill="url(#ce-sda-agar)" stroke="#A7F3D0" strokeWidth="1.2" />
        )}
        {incubatedPlates['sda-10-2'] && (
          <circle cx={halfW * 0.66} cy={chamberH - 18} r="10" fill="url(#ce-sda-agar)" stroke="#A7F3D0" strokeWidth="1.2" />
        )}
      </g>

      {/* Live Incubation Progress Bar */}
      <rect x="10" y={height - 11} width={width - 20} height="6" rx="3" fill="#334155" />
      <rect
        x="10"
        y={height - 11}
        width={((width - 20) * incubationPct) / 100}
        height="6"
        rx="3"
        fill={incubationDone ? '#10B981' : '#38BDF8'}
      />
    </g>
  );
}

// ============================================================================
// 10. COLONY RENDERER FOR DARK-FIELD COLONY COUNTER
// ============================================================================
export function CosmColonySvg({
  colonies,
  dishRadius,
  markedIds,
  onToggleColony,
  interactive,
}: {
  colonies: CosmColonyMarker[];
  dishRadius: number;
  markedIds?: Set<string>;
  onToggleColony?: (id: string) => void;
  interactive?: boolean;
}) {
  return (
    <g>
      {colonies.map((c) => {
        const cx = c.nx * dishRadius;
        const cy = c.ny * dishRadius;
        const marked = markedIds?.has(c.id) ?? false;
        const r = c.radiusPx * (dishRadius / 110);

        return (
          <g
            key={c.id}
            transform={`translate(${cx}, ${cy})`}
            onClick={interactive && onToggleColony ? () => onToggleColony(c.id) : undefined}
            style={{ cursor: interactive ? 'pointer' : 'default' }}
          >
            {c.morphology === 'mold-fuzzy' ? (
              <g>
                {/* Filamentous fuzzy mycelial halo */}
                <circle r={r * 1.35} fill="#E2E8F0" fillOpacity="0.42" />
                <circle r={r * 1.05} fill="#F8FAFC" fillOpacity="0.72" stroke="#CBD5E1" strokeWidth="0.7" strokeDasharray="2 1.5" />
                <circle r={r * 0.45} fill="#475569" fillOpacity="0.88" />
              </g>
            ) : c.morphology === 'yeast-opaque' ? (
              <g>
                <circle r={r} fill="#FEFCE8" stroke="#EAB308" strokeWidth="0.8" />
                <circle cx={-r * 0.25} cy={-r * 0.25} r={r * 0.3} fill="#FFFFFF" opacity="0.9" />
              </g>
            ) : (
              <g>
                {/* Glossy cream bacterial colony */}
                <circle r={r} fill="#FFFBEB" stroke="#F59E0B" strokeWidth="0.75" />
                <circle cx={-r * 0.28} cy={-r * 0.28} r={r * 0.32} fill="#FFFFFF" opacity="0.85" />
              </g>
            )}

            {/* Marked counter ring */}
            {marked && (
              <circle
                r={Math.max(r + 3, 6)}
                fill="none"
                stroke="#38BDF8"
                strokeWidth="1.8"
              />
            )}
          </g>
        );
      })}
    </g>
  );
}

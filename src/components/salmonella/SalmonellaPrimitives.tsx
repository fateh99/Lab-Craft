import React from 'react';
import {
  BPW_VOLUME_ML,
  BiochemicalConfirmationProfile,
  SalmonellaMatrixId,
} from '../../engine/salmonellaIsoEngine';
import { LocalizedText } from '../../types/lab';

export interface MatrixVisualSpec {
  id: SalmonellaMatrixId;
  containerKind: 'tray' | 'powder-jar' | 'egg-bottle';
  toolKind: 'forceps' | 'scoop' | 'pipette';
  toolLabel: LocalizedText;
  containerLabel: LocalizedText;
  homogenateColor: string;
  homogenateTop: string;
  homogenateDeep: string;
  debrisColor: string;
  sedimentColor: string;
  turbidityOpacity: number;
  swirlNote: LocalizedText | null;
}

export const MATRIX_VISUAL_SPECS: Record<SalmonellaMatrixId, MatrixVisualSpec> = {
  'raw-poultry': {
    id: 'raw-poultry',
    containerKind: 'tray',
    toolKind: 'forceps',
    toolLabel: { ar: 'ملقط معقّم', en: 'Sterile Forceps' },
    containerLabel: { ar: 'طبق دواجن نيئة', en: 'Raw Poultry Dish' },
    homogenateColor: '#eab4a5',
    homogenateTop: '#f8d7ce',
    homogenateDeep: '#c97a66',
    debrisColor: '#b95c48',
    sedimentColor: '#c97a66',
    turbidityOpacity: 0.86,
    swirlNote: null,
  },
  'milk-powder': {
    id: 'milk-powder',
    containerKind: 'powder-jar',
    toolKind: 'scoop',
    toolLabel: { ar: 'ملعقة مساحيق معقّمة', en: 'Sterile Powder Scoop' },
    containerLabel: { ar: 'مرطبان حليب مجفف', en: 'Milk Powder Jar' },
    homogenateColor: '#f3ebd0',
    homogenateTop: '#fffdf4',
    homogenateDeep: '#dfd0a5',
    debrisColor: '#ede1bc',
    sedimentColor: '#dfd2a9',
    turbidityOpacity: 0.94,
    swirlNote: {
      ar: 'حرّك الكيس بلطف لإذابة المسحوق دون رغوة مفرطة أو كتل جافة عائمة',
      en: 'Swirl gently to dissolve powder without excessive foaming or floating dry clumps',
    },
  },
  'egg-product': {
    id: 'egg-product',
    containerKind: 'egg-bottle',
    toolKind: 'pipette',
    toolLabel: { ar: 'ماصة نقل معقّمة', en: 'Sterile Transfer Pipette' },
    containerLabel: { ar: 'عبوة بيض سائل', en: 'Liquid Egg Bottle' },
    homogenateColor: '#f2ca46',
    homogenateTop: '#fef08a',
    homogenateDeep: '#ca8a04',
    debrisColor: '#eab308',
    sedimentColor: '#b45309',
    turbidityOpacity: 0.88,
    swirlNote: null,
  },
};

export function SalmonellaSvgDefs() {
  return (
    <defs>
      <linearGradient id="salp-steel" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#cbd5e1" />
        <stop offset="28%" stopColor="#f1f5f9" />
        <stop offset="62%" stopColor="#94a3b8" />
        <stop offset="100%" stopColor="#64748b" />
      </linearGradient>
      <linearGradient id="salp-abs-body" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#f8fafc" />
        <stop offset="55%" stopColor="#e2e8f0" />
        <stop offset="100%" stopColor="#cbd5e1" />
      </linearGradient>
      <linearGradient id="salp-bezel" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#334155" />
        <stop offset="100%" stopColor="#0f172a" />
      </linearGradient>
      <linearGradient id="salp-glass" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#cbd5e1" stopOpacity="0.65" />
        <stop offset="22%" stopColor="#ffffff" stopOpacity="0.88" />
        <stop offset="65%" stopColor="#e2e8f0" stopOpacity="0.28" />
        <stop offset="88%" stopColor="#94a3b8" stopOpacity="0.45" />
        <stop offset="100%" stopColor="#64748b" stopOpacity="0.65" />
      </linearGradient>
      <linearGradient id="salp-bag-poly" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.88" />
        <stop offset="30%" stopColor="#f8fafc" stopOpacity="0.56" />
        <stop offset="80%" stopColor="#e2e8f0" stopOpacity="0.7" />
        <stop offset="100%" stopColor="#cbd5e1" stopOpacity="0.86" />
      </linearGradient>
      <linearGradient id="salp-rvs-broth" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#0284c7" stopOpacity="0.92" />
        <stop offset="55%" stopColor="#1d4ed8" stopOpacity="0.95" />
        <stop offset="100%" stopColor="#1e3a8a" stopOpacity="0.98" />
      </linearGradient>
      <linearGradient id="salp-mkttn-broth" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#d9e59c" stopOpacity="0.92" />
        <stop offset="55%" stopColor="#a3b859" stopOpacity="0.9" />
        <stop offset="100%" stopColor="#758a34" stopOpacity="0.96" />
      </linearGradient>
      <linearGradient id="salp-bench-top" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#e2e8f0" />
        <stop offset="100%" stopColor="#cbd5e1" />
      </linearGradient>
      <filter id="salp-shadow" x="-20%" y="-20%" width="140%" height="145%">
        <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#0f172a" floodOpacity="0.16" />
      </filter>
      <filter id="salp-shadow-sm" x="-18%" y="-18%" width="136%" height="140%">
        <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#0f172a" floodOpacity="0.14" />
      </filter>
      <filter id="salp-glow-amber" x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="2.2" result="b" />
        <feMerge>
          <feMergeNode in="b" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
  );
}

/**
 * Brand-neutral Top-Loading Precision Balance (0.1 g)
 * Labeled "ميزان مخبري علوي (0.1 g)".
 */
export function PrecisionBalanceSVG({
  x,
  y,
  scale = 1,
  readout,
  isAr,
  highlightDrop,
  highlightTare,
  weightConfirmed,
  stable = true,
  onTare,
}: {
  x: number;
  y: number;
  scale?: number;
  readout: string;
  isAr: boolean;
  highlightDrop: boolean;
  highlightTare: boolean;
  weightConfirmed: boolean;
  stable?: boolean;
  onTare: () => void;
}) {
  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale})`}
      filter="url(#salp-shadow)"
    >
      {/* Contact shadow */}
      <ellipse cx="0" cy="48" rx="74" ry="7" fill="#0f172a" opacity="0.16" />

      {/* Rubber feet */}
      <rect x="-58" y="40" width="14" height="7" rx="3" fill="#1e293b" />
      <rect x="44" y="40" width="14" height="7" rx="3" fill="#1e293b" />

      {/* Stainless pan riser */}
      <rect x="-15" y="-32" width="30" height="12" rx="2" fill="#64748b" />
      <rect x="-10" y="-32" width="20" height="12" fill="url(#salp-steel)" opacity="0.55" />

      {/* Brushed stainless weighing pan */}
      <rect
        x="-54"
        y="-42"
        width="108"
        height="11"
        rx="5"
        fill="url(#salp-steel)"
        stroke="#475569"
        strokeWidth="1.4"
      />
      <line x1="-46" y1="-39" x2="46" y2="-39" stroke="#ffffff" strokeWidth="1.8" strokeOpacity="0.8" />

      {/* Drop target glow when waiting for BPW bag */}
      {highlightDrop && (
        <rect
          x="-50"
          y="-138"
          width="100"
          height="92"
          rx="12"
          fill="#e0f2fe"
          fillOpacity="0.48"
          stroke="#0284c7"
          strokeWidth="2.4"
          strokeDasharray="6 4"
        />
      )}

      {/* Sloped ABS main body */}
      <path
        d="M -60 -20 L 60 -20 L 72 40 Q 72 44 66 44 L -66 44 Q -72 44 -72 40 Z"
        fill="url(#salp-abs-body)"
        stroke="#64748b"
        strokeWidth="1.7"
      />
      {/* Top deck bevel */}
      <path
        d="M -59 -18 L 59 -18 L 62 -10 L -62 -10 Z"
        fill="#ffffff"
        opacity="0.7"
      />
      {/* Dark front console strip */}
      <rect x="-60" y="-4" width="120" height="38" rx="7" fill="url(#salp-bezel)" />

      {/* Dark backlit LCD */}
      <rect x="-54" y="1" width="70" height="28" rx="4" fill="#09131f" stroke="#334155" strokeWidth="1.2" />
      <text
        x="-19"
        y="20"
        textAnchor="middle"
        fill={weightConfirmed ? '#34d399' : '#38bdf8'}
        fontSize="14.5"
        fontWeight="900"
        fontFamily="ui-monospace, monospace"
        direction="ltr"
        unicodeBidi="isolate"
      >
        {readout}
      </text>
      {/* Green STABLE LED */}
      <circle
        cx="-46"
        cy="8"
        r="2.8"
        fill={stable ? '#22c55e' : '#f59e0b'}
      />
      <text
        x="-39"
        y="10"
        fill="#94a3b8"
        fontSize="6.5"
        fontWeight="800"
        direction="ltr"
      >
        {stable ? 'STAB' : 'MEAS'}
      </text>

      {/* Tactile hardware TARE button */}
      <g
        onClick={(e) => {
          e.stopPropagation();
          onTare();
        }}
        data-testid="salmonella-tare-btn"
        className="cursor-pointer"
      >
        <rect
          x="21"
          y="1"
          width="35"
          height="28"
          rx="5"
          fill={highlightTare ? '#0284c7' : '#334155'}
          stroke={highlightTare ? '#7dd3fc' : '#64748b'}
          strokeWidth={highlightTare ? '2' : '1.3'}
        />
        <text
          x="38.5"
          y="19"
          textAnchor="middle"
          fill={highlightTare ? '#ffffff' : '#e2e8f0'}
          fontSize="11.5"
          fontWeight="900"
          direction={isAr ? 'rtl' : 'ltr'}
        >
          {isAr ? 'تصفير' : 'TARE'}
        </text>
      </g>

      {/* Label underneath */}
      <text
        x="0"
        y="65"
        textAnchor="middle"
        fill="#0f172a"
        fontSize="12.5"
        fontWeight="800"
        direction={isAr ? 'rtl' : 'ltr'}
      >
        {isAr ? (
          <>
            ميزان مخبري علوي{' '}
            <tspan direction="ltr" unicodeBidi="isolate">(0.1 g)</tspan>
          </>
        ) : (
          'Top-Loading Balance (0.1 g)'
        )}
      </text>
    </g>
  );
}

/**
 * Sterile filter Stomacher bag showing active matrix homogenate, inner mesh filter, and animated particles.
 */
export function StomacherBagSVG({
  matrixId,
  sampleWeightGrams,
  homogenizePct,
  homogenized,
  bpwIncubated,
  pourFlash,
  isAr,
  showCaption,
}: {
  matrixId: SalmonellaMatrixId;
  sampleWeightGrams: number;
  homogenizePct: number;
  homogenized: boolean;
  bpwIncubated: boolean;
  pourFlash: boolean;
  isAr: boolean;
  showCaption: boolean;
}) {
  const spec = MATRIX_VISUAL_SPECS[matrixId];
  const mixFactor = Math.min(1, homogenizePct / 100);
  const liquidFill =
    sampleWeightGrams <= 0
      ? '#fef3c7'
      : homogenized || bpwIncubated
      ? spec.homogenateColor
      : mixFactor > 0.1
      ? spec.homogenateTop
      : '#fde68a';
  const liquidTop =
    sampleWeightGrams <= 0
      ? '#fffbeb'
      : homogenized || bpwIncubated
      ? spec.homogenateTop
      : '#fef9c3';

  return (
    <g filter="url(#salp-shadow)">
      <rect x="-46" y="-58" width="92" height="120" fill="transparent" />
      {/* Outer sterile poly bag */}
      <path
        d="M -35 -48 L 35 -48 L 38 44 Q 38 51 30 51 L -30 51 Q -38 51 -38 44 Z"
        fill="url(#salp-bag-poly)"
        stroke={homogenized ? '#059669' : '#0284c7'}
        strokeWidth="2.1"
      />
      {/* Top wire closure collar */}
      <rect x="-37" y="-53" width="74" height="9" rx="3" fill={homogenized ? '#059669' : '#0284c7'} />
      <line x1="-28" y1="-49" x2="28" y2="-49" stroke="#ffffff" strokeWidth="1.4" strokeOpacity="0.55" />

      {/* Internal lateral mesh filter seam */}
      <line
        x1="15"
        y1="-42"
        x2="15"
        y2="47"
        stroke="#94a3b8"
        strokeWidth="1.2"
        strokeDasharray="3 3"
        opacity="0.7"
      />

      {/* 225 mL BPW + matrix-tinted homogenate */}
      <path
        d="M -33 -6 L 33 -6 L 35 43 Q 35 48 28 48 L -28 48 Q -35 48 -35 43 Z"
        fill={liquidFill}
        fillOpacity={bpwIncubated ? 0.94 : spec.turbidityOpacity}
      />
      <ellipse cx="0" cy="-6" rx="33" ry="4.8" fill={liquidTop} fillOpacity="0.92" />

      {/* Suspended matrix particles / chunks */}
      {sampleWeightGrams > 0 && (
        <g>
          {Array.from({ length: Math.min(10, Math.ceil(sampleWeightGrams / 2.5)) }).map(
            (_, idx) => {
              const cx = -21 + (idx % 5) * 9.5;
              const cy = homogenized
                ? 8 + Math.floor(idx / 5) * 18
                : 24 + (idx % 2) * 10;
              if (spec.toolKind === 'forceps') {
                return (
                  <rect
                    key={idx}
                    x={cx - 4}
                    y={cy - 3}
                    width={homogenized ? 4 : 8.5}
                    height={homogenized ? 3 : 6}
                    rx="2.5"
                    fill={spec.debrisColor}
                    opacity={homogenized ? 0.38 : 0.9}
                  />
                );
              }
              return (
                <circle
                  key={idx}
                  cx={cx}
                  cy={cy}
                  r={homogenized ? 2.2 : spec.toolKind === 'scoop' ? 3.5 : 3.2}
                  fill={spec.debrisColor}
                  opacity={homogenized ? 0.42 : 0.88}
                />
              );
            }
          )}
        </g>
      )}

      {/* Subtle milk-powder floating swirl note indicator / settled clumps before blending */}
      {matrixId === 'milk-powder' && sampleWeightGrams > 0 && !homogenized && (
        <ellipse cx="-2" cy="-5" rx="18" ry="3" fill="#fffdf4" opacity="0.88" />
      )}

      {/* Falling dispense flash */}
      {pourFlash && (
        <g>
          {spec.toolKind === 'pipette' ? (
            <line
              x1="0"
              y1="-44"
              x2="0"
              y2="-6"
              stroke={spec.homogenateColor}
              strokeWidth="4.2"
              strokeLinecap="round"
            />
          ) : (
            <>
              <circle cx="-4" cy="-35" r="3.4" fill={spec.debrisColor} />
              <circle cx="3" cy="-24" r="3.6" fill={spec.homogenateColor} stroke={spec.debrisColor} strokeWidth="0.6" />
              <circle cx="-1" cy="-13" r="3" fill={spec.debrisColor} />
            </>
          )}
        </g>
      )}

      {/* Settled micro-sediment once incubated */}
      {bpwIncubated && (
        <path
          d="M -28 42 Q 0 39 28 42 L 28 47 Q 28 48 22 48 L -22 48 Q -28 48 -28 47 Z"
          fill={spec.sedimentColor}
          opacity="0.58"
        />
      )}

      {/* Poly specular reflection */}
      <line x1="-24" y1="-36" x2="-24" y2="38" stroke="#ffffff" strokeWidth="3.2" strokeOpacity="0.72" />

      {/* Volume label badge */}
      <rect x="-30" y="13" width="60" height="16" rx="4" fill="#ffffff" fillOpacity="0.82" />
      <text
        x="0"
        y="25"
        textAnchor="middle"
        fill="#0f172a"
        fontSize="10.5"
        fontWeight="900"
        direction="ltr"
        unicodeBidi="isolate"
      >
        {BPW_VOLUME_ML} mL BPW
      </text>

      {showCaption && (
        <text
          x="0"
          y="71"
          textAnchor="middle"
          fill="#0369a1"
          fontSize="12.5"
          fontWeight="800"
          direction={isAr ? 'rtl' : 'ltr'}
        >
          {isAr ? (
            <>
              كيس <tspan direction="ltr" unicodeBidi="isolate">BPW</tspan> المعقّم
            </>
          ) : (
            '225 mL BPW Bag'
          )}
        </text>
      )}
    </g>
  );
}

/**
 * Brand-neutral Stomacher Paddle Blender ("المجانس المجدافي")
 */
export function StomacherBlenderSVG({
  x,
  y,
  width,
  height,
  homogenizePct,
  homogenized,
  paddlesMoving,
  highlight,
  isAr,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  homogenizePct: number;
  homogenized: boolean;
  paddlesMoving: boolean;
  highlight: boolean;
  isAr: boolean;
}) {
  const cx = x + width / 2;
  return (
    <g data-testid="salmonella-homogenizer" filter="url(#salp-shadow)">
      {/* Contact shadow */}
      <ellipse cx={cx} cy={y + height + 5} rx={width * 0.46} ry="6" fill="#0f172a" opacity="0.14" />

      {/* Rubber feet */}
      <rect x={x + 12} y={y + height - 3} width="14" height="6" rx="2.5" fill="#1e293b" />
      <rect x={x + width - 26} y={y + height - 3} width="14" height="6" rx="2.5" fill="#1e293b" />

      {/* Chassis */}
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx="14"
        fill="url(#salp-abs-body)"
        stroke={highlight ? '#0284c7' : '#64748b'}
        strokeWidth={highlight ? 2.6 : 1.7}
        strokeDasharray={highlight ? '7 4' : 'none'}
      />

      {/* Top digital control bezel */}
      <rect x={x + 8} y={y + 8} width={width - 16} height="34" rx="7" fill="url(#salp-bezel)" />
      <text
        x={cx}
        y={y + 23}
        textAnchor="middle"
        fill={homogenized ? '#34d399' : '#fbbf24'}
        fontSize="11.5"
        fontWeight="900"
        fontFamily="ui-monospace, monospace"
        direction="ltr"
        unicodeBidi="isolate"
      >
        {homogenized ? '60 s • OK' : '60 s • 230 rpm'}
      </text>
      {/* Progress bar inside bezel */}
      <rect x={x + 14} y={y + 30} width={width - 28} height="6" rx="3" fill="#1e293b" />
      <rect
        x={x + 14}
        y={y + 30}
        width={((width - 28) * Math.max(0, Math.min(100, homogenizePct))) / 100}
        height="6"
        rx="3"
        fill={homogenized ? '#10b981' : '#38bdf8'}
      />

      {/* Hinged door frame */}
      <rect
        x={x + 8}
        y={y + 48}
        width={width - 16}
        height={height - 62}
        rx="10"
        fill="#cbd5e1"
        stroke="#64748b"
        strokeWidth="1.4"
      />
      {/* Recessed paddle viewing window */}
      <rect
        x={x + 14}
        y={y + 56}
        width={width - 28}
        height={height - 92}
        rx="7"
        fill="#1e293b"
        stroke="#475569"
        strokeWidth="1.3"
      />

      {/* Twin oscillating stainless paddles */}
      <rect
        x={x + 18}
        y={y + 66 + (paddlesMoving ? -6 : 0)}
        width={(width - 42) / 2}
        height={height - 114}
        rx="5"
        fill="url(#salp-steel)"
        stroke="#64748b"
      />
      <rect
        x={cx + 3}
        y={y + 66 + (paddlesMoving ? 6 : 0)}
        width={(width - 42) / 2}
        height={height - 114}
        rx="5"
        fill="url(#salp-steel)"
        stroke="#64748b"
      />
      {/* Glass sheen on window */}
      <line
        x1={x + 20}
        y1={y + 62}
        x2={x + 20}
        y2={y + height - 42}
        stroke="#ffffff"
        strokeWidth="2.2"
        strokeOpacity="0.22"
      />

      {/* Latch lever */}
      <rect x={cx - 18} y={y + height - 30} width="36" height="8" rx="4" fill="#334155" />
      <rect x={cx - 10} y={y + height - 28} width="20" height="4" rx="2" fill="#94a3b8" />

      {/* Live Arabic/EN status pill inside chassis bottom */}
      <text
        x={cx}
        y={y + height + 19}
        textAnchor="middle"
        fill="#0f172a"
        fontSize="12.5"
        fontWeight="800"
        direction={isAr ? 'rtl' : 'ltr'}
      >
        {isAr ? 'المجانس المجدافي' : 'Stomacher Blender'}
      </text>
      <text
        x={cx}
        y={y + height + 34}
        textAnchor="middle"
        fill={homogenized ? '#059669' : '#475569'}
        fontSize="11.5"
        fontWeight="800"
        direction={isAr ? 'rtl' : 'ltr'}
      >
        {isAr ? `تجانس ${homogenizePct}%` : `Blend ${homogenizePct}%`}
      </text>
    </g>
  );
}

/**
 * Shared Realistic Brand-Neutral Benchtop Incubator
 * Used across Scene 1 (37.0 °C BPW), Scene 2 (41.5 °C RVS & 37.0 °C MKTTn), and Scene 3 (37.0 °C XLD).
 */
export function BenchIncubatorSVG({
  x,
  y,
  width,
  height,
  tempLabel,
  durationLabel,
  accentColor,
  ledColor,
  activeHeat,
  highlight,
  statusText,
  titleText,
  testId,
  isAr,
  children,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  tempLabel: string;
  durationLabel: string;
  accentColor: string;
  ledColor: string;
  activeHeat: boolean;
  highlight: boolean;
  statusText?: string;
  titleText?: string;
  testId?: string;
  isAr: boolean;
  children?: React.ReactNode;
}) {
  const cx = x + width / 2;
  const compact = width < 105;
  return (
    <g data-testid={testId} filter="url(#salp-shadow)">
      {/* Contact shadow */}
      <ellipse cx={cx} cy={y + height + 5} rx={width * 0.47} ry="6" fill="#0f172a" opacity="0.16" />

      {/* Rubber feet */}
      <rect x={x + 10} y={y + height - 3} width="13" height="6" rx="2.5" fill="#1e293b" />
      <rect x={x + width - 23} y={y + height - 3} width="13" height="6" rx="2.5" fill="#1e293b" />

      {/* Outer cabinet */}
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx="12"
        fill="url(#salp-abs-body)"
        stroke={highlight ? accentColor : '#64748b'}
        strokeWidth={highlight ? 2.6 : 1.7}
        strokeDasharray={highlight ? '7 4' : 'none'}
      />

      {/* Side trim bar */}
      <rect x={x + 3} y={y + 44} width="4" height={height - 62} rx="2" fill={accentColor} opacity="0.72" />

      {/* PID LED Controller Bezel */}
      <rect x={x + 7} y={y + 7} width={width - 14} height="34" rx="6" fill="url(#salp-bezel)" />
      <text
        x={compact ? cx - 6 : cx - 10}
        y={y + 23}
        textAnchor="middle"
        fill={ledColor}
        fontSize={compact ? 11.5 : 13.5}
        fontWeight="900"
        fontFamily="ui-monospace, monospace"
        direction="ltr"
        unicodeBidi="isolate"
      >
        {tempLabel}
      </text>
      <text
        x={cx}
        y={y + 36}
        textAnchor="middle"
        fill="#cbd5e1"
        fontSize={compact ? 9 : 10}
        fontWeight="700"
        fontFamily="ui-monospace, monospace"
        direction="ltr"
        unicodeBidi="isolate"
      >
        {statusText ?? durationLabel}
      </text>
      {/* Glowing warm-amber HEAT LED */}
      <circle
        cx={x + width - 16}
        cy={y + 18}
        r="3.2"
        fill={activeHeat ? '#f59e0b' : '#475569'}
        filter={activeHeat ? 'url(#salp-glow-amber)' : undefined}
      />

      {/* Brushed door bezel */}
      <rect
        x={x + 8}
        y={y + 47}
        width={width - 16}
        height={height - 67}
        rx="8"
        fill="#cbd5e1"
        stroke="#64748b"
        strokeWidth="1.2"
      />

      {/* Recessed viewing glass chamber */}
      <rect
        x={x + 14}
        y={y + 53}
        width={width - 28}
        height={height - 79}
        rx="6"
        fill={activeHeat ? '#334155' : '#1e293b'}
        stroke="#475569"
        strokeWidth="1.2"
      />
      {activeHeat && (
        <rect
          x={x + 15}
          y={y + 54}
          width={width - 30}
          height={height - 81}
          rx="5"
          fill="#f59e0b"
          opacity="0.16"
        />
      )}

      {/* Inner wire shelves */}
      <line
        x1={x + 17}
        y1={y + 53 + (height - 79) * 0.44}
        x2={x + width - 17}
        y2={y + 53 + (height - 79) * 0.44}
        stroke="#94a3b8"
        strokeWidth="1.4"
        strokeOpacity="0.6"
      />
      <line
        x1={x + 17}
        y1={y + 53 + (height - 79) * 0.8}
        x2={x + width - 17}
        y2={y + 53 + (height - 79) * 0.8}
        stroke="#94a3b8"
        strokeWidth="1.4"
        strokeOpacity="0.65"
      />

      {/* Inside chamber contents slot */}
      {children}

      {/* Glass diagonal reflection */}
      <path
        d={`M ${x + 18} ${y + 59} L ${x + 30} ${y + 59} L ${x + 18} ${y + 92} Z`}
        fill="#ffffff"
        opacity="0.14"
      />

      {/* Side vertical handle */}
      <rect
        x={x + width - 12}
        y={y + 68}
        width="4.5"
        height={Math.max(24, height - 110)}
        rx="2.2"
        fill="#475569"
      />

      {/* Bottom ventilation louvers */}
      {[0, 1, 2].map((i) => (
        <line
          key={i}
          x1={x + 16}
          y1={y + height - 14 + i * 3.8}
          x2={x + width - 16}
          y2={y + height - 14 + i * 3.8}
          stroke="#64748b"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      ))}

      {/* Optional cabinet caption */}
      {titleText && (
        <text
          x={cx}
          y={y + height + 19}
          textAnchor="middle"
          fill="#0f172a"
          fontSize="12"
          fontWeight="800"
          direction={isAr ? 'rtl' : 'ltr'}
        >
          {titleText}
        </text>
      )}
    </g>
  );
}

/**
 * Tailored container per matrix in Scene 1 tray:
 * - milk-powder: screw-cap sterile sample jar filled with cream-white fine powder texture
 * - raw-poultry: sterile sample dish / zip-bag holding pale-pink poultry chunks
 * - egg-product: clear liquid egg bottle holding golden-yellow viscous egg liquid
 */
export function MatrixSampleContainerSVG({
  x,
  y,
  matrixId,
  isAr,
}: {
  x: number;
  y: number;
  matrixId: SalmonellaMatrixId;
  isAr: boolean;
}) {
  const spec = MATRIX_VISUAL_SPECS[matrixId];
  return (
    <g transform={`translate(${x}, ${y})`} filter="url(#salp-shadow-sm)">
      <ellipse cx="0" cy="40" rx="44" ry="5" fill="#0f172a" opacity="0.12" />

      {spec.containerKind === 'powder-jar' && (
        <g>
          {/* Wide-mouth sterile screw-cap powder jar */}
          <rect x="-38" y="-34" width="76" height="72" rx="12" fill="url(#salp-glass)" stroke="#64748b" strokeWidth="1.8" />
          {/* Fine cream-white powder */}
          <path d="M -34 -4 Q -12 -14 10 -6 Q 26 -10 34 -4 L 34 30 Q 34 35 28 35 L -28 35 Q -34 35 -34 30 Z" fill="#f7f2df" />
          {[-22, -11, 2, 14, 24, -16, -4, 9, 20, -9, 5].map((gx, i) => (
            <circle key={`${gx}-${i}`} cx={gx} cy={4 + (i % 3) * 9} r={i % 2 === 0 ? 1.8 : 1.3} fill="#d6c89d" opacity="0.85" />
          ))}
          {/* Threaded screw cap */}
          <rect x="-33" y="-45" width="66" height="13" rx="4" fill="#334155" stroke="#0f172a" strokeWidth="1.2" />
          {[-22, -12, -2, 8, 18].map((rx) => (
            <line key={rx} x1={rx} y1="-44" x2={rx} y2="-33" stroke="#64748b" strokeWidth="1.5" />
          ))}
          <line x1="-24" y1="-26" x2="-24" y2="28" stroke="#ffffff" strokeWidth="3" strokeOpacity="0.72" />
        </g>
      )}

      {spec.containerKind === 'tray' && (
        <g>
          {/* Sterile zip-dish with pale-pink poultry chunks */}
          <path d="M -44 6 L -38 35 Q -36 39 -30 39 L 30 39 Q 36 39 38 35 L 44 6 Z" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.8" />
          <ellipse cx="0" cy="6" rx="44" ry="12" fill="#f8fafc" stroke="#0284c7" strokeWidth="1.6" />
          {/* Textured poultry chunks */}
          <ellipse cx="-16" cy="4" rx="14" ry="9" transform="rotate(-12 -16 4)" fill="#f5b8a8" stroke="#c96a56" strokeWidth="1.1" />
          <ellipse cx="14" cy="6" rx="15" ry="9" transform="rotate(10 14 6)" fill="#f2a896" stroke="#c96a56" strokeWidth="1.1" />
          <ellipse cx="0" cy="-3" rx="12" ry="8" fill="#f8cfc4" stroke="#c96a56" strokeWidth="1.1" />
          {/* Muscle fiber highlights */}
          <line x1="-22" y1="2" x2="-12" y2="5" stroke="#ffe4dd" strokeWidth="1.6" />
          <line x1="8" y1="5" x2="20" y2="7" stroke="#ffe4dd" strokeWidth="1.6" />
          <line x1="-6" y1="-4" x2="5" y2="-2" stroke="#ffe4dd" strokeWidth="1.6" />
        </g>
      )}

      {spec.containerKind === 'egg-bottle' && (
        <g>
          {/* Clear viscous liquid egg bottle */}
          <path d="M -15 -42 L 15 -42 L 15 -26 Q 35 -18 35 0 L 35 30 Q 35 37 28 37 L -28 37 Q -35 37 -35 30 L -35 0 Q -35 -18 -15 -26 Z" fill="url(#salp-glass)" stroke="#64748b" strokeWidth="1.8" />
          {/* Golden-yellow liquid egg */}
          <path d="M -33 -2 Q 0 -7 33 -2 L 33 29 Q 33 35 27 35 L -27 35 Q -33 35 -33 29 Z" fill="#facc15" fillOpacity="0.92" />
          <ellipse cx="0" cy="-2" rx="33" ry="4.5" fill="#fef08a" />
          {/* Screw cap */}
          <rect x="-17" y="-50" width="34" height="10" rx="3" fill="#ca8a04" stroke="#854d0e" strokeWidth="1.2" />
          {/* Label band */}
          <rect x="-26" y="10" width="52" height="16" rx="4" fill="#fffbeb" fillOpacity="0.9" stroke="#d97706" strokeWidth="0.9" />
          <text x="0" y="21.5" textAnchor="middle" fill="#854d0e" fontSize="9.5" fontWeight="900" direction="ltr">
            EGG • 25 g
          </text>
          <line x1="-22" y1="-12" x2="-22" y2="28" stroke="#ffffff" strokeWidth="2.8" strokeOpacity="0.65" />
        </g>
      )}

      <text x="0" y="57" textAnchor="middle" fill="#0f172a" fontSize="12.5" fontWeight="800">
        {isAr ? spec.containerLabel.ar : spec.containerLabel.en}
      </text>
    </g>
  );
}

/**
 * Tailored sterile sampling tool per matrix:
 * - milk-powder: stainless/plastic powder scoop holding heaped powder mound
 * - raw-poultry: sterile forceps/tongs visibly gripping poultry chunk
 * - egg-product: graduated sterile transfer pipette holding golden liquid egg
 */
export function MatrixSamplingToolSVG({
  matrixId,
  tilted,
  isAr,
  showBadge = true,
  isDragging = false,
}: {
  matrixId: SalmonellaMatrixId;
  tilted: boolean;
  isAr: boolean;
  showBadge?: boolean;
  isDragging?: boolean;
}) {
  const spec = MATRIX_VISUAL_SPECS[matrixId];
  const rot = tilted ? -38 : 0;

  return (
    <g transform={`rotate(${rot})`} filter="url(#salp-shadow-sm)">
      {/* Generous pointer hit target */}
      <rect x="-42" y="-42" width="96" height="86" fill="transparent" />

      {spec.toolKind === 'scoop' && (
        <g>
          {/* Ergonomic handle */}
          <rect x="-2" y="-6" width="46" height="12" rx="6" fill="#0284c7" stroke="#0369a1" strokeWidth="1.4" />
          <line x1="6" y1="-2" x2="36" y2="-2" stroke="#7dd3fc" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
          {/* Angled scoop bowl */}
          <path d="M -32 -11 L -2 -11 L -2 12 Q -18 20 -32 7 Z" fill="url(#salp-steel)" stroke="#475569" strokeWidth="1.5" />
          {/* Heaped fine milk powder mound */}
          <path d="M -29 -10 Q -16 -24 -4 -10 Z" fill="#fffdf4" stroke="#d6c89d" strokeWidth="1.1" />
          <circle cx="-18" cy="-14" r="1.4" fill="#e5d9b5" />
          <circle cx="-11" cy="-13" r="1.2" fill="#e5d9b5" />
        </g>
      )}

      {spec.toolKind === 'forceps' && (
        <g>
          {/* Sterile stainless forceps / tongs */}
          <path d="M 40 -4 Q 10 -8 -24 -11" fill="none" stroke="#64748b" strokeWidth="4.2" strokeLinecap="round" />
          <path d="M 40 4 Q 10 8 -24 11" fill="none" stroke="#94a3b8" strokeWidth="4.2" strokeLinecap="round" />
          <circle cx="40" cy="0" r="5" fill="#0284c7" stroke="#0369a1" strokeWidth="1.2" />
          {/* Serrated tips */}
          <line x1="-24" y1="-11" x2="-30" y2="-8" stroke="#334155" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="-24" y1="11" x2="-30" y2="8" stroke="#334155" strokeWidth="3.5" strokeLinecap="round" />
          {/* Gripped pale-pink poultry chunk */}
          <ellipse cx="-26" cy="0" rx="11" ry="8.5" fill="#f5b8a8" stroke="#c96a56" strokeWidth="1.3" />
          <line x1="-32" y1="-2" x2="-21" y2="2" stroke="#ffe4dd" strokeWidth="1.5" />
        </g>
      )}

      {spec.toolKind === 'pipette' && (
        <g>
          {/* Squeeze bulb */}
          <ellipse cx="32" cy="0" rx="13" ry="10" fill="#0284c7" stroke="#0369a1" strokeWidth="1.4" />
          {/* Graduated sterile transfer pipette shaft */}
          <rect x="-18" y="-5.5" width="40" height="11" rx="3" fill="url(#salp-glass)" stroke="#475569" strokeWidth="1.4" />
          <polygon points="-18,-4 -36,-1.6 -36,1.6 -18,4" fill="#fef08a" stroke="#ca8a04" strokeWidth="1" />
          {/* Golden egg liquid fill inside shaft */}
          <rect x="-16" y="-3.5" width="28" height="7" rx="1.5" fill="#facc15" />
          {/* Graduation marks */}
          {[-10, -2, 6, 14].map((gx) => (
            <line key={gx} x1={gx} y1="-5.5" x2={gx} y2="-1" stroke="#334155" strokeWidth="1" />
          ))}
        </g>
      )}

      {/* Label & side +5.0 g badge (kept clear of Ghost Hand anchor!) */}
      {showBadge && !isDragging && (
        <g transform={`rotate(${-rot})`}>
          <rect x="-42" y="21" width="90" height="20" rx="6" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.1" />
          <text x="3" y="34.5" textAnchor="middle" fill="#0369a1" fontSize="11.5" fontWeight="900">
            {isAr ? spec.toolLabel.ar : spec.toolLabel.en}
          </text>
          <rect x="26" y="-33" width="46" height="19" rx="6" fill="#0f172a" />
          <text x="49" y="-20" textAnchor="middle" fill="#38bdf8" fontSize="10.5" fontWeight="900" direction="ltr" unicodeBidi="isolate">
            +5.0 g
          </text>
        </g>
      )}
    </g>
  );
}

/**
 * Coherent Incubated BPW (18h) borosilicate Erlenmeyer flask matching active matrix color & turbidity!
 */
export function IncubatedBpwFlaskSVG({
  x,
  y,
  matrixId,
  isAr,
  highlight,
}: {
  x: number;
  y: number;
  matrixId: SalmonellaMatrixId;
  isAr: boolean;
  highlight: boolean;
}) {
  const spec = MATRIX_VISUAL_SPECS[matrixId];
  return (
    <g transform={`translate(${x}, ${y})`} data-testid="selective-bpw-source" filter="url(#salp-shadow)">
      <ellipse cx="0" cy="49" rx="34" ry="5" fill="#0f172a" opacity="0.14" />

      {highlight && (
        <circle cx="0" cy="-2" r="46" fill="#fef3c7" fillOpacity="0.32" stroke="#d97706" strokeWidth="2.2" strokeDasharray="6 4" />
      )}

      {/* Borosilicate flask glass body */}
      <path
        d="M -13 -54 L 13 -54 L 13 -28 L 32 38 Q 33 48 24 48 L -24 48 Q -33 48 -32 38 L -13 -28 Z"
        fill="url(#salp-glass)"
        stroke="#475569"
        strokeWidth="1.9"
      />

      {/* Turbid incubated broth matching active matrix */}
      <path
        d="M -20 4 L 20 4 L 30 37 Q 31 45 23 45 L -23 45 Q -31 45 -30 37 Z"
        fill={spec.homogenateColor}
        fillOpacity={spec.turbidityOpacity}
      />
      <ellipse cx="0" cy="4" rx="20" ry="3.8" fill={spec.homogenateTop} fillOpacity="0.92" />
      {/* Slight settled sediment after 18 h incubation */}
      <path
        d="M -25 39 Q 0 36 25 39 L 25 43 Q 25 45 19 45 L -19 45 Q -25 45 -25 43 Z"
        fill={spec.sedimentColor}
        opacity="0.6"
      />
      {/* Suspended turbidity specks */}
      {[-12, -2, 10, -7, 5].map((sx, i) => (
        <circle key={sx} cx={sx} cy={17 + (i % 2) * 11} r="1.9" fill={spec.debrisColor} opacity="0.45" />
      ))}

      {/* Graduation ticks */}
      {[12, 24, 36].map((gy) => (
        <line key={gy} x1="12" y1={gy} x2="20" y2={gy} stroke="#334155" strokeWidth="1.1" opacity="0.55" />
      ))}

      {/* Specular highlight */}
      <line x1="-15" y1="-22" x2="-23" y2="36" stroke="#ffffff" strokeWidth="3" strokeOpacity="0.72" />

      {/* Foil / breathable sterile screw cap */}
      <rect x="-16" y="-62" width="32" height="10" rx="3" fill="#0284c7" stroke="#0369a1" strokeWidth="1.2" />

      <text x="0" y="69" textAnchor="middle" fill="#0f172a" fontSize="12" fontWeight="900" direction="ltr" unicodeBidi="isolate">
        BPW (18 h)
      </text>
      <text x="0" y="84" textAnchor="middle" fill="#475569" fontSize="11.5" fontWeight="700">
        {isAr ? 'مصدر اللقاح' : 'Inoculum'}
      </text>
    </g>
  );
}

/**
 * Realistic Screw-Cap Selective Broth Tube (RVS peacock/cobalt blue OR MKTTn olive green w/ CaCO3 precipitate).
 */
export function SelectiveBrothTubeSVG({
  kind,
  inoculated,
  mixPct,
  sloshAngle = 0,
  inIncubator,
  isAr,
}: {
  kind: 'rvs' | 'mkttn';
  inoculated: boolean;
  mixPct: number;
  sloshAngle?: number;
  inIncubator: boolean;
  isAr: boolean;
}) {
  const isRvs = kind === 'rvs';
  const strokeColor = isRvs ? '#1d4ed8' : '#4d7c0f';
  const capColor = isRvs ? '#1e40af' : '#3f6212';
  const sedimentOpacity = Math.max(0.14, 1 - (mixPct / 100) * 0.84);

  return (
    <g filter="url(#salp-shadow-sm)">
      <rect x="-28" y="-68" width="56" height="148" fill="transparent" />

      {/* Screw cap (closed once inoculated, tilted off while waiting for transfer) */}
      {inoculated ? (
        <rect x="-16.5" y="-62" width="33" height="13" rx="4" fill={capColor} stroke="#0f172a" strokeWidth="1" />
      ) : (
        <g transform="translate(14, -58) rotate(24)">
          <rect x="-12" y="-10" width="24" height="10" rx="3" fill={capColor} opacity="0.88" />
        </g>
      )}

      {/* Glass tube body */}
      <rect
        x="-15"
        y="-49"
        width="30"
        height="99"
        rx="14"
        fill="url(#salp-glass)"
        stroke={strokeColor}
        strokeWidth="1.9"
      />

      {/* Broth liquid with subtle slosh rotation */}
      <g transform={`rotate(${sloshAngle * 0.25} 0 18)`}>
        <rect
          x="-13"
          y="-7"
          width="26"
          height="55"
          rx="11"
          fill={isRvs ? 'url(#salp-rvs-broth)' : 'url(#salp-mkttn-broth)'}
        />
        <ellipse
          cx="0"
          cy="-7"
          rx="12.6"
          ry="3.2"
          fill={isRvs ? '#7dd3fc' : '#ecfccb'}
        />

        {/* MKTTn white CaCO3 precipitate resuspends as mixPct increases */}
        {!isRvs && (
          <>
            <rect
              x="-13"
              y="-5"
              width="26"
              height="52"
              rx="10"
              fill="#ffffff"
              fillOpacity={(mixPct / 100) * 0.36}
            />
            <path
              d="M -12 34 Q 0 29 12 34 L 12 40 Q 12 48 0 48 Q -12 48 -12 40 Z"
              fill="#f8fafc"
              fillOpacity={sedimentOpacity}
            />
          </>
        )}
      </g>

      {/* Crisp tube label band */}
      <rect x="-13" y="4" width="26" height="15" rx="2.5" fill="#ffffff" fillOpacity="0.86" />
      <text
        x="0"
        y="15"
        textAnchor="middle"
        fill={isRvs ? '#1e3a8a' : '#365314'}
        fontSize="7.6"
        fontWeight="900"
        direction="ltr"
      >
        {isRvs ? 'RVS' : 'MKTTn'}
      </text>

      {/* Glass highlight */}
      <line x1="-9" y1="-39" x2="-9" y2="41" stroke="#ffffff" strokeWidth="2.4" strokeOpacity="0.78" />

      {!inIncubator && (
        <>
          <text
            x="0"
            y="69"
            textAnchor="middle"
            fill={isRvs ? '#1e3a8a' : '#365314'}
            fontSize="12.5"
            fontWeight="900"
            direction="ltr"
            unicodeBidi="isolate"
          >
            {isRvs ? 'RVS • 10 mL' : 'MKTTn • 10 mL'}
          </text>
          <text
            x="0"
            y="84"
            textAnchor="middle"
            fill={isRvs ? '#1d4ed8' : '#4d7c0f'}
            fontSize="11.5"
            fontWeight="800"
            direction={isAr && !isRvs && inoculated && mixPct < 100 ? 'rtl' : 'ltr'}
          >
            {isRvs ? (
              inoculated ? '0.1 mL ✓' : '0.1 mL'
            ) : mixPct >= 100 ? (
              'CaCO₃ ✓'
            ) : inoculated ? (
              isAr ? `رجّ ${mixPct}%` : `Swirl ${mixPct}%`
            ) : (
              '1.0 mL'
            )}
          </text>
        </>
      )}
    </g>
  );
}

/**
 * Upgraded Variable Micropipette with WIDE padded readout window (`100 µL` / `1000 µL` zero clipping!),
 * curved tip ejector, finger hook, and color-coded attached tip (yellow = 0.1 mL, blue = 1.0 mL).
 */
export function VariableMicropipetteSVG({
  volumeMl,
  tipAttached,
  loadedMl,
  isAr,
  isDragging,
}: {
  volumeMl: 0.1 | 1.0;
  tipAttached: boolean;
  loadedMl: 0 | 0.1 | 1.0;
  isAr: boolean;
  isDragging: boolean;
}) {
  const isSmall = volumeMl === 0.1;
  const accent = isSmall ? '#eab308' : '#2563eb';
  const accentStroke = isSmall ? '#a16207' : '#1d4ed8';
  const readoutText = isSmall ? '100 µL' : '1000 µL';

  return (
    <g filter="url(#salp-shadow)">
      <rect x="-34" y="-62" width="68" height="134" fill="transparent" />

      {/* Plunger cap */}
      <rect x="-10" y="-56" width="20" height="11" rx="4" fill={accent} stroke={accentStroke} strokeWidth="1.2" />
      <rect x="-4.5" y="-45" width="9" height="10" fill="url(#salp-steel)" />

      {/* Ergonomic finger hook */}
      <path d="M 14 -32 Q 25 -32 26 -24 L 22 -24 Q 21 -28 14 -28 Z" fill="#334155" />

      {/* Curved ejector button */}
      <rect x="-19" y="-34" width="6" height="18" rx="3" fill="#64748b" />

      {/* Wide ergonomic barrel so `100 µL` / `1000 µL` fits with generous breathing room */}
      <rect x="-18" y="-35" width="36" height="52" rx="8" fill="#f8fafc" stroke="#1e293b" strokeWidth="1.8" />
      {/* Grip band */}
      <rect x="-16" y="4" width="32" height="9" rx="3" fill={accent} opacity="0.22" />

      {/* Generous Padded Digital Readout Window */}
      <rect x="-15" y="-23" width="30" height="22" rx="4" fill="#0f172a" stroke="#334155" strokeWidth="1.1" />
      <text
        x="0"
        y="-8.5"
        textAnchor="middle"
        fill={isSmall ? '#fde047' : '#60a5fa'}
        fontSize={isSmall ? '8.6' : '7.4'}
        fontWeight="900"
        fontFamily="ui-monospace, monospace"
        direction="ltr"
        unicodeBidi="isolate"
      >
        {readoutText}
      </text>

      {/* Shaft cone */}
      <polygon points="-8,17 8,17 4.2,33 -4.2,33" fill="url(#salp-steel)" stroke="#475569" strokeWidth="1.1" />

      {/* Attached Color-Coded Sterile Tip (Yellow = 100 µL, Blue = 1000 µL) */}
      {tipAttached && (
        <g>
          <polygon
            points="-5.5,33 5.5,33 1.8,60 -1.8,60"
            fill={isSmall ? '#fef08a' : '#bfdbfe'}
            stroke={isSmall ? '#ca8a04' : '#1d4ed8'}
            strokeWidth="1.3"
          />
          {loadedMl > 0 && (
            <polygon
              points="-3.4,44 3.4,44 1.6,59 -1.6,59"
              fill="#d97706"
              fillOpacity="0.88"
            />
          )}
        </g>
      )}

      {!isDragging && (
        <text
          x="0"
          y="74"
          textAnchor="middle"
          fill="#0f172a"
          fontSize="12"
          fontWeight="800"
          direction={isAr ? 'rtl' : 'ltr'}
        >
          {isAr ? (
            <>
              ماصة <tspan direction="ltr" unicodeBidi="isolate">{volumeMl.toFixed(1)} mL</tspan>
            </>
          ) : (
            `${volumeMl.toFixed(1)} mL Pipette`
          )}
        </text>
      )}
    </g>
  );
}

/**
 * Open hinged color-coded sterile tip box:
 * Yellow row (100 µL / 0.1 mL) + Blue row (1000 µL / 1.0 mL).
 * Label placed strictly BELOW outer rim.
 */
export function ColorCodedTipRackSVG({
  x,
  y,
  activeVolumeMl,
  tipAttached,
  isAr,
  highlight,
}: {
  x: number;
  y: number;
  activeVolumeMl: 0.1 | 1.0;
  tipAttached: boolean;
  isAr: boolean;
  highlight: boolean;
}) {
  return (
    <g transform={`translate(${x}, ${y})`} data-testid="selective-tip-rack" filter="url(#salp-shadow-sm)">
      {/* Hinged lid behind rack */}
      <rect x="-44" y="-44" width="88" height="20" rx="5" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.4" />
      <rect x="-38" y="-40" width="76" height="12" rx="3" fill="#f8fafc" opacity="0.7" />

      {/* Main tray body */}
      <rect
        x="-46"
        y="-27"
        width="92"
        height="58"
        rx="9"
        fill="#f1f5f9"
        stroke={highlight ? '#0284c7' : '#475569'}
        strokeWidth={highlight ? 2.4 : 1.7}
      />

      {/* Row 1: Yellow 100 µL tips */}
      {[-27, -9, 9, 27].map((tx, idx) => {
        const empty = tipAttached && activeVolumeMl === 0.1 && idx === 3;
        return (
          <circle
            key={`y-${tx}`}
            cx={tx}
            cy="-10"
            r="5.6"
            fill={empty ? '#cbd5e1' : '#facc15'}
            stroke={empty ? '#64748b' : '#a16207'}
            strokeWidth="1.3"
          />
        );
      })}

      {/* Row 2: Blue 1000 µL tips */}
      {[-27, -9, 9, 27].map((tx, idx) => {
        const empty = tipAttached && activeVolumeMl === 1.0 && idx === 3;
        return (
          <circle
            key={`b-${tx}`}
            cx={tx}
            cy="12"
            r="6.2"
            fill={empty ? '#cbd5e1' : '#3b82f6'}
            stroke={empty ? '#64748b' : '#1e3a8a'}
            strokeWidth="1.3"
          />
        );
      })}

      {/* Label strictly BELOW outer rim */}
      <text
        x="0"
        y="48"
        textAnchor="middle"
        fill="#0f172a"
        fontSize="12"
        fontWeight="800"
      >
        {isAr ? 'أطراف معقّمة' : 'Sterile Tips'}
      </text>
      <text x="0" y="62" textAnchor="middle" fill="#475569" fontSize="10" fontWeight="700" direction="ltr" unicodeBidi="isolate">
        100 µL • 1000 µL
      </text>
    </g>
  );
}

/**
 * Biohazard tip waste bin ("نفايات الأطراف") with hinged red flap & falling tip animation.
 */
export function BiohazardWasteBinSVG({
  x,
  y,
  highlight,
  fallingTipColor,
  isAr,
}: {
  x: number;
  y: number;
  highlight: boolean;
  fallingTipColor: string | null;
  isAr: boolean;
}) {
  return (
    <g transform={`translate(${x}, ${y})`} data-testid="selective-eject-bin" filter="url(#salp-shadow-sm)">
      <ellipse cx="0" cy="31" rx="30" ry="4.5" fill="#0f172a" opacity="0.14" />

      {/* Bin body */}
      <path
        d="M -29 -24 L 29 -24 L 23 28 Q 22 31 18 31 L -18 31 Q -22 31 -23 28 Z"
        fill={highlight ? '#fecaca' : '#fee2e2'}
        stroke="#dc2626"
        strokeWidth={highlight ? 2.4 : 1.7}
      />

      {/* Red hinged top flap */}
      <rect x="-32" y="-33" width="64" height="10" rx="3.5" fill="#dc2626" stroke="#991b1b" strokeWidth="1.2" />
      <rect x="-12" y="-31" width="24" height="4" rx="2" fill="#fca5a5" opacity="0.8" />

      {/* Falling ejected tip */}
      {fallingTipColor && (
        <polygon points="-3.5,-48 3.5,-48 1.2,-27 -1.2,-27" fill={fallingTipColor} stroke="#334155" strokeWidth="1" />
      )}

      {/* Simple hazard triangle emblem */}
      <polygon points="0,-10 10,7 -10,7" fill="none" stroke="#b91c1c" strokeWidth="1.8" strokeLinejoin="round" />
      <text x="0" y="4.5" textAnchor="middle" fill="#b91c1c" fontSize="11" fontWeight="900">
        !
      </text>

      <text x="0" y="48" textAnchor="middle" fill="#0f172a" fontSize="12" fontWeight="800">
        {isAr ? 'نفايات الأطراف' : 'Tip Waste'}
      </text>
    </g>
  );
}

/**
 * Realistic Confirmation Tube Rack (TSI slant w/ H2S + gas crack, Urea broth, LDC broth).
 */
export function ConfirmationTubeRackSVG({
  confirmation,
  hasRun,
}: {
  confirmation: BiochemicalConfirmationProfile;
  hasRun: boolean;
}) {
  return (
    <svg viewBox="0 0 280 128" className="w-full h-32 select-none" direction="ltr">
      {/* Stainless base rack */}
      <rect x="18" y="84" width="244" height="12" rx="4" fill="#475569" stroke="#64748b" strokeWidth="1.2" />
      <rect x="24" y="34" width="232" height="5" rx="2" fill="#64748b" opacity="0.72" />

      {/* 1. TSI Slant / Butt */}
      <g transform="translate(56, 52)">
        <rect x="-17" y="-42" width="34" height="78" rx="14" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.6" />
        <rect x="-18" y="-48" width="36" height="9" rx="3" fill="#475569" />
        {hasRun ? (
          <>
            <path d="M -14 -16 L 14 -2 L 14 10 L -14 10 Z" fill={confirmation.tsi.slantColor} />
            <rect x="-14" y="8" width="28" height="25" rx="9" fill={confirmation.tsi.buttColor} />
            {confirmation.tsi.hasBlackH2S && (
              <rect x="-14" y="8" width="28" height="15" rx="3" fill="#09090b" fillOpacity="0.9" />
            )}
            {confirmation.tsi.hasGas && (
              <path d="M -10 27 L -2 24 L 6 28 L 11 26" fill="none" stroke="#fef9c3" strokeWidth="1.6" />
            )}
          </>
        ) : (
          <path d="M -14 -10 L 14 2 L 14 33 L -14 33 Z" fill="#ea580c" fillOpacity="0.45" />
        )}
        <line x1="-10" y1="-34" x2="-10" y2="28" stroke="#ffffff" strokeWidth="2" strokeOpacity="0.42" />
        <text x="0" y="60" textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="800" direction="ltr" unicodeBidi="isolate">
          {hasRun ? confirmation.tsi.code : 'TSI'}
        </text>
      </g>

      {/* 2. Urea Broth */}
      <g transform="translate(140, 52)">
        <rect x="-17" y="-42" width="34" height="78" rx="14" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.6" />
        <rect x="-18" y="-48" width="36" height="9" rx="3" fill="#475569" />
        <rect
          x="-14"
          y="-4"
          width="28"
          height="37"
          rx="10"
          fill={hasRun ? confirmation.urea.color : '#fde68a'}
          fillOpacity={hasRun ? 0.94 : 0.45}
        />
        <ellipse cx="0" cy="-4" rx="14" ry="2.8" fill="#ffffff" fillOpacity="0.32" />
        <line x1="-10" y1="-34" x2="-10" y2="28" stroke="#ffffff" strokeWidth="2" strokeOpacity="0.42" />
        <text x="0" y="60" textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="800" direction="ltr" unicodeBidi="isolate">
          {hasRun ? `Urea ${confirmation.urea.positive ? '+' : '−'}` : 'Urea'}
        </text>
      </g>

      {/* 3. LDC Broth */}
      <g transform="translate(224, 52)">
        <rect x="-17" y="-42" width="34" height="78" rx="14" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.6" />
        <rect x="-18" y="-48" width="36" height="9" rx="3" fill="#475569" />
        <rect
          x="-14"
          y="-4"
          width="28"
          height="37"
          rx="10"
          fill={hasRun ? confirmation.ldc.color : '#a855f7'}
          fillOpacity={hasRun ? 0.94 : 0.35}
        />
        <ellipse cx="0" cy="-4" rx="14" ry="2.8" fill="#ffffff" fillOpacity="0.32" />
        <line x1="-10" y1="-34" x2="-10" y2="28" stroke="#ffffff" strokeWidth="2" strokeOpacity="0.42" />
        <text x="0" y="60" textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="800" direction="ltr" unicodeBidi="isolate">
          {hasRun ? `LDC ${confirmation.ldc.positive ? '+' : '−'}` : 'LDC'}
        </text>
      </g>
    </svg>
  );
}

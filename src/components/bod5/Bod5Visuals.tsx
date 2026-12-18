import React from 'react';
import { Language } from '../../types/lab';

/**
 * Ensures mixed Arabic + numeric/Latin labels inside `<svg direction="ltr">`
 * lay out in natural reading order without reversing words or units.
 */
export function svgTextDir(text?: string): 'rtl' | 'ltr' {
  return text && /[\u0600-\u06FF]/.test(text) ? 'rtl' : 'ltr';
}

export function Bod5SvgDefs() {
  return (
    <defs>
      {/* Clean borosilicate glass specular overlay */}
      <linearGradient id="bod-glass" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.72" />
        <stop offset="18%" stopColor="#FFFFFF" stopOpacity="0.24" />
        <stop offset="55%" stopColor="#E0F2FE" stopOpacity="0.08" />
        <stop offset="84%" stopColor="#BAE6FD" stopOpacity="0.22" />
        <stop offset="100%" stopColor="#64748B" stopOpacity="0.42" />
      </linearGradient>

      {/* Frosted ground-glass stopper */}
      <linearGradient id="bod-frosted" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#F8FAFC" stopOpacity="0.95" />
        <stop offset="50%" stopColor="#E2E8F0" stopOpacity="0.92" />
        <stop offset="100%" stopColor="#CBD5E1" stopOpacity="0.95" />
      </linearGradient>

      {/* Aerated dilution water (crystal sky-blue) */}
      <linearGradient id="bod-water-clean" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.75" />
        <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.62" />
      </linearGradient>

      {/* Effluent / Wastewater tinted liquid */}
      <linearGradient id="bod-water-sample" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#A5F3FC" stopOpacity="0.78" />
        <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.68" />
      </linearGradient>

      {/* High-load industrial sample tint */}
      <linearGradient id="bod-water-industrial" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.72" />
        <stop offset="100%" stopColor="#D97706" stopOpacity="0.55" />
      </linearGradient>

      {/* Distilled water seal glistening cyan */}
      <linearGradient id="bod-water-seal" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.9" />
        <stop offset="50%" stopColor="#E0F2FE" stopOpacity="0.96" />
        <stop offset="100%" stopColor="#0284C7" stopOpacity="0.9" />
      </linearGradient>

      {/* Backlit cyan-emerald meter LCD */}
      <linearGradient id="bod-lcd" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#CCFBF1" />
        <stop offset="100%" stopColor="#99F6E4" />
      </linearGradient>

      {/* Brushed stainless probe & hardware */}
      <linearGradient id="bod-steel" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#F8FAFC" />
        <stop offset="35%" stopColor="#CBD5E1" />
        <stop offset="70%" stopColor="#E2E8F0" />
        <stop offset="100%" stopColor="#64748B" />
      </linearGradient>

      {/* Matte dark-slate 20C incubator housing */}
      <linearGradient id="bod-incubator" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#1E293B" />
        <stop offset="100%" stopColor="#0F172A" />
      </linearGradient>

      {/* Evaporation over-cap */}
      <linearGradient id="bod-overcap" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
        <stop offset="55%" stopColor="#F1F5F9" stopOpacity="0.9" />
        <stop offset="100%" stopColor="#CBD5E1" stopOpacity="0.95" />
      </linearGradient>

      {/* Soft lab bench drop shadow */}
      <filter id="bod-shadow" x="-15%" y="-15%" width="130%" height="135%">
        <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#0F172A" floodOpacity="0.14" />
      </filter>
    </defs>
  );
}

// ---------------------------------------------------------------------------
// 300 mL Ground-Glass BOD Incubation Bottle with Flared Collar, Stopper & Cap
// ---------------------------------------------------------------------------

export interface Bod300BottleProps {
  x: number;
  y: number;
  scale?: number;
  lang?: Language;
  label: string;
  subLabel?: string;
  fillPct: number; // 0..100
  isSample?: boolean;
  isIndustrial?: boolean;
  hasAirBubble?: boolean;
  stopperState: 'seated' | 'lifted' | 'off';
  waterSealPct?: number; // 0..100 inside flared collar
  capOn?: boolean;
  highlight?: 'none' | 'active' | 'done' | 'error';
  readingBadge?: string;
  onStopperPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  onBottlePointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  bottleCursor?: string;
}

export function Bod300BottleSvg({
  x,
  y,
  scale = 1,
  lang = 'en',
  label,
  subLabel,
  fillPct,
  isSample = false,
  isIndustrial = false,
  hasAirBubble = false,
  stopperState,
  waterSealPct = 0,
  capOn = false,
  highlight = 'none',
  readingBadge,
  onStopperPointerDown,
  onBottlePointerDown,
  bottleCursor,
}: Bod300BottleProps) {
  const clampedFill = Math.max(0, Math.min(100, fillPct));
  // Bottle body liquid spans y = 148 (bottom) up to y = 52 (neck base)
  const liquidTopY = 148 - (clampedFill / 100) * 96;
  const liquidHeight = 148 - liquidTopY;
  const liquidFillUrl = isSample
    ? isIndustrial
      ? 'url(#bod-water-industrial)'
      : 'url(#bod-water-sample)'
    : 'url(#bod-water-clean)';

  const ringColor =
    highlight === 'error'
      ? '#EF4444'
      : highlight === 'done'
        ? '#10B981'
        : highlight === 'active'
          ? '#0EA5E9'
          : 'transparent';

  const sealRatio = Math.max(0, Math.min(1, waterSealPct / 100));

  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale})`}
      filter="url(#bod-shadow)"
      onPointerDown={onBottlePointerDown}
      style={{ cursor: bottleCursor }}
    >
      {/* Subtle interactive halo hugging glassware above bottom sub-label */}
      {highlight !== 'none' && (
        <rect
          x={-44}
          y={-6}
          width={88}
          height={164}
          rx={16}
          fill="none"
          stroke={ringColor}
          strokeWidth={highlight === 'active' ? 2.5 : 2}
          strokeDasharray={highlight === 'active' ? '6 4' : undefined}
          opacity={0.85}
        />
      )}

      {/* Bench contact shadow */}
      <ellipse cx={0} cy={156} rx={36} ry={6.5} fill="#0F172A" opacity={0.14} />

      {/* Clip path for internal liquid */}
      <clipPath id={`bod-clip-${x}-${y}-${isSample ? 's' : 'b'}`}>
        <path d="M -31 82 C -31 66 -16 62 -13 46 L 13 46 C 16 62 31 66 31 82 L 31 146 C 31 151 26 153 20 153 L -20 153 C -26 153 -31 151 -31 146 Z" />
      </clipPath>

      {/* Glass base silhouette */}
      <path
        d="M -33 82 C -33 65 -17 60 -14 44 L -14 30 L 14 30 L 14 44 C 17 60 33 65 33 82 L 33 146 C 33 152 27 155 20 155 L -20 155 C -27 155 -33 152 -33 146 Z"
        fill="#F8FAFC"
        fillOpacity={0.62}
        stroke="#64748B"
        strokeWidth={2}
      />

      {/* Liquid volume inside bottle */}
      {clampedFill > 0 && (
        <g clipPath={`url(#bod-clip-${x}-${y}-${isSample ? 's' : 'b'})`}>
          <rect
            x={-35}
            y={liquidTopY}
            width={70}
            height={liquidHeight + 10}
            fill={liquidFillUrl}
          />
          {/* Meniscus line */}
          <ellipse
            cx={0}
            cy={liquidTopY}
            rx={clampedFill > 85 ? 15 : 30}
            ry={3.2}
            fill="#FFFFFF"
            fillOpacity={0.55}
          />
          {/* Subtle dissolved oxygen micro-bubbles */}
          {clampedFill > 30 && (
            <g fill="#FFFFFF" opacity={0.65}>
              <circle cx={-12} cy={liquidTopY + 24} r={1.6} />
              <circle cx={9} cy={liquidTopY + 40} r={1.3} />
              <circle cx={-5} cy={liquidTopY + 56} r={1.8} />
              <circle cx={15} cy={liquidTopY + 22} r={1.2} />
            </g>
          )}
        </g>
      )}

      {/* Trapped air bubble warning under neck taper */}
      {hasAirBubble && (
        <g>
          <ellipse
            cx={0}
            cy={56}
            rx={11}
            ry={6.5}
            fill="#FEF2F2"
            stroke="#EF4444"
            strokeWidth={2}
          />
          <circle cx={-4} cy={55} r={2.2} fill="#FFFFFF" />
          <text
            x={0}
            y={71}
            textAnchor="middle"
            fontSize={10.5}
            fontWeight={800}
            fill="#DC2626"
            direction={lang === 'ar' ? 'rtl' : 'ltr'}
          >
            {lang === 'ar' ? 'هواء!' : 'AIR!'}
          </text>
        </g>
      )}

      {/* Signature flared glass collar neck (water-seal lip) */}
      <path
        d="M -23 20 C -21 27 -16 32 -14 37 L 14 37 C 16 32 21 27 23 20 Z"
        fill="#E0F2FE"
        fillOpacity={0.45}
        stroke="#475569"
        strokeWidth={2}
      />
      <ellipse
        cx={0}
        cy={20}
        rx={23}
        ry={4.5}
        fill="#FFFFFF"
        fillOpacity={0.55}
        stroke="#475569"
        strokeWidth={1.8}
      />

      {/* Water Seal groove fill inside flared collar */}
      {sealRatio > 0.02 && (
        <g>
          <path
            d={`M ${-14 - 7 * sealRatio} ${35 - 11 * sealRatio} L ${14 + 7 * sealRatio} ${35 - 11 * sealRatio} L 14 36 L -14 36 Z`}
            fill="url(#bod-water-seal)"
          />
          <ellipse
            cx={0}
            cy={35 - 11 * sealRatio}
            rx={14 + 7 * sealRatio}
            ry={3.2}
            fill="#BAE6FD"
            stroke="#0284C7"
            strokeWidth={1}
          />
        </g>
      )}

      {/* Frosted ground-glass penny-head stopper */}
      {stopperState !== 'off' && (
        <g
          transform={stopperState === 'lifted' ? 'translate(0, -18)' : 'translate(0, 0)'}
          onPointerDown={onStopperPointerDown}
          style={{ cursor: onStopperPointerDown ? 'grab' : undefined }}
        >
          {/* Tapered frosted plug */}
          <path
            d="M -11 22 L -9 43 L 9 43 L 11 22 Z"
            fill="url(#bod-frosted)"
            stroke="#64748B"
            strokeWidth={1.5}
          />
          {/* Penny-head disc */}
          <ellipse
            cx={0}
            cy={11}
            rx={13}
            ry={7.5}
            fill="#F8FAFC"
            stroke="#475569"
            strokeWidth={1.8}
          />
          <ellipse cx={-3} cy={9} rx={5} ry={2.4} fill="#FFFFFF" opacity={0.85} />
          <rect x={-4.5} y={17} width={9} height={6} fill="#E2E8F0" stroke="#64748B" strokeWidth={1.2} />
        </g>
      )}

      {/* Translucent white evaporation over-cap */}
      {capOn && (
        <g>
          <path
            d="M -25 22 L -25 8 C -25 1 -18 -2 0 -2 C 18 -2 25 1 25 8 L 25 22 C 25 25 15 27 0 27 C -15 27 -25 25 -25 22 Z"
            fill="url(#bod-overcap)"
            stroke="#64748B"
            strokeWidth={1.7}
          />
          <ellipse cx={0} cy={7} rx={21} ry={4} fill="#FFFFFF" opacity={0.6} />
        </g>
      )}

      {/* Borosilicate front specular highlight & ceramic 300 mL mark */}
      <path
        d="M -24 84 L -24 143"
        stroke="#FFFFFF"
        strokeWidth={4}
        strokeLinecap="round"
        opacity={0.58}
      />
      <path
        d="M 25 86 L 25 140"
        stroke="#FFFFFF"
        strokeWidth={2}
        strokeLinecap="round"
        opacity={0.32}
      />

      {/* Ceramic label patch on bottle belly */}
      <rect
        x={-28}
        y={92}
        width={56}
        height={42}
        rx={6}
        fill="#FFFFFF"
        fillOpacity={0.94}
        stroke={isSample ? '#0284C7' : '#64748B'}
        strokeWidth={1.4}
      />
      <text
        x={0}
        y={109}
        textAnchor="middle"
        fontSize={12.5}
        fontWeight={800}
        fill={isSample ? '#0369A1' : '#334155'}
        direction={svgTextDir(label)}
      >
        {label}
      </text>
      <text
        x={0}
        y={125}
        textAnchor="middle"
        fontSize={8.4}
        fontWeight={800}
        fill="#64748B"
      >
        300 mL BOD
      </text>

      {/* Optional live DO badge above bottle — pointerEvents="none" so lifted stoppers remain tappable */}
      {readingBadge && (
        <g
          transform={`translate(0, ${stopperState === 'lifted' ? -30 : -18})`}
          pointerEvents="none"
        >
          <rect
            x={-40}
            y={-12}
            width={80}
            height={22}
            rx={6}
            fill="#0F172A"
            stroke="#10B981"
            strokeWidth={1.5}
          />
          <text
            x={0}
            y={3}
            textAnchor="middle"
            fontSize={12}
            fontWeight={800}
            fill="#5EEAD4"
          >
            {readingBadge}
          </text>
        </g>
      )}

      {subLabel && (
        <text
          x={0}
          y={176}
          textAnchor="middle"
          fontSize={12}
          fontWeight={800}
          fill="#334155"
          direction={svgTextDir(subLabel)}
        >
          {subLabel}
        </text>
      )}
    </g>
  );
}

// ---------------------------------------------------------------------------
// Sample Beaker + Digital pH Meter + Draggable pH Probe & Neutralizer Dropper
// ---------------------------------------------------------------------------

export function SampleBeakerSvg({
  x,
  y,
  scale = 1,
  label,
  isIndustrial,
  currentPh,
  phChecked,
  phNeutralized,
  highlight,
}: {
  x: number;
  y: number;
  scale?: number;
  label: string;
  isIndustrial: boolean;
  currentPh: number;
  phChecked: boolean;
  phNeutralized: boolean;
  highlight?: boolean;
}) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`} filter="url(#bod-shadow)">
      {highlight && (
        <rect
          x={-44}
          y={-6}
          width={88}
          height={116}
          rx={14}
          fill="none"
          stroke="#0EA5E9"
          strokeWidth={2.5}
          strokeDasharray="6 4"
        />
      )}
      <ellipse cx={0} cy={104} rx={36} ry={6} fill="#0F172A" opacity={0.14} />
      {/* Beaker body */}
      <path
        d="M -34 14 L -39 10 L -32 10 L -32 96 C -32 102 -26 104 -18 104 L 18 104 C 26 104 32 102 32 96 L 32 14 Z"
        fill="#F8FAFC"
        fillOpacity={0.72}
        stroke="#475569"
        strokeWidth={2}
      />
      {/* Liquid inside beaker */}
      <path
        d="M -30 40 L 30 40 L 30 95 C 30 100 25 102 18 102 L -18 102 C -25 102 -30 100 -30 95 Z"
        fill={isIndustrial ? 'url(#bod-water-industrial)' : 'url(#bod-water-sample)'}
      />
      <ellipse cx={0} cy={40} rx={30} ry={4} fill="#FFFFFF" fillOpacity={0.55} />
      {/* Graduation lines */}
      {[52, 66, 80].map((gy) => (
        <line key={gy} x1={16} y1={gy} x2={27} y2={gy} stroke="#475569" strokeWidth={1.3} opacity={0.6} />
      ))}
      <line x1={-23} y1={24} x2={-23} y2={92} stroke="#FFFFFF" strokeWidth={3.5} strokeLinecap="round" opacity={0.6} />
      {/* pH Status chip on beaker */}
      <rect
        x={-30}
        y={56}
        width={60}
        height={26}
        rx={6}
        fill={phNeutralized ? '#ECFDF5' : phChecked ? '#FEF2F2' : '#FFFFFF'}
        stroke={phNeutralized ? '#10B981' : phChecked ? '#EF4444' : '#64748B'}
        strokeWidth={1.5}
      />
      <text
        x={0}
        y={73}
        textAnchor="middle"
        fontSize={12.5}
        fontWeight={800}
        fill={phNeutralized ? '#047857' : phChecked ? '#B91C1C' : '#334155'}
      >
        {phChecked ? `pH ${currentPh.toFixed(1)}` : 'pH ?'}
      </text>
      <text
        x={0}
        y={125}
        textAnchor="middle"
        fontSize={12.5}
        fontWeight={800}
        fill="#0F172A"
        direction={svgTextDir(label)}
      >
        {label}
      </text>
    </g>
  );
}

export function PhMeterConsoleSvg({
  x,
  y,
  scale = 1,
  lang = 'en',
  currentPh,
  phChecked,
  phNeutralized,
}: {
  x: number;
  y: number;
  scale?: number;
  lang?: Language;
  currentPh: number;
  phChecked: boolean;
  phNeutralized: boolean;
}) {
  const isAr = lang === 'ar';
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`} filter="url(#bod-shadow)">
      <rect x={-52} y={0} width={104} height={68} rx={10} fill="#1E293B" stroke="#475569" strokeWidth={2} />
      <rect x={-44} y={8} width={88} height={36} rx={6} fill="url(#bod-lcd)" stroke="#0F766E" strokeWidth={1.3} />
      <text
        x={0}
        y={28}
        textAnchor="middle"
        fontSize={15}
        fontWeight={900}
        fill={phNeutralized ? '#065F46' : phChecked ? '#B91C1C' : '#0F172A'}
      >
        {phChecked ? `pH ${currentPh.toFixed(1)}` : 'pH ---'}
      </text>
      <text
        x={0}
        y={40}
        textAnchor="middle"
        fontSize={9.2}
        fontWeight={700}
        fill="#0F766E"
        direction={isAr ? 'rtl' : 'ltr'}
      >
        {phNeutralized ? (
          isAr ? (
            <>
              مضبوط{' '}
              <tspan style={{ direction: 'ltr', unicodeBidi: 'isolate' }}>7.0 ± 0.3</tspan>
            </>
          ) : (
            'OK 7.0 ± 0.3'
          )
        ) : isAr ? (
          <>
            الهدف{' '}
            <tspan style={{ direction: 'ltr', unicodeBidi: 'isolate' }}>6.7–7.3</tspan>
          </>
        ) : (
          'TARGET 6.7–7.3'
        )}
      </text>
      <text
        x={0}
        y={59}
        textAnchor="middle"
        fontSize={10}
        fontWeight={700}
        fill="#CBD5E1"
        direction={isAr ? 'rtl' : 'ltr'}
      >
        {isAr ? (
          <>
            مقياس{' '}
            <tspan style={{ direction: 'ltr', unicodeBidi: 'isolate' }}>pH • 20.0 °C</tspan>
          </>
        ) : (
          'pH METER • 20.0 °C'
        )}
      </text>
    </g>
  );
}

export function PhProbeSvg({
  x,
  y,
  active = false,
  onPointerDown,
}: {
  x: number;
  y: number;
  active?: boolean;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
}) {
  return (
    <g
      transform={`translate(${x}, ${y})`}
      onPointerDown={onPointerDown}
      style={{ cursor: 'grab' }}
      filter="url(#bod-shadow)"
    >
      {/* Generous invisible hit area */}
      <rect x={-26} y={-20} width={52} height={96} rx={12} fill="transparent" />
      {/* Top cable cap */}
      <rect x={-7} y={-12} width={14} height={24} rx={4} fill="#0F172A" stroke="#334155" strokeWidth={1.4} />
      <rect x={-5.5} y={10} width={11} height={48} rx={3} fill="url(#bod-steel)" stroke="#475569" strokeWidth={1.4} />
      {/* Glass sensing bulb */}
      <circle cx={0} cy={62} r={5.5} fill="#38BDF8" fillOpacity={0.75} stroke="#0284C7" strokeWidth={1.4} />
      {active && (
        <circle cx={0} cy={62} r={10} fill="none" stroke="#0EA5E9" strokeWidth={2} strokeDasharray="3 3" />
      )}
    </g>
  );
}

export function NeutralizerDropperSvg({
  x,
  y,
  formula,
  dripping = false,
  highlight = false,
  onPointerDown,
}: {
  x: number;
  y: number;
  formula: 'H₂SO₄' | 'NaOH';
  dripping?: boolean;
  highlight?: boolean;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
}) {
  const accent = formula === 'H₂SO₄' ? '#D97706' : '#0284C7';
  return (
    <g
      transform={`translate(${x}, ${y})`}
      onPointerDown={onPointerDown}
      style={{ cursor: 'grab' }}
      filter="url(#bod-shadow)"
    >
      <rect x={-30} y={-14} width={60} height={92} rx={12} fill="transparent" />
      {highlight && (
        <rect
          x={-26}
          y={-8}
          width={52}
          height={82}
          rx={12}
          fill="none"
          stroke={accent}
          strokeWidth={2.2}
          strokeDasharray="5 3"
        />
      )}
      {/* Rubber bulb */}
      <path d="M -9 4 C -9 -6 9 -6 9 4 L 7 16 L -7 16 Z" fill={accent} stroke="#1E293B" strokeWidth={1.4} />
      {/* Dropper collar */}
      <rect x={-11} y={15} width={22} height={8} rx={2} fill="#334155" />
      {/* Glass dropper tube */}
      <path d="M -7 23 L 7 23 L 4 56 L 0 68 L -4 56 Z" fill="#F8FAFC" fillOpacity={0.9} stroke="#475569" strokeWidth={1.5} />
      <path d="M -5 34 L 5 34 L 3 55 L 0 64 L -3 55 Z" fill={accent} fillOpacity={0.35} />
      {/* Falling drop animation */}
      {dripping && (
        <path d="M 0 70 C 4 75 4 80 0 82 C -4 80 -4 75 0 70 Z" fill={accent} />
      )}
      <rect x={-24} y={32} width={48} height={20} rx={5} fill="#FFFFFF" stroke={accent} strokeWidth={1.3} />
      <text x={0} y={46} textAnchor="middle" fontSize={11.5} fontWeight={900} fill="#0F172A">
        {formula}
      </text>
    </g>
  );
}

// ---------------------------------------------------------------------------
// Graduated Pipette / Cylinder for Sample Volume V_s
// ---------------------------------------------------------------------------

export function GraduatedPipetteSvg({
  x,
  y,
  volumeMl,
  filled = true,
  highlight = false,
  onPointerDown,
}: {
  x: number;
  y: number;
  volumeMl: number;
  filled?: boolean;
  highlight?: boolean;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
}) {
  return (
    <g
      transform={`translate(${x}, ${y})`}
      onPointerDown={onPointerDown}
      style={{ cursor: 'grab' }}
      filter="url(#bod-shadow)"
    >
      <rect x={-32} y={-14} width={64} height={96} rx={12} fill="transparent" />
      {highlight && (
        <rect
          x={-28}
          y={-8}
          width={56}
          height={88}
          rx={12}
          fill="none"
          stroke="#0EA5E9"
          strokeWidth={2.2}
          strokeDasharray="5 3"
        />
      )}
      {/* Pipette controller / bulb */}
      <rect x={-11} y={-4} width={22} height={18} rx={6} fill="#0284C7" stroke="#0F172A" strokeWidth={1.4} />
      {/* Graduated glass body */}
      <path d="M -8 14 L 8 14 L 7 58 L 2 74 L -2 74 L -7 58 Z" fill="#F8FAFC" fillOpacity={0.92} stroke="#475569" strokeWidth={1.5} />
      {filled && (
        <path d="M -6.5 28 L 6.5 28 L 5.8 57 L 1.5 70 L -1.5 70 L -5.8 57 Z" fill="url(#bod-water-sample)" />
      )}
      {/* Graduation ticks */}
      {[24, 34, 44, 54].map((ty) => (
        <line key={ty} x1={2} y1={ty} x2={7} y2={ty} stroke="#334155" strokeWidth={1.2} />
      ))}
      <rect x={-26} y={32} width={52} height={20} rx={5} fill="#0F172A" />
      <text x={0} y={46} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#38BDF8">
        {volumeMl} mL
      </text>
    </g>
  );
}

// ---------------------------------------------------------------------------
// Aerated Dilution Water Carboy + Draggable Pouring Siphon Spout
// ---------------------------------------------------------------------------

export function AeratedCarboySvg({
  x,
  y,
  scale = 1,
  lang = 'en',
  label,
  highlight = false,
}: {
  x: number;
  y: number;
  scale?: number;
  lang?: Language;
  label: string;
  highlight?: boolean;
}) {
  const isAr = lang === 'ar';
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`} filter="url(#bod-shadow)">
      {highlight && (
        <rect
          x={-54}
          y={-8}
          width={108}
          height={132}
          rx={16}
          fill="none"
          stroke="#0EA5E9"
          strokeWidth={2.4}
          strokeDasharray="6 4"
        />
      )}
      <ellipse cx={0} cy={108} rx={42} ry={6} fill="#0F172A" opacity={0.14} />
      {/* Carboy neck & cap */}
      <rect x={-14} y={2} width={28} height={14} rx={4} fill="#0284C7" stroke="#0F172A" strokeWidth={1.5} />
      {/* Carboy body */}
      <path
        d="M -14 16 L -38 30 C -44 35 -44 42 -44 50 L -44 96 C -44 103 -38 106 -30 106 L 30 106 C 38 106 44 103 44 96 L 44 50 C 44 42 44 35 38 30 L 14 16 Z"
        fill="#F8FAFC"
        fillOpacity={0.78}
        stroke="#475569"
        strokeWidth={2}
      />
      {/* Aerated dilution water */}
      <path
        d="M -41 42 L 41 42 L 41 95 C 41 101 36 103 28 103 L -28 103 C -36 103 -41 101 -41 95 Z"
        fill="url(#bod-water-clean)"
      />
      <ellipse cx={0} cy={42} rx={41} ry={4.5} fill="#FFFFFF" fillOpacity={0.55} />
      {/* Aeration stone & rising O2 bubbles */}
      <line x1={-6} y1={16} x2={-14} y2={92} stroke="#94A3B8" strokeWidth={2} />
      <rect x={-22} y={90} width={16} height={8} rx={4} fill="#64748B" />
      <g fill="#FFFFFF" opacity={0.85}>
        <circle cx={-16} cy={80} r={2.2} />
        <circle cx={-10} cy={69} r={2.6} />
        <circle cx={-18} cy={58} r={2} />
        <circle cx={-12} cy={49} r={2.4} />
      </g>
      {/* Label */}
      <rect x={-36} y={54} width={72} height={30} rx={6} fill="#FFFFFF" fillOpacity={0.92} stroke="#0284C7" strokeWidth={1.3} />
      <text
        x={0}
        y={68}
        textAnchor="middle"
        fontSize={isAr ? 9.8 : 10.5}
        fontWeight={900}
        fill="#0369A1"
        direction={isAr ? 'rtl' : 'ltr'}
      >
        {isAr ? 'مشبع بالأكسجين' : 'O₂ SATURATED'}
      </text>
      <text
        x={0}
        y={80}
        textAnchor="middle"
        fontSize={9.5}
        fontWeight={700}
        fill="#475569"
        direction={isAr ? 'rtl' : 'ltr'}
      >
        {isAr ? (
          <>
            منظّم{' '}
            <tspan style={{ direction: 'ltr', unicodeBidi: 'isolate' }}>20 °C</tspan>
          </>
        ) : (
          '20 °C BUFFER'
        )}
      </text>
      <text
        x={0}
        y={122}
        textAnchor="middle"
        fontSize={12}
        fontWeight={800}
        fill="#0F172A"
        direction={svgTextDir(label)}
      >
        {label}
      </text>
    </g>
  );
}

export function SiphonSpoutSvg({
  x,
  y,
  pouring = false,
  highlight = false,
  onPointerDown,
}: {
  x: number;
  y: number;
  pouring?: boolean;
  highlight?: boolean;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
}) {
  return (
    <g
      transform={`translate(${x}, ${y})`}
      onPointerDown={onPointerDown}
      style={{ cursor: 'grab' }}
      filter="url(#bod-shadow)"
    >
      <rect x={-28} y={-20} width={56} height={68} rx={12} fill="transparent" />
      {highlight && (
        <circle cx={0} cy={12} r={24} fill="none" stroke="#0EA5E9" strokeWidth={2.4} strokeDasharray="5 3" />
      )}
      <path d="M -10 -4 L 10 -4 L 8 18 L 4 32 L -4 32 L -8 18 Z" fill="#0284C7" stroke="#0F172A" strokeWidth={1.6} />
      <rect x={-12} y={2} width={24} height={9} rx={3} fill="#38BDF8" stroke="#0F172A" strokeWidth={1.2} />
      {pouring && (
        <path
          d="M -2 32 L 2 32 L 4 64 L -4 64 Z"
          fill="#38BDF8"
          fillOpacity={0.85}
        />
      )}
    </g>
  );
}

// ---------------------------------------------------------------------------
// Dissolved Oxygen (DO) Meter + Optical/Clark Stirring DO Probe
// ---------------------------------------------------------------------------

export function DoMeterConsoleSvg({
  x,
  y,
  scale = 1,
  lang = 'en',
  readingMgL,
  label,
  locked = false,
}: {
  x: number;
  y: number;
  scale?: number;
  lang?: Language;
  readingMgL: number | null;
  label: string;
  locked?: boolean;
}) {
  const isAr = lang === 'ar';
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`} filter="url(#bod-shadow)">
      <rect x={-64} y={0} width={128} height={82} rx={12} fill="#1E293B" stroke="#475569" strokeWidth={2} />
      <rect x={-54} y={10} width={108} height={46} rx={7} fill="url(#bod-lcd)" stroke="#0D9488" strokeWidth={1.5} />
      <text
        x={0}
        y={34}
        textAnchor="middle"
        fontSize={18}
        fontWeight={900}
        fill="#0F172A"
      >
        {readingMgL !== null ? `${readingMgL.toFixed(1)} mg/L` : '--.- mg/L'}
      </text>
      <text x={-46} y={50} textAnchor="start" fontSize={10.5} fontWeight={800} fill="#0F766E">
        20.0 °C
      </text>
      <text
        x={46}
        y={50}
        textAnchor="end"
        fontSize={10.5}
        fontWeight={800}
        fill={locked ? '#047857' : '#475569'}
        direction={isAr ? 'rtl' : 'ltr'}
      >
        {isAr ? (locked ? 'مثبّت' : 'جاهز') : locked ? 'LOCKED' : 'READY'}
      </text>
      <text
        x={0}
        y={72}
        textAnchor="middle"
        fontSize={11.5}
        fontWeight={800}
        fill="#E2E8F0"
        direction={svgTextDir(label)}
      >
        {label}
      </text>
    </g>
  );
}

export function DoProbeSvg({
  x,
  y,
  stirring = false,
  highlight = false,
  onPointerDown,
}: {
  x: number;
  y: number;
  stirring?: boolean;
  highlight?: boolean;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
}) {
  return (
    <g
      transform={`translate(${x}, ${y})`}
      onPointerDown={onPointerDown}
      style={{ cursor: 'grab' }}
      filter="url(#bod-shadow)"
    >
      <rect x={-28} y={-24} width={56} height={112} rx={12} fill="transparent" />
      {highlight && (
        <rect
          x={-22}
          y={-18}
          width={44}
          height={98}
          rx={12}
          fill="none"
          stroke="#10B981"
          strokeWidth={2.4}
          strokeDasharray="5 3"
        />
      )}
      {/* Probe ergonomic grip */}
      <rect x={-10} y={-14} width={20} height={28} rx={5} fill="#0F172A" stroke="#475569" strokeWidth={1.6} />
      <rect x={-6} y={-6} width={12} height={5} rx={2} fill="#14B8A6" />
      {/* Tapered BOD probe shaft */}
      <path d="M -8 14 L 8 14 L 6 62 L -6 62 Z" fill="url(#bod-steel)" stroke="#475569" strokeWidth={1.5} />
      {/* Optical/Clark membrane tip + built-in stir guard */}
      <rect x={-7} y={62} width={14} height={14} rx={3} fill="#1E293B" stroke="#14B8A6" strokeWidth={1.5} />
      <circle cx={0} cy={69} r={3.5} fill="#2DD4BF" />
      {stirring && (
        <g>
          <ellipse
            cx={0}
            cy={74}
            rx={15}
            ry={4.5}
            fill="none"
            stroke="#2DD4BF"
            strokeWidth={2.2}
            strokeDasharray="4 3"
          />
          <ellipse
            cx={0}
            cy={66}
            rx={12}
            ry={3.5}
            fill="none"
            stroke="#38BDF8"
            strokeWidth={1.8}
          />
        </g>
      )}
    </g>
  );
}

// ---------------------------------------------------------------------------
// Distilled Water Wash Bottle (for Flared-Collar Water Seal)
// ---------------------------------------------------------------------------

export function WashBottleSvg({
  x,
  y,
  squeezing = false,
  highlight = false,
  label,
  onPointerDown,
}: {
  x: number;
  y: number;
  squeezing?: boolean;
  highlight?: boolean;
  label: string;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
}) {
  return (
    <g
      transform={`translate(${x}, ${y})`}
      onPointerDown={onPointerDown}
      style={{ cursor: 'grab' }}
      filter="url(#bod-shadow)"
    >
      <rect x={-34} y={-24} width={68} height={106} rx={12} fill="transparent" />
      {highlight && (
        <rect
          x={-30}
          y={-18}
          width={60}
          height={94}
          rx={14}
          fill="none"
          stroke="#0EA5E9"
          strokeWidth={2.4}
          strokeDasharray="5 3"
        />
      )}
      {/* Curved wash nozzle */}
      <path
        d="M 0 0 L 0 -12 C 0 -18 -14 -20 -24 -12"
        fill="none"
        stroke="#0284C7"
        strokeWidth={3.5}
        strokeLinecap="round"
      />
      {/* Water arc stream when squeezing */}
      {squeezing && (
        <path
          d="M -25 -11 Q -34 2 -30 22"
          fill="none"
          stroke="#38BDF8"
          strokeWidth={3}
          strokeDasharray="4 3"
          strokeLinecap="round"
        />
      )}
      {/* Screw cap */}
      <rect x={-11} y={0} width={22} height={10} rx={3} fill="#0284C7" stroke="#0F172A" strokeWidth={1.3} />
      {/* Translucent squeeze bottle */}
      <rect x={-22} y={10} width={44} height={56} rx={10} fill="#F8FAFC" stroke="#64748B" strokeWidth={1.8} />
      <rect x={-19} y={24} width={38} height={39} rx={6} fill="url(#bod-water-clean)" />
      <text x={0} y={47} textAnchor="middle" fontSize={12} fontWeight={900} fill="#0369A1">
        dH₂O
      </text>
      <text
        x={0}
        y={82}
        textAnchor="middle"
        fontSize={11.5}
        fontWeight={800}
        fill="#334155"
        direction={svgTextDir(label)}
      >
        {label}
      </text>
    </g>
  );
}

// ---------------------------------------------------------------------------
// Draggable Evaporation Over-Cap Icon (for Tray)
// ---------------------------------------------------------------------------

export function OverCapToolSvg({
  x,
  y,
  remaining,
  highlight = false,
  label,
  onPointerDown,
}: {
  x: number;
  y: number;
  remaining: number;
  highlight?: boolean;
  label: string;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
}) {
  return (
    <g
      transform={`translate(${x}, ${y})`}
      onPointerDown={remaining > 0 ? onPointerDown : undefined}
      style={{ cursor: remaining > 0 ? 'grab' : 'default', opacity: remaining > 0 ? 1 : 0.45 }}
      filter="url(#bod-shadow)"
    >
      <rect x={-34} y={-14} width={68} height={74} rx={12} fill="transparent" />
      {highlight && remaining > 0 && (
        <rect
          x={-30}
          y={-8}
          width={60}
          height={54}
          rx={12}
          fill="none"
          stroke="#10B981"
          strokeWidth={2.4}
          strokeDasharray="5 3"
        />
      )}
      <path
        d="M -22 24 L -22 10 C -22 3 -15 0 0 0 C 15 0 22 3 22 10 L 22 24 C 22 28 12 30 0 30 C -12 30 -22 28 -22 24 Z"
        fill="url(#bod-overcap)"
        stroke="#475569"
        strokeWidth={1.8}
      />
      <text x={0} y={20} textAnchor="middle" fontSize={11.5} fontWeight={900} fill="#0F172A">
        ×{remaining}
      </text>
      <text
        x={0}
        y={48}
        textAnchor="middle"
        fontSize={11.5}
        fontWeight={800}
        fill="#334155"
        direction={svgTextDir(label)}
      >
        {label}
      </text>
    </g>
  );
}

// ---------------------------------------------------------------------------
// Light-Tight Dark 20 °C BOD Incubator with Tactile 5-Day Rotary Dial
// ---------------------------------------------------------------------------

export function DarkIncubatorSvg({
  x,
  y,
  width = 240,
  height = 200,
  lang = 'en',
  blankLoaded,
  sampleLoaded,
  doorClosed,
  incubationDay,
  highlightDrop = false,
  highlightDoor = false,
  highlightDial = false,
  onDoorPointerDown,
  onDialPointerDown,
}: {
  x: number;
  y: number;
  width?: number;
  height?: number;
  lang?: Language;
  blankLoaded: boolean;
  sampleLoaded: boolean;
  doorClosed: boolean;
  incubationDay: number;
  highlightDrop?: boolean;
  highlightDoor?: boolean;
  highlightDial?: boolean;
  onDoorPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  onDialPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
}) {
  const isAr = lang === 'ar';
  // Dial needle angle: Day 0 = -135 deg, Day 5 = +135 deg (clockwise sweep)
  const dialAngleDeg = -135 + (Math.min(5, Math.max(0, incubationDay)) / 5) * 270;
  const dialCx = width - 46;
  const dialCy = height - 64;

  return (
    <g transform={`translate(${x}, ${y})`} filter="url(#bod-shadow)">
      {/* Outer housing */}
      <rect
        x={0}
        y={0}
        width={width}
        height={height}
        rx={16}
        fill="url(#bod-incubator)"
        stroke={highlightDrop ? '#38BDF8' : '#334155'}
        strokeWidth={highlightDrop ? 3 : 2}
      />

      {/* Top digital control strip */}
      <rect x={12} y={10} width={width - 24} height={32} rx={8} fill="#020617" stroke="#334155" strokeWidth={1.2} />
      <text x={22} y={30} fontSize={13} fontWeight={900} fill="#38BDF8">
        20.0 °C
      </text>
      {/* 0 lux dark status LED */}
      <g transform={`translate(${width - 96}, 15)`}>
        <rect
          x={0}
          y={0}
          width={76}
          height={22}
          rx={6}
          fill={doorClosed ? '#064E3B' : '#78350F'}
          stroke={doorClosed ? '#10B981' : '#F59E0B'}
          strokeWidth={1.3}
        />
        <circle cx={12} cy={11} r={4} fill={doorClosed ? '#34D399' : '#FBBF24'} />
        <text
          x={44}
          y={15}
          textAnchor="middle"
          fontSize={11}
          fontWeight={900}
          fill={doorClosed ? '#A7F3D0' : '#FDE68A'}
          direction={isAr && !doorClosed ? 'rtl' : 'ltr'}
        >
          {doorClosed ? '0 lux' : isAr ? 'مفتوح' : 'OPEN'}
        </text>
      </g>

      {/* Left chamber cavity */}
      <rect
        x={14}
        y={50}
        width={width - 106}
        height={height - 64}
        rx={10}
        fill={doorClosed ? '#020617' : '#0F172A'}
        stroke={highlightDrop ? '#38BDF8' : '#475569'}
        strokeWidth={highlightDrop ? 2.4 : 1.5}
        strokeDasharray={highlightDrop ? '6 4' : undefined}
      />

      {/* Interior shelf & bottle slots (visible when door open) */}
      {!doorClosed && (
        <g>
          <rect x={22} y={height - 32} width={width - 122} height={6} rx={3} fill="#475569" />
          {/* Blank slot */}
          <g transform={`translate(${44}, ${height - 108})`}>
            {blankLoaded ? (
              <g>
                <rect x={-14} y={18} width={28} height={54} rx={8} fill="#BAE6FD" stroke="#38BDF8" strokeWidth={1.6} />
                <rect x={-9} y={6} width={18} height={14} rx={4} fill="#F8FAFC" stroke="#64748B" strokeWidth={1.2} />
                <text
                  x={0}
                  y={48}
                  textAnchor="middle"
                  fontSize={isAr ? 8.5 : 10}
                  fontWeight={900}
                  fill="#0369A1"
                  direction={isAr ? 'rtl' : 'ltr'}
                >
                  {isAr ? 'شاهد' : 'BLK'}
                </text>
              </g>
            ) : (
              <rect
                x={-16}
                y={16}
                width={32}
                height={56}
                rx={8}
                fill="none"
                stroke="#64748B"
                strokeWidth={1.5}
                strokeDasharray="4 3"
              />
            )}
          </g>
          {/* Sample slot */}
          <g transform={`translate(${width - 134}, ${height - 108})`}>
            {sampleLoaded ? (
              <g>
                <rect x={-14} y={18} width={28} height={54} rx={8} fill="#7DD3FC" stroke="#0EA5E9" strokeWidth={1.6} />
                <rect x={-9} y={6} width={18} height={14} rx={4} fill="#F8FAFC" stroke="#64748B" strokeWidth={1.2} />
                <text
                  x={0}
                  y={48}
                  textAnchor="middle"
                  fontSize={isAr ? 8.5 : 10}
                  fontWeight={900}
                  fill="#0F172A"
                  direction={isAr ? 'rtl' : 'ltr'}
                >
                  {isAr ? 'عينة' : 'SMP'}
                </text>
              </g>
            ) : (
              <rect
                x={-16}
                y={16}
                width={32}
                height={56}
                rx={8}
                fill="none"
                stroke="#64748B"
                strokeWidth={1.5}
                strokeDasharray="4 3"
              />
            )}
          </g>
        </g>
      )}

      {/* Light-tight dark door overlay (swipeable handle) */}
      <g
        onPointerDown={onDoorPointerDown}
        style={{ cursor: onDoorPointerDown ? 'pointer' : 'default' }}
      >
        {doorClosed ? (
          <g>
            <rect
              x={14}
              y={50}
              width={width - 106}
              height={height - 64}
              rx={10}
              fill="#1E293B"
              stroke="#10B981"
              strokeWidth={2}
            />
            <rect x={width - 108} y={96} width={8} height={42} rx={4} fill="#94A3B8" />
            <text
              x={14 + (width - 106) / 2}
              y={104}
              textAnchor="middle"
              fontSize={13}
              fontWeight={900}
              fill="#34D399"
              direction={isAr ? 'rtl' : 'ltr'}
            >
              {isAr ? 'حجرة مظلمة' : 'DARK CHAMBER'}
            </text>
            <text
              x={14 + (width - 106) / 2}
              y={124}
              textAnchor="middle"
              fontSize={11.5}
              fontWeight={800}
              fill="#CBD5E1"
              direction={isAr ? 'rtl' : 'ltr'}
            >
              {isAr ? `20 °C • يوم ${incubationDay.toFixed(1)} / 5` : `20 °C • Day ${incubationDay.toFixed(1)} / 5`}
            </text>
          </g>
        ) : (
          /* Swung-open door edge tab on left side to swipe shut */
          <g>
            <rect
              x={4}
              y={54}
              width={18}
              height={height - 72}
              rx={6}
              fill={highlightDoor ? '#10B981' : '#334155'}
              stroke={highlightDoor ? '#A7F3D0' : '#64748B'}
              strokeWidth={2}
            />
            {highlightDoor && (
              <text
                x={14 + (width - 106) / 2}
                y={72}
                textAnchor="middle"
                fontSize={12}
                fontWeight={900}
                fill="#34D399"
                direction={isAr ? 'rtl' : 'ltr'}
              >
                {isAr ? '◀ أغلق الباب' : '▶ SHUT DOOR'}
              </text>
            )}
          </g>
        )}
      </g>

      {/* Right-side Tactile 5-Day Rotary Dial */}
      <g
        transform={`translate(${dialCx}, ${dialCy})`}
        onPointerDown={onDialPointerDown}
        style={{ cursor: onDialPointerDown ? 'grab' : 'default' }}
      >
        <circle cx={0} cy={0} r={42} fill="transparent" />
        {highlightDial && (
          <circle
            cx={0}
            cy={0}
            r={38}
            fill="none"
            stroke="#34D399"
            strokeWidth={2.5}
            strokeDasharray="6 4"
          />
        )}
        {/* Day 0..5 ticks */}
        {[0, 1, 2, 3, 4, 5].map((d) => {
          const rad = ((-135 + (d / 5) * 270 - 90) * Math.PI) / 180;
          const tx = Math.cos(rad) * 34;
          const ty = Math.sin(rad) * 34;
          return (
            <text
              key={d}
              x={tx}
              y={ty + 3.5}
              textAnchor="middle"
              fontSize={10.5}
              fontWeight={800}
              fill={incubationDay >= d ? '#34D399' : '#94A3B8'}
              direction={isAr ? 'rtl' : 'ltr'}
            >
              {isAr ? `${d}ي` : `${d}d`}
            </text>
          );
        })}
        {/* Metallic rotary dial face */}
        <circle cx={0} cy={0} r={24} fill="url(#bod-steel)" stroke="#475569" strokeWidth={2} />
        <circle cx={0} cy={0} r={18} fill="#0F172A" />
        {/* Rotatable needle */}
        <g transform={`rotate(${dialAngleDeg})`}>
          <line x1={0} y1={4} x2={0} y2={-16} stroke="#38BDF8" strokeWidth={3.2} strokeLinecap="round" />
          <circle cx={0} cy={-14} r={3} fill="#34D399" />
        </g>
        <text
          x={0}
          y={50}
          textAnchor="middle"
          fontSize={11}
          fontWeight={900}
          fill="#E2E8F0"
          direction={isAr ? 'rtl' : 'ltr'}
        >
          {isAr ? `اليوم ${Math.floor(incubationDay)}/5` : `DAY ${Math.floor(incubationDay)}/5`}
        </text>
      </g>
    </g>
  );
}

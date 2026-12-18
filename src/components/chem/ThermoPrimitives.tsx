import React, { useId, useRef, useState } from 'react';
import { Flame, Lock, Snowflake, Sparkles, TrendingUp } from 'lucide-react';
import type { Language } from '../../types/lab';
import type { LabRunMode } from '../../types/labDiagnostics';
import { getSvgPoint } from './chemEngine';
import {
  MIXING_T0_SEC,
  RUN_DURATION_SEC,
  computeBackExtrapolation,
  type ProbePlacement,
  type ThermalDataPoint,
} from './thermoEngine';

/* -------------------------------------------------------------------------- */
/* 1. CoffeeCupCalorimeterSVG                                                 */
/* -------------------------------------------------------------------------- */

export interface CoffeeCupCalorimeterSVGProps {
  x?: number;
  y?: number;
  scale?: number;
  lang: Language;
  /** Whether the second polystyrene foam cup is nested inside the first */
  secondCupNested: boolean;
  /** Total liquid volume currently inside the cup (0..110 mL) */
  volumeMl: number;
  /** Current live temperature (°C) controlling heat shimmer (>26) & frost/condensation (<18) */
  temperatureC: number;
  /** Whether the insulating lid is snapped onto the calorimeter */
  lidClosed: boolean;
  /** Where the thermometer probe sits ('out' | 'mid' | 'bottom') */
  probePlacement: ProbePlacement;
  /** Live mixing / stirring homogeneity percentage (0..100) */
  stirPct: number;
  /** Vertical stirrer offset (-26..+22) driven by user drag */
  stirOffsetY: number;
  /** Whether undissolved white NH4NO3 crystals sit on the bottom */
  showUndissolvedCrystals?: boolean;
  /** Liquid tint mode */
  liquidTint?: 'water' | 'acid-base' | 'salt';
  /** Highlight rings for Guided Mode */
  highlightNestCup?: boolean;
  highlightRim?: boolean;
  highlightStirrer?: boolean;
  highlightLidPort?: boolean;
  onStirPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  onStirPointerMove?: (e: React.PointerEvent<SVGGElement>) => void;
  onStirPointerUp?: (e: React.PointerEvent<SVGGElement>) => void;
  onLidToggle?: () => void;
}

export const CoffeeCupCalorimeterSVG: React.FC<CoffeeCupCalorimeterSVGProps> = ({
  x = 0,
  y = 0,
  scale = 1,
  lang,
  secondCupNested,
  volumeMl,
  temperatureC,
  lidClosed,
  probePlacement,
  stirPct,
  stirOffsetY,
  showUndissolvedCrystals = false,
  liquidTint = 'water',
  highlightNestCup = false,
  highlightRim = false,
  highlightStirrer = false,
  highlightLidPort = false,
  onStirPointerDown,
  onStirPointerMove,
  onStirPointerUp,
  onLidToggle,
}) => {
  const uid = useId().replace(/:/g, '');
  const isAr = lang === 'ar';
  const fillFrac = Math.max(0, Math.min(1, volumeMl / 115));
  const liquidHeight = fillFrac * 86;
  const liquidTopY = 148 - liquidHeight;

  const isWarm = temperatureC > 26.0;
  const isCold = temperatureC < 18.0;

  const liquidFill =
    liquidTint === 'acid-base'
      ? isWarm
        ? 'rgba(251, 146, 60, 0.34)'
        : 'rgba(186, 230, 253, 0.56)'
      : liquidTint === 'salt'
        ? isCold
          ? 'rgba(125, 211, 252, 0.58)'
          : 'rgba(186, 230, 253, 0.54)'
        : isWarm
          ? 'rgba(251, 191, 36, 0.32)'
          : 'rgba(186, 230, 253, 0.58)';

  const surfaceStroke = isWarm ? '#EA580C' : isCold ? '#0284C7' : '#38BDF8';
  const clampedStirY = Math.max(-24, Math.min(20, stirOffsetY));

  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale})`}
      data-testid="coffee-cup-calorimeter-svg"
      style={{ touchAction: 'none', userSelect: 'none' }}
    >
      <defs>
        <linearGradient id={`foamCup-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#E2E8F0" />
          <stop offset="35%" stopColor="#FFFFFF" />
          <stop offset="78%" stopColor="#F8FAFC" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <linearGradient id={`beakerGlass-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(224,242,254,0.45)" />
          <stop offset="50%" stopColor="rgba(255,255,255,0.12)" />
          <stop offset="100%" stopColor="rgba(186,230,253,0.42)" />
        </linearGradient>
        <radialGradient id={`warmGlow-${uid}`} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="rgba(249,115,22,0.28)" />
          <stop offset="100%" stopColor="rgba(249,115,22,0)" />
        </radialGradient>
        <radialGradient id={`coldGlow-${uid}`} cx="50%" cy="55%" r="55%">
          <stop offset="0%" stopColor="rgba(14,165,233,0.26)" />
          <stop offset="100%" stopColor="rgba(14,165,233,0)" />
        </radialGradient>
        <clipPath id={`cupInner-${uid}`}>
          <path d="M 38,52 L 132,52 L 122,152 Q 85,158 48,152 Z" />
        </clipPath>
      </defs>

      {/* Bench shadow */}
      <ellipse cx="85" cy="176" rx="68" ry="9" fill="rgba(15,23,42,0.15)" />

      {/* Thermal ambient aura */}
      {isWarm && <ellipse cx="85" cy="95" rx="84" ry="74" fill={`url(#warmGlow-${uid})`} />}
      {isCold && <ellipse cx="85" cy="108" rx="84" ry="68" fill={`url(#coldGlow-${uid})`} />}

      {/* Heat shimmer waves when T > 26 °C */}
      {isWarm && (
        <g opacity="0.72" data-testid="calorimeter-heat-shimmer">
          <path
            d="M 58,28 Q 52,16 60,4"
            fill="none"
            stroke="#EA580C"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M 85,22 Q 91,10 83,-2"
            fill="none"
            stroke="#F97316"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M 112,28 Q 106,16 114,4"
            fill="none"
            stroke="#EA580C"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Protective Outer Borosilicate Beaker (400 mL) */}
      <path
        d="M 24,58 L 146,58 L 144,162 Q 144,172 132,172 L 38,172 Q 26,172 26,162 Z"
        fill={`url(#beakerGlass-${uid})`}
        stroke="#64748B"
        strokeWidth="2"
      />

      {/* First Polystyrene Cup */}
      <path
        d="M 32,48 L 138,48 L 126,158 Q 85,165 44,158 Z"
        fill={`url(#foamCup-${uid})`}
        stroke={highlightNestCup ? '#0EA5E9' : '#94A3B8'}
        strokeWidth={highlightNestCup ? 2.6 : 1.6}
      />

      {/* Second Nested Polystyrene Cup (creates trapped insulating air layer) */}
      {secondCupNested && (
        <g data-testid="calorimeter-nested-cup">
          <path
            d="M 36,41 L 134,41 L 123,152 Q 85,158 47,152 Z"
            fill={`url(#foamCup-${uid})`}
            stroke="#64748B"
            strokeWidth="1.6"
          />
          {/* Double rim lip showing nested insulation */}
          <rect x="33" y="38" width="104" height="6" rx="3" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.3" />
          <text
            x="85"
            y="148"
            textAnchor="middle"
            fontSize="7.5"
            fontWeight="800"
            fill="#0F766E"
          >
            {isAr ? 'عزل مزدوج 2×' : '2× Insulated'}
          </text>
        </g>
      )}

      {/* Cutaway cross-section showing liquid level & reaction physics */}
      <g clipPath={`url(#cupInner-${uid})`}>
        <rect x="36" y="50" width="98" height="108" fill="rgba(241,245,249,0.72)" />
        {volumeMl > 0 && (
          <g>
            <rect
              x="36"
              y={liquidTopY}
              width="98"
              height={liquidHeight + 16}
              fill={liquidFill}
            />
            <ellipse
              cx="85"
              cy={liquidTopY}
              rx="45"
              ry="4.2"
              fill={liquidFill}
              stroke={surfaceStroke}
              strokeWidth="1.6"
            />
          </g>
        )}

        {/* Undissolved NH4NO3 crystals settled at bottom when stirring is insufficient */}
        {showUndissolvedCrystals && stirPct < 65 && (
          <g data-testid="calorimeter-undissolved-crystals" opacity={Math.max(0.2, 1 - stirPct / 70)}>
            <circle cx="64" cy="147" r="3" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.9" />
            <circle cx="72" cy="149" r="3.4" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="0.9" />
            <circle cx="81" cy="148" r="2.8" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.9" />
            <circle cx="92" cy="149" r="3.2" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="0.9" />
            <circle cx="101" cy="147" r="2.6" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.9" />
          </g>
        )}
      </g>

      {/* Subtle glass graduation ticks on outer beaker */}
      {[82, 104, 126, 148].map((tickY) => (
        <line key={tickY} x1="131" y1={tickY} x2="140" y2={tickY} stroke="#94A3B8" strokeWidth="1.2" />
      ))}

      {/* Pour drop highlight rim when open */}
      {highlightRim && (
        <ellipse
          cx="85"
          cy={secondCupNested ? 41 : 48}
          rx="55"
          ry="9"
          fill="none"
          stroke="#0EA5E9"
          strokeWidth="2.2"
          strokeDasharray="5 3"
        />
      )}

      {/* Cool Condensation Droplets on Exterior Wall when T < 18 °C */}
      {isCold && (
        <g data-testid="calorimeter-condensation">
          {[
            [33, 98, 2.5],
            [38, 122, 3.0],
            [44, 142, 2.4],
            [135, 92, 2.8],
            [131, 118, 3.1],
            [126, 138, 2.4],
            [62, 128, 2.1],
            [106, 114, 2.3],
          ].map(([dx, dy, r], idx) => (
            <ellipse
              key={idx}
              cx={dx}
              cy={dy}
              rx={r * 0.8}
              ry={r * 1.15}
              fill="#38BDF8"
              fillOpacity="0.65"
              stroke="#0284C7"
              strokeWidth="0.7"
            />
          ))}
        </g>
      )}

      {/* Interactive Wire Loop Stirrer (drag up/down) */}
      <g
        data-testid="calorimeter-stirrer-handle"
        transform={`translate(62, ${clampedStirY})`}
        onPointerDown={onStirPointerDown}
        onPointerMove={onStirPointerMove}
        onPointerUp={onStirPointerUp}
        style={{ touchAction: 'none', userSelect: 'none' }}
        className="cursor-ns-resize"
      >
        <rect x="-20" y="-16" width="40" height="72" fill="transparent" />
        {/* Wire shaft extending into liquid */}
        <line x1="0" y1="8" x2="0" y2="112" stroke="#475569" strokeWidth="2.5" strokeLinecap="round" />
        {/* Submerged ring loop */}
        <ellipse
          cx="0"
          cy="112"
          rx="14"
          ry="4"
          fill="none"
          stroke="#475569"
          strokeWidth="2.2"
        />
        {/* Top loop grip */}
        <circle
          cx="0"
          cy="4"
          r="9"
          fill={highlightStirrer ? '#E0F2FE' : '#F1F5F9'}
          stroke={highlightStirrer ? '#0284C7' : '#334155'}
          strokeWidth={highlightStirrer ? 2.6 : 2}
        />
        <text
          x="0"
          y="-10"
          textAnchor="middle"
          fontSize="7.5"
          fontWeight="800"
          fill={highlightStirrer ? '#0369A1' : '#334155'}
        >
          {isAr ? 'محرّك' : 'Stir'}
        </text>
      </g>

      {/* Insulating Dark Lid with Two Ports (tap fallback toggles lid) */}
      {lidClosed && (
        <g
          data-testid="calorimeter-lid-seated"
          role="button"
          tabIndex={0}
          aria-label={isAr ? 'فتح الغطاء العازل' : 'Remove insulated lid'}
          onClick={onLidToggle}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onLidToggle?.();
            }
          }}
          className="cursor-pointer"
        >
          <path
            d="M 28,44 L 142,44 L 138,31 Q 85,26 32,31 Z"
            fill="#334155"
            stroke="#0F172A"
            strokeWidth="1.6"
          />
          {/* Stirrer port grommet (left) */}
          <ellipse cx="62" cy="34" rx="7" ry="2.8" fill="#0F172A" stroke="#94A3B8" strokeWidth="1" />
          {/* Thermometer probe port grommet (right) */}
          <ellipse
            cx="106"
            cy="34"
            rx="7"
            ry="2.8"
            fill={highlightLidPort ? '#0EA5E9' : '#0F172A'}
            stroke={highlightLidPort ? '#BAE6FD' : '#94A3B8'}
            strokeWidth="1.3"
          />
        </g>
      )}

      {/* Inserted stainless-steel thermometer probe tip inside cup */}
      {probePlacement !== 'out' && (
        <g data-testid={`calorimeter-probe-${probePlacement}`}>
          <rect
            x="104"
            y={probePlacement === 'bottom' ? 32 : 24}
            width="4.2"
            height={probePlacement === 'bottom' ? 122 : 90}
            rx="2"
            fill="#CBD5E1"
            stroke="#475569"
            strokeWidth="1"
          />
          {/* Bottom-contact warning ring */}
          {probePlacement === 'bottom' && (
            <circle cx="106" cy="152" r="8" fill="none" stroke="#DC2626" strokeWidth="2" strokeDasharray="2 2" />
          )}
        </g>
      )}

      {/* Compact live mixing / homogeneity meter along bottom-right of beaker */}
      <g transform="translate(24, 180)">
        <rect x="0" y="0" width="122" height="10" rx="5" fill="#E2E8F0" />
        <rect
          x="0"
          y="0"
          width={Math.max(0, Math.min(122, (stirPct / 100) * 122))}
          height="10"
          rx="5"
          fill={stirPct >= 70 ? '#059669' : '#F59E0B'}
        />
        <text x="61" y="21" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#334155">
          {isAr
            ? `التجانس: ${Math.round(stirPct)}%`
            : `Mixing: ${Math.round(stirPct)}%`}
        </text>
      </g>

      {/* Beaker outer wall spec badge */}
      <text
        x="85"
        y="94"
        textAnchor="middle"
        fontSize="8.5"
        fontWeight="900"
        fill="#475569"
        direction="ltr"
        opacity="0.78"
      >
        {volumeMl > 0 ? `${volumeMl.toFixed(0)} mL` : isAr ? 'المسعر' : 'Calorimeter'}
      </text>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. DigitalThermometerSVG                                                   */
/* -------------------------------------------------------------------------- */

export interface DigitalThermometerSVGProps {
  x: number;
  y: number;
  lang: Language;
  temperatureC: number;
  trend: 'up' | 'down' | 'flat';
  probePlacement?: ProbePlacement;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerMove?: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerUp?: (e: React.PointerEvent<SVGGElement>) => void;
  highlight?: boolean;
}

export const DigitalThermometerSVG: React.FC<DigitalThermometerSVGProps> = ({
  x,
  y,
  lang,
  temperatureC,
  trend,
  probePlacement = 'out',
  onPointerDown,
  onPointerMove,
  onPointerUp,
  highlight = false,
}) => {
  const isAr = lang === 'ar';
  const arrow = trend === 'up' ? '▲' : trend === 'down' ? '▼' : '•';
  const arrowColor =
    trend === 'up' ? '#F97316' : trend === 'down' ? '#38BDF8' : '#34D399';
  const bottomBias = probePlacement === 'bottom';

  return (
    <g
      data-testid="digital-thermometer-svg"
      transform={`translate(${x}, ${y})`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      style={{ touchAction: 'none', userSelect: 'none' }}
      className="cursor-grab active:cursor-grabbing"
    >
      <rect x="-36" y="-56" width="72" height="126" fill="transparent" />

      {/* Stainless steel stem */}
      <rect x="-2.4" y="2" width="4.8" height="58" rx="2.4" fill="#CBD5E1" stroke="#475569" strokeWidth="1.2" />
      <path d="M -2.4,56 L 2.4,56 L 0,66 Z" fill="#475569" />

      {/* Head housing */}
      <rect
        x="-30"
        y="-46"
        width="60"
        height="50"
        rx="10"
        fill="#1E293B"
        stroke={bottomBias ? '#DC2626' : highlight ? '#0EA5E9' : '#475569'}
        strokeWidth={bottomBias || highlight ? 2.6 : 1.6}
      />
      {/* High-contrast LCD screen */}
      <rect x="-24" y="-39" width="48" height="27" rx="5" fill="#0B2239" stroke="#334155" strokeWidth="1" />

      <text
        x="10"
        y="-21"
        textAnchor="end"
        fontSize="10.8"
        fontWeight="800"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        fill={bottomBias ? '#FCA5A5' : '#E0F2FE'}
        direction="ltr"
        data-testid="thermometer-lcd-readout"
      >
        {temperatureC.toFixed(2)}
      </text>

      {/* Unit cleanly separated to the right of digits */}
      <text
        x="11.5"
        y="-22"
        textAnchor="start"
        fontSize="6.8"
        fontWeight="800"
        fill="#7DD3FC"
        direction="ltr"
      >
        °C
      </text>

      {/* Live trend arrow cleanly in bottom-left of LCD */}
      <text
        x="-20"
        y="-14"
        fontSize="7"
        fontWeight="900"
        fill={arrowColor}
        direction="ltr"
      >
        {arrow}
      </text>

      <text x="0" y="-1" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#94A3B8">
        {bottomBias
          ? isAr
            ? 'ملامسة القاع!'
            : 'Wall Bias!'
          : isAr
            ? 'محرار رقمي'
            : 'Digital Probe'}
      </text>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. LiveTempTimePlotSVG (Interactive Back-Extrapolation in Scene 4)         */
/* -------------------------------------------------------------------------- */

export interface LiveTempTimePlotSVGProps {
  title: { ar: string; en: string };
  points: ThermalDataPoint[];
  lang: Language;
  currentTimeSec?: number;
  yMinC?: number;
  yMaxC?: number;
  accentColor?: string;
  /** Enables interactive 2-point dragging on the cooling/warming tail in Scene 4 */
  interactiveExtrapolation?: boolean;
  t1Sec?: number;
  t2Sec?: number;
  onChangeTailAnchors?: (t1Sec: number, t2Sec: number) => void;
  testId?: string;
  width?: number;
  height?: number;
}

export const LiveTempTimePlotSVG: React.FC<LiveTempTimePlotSVGProps> = ({
  title,
  points,
  lang,
  currentTimeSec,
  yMinC = 14,
  yMaxC = 44,
  accentColor = '#0284C7',
  interactiveExtrapolation = false,
  t1Sec = 65,
  t2Sec = 155,
  onChangeTailAnchors,
  testId = 'live-temp-time-plot',
  width = 380,
  height = 200,
}) => {
  const isAr = lang === 'ar';
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragHandle, setDragHandle] = useState<'p1' | 'p2' | null>(null);

  const padL = 42;
  const padR = 16;
  const padT = 12;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const toX = (t: number) => padL + (Math.max(0, Math.min(RUN_DURATION_SEC, t)) / RUN_DURATION_SEC) * plotW;
  const toY = (temp: number) =>
    padT + plotH - ((Math.max(yMinC, Math.min(yMaxC, temp)) - yMinC) / Math.max(1, yMaxC - yMinC)) * plotH;

  const visiblePoints =
    currentTimeSec !== undefined
      ? points.filter((p) => p.tSec <= currentTimeSec + 0.01)
      : points;

  const pathD = visiblePoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.tSec).toFixed(1)},${toY(p.tempC).toFixed(1)}`)
    .join(' ');

  const fit =
    interactiveExtrapolation && points.length >= 40
      ? computeBackExtrapolation(points, t1Sec, t2Sec, MIXING_T0_SEC)
      : null;

  const yTicks: number[] = [];
  const span = yMaxC - yMinC;
  const step = span <= 14 ? 2 : span <= 22 ? 4 : 5;
  for (let v = Math.ceil(yMinC / step) * step; v <= yMaxC; v += step) {
    yTicks.push(v);
  }

  const handlePointerMove = (e: React.PointerEvent<SVGCircleElement>) => {
    if (!dragHandle || !onChangeTailAnchors) return;
    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
      pointerType: e.pointerType,
      fallbackViewBox: { width, height },
    });
    const rawT = Math.round(((pt.x - padL) / plotW) * RUN_DURATION_SEC);
    if (dragHandle === 'p1') {
      const clampedT1 = Math.max(40, Math.min(t2Sec - 15, rawT));
      onChangeTailAnchors(clampedT1, t2Sec);
    } else {
      const clampedT2 = Math.max(t1Sec + 15, Math.min(RUN_DURATION_SEC, rawT));
      onChangeTailAnchors(t1Sec, clampedT2);
    }
  };

  return (
    <div className="w-full space-y-1.5" data-testid={`${testId}-wrapper`}>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 px-1">
        <span className="text-[11px] font-extrabold text-slate-900 leading-tight">
          {title[lang]}
        </span>
        {fit && (
          <span
            dir="ltr"
            data-testid={`${testId}-extrap-readout`}
            className="text-[11px] font-extrabold font-lab-mono text-teal-700 bg-teal-50 border border-teal-200 rounded-md px-1.5 py-0.5"
          >
            T₀={fit.tExtrapC.toFixed(2)}°C (ΔT={fit.deltaTC >= 0 ? '+' : ''}
            {fit.deltaTC.toFixed(2)})
          </span>
        )}
      </div>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block rounded-xl border border-slate-200 bg-white select-none"
        style={{ touchAction: 'none', direction: 'ltr' }}
        data-testid={testId}
        role="img"
        aria-label={title[lang]}
      >
        {/* Plot area background */}
        <rect x={padL} y={padT} width={plotW} height={plotH} fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />

      {/* Horizontal grid & Y axis labels */}
      {yTicks.map((val) => {
        const yy = toY(val);
        return (
          <g key={val}>
            <line x1={padL} y1={yy} x2={padL + plotW} y2={yy} stroke="#E2E8F0" strokeWidth="0.9" />
            <text
              x={padL - 5}
              y={yy + 3}
              textAnchor="end"
              fontSize="8.5"
              fontWeight="700"
              fill="#64748B"
              direction="ltr"
            >
              {val}°
            </text>
          </g>
        );
      })}

      {/* X axis ticks */}
      {[0, 20, 60, 100, 140, 180].map((tVal) => {
        const xx = toX(tVal);
        return (
          <g key={tVal}>
            <line x1={xx} y1={padT + plotH} x2={xx} y2={padT + plotH + 4} stroke="#94A3B8" strokeWidth="1" />
            <text
              x={xx}
              y={padT + plotH + 13}
              textAnchor="middle"
              fontSize="8.2"
              fontWeight="700"
              fill={tVal === MIXING_T0_SEC ? '#0F766E' : '#64748B'}
              direction="ltr"
            >
              {tVal === MIXING_T0_SEC ? 't₀' : `${tVal}s`}
            </text>
          </g>
        );
      })}

      {/* Axis titles */}
      <text
        x={padL + plotW / 2}
        y={height - 4}
        textAnchor="middle"
        fontSize="8.5"
        fontWeight="700"
        fill="#475569"
      >
        {isAr ? 'الزمن (ثانية)' : 'Time (s)'}
      </text>

      {/* Vertical dashed mixing marker at t0 = 20 s */}
      <line
        x1={toX(MIXING_T0_SEC)}
        y1={padT}
        x2={toX(MIXING_T0_SEC)}
        y2={padT + plotH}
        stroke="#0D9488"
        strokeWidth="1.3"
        strokeDasharray="4 3"
      />

      {/* Main recorded T(t) curve */}
      {visiblePoints.length >= 2 && (
        <path
          d={pathD}
          fill="none"
          stroke={accentColor}
          strokeWidth="2.3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}

      {/* Current live head marker */}
      {visiblePoints.length >= 1 && !interactiveExtrapolation && (
        <circle
          cx={toX(visiblePoints[visiblePoints.length - 1].tSec)}
          cy={toY(visiblePoints[visiblePoints.length - 1].tempC)}
          r="3.6"
          fill={accentColor}
          stroke="#FFFFFF"
          strokeWidth="1.3"
        />
      )}

      {/* Interactive Back-Extrapolation Line & Draggable Tail Anchors */}
      {fit && (
        <g data-testid={`${testId}-extrap-line`}>
          <line
            x1={toX(MIXING_T0_SEC)}
            y1={toY(fit.tExtrapC)}
            x2={toX(fit.t2Sec)}
            y2={toY(fit.t2TempC)}
            stroke="#0F766E"
            strokeWidth="2"
            strokeDasharray="5 3"
          />
          {/* T_extrap intersection diamond at t0 */}
          <circle
            cx={toX(MIXING_T0_SEC)}
            cy={toY(fit.tExtrapC)}
            r="4.5"
            fill="#0F766E"
            stroke="#FFFFFF"
            strokeWidth="1.5"
          />
          {/* Draggable handle 1 */}
          <circle
            data-testid={`${testId}-handle-t1`}
            cx={toX(fit.t1Sec)}
            cy={toY(fit.t1TempC)}
            r="7.5"
            fill="#14B8A6"
            stroke="#0F172A"
            strokeWidth="1.6"
            className="cursor-ew-resize"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              setDragHandle('p1');
            }}
            onPointerMove={handlePointerMove}
            onPointerUp={(e) => {
              if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
              setDragHandle(null);
            }}
          />
          {/* Draggable handle 2 */}
          <circle
            data-testid={`${testId}-handle-t2`}
            cx={toX(fit.t2Sec)}
            cy={toY(fit.t2TempC)}
            r="7.5"
            fill="#14B8A6"
            stroke="#0F172A"
            strokeWidth="1.6"
            className="cursor-ew-resize"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              setDragHandle('p2');
            }}
            onPointerMove={handlePointerMove}
            onPointerUp={(e) => {
              if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
              setDragHandle(null);
            }}
          />
        </g>
      )}
      </svg>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. ThermoRealityBridgeCard (جسر الواقع للكيمياء الحرارية)                  */
/* -------------------------------------------------------------------------- */

export interface ThermoRealityBridgeCardProps {
  lang: Language;
  mode: LabRunMode;
  submitted: boolean;
}

export const ThermoRealityBridgeCard: React.FC<ThermoRealityBridgeCardProps> = ({
  lang,
  mode,
  submitted,
}) => {
  const isAr = lang === 'ar';
  const [activeHotspot, setActiveHotspot] = useState<'extrap' | 'neut' | 'coldpack'>('extrap');
  const [curveImgFailed, setCurveImgFailed] = useState(false);
  const [setupImgFailed, setSetupImgFailed] = useState(false);
  const isLocked = mode === 'realistic' && !submitted;

  return (
    <section
      data-testid="thermo-reality-bridge"
      aria-label={isAr ? 'جسر الواقع الحراري' : 'Thermochemistry Reality Bridge'}
      className="rounded-2xl border border-sky-200 bg-gradient-to-br from-white via-sky-50/50 to-slate-50 p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
              {isAr ? 'جسر الواقع المخبري (Reality Bridge)' : 'Thermochemistry Reality Bridge'}
            </h3>
            <p className="text-[11px] font-semibold text-slate-500">
              {isAr
                ? 'اربط منحنيات المسعر بالظواهر الحقيقية والتبريد النيوتني'
                : 'Connect calorimeter curves to real-world Newtonian heat loss & enthalpy'}
            </p>
          </div>
        </div>
        {isLocked && (
          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 border border-amber-300 px-2.5 py-1 text-[11px] font-extrabold text-amber-900 shrink-0">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            {isAr ? 'مقفل حتى التسليم' : 'Locked Until Submit'}
          </span>
        )}
      </div>

      {isLocked ? (
        <div
          data-testid="thermo-reality-bridge-locked"
          className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 p-4 text-center space-y-1"
        >
          <p className="text-xs font-extrabold text-amber-950">
            {isAr
              ? 'وضع الاختبار الواقعي يُخفي الإرشادات البصرية مؤقتاً'
              : 'Realistic Exam Mode locks reference diagrams until submission'}
          </p>
          <p className="text-[11px] font-semibold text-amber-800">
            {isAr
              ? 'اعتمد قيم ΔH النهائية لفتح جسر الواقع وشرح الاستقراء الخطي العكسي.'
              : 'Submit your ΔH_neut and ΔH_sol calculations to unlock real-world calorimetry references.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Image Slot 1: Back-extrapolation curve */}
            <div className="rounded-xl border border-slate-200 bg-white p-2.5">
              <div className="relative rounded-lg overflow-hidden bg-slate-100 h-40 sm:h-44 flex items-center justify-center mb-2">
                {!curveImgFailed ? (
                  <img
                    src="/images/atlas/calorimetry-extrapolation-curve.webp"
                    alt={isAr ? 'منحنى الاستقراء الخطي العكسي للمسعر' : 'Calorimetry back-extrapolation curve'}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                    onError={() => setCurveImgFailed(true)}
                  />
                ) : (
                  <svg viewBox="0 0 240 150" className="w-full h-full" role="img" aria-label={isAr ? 'رسم الاستقراء الخطي العكسي' : 'Back-extrapolation diagram'}>
                    <rect width="240" height="150" fill="#F8FAFC" />
                    <line x1="36" y1="120" x2="218" y2="120" stroke="#64748B" strokeWidth="1.5" />
                    <line x1="36" y1="22" x2="36" y2="120" stroke="#64748B" strokeWidth="1.5" />
                    <line x1="68" y1="22" x2="68" y2="120" stroke="#0D9488" strokeWidth="1.4" strokeDasharray="4 3" />
                    <path d="M 38,104 L 68,104 C 78,104 82,42 98,42 L 210,58" fill="none" stroke="#0284C7" strokeWidth="2.6" />
                    <line x1="68" y1="36" x2="210" y2="58" stroke="#EA580C" strokeWidth="2" strokeDasharray="5 3" />
                    <circle cx="68" cy="36" r="4.5" fill="#EA580C" />
                    <text x="68" y="135" textAnchor="middle" fontSize="9" fontWeight="800" fill="#0F766E" direction="ltr">t₀</text>
                    <text x="78" y="31" fontSize="9" fontWeight="800" fill="#C2410C" direction="ltr">T_extrap</text>
                    <text x="128" y="135" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#475569">
                      {isAr ? 'الاستقراء العكسي يعوّض الفقد' : 'Extrapolation corrects heat loss'}
                    </text>
                  </svg>
                )}
              </div>
              <p className="text-[11px] font-bold text-slate-700 leading-snug">
                {isAr
                  ? 'يعوّض مدّ الذيل الخطي إلى زمن الخلط t₀ الفقد الحراري الحتمي خلال الثواني الأولى.'
                  : 'Extending the linear post-mixing cooling tail back to t₀ recovers the instantaneous heat-loss-corrected peak.'}
              </p>
            </div>

            {/* Image Slot 2: Coffee-cup calorimeter setup */}
            <div className="rounded-xl border border-slate-200 bg-white p-2.5">
              <div className="relative rounded-lg overflow-hidden bg-slate-100 h-40 sm:h-44 flex items-center justify-center mb-2">
                {!setupImgFailed ? (
                  <img
                    src="/images/atlas/coffee-cup-calorimeter-setup.webp"
                    alt={isAr ? 'إعداد المسعر المزدوج بالبوليسترين' : 'Double-walled coffee-cup calorimeter setup'}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                    onError={() => setSetupImgFailed(true)}
                  />
                ) : (
                  <svg viewBox="0 0 240 150" className="w-full h-full" role="img" aria-label={isAr ? 'مقطع عرضي للمسعر المزدوج' : 'Cross-section of double-cup calorimeter'}>
                    <rect width="240" height="150" fill="#F8FAFC" />
                    <path d="M 70,38 L 170,38 L 164,126 L 76,126 Z" fill="#E0F2FE" fillOpacity="0.4" stroke="#64748B" strokeWidth="2" />
                    <path d="M 80,32 L 160,32 L 150,118 L 90,118 Z" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.6" />
                    <path d="M 86,28 L 154,28 L 146,112 L 94,112 Z" fill="#F8FAFC" stroke="#64748B" strokeWidth="1.4" />
                    <rect x="92" y="68" width="56" height="42" fill="rgba(2,132,199,0.28)" />
                    <rect x="76" y="21" width="88" height="9" rx="3" fill="#334155" />
                    <rect x="134" y="6" width="4" height="86" rx="2" fill="#475569" />
                    <line x1="102" y1="8" x2="102" y2="96" stroke="#334155" strokeWidth="2" />
                    <text x="120" y="140" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#0F172A">
                      {isAr ? 'كوب مزدوج + غطاء عازل + مسبار' : 'Double Cup + Lid + Mid-Depth Probe'}
                    </text>
                  </svg>
                )}
              </div>
              <p className="text-[11px] font-bold text-slate-700 leading-snug">
                {isAr
                  ? 'طبقة الهواء المحصورة بين الكوبين تمنع التوصيل، والغطاء يمنع التبخر وفقدان الحرارة بالحمل.'
                  : 'Trapped air between nested foam cups cuts conduction; the lid prevents convective & evaporative loss.'}
              </p>
            </div>
          </div>

          {/* 3 Interactive Scientific Hotspots */}
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label={isAr ? 'نقاط الربط العلمي' : 'Scientific hotspots'}>
            {(
              [
                {
                  id: 'extrap',
                  icon: TrendingUp,
                  ar: '1) لماذا الاستقراء عند t₀؟',
                  en: '1) Why Back-Extrapolate to t₀?',
                },
                {
                  id: 'neut',
                  icon: Flame,
                  ar: '2) ثبات ΔH_neut = −57.3 kJ/mol',
                  en: '2) Constant ΔH_neut = −57.3 kJ/mol',
                },
                {
                  id: 'coldpack',
                  icon: Snowflake,
                  ar: '3) كمادات التبريد الفورية (NH₄NO₃)',
                  en: '3) Instant Cold Packs (NH₄NO₃)',
                },
              ] as const
            ).map((h) => {
              const Icon = h.icon;
              const active = activeHotspot === h.id;
              return (
                <button
                  key={h.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveHotspot(h.id)}
                  className={`h-8 px-3 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{h[lang]}</span>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs font-semibold text-slate-700 leading-relaxed">
            {activeHotspot === 'extrap' &&
              (isAr ? (
                <>
                  وفق قانون نيوتن للتبريد{' '}
                  <span dir="ltr" className="inline-block font-lab-mono font-bold">
                    dT/dt = −k(T − T_room)
                  </span>{' '}
                  يفقد المسعر حرارة أثناء زمن الامتزاج نفسه، لذا يكون أعلى رقم ظاهر أقل من الحقيقي. استقراء الجزء الخطي بعد تمام التفاعل رجوعاً إلى{' '}
                  <span dir="ltr" className="inline-block font-lab-mono font-bold">
                    t₀ = 20 s
                  </span>{' '}
                  يستعيد الدرجة النظرية دون فقد.
                </>
              ) : (
                'Under Newton’s law of cooling (dT/dt = -k(T - T_room)), heat leaks continuously during equilibration so the raw peak undershoots the true adiabatic jump. Back-extrapolating the linear cooling tail to t₀ = 20 s corrects this loss.'
              ))}
            {activeHotspot === 'neut' &&
              (isAr ? (
                <>
                  تشترك جميع تفاعلات تعادل الحمض القوي والقاعدة القوية في المعادلة الأيونية الصافية{' '}
                  <span dir="ltr" className="inline-block font-lab-mono font-bold">
                    H⁺(aq) + OH⁻(aq) → H₂O(l)
                  </span>
                  ، لذلك تبقى قيمة{' '}
                  <span dir="ltr" className="inline-block font-lab-mono font-bold">
                    ΔH_neut ≈ −57.3 kJ/mol
                  </span>{' '}
                  ثابتة سواء استخدمت{' '}
                  <span dir="ltr" className="inline-block font-lab-mono">
                    HCl
                  </span>{' '}
                  أو{' '}
                  <span dir="ltr" className="inline-block font-lab-mono">
                    HNO₃
                  </span>{' '}
                  مع{' '}
                  <span dir="ltr" className="inline-block font-lab-mono">
                    NaOH
                  </span>
                  .
                </>
              ) : (
                'All strong acid + strong base reactions share the identical net ionic equation H⁺(aq) + OH⁻(aq) → H₂O(l). Because spectator ions remain unchanged, ΔH_neut stays constant at approximately -57.30 kJ/mol.'
              ))}
            {activeHotspot === 'coldpack' &&
              (isAr ? (
                <>
                  تعتمد كمادات التبريد الطبية الفورية على نفس مبدأ المرحلة 3: كيس ماء يُكسر داخل حبيبات{' '}
                  <span dir="ltr" className="inline-block font-lab-mono font-bold">
                    NH₄NO₃
                  </span>
                  ، حيث تمتص عملية تفكك الشبكة البلورية حرارة من الماء والجلد (
                  <span dir="ltr" className="inline-block font-lab-mono font-bold">
                    ΔH_sol = +25.70 kJ/mol
                  </span>
                  ) مما يخفض الحرارة بسرعة دون ثلج.
                </>
              ) : (
                'Instant medical cold packs exploit the exact Scene 3 chemistry: rupturing an inner water pouch dissolves solid NH₄NO₃ endothermically (ΔH_sol = +25.70 kJ/mol), drawing heat rapidly from surrounding skin.'
              ))}
          </div>
        </div>
      )}
    </section>
  );
};

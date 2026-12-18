import React from 'react';
import type { PipetteLoadKind } from '../../engine/disinfectantEngine';
import type { Language } from '../../types/lab';

/**
 * Ensures mixed Arabic/Latin SVG labels avoid bidirectional punctuation glitches
 * inside RTL/LTR SVG viewports.
 */
export function svgTextDir(text: string): {
  direction: 'rtl' | 'ltr';
  unicodeBidi: 'embed';
} {
  const hasArabic = /[\u0600-\u06FF]/.test(text);
  return {
    direction: hasArabic ? 'rtl' : 'ltr',
    unicodeBidi: 'embed',
  };
}

export const DisinfectantSvgDefs: React.FC = () => (
  <defs>
    {/* Brushed 316L Stainless Steel surface coupon */}
    <linearGradient id="de-steel-disc" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stopColor="#f1f5f9" />
      <stop offset="30%" stopColor="#cbd5e1" />
      <stop offset="55%" stopColor="#e2e8f0" />
      <stop offset="80%" stopColor="#94a3b8" />
      <stop offset="100%" stopColor="#cbd5e1" />
    </linearGradient>
    <radialGradient id="de-steel-radial" cx="38%" cy="35%" r="65%">
      <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
      <stop offset="55%" stopColor="#cbd5e1" stopOpacity="0.5" />
      <stop offset="100%" stopColor="#64748b" stopOpacity="0.55" />
    </radialGradient>

    {/* Glass tube refraction */}
    <linearGradient id="de-glass-tube" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stopColor="#ffffff" stopOpacity="0.72" />
      <stop offset="22%" stopColor="#e2e8f0" stopOpacity="0.22" />
      <stop offset="76%" stopColor="#cbd5e1" stopOpacity="0.14" />
      <stop offset="100%" stopColor="#ffffff" stopOpacity="0.6" />
    </linearGradient>

    {/* BSA amber protein solution */}
    <linearGradient id="de-bsa-liquid" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stopColor="#fde68a" stopOpacity="0.88" />
      <stop offset="100%" stopColor="#d97706" stopOpacity="0.85" />
    </linearGradient>

    {/* Standardized ATCC suspension (cloudy cream) */}
    <linearGradient id="de-atcc-liquid" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stopColor="#fef9c3" stopOpacity="0.92" />
      <stop offset="100%" stopColor="#fde047" stopOpacity="0.75" />
    </linearGradient>

    {/* Disinfectant clear sky tint */}
    <linearGradient id="de-disinfectant-liquid" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.88" />
      <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.78" />
    </linearGradient>

    {/* D/E Neutralizing Broth (iconic deep purple-violet) */}
    <linearGradient id="de-neutralizer-purple" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stopColor="#9333ea" stopOpacity="0.92" />
      <stop offset="100%" stopColor="#581c87" stopOpacity="0.96" />
    </linearGradient>

    {/* TSA Agar gel */}
    <radialGradient id="de-tsa-agar" cx="42%" cy="38%" r="60%">
      <stop offset="0%" stopColor="#fef9c3" />
      <stop offset="65%" stopColor="#fde68a" />
      <stop offset="100%" stopColor="#fcd34d" />
    </radialGradient>

    {/* Workbench surface */}
    <linearGradient id="de-bench-bg" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stopColor="#f8fafc" />
      <stop offset="100%" stopColor="#e2e8f0" />
    </linearGradient>

    {/* Laminar airflow blue glow */}
    <linearGradient id="de-airflow-glow" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.22" />
      <stop offset="100%" stopColor="#0284c7" stopOpacity="0.06" />
    </linearGradient>
  </defs>
);

export const StainlessCouponCarrierSvg: React.FC<{
  x: number;
  y: number;
  scale?: number;
  label: string;
  subLabel?: string;
  hasBsa: boolean;
  hasInoculum: boolean;
  driedPct: number;
  hasDisinfectant: boolean;
  couponRemoved?: boolean;
  highlight?: boolean;
  isControl?: boolean;
}> = ({
  x,
  y,
  scale = 1,
  label,
  subLabel,
  hasBsa,
  hasInoculum,
  driedPct,
  hasDisinfectant,
  couponRemoved = false,
  highlight = false,
  isControl = false,
}) => {
  const isWet = hasInoculum && driedPct < 99;
  const isDryFilm = hasInoculum && driedPct >= 99;

  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      {/* Petri carrier base */}
      <ellipse cx={0} cy={4} rx={52} ry={28} fill="#cbd5e1" opacity={0.45} />
      <ellipse
        cx={0}
        cy={0}
        rx={50}
        ry={26}
        fill="#f8fafc"
        stroke={highlight ? '#0284c7' : isControl ? '#0d9488' : '#94a3b8'}
        strokeWidth={highlight ? 2.6 : 1.6}
      />
      <ellipse cx={0} cy={-2} rx={45} ry={22} fill="#e2e8f0" opacity={0.35} />

      {/* 316L Brushed Stainless-Steel 2 cm Disc */}
      {!couponRemoved && (
        <g>
          <ellipse cx={0} cy={1} rx={27} ry={15} fill="#64748b" opacity={0.35} />
          <ellipse
            cx={0}
            cy={-2}
            rx={26}
            ry={14}
            fill="url(#de-steel-disc)"
            stroke="#475569"
            strokeWidth={1.2}
          />
          <ellipse cx={0} cy={-2} rx={24} ry={12.5} fill="url(#de-steel-radial)" />
          {/* Brushed hairline grooves */}
          <line x1={-19} y1={-6} x2={19} y2={-6} stroke="#94a3b8" strokeWidth={0.6} opacity={0.65} />
          <line x1={-22} y1={-2} x2={22} y2={-2} stroke="#ffffff" strokeWidth={0.6} opacity={0.7} />
          <line x1={-18} y1={2} x2={18} y2={2} stroke="#94a3b8" strokeWidth={0.6} opacity={0.6} />

          {/* BSA Soil Tint */}
          {hasBsa && !hasInoculum && (
            <ellipse cx={0} cy={-2} rx={12} ry={6.5} fill="#f59e0b" opacity={0.48} />
          )}

          {/* Wet inoculum droplet */}
          {isWet && (
            <g>
              <ellipse
                cx={0}
                cy={-2}
                rx={14}
                ry={7.5}
                fill="#fef08a"
                stroke="#ca8a04"
                strokeWidth={0.9}
                opacity={0.85}
              />
              <ellipse cx={-4} cy={-4} rx={4} ry={1.8} fill="#ffffff" opacity={0.85} />
            </g>
          )}

          {/* Dried microbial biofilm on 316L steel */}
          {isDryFilm && !hasDisinfectant && (
            <ellipse
              cx={0}
              cy={-2}
              rx={13}
              ry={7}
              fill="#fde68a"
              stroke="#d97706"
              strokeWidth={0.8}
              strokeDasharray="2 2"
              opacity={0.68}
            />
          )}

          {/* Disinfectant wet film covering dried biofilm */}
          {hasDisinfectant && (
            <g>
              <ellipse
                cx={0}
                cy={-2}
                rx={21}
                ry={11}
                fill="#38bdf8"
                stroke="#0284c7"
                strokeWidth={1.1}
                opacity={0.45}
              />
              <ellipse cx={-6} cy={-5} rx={6} ry={2.4} fill="#ffffff" opacity={0.78} />
            </g>
          )}
        </g>
      )}

      {/* Glass rim reflection */}
      <path
        d="M -42 -8 Q 0 -22 42 -8"
        fill="none"
        stroke="#ffffff"
        strokeWidth={1.4}
        opacity={0.85}
      />

      {/* Primary bold label + sub-label */}
      <text
        x={0}
        y={42}
        textAnchor="middle"
        className="fill-slate-900 font-extrabold"
        style={{ fontSize: '14px', ...svgTextDir(label) }}
        pointerEvents="none"
      >
        {label}
      </text>
      {subLabel && (
        <text
          x={0}
          y={57}
          textAnchor="middle"
          className="fill-slate-600 font-semibold"
          style={{ fontSize: '12px', ...svgTextDir(subLabel) }}
          pointerEvents="none"
        >
          {subLabel}
        </text>
      )}
    </g>
  );
};

export const ReactionTubeSvg: React.FC<{
  x: number;
  y: number;
  scale?: number;
  label: string;
  subLabel?: string;
  hasBsa: boolean;
  hasInoculum: boolean;
  hasDisinfectant: boolean;
  highlight?: boolean;
  isControl?: boolean;
}> = ({
  x,
  y,
  scale = 1,
  label,
  subLabel,
  hasBsa,
  hasInoculum,
  hasDisinfectant,
  highlight = false,
  isControl = false,
}) => {
  const fillLevel = hasDisinfectant ? 66 : hasInoculum ? 34 : hasBsa ? 20 : 0;
  const liquidColor = hasDisinfectant
    ? 'url(#de-disinfectant-liquid)'
    : hasInoculum
      ? 'url(#de-atcc-liquid)'
      : 'url(#de-bsa-liquid)';

  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      {/* Tube outer rim & shadow */}
      <rect
        x={-19}
        y={-56}
        width={38}
        height={108}
        rx={19}
        fill="#f8fafc"
        stroke={highlight ? '#0284c7' : isControl ? '#0d9488' : '#64748b'}
        strokeWidth={highlight ? 2.6 : 1.6}
      />

      {/* Liquid meniscus */}
      {fillLevel > 0 && (
        <g>
          <rect
            x={-16}
            y={48 - fillLevel}
            width={32}
            height={fillLevel}
            rx={14}
            fill={liquidColor}
          />
          <ellipse
            cx={0}
            cy={48 - fillLevel + 2}
            rx={15.5}
            ry={3.5}
            fill="#ffffff"
            opacity={0.45}
          />
        </g>
      )}

      {/* Graduated mL marks */}
      {[-28, -10, 8, 26].map((my, idx) => (
        <line
          key={idx}
          x1={-11}
          y1={my}
          x2={-3}
          y2={my}
          stroke="#475569"
          strokeWidth={1}
          opacity={0.5}
        />
      ))}

      {/* Glass tube shine */}
      <rect
        x={-17}
        y={-54}
        width={34}
        height={104}
        rx={17}
        fill="url(#de-glass-tube)"
        pointerEvents="none"
      />
      {/* Flared glass lip */}
      <ellipse
        cx={0}
        cy={-56}
        rx={21}
        ry={4.5}
        fill="#e2e8f0"
        stroke="#475569"
        strokeWidth={1.3}
      />

      <text
        x={0}
        y={72}
        textAnchor="middle"
        className="fill-slate-900 font-extrabold"
        style={{ fontSize: '14px', ...svgTextDir(label) }}
        pointerEvents="none"
      >
        {label}
      </text>
      {subLabel && (
        <text
          x={0}
          y={87}
          textAnchor="middle"
          className="fill-slate-600 font-semibold"
          style={{ fontSize: '12px', ...svgTextDir(subLabel) }}
          pointerEvents="none"
        >
          {subLabel}
        </text>
      )}
    </g>
  );
};

export const ReagentVialSvg: React.FC<{
  x: number;
  y: number;
  scale?: number;
  codeLabel: string;
  subLabel: string;
  liquidFill: string;
  capFill: string;
  highlight?: boolean;
}> = ({
  x,
  y,
  scale = 1,
  codeLabel,
  subLabel,
  liquidFill,
  capFill,
  highlight = false,
}) => (
  <g transform={`translate(${x}, ${y}) scale(${scale})`}>
    {/* Body */}
    <rect
      x={-24}
      y={-30}
      width={48}
      height={74}
      rx={10}
      fill="#ffffff"
      stroke={highlight ? '#0284c7' : '#64748b'}
      strokeWidth={highlight ? 2.5 : 1.5}
    />
    <rect x={-21} y={0} width={42} height={41} rx={7} fill={liquidFill} />
    <ellipse cx={0} cy={1} rx={20} ry={3} fill="#ffffff" opacity={0.45} />
    {/* Cap */}
    <rect x={-17} y={-44} width={34} height={16} rx={4} fill={capFill} />
    {/* Label band */}
    <rect x={-22} y={-18} width={44} height={22} rx={3} fill="#ffffff" opacity={0.93} />
    <text
      x={0}
      y={-3}
      textAnchor="middle"
      className="fill-slate-900 font-extrabold"
      style={{ fontSize: '12px', ...svgTextDir(codeLabel) }}
      pointerEvents="none"
    >
      {codeLabel}
    </text>
    <text
      x={0}
      y={61}
      textAnchor="middle"
      className="fill-slate-800 font-bold"
      style={{ fontSize: '12px', ...svgTextDir(subLabel) }}
      pointerEvents="none"
    >
      {subLabel}
    </text>
  </g>
);

export const DeNeutralizerTubeSvg: React.FC<{
  x: number;
  y: number;
  scale?: number;
  label: string;
  subLabel: string;
  hasSample: boolean;
  hasSteelCoupon?: boolean;
  shakenPct: number;
  highlight?: boolean;
}> = ({
  x,
  y,
  scale = 1,
  label,
  subLabel,
  hasSample,
  hasSteelCoupon = false,
  shakenPct,
  highlight = false,
}) => {
  const mixed = shakenPct >= 99;
  const rockOffset = shakenPct > 0 && shakenPct < 99 ? Math.sin(shakenPct * 0.6) * 5 : 0;

  return (
    <g transform={`translate(${x}, ${y}) scale(${scale}) rotate(${rockOffset})`}>
      <rect
        x={-24}
        y={-56}
        width={48}
        height={112}
        rx={20}
        fill="#f8fafc"
        stroke={highlight ? '#7e22ce' : '#475569'}
        strokeWidth={highlight ? 2.8 : 1.7}
      />
      {/* Purple-violet D/E Broth */}
      <rect
        x={-21}
        y={hasSample ? -22 : -12}
        width={42}
        height={hasSample ? 75 : 65}
        rx={17}
        fill={mixed ? '#7e22ce' : 'url(#de-neutralizer-purple)'}
      />
      {/* Glass beads at bottom */}
      {[-12, -5, 2, 9, -8, 0, 7].map((bx, i) => (
        <circle
          key={i}
          cx={bx}
          cy={41 + (i > 3 ? 4 : 0) - (shakenPct > 5 && shakenPct < 95 ? (i % 3) * 4 : 0)}
          r={3.2}
          fill="#e2e8f0"
          stroke="#94a3b8"
          strokeWidth={0.7}
          opacity={0.9}
        />
      ))}

      {/* Submerged 316L steel coupon inside D/E tube */}
      {hasSteelCoupon && (
        <ellipse
          cx={0}
          cy={28}
          rx={15}
          ry={7}
          fill="url(#de-steel-disc)"
          stroke="#334155"
          strokeWidth={1}
        />
      )}

      {/* Vortex froth when shaking */}
      {hasSample && (
        <ellipse
          cx={0}
          cy={-21}
          rx={19}
          ry={4}
          fill={mixed ? '#e9d5ff' : '#d8b4fe'}
          opacity={0.85}
        />
      )}

      <rect
        x={-21}
        y={-54}
        width={42}
        height={108}
        rx={18}
        fill="url(#de-glass-tube)"
        pointerEvents="none"
      />
      <rect x={-22} y={-64} width={44} height={11} rx={3} fill="#9333ea" />

      <text
        x={0}
        y={74}
        textAnchor="middle"
        className="fill-purple-950 font-extrabold"
        style={{ fontSize: '14px', ...svgTextDir(label) }}
        pointerEvents="none"
      >
        {label}
      </text>
      <text
        x={0}
        y={90}
        textAnchor="middle"
        className="fill-slate-600 font-semibold"
        style={{ fontSize: '12px', ...svgTextDir(subLabel) }}
        pointerEvents="none"
      >
        {subLabel}
      </text>
    </g>
  );
};

export const MicropipetteSvg: React.FC<{
  x: number;
  y: number;
  hasTip: boolean;
  load: PipetteLoadKind;
  label?: string;
  isDragging?: boolean;
}> = ({ x, y, hasTip, load, label, isDragging = false }) => {
  const tipLiquidColor =
    load === 'bsa'
      ? '#f59e0b'
      : load === 'atcc'
        ? '#eab308'
        : load === 'disinfectant'
          ? '#0ea5e9'
          : load === 'neutralized-test'
            ? '#9333ea'
            : load === 'water-control'
              ? '#38bdf8'
              : null;

  return (
    <g
      transform={`translate(${x}, ${y}) scale(${isDragging ? 1.07 : 1})`}
      style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
    >
      {/* Plunger & ergonomic handle */}
      <rect x={-5} y={-58} width={10} height={12} rx={3} fill="#0284c7" />
      <rect x={-10} y={-46} width={20} height={46} rx={5} fill="#0f172a" />
      <rect x={-8} y={-40} width={16} height={16} rx={2} fill="#e0f2fe" />
      <text
        x={0}
        y={-30}
        textAnchor="middle"
        className="fill-slate-900 font-mono font-bold"
        style={{ fontSize: '6.5px', direction: 'ltr', unicodeBidi: 'embed' }}
        pointerEvents="none"
      >
        1000
      </text>
      {/* Shaft */}
      <rect x={-4} y={0} width={8} height={24} rx={2} fill="#94a3b8" />

      {/* Disposable Sterile Tip */}
      {hasTip && (
        <g>
          <polygon
            points="-5,24 5,24 2,52 -2,52"
            fill="#f8fafc"
            stroke="#0284c7"
            strokeWidth={1.2}
          />
          {tipLiquidColor && (
            <polygon points="-3.6,34 3.6,34 1.8,51 -1.8,51" fill={tipLiquidColor} opacity={0.9} />
          )}
        </g>
      )}

      {!isDragging && label && (
        <text
          x={0}
          y={hasTip ? 68 : 42}
          textAnchor="middle"
          className="fill-slate-900 font-extrabold"
          style={{ fontSize: '13px', ...svgTextDir(label) }}
          pointerEvents="none"
        >
          {label}
        </text>
      )}
    </g>
  );
};

export const SterileTipBoxSvg: React.FC<{
  x: number;
  y: number;
  label: string;
  highlight?: boolean;
}> = ({ x, y, label, highlight = false }) => (
  <g transform={`translate(${x}, ${y})`}>
    <rect
      x={-34}
      y={-22}
      width={68}
      height={44}
      rx={8}
      fill="#eff6ff"
      stroke={highlight ? '#0284c7' : '#64748b'}
      strokeWidth={highlight ? 2.4 : 1.5}
    />
    <rect x={-28} y={-16} width={56} height={32} rx={4} fill="#38bdf8" opacity={0.3} />
    {[-18, -6, 6, 18].map((tx) =>
      [-8, 4].map((ty) => (
        <circle
          key={`${tx}-${ty}`}
          cx={tx}
          cy={ty}
          r={3.2}
          fill="#ffffff"
          stroke="#0284c7"
          strokeWidth={1}
        />
      ))
    )}
    <text
      x={0}
      y={38}
      textAnchor="middle"
      className="fill-slate-900 font-extrabold"
      style={{ fontSize: '12px', ...svgTextDir(label) }}
      pointerEvents="none"
    >
      {label}
    </text>
  </g>
);

export const TipEjectBinSvg: React.FC<{
  x: number;
  y: number;
  label: string;
  highlight?: boolean;
}> = ({ x, y, label, highlight = false }) => (
  <g transform={`translate(${x}, ${y})`}>
    <polygon
      points="-24,-20 24,-20 19,24 -19,24"
      fill="#fef2f2"
      stroke={highlight ? '#e11d48' : '#94a3b8'}
      strokeWidth={highlight ? 2.4 : 1.5}
    />
    <rect x={-27} y={-25} width={54} height={7} rx={3} fill="#e11d48" />
    <text
      x={0}
      y={7}
      textAnchor="middle"
      className="fill-rose-700 font-extrabold"
      style={{ fontSize: '14px' }}
      pointerEvents="none"
    >
      ☣
    </text>
    <text
      x={0}
      y={40}
      textAnchor="middle"
      className="fill-rose-800 font-extrabold"
      style={{ fontSize: '12px', ...svgTextDir(label) }}
      pointerEvents="none"
    >
      {label}
    </text>
  </g>
);

export const ContactTimerDialSvg: React.FC<{
  x: number;
  y: number;
  scale?: number;
  elapsedSec: number;
  label: string;
  subLabel: string;
  active?: boolean;
  lang?: Language;
}> = ({ x, y, scale = 1, elapsedSec, label, subLabel, active = false, lang = 'en' }) => {
  const isAr = lang === 'ar';
  const mins = Math.floor(elapsedSec / 60);
  const secs = Math.floor(elapsedSec % 60);
  const clockStr = `${mins}:${secs.toString().padStart(2, '0')}`;
  const inGreenWindow = elapsedSec >= 290 && elapsedSec <= 315;
  const overExposed = elapsedSec > 360;
  const pct = Math.min(1, elapsedSec / 360);
  const r = 34;
  const circ = 2 * Math.PI * r;
  const strokeDashoffset = circ * (1 - pct);

  const ringColor = overExposed
    ? '#e11d48'
    : inGreenWindow
      ? '#10b981'
      : '#0284c7';

  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale})`}
      style={{ cursor: 'grab' }}
    >
      <circle
        cx={0}
        cy={0}
        r={44}
        fill="#0f172a"
        stroke={active ? '#38bdf8' : ringColor}
        strokeWidth={active ? 3 : 2}
      />
      <circle
        cx={0}
        cy={0}
        r={r}
        fill="none"
        stroke="#334155"
        strokeWidth={6}
      />
      <circle
        cx={0}
        cy={0}
        r={r}
        fill="none"
        stroke={ringColor}
        strokeWidth={6}
        strokeDasharray={circ}
        strokeDashoffset={strokeDashoffset}
        strokeLinecap="round"
        transform="rotate(-90)"
      />
      {/* 5:00 green window marker */}
      <circle cx={29} cy={17} r={3.5} fill="#10b981" />

      <text
        x={0}
        y={4}
        textAnchor="middle"
        className="fill-white font-mono font-extrabold"
        style={{ fontSize: '16px', direction: 'ltr', unicodeBidi: 'embed' }}
        pointerEvents="none"
      >
        {clockStr}
      </text>
      <text
        x={0}
        y={18}
        textAnchor="middle"
        className="fill-slate-300 font-mono font-bold"
        style={{ fontSize: '9.5px', direction: isAr ? 'rtl' : 'ltr', unicodeBidi: 'embed' }}
        pointerEvents="none"
      >
        {isAr ? '/ 5:00 د' : '/ 5:00 min'}
      </text>

      <text
        x={0}
        y={60}
        textAnchor="middle"
        className="fill-slate-900 font-extrabold"
        style={{ fontSize: '13px', ...svgTextDir(label) }}
        pointerEvents="none"
      >
        {label}
      </text>
      <text
        x={0}
        y={75}
        textAnchor="middle"
        className="fill-slate-600 font-semibold"
        style={{ fontSize: '11.5px', ...svgTextDir(subLabel) }}
        pointerEvents="none"
      >
        {subLabel}
      </text>
    </g>
  );
};

export const TsaPlateSvg: React.FC<{
  x: number;
  y: number;
  scale?: number;
  label: string;
  subLabel: string;
  plated: boolean;
  spreadPct: number;
  incubated: boolean;
  highlight?: boolean;
}> = ({
  x,
  y,
  scale = 1,
  label,
  subLabel,
  plated,
  spreadPct,
  incubated,
  highlight = false,
}) => (
  <g transform={`translate(${x}, ${y}) scale(${scale})`}>
    <ellipse cx={0} cy={5} rx={44} ry={24} fill="#cbd5e1" opacity={0.45} />
    <ellipse
      cx={0}
      cy={0}
      rx={43}
      ry={23}
      fill="#ffffff"
      stroke={highlight ? '#0284c7' : incubated ? '#10b981' : '#64748b'}
      strokeWidth={highlight ? 2.6 : 1.6}
    />
    <ellipse cx={0} cy={0} rx={38} ry={19} fill="url(#de-tsa-agar)" />

    {/* Plated droplet before spreading */}
    {plated && spreadPct < 99 && (
      <ellipse
        cx={0}
        cy={-1}
        rx={9 + (spreadPct / 100) * 18}
        ry={4.5 + (spreadPct / 100) * 9}
        fill="#fef08a"
        stroke="#0284c7"
        strokeWidth={0.9}
        opacity={0.78}
      />
    )}

    {/* Fully spread glistening film */}
    {plated && spreadPct >= 99 && (
      <ellipse
        cx={0}
        cy={0}
        rx={34}
        ry={16}
        fill="#a7f3d0"
        opacity={0.32}
      />
    )}

    <text
      x={0}
      y={38}
      textAnchor="middle"
      className="fill-slate-900 font-extrabold"
      style={{ fontSize: '14px', ...svgTextDir(label) }}
      pointerEvents="none"
    >
      {label}
    </text>
    <text
      x={0}
      y={53}
      textAnchor="middle"
      className="fill-slate-600 font-semibold"
      style={{ fontSize: '12px', ...svgTextDir(subLabel) }}
      pointerEvents="none"
    >
      {subLabel}
    </text>
  </g>
);

export const SterileSpreaderSvg: React.FC<{
  x: number;
  y: number;
  label?: string;
  isDragging?: boolean;
}> = ({ x, y, label, isDragging = false }) => (
  <g
    transform={`translate(${x}, ${y}) scale(${isDragging ? 1.08 : 1})`}
    style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
  >
    <line x1={0} y1={-36} x2={0} y2={14} stroke="#0ea5e9" strokeWidth={5} strokeLinecap="round" />
    <line x1={-22} y1={14} x2={22} y2={14} stroke="#0284c7" strokeWidth={5.5} strokeLinecap="round" />
    {!isDragging && label && (
      <text
        x={0}
        y={34}
        textAnchor="middle"
        className="fill-slate-900 font-extrabold"
        style={{ fontSize: '12.5px', ...svgTextDir(label) }}
        pointerEvents="none"
      >
        {label}
      </text>
    )}
  </g>
);

export const SterileForcepsSvg: React.FC<{
  x: number;
  y: number;
  holdingCoupon: boolean;
  label?: string;
  isDragging?: boolean;
}> = ({ x, y, holdingCoupon, label, isDragging = false }) => (
  <g
    transform={`translate(${x}, ${y}) scale(${isDragging ? 1.08 : 1})`}
    style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
  >
    <line x1={-8} y1={-38} x2={-3} y2={14} stroke="#475569" strokeWidth={3.2} strokeLinecap="round" />
    <line x1={8} y1={-38} x2={3} y2={14} stroke="#64748b" strokeWidth={3.2} strokeLinecap="round" />
    <circle cx={0} cy={-38} r={4} fill="#334155" />

    {holdingCoupon && (
      <ellipse
        cx={0}
        cy={16}
        rx={16}
        ry={8}
        fill="url(#de-steel-disc)"
        stroke="#334155"
        strokeWidth={1.1}
      />
    )}

    {!isDragging && label && (
      <text
        x={0}
        y={36}
        textAnchor="middle"
        className="fill-slate-900 font-extrabold"
        style={{ fontSize: '12.5px', ...svgTextDir(label) }}
        pointerEvents="none"
      >
        {label}
      </text>
    )}
  </g>
);

export const IncubatorChamberSvg: React.FC<{
  x: number;
  y: number;
  scale?: number;
  title: string;
  hours: number;
  platesInside: number;
  highlight?: boolean;
  lang?: Language;
}> = ({ x, y, scale = 1, title, hours, platesInside, highlight = false, lang = 'en' }) => (
  <g transform={`translate(${x}, ${y}) scale(${scale})`}>
    <rect
      x={-56}
      y={-52}
      width={112}
      height={104}
      rx={12}
      fill="#1e293b"
      stroke={highlight ? '#10b981' : '#475569'}
      strokeWidth={highlight ? 3 : 2}
    />
    {/* Digital Temp & Timer Screen */}
    <rect x={-44} y={-44} width={88} height={22} rx={4} fill="#0f172a" />
    <text
      x={0}
      y={-29}
      textAnchor="middle"
      className="fill-emerald-400 font-mono font-extrabold"
      style={{ fontSize: '12px', direction: 'ltr', unicodeBidi: 'embed' }}
      pointerEvents="none"
    >
      {lang === 'ar' ? `36.0 °C • ${hours} س` : `36.0 °C • ${hours}h`}
    </text>

    {/* Glass Viewing Window */}
    <rect
      x={-44}
      y={-14}
      width={88}
      height={54}
      rx={6}
      fill="#0f172a"
      stroke="#38bdf8"
      strokeWidth={1.2}
    />
    <line x1={-40} y1={14} x2={40} y2={14} stroke="#334155" strokeWidth={1.5} />

    {platesInside >= 1 && (
      <ellipse cx={-18} cy={8} rx={16} ry={6} fill="#fde68a" stroke="#10b981" strokeWidth={1.2} />
    )}
    {platesInside >= 2 && (
      <ellipse cx={18} cy={8} rx={16} ry={6} fill="#fde68a" stroke="#10b981" strokeWidth={1.2} />
    )}

    <text
      x={0}
      y={68}
      textAnchor="middle"
      className="fill-slate-900 font-extrabold"
      style={{ fontSize: '13px', ...svgTextDir(title) }}
      pointerEvents="none"
    >
      {title}
    </text>
  </g>
);

import React, { useState } from 'react';
import { Eye, Lock, Sparkles } from 'lucide-react';
import type { Language } from '../../types/lab';
import type { LabMode } from '../../types/labDiagnostics';
import {
  bpToMigrationFraction,
  type ElectrodeSocket,
  type GelLaneResult,
  type GelWellId,
  type GelWellState,
  type MicroUvReadings,
  type PcrTubeId,
  type PcrTubeState,
} from '../../engine/clinicalPcrEngine';
import { ChemText, renderChemBidi } from '../common/ChemText';

/* -------------------------------------------------------------------------- */
/* 0. Realistic Labware Primitives: MicrocentrifugeTubeSVG & ReagentBottle    */
/* -------------------------------------------------------------------------- */

import { getPhysicalDragStyle } from './MolecularPrimitives';

export interface MicrocentrifugeTubeSVGProps {
  x: number;
  y: number;
  capColor: string;
  liquidColor: string;
  code: string;
  subLabel?: string;
  fillPct?: number; // 0..100
  isAr?: boolean;
  done?: boolean;
  glow?: boolean;
  scale?: number;
  tiltDeg?: number;
  dragging?: boolean;
  testId?: string;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
}

/**
 * Authentic 0.5–1.5 mL conical snap-cap microcentrifuge tube centered at (x, y).
 * Draws roughly from y-24 (cap top) to y+24 (conical tip), label at y+35.
 */
export const MicrocentrifugeTubeSVG: React.FC<MicrocentrifugeTubeSVGProps> = ({
  x,
  y,
  capColor,
  liquidColor,
  code,
  subLabel,
  fillPct = 62,
  isAr = false,
  done = false,
  glow = false,
  scale = 1,
  tiltDeg = 0,
  dragging = false,
  testId,
  onPointerDown,
}) => {
  const clamped = Math.max(15, Math.min(92, fillPct));
  const liqTopY = 20 - (clamped / 100) * 28;
  const effScale = dragging ? scale * 1.07 : scale;
  return (
    <g
      transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${tiltDeg}) scale(${effScale.toFixed(3)})`}
      data-testid={testId}
      style={getPhysicalDragStyle(dragging, onPointerDown ? 'grab' : 'default')}
      onPointerDown={onPointerDown}
    >
      {/* Optional active / ready glow halo */}
      {glow && !dragging && (
        <ellipse
          cx="0"
          cy="0"
          rx="21"
          ry="31"
          fill="rgba(20,184,166,0.16)"
          stroke="#0D9488"
          strokeWidth="2"
          strokeDasharray="4 3"
          pointerEvents="none"
        />
      )}
      {/* Hinged plastic cap arm */}
      <path d="M -14 -20 L -19 -20 L -19 -16 L -12 -16" fill="none" stroke="#64748B" strokeWidth="1.4" strokeLinecap="round" />
      {/* Colored snap-cap */}
      <rect
        x="-13"
        y="-24"
        width="26"
        height="7"
        rx="2.5"
        fill={capColor}
        stroke={done ? '#16A34A' : '#0F172A'}
        strokeWidth={done ? 1.8 : 1.1}
      />
      {/* Cap lip / flange collar */}
      <rect x="-15" y="-17.5" width="30" height="3.2" rx="1.4" fill="#E2E8F0" stroke="#64748B" strokeWidth="0.9" />
      {/* Frosted conical microtube body */}
      <path
        d="M -11.5 -14 L 11.5 -14 L 10.5 6 Q 7 22 0 24 Q -7 22 -10.5 6 Z"
        fill="#FFFFFF"
        stroke={done ? '#16A34A' : '#475569'}
        strokeWidth={done ? 1.9 : 1.3}
      />
      {/* Liquid fill with meniscus curve */}
      <path
        d={`M -9.5 ${liqTopY} Q 0 ${liqTopY + 2.2} 9.5 ${liqTopY} L 9.5 6 Q 6.4 20.5 0 22.3 Q -6.4 20.5 -9.5 6 Z`}
        fill={liquidColor}
        opacity="0.9"
      />
      {/* Meniscus top rim */}
      <ellipse cx="0" cy={liqTopY} rx="9.3" ry="1.8" fill="#FFFFFF" opacity="0.45" />
      {/* Glass/polypropylene vertical specular highlight */}
      <rect x="-7.5" y="-11" width="2.6" height="22" rx="1.2" fill="#FFFFFF" opacity="0.72" pointerEvents="none" />
      {/* Subtle graduation ticks */}
      <line x1="6" y1="-6" x2="9.5" y2="-6" stroke="#64748B" strokeWidth="0.7" opacity="0.7" />
      <line x1="6.5" y1="2" x2="9.5" y2="2" stroke="#64748B" strokeWidth="0.7" opacity="0.7" />
      {/* Compact code pill directly on tube body */}
      <rect x="-11" y="-8" width="22" height="10.5" rx="2.5" fill="rgba(255,255,255,0.9)" stroke="#CBD5E1" strokeWidth="0.6" />
      <text
        x="0"
        y="-0.3"
        textAnchor="middle"
        fontSize="6.7"
        fontWeight="900"
        fontFamily="ui-monospace, monospace"
        fill="#0F172A"
        direction="ltr"
      >
        {code}
      </text>
      {/* Done check badge */}
      {done && (
        <g transform="translate(11, -22)" pointerEvents="none">
          <circle cx="0" cy="0" r="5.5" fill="#16A34A" stroke="#FFFFFF" strokeWidth="1" />
          <path d="M -2.5 0 L -0.7 1.9 L 2.7 -1.9" fill="none" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
      {/* Compact bilingual caption below tube */}
      {subLabel && (
        <text
          x="0"
          y="34.5"
          textAnchor="middle"
          fontSize="7.4"
          fontWeight="800"
          fill="#334155"
          direction={isAr ? 'rtl' : 'ltr'}
          unicodeBidi="plaintext"
        >
          {subLabel}
        </text>
      )}
      {/* Generous transparent hitbox */}
      <rect x="-24" y="-30" width="48" height="68" fill="transparent" />
    </g>
  );
};

export interface ReagentScrewBottleSVGProps {
  x: number;
  y: number;
  capColor: string;
  bodyColor: string;
  liquidColor: string;
  code: string;
  subLabel?: string;
  isAr?: boolean;
  done?: boolean;
  scale?: number;
  tiltDeg?: number;
  dragging?: boolean;
  testId?: string;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
}

/**
 * Authentic screw-cap molecular biology reagent bottle centered at (x, y).
 * Draws roughly from y-24 (cap top) to y+22 (flat base), label at y+33.
 */
export const ReagentScrewBottleSVG: React.FC<ReagentScrewBottleSVGProps> = ({
  x,
  y,
  capColor,
  bodyColor,
  liquidColor,
  code,
  subLabel,
  isAr = false,
  done = false,
  scale = 1,
  tiltDeg = 0,
  dragging = false,
  testId,
  onPointerDown,
}) => {
  const effScale = dragging ? scale * 1.07 : scale;
  return (
    <g
      transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${tiltDeg}) scale(${effScale.toFixed(3)})`}
      data-testid={testId}
      style={getPhysicalDragStyle(dragging, onPointerDown ? 'grab' : 'default')}
      onPointerDown={onPointerDown}
    >
      {/* Ribbed screw cap */}
      <rect
        x="-9"
        y="-24"
        width="18"
        height="9"
        rx="2"
        fill={capColor}
        stroke={done ? '#16A34A' : '#0F172A'}
        strokeWidth={done ? 1.7 : 1.1}
      />
      <line x1="-5" y1="-23" x2="-5" y2="-16" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
      <line x1="0" y1="-23" x2="0" y2="-16" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
      <line x1="5" y1="-23" x2="5" y2="-16" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
      {/* Bottle neck & shoulder */}
      <path
        d="M -7 -15 L 7 -15 L 7 -11 Q 15 -8 15 -1 L 15 18 Q 15 22 11 22 L -11 22 Q -15 22 -15 18 L -15 -1 Q -15 -8 -7 -11 Z"
        fill={bodyColor}
        stroke={done ? '#16A34A' : '#475569'}
        strokeWidth={done ? 1.9 : 1.3}
      />
      {/* Liquid inside */}
      <path
        d="M -13.5 1 L 13.5 1 L 13.5 17.5 Q 13.5 20.5 10.5 20.5 L -10.5 20.5 Q -13.5 20.5 -13.5 17.5 Z"
        fill={liquidColor}
        opacity="0.88"
      />
      <ellipse cx="0" cy="1" rx="13" ry="1.8" fill="#FFFFFF" opacity="0.45" />
      {/* Specular glass reflection */}
      <rect x="-11" y="-5" width="3" height="23" rx="1.4" fill="#FFFFFF" opacity="0.6" pointerEvents="none" />
      {/* Paper reagent label */}
      <rect x="-12" y="2" width="24" height="12" rx="2" fill="rgba(255,255,255,0.92)" stroke="#CBD5E1" strokeWidth="0.6" />
      <text
        x="0"
        y="10.8"
        textAnchor="middle"
        fontSize="6.8"
        fontWeight="900"
        fontFamily="ui-monospace, monospace"
        fill="#0F172A"
        direction="ltr"
      >
        {code}
      </text>
      {done && (
        <g transform="translate(12, -20)" pointerEvents="none">
          <circle cx="0" cy="0" r="5.5" fill="#16A34A" stroke="#FFFFFF" strokeWidth="1" />
          <path d="M -2.5 0 L -0.7 1.9 L 2.7 -1.9" fill="none" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
      {subLabel && (
        <text
          x="0"
          y="34.5"
          textAnchor="middle"
          fontSize="7.4"
          fontWeight="800"
          fill="#334155"
          direction={isAr ? 'rtl' : 'ltr'}
          unicodeBidi="plaintext"
        >
          {subLabel}
        </text>
      )}
      <rect x="-24" y="-30" width="48" height="68" fill="transparent" />
    </g>
  );
};

/** Authentic 3-tube 0.2 mL PCR optical strip with hinged caps and conical amplicon wells */
export const PcrThreeTubeStripSVG: React.FC<{
  x: number;
  y: number;
  complete?: boolean;
  dragging?: boolean;
  tiltDeg?: number;
  scale?: number;
}> = ({ x, y, complete = false, dragging = false, tiltDeg = 0, scale = 1 }) => {
  const effScale = dragging ? scale * 1.07 : scale;
  return (
    <g
      transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${tiltDeg}) scale(${effScale.toFixed(3)})`}
      style={getPhysicalDragStyle(dragging, 'grab')}
    >
      {/* Connecting plastic flange bridge */}
      <rect x="-46" y="-12" width="92" height="5.5" rx="2" fill="#CBD5E1" stroke="#475569" strokeWidth="1.1" />
      {(['NTC', 'PC', 'Pt'] as const).map((lbl, idx) => {
        const cx = -28 + idx * 28;
        const capFill = complete ? '#10B981' : idx === 0 ? '#64748B' : idx === 1 ? '#0D9488' : '#7C3AED';
        return (
          <g key={lbl} transform={`translate(${cx}, 0)`}>
            {/* Hinged domed optical cap */}
            <rect x="-9" y="-19" width="18" height="7" rx="3" fill={capFill} stroke="#0F172A" strokeWidth="1" />
            {/* Conical 0.2 mL tube body */}
            <path d="M -8 -6.5 L 8 -6.5 L 6.5 10 Q 4 20 0 21 Q -4 20 -6.5 10 Z" fill="#FFFFFF" stroke="#475569" strokeWidth="1.2" />
            {/* Reaction liquid */}
            <path d="M -6.2 4 L 6.2 4 L 5.2 11 Q 3.2 18.5 0 19.5 Q -3.2 18.5 -5.2 11 Z" fill={complete ? '#34D399' : '#38BDF8'} opacity="0.88" />
            <text x="0" y="1" textAnchor="middle" fontSize="6.1" fontWeight="900" fontFamily="ui-monospace, monospace" fill="#0F172A" direction="ltr">
              {lbl}
            </text>
          </g>
        );
      })}
    </g>
  );
};

/** Authentic banana-plug electrophoresis electrode lead with ribbed grip and steel pin */
export const ElectrodePlugSVG: React.FC<{
  x: number;
  y: number;
  polarity: 'negative' | 'positive';
  isAr: boolean;
  dragging?: boolean;
  tiltDeg?: number;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  testId?: string;
}> = ({ x, y, polarity, isAr, dragging = false, tiltDeg = 0, onPointerDown, testId }) => {
  const isRed = polarity === 'positive';
  const bodyFill = isRed ? '#DC2626' : '#0F172A';
  const strokeCol = isRed ? '#7F1D1D' : '#475569';
  return (
    <g
      data-testid={testId}
      transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${tiltDeg}) scale(${dragging ? 1.07 : 1})`}
      style={getPhysicalDragStyle(dragging, onPointerDown ? 'grab' : 'default')}
      onPointerDown={onPointerDown}
    >
      <rect x="-46" y="-20" width="92" height="40" fill="transparent" />
      {/* Flexible insulated wire tail */}
      <path d="M 28 0 Q 38 0 43 8" fill="none" stroke={bodyFill} strokeWidth="3.6" strokeLinecap="round" />
      {/* Steel banana pin extending left */}
      <rect x="-40" y="-3.2" width="16" height="6.4" rx="2.5" fill="#CBD5E1" stroke="#334155" strokeWidth="1" />
      <line x1="-35" y1="-2.5" x2="-35" y2="2.5" stroke="#64748B" strokeWidth="0.8" />
      {/* Ribbed molded plug housing */}
      <rect x="-24" y="-12" width="52" height="24" rx="7" fill={bodyFill} stroke={strokeCol} strokeWidth="1.5" />
      <line x1="-15" y1="-9" x2="-15" y2="9" stroke="rgba(255,255,255,0.28)" strokeWidth="1.4" />
      <line x1="-10" y1="-9" x2="-10" y2="9" stroke="rgba(255,255,255,0.28)" strokeWidth="1.4" />
      <text
        x="8"
        y="3.5"
        textAnchor="middle"
        fontSize="8.4"
        fontWeight="900"
        fill="#FFFFFF"
        direction={isAr ? 'rtl' : 'ltr'}
        unicodeBidi="plaintext"
        pointerEvents="none"
      >
        {isRed ? (isAr ? 'أحمر (+)' : 'Red (+)') : isAr ? 'أسود (−)' : 'Black (−)'}
      </text>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 1. SpinColumnExtractionSVG & Micro-UVMiniSVG                               */
/* -------------------------------------------------------------------------- */

export interface SpinColumnExtractionSVGProps {
  x?: number;
  y?: number;
  buffyLoaded: boolean;
  lysisAdded: boolean;
  ethanolAdded: boolean;
  elutionAdded: boolean;
  dnaEluted: boolean;
  spinning: boolean;
  spinPct: number;
  balanceLoaded: boolean;
  isAr: boolean;
}

export const SpinColumnExtractionSVG: React.FC<SpinColumnExtractionSVGProps> = ({
  x = 0,
  y = 0,
  buffyLoaded,
  lysisAdded,
  ethanolAdded,
  elutionAdded,
  dnaEluted,
  spinning,
  spinPct,
  balanceLoaded,
  isAr,
}) => {
  const rotorDeg = spinning ? spinPct * 18 : 0;
  return (
    <g transform={`translate(${x}, ${y})`} data-testid="spin-column-bench">
      {/* Silica Spin Column in collection tube */}
      <g transform="translate(30, 12)">
        <rect x="0" y="0" width="102" height="128" rx="14" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.4" />
        <text
          x="51"
          y="16"
          textAnchor="middle"
          fontSize="8.5"
          fontWeight="800"
          fill="#334155"
          direction={isAr ? 'rtl' : 'ltr'}
          unicodeBidi="plaintext"
        >
          {isAr ? 'عمود السيليكا' : 'Spin Column'}
        </text>
        {/* Outer collection tube */}
        <path d="M 31 32 L 71 32 L 66 102 Q 51 114 36 102 Z" fill="#F1F5F9" stroke="#64748B" strokeWidth="1.6" />
        {/* Inner silica column */}
        <path d="M 36 24 L 66 24 L 62 70 L 40 70 Z" fill="#FFFFFF" stroke="#0284C7" strokeWidth="1.6" />
        {/* Silica membrane band */}
        <rect x="41" y="61" width="20" height="6" rx="1" fill={ethanolAdded ? '#38BDF8' : buffyLoaded ? '#F59E0B' : '#CBD5E1'} />
        {/* Liquid inside column */}
        {(buffyLoaded || lysisAdded || ethanolAdded || elutionAdded) && (
          <path
            d="M 39 42 L 63 42 L 61 60 L 41 60 Z"
            fill={
              elutionAdded
                ? 'rgba(14,165,233,0.45)'
                : ethanolAdded
                  ? 'rgba(56,189,248,0.4)'
                  : lysisAdded
                    ? 'rgba(251,191,36,0.45)'
                    : 'rgba(185,28,28,0.55)'
            }
          />
        )}
        {/* Subtle collected meniscus hint when eluted (main tube pops out into rack slot!) */}
        {dnaEluted && (
          <path
            d="M 39 92 Q 51 94 63 92 L 62 100 Q 51 110 40 100 Z"
            fill="rgba(14,165,233,0.32)"
          />
        )}
        <text
          x="51"
          y="121"
          textAnchor="middle"
          fontSize="7.4"
          fontWeight="800"
          fill={dnaEluted ? '#0369A1' : '#64748B'}
          direction={isAr ? 'rtl' : 'ltr'}
          unicodeBidi="plaintext"
        >
          {dnaEluted
            ? isAr
              ? 'تم الاستخلاص ✓'
              : 'DNA Eluted ✓'
            : isAr
              ? 'ربط ← غسيل'
              : 'Bind → Wash'}
        </text>
      </g>

      {/* Compact Micro-Centrifuge */}
      <g transform="translate(146, 12)">
        <rect x="0" y="0" width="148" height="128" rx="14" fill="#F8FAFC" stroke="#64748B" strokeWidth="1.6" />
        <ellipse cx="74" cy="54" rx="54" ry="30" fill="#1E293B" stroke="#475569" strokeWidth="1.5" />
        <g transform={`translate(74, 54) rotate(${rotorDeg})`}>
          <circle cx="-27" cy="0" r="13" fill={buffyLoaded && ethanolAdded ? '#0EA5E9' : '#0F172A'} stroke="#7DD3FC" strokeWidth="1.5" />
          <circle cx="27" cy="0" r="13" fill={balanceLoaded ? '#38BDF8' : '#0F172A'} stroke="#94A3B8" strokeWidth="1.5" strokeDasharray={balanceLoaded ? undefined : '3 2'} />
          <text
            x="-27"
            y="2.5"
            textAnchor="middle"
            fontSize={isAr ? '6.2' : '6.5'}
            fontWeight="900"
            fill="#FFFFFF"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="plaintext"
          >
            {isAr ? 'العمود' : 'COL'}
          </text>
          <text
            x="27"
            y="2.5"
            textAnchor="middle"
            fontSize={isAr ? '6.0' : '6.5'}
            fontWeight="900"
            fill="#FFFFFF"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="plaintext"
          >
            {isAr ? 'موازنة' : 'BAL'}
          </text>
        </g>
        <g data-testid="extraction-spin-btn" style={{ cursor: 'pointer' }}>
          <rect x="18" y="95" width="112" height="23" rx="7" fill={spinning ? '#16A34A' : dnaEluted ? '#0D9488' : '#0284C7'} />
          <text
            x="74"
            y="110"
            textAnchor="middle"
            fontSize="8.3"
            fontWeight="900"
            fill="#FFFFFF"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="plaintext"
          >
            {spinning ? (
              isAr ? (
                <>
                  <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">{`${Math.round(spinPct)}%`}</tspan>
                  {' • طرد'}
                </>
              ) : (
                `${Math.round(spinPct)}% • SPIN`
              )
            ) : dnaEluted ? (
              isAr ? 'اكتمل ✓' : 'DONE ✓'
            ) : isAr ? (
              <>
                {'طرد '}
                <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">12,000×g</tspan>
              </>
            ) : (
              'SPIN 12,000g'
            )}
          </text>
        </g>
      </g>
    </g>
  );
};

export interface MicroUvMiniSVGProps {
  x?: number;
  y?: number;
  loaded: boolean;
  measured: boolean;
  readings: MicroUvReadings;
  isAr: boolean;
}

export const MicroUvMiniSVG: React.FC<MicroUvMiniSVGProps> = ({
  x = 0,
  y = 0,
  loaded,
  measured,
  readings,
  isAr,
}) => (
  <g transform={`translate(${x}, ${y})`} data-testid="microUv-mini">
    <rect x="0" y="0" width="98" height="128" rx="12" fill="#FFFFFF" stroke={loaded ? '#0D9488' : '#64748B'} strokeWidth="1.8" />
    {/* Screen */}
    <rect x="7" y="9" width="84" height="58" rx="6" fill="#0F172A" />
    <text
      x="49"
      y="22"
      textAnchor="middle"
      fontSize={isAr ? '7.2' : '6.8'}
      fontWeight="800"
      fill="#7DD3FC"
      direction={isAr ? 'rtl' : 'ltr'}
      unicodeBidi="plaintext"
    >
      {isAr ? (
        <>
          {'قارئ النقاوة '}
          <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">UV</tspan>
        </>
      ) : (
        'MICRO-UV SPEC'
      )}
    </text>
    {measured ? (
      <g fontFamily="ui-monospace, monospace" fontSize="7.5" fontWeight="800" fill="#4ADE80" direction="ltr">
        <text x="13" y="36" direction="ltr">{`A₂₆₀: ${readings.a260.toFixed(2)}`}</text>
        <text x="13" y="48" direction="ltr">{`A₂₈₀: ${readings.a280.toFixed(2)}`}</text>
        <text x="13" y="60" fill="#FCD34D" direction="ltr">{`${readings.concNgUl.toFixed(1)} ng/µL`}</text>
      </g>
    ) : (
      <text
        x="49"
        y="46"
        textAnchor="middle"
        fontSize="7.2"
        fontWeight="700"
        fill="#94A3B8"
        direction={isAr ? 'rtl' : 'ltr'}
        unicodeBidi="plaintext"
      >
        {loaded ? (isAr ? 'جاهز للقياس' : 'Ready') : isAr ? 'ضع أنبوب DNA' : 'Drop DNA tube'}
      </text>
    )}
    {/* Measurement pedestal */}
    <circle cx="49" cy="92" r="17" fill="#E2E8F0" stroke={loaded ? '#0D9488' : '#475569'} strokeWidth="1.5" strokeDasharray={loaded ? undefined : '4 2'} />
    <circle cx="49" cy="92" r="7" fill={loaded ? '#0EA5E9' : '#94A3B8'} />
    <text
      x="49"
      y="120"
      textAnchor="middle"
      fontSize="7.4"
      fontWeight="800"
      fill="#334155"
      direction={isAr ? 'rtl' : 'ltr'}
      unicodeBidi="plaintext"
    >
      {isAr ? 'منصة القياس' : 'Purity Pedestal'}
    </text>
  </g>
);

/* -------------------------------------------------------------------------- */
/* 2. IceBlockPcrRackSVG & ThermalCyclerSVG                                   */
/* -------------------------------------------------------------------------- */

export interface IceBlockPcrRackSVGProps {
  x?: number;
  y?: number;
  tubes: Record<PcrTubeId, PcrTubeState>;
  isAr: boolean;
}

export const IceBlockPcrRackSVG: React.FC<IceBlockPcrRackSVGProps> = ({
  x = 0,
  y = 0,
  tubes,
  isAr,
}) => {
  const order: Array<{ id: PcrTubeId; label: string }> = [
    { id: 'ntc', label: 'NTC' },
    { id: 'pc', label: 'PC' },
    { id: 'pt', label: 'Pt' },
  ];
  return (
    <g transform={`translate(${x}, ${y})`} data-testid="ice-block-pcr-rack">
      {/* Frosty 0–4 °C cooling block */}
      <rect x="0" y="18" width="198" height="84" rx="12" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.8" />
      <rect x="8" y="84" width="182" height="12" rx="4" fill="#BAE6FD" />
      <text
        x="99"
        y="12"
        textAnchor="middle"
        fontSize="8"
        fontWeight="900"
        fill="#0369A1"
        direction={isAr ? 'rtl' : 'ltr'}
        unicodeBidi="plaintext"
      >
        {isAr ? (
          <>
            {'حامل تبريد '}
            <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">0–4 °C</tspan>
            {' ('}
            <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">0.2 mL</tspan>
            {')'}
          </>
        ) : (
          '0–4 °C Ice Block (0.2 mL PCR Strip)'
        )}
      </text>
      {order.map(({ id, label }, idx) => {
        const tx = 40 + idx * 60;
        const t = tubes[id];
        const complete = t.masterMixAdded && t.taqAdded && t.templateAdded;
        const liquidColor = complete
          ? t.contaminatedByPositive
            ? '#F43F5E'
            : '#38BDF8'
          : t.masterMixAdded
            ? '#93C5FD'
            : '#F8FAFC';
        return (
          <g key={id} data-testid={`pcr-tube-${id}`} transform={`translate(${tx}, 26)`}>
            {/* Hinged micro-tube cap */}
            <path d="M -15 0 L -20 0 L -20 4 L -13 4" fill="none" stroke="#64748B" strokeWidth="1.2" strokeLinecap="round" />
            <ellipse cx="0" cy="0" rx="15" ry="4.5" fill={complete ? '#0D9488' : '#CBD5E1'} stroke="#475569" strokeWidth="1.1" />
            {/* Conical 0.2 mL tube body */}
            <path d="M -13 4 L 13 4 L 8 44 Q 0 56 -8 44 Z" fill="#FFFFFF" stroke="#475569" strokeWidth="1.4" />
            <path d="M -10 24 Q 0 26 10 24 L 6.5 42 Q 0 52 -6.5 42 Z" fill={liquidColor} />
            <rect x="-8" y="9" width="2.4" height="24" rx="1.2" fill="#FFFFFF" opacity="0.65" pointerEvents="none" />
            <text x="0" y="18" textAnchor="middle" fontSize="8.5" fontWeight="900" fontFamily="ui-monospace, monospace" fill="#0F172A" direction="ltr">
              {label}
            </text>
            <text x="0" y="68" textAnchor="middle" fontSize="7" fontWeight="800" fill={complete ? '#0F766E' : '#475569'} direction="ltr">
              {[t.masterMixAdded ? 'M' : '-', t.taqAdded ? 'T' : '-', t.templateAdded ? 'D' : '-'].join('')}
            </text>
          </g>
        );
      })}
    </g>
  );
};

export interface ThermalCyclerSVGProps {
  x?: number;
  y?: number;
  stripLoaded: boolean;
  lidClosed: boolean;
  annealingTempC: number; // 42..72
  running: boolean;
  currentCycle: number; // 0..35
  complete: boolean;
  isAr: boolean;
  onDialPointerDown?: (e: React.PointerEvent) => void;
  onLidPointerDown?: (e: React.PointerEvent) => void;
  onRunPointerDown?: (e: React.PointerEvent) => void;
  onStripPointerDown?: (e: React.PointerEvent) => void;
}

export const ThermalCyclerSVG: React.FC<ThermalCyclerSVGProps> = ({
  x = 0,
  y = 0,
  stripLoaded,
  lidClosed,
  annealingTempC,
  running,
  currentCycle,
  complete,
  isAr,
  onDialPointerDown,
  onLidPointerDown,
  onRunPointerDown,
  onStripPointerDown,
}) => {
  const sliderPct = (annealingTempC - 42) / (72 - 42);
  const knobX = 24 + sliderPct * 126;
  const tempColor =
    annealingTempC > 65 ? '#DC2626' : annealingTempC < 50 ? '#D97706' : '#16A34A';

  return (
    <g transform={`translate(${x}, ${y})`} data-testid="thermal-cycler-unit">
      {/* Main body */}
      <rect x="0" y="22" width="184" height="156" rx="14" fill="#F8FAFC" stroke="#475569" strokeWidth="2" />

      {/* Hinged heated lid */}
      {lidClosed ? (
        <g
          style={complete && onStripPointerDown ? { cursor: 'grab' } : undefined}
          onPointerDown={complete ? onStripPointerDown : undefined}
        >
          <rect
            x="10"
            y="26"
            width="164"
            height="28"
            rx="8"
            fill={complete ? '#065F46' : '#334155'}
            stroke={complete ? '#10B981' : '#0F172A'}
            strokeWidth={complete ? 2 : 1.5}
          />
          {complete ? (
            <g data-testid="completed-cycler-strip">
              <rect x="30" y="31" width="124" height="18" rx="6" fill="rgba(255,255,255,0.16)" stroke="#6EE7B7" strokeWidth="1.2" strokeDasharray="3 2" />
              {[66, 92, 118].map((cx) => (
                <circle key={cx} cx={cx} cy="40" r="5" fill="#6EE7B7" stroke="#064E3B" strokeWidth="1" />
              ))}
              <text
                x="44"
                y="43"
                textAnchor="middle"
                fontSize="6.5"
                fontWeight="900"
                fill="#FFFFFF"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="plaintext"
              >
                {isAr ? 'اسحب' : 'DRAG'}
              </text>
              <text
                x="140"
                y="43"
                textAnchor="middle"
                fontSize="6.5"
                fontWeight="900"
                fill="#FFFFFF"
                direction="ltr"
              >
                ✓
              </text>
            </g>
          ) : (
            <text
              x="92"
              y="43"
              textAnchor="middle"
              fontSize="7.4"
              fontWeight="800"
              fill="#CBD5E1"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="plaintext"
            >
              {isAr ? 'الغطاء الحراري مغلق' : 'Heated Lid Closed'}
            </text>
          )}
        </g>
      ) : (
        <g onPointerDown={onLidPointerDown} style={{ cursor: 'grab' }} data-testid="cycler-open-lid">
          <rect x="14" y="0" width="156" height="24" rx="7" fill="#64748B" stroke="#0F172A" strokeWidth="1.4" />
          <text
            x="92"
            y="15"
            textAnchor="middle"
            fontSize="8"
            fontWeight="800"
            fill="#FFFFFF"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="plaintext"
          >
            {isAr ? 'اسحب الغطاء للإغلاق' : 'Drag Lid Shut'}
          </text>
          {/* Open tube block slot */}
          <rect x="20" y="30" width="144" height="22" rx="6" fill="#1E293B" stroke={stripLoaded ? '#4ADE80' : '#0284C7'} strokeWidth="1.5" strokeDasharray={stripLoaded ? undefined : '4 2'} />
          <text
            x="92"
            y="44"
            textAnchor="middle"
            fontSize="7.5"
            fontWeight="800"
            fill={stripLoaded ? '#4ADE80' : '#7DD3FC'}
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="plaintext"
          >
            {stripLoaded
              ? isAr
                ? 'تم تحميل الشريط ✓'
                : 'NTC • PC • Pt LOADED'
              : isAr
                ? 'أفلت شريط PCR هنا'
                : 'DROP PCR STRIP'}
          </text>
        </g>
      )}

      {/* Live Thermal Profile Screen */}
      <rect x="12" y="59" width="160" height="48" rx="6" fill="#0F172A" />
      {/* Accelerated 95 -> Tann -> 72 cycle waveform */}
      <path
        d={`M 20 80 L 38 70 L 56 ${95 - sliderPct * 12} L 76 78 L 94 70 L 112 ${95 - sliderPct * 12} L 132 78 L 156 78`}
        fill="none"
        stroke={running ? '#38BDF8' : complete ? '#4ADE80' : '#475569'}
        strokeWidth="2"
      />
      <text x="18" y="101" fontSize="7.2" fontWeight="900" fontFamily="ui-monospace, monospace" fill="#7DD3FC" direction="ltr">
        {`95° / ${annealingTempC}° / 72°`}
      </text>
      <text
        x="166"
        y="101"
        textAnchor="end"
        fontSize="7.2"
        fontWeight="900"
        fill={complete ? '#4ADE80' : '#FCD34D'}
        direction={isAr ? 'rtl' : 'ltr'}
        unicodeBidi="plaintext"
      >
        {isAr ? (
          <>
            {'الدورة '}
            <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">{`${currentCycle}/35`}</tspan>
          </>
        ) : (
          `CYC ${currentCycle}/35`
        )}
      </text>

      {/* Tactile Draggable Annealing Temp Slider (42–72 °C) — centered cleanly INSIDE cycler bounds */}
      <rect x="12" y="111" width="160" height="15" rx="4" fill="#E2E8F0" opacity="0.7" />
      <text
        x="92"
        y="121.5"
        textAnchor="middle"
        fontSize="7.2"
        fontWeight="800"
        fill="#1E293B"
        direction={isAr ? 'rtl' : 'ltr'}
        unicodeBidi="plaintext"
      >
        {isAr ? (
          <>
            {'حرارة الالتحام (المثلى '}
            <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">58 °C</tspan>
            {')'}
          </>
        ) : (
          'Annealing Temp (opt 58 °C)'
        )}
      </text>
      <g onPointerDown={onDialPointerDown} style={{ cursor: 'ew-resize' }} data-testid="annealing-temp-slider">
        <rect x="20" y="130" width="144" height="13" rx="6.5" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1" />
        {/* Optimal 58 °C zone marker */}
        <rect x={24 + ((56 - 42) / 30) * 126} y="131" width={(4 / 30) * 126} height="11" rx="2" fill="rgba(22,163,74,0.28)" />
        <circle cx={knobX} cy="136.5" r="8.5" fill={tempColor} stroke="#FFFFFF" strokeWidth="2" />
      </g>

      {/* On-device SVG RUN Switch */}
      <g onPointerDown={onRunPointerDown} style={{ cursor: 'pointer' }} data-testid="cycler-run-btn">
        <rect
          x="16"
          y="150"
          width="152"
          height="22"
          rx="6"
          fill={complete ? '#16A34A' : running ? '#0284C7' : lidClosed ? '#0F766E' : '#94A3B8'}
        />
        <text
          x="92"
          y="164"
          textAnchor="middle"
          fontSize="8.3"
          fontWeight="900"
          fill="#FFFFFF"
          direction={isAr ? 'rtl' : 'ltr'}
          unicodeBidi="plaintext"
        >
          {complete
            ? isAr
              ? 'اكتملت الدورات ✓'
              : 'COMPLETE ✓'
            : running
              ? isAr
                ? 'جارٍ التضخيم…'
                : 'CYCLING…'
              : isAr
                ? 'تشغيل 35 دورة'
                : 'RUN 35 CYCLES'}
        </text>
      </g>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. AgaroseGelTankSVG                                                       */
/* -------------------------------------------------------------------------- */

export interface AgaroseGelTankSVGProps {
  x?: number;
  y?: number;
  combRemoved: boolean;
  wells: Record<GelWellId, GelWellState>;
  blackPlugSocket: ElectrodeSocket;
  redPlugSocket: ElectrodeSocket;
  running: boolean;
  progressPct: number;
  isAr: boolean;
  onCombPointerDown?: (e: React.PointerEvent) => void;
  onRunPowerPointerDown?: (e: React.PointerEvent) => void;
}

export const AgaroseGelTankSVG: React.FC<AgaroseGelTankSVGProps> = ({
  x = 0,
  y = 0,
  combRemoved,
  wells,
  blackPlugSocket,
  redPlugSocket,
  running,
  progressPct,
  isAr,
  onCombPointerDown,
  onRunPowerPointerDown,
}) => {
  const reversed = redPlugSocket === 'top' && blackPlugSocket === 'bottom';
  const dyeDir = reversed ? -1 : 1;
  const dyeOffset = (progressPct / 100) * 90 * dyeDir;
  const laneOrder: Array<{ id: GelWellId; label: string }> = [
    { id: 'ladder', label: 'L' },
    { id: 'ntc', label: 'NTC' },
    { id: 'pc', label: 'PC' },
    { id: 'pt', label: 'Pt' },
  ];

  return (
    <g transform={`translate(${x}, ${y})`} data-testid="agarose-gel-tank">
      {/* Tank body filled with 1× TAE buffer */}
      <rect x="0" y="0" width="244" height="196" rx="14" fill="#EFF6FF" stroke="#475569" strokeWidth="2" />

      {/* Top Socket (near wells) */}
      <circle
        cx="122"
        cy="18"
        r="11"
        fill={
          blackPlugSocket === 'top'
            ? '#0F172A'
            : redPlugSocket === 'top'
              ? '#DC2626'
              : '#FFFFFF'
        }
        stroke="#475569"
        strokeWidth="2"
        strokeDasharray={!blackPlugSocket && !redPlugSocket ? '3 2' : undefined}
        data-testid="socket-top"
      />
      <text x="148" y="21" fontSize="7.5" fontWeight="800" fill="#475569" direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
        {blackPlugSocket === 'top' ? '−' : redPlugSocket === 'top' ? '+' : isAr ? 'مقبس علوي' : 'Top'}
      </text>

      {/* Platinum wire top + electrolysis bubbles when running */}
      <line x1="22" y1="36" x2="222" y2="36" stroke="#94A3B8" strokeWidth="2" />
      {running &&
        [40, 82, 128, 166, 202].map((bx, i) => (
          <circle key={`tb-${bx}`} cx={bx} cy={36 - ((progressPct + i * 17) % 10)} r="1.8" fill="#38BDF8" opacity="0.8" />
        ))}

      {/* 1.5% Agarose Gel Slab */}
      <rect x="26" y="42" width="192" height="114" rx="8" fill="rgba(224,242,254,0.88)" stroke="#0284C7" strokeWidth="1.5" />

      {/* Wells + Loading Dye Migration Fronts */}
      {laneOrder.map(({ id, label }, idx) => {
        const wx = 54 + idx * 44;
        const loaded = wells[id].loaded;
        return (
          <g key={id} data-testid={`gel-well-${id}`}>
            <rect
              x={wx - 13}
              y="52"
              width="26"
              height="10"
              rx="2"
              fill={loaded ? '#1D4ED8' : combRemoved ? '#0F172A' : '#94A3B8'}
              stroke="#475569"
              strokeWidth="1"
            />
            <text x={wx} y="49" textAnchor="middle" fontSize="7.5" fontWeight="900" fontFamily="ui-monospace, monospace" fill="#0F172A" direction="ltr">
              {label}
            </text>
            {/* Moving blue loading-dye band */}
            {loaded && progressPct > 0 && (
              <rect
                x={wx - 12}
                y={Math.max(40, Math.min(148, 56 + dyeOffset))}
                width="24"
                height="5"
                rx="2"
                fill={reversed ? '#DC2626' : '#2563EB'}
                opacity="0.72"
              />
            )}
          </g>
        );
      })}

      {/* Draggable Gel Comb */}
      {!combRemoved && (
        <g onPointerDown={onCombPointerDown} style={{ cursor: 'ns-resize' }} data-testid="gel-comb">
          <rect x="34" y="42" width="176" height="14" rx="3" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.6" />
          <text x="122" y="52" textAnchor="middle" fontSize="7.5" fontWeight="900" fill="#0F172A" direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
            {isAr ? 'اسحب المشط للأعلى ↑' : 'Pull Comb Up ↑'}
          </text>
        </g>
      )}

      {/* Platinum wire bottom + electrolysis bubbles */}
      <line x1="22" y1="162" x2="222" y2="162" stroke="#94A3B8" strokeWidth="2" />
      {running &&
        [48, 92, 138, 178].map((bx, i) => (
          <circle key={`bb-${bx}`} cx={bx} cy={162 - ((progressPct + i * 21) % 10)} r="1.8" fill="#38BDF8" opacity="0.8" />
        ))}

      {/* Bottom Socket (far end — Red +) */}
      <circle
        cx="122"
        cy="179"
        r="11"
        fill={
          redPlugSocket === 'bottom'
            ? '#DC2626'
            : blackPlugSocket === 'bottom'
              ? '#0F172A'
              : '#FFFFFF'
        }
        stroke="#475569"
        strokeWidth="2"
        strokeDasharray={!blackPlugSocket && !redPlugSocket ? '3 2' : undefined}
        data-testid="socket-bottom"
      />
      <text x="148" y="182" fontSize="7.5" fontWeight="800" fill="#475569" direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
        {redPlugSocket === 'bottom' ? '+' : blackPlugSocket === 'bottom' ? '−' : isAr ? 'مقبس سفلي' : 'Bottom'}
      </text>

      {/* Power Supply Switch */}
      <g onPointerDown={onRunPowerPointerDown} style={{ cursor: 'pointer' }} data-testid="gel-power-btn">
        <rect x="180" y="170" width="54" height="19" rx="5" fill={running ? '#16A34A' : '#0F766E'} />
        <text x="207" y="182.5" textAnchor="middle" fontSize="7.5" fontWeight="900" fill="#FFFFFF" direction="ltr">
          {running ? `${Math.round(progressPct)}%` : '100 V'}
        </text>
      </g>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. UVTransilluminatorSVG                                                   */
/* -------------------------------------------------------------------------- */

export interface UVTransilluminatorSVGProps {
  x?: number;
  y?: number;
  gel: Record<GelWellId, GelLaneResult>;
  gelLoaded: boolean;
  shieldClosed: boolean;
  rulerBp: number;
  isAr: boolean;
  onRulerPointerDown?: (e: React.PointerEvent) => void;
  onShieldPointerDown?: (e: React.PointerEvent) => void;
}

export const UVTransilluminatorSVG: React.FC<UVTransilluminatorSVGProps> = ({
  x = 0,
  y = 0,
  gel,
  gelLoaded,
  shieldClosed,
  rulerBp,
  isAr,
  onRulerPointerDown,
  onShieldPointerDown,
}) => {
  const lanes: Array<{ id: GelWellId; label: string }> = [
    { id: 'ladder', label: 'L' },
    { id: 'ntc', label: 'NTC' },
    { id: 'pc', label: 'PC' },
    { id: 'pt', label: 'Pt' },
  ];
  const gelTopY = 38;
  const gelHeight = 164;
  const rulerY = gelTopY + bpToMigrationFraction(rulerBp) * gelHeight;

  return (
    <g transform={`translate(${x}, ${y})`} data-testid="uv-transilluminator">
      {/* Dark-room frame */}
      <rect x="0" y="0" width="286" height="224" rx="14" fill="#09090B" stroke="#475569" strokeWidth="2" />
      <text x="143" y="20" textAnchor="middle" fontSize="9.2" fontWeight="900" fill="#C4B5FD" direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
        {isAr ? (
          <>
            {'كاشف '}
            <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">UV • 312 nm</tspan>
          </>
        ) : (
          'UV TRANSILLUMINATOR • 312 nm'
        )}
      </text>

      {/* UV Gel surface */}
      <rect x="24" y={gelTopY} width="238" height={gelHeight} rx="8" fill="#1E1B4B" stroke="#6D28D9" strokeWidth="1.5" />

      {!gelLoaded ? (
        <text x="143" y="122" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#A78BFA" direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
          {isAr ? 'اسحب الهلام إلى هنا لفحصه تحت UV' : 'Drop Completed Gel Here'}
        </text>
      ) : (
        <g>
          {lanes.map(({ id, label }, idx) => {
            const lx = 58 + idx * 56;
            const lane = gel[id];
            return (
              <g key={id} data-testid={`uv-lane-${id}`}>
                <text x={lx} y={gelTopY + 13} textAnchor="middle" fontSize="8.5" fontWeight="900" fontFamily="ui-monospace, monospace" fill="#E9D5FF" direction="ltr">
                  {label}
                </text>
                {lane.smeared && (
                  <rect
                    x={lx - 15}
                    y={gelTopY + 26}
                    width="30"
                    height={gelHeight - 36}
                    rx="4"
                    fill="rgba(167,243,208,0.14)"
                  />
                )}
                {lane.bands.map((b, bi) => {
                  const by = gelTopY + bpToMigrationFraction(b.bp) * gelHeight;
                  return (
                    <g key={`${id}-${b.bp}-${bi}`}>
                      <rect
                        x={lx - 16}
                        y={by - 2.5}
                        width="32"
                        height={b.intensity === 'strong' ? 5 : 3.5}
                        rx="2"
                        fill={
                          b.isNonSpecific
                            ? '#FCA5A5'
                            : b.intensity === 'strong'
                              ? '#6EE7B7'
                              : '#A7F3D0'
                        }
                        opacity={b.intensity === 'smear' ? 0.45 : b.intensity === 'weak' ? 0.72 : 1}
                      />
                      {id === 'ladder' && (
                        <text
                          x={lx - 20}
                          y={by + 2.5}
                          textAnchor="end"
                          fontSize="6"
                          fontWeight="800"
                          fontFamily="ui-monospace, monospace"
                          fill="#DDD6FE"
                          direction="ltr"
                        >
                          {b.bp}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* Interactive Amber UV Safety Shield */}
          {shieldClosed ? (
            <rect
              x="18"
              y={gelTopY - 4}
              width="250"
              height={gelHeight + 8}
              rx="10"
              fill="rgba(245,158,11,0.16)"
              stroke="#F59E0B"
              strokeWidth="2"
              pointerEvents="none"
            />
          ) : (
            <g onPointerDown={onShieldPointerDown} style={{ cursor: 'pointer' }} data-testid="uv-safety-shield">
              <rect x="24" y={gelTopY + gelHeight - 24} width="238" height="22" rx="6" fill="rgba(245,158,11,0.85)" />
              <text x="143" y={gelTopY + gelHeight - 10} textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#451A03" direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
                {isAr ? 'انقر لإغلاق درع الحماية UV' : 'Tap to Close Amber UV Shield'}
              </text>
            </g>
          )}

          {/* Draggable Horizontal bp Ruler */}
          {shieldClosed && (
            <g onPointerDown={onRulerPointerDown} style={{ cursor: 'ns-resize' }} data-testid="uv-bp-ruler">
              <line x1="20" y1={rulerY} x2="266" y2={rulerY} stroke="#FDE047" strokeWidth="1.8" strokeDasharray="5 3" />
              <rect x="208" y={rulerY - 9} width="60" height="18" rx="4" fill="#FDE047" />
              <text x="238" y={rulerY + 3} textAnchor="middle" fontSize="8.5" fontWeight="900" fontFamily="ui-monospace, monospace" fill="#0F172A" direction="ltr">
                {`${rulerBp} bp`}
              </text>
            </g>
          )}
        </g>
      )}
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. PcrRealityBridgeCard (Scene 4 ONLY — Locked in Exam Until Submit)       */
/* -------------------------------------------------------------------------- */

export interface PcrRealityBridgeCardProps {
  lang: Language;
  mode: LabMode;
  submitted: boolean;
}

type PcrHotspotId = 'tubes' | 'ntc' | 'polarity';

export const PcrRealityBridgeCard: React.FC<PcrRealityBridgeCardProps> = ({
  lang,
  mode,
  submitted,
}) => {
  const isAr = lang === 'ar';
  const [img1Failed, setImg1Failed] = useState(false);
  const [img2Failed, setImg2Failed] = useState(false);
  const [hotspot, setHotspot] = useState<PcrHotspotId>('tubes');

  const isLocked = mode === 'exam' && !submitted;

  const content: Record<PcrHotspotId, { tab: { ar: string; en: string }; body: { ar: string; en: string } }> = {
    tubes: {
      tab: { ar: 'EDTA مقابل Heparin', en: 'EDTA vs Heparin' },
      body: {
        ar: 'يحفظ أنبوب EDTA البنفسجي الحمض النووي للاستخلاص وتفاعل PCR، بينما يثبّط Heparin الأخضر إنزيم Taq Polymerase تماماً رغم ظهور قراءة طبيعية على قارئ Micro-UV.',
        en: 'Purple EDTA preserves genomic DNA cleanly for PCR, whereas Green Heparin irreversibly poisons Taq Polymerase even when Micro-UV looks normal.',
      },
    },
    ntc: {
      tab: { ar: 'تلوّث NTC', en: 'NTC Carryover' },
      body: {
        ar: 'ظهور أي حزمة مضيئة في مسار الشاهد السلبي NTC يعني تلوّثاً متبادلاً بالأمبليكونات أو PC، ويُلزم المختبر بإبطال التشغيل كاملاً وإعادته.',
        en: 'Any glowing band in the NTC lane indicates amplicon/PC carryover contamination and forces rejection and repeat of the entire clinical PCR run.',
      },
    },
    polarity: {
      tab: { ar: 'Run to Red (+)', en: 'Run to Red (+)' },
      body: {
        ar: 'تحمل جزيئات DNA شحنة سالبة بفضل مجموعات الفوسفات، لذلك تهاجر دائماً نحو القطب الأحمر الموجب (+). وتمرّ القطع الأقصر (bp أقل) بسرعة أكبر عبر مسام الأجاروز.',
        en: 'Because DNA has a negatively charged phosphate backbone, fragments always migrate toward the Red (+) anode, with shorter bp fragments traveling faster through agarose pores.',
      },
    },
  };

  return (
    <section
      data-testid="pcr-reality-bridge"
      className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-violet-50 text-violet-700 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
              {isAr ? 'جسر الواقع المخبري (الهلام الحقيقي تحت UV)' : 'Laboratory Reality Bridge (Real UV Agarose Gel)'}
            </h3>
            <p className="text-[11px] font-medium text-slate-500">
              {isAr
                ? 'اربط نتائج المحاكاة بصور الهلام الحقيقي والمسطّرة القياسية'
                : 'Connect your run to real UV transilluminator agarose gel & DNA ladder images'}
            </p>
          </div>
        </div>
        {isLocked && (
          <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10.5px] font-bold text-amber-800 shrink-0">
            <Lock className="w-3 h-3" aria-hidden="true" />
            {isAr ? 'مقفل حتى التسليم' : 'Locked'}
          </span>
        )}
      </div>

      {isLocked ? (
        <div
          data-testid="pcr-reality-bridge-locked"
          className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 p-4 text-center space-y-1"
        >
          <p className="text-xs font-extrabold text-amber-950">
            {isAr ? 'الصور المرجعية مخفية مؤقتاً في وضع الامتحان' : 'Reference visuals are locked until submission in Exam Mode'}
          </p>
          <p className="text-[11px] font-medium text-amber-800">
            {isAr
              ? 'اعتمد حساب A₂₆₀/A₂₈₀ وقرارَي المختبر والسريرية لفتح جسر الواقع.'
              : 'Submit purity math, sizing, and Dual Decision to unlock the Reality Bridge.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <figure className="rounded-xl border border-slate-200 bg-slate-950 overflow-hidden">
              <div className="relative aspect-[16/10] flex items-center justify-center">
                {!img1Failed ? (
                  <img
                    src="/images/atlas/agarose-gel-uv-real.webp"
                    alt={isAr ? 'هلام أجاروز مضيء تحت UV' : 'Real glowing UV agarose gel'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    onError={() => setImg1Failed(true)}
                  />
                ) : (
                  <svg viewBox="0 0 240 150" className="w-full h-full" role="img" aria-label="Glowing UV agarose gel diagram">
                    <rect width="240" height="150" fill="#09090B" />
                    <rect x="22" y="16" width="196" height="118" rx="8" fill="#1E1B4B" stroke="#7C3AED" strokeWidth="1.5" />
                    {[48, 92, 136, 180].map((lx, i) => (
                      <g key={lx}>
                        <rect x={lx - 13} y="24" width="26" height="5" rx="1" fill="#4C1D95" />
                        {(i === 0 ? [42, 56, 70, 84, 98, 112] : i === 1 ? [] : i === 2 ? [58, 90] : [58, 90]).map((by) => (
                          <rect key={by} x={lx - 12} y={by} width="24" height="4" rx="2" fill="#6EE7B7" />
                        ))}
                      </g>
                    ))}
                  </svg>
                )}
                <span className="absolute top-1.5 end-1.5 inline-flex items-center gap-1 rounded bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold text-white">
                  <Eye className="w-3 h-3" aria-hidden="true" />
                  {isAr ? 'هلام UV' : 'UV Gel'}
                </span>
              </div>
              <figcaption className="px-2.5 py-1.5 bg-slate-50 text-[10px] font-medium text-slate-500 flex items-center justify-between gap-2">
                <span>{isAr ? 'هلام 1.5% أجاروز تحت 312 nm' : '1.5% Agarose gel at 312 nm'}</span>
                <ChemText className="text-[9.5px] text-slate-400">CC BY-SA 4.0 — Wikimedia Commons</ChemText>
              </figcaption>
            </figure>

            <figure className="rounded-xl border border-slate-200 bg-slate-950 overflow-hidden">
              <div className="relative aspect-[16/10] flex items-center justify-center">
                {!img2Failed ? (
                  <img
                    src="/images/atlas/agarose-gel-ladder-uv.webp"
                    alt={isAr ? 'مسطّرة DNA Ladder تحت UV' : 'DNA ladder reference under UV'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    onError={() => setImg2Failed(true)}
                  />
                ) : (
                  <svg viewBox="0 0 240 150" className="w-full h-full" role="img" aria-label="DNA Ladder reference under UV">
                    <rect width="240" height="150" fill="#09090B" />
                    <rect x="22" y="16" width="196" height="118" rx="8" fill="#1E1B4B" stroke="#7C3AED" strokeWidth="1.5" />
                    {[
                      { bp: '1000', y: 34 },
                      { bp: '750', y: 48 },
                      { bp: '500', y: 64 },
                      { bp: '385', y: 76 },
                      { bp: '250', y: 94 },
                      { bp: '100', y: 116 },
                    ].map((b) => (
                      <g key={b.bp}>
                        <rect x="78" y={b.y} width="40" height={b.bp === '500' ? 5 : 3.5} rx="2" fill={b.bp === '385' ? '#FDE047' : '#6EE7B7'} />
                        <text x="128" y={b.y + 4} fontSize="8" fontWeight="800" fontFamily="ui-monospace, monospace" fill="#E9D5FF" direction="ltr">
                          {`${b.bp} bp`}
                        </text>
                      </g>
                    ))}
                  </svg>
                )}
                <span className="absolute top-1.5 end-1.5 inline-flex items-center gap-1 rounded bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold text-white">
                  <Eye className="w-3 h-3" aria-hidden="true" />
                  {isAr ? 'مسطّرة bp' : 'DNA Ladder'}
                </span>
              </div>
              <figcaption className="px-2.5 py-1.5 bg-slate-50 text-[10px] font-medium text-slate-500 flex items-center justify-between gap-2">
                <span>{isAr ? 'تحديد الحجم اللوغاريتمي بالـ Ladder' : 'Logarithmic bp sizing ladder'}</span>
                <ChemText className="text-[9.5px] text-slate-400">CC BY-SA 4.0 — Wikimedia Commons</ChemText>
              </figcaption>
            </figure>
          </div>

          <div className="grid grid-cols-3 gap-1.5" role="tablist">
            {(['tubes', 'ntc', 'polarity'] as PcrHotspotId[]).map((hid) => (
              <button
                key={hid}
                type="button"
                role="tab"
                aria-selected={hotspot === hid}
                onClick={() => setHotspot(hid)}
                className={`px-2 py-1.5 rounded-lg border text-[10.5px] font-bold cursor-pointer ${
                  hotspot === hid
                    ? 'bg-violet-600 text-white border-violet-700'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {content[hid].tab[lang]}
              </button>
            ))}
          </div>
          <div className="rounded-xl border border-violet-100 bg-violet-50/50 px-3 py-2 text-[11.5px] font-medium text-slate-800 leading-relaxed">
            {renderChemBidi(content[hotspot].body[lang], isAr, 'font-mono')}
          </div>
        </div>
      )}
    </section>
  );
};

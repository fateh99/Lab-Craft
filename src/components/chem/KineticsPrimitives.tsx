import React, { useId, useState } from 'react';
import { Flame, Lock, Sparkles, Timer } from 'lucide-react';
import type { Language } from '../../types/lab';
import type { LabRunMode } from '../../types/labDiagnostics';
import type { ArrheniusRegression, KineticsRunId } from './kineticsEngine';
import { ChemText, renderChemBidi } from '../common/ChemText';

/* -------------------------------------------------------------------------- */
/* 1. DigitalStopwatchSVG                                                     */
/* -------------------------------------------------------------------------- */

export interface StopwatchLapItem {
  runId: KineticsRunId;
  shortLabel: string;
  timeSec: number;
  deltaSec?: number;
}

export interface DigitalStopwatchSVGProps {
  x?: number;
  y?: number;
  scale?: number;
  lang: Language;
  elapsedSec: number;
  running: boolean;
  laps?: StopwatchLapItem[];
  highlightStart?: boolean;
  highlightStop?: boolean;
  compact?: boolean;
  onStartStop: () => void;
  onReset: () => void;
}

export const DigitalStopwatchSVG: React.FC<DigitalStopwatchSVGProps> = ({
  x = 0,
  y = 0,
  scale = 1,
  lang,
  elapsedSec,
  running,
  laps = [],
  highlightStart = false,
  highlightStop = false,
  compact = false,
  onStartStop,
  onReset,
}) => {
  const isAr = lang === 'ar';
  const display = `${elapsedSec.toFixed(2).padStart(5, '0')} s`;
  const btnLabel = running
    ? isAr
      ? 'إيقاف'
      : 'STOP'
    : isAr
      ? 'ابدأ'
      : 'START';

  if (compact) {
    return (
      <g
        transform={`translate(${x}, ${y}) scale(${scale})`}
        data-testid="digital-stopwatch-svg"
        style={{ touchAction: 'none', userSelect: 'none' }}
      >
        <rect
          x="0"
          y="0"
          width="164"
          height="64"
          rx="14"
          fill="#1E293B"
          stroke={highlightStart || highlightStop ? '#0EA5E9' : '#334155'}
          strokeWidth={highlightStart || highlightStop ? 2.4 : 1.5}
        />
        {/* Left LCD */}
        <rect
          x="7"
          y="7"
          width="90"
          height="50"
          rx="9"
          fill="#0F172A"
          stroke="#334155"
          strokeWidth="1"
        />
        <circle
          cx="16"
          cy="17"
          r="2.8"
          fill={running ? '#10B981' : elapsedSec > 0 ? '#F59E0B' : '#475569'}
        />
        <text
          x="56"
          y="20"
          textAnchor="middle"
          fontSize="6.6"
          fontWeight="800"
          fill={running ? '#34D399' : '#94A3B8'}
        >
          {running
            ? isAr
              ? 'قيد العد'
              : 'RUNNING'
            : isAr
              ? 'ساعة إيقاف'
              : 'CHRONO'}
        </text>
        <text
          x="90"
          y="42"
          textAnchor="end"
          direction="ltr"
          fontSize="16.5"
          fontWeight="900"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fill={highlightStop ? '#FBBF24' : '#38BDF8'}
          data-testid="stopwatch-readout"
        >
          {display}
        </text>
        <text
          x="52"
          y="53"
          textAnchor="middle"
          direction="ltr"
          fontSize="6.2"
          fontWeight="700"
          fill="#64748B"
        >
          {laps.length > 0 ? `${laps.length}/5` : '0.01 s'}
        </text>

        {/* Tactile START / STOP */}
        <g
          data-testid="stopwatch-start-stop-btn"
          role="button"
          tabIndex={0}
          aria-label={running ? 'Stop stopwatch' : 'Start stopwatch'}
          onPointerDown={(e) => {
            e.stopPropagation();
            onStartStop();
          }}
          className="cursor-pointer"
        >
          <rect
            x="103"
            y="7"
            width="54"
            height="28"
            rx="8"
            fill={running ? '#DC2626' : '#059669'}
            stroke={highlightStart || highlightStop ? '#FDE047' : '#0F172A'}
            strokeWidth={highlightStart || highlightStop ? 2.1 : 1}
          />
          <text
            x="130"
            y="25"
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="900"
            fill="#FFFFFF"
          >
            {btnLabel}
          </text>
        </g>

        {/* Tactile RESET */}
        <g
          data-testid="stopwatch-reset-btn"
          role="button"
          tabIndex={0}
          aria-label="Reset stopwatch"
          onPointerDown={(e) => {
            e.stopPropagation();
            onReset();
          }}
          className="cursor-pointer"
        >
          <rect
            x="103"
            y="38"
            width="54"
            height="19"
            rx="6"
            fill="#334155"
            stroke="#475569"
            strokeWidth="1"
          />
          <text
            x="130"
            y="50.5"
            textAnchor="middle"
            fontSize="7.4"
            fontWeight="800"
            fill="#E2E8F0"
          >
            {isAr ? 'تصفير' : 'RST'}
          </text>
        </g>
      </g>
    );
  }

  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale})`}
      data-testid="digital-stopwatch-svg"
      style={{ touchAction: 'none', userSelect: 'none' }}
    >
      {/* Shadow */}
      <ellipse cx="72" cy="146" rx="64" ry="8" fill="rgba(15,23,42,0.16)" />

      {/* Outer metallic/slate housing */}
      <rect
        x="4"
        y="12"
        width="136"
        height="130"
        rx="20"
        fill="#1E293B"
        stroke={highlightStart || highlightStop ? '#0EA5E9' : '#334155'}
        strokeWidth={highlightStart || highlightStop ? 2.6 : 1.8}
      />
      {/* Top bezel accent */}
      <rect x="46" y="4" width="52" height="10" rx="5" fill="#475569" />

      {/* High-contrast LCD Screen */}
      <rect
        x="14"
        y="24"
        width="116"
        height="48"
        rx="10"
        fill="#0F172A"
        stroke="#334155"
        strokeWidth="1.2"
      />
      <circle
        cx="25"
        cy="34"
        r="3.2"
        fill={running ? '#10B981' : elapsedSec > 0 ? '#F59E0B' : '#475569'}
      />
      <text
        x="78"
        y="37"
        textAnchor="middle"
        fontSize="7.5"
        fontWeight="800"
        fill={running ? '#34D399' : '#94A3B8'}
      >
        {running
          ? isAr
            ? 'قيد العد'
            : 'RUNNING'
          : isAr
            ? 'ساعة إيقاف'
            : 'CHRONO'}
      </text>
      <text
        x="121"
        y="61"
        textAnchor="end"
        direction="ltr"
        fontSize="21"
        fontWeight="900"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        fill={highlightStop ? '#FBBF24' : '#38BDF8'}
        data-testid="stopwatch-readout"
      >
        {display}
      </text>

      {/* Primary START / STOP Tactile Button */}
      <g
        data-testid="stopwatch-start-stop-btn"
        role="button"
        tabIndex={0}
        aria-label={running ? 'Stop stopwatch' : 'Start stopwatch'}
        onPointerDown={(e) => {
          e.stopPropagation();
          onStartStop();
        }}
        className="cursor-pointer"
      >
        <rect
          x="14"
          y="79"
          width="74"
          height="28"
          rx="8"
          fill={running ? '#DC2626' : '#059669'}
          stroke={highlightStart || highlightStop ? '#FDE047' : '#0F172A'}
          strokeWidth={highlightStart || highlightStop ? 2.2 : 1}
        />
        <text
          x="51"
          y="97"
          textAnchor="middle"
          fontSize="10.5"
          fontWeight="900"
          fill="#FFFFFF"
        >
          {btnLabel}
        </text>
      </g>

      {/* RESET Tactile Button */}
      <g
        data-testid="stopwatch-reset-btn"
        role="button"
        tabIndex={0}
        aria-label="Reset stopwatch"
        onPointerDown={(e) => {
          e.stopPropagation();
          onReset();
        }}
        className="cursor-pointer"
      >
        <rect
          x="93"
          y="79"
          width="37"
          height="28"
          rx="8"
          fill="#334155"
          stroke="#475569"
          strokeWidth="1"
        />
        <text
          x="111.5"
          y="96.5"
          textAnchor="middle"
          fontSize="8.5"
          fontWeight="800"
          fill="#E2E8F0"
        >
          {isAr ? 'تصفير' : 'RST'}
        </text>
      </g>

      {/* Subtle Lap History Strip (up to 3 most recent chips) */}
      <g transform="translate(14, 114)">
        <rect x="0" y="0" width="116" height="20" rx="6" fill="#0F172A" opacity="0.72" />
        {laps.length === 0 ? (
          <text
            x="58"
            y="13"
            textAnchor="middle"
            fontSize="7"
            fontWeight="700"
            fill="#64748B"
          >
            {isAr ? 'سجل الأزمنة: —' : 'Laps: —'}
          </text>
        ) : (
          laps.slice(-3).map((lap, idx) => (
            <text
              key={`${lap.runId}-${idx}`}
              x={6 + idx * 38}
              y="13"
              direction="ltr"
              fontSize="6.7"
              fontWeight="800"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              fill="#BAE6FD"
            >
              {lap.shortLabel}:{lap.timeSec.toFixed(1)}
            </text>
          ))
        )}
      </g>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. ThermostaticWaterBathSVG                                                */
/* -------------------------------------------------------------------------- */

export interface ThermostaticWaterBathSVGProps {
  x?: number;
  y?: number;
  scale?: number;
  lang: Language;
  setpointC: number;
  currentTempC: number;
  flaskADocked: boolean;
  flaskBDocked: boolean;
  equilibrationPct: number; // 0..100
  onSelectSetpoint?: (tempC: 25 | 35 | 45) => void;
  highlightWells?: boolean;
}

export const ThermostaticWaterBathSVG: React.FC<ThermostaticWaterBathSVGProps> = ({
  x = 0,
  y = 0,
  scale = 1,
  lang,
  setpointC,
  currentTempC,
  flaskADocked,
  flaskBDocked,
  equilibrationPct,
  onSelectSetpoint,
  highlightWells = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const isAr = lang === 'ar';
  const heated = setpointC > 26;
  const pct = Math.max(0, Math.min(100, equilibrationPct));

  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale})`}
      data-testid="thermostatic-water-bath-svg"
      style={{ touchAction: 'none', userSelect: 'none' }}
    >
      <defs>
        <linearGradient id={`bathWater-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={heated ? 'rgba(251,146,60,0.28)' : 'rgba(56,189,248,0.28)'} />
          <stop offset="100%" stopColor={heated ? 'rgba(14,165,233,0.42)' : 'rgba(14,165,233,0.34)'} />
        </linearGradient>
      </defs>

      {/* Bench shadow */}
      <ellipse cx="110" cy="148" rx="102" ry="9" fill="rgba(15,23,42,0.14)" />

      {/* Outer water bath basin */}
      <rect
        x="8"
        y="38"
        width="204"
        height="108"
        rx="16"
        fill="#F8FAFC"
        stroke="#64748B"
        strokeWidth="2"
      />
      {/* Stainless inner cavity */}
      <rect
        x="18"
        y="46"
        width="184"
        height="52"
        rx="10"
        fill={`url(#bathWater-${uid})`}
        stroke={highlightWells ? '#0EA5E9' : '#94A3B8'}
        strokeWidth={highlightWells ? 2.4 : 1.3}
      />

      {/* Rising thermal ripples when heated */}
      {heated && (
        <g opacity="0.6" data-testid="water-bath-ripples">
          <path d="M 48,40 Q 44,31 49,22" fill="none" stroke="#F97316" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M 110,36 Q 115,27 109,18" fill="none" stroke="#EA580C" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M 170,40 Q 166,31 171,22" fill="none" stroke="#F97316" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )}

      {/* Docking Well A (Left) */}
      <ellipse
        cx="66"
        cy="72"
        rx="34"
        ry="15"
        fill={flaskADocked ? 'rgba(16,185,129,0.22)' : 'rgba(255,255,255,0.45)'}
        stroke={flaskADocked ? '#059669' : highlightWells ? '#0EA5E9' : '#64748B'}
        strokeWidth="1.8"
        strokeDasharray={flaskADocked ? undefined : '4 3'}
      />
      <text x="66" y="75" textAnchor="middle" fontSize="9" fontWeight="900" fill={flaskADocked ? '#065F46' : '#334155'}>
        {flaskADocked ? (isAr ? 'دورق A ✓' : 'Well A ✓') : isAr ? 'مكان A' : 'Well A'}
      </text>

      {/* Docking Well B (Right) */}
      <ellipse
        cx="154"
        cy="72"
        rx="34"
        ry="15"
        fill={flaskBDocked ? 'rgba(16,185,129,0.22)' : 'rgba(255,255,255,0.45)'}
        stroke={flaskBDocked ? '#059669' : highlightWells ? '#0EA5E9' : '#64748B'}
        strokeWidth="1.8"
        strokeDasharray={flaskBDocked ? undefined : '4 3'}
      />
      <text x="154" y="75" textAnchor="middle" fontSize="9" fontWeight="900" fill={flaskBDocked ? '#065F46' : '#334155'}>
        {flaskBDocked ? (isAr ? 'دورق B ✓' : 'Well B ✓') : isAr ? 'مكان B' : 'Well B'}
      </text>

      {/* Front digital control panel */}
      <rect x="18" y="104" width="184" height="34" rx="9" fill="#0F172A" />
      <text
        x="52"
        y="120"
        textAnchor="middle"
        direction="ltr"
        fontSize="11"
        fontWeight="900"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        fill={heated ? '#FB923C' : '#38BDF8'}
      >
        {currentTempC.toFixed(1)}°C
      </text>
      <text x="52" y="131" textAnchor="middle" fontSize="6.6" fontWeight="700" fill="#94A3B8">
        {isAr ? `الهدف: \u2066${setpointC.toFixed(1)}°C\u2069` : `SET: ${setpointC.toFixed(1)}°C`}
      </text>

      {/* Temperature dial buttons (25 / 35 / 45 °C) */}
      {([25, 35, 45] as const).map((t, idx) => {
        const active = Math.abs(setpointC - t) < 0.5;
        return (
          <g
            key={t}
            data-testid={`bath-setpoint-${t}`}
            onPointerDown={(e) => {
              e.stopPropagation();
              onSelectSetpoint?.(t);
            }}
            className="cursor-pointer"
          >
            <rect
              x={86 + idx * 37}
              y="110"
              width="33"
              height="22"
              rx="6"
              fill={active ? (t >= 35 ? '#EA580C' : '#0284C7') : '#334155'}
            />
            <text
              x={102.5 + idx * 37}
              y="124"
              textAnchor="middle"
              direction="ltr"
              fontSize="8.5"
              fontWeight="900"
              fill="#FFFFFF"
            >
              {t}°
            </text>
          </g>
        );
      })}

      {/* Thermal equilibration progress strip */}
      <g transform="translate(18, 152)">
        <rect x="0" y="0" width="184" height="8" rx="4" fill="#E2E8F0" />
        <rect
          x="0"
          y="0"
          width={(pct / 100) * 184}
          height="8"
          rx="4"
          fill={pct >= 98 ? '#059669' : '#F97316'}
        />
        <text x="92" y="18" textAnchor="middle" fontSize="8" fontWeight="800" fill="#334155">
          {pct >= 98
            ? isAr
              ? 'اتزان حراري مكتمل ✓'
              : 'Thermal Equilibrium Reached ✓'
            : isAr
              ? `الاتزان الحراري: ${Math.round(pct)}%`
              : `Equilibration: ${Math.round(pct)}%`}
        </text>
      </g>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. ReactionFlaskClockSVG                                                   */
/* -------------------------------------------------------------------------- */

export interface ReactionFlaskClockSVGProps {
  x?: number;
  y?: number;
  scale?: number;
  lang: Language;
  label: string;
  volumeMl: number;
  maxVolumeMl?: number;
  /** 0 (crystal clear) -> 1 (full endpoint color) */
  colorTransition: number;
  /** true when starch omitted -> pale amber-yellow instead of blue-black */
  amberEndpoint?: boolean;
  /** true when showing swirling vortex animation */
  swirling?: boolean;
  /** current swirl mixing percentage (0..100) */
  stirPct?: number;
  /** Optional subtle tilt angle while pouring */
  tiltDeg?: number;
  /** Base liquid tint before mixing (e.g., persulfate pale or clear) */
  baseTint?: string;
  highlight?: boolean;
  showStirMeter?: boolean;
  /** Live floating volume delta badge right above rim during pouring */
  floatingDeltaLabel?: string | null;
  /** Optional rinse/empty button beside flask rim when volume > 0 */
  canRinse?: boolean;
  onRinse?: () => void;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerMove?: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerUp?: (e: React.PointerEvent<SVGGElement>) => void;
  testId?: string;
}

export const ReactionFlaskClockSVG: React.FC<ReactionFlaskClockSVGProps> = ({
  x = 0,
  y = 0,
  scale = 1,
  lang,
  label,
  volumeMl,
  maxVolumeMl = 65,
  colorTransition,
  amberEndpoint = false,
  swirling = false,
  stirPct = 0,
  tiltDeg = 0,
  baseTint = 'rgba(224,242,254,0.48)',
  highlight = false,
  showStirMeter = false,
  floatingDeltaLabel = null,
  canRinse = false,
  onRinse,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  testId = 'reaction-flask-clock-svg',
}) => {
  const uid = useId().replace(/:/g, '');
  const isAr = lang === 'ar';
  const clampedVol = Math.max(0, Math.min(maxVolumeMl, volumeMl));
  const fillFrac = clampedVol / maxVolumeMl;
  const liquidTopY = 128 - fillFrac * 68;
  const tCol = Math.max(0, Math.min(1, colorTransition));

  const endpointRgb = amberEndpoint ? '250, 204, 21' : '15, 23, 42';
  const endpointStroke = amberEndpoint ? '#CA8A04' : '#1E1B4B';
  const endpointAlpha = amberEndpoint ? tCol * 0.55 : tCol * 0.96;

  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale}) rotate(${tiltDeg}, 58, 72)`}
      data-testid={testId}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      style={{ touchAction: 'none', userSelect: 'none' }}
      className={onPointerDown ? 'cursor-grab active:cursor-grabbing' : undefined}
    >
      <defs>
        <clipPath id={`erlen-${uid}`}>
          <path d="M 44,18 L 72,18 L 72,48 L 106,120 Q 108,132 94,132 L 22,132 Q 8,132 10,120 L 44,48 Z" />
        </clipPath>
        <radialGradient id={`inkBloom-${uid}`} cx="50%" cy="58%" r="55%">
          <stop offset="0%" stopColor={amberEndpoint ? '#FEF08A' : '#1E1B4B'} stopOpacity={endpointAlpha} />
          <stop offset="70%" stopColor={`rgba(${endpointRgb}, ${endpointAlpha})`} />
          <stop offset="100%" stopColor={`rgba(${endpointRgb}, ${endpointAlpha * 0.88})`} />
        </radialGradient>
      </defs>

      {/* Bench shadow */}
      <ellipse cx="58" cy="138" rx="48" ry="6.5" fill="rgba(15,23,42,0.14)" />

      {/* Highlight ring */}
      {highlight && (
        <path
          d="M 41,14 L 75,14 L 75,47 L 111,121 Q 114,136 96,136 L 20,136 Q 2,136 5,121 L 41,47 Z"
          fill="none"
          stroke="#0EA5E9"
          strokeWidth="2.4"
          strokeDasharray="5 3"
        />
      )}

      {/* Generous invisible hitbox */}
      <rect x="0" y="6" width="116" height="134" fill="transparent" />

      {/* Inner clipped liquid */}
      <g clipPath={`url(#erlen-${uid})`}>
        {clampedVol > 0 && (
          <>
            <rect x="6" y={liquidTopY} width="106" height={140 - liquidTopY} fill={baseTint} />
            {tCol > 0.01 && (
              <rect
                x="6"
                y={liquidTopY}
                width="106"
                height={140 - liquidTopY}
                fill={`url(#inkBloom-${uid})`}
                data-testid={amberEndpoint ? 'flask-amber-endpoint' : 'flask-blue-flash'}
              />
            )}
            {/* Swirling ink vortex rings */}
            {(swirling || (tCol > 0.05 && tCol < 0.98)) && (
              <g opacity={swirling ? 0.65 : 0.85}>
                <ellipse
                  cx="58"
                  cy={liquidTopY + 18}
                  rx="24"
                  ry="6"
                  fill="none"
                  stroke={tCol > 0.3 && !amberEndpoint ? '#818CF8' : '#0EA5E9'}
                  strokeWidth="1.8"
                  strokeDasharray="10 6"
                />
                <ellipse
                  cx="58"
                  cy={liquidTopY + 32}
                  rx="16"
                  ry="4.5"
                  fill="none"
                  stroke={tCol > 0.3 && !amberEndpoint ? '#6366F1' : '#38BDF8'}
                  strokeWidth="1.5"
                  strokeDasharray="8 5"
                />
              </g>
            )}
            {/* Liquid surface meniscus */}
            <ellipse
              cx="58"
              cy={liquidTopY}
              rx={Math.max(14, 15 + ((liquidTopY - 48) / 80) * 32)}
              ry="3.6"
              fill={tCol > 0.4 ? `rgba(${endpointRgb}, ${endpointAlpha * 0.7})` : 'rgba(255,255,255,0.45)'}
              stroke={tCol > 0.4 ? endpointStroke : '#38BDF8'}
              strokeWidth="1.3"
            />
          </>
        )}
      </g>

      {/* Glass Erlenmeyer silhouette */}
      <path
        d="M 44,18 L 72,18 L 72,48 L 106,120 Q 108,132 94,132 L 22,132 Q 8,132 10,120 L 44,48 Z"
        fill="rgba(255,255,255,0.12)"
        stroke="#475569"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Rolled glass rim */}
      <rect x="40" y="14" width="36" height="5" rx="2.5" fill="#E2E8F0" stroke="#475569" strokeWidth="1.4" />
      {/* Subtle specular sheen */}
      <path d="M 48,50 L 22,118" stroke="rgba(255,255,255,0.58)" strokeWidth="3" strokeLinecap="round" />

      {/* Volume & Label badge */}
      <text
        x="58"
        y="108"
        textAnchor="middle"
        fontSize="9"
        fontWeight="900"
        fill={tCol > 0.45 && !amberEndpoint ? '#F8FAFC' : '#0F172A'}
        direction="ltr"
      >
        {clampedVol.toFixed(0)} mL
      </text>
      <text x="58" y="149" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#1E293B">
        {label}
      </text>

      {/* Floating live +mL badge above rim while pouring */}
      {floatingDeltaLabel && (
        <g transform="translate(20, -16)" data-testid={`${testId}-delta-badge`}>
          <rect
            x="-32"
            y="-12"
            width="64"
            height="18"
            rx="9"
            fill="#0284C7"
            stroke="#FFFFFF"
            strokeWidth="1.2"
          />
          <text
            x="0"
            y="1"
            textAnchor="middle"
            direction="ltr"
            fontSize="9"
            fontWeight="900"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            fill="#FFFFFF"
          >
            {floatingDeltaLabel}
          </text>
        </g>
      )}

      {/* Tiny inline rinse/empty button beside flask rim */}
      {canRinse && onRinse && volumeMl > 0.1 && (
        <g
          transform="translate(96, 18)"
          role="button"
          tabIndex={0}
          data-testid={`${testId}-rinse-btn`}
          aria-label={isAr ? `تفريغ وغسل ${label}` : `Rinse ${label}`}
          onPointerDown={(e) => {
            e.stopPropagation();
            onRinse();
          }}
          className="cursor-pointer"
        >
          <circle cx="0" cy="0" r="10" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.4" />
          <path
            d="M 3.5,-3 A 4.8,4.8 0 1,0 4.5,1.2"
            fill="none"
            stroke="#475569"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <polygon points="1.2,-3.8 5.4,-3.8 3.8,-0.5" fill="#475569" />
        </g>
      )}

      {showStirMeter && (
        <g transform="translate(14, 155)">
          <rect x="0" y="0" width="88" height="7" rx="3.5" fill="#E2E8F0" />
          <rect
            x="0"
            y="0"
            width={Math.max(0, Math.min(88, (stirPct / 100) * 88))}
            height="7"
            rx="3.5"
            fill={stirPct >= 55 ? '#059669' : '#F59E0B'}
          />
          <text x="44" y="16" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#475569">
            {isAr ? `الدوامة: ${Math.round(stirPct)}%` : `Swirl: ${Math.round(stirPct)}%`}
          </text>
        </g>
      )}
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 3b. ReagentBottleSVG (Draggable & Pourable Shelf Bottle)                   */
/* -------------------------------------------------------------------------- */

export interface ReagentBottleSVGProps {
  x: number;
  y: number;
  scale?: number;
  lang: Language;
  formula: string;
  subtitle: string;
  liquidColor: string;
  bandColor: string;
  capColor: string;
  targetFlaskLabel?: string;
  highlight?: boolean;
  complete?: boolean;
  tiltDeg?: number;
  pouring?: boolean;
  dimmed?: boolean;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerMove?: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerUp?: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerCancel?: (e: React.PointerEvent<SVGGElement>) => void;
  testId?: string;
}

export const ReagentBottleSVG: React.FC<ReagentBottleSVGProps> = ({
  x,
  y,
  scale = 1,
  lang,
  formula,
  subtitle,
  liquidColor,
  bandColor,
  capColor,
  targetFlaskLabel,
  highlight = false,
  complete = false,
  tiltDeg = 0,
  pouring = false,
  dimmed = false,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  testId = 'reagent-bottle-svg',
}) => {
  const isAr = lang === 'ar';

  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale}) rotate(${tiltDeg}, 34, 42)`}
      data-testid={testId}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      opacity={dimmed ? 0.55 : 1}
      style={{ touchAction: 'none', userSelect: 'none' }}
      className={onPointerDown ? 'cursor-grab active:cursor-grabbing' : undefined}
    >
      {/* Generous invisible touch hitbox */}
      <rect x="-4" y="-8" width="76" height="98" fill="transparent" />

      {/* Ground shadow when sitting on shelf */}
      {Math.abs(tiltDeg) < 2 && (
        <ellipse cx="34" cy="83" rx="26" ry="4.5" fill="rgba(15,23,42,0.14)" />
      )}

      {/* Training highlight halo */}
      {highlight && !complete && (
        <rect
          x="3"
          y="-2"
          width="62"
          height="84"
          rx="14"
          fill="rgba(14,165,233,0.08)"
          stroke="#0EA5E9"
          strokeWidth="2.4"
          strokeDasharray="5 3"
        />
      )}

      {/* Bottle screw cap */}
      <rect
        x="23"
        y="3"
        width="22"
        height="11"
        rx="3"
        fill={capColor}
        stroke="#0F172A"
        strokeWidth="1.2"
      />
      {/* Bottle neck */}
      <rect
        x="25"
        y="14"
        width="18"
        height="10"
        fill="#F8FAFC"
        stroke="#475569"
        strokeWidth="1.3"
      />
      {/* Bottle body */}
      <path
        d="M 25,24 L 11,35 Q 8,38 8,43 L 8,74 Q 8,80 14,80 L 54,80 Q 60,80 60,74 L 60,43 Q 60,38 57,35 L 43,24 Z"
        fill="#FFFFFF"
        stroke="#475569"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Liquid fill inside lower body */}
      <path
        d="M 10,46 L 58,46 L 58,74 Q 58,78 54,78 L 14,78 Q 10,78 10,74 Z"
        fill={liquidColor}
        opacity="0.78"
      />
      {/* Color-coded shoulder band */}
      <rect x="9" y="39" width="50" height="7" fill={bandColor} />
      {/* High-contrast label card */}
      <rect
        x="11"
        y="48"
        width="46"
        height="25"
        rx="4"
        fill="#FFFFFF"
        stroke="#CBD5E1"
        strokeWidth="0.9"
      />
      <text
        x="34"
        y="60"
        textAnchor="middle"
        direction="ltr"
        fontSize={formula.length > 6 ? '7.6' : '9.2'}
        fontWeight="900"
        fill="#0F172A"
      >
        {formula}
      </text>
      <text
        x="34"
        y="70"
        textAnchor="middle"
        direction="ltr"
        fontSize="6.6"
        fontWeight="800"
        fill="#475569"
      >
        {subtitle}
      </text>

      {/* Specular glass reflection */}
      <path d="M 15,38 L 15,74" stroke="rgba(255,255,255,0.65)" strokeWidth="2.2" strokeLinecap="round" />

      {/* Target flask micro badge (A / B) */}
      {targetFlaskLabel && !pouring && (
        <g transform="translate(56, 15)">
          <circle
            cx="0"
            cy="0"
            r="8"
            fill={complete ? '#059669' : '#0F172A'}
            stroke="#FFFFFF"
            strokeWidth="1.2"
          />
          <text
            x="0"
            y="3"
            textAnchor="middle"
            direction="ltr"
            fontSize="7.4"
            fontWeight="900"
            fill="#FFFFFF"
          >
            {complete ? '✓' : targetFlaskLabel}
          </text>
        </g>
      )}

      {/* Drag cue dot when highlighted */}
      {highlight && !complete && !pouring && (
        <text
          x="34"
          y="-5"
          textAnchor="middle"
          fontSize="7.2"
          fontWeight="900"
          fill="#0284C7"
        >
          {isAr ? 'اسحب للسكب' : 'Drag'}
        </text>
      )}
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. ArrheniusPlotSVG                                                        */
/* -------------------------------------------------------------------------- */

export interface ArrheniusPlotSVGProps {
  lang: Language;
  regression: ArrheniusRegression;
}

export const ArrheniusPlotSVG: React.FC<ArrheniusPlotSVGProps> = ({
  lang,
  regression,
}) => {
  const isAr = lang === 'ar';
  const W = 380;
  const H = 210;
  const padL = 50;
  const padR = 18;
  const padT = 22;
  const padB = 38;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const xs = regression.points.map((p) => p.invT1000);
  const ys = regression.points.map((p) => p.lnK);
  const minX = xs.length ? Math.min(3.1, ...xs) - 0.04 : 3.08;
  const maxX = xs.length ? Math.max(3.4, ...xs) + 0.04 : 3.42;
  const minY = ys.length ? Math.min(-4.6, ...ys) - 0.25 : -4.8;
  const maxY = ys.length ? Math.max(-2.9, ...ys) + 0.25 : -2.7;

  const mapX = (x: number) => padL + ((x - minX) / (maxX - minX)) * innerW;
  const mapY = (y: number) => padT + ((maxY - y) / (maxY - minY)) * innerH;

  return (
    <div
      data-testid="arrhenius-plot-card"
      className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="text-xs font-extrabold text-slate-900">
          {isAr ? (
            <>
              منحنى أرينيوس:{' '}
              <span dir="ltr" className="inline-block font-lab-mono">
                ln k vs 1000/T (K⁻¹)
              </span>
            </>
          ) : (
            'Arrhenius Plot: ln k vs. 1000/T (K⁻¹)'
          )}
        </h3>
        {regression.points.length >= 2 && (
          <div className="flex items-center gap-2 text-[10.5px] font-extrabold font-lab-mono" dir="ltr">
            <span className="px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200 text-sky-800">
              slope = {regression.slope.toFixed(2)}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800">
              R² = {regression.rSquared.toFixed(4)}
            </span>
          </div>
        )}
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto max-h-56"
        role="img"
        aria-label={isAr ? 'رسم بياني لمنحنى أرينيوس' : 'Arrhenius plot of ln k vs 1000/T'}
      >
        {/* Grid */}
        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const gy = padT + f * innerH;
          const yVal = maxY - f * (maxY - minY);
          return (
            <g key={f}>
              <line x1={padL} y1={gy} x2={W - padR} y2={gy} stroke="#E2E8F0" strokeWidth="1" />
              <text x={padL - 6} y={gy + 3} textAnchor="end" fontSize="8.5" fontWeight="700" fill="#64748B" direction="ltr">
                {yVal.toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* Axes */}
        <line x1={padL} y1={padT} x2={padL} y2={H - padB} stroke="#475569" strokeWidth="1.5" />
        <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="#475569" strokeWidth="1.5" />

        {/* X ticks */}
        {[3.15, 3.25, 3.35].map((xv) => {
          const gx = mapX(xv);
          if (gx < padL || gx > W - padR) return null;
          return (
            <text key={xv} x={gx} y={H - padB + 14} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#64748B" direction="ltr">
              {xv.toFixed(2)}
            </text>
          );
        })}

        {/* Axis labels */}
        <text x={padL + innerW / 2} y={H - 8} textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#334155" direction="ltr">
          1000 / T (K⁻¹)
        </text>
        <text
          x="14"
          y={padT + innerH / 2}
          textAnchor="middle"
          fontSize="9.5"
          fontWeight="800"
          fill="#334155"
          direction="ltr"
          transform={`rotate(-90, 14, ${padT + innerH / 2})`}
        >
          ln k
        </text>

        {/* Fit line */}
        {regression.points.length >= 2 && (
          <line
            x1={mapX(minX + 0.01)}
            y1={mapY(regression.slope * (minX + 0.01) + regression.intercept)}
            x2={mapX(maxX - 0.01)}
            y2={mapY(regression.slope * (maxX - 0.01) + regression.intercept)}
            stroke="#0284C7"
            strokeWidth="2.2"
            strokeDasharray="6 4"
          />
        )}

        {/* Data points */}
        {regression.points.map((pt) => (
          <g key={pt.runId}>
            <circle cx={mapX(pt.invT1000)} cy={mapY(pt.lnK)} r="6" fill="#0F172A" stroke="#38BDF8" strokeWidth="2.2" />
            <text
              x={mapX(pt.invT1000)}
              y={mapY(pt.lnK) - 10}
              textAnchor="middle"
              fontSize="8"
              fontWeight="800"
              fill="#0F172A"
              direction="ltr"
            >
              {pt.tempC.toFixed(0)}°C
            </text>
          </g>
        ))}

        {regression.points.length < 2 && (
          <text
            x={padL + innerW / 2}
            y={padT + innerH / 2}
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill="#64748B"
          >
            {isAr
              ? 'أكمل تشغيلات 25° و35° و45° لرسم خط أرينيوس'
              : 'Record 25°, 35° & 45° runs to fit Arrhenius line'}
          </text>
        )}
      </svg>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. KineticsRealityBridgeCard (جسر الواقع)                                  */
/* -------------------------------------------------------------------------- */

export interface KineticsRealityBridgeCardProps {
  lang: Language;
  mode: LabRunMode;
  submitted: boolean;
}

export const KineticsRealityBridgeCard: React.FC<KineticsRealityBridgeCardProps> = ({
  lang,
  mode,
  submitted,
}) => {
  const isAr = lang === 'ar';
  const [activeSpot, setActiveSpot] = useState<'flash' | 'vtotal' | 'collision'>('flash');
  const [flashImgFailed, setFlashImgFailed] = useState(false);
  const [curveImgFailed, setCurveImgFailed] = useState(false);

  const isLocked = mode === 'realistic' && !submitted;

  const hotspots: Array<{
    id: 'flash' | 'vtotal' | 'collision';
    label: { ar: string; en: string };
    detail: { ar: string; en: string };
  }> = [
    {
      id: 'flash',
      label: { ar: 'لماذا الوميض مفاجئ؟', en: 'Why Instant Flash?' },
      detail: {
        ar: 'يلتقط أيون الثيوكبريتات S₂O₃²⁻ اليود I₂ فوراً حال تشكّله؛ لذلك يبقى المحلول شفافاً تماماً حتى يُستهلك آخر جزء منه، عندها يرتبط I₃⁻ بالنشا خلال أقل من 0.35 s.',
        en: 'Limiting S₂O₃²⁻ instantly reduces nascent I₂ back to I⁻. The flask stays crystal clear until S₂O₃²⁻ hits zero, triggering the sudden blue-black starch–triiodide snap (< 0.35 s).',
      },
    },
    {
      id: 'vtotal',
      label: { ar: 'ثبات الحجم الكلي', en: 'Why Constant Total Volume?' },
      detail: {
        ar: 'عند مضاعفة حجم KI أو Na₂S₂O₈ يجب إنقاص الماء المقطّر بالمقدار نفسه ليبقى الحجم الكلي 50.0 mL ثابتاً، وإلا تتغيّر جميع التراكيز الابتدائية وتنحرف الرتب m و n.',
        en: 'Doubling KI or Na₂S₂O₈ requires lowering H₂O by the exact same volume so total volume stays 50.0 mL; otherwise every species dilutes simultaneously and distorts measured reaction orders.',
      },
    },
    {
      id: 'collision',
      label: { ar: 'قاعدة +10 °C وأرينيوس', en: 'Arrhenius +10 °C Rule' },
      detail: {
        ar: 'لطاقة تنشيط E_a = 52.0 kJ/mol، كل ارتفاع بمقدار +10 °C يضاعف ثابت السرعة تقريباً (0.0125 → 0.0247 → 0.0467 M⁻¹s⁻¹) لأن نسبة الجزيئات المتجاوزة للعتبة تزداد أسّياً.',
        en: 'With E_a = 52.0 kJ/mol, every +10 °C step roughly doubles k(T) (0.0125 → 0.0247 → 0.0467 M⁻¹s⁻¹) because the Boltzmann fraction exceeding E_a rises exponentially.',
      },
    },
  ];

  const currentSpot = hotspots.find((h) => h.id === activeSpot) ?? hotspots[0];

  return (
    <section
      data-testid="kinetics-reality-bridge"
      aria-label={isAr ? 'جسر الواقع المخبري' : 'Laboratory Reality Bridge'}
      className="rounded-2xl border border-sky-200 bg-gradient-to-br from-white via-sky-50/60 to-slate-50 p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
              {isAr ? 'جسر الواقع المخبري' : 'Kinetics Reality Bridge'}
            </h3>
            <p className="text-[11px] font-semibold text-slate-500">
              {isAr
                ? 'اربط ساعة اليود بنظرية التصادم ومعادلة أرينيوس العملية'
                : 'Connect the blue-black flash to collision theory & Arrhenius kinetics'}
            </p>
          </div>
        </div>
        {isLocked && (
          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 border border-amber-300 px-2.5 py-1 text-[11px] font-extrabold text-amber-900">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            {isAr ? 'مقفل حتى التسليم' : 'Locked Until Submit'}
          </span>
        )}
      </div>

      {isLocked ? (
        <div
          data-testid="kinetics-reality-bridge-locked"
          className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 p-4 text-center space-y-1"
        >
          <p className="text-xs font-extrabold text-amber-950">
            {isAr
              ? 'وضع الامتحان يُخفي الإرشادات البصرية مؤقتاً'
              : 'Exam Mode locks reference diagrams until submission'}
          </p>
          <p className="text-[11px] font-semibold text-amber-800">
            {isAr ? (
              <>
                سلّم الرتب وثابت السرعة <ChemText className="font-lab-mono">k</ChemText> وطاقة التنشيط <ChemText className="font-lab-mono">E_a</ChemText> لفتح جسر الواقع.
              </>
            ) : (
              'Submit reaction orders, k(25 °C), and E_a to unlock kinetics references.'
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Image 1: Blue-black flash */}
            <div className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-2">
              <div className="rounded-lg overflow-hidden bg-slate-100 h-36 flex items-center justify-center">
                {!flashImgFailed ? (
                  <img
                    src="/images/atlas/iodine-clock-blue-flash.webp"
                    alt={isAr ? 'وميض ساعة اليود الأزرق-الأسود' : 'Iodine clock blue-black flash'}
                    className="w-full h-full object-cover"
                    onError={() => setFlashImgFailed(true)}
                  />
                ) : (
                  <svg viewBox="0 0 220 124" className="w-full h-full p-2">
                    <path d="M 48,14 L 68,14 L 68,38 L 88,92 Q 90,100 80,100 L 36,100 Q 26,100 28,92 L 48,38 Z" fill="#E0F2FE" stroke="#475569" strokeWidth="2" />
                    <text x="58" y="114" textAnchor="middle" fontSize="8.2" fontWeight="800" fill="#475569">
                      {isAr ? 'قبل الوميض \u2066(t < t₀)\u2069' : 'Before Flash (t < t₀)'}
                    </text>
                    <line x1="97" y1="58" x2="117" y2="58" stroke="#0EA5E9" strokeWidth="2.5" strokeLinecap="round" />
                    <polygon points="116,52 126,58 116,64" fill="#0EA5E9" />
                    <path d="M 152,14 L 172,14 L 172,38 L 192,92 Q 194,100 184,100 L 140,100 Q 130,100 132,92 L 152,38 Z" fill="#1E1B4B" stroke="#0F172A" strokeWidth="2" />
                    <text x="162" y="114" textAnchor="middle" fontSize="8.2" fontWeight="800" fill="#1E1B4B">
                      {isAr ? 'لحظة الوميض \u2066(t ≥ t₀)\u2069' : 'At Flash (t ≥ t₀)'}
                    </text>
                  </svg>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-800">
                <Timer className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
                <span>{isAr ? 'معقد النشا–ثلاثي اليوديد المفاجئ' : 'Instant Starch–Triiodide Snap'}</span>
              </div>
            </div>

            {/* Image 2: Rate order / temperature curves */}
            <div className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-2">
              <div className="rounded-lg overflow-hidden bg-slate-100 h-36 flex items-center justify-center">
                {!curveImgFailed ? (
                  <img
                    src="/images/atlas/kinetics-order-curves.webp"
                    alt={isAr ? 'منحنيات سرعة التفاعل وتأثير الحرارة' : 'Kinetics rate order and temperature curves'}
                    className="w-full h-full object-cover"
                    onError={() => setCurveImgFailed(true)}
                  />
                ) : (
                  <svg viewBox="0 0 220 124" className="w-full h-full p-2">
                    <line x1="28" y1="96" x2="202" y2="96" stroke="#64748B" strokeWidth="1.5" />
                    <line x1="28" y1="18" x2="28" y2="96" stroke="#64748B" strokeWidth="1.5" />
                    <path d="M 32,88 Q 100,82 188,24" fill="none" stroke="#EA580C" strokeWidth="2.5" />
                    <circle cx="52" cy="84" r="4" fill="#0284C7" />
                    <circle cx="112" cy="68" r="4" fill="#F59E0B" />
                    <circle cx="174" cy="34" r="4" fill="#DC2626" />
                    <text x="115" y="114" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#334155" direction="ltr">
                      T: 25°C → 35°C → 45°C (≈2× / +10°C)
                    </text>
                  </svg>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-800">
                <Flame className="w-3.5 h-3.5 text-orange-600 shrink-0" aria-hidden="true" />
                <span>{isAr ? 'التصادمات الفعّالة وقانون أرينيوس' : 'Collision Energy & Arrhenius Rule'}</span>
              </div>
            </div>
          </div>

          {/* Interactive Hotspots */}
          <div className="flex flex-wrap gap-1.5">
            {hotspots.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => setActiveSpot(h.id)}
                className={`h-8 px-3 rounded-xl text-[11px] font-extrabold cursor-pointer transition-colors ${
                  activeSpot === h.id
                    ? 'bg-sky-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:border-sky-300'
                }`}
              >
                {renderChemBidi(h.label[lang], isAr)}
              </button>
            ))}
          </div>

          <p className="rounded-xl bg-white border border-sky-200 p-3 text-xs font-semibold text-slate-700 leading-relaxed">
            {renderChemBidi(currentSpot.detail[lang], isAr)}
          </p>
        </div>
      )}
    </section>
  );
};

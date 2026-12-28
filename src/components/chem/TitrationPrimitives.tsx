import React, { useState } from 'react';
import { Lock, Sparkles } from 'lucide-react';
import type { Language } from '../../types/lab';
import type { LabMode } from '../../types/labDiagnostics';
import {
  ANALYTE_VOLUME_ML,
  BURETTE_MAX_ML,
  TEMPERATURE_C,
  buildTheoreticalCurve,
  computeFirstDerivativeCurve,
  getPhenolphthaleinAppearance,
  getStopcockMode,
  type LoggedPoint,
} from './acidBaseEngine';

/* -------------------------------------------------------------------------- */
/* 1. ClassABuretteSVG — 50.00 mL Burette + Bubble + Stopcock + 5× Loupe      */
/* -------------------------------------------------------------------------- */

export interface ClassABuretteSVGProps {
  x: number;
  y: number;
  height?: number;
  volumeDispensedMl: number;
  buretteFillPct: number; // 0..100 when filling in Scene 1
  funnelSeated: boolean;
  bubbleRemainingMl: number;
  stopcockAngleDeg: number;
  eyeOffsetMl: number; // -0.35 .. +0.35 mL parallax shift
  showLoupe?: boolean;
  loupeLocked?: boolean;
  pouringDrop?: boolean;
  isAr: boolean;
  highlightFunnel?: boolean;
  highlightStopcock?: boolean;
  highlightLoupe?: boolean;
  onFunnelPointerDown?: (e: React.PointerEvent<SVGElement>) => void;
  onStopcockPointerDown?: (e: React.PointerEvent<SVGElement>) => void;
  onLoupePointerDown?: (e: React.PointerEvent<SVGElement>) => void;
  onLoupeLockTap?: () => void;
  onStopcockTap?: () => void;
}

export const ClassABuretteSVG: React.FC<ClassABuretteSVGProps> = ({
  x,
  y,
  height = 178,
  volumeDispensedMl,
  buretteFillPct,
  funnelSeated,
  bubbleRemainingMl,
  stopcockAngleDeg,
  eyeOffsetMl,
  showLoupe = false,
  loupeLocked = false,
  pouringDrop = false,
  isAr,
  highlightFunnel = false,
  highlightStopcock = false,
  highlightLoupe = false,
  onFunnelPointerDown,
  onStopcockPointerDown,
  onLoupePointerDown,
  onLoupeLockTap,
  onStopcockTap,
}) => {
  const tubeW = 18;
  const fillFraction =
    buretteFillPct < 100
      ? Math.max(0, Math.min(1, buretteFillPct / 100))
      : Math.max(0, Math.min(1, 1 - volumeDispensedMl / BURETTE_MAX_ML));

  const liquidH = fillFraction * (height - 14);
  const liquidTopY = height - 8 - liquidH;
  const stopcockMode = getStopcockMode(stopcockAngleDeg);

  const flowLabel =
    stopcockMode === 'closed'
      ? isAr ? 'مغلق' : 'Closed'
      : stopcockMode === 'drop'
      ? isAr ? 'قطرة' : 'Drop'
      : stopcockMode === 'medium'
      ? isAr ? 'متوسط' : 'Med'
      : isAr ? 'سريع' : 'Fast';

  const flowColor =
    stopcockMode === 'closed'
      ? '#475569'
      : stopcockMode === 'drop'
      ? '#0EA5E9'
      : stopcockMode === 'medium'
      ? '#F59E0B'
      : '#EF4444';

  const trueReading = Math.max(0, Math.min(50, volumeDispensedMl));
  const apparentReading = Math.max(0, Math.min(50, trueReading + eyeOffsetMl));
  const isEyeLevel = Math.abs(eyeOffsetMl) < 0.04;

  // Loupe vertical Y tracks the meniscus region smoothly
  const loupeY = Math.max(30, Math.min(height - 34, liquidTopY));

  return (
    <g transform={`translate(${x}, ${y})`} data-testid="class-a-burette">
      {/* Clamp arm & stand pole */}
      <line x1={-34} y1={-16} x2={-34} y2={height + 112} stroke="#475569" strokeWidth={5.5} strokeLinecap="round" />
      <rect x={-32} y={56} width={25} height={7} rx={2.5} fill="#334155" />
      <rect x={-13} y={54} width={26} height={11} rx={3} fill="none" stroke="#1E293B" strokeWidth={2.2} />

      {/* Borosilicate Glass Tube */}
      <rect
        x={-tubeW / 2}
        y={0}
        width={tubeW}
        height={height}
        rx={3}
        fill="#F8FAFC"
        fillOpacity={0.62}
        stroke="#475569"
        strokeWidth={1.4}
      />

      {/* Inside Liquid Column */}
      {liquidH > 1 && (
        <g>
          <rect
            x={-tubeW / 2 + 1.5}
            y={liquidTopY}
            width={tubeW - 3}
            height={liquidH + 4}
            fill="#BAE6FD"
            fillOpacity={0.78}
          />
          {/* Concave meniscus arc */}
          <path
            d={`M ${-tubeW / 2 + 1.5} ${liquidTopY} Q 0 ${liquidTopY + 5}, ${tubeW / 2 - 1.5} ${liquidTopY}`}
            fill="none"
            stroke="#0284C7"
            strokeWidth={1.6}
          />
        </g>
      )}

      {/* Graduation ticks (0.00 top → 50.00 bottom) */}
      {[0, 10, 20, 30, 40, 50].map((mark) => {
        const ty = 8 + (mark / 50) * (height - 16);
        return (
          <g key={mark}>
            <line x1={-tubeW / 2} y1={ty} x2={-1} y2={ty} stroke="#1E293B" strokeWidth={1.0} />
            <text
              x={-tubeW / 2 - 3}
              y={ty + 3}
              textAnchor="end"
              fontSize={7.8}
              fontWeight={700}
              fill="#334155"
              fontFamily="ui-monospace, monospace"
              direction="ltr"
            >
              {mark}
            </text>
          </g>
        );
      })}
      {/* Minor 2 mL ticks */}
      {Array.from({ length: 25 }).map((_, i) => {
        const ty = 8 + ((i * 2) / 50) * (height - 16);
        return (
          <line
            key={i}
            x1={-tubeW / 2}
            y1={ty}
            x2={-tubeW / 2 + 4.5}
            y2={ty}
            stroke="#64748B"
            strokeWidth={0.6}
          />
        );
      })}

      {/* Specular glass reflection */}
      <line x1={tubeW / 2 - 4} y1={6} x2={tubeW / 2 - 4} y2={height - 10} stroke="#FFFFFF" strokeWidth={1.6} opacity={0.75} />

      {/* Lower Narrow Delivery Tip + Visible Trapped Air Bubble! */}
      <path
        d={`M ${-tubeW / 2} ${height} L -3.5 ${height + 28} L 3.5 ${height + 28} L ${tubeW / 2} ${height} Z`}
        fill="#E0F2FE"
        fillOpacity={buretteFillPct > 5 ? 0.72 : 0.2}
        stroke="#475569"
        strokeWidth={1.2}
      />
      {bubbleRemainingMl > 0.04 && (
        <g data-testid="burette-air-bubble">
          <ellipse
            cx={0}
            cy={height + 16}
            rx={Math.max(2.2, Math.min(4.2, 2.2 + bubbleRemainingMl * 2.5))}
            ry={Math.max(3.5, Math.min(8.5, 3 + bubbleRemainingMl * 7))}
            fill="#FFFFFF"
            stroke="#EF4444"
            strokeWidth={1.3}
          />
          <circle cx={-1} cy={height + 14} r={1} fill="#FEE2E2" />
        </g>
      )}

      {/* Animated falling NaOH droplet stream */}
      {pouringDrop && stopcockMode !== 'closed' && (
        <g pointerEvents="none">
          {stopcockMode === 'fast' || stopcockMode === 'medium' ? (
            <line
              x1={0}
              y1={height + 28}
              x2={0}
              y2={height + 64}
              stroke="#38BDF8"
              strokeWidth={stopcockMode === 'fast' ? 2.6 : 1.7}
              strokeLinecap="round"
              opacity={0.85}
            />
          ) : (
            <path
              d="M 0 0 C -3 5, -3 8, 0 8 C 3 8, 3 5, 0 0 Z"
              fill="#38BDF8"
              transform={`translate(0, ${height + 34})`}
            >
              <animateTransform
                attributeName="transform"
                type="translate"
                from={`0 ${height + 28}`}
                to={`0 ${height + 68}`}
                dur="0.48s"
                repeatCount="indefinite"
              />
            </path>
          )}
        </g>
      )}

      {/* Rotatable Teflon Stopcock Valve */}
      <g
        transform={`translate(0, ${height + 8})`}
        data-testid="burette-stopcock"
        onPointerDown={onStopcockPointerDown}
        onClick={(e) => {
          e.stopPropagation();
          onStopcockTap?.();
        }}
        style={{ cursor: onStopcockPointerDown ? 'grab' : 'default', touchAction: 'none' }}
      >
        {highlightStopcock && (
          <circle r={20} fill="rgba(14,165,233,0.16)" stroke="#0EA5E9" strokeWidth={1.5} strokeDasharray="3 2" />
        )}
        <rect x={-10} y={-5.5} width={20} height={11} rx={3} fill="#E2E8F0" stroke="#334155" strokeWidth={1.2} />
        <g transform={`rotate(${stopcockAngleDeg})`}>
          <rect x={-18} y={-3.5} width={36} height={7} rx={3.5} fill="#0EA5E9" stroke="#0369A1" strokeWidth={1.1} />
          <circle cx={0} cy={0} r={4.2} fill="#F8FAFC" stroke="#0369A1" strokeWidth={1.1} />
          <circle cx={14} cy={0} r={2} fill="#E0F2FE" />
        </g>
        {/* Crisp Live Flow Status Pill */}
        <g transform="translate(36, 0)" pointerEvents="none">
          <rect x={-17} y={-8.5} width={34} height={17} rx={8.5} fill={flowColor} />
          <text
            x={0}
            y={3.2}
            textAnchor="middle"
            fontSize={8.2}
            fontWeight={800}
            fill="#FFFFFF"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="plaintext"
          >
            {flowLabel}
          </text>
        </g>
        {/* Generous invisible touch hitbox (>= 48x48) */}
        <rect x={-26} y={-24} width={52} height={48} fill="transparent" />
      </g>

      {/* Removable Glass Funnel seated at burette mouth */}
      {funnelSeated && (
        <g
          transform="translate(0, -16)"
          data-testid="burette-funnel"
          onPointerDown={onFunnelPointerDown}
          style={{ cursor: onFunnelPointerDown ? 'grab' : 'default', touchAction: 'none' }}
        >
          {highlightFunnel && (
            <ellipse cx={0} cy={0} rx={22} ry={17} fill="rgba(14,165,233,0.12)" stroke="#0EA5E9" strokeWidth={1.3} strokeDasharray="3 2" />
          )}
          <path
            d="M -16 -12 L 16 -12 L 3.5 8 L 3.5 18 L -3.5 18 L -3.5 8 Z"
            fill="#F0F9FF"
            fillOpacity={0.85}
            stroke="#475569"
            strokeWidth={1.3}
          />
          <line x1={-12} y1={-9} x2={-3} y2={6} stroke="#FFFFFF" strokeWidth={1.4} opacity={0.85} />
          <rect x={-22} y={-20} width={44} height={40} fill="transparent" />
        </g>
      )}

      {/* Draggable 5× Eye-Level Meniscus Magnifier Loupe */}
      {showLoupe && (
        <g
          transform={`translate(56, ${loupeY + eyeOffsetMl * 40})`}
          data-testid="meniscus-loupe"
          onPointerDown={onLoupePointerDown}
          style={{ cursor: onLoupePointerDown ? 'ns-resize' : 'default', touchAction: 'none' }}
        >
          {highlightLoupe && (
            <circle cx={0} cy={0} r={30} fill="rgba(14,165,233,0.15)" stroke="#0EA5E9" strokeWidth={1.5} strokeDasharray="3 2" />
          )}
          {/* Leader line from meniscus to loupe */}
          <line
            x1={-46}
            y1={-eyeOffsetMl * 40}
            x2={-24}
            y2={0}
            stroke={isEyeLevel ? '#10B981' : '#F59E0B'}
            strokeWidth={1.2}
            strokeDasharray="2 2"
          />
          {/* Loupe circle frame */}
          <circle
            cx={0}
            cy={0}
            r={24}
            fill="#F8FAFC"
            stroke={isEyeLevel ? '#10B981' : '#F59E0B'}
            strokeWidth={2.5}
          />
          {/* Zoomed liquid & curved meniscus inside loupe */}
          <clipPath id="titration-loupe-clip">
            <circle cx={0} cy={0} r={22} />
          </clipPath>
          <g clipPath="url(#titration-loupe-clip)">
            <rect x={-22} y={0} width={44} height={24} fill="#BAE6FD" fillOpacity={0.85} />
            <path d="M -22 -4 Q 0 6, 22 -4" fill="none" stroke="#0284C7" strokeWidth={2.4} />
            {/* True eye-level crosshair line */}
            <line x1={-22} y1={1} x2={22} y2={1} stroke={isEyeLevel ? '#059669' : '#DC2626'} strokeWidth={1} strokeDasharray="3 2" />
            {/* Numeric magnified reading */}
            <text
              x={0}
              y={16}
              textAnchor="middle"
              fontSize={9.2}
              fontWeight={900}
              fill="#0F172A"
              fontFamily="ui-monospace, monospace"
              direction="ltr"
            >
              {apparentReading.toFixed(2)}
            </text>
          </g>
          {/* Physical On-Loupe Checkmark Sensor Pad to Lock Reading */}
          {onLoupeLockTap && !loupeLocked && (
            <g
              transform="translate(23, -18)"
              data-testid="loupe-lock-pad"
              onClick={(e) => {
                e.stopPropagation();
                onLoupeLockTap();
              }}
              style={{ cursor: 'pointer' }}
            >
              <circle r={11} fill={isEyeLevel ? '#10B981' : '#F59E0B'} stroke="#FFFFFF" strokeWidth={1.5} />
              <text x={0} y={4} textAnchor="middle" fontSize={11} fontWeight={900} fill="#FFFFFF">
                ✓
              </text>
            </g>
          )}
          {loupeLocked && (
            <g transform="translate(23, -18)">
              <circle r={9.5} fill="#065F46" stroke="#FFFFFF" strokeWidth={1.3} />
              <text x={0} y={3.5} textAnchor="middle" fontSize={9.5} fontWeight={900} fill="#FFFFFF">
                ✓
              </text>
            </g>
          )}
          {/* Generous drag hitbox */}
          <rect x={-30} y={-28} width={60} height={56} fill="transparent" />
        </g>
      )}
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. PhMeterBenchSVG — Brand-Neutral Digital pH Meter + CAL/LOG Pads         */
/* -------------------------------------------------------------------------- */

export interface PhMeterBenchSVGProps {
  x: number;
  y: number;
  phDisplayed: number;
  mvDisplayed: number;
  dippedBuf7: boolean;
  dippedBuf4: boolean;
  phCalibrated: boolean;
  highlightCal?: boolean;
  highlightLog?: boolean;
  isAr: boolean;
  onCalTap?: () => void;
  onLogTap?: () => void;
}

export const PhMeterBenchSVG: React.FC<PhMeterBenchSVGProps> = ({
  x,
  y,
  phDisplayed,
  mvDisplayed,
  dippedBuf7,
  dippedBuf4,
  phCalibrated,
  highlightCal = false,
  highlightLog = false,
  isAr,
  onCalTap,
  onLogTap,
}) => {
  return (
    <g transform={`translate(${x}, ${y})`} data-testid="ph-meter-bench">
      {/* Meter Chassis */}
      <rect x={0} y={0} width={118} height={84} rx={11} fill="#1E293B" stroke="#0F172A" strokeWidth={1.6} />
      <rect x={4} y={4} width={110} height={76} rx={8} fill="#334155" />

      {/* Backlit Digital LCD Panel */}
      <rect x={10} y={10} width={98} height={38} rx={5} fill="#0F172A" stroke="#475569" strokeWidth={1} />
      <text
        x={15}
        y={31}
        fontSize={17}
        fontWeight={900}
        fill={phCalibrated ? '#38BDF8' : '#FDE047'}
        fontFamily="ui-monospace, monospace"
        direction="ltr"
      >
        {phDisplayed.toFixed(2)}
      </text>
      <text x={15} y={43} fontSize={7.2} fontWeight={700} fill="#94A3B8" fontFamily="ui-monospace, monospace" direction="ltr">
        pH · {TEMPERATURE_C.toFixed(1)} °C
      </text>
      <text
        x={102}
        y={24}
        textAnchor="end"
        fontSize={8.5}
        fontWeight={700}
        fill="#CBD5E1"
        fontFamily="ui-monospace, monospace"
        direction="ltr"
      >
        {`${mvDisplayed >= 0 ? '+' : ''}${mvDisplayed} mV`}
      </text>
      <text
        x={102}
        y={38}
        textAnchor="end"
        fontSize={7}
        fontWeight={800}
        fill={phCalibrated ? '#34D399' : '#FBBF24'}
        fontFamily="ui-monospace, monospace"
        direction="ltr"
      >
        {phCalibrated ? 'CAL OK' : 'NO CAL'}
      </text>

      {/* Calibration LEDs row */}
      <g transform="translate(12, 56)">
        <circle cx={4} cy={0} r={3.2} fill={dippedBuf7 ? '#10B981' : '#64748B'} />
        <text x={10} y={2.5} fontSize={6.8} fontWeight={700} fill="#E2E8F0" fontFamily="ui-monospace, monospace" direction="ltr">
          7.00
        </text>
        <circle cx={38} cy={0} r={3.2} fill={dippedBuf4 ? '#10B981' : '#64748B'} />
        <text x={44} y={2.5} fontSize={6.8} fontWeight={700} fill="#E2E8F0" fontFamily="ui-monospace, monospace" direction="ltr">
          4.00
        </text>
        <circle cx={72} cy={0} r={3.2} fill={phCalibrated ? '#34D399' : '#64748B'} />
        <text x={78} y={2.5} fontSize={6.8} fontWeight={700} fill="#E2E8F0" fontFamily="ui-monospace, monospace" direction="ltr">
          CAL
        </text>
      </g>

      {/* Physical On-Device SVG Sensor Pads: CAL & LOG */}
      <g
        transform="translate(12, 65)"
        data-testid="ph-meter-cal-pad"
        onClick={(e) => {
          e.stopPropagation();
          onCalTap?.();
        }}
        style={{ cursor: onCalTap ? 'pointer' : 'default' }}
      >
        <rect
          x={0}
          y={0}
          width={44}
          height={15}
          rx={4}
          fill={highlightCal ? '#0EA5E9' : '#0F172A'}
          stroke={highlightCal ? '#E0F2FE' : '#64748B'}
          strokeWidth={1.1}
        />
        <text x={22} y={10.5} textAnchor="middle" fontSize={8} fontWeight={900} fill="#FFFFFF" fontFamily="ui-monospace, monospace" direction="ltr">
          CAL
        </text>
      </g>
      <g
        transform="translate(62, 65)"
        data-testid="ph-meter-log-pad"
        onClick={(e) => {
          e.stopPropagation();
          onLogTap?.();
        }}
        style={{ cursor: onLogTap ? 'pointer' : 'default' }}
      >
        <rect
          x={0}
          y={0}
          width={44}
          height={15}
          rx={4}
          fill={highlightLog ? '#10B981' : '#0F172A'}
          stroke={highlightLog ? '#D1FAE5' : '#64748B'}
          strokeWidth={1.1}
        />
        <text x={22} y={10.5} textAnchor="middle" fontSize={8} fontWeight={900} fill="#FFFFFF" fontFamily="ui-monospace, monospace" direction="ltr">
          {isAr ? 'LOG' : 'LOG'}
        </text>
      </g>
    </g>
  );
};

/* Combination Glass Electrode Probe */
export const PhElectrodeProbeSVG: React.FC<{
  x: number;
  y: number;
  cableOrigin?: { x: number; y: number };
  dragging?: boolean;
  onPointerDown?: (e: React.PointerEvent<SVGElement>) => void;
}> = ({ x, y, cableOrigin, dragging = false, onPointerDown }) => (
  <g>
    {cableOrigin && (
      <path
        d={`M ${cableOrigin.x} ${cableOrigin.y} C ${cableOrigin.x - 16} ${Math.min(cableOrigin.y, y) - 42}, ${x + 12} ${y - 68}, ${x} ${y - 26}`}
        fill="none"
        stroke="#0F172A"
        strokeWidth={2.2}
        strokeLinecap="round"
        pointerEvents="none"
      />
    )}
    <g
      transform={`translate(${x}, ${y})`}
      data-testid="ph-electrode-probe"
      onPointerDown={onPointerDown}
      style={{
        cursor: onPointerDown ? (dragging ? 'grabbing' : 'grab') : 'default',
        touchAction: 'none',
        filter: dragging ? 'drop-shadow(0 6px 8px rgba(15,23,42,0.35))' : undefined,
      }}
    >
      {/* Rubber collar cap */}
      <rect x={-5} y={-28} width={10} height={10} rx={2.5} fill="#0F172A" />
      <rect x={-6} y={-20} width={12} height={4} rx={1.5} fill="#0EA5E9" />
      {/* Glass body shaft */}
      <rect x={-4} y={-16} width={8} height={36} rx={2} fill="#E0F2FE" fillOpacity={0.85} stroke="#334155" strokeWidth={1.1} />
      <line x1={-1} y1={-14} x2={-1} y2={16} stroke="#475569" strokeWidth={0.9} />
      {/* Sensing glass bulb at bottom */}
      <circle cx={0} cy={22} r={4.2} fill="#BAE6FD" stroke="#0284C7" strokeWidth={1.1} />
      <circle cx={-1.2} cy={20.8} r={1} fill="#FFFFFF" />
      {/* Generous invisible hitbox */}
      <rect x={-20} y={-34} width={40} height={68} fill="transparent" />
    </g>
  </g>
);

/* -------------------------------------------------------------------------- */
/* 3. TitrationFlaskStirrerSVG — Erlenmeyer + Stirrer Plate + RPM Dial        */
/* -------------------------------------------------------------------------- */

export interface TitrationFlaskStirrerSVGProps {
  x: number;
  y: number;
  totalVolumeMl: number;
  phTrue: number;
  indicatorDrops: number;
  stirrerRpm: number;
  onRpmPointerDown?: (e: React.PointerEvent<SVGElement>) => void;
  onRpmTapStep?: () => void;
  highlightRpm?: boolean;
  isAr: boolean;
}

export const TitrationFlaskStirrerSVG: React.FC<TitrationFlaskStirrerSVGProps> = ({
  x,
  y,
  totalVolumeMl,
  phTrue,
  indicatorDrops,
  stirrerRpm,
  onRpmPointerDown,
  onRpmTapStep,
  highlightRpm = false,
  isAr,
}) => {
  const ind = getPhenolphthaleinAppearance(phTrue, indicatorDrops);
  const liquidLevel = Math.max(0.18, Math.min(0.76, totalVolumeMl / 78));
  const topY = -68;
  const botY = -2;
  const fillTopY = botY - (botY - (topY + 26)) * liquidLevel;
  const topHalfW = 14 + (1 - liquidLevel) * 16;
  const spinning = stirrerRpm >= 150;
  const spinDur = spinning ? `${Math.max(0.28, 1.3 - stirrerRpm / 800).toFixed(2)}s` : '0s';
  const dialRot = -110 + (Math.min(800, Math.max(0, stirrerRpm)) / 800) * 220;

  return (
    <g transform={`translate(${x}, ${y})`} data-testid="titration-flask-stirrer">
      {/* Compact Magnetic Stirrer Plate */}
      <rect x={-52} y={0} width={104} height={28} rx={7} fill="#334155" stroke="#0F172A" strokeWidth={1.5} />
      <rect x={-46} y={-2} width={92} height={4} rx={2} fill="#CBD5E1" />
      <text
        x={-40}
        y={18}
        fontSize={8.5}
        fontWeight={800}
        fill="#E2E8F0"
        fontFamily="ui-monospace, monospace"
        direction="ltr"
      >
        {`${Math.round(stirrerRpm)} RPM`}
      </text>

      {/* Physical Rotatable RPM Dial */}
      <g
        transform="translate(30, 14)"
        data-testid="stirrer-rpm-dial"
        onPointerDown={onRpmPointerDown}
        onClick={(e) => {
          e.stopPropagation();
          onRpmTapStep?.();
        }}
        style={{ cursor: 'grab', touchAction: 'none' }}
      >
        {highlightRpm && (
          <circle r={14} fill="rgba(14,165,233,0.18)" stroke="#38BDF8" strokeWidth={1.4} strokeDasharray="3 2" />
        )}
        <circle r={9.5} fill="#0F172A" stroke="#94A3B8" strokeWidth={1.2} />
        <g transform={`rotate(${dialRot})`}>
          <line x1={0} y1={-1} x2={0} y2={-7.5} stroke="#38BDF8" strokeWidth={2.2} strokeLinecap="round" />
        </g>
        <rect x={-20} y={-18} width={40} height={36} fill="transparent" />
      </g>

      {/* 250 mL Erlenmeyer Flask Body */}
      {totalVolumeMl > 0 && (
        <g>
          {/* Base clear aqueous solution */}
          <path
            d={`M ${-topHalfW} ${fillTopY} L -35 ${botY} Q 0 ${botY + 3}, 35 ${botY} L ${topHalfW} ${fillTopY} Z`}
            fill="#E0F2FE"
            fillOpacity={0.58}
          />
          {/* Authentic Phenolphthalein color overlay */}
          {ind.opacity > 0 && (
            <path
              d={`M ${-topHalfW} ${fillTopY} L -35 ${botY} Q 0 ${botY + 3}, 35 ${botY} L ${topHalfW} ${fillTopY} Z`}
              fill={ind.fillHex}
              fillOpacity={ind.opacity}
            />
          )}
          {/* Dynamic Vortex Liquid Surface */}
          <ellipse
            cx={0}
            cy={fillTopY}
            rx={topHalfW}
            ry={spinning ? 4.4 : 2.2}
            fill={ind.opacity > 0 ? ind.fillHex : '#BAE6FD'}
            fillOpacity={Math.max(0.32, ind.opacity * 0.7)}
            stroke="#38BDF8"
            strokeWidth={0.9}
          />
          {/* Spinning PTFE Stir Bar */}
          <g transform={`translate(0, ${botY - 3.5})`}>
            <rect x={-8} y={-2.2} width={16} height={4.4} rx={2.2} fill="#FFFFFF" stroke="#64748B" strokeWidth={0.8}>
              {spinning && (
                <animate
                  attributeName="width"
                  values="16;5;16"
                  dur={spinDur}
                  repeatCount="indefinite"
                />
              )}
              {spinning && (
                <animate
                  attributeName="x"
                  values="-8;-2.5;-8"
                  dur={spinDur}
                  repeatCount="indefinite"
                />
              )}
            </rect>
          </g>
        </g>
      )}

      {/* Glass Outline */}
      <path
        d={`M -11 ${topY} L -11 ${topY + 22} L -36 ${botY} Q 0 ${botY + 4}, 36 ${botY} L 11 ${topY + 22} L 11 ${topY} Z`}
        fill="none"
        stroke="#475569"
        strokeWidth={1.6}
      />
      <rect x={-13} y={topY - 2} width={26} height={4} rx={1.5} fill="#E2E8F0" stroke="#475569" strokeWidth={1.1} />
      <text
        x={0}
        y={-22}
        textAnchor="middle"
        fontSize={7.8}
        fontWeight={800}
        fill="#334155"
        fontFamily="ui-monospace, monospace"
        direction="ltr"
        opacity={0.78}
      >
        {`${totalVolumeMl.toFixed(1)} mL`}
      </text>
      {indicatorDrops > 0 && ind.opacity > 0.05 && (
        <text
          x={0}
          y={-82}
          textAnchor="middle"
          fontSize={8.2}
          fontWeight={800}
          fill={ind.stateId === 'excess_fuchsia' ? '#BE185D' : '#9D174D'}
          direction={isAr ? 'rtl' : 'ltr'}
          unicodeBidi="plaintext"
        >
          {isAr ? ind.labelAr : ind.labelEn}
        </text>
      )}
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. TitrationCurveChartSVG — Live Mini Curve & Full Report Curve + ΔpH/ΔV   */
/* -------------------------------------------------------------------------- */

export interface TitrationCurveChartSVGProps {
  logPoints: readonly LoggedPoint[];
  caTrueM: number;
  cbLabelM: number;
  vRecordedMl?: number;
  compact?: boolean;
  showDerivative?: boolean;
  showReferenceCurve?: boolean;
  isAr: boolean;
}

export const TitrationCurveChartSVG: React.FC<TitrationCurveChartSVGProps> = ({
  logPoints,
  caTrueM,
  cbLabelM,
  vRecordedMl,
  compact = false,
  showDerivative = false,
  showReferenceCurve = false,
  isAr,
}) => {
  const W = compact ? 132 : 340;
  const H = compact ? 84 : 210;
  const padL = compact ? 20 : 38;
  const padR = compact ? 8 : showDerivative ? 36 : 16;
  const padT = compact ? 12 : 18;
  const padB = compact ? 16 : 32;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const vMax = 45;
  const xOf = (v: number) => padL + (Math.min(vMax, Math.max(0, v)) / vMax) * plotW;
  const yOf = (ph: number) => padT + (1 - Math.min(14, Math.max(0, ph)) / 14) * plotH;

  const refPts = showReferenceCurve ? buildTheoreticalCurve(caTrueM, cbLabelM, ANALYTE_VOLUME_ML) : [];
  const refPath = refPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.vMl).toFixed(1)} ${yOf(p.ph).toFixed(1)}`).join(' ');

  const sortedLogs = [...logPoints].sort((a, b) => a.vReadMl - b.vReadMl);
  const livePath = sortedLogs
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.vReadMl).toFixed(1)} ${yOf(p.phDisplayed).toFixed(1)}`)
    .join(' ');

  const vEqTrue = (caTrueM * ANALYTE_VOLUME_ML) / cbLabelM;
  const derivPts =
    showDerivative && refPts.length > 2
      ? computeFirstDerivativeCurve(refPts)
      : showDerivative && sortedLogs.length > 2
      ? computeFirstDerivativeCurve(sortedLogs.map((p) => ({ vMl: p.vReadMl, ph: p.phDisplayed })))
      : [];
  const maxDeriv = Math.max(10, ...derivPts.map((d) => d.dpHdV));
  const yDeriv = (d: number) => padT + (1 - Math.min(1, d / maxDeriv)) * plotH;
  const derivPath = derivPts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.vMidMl).toFixed(1)} ${yDeriv(p.dpHdV).toFixed(1)}`)
    .join(' ');

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      direction="ltr"
      data-testid={compact ? 'live-ph-curve-mini' : 'report-ph-curve-full'}
      className="w-full h-auto block rounded-xl bg-white border border-slate-200"
      style={{ direction: 'ltr' }}
    >
      {/* Phenolphthalein transition band (pH 8.2 – 10.0) */}
      <rect
        x={padL}
        y={yOf(10.0)}
        width={plotW}
        height={yOf(8.2) - yOf(10.0)}
        fill="#F472B6"
        fillOpacity={0.2}
      />

      {/* Horizontal gridlines */}
      {(compact ? [0, 7, 14] : [0, 2, 4, 6, 7, 8, 10, 12, 14]).map((ph) => (
        <g key={ph}>
          <line
            x1={padL}
            y1={yOf(ph)}
            x2={W - padR}
            y2={yOf(ph)}
            stroke={ph === 7 ? '#94A3B8' : '#E2E8F0'}
            strokeWidth={ph === 7 ? 0.9 : 0.6}
            strokeDasharray={ph === 7 ? '3 2' : undefined}
          />
          <text
            x={padL - 4}
            y={yOf(ph) + 2.8}
            textAnchor="end"
            fontSize={compact ? 6.5 : 8.5}
            fontWeight={700}
            fill="#475569"
            fontFamily="ui-monospace, monospace"
          >
            {ph}
          </text>
        </g>
      ))}

      {/* Vertical gridlines */}
      {(compact ? [0, 25, 45] : [0, 10, 20, 25, 30, 40, 45]).map((v) => (
        <text
          key={v}
          x={xOf(v)}
          y={H - (compact ? 4 : 14)}
          textAnchor="middle"
          fontSize={compact ? 6.5 : 8.5}
          fontWeight={700}
          fill="#475569"
          fontFamily="ui-monospace, monospace"
        >
          {v}
        </text>
      ))}

      {/* Axes */}
      <line x1={padL} y1={padT} x2={padL} y2={H - padB} stroke="#334155" strokeWidth={1.1} />
      <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="#334155" strokeWidth={1.1} />

      {/* Reference theoretical curve in Scene 4 */}
      {showReferenceCurve && refPath && (
        <path d={refPath} fill="none" stroke="#0284C7" strokeWidth={1.6} opacity={0.45} strokeDasharray="4 3" />
      )}

      {/* Optional First-Derivative curve (ΔpH / ΔV) */}
      {showDerivative && derivPath && (
        <path d={derivPath} fill="none" stroke="#D97706" strokeWidth={1.8} />
      )}

      {/* Live student recorded curve */}
      {livePath && <path d={livePath} fill="none" stroke="#0F766E" strokeWidth={compact ? 1.8 : 2.3} />}

      {sortedLogs.map((pt) => (
        <circle
          key={pt.id}
          cx={xOf(pt.vReadMl)}
          cy={yOf(pt.phDisplayed)}
          r={compact ? 1.8 : 3}
          fill="#0F766E"
          stroke="#FFFFFF"
          strokeWidth={0.7}
        />
      ))}

      {/* True Equivalence marker (Scene 4) */}
      {showReferenceCurve && (
        <g>
          <line
            x1={xOf(vEqTrue)}
            y1={padT}
            x2={xOf(vEqTrue)}
            y2={H - padB}
            stroke="#0284C7"
            strokeWidth={1.2}
            strokeDasharray="3 2"
          />
          <circle cx={xOf(vEqTrue)} cy={yOf(7)} r={4} fill="#0284C7" stroke="#FFFFFF" strokeWidth={1.2} />
        </g>
      )}

      {/* Recorded Endpoint marker */}
      {typeof vRecordedMl === 'number' && vRecordedMl > 0 && !compact && (
        <line
          x1={xOf(vRecordedMl)}
          y1={padT}
          x2={xOf(vRecordedMl)}
          y2={H - padB}
          stroke="#DB2777"
          strokeWidth={1.4}
          strokeDasharray="2 2"
        />
      )}

      {/* Labels */}
      {!compact && (
        <>
          <text x={padL + plotW / 2} y={H - 3} textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#334155">
            {isAr ? 'حجم NaOH المضاف (mL)' : 'Volume of NaOH Added (mL)'}
          </text>
          <text x={padL + 6} y={yOf(9.1) + 2.5} fontSize={7.5} fontWeight={700} fill="#9D174D">
            pH 8.2–10.0
          </text>
        </>
      )}
    </svg>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. AcidBaseRealityBridgeCard (Scene 4 ONLY — locked in Exam until submit!) */
/* -------------------------------------------------------------------------- */

export interface AcidBaseRealityBridgeCardProps {
  lang: Language;
  mode: LabMode;
  submitted: boolean;
}

const HOTSPOTS = [
  {
    id: 'pink-vs-fuchsia',
    img: '/images/atlas/phenolphthalein-pale-pink-vs-fuchsia.webp',
    titleAr: 'الوردي الباهت مقابل الفوشي الزائد',
    titleEn: 'Faint Pale Pink vs Excess Fuchsia',
    bodyAr:
      'نقطة النهاية الصحيحة للفينولفثالين هي أول لون وردي باهت يدوم 30 ثانية (pH ≈ 9.2–10.0). اللون الفوشي القاني يعني إضافة زائدة من NaOH وتجاوز نقطة التكافؤ.',
    bodyEn:
      'The true phenolphthalein endpoint is the first faint pale pink persisting for 30 s (pH ≈ 9.2–10.0). Vivid fuchsia indicates excess NaOH overshoot.',
  },
  {
    id: 'bubble-meniscus',
    img: '/images/atlas/burette-air-bubble-meniscus.webp',
    titleAr: 'خطأ الفقاعة الهوائية وتقعّر السائل',
    titleEn: 'Tip Air Bubble & Meniscus Bias',
    bodyAr:
      'عند ترك فقاعة هواء في طرف السحاحة ينخفض سطح السائل لملء الفراغ دون نزول \u2066NaOH\u2069 إلى الدورق، مما يضخّم \u2066Veq\u2069 المحسوب ويرفع تركيز \u2066HCl\u2069 عن قيمته الحقيقية.',
    bodyEn:
      'A trapped air pocket consumes apparent burette volume before real NaOH reaches the flask, inflating Veq and overestimating [HCl].',
  },
  {
    id: 'curve-inflection',
    img: '/images/atlas/titration-ph-curve-inflection.webp',
    titleAr: 'نقطة التكافؤ pH 7.00 والانحدار الحاد',
    titleEn: 'pH 7.00 Equivalence & Steep Cliff',
    bodyAr:
      'تقع نقطة التكافؤ لحمض قوي مع قاعدة قوية عند pH 7.00. ينجح الفينولفثالين (8.2–10.0) لأن قطرة واحدة قرب التكافؤ تقفز بـ pH من 4 إلى 10، ويناسب أيضاً الأحماض الضعيفة مثل CH₃COOH (تكافؤ ~8.7).',
    bodyEn:
      'Strong-acid/strong-base equivalence lies at pH 7.00. Phenolphthalein (8.2–10.0) works because one drop jumps pH from 4 to 10 on the steep cliff, and it matches weak acids like CH₃COOH (eq. pH ~8.7).',
  },
] as const;

export const AcidBaseRealityBridgeCard: React.FC<AcidBaseRealityBridgeCardProps> = ({
  lang,
  mode,
  submitted,
}) => {
  const isAr = lang === 'ar';
  const [activeId, setActiveId] = useState<(typeof HOTSPOTS)[number]['id']>('pink-vs-fuchsia');
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});
  const isLocked = mode === 'exam' && !submitted;
  const active = HOTSPOTS.find((h) => h.id === activeId) ?? HOTSPOTS[0];

  return (
    <section
      data-testid="acid-base-reality-bridge"
      className="rounded-2xl border border-sky-200 bg-gradient-to-br from-white via-sky-50/60 to-slate-50 p-3.5 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              {isAr ? 'جسر الواقع المخبري' : 'Laboratory Reality Bridge'}
            </h3>
            <p className="text-[12px] font-medium text-slate-600">
              {isAr
                ? 'اربط المحاكاة بالتقنية الفعلية في مختبرات الكيمياء التحليلية'
                : 'Connect the simulation to real analytical bench technique'}
            </p>
          </div>
        </div>
        {isLocked && (
          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 border border-amber-300 px-2.5 py-1 text-[12px] font-bold text-amber-900">
            <Lock className="w-3.5 h-3.5" />
            {isAr ? 'مقفل حتى التسليم' : 'Locked'}
          </span>
        )}
      </div>

      {isLocked ? (
        <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 p-4 text-center text-[13px] font-semibold text-amber-900">
          {isAr
            ? 'يُفتح جسر الواقع والصور المرجعية بعد اعتماد الإجابة في وضع الامتحان.'
            : 'Reality Bridge reference visuals unlock after submitting in Exam Mode.'}
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {HOTSPOTS.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => setActiveId(h.id)}
                className={`h-8 px-3 rounded-lg text-[12px] font-bold border cursor-pointer whitespace-nowrap shrink-0 ${
                  active.id === h.id
                    ? 'bg-sky-700 text-white border-sky-700'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                {isAr ? h.titleAr : h.titleEn}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center bg-white rounded-xl border border-slate-200 p-3">
            {!imgFailed[active.id] ? (
              <img
                src={active.img}
                alt={isAr ? active.titleAr : active.titleEn}
                onError={() => setImgFailed((prev) => ({ ...prev, [active.id]: true }))}
                className="w-full h-36 object-cover rounded-lg border border-slate-200"
              />
            ) : (
              /* Clean SVG Visual Fallback matching each hotspot */
              <svg viewBox="0 0 240 110" direction="ltr" className="w-full h-32 rounded-lg bg-slate-50 border border-slate-200" style={{ direction: 'ltr' }}>
                {active.id === 'pink-vs-fuchsia' && (
                  <g>
                    <path d="M 55 24 L 40 86 Q 60 92, 80 86 L 65 24 Z" fill="#F9A8D4" fillOpacity={0.42} stroke="#334155" strokeWidth={1.6} />
                    <text x={60} y={102} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#065F46">pH 9.4 ✓</text>
                    <path d="M 165 24 L 150 86 Q 170 92, 190 86 L 175 24 Z" fill="#DB2777" fillOpacity={0.9} stroke="#334155" strokeWidth={1.6} />
                    <text x={170} y={102} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#BE185D">pH 11.4 ✗</text>
                  </g>
                )}
                {active.id === 'bubble-meniscus' && (
                  <g>
                    <rect x={60} y={12} width={22} height={74} fill="#BAE6FD" stroke="#334155" strokeWidth={1.4} />
                    <ellipse cx={71} cy={70} rx={5.5} ry={10} fill="#FFFFFF" stroke="#EF4444" strokeWidth={1.8} />
                    <text x={145} y={42} fontSize={10} fontWeight={800} fill="#B91C1C">Air Void ≈ 0.65 mL</text>
                    <text x={145} y={60} fontSize={9.5} fontWeight={700} fill="#334155">↑ Overestimates [HCl]</text>
                  </g>
                )}
                {active.id === 'curve-inflection' && (
                  <g>
                    <rect x={30} y={24} width={180} height={18} fill="#F472B6" fillOpacity={0.22} />
                    <path d="M 30 88 C 90 86, 114 82, 120 55 C 126 24, 150 18, 210 16" fill="none" stroke="#0F766E" strokeWidth={2.4} />
                    <circle cx={120} cy={55} r={4.5} fill="#0284C7" stroke="#FFFFFF" strokeWidth={1.2} />
                    <text x={120} y={102} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#0284C7">pH 7.00 · V_eq</text>
                  </g>
                )}
              </svg>
            )}
            <p className="text-[13px] leading-relaxed font-medium text-slate-800">
              {isAr ? active.bodyAr : active.bodyEn}
            </p>
          </div>
        </div>
      )}
    </section>
  );
};

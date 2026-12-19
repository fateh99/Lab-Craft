import React, { useState } from 'react';
import { Lock, Sparkles, FlaskConical, Info } from 'lucide-react';
import type { Language } from '../../types/lab';
import type { LabRunMode } from '../../types/labDiagnostics';
import { getPhStripColor } from './qualitativeEngine';
import { ChemText, renderChemBidi } from '../common/ChemText';

/* -------------------------------------------------------------------------- */
/* 1. QualitativeTestTubeSVG                                                  */
/* -------------------------------------------------------------------------- */

export interface QualitativeTestTubeSVGProps {
  x: number;
  y: number;
  width?: number;
  height?: number;
  label: string;
  sublabel?: string;
  liquidColor: string;
  liquidOpacity?: number;
  volumeFill: number; // 0..1
  precipitateColor?: string | null;
  precipitateAmount?: number; // 0..1
  pelletSettled?: boolean;
  isMuddySludge?: boolean;
  tiltDeg?: number;
  phBadge?: number | null;
  tempBadgeC?: number | null;
  highlight?: 'none' | 'active' | 'target' | 'warning' | 'success';
  opacity?: number;
  pouringStreamColor?: string | null;
  showShadow?: boolean;
  testId?: string;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  style?: React.CSSProperties;
}

const PRECIP_SEEDS = [
  { cx: 0.25, cy: 0.85, r: 2.3 },
  { cx: 0.5, cy: 0.78, r: 2.6 },
  { cx: 0.74, cy: 0.84, r: 2.2 },
  { cx: 0.36, cy: 0.72, r: 2.0 },
  { cx: 0.64, cy: 0.69, r: 2.4 },
  { cx: 0.48, cy: 0.62, r: 1.9 },
  { cx: 0.3, cy: 0.58, r: 2.1 },
  { cx: 0.69, cy: 0.56, r: 1.8 },
  { cx: 0.42, cy: 0.9, r: 2.5 },
  { cx: 0.6, cy: 0.89, r: 2.3 },
  { cx: 0.28, cy: 0.8, r: 2.0 },
  { cx: 0.72, cy: 0.74, r: 2.1 },
];

export const QualitativeTestTubeSVG: React.FC<QualitativeTestTubeSVGProps> = ({
  x,
  y,
  width = 40,
  height = 114,
  label,
  sublabel,
  liquidColor,
  liquidOpacity = 0.68,
  volumeFill,
  precipitateColor = null,
  precipitateAmount = 0,
  pelletSettled = false,
  isMuddySludge = false,
  tiltDeg = 0,
  phBadge = null,
  tempBadgeC = null,
  highlight = 'none',
  opacity = 1,
  pouringStreamColor = null,
  showShadow = true,
  testId,
  onPointerDown,
  style,
}) => {
  const halfW = width / 2;
  const rx = halfW - 1.5;
  const clampedFill = Math.max(0, Math.min(0.92, volumeFill));
  const rimY = 6;
  const bodyBottomY = height - rx - 2;
  const innerHeight = height - rimY - 4;
  const liquidHeight = clampedFill * innerHeight;
  const liquidTopY = height - 4 - liquidHeight;

  const clipId = `qual-tube-clip-${testId ?? label.replace(/[^a-zA-Z0-9_-]/g, '')}-${Math.round(width)}`;

  const ringColor =
    highlight === 'active'
      ? '#0EA5E9'
      : highlight === 'target'
        ? '#10B981'
        : highlight === 'warning'
          ? '#F59E0B'
          : highlight === 'success'
            ? '#059669'
            : null;

  const clampedPrecip = Math.max(0, Math.min(1, precipitateAmount));
  const pelletH = Math.max(5, Math.min(22, clampedPrecip * 20));
  const visibleDots = Math.round(clampedPrecip * PRECIP_SEEDS.length);

  return (
    <g
      data-testid={testId}
      transform={`translate(${x}, ${y}) rotate(${tiltDeg}, ${halfW}, ${height * 0.4})`}
      opacity={opacity}
      onPointerDown={onPointerDown}
      style={{ cursor: onPointerDown ? 'grab' : 'default', touchAction: 'none', ...style }}
    >
      <defs>
        <clipPath id={clipId}>
          <path
            d={`M 3 ${rimY + 1} L 3 ${bodyBottomY} A ${rx - 1} ${rx - 1} 0 0 0 ${width - 3} ${bodyBottomY} L ${width - 3} ${rimY + 1} Z`}
          />
        </clipPath>
        <linearGradient id={`${clipId}-glass`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.62" />
          <stop offset="22%" stopColor="#E2E8F0" stopOpacity="0.16" />
          <stop offset="76%" stopColor="#94A3B8" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.48" />
        </linearGradient>
      </defs>

      {/* Soft contact shadow */}
      {showShadow && (
        <ellipse
          cx={halfW}
          cy={height + 3}
          rx={halfW * 0.72}
          ry={3.8}
          fill="#0F172A"
          opacity={0.14}
        />
      )}

      {/* Optional highlight halo */}
      {ringColor && (
        <rect
          x={-4}
          y={0}
          width={width + 8}
          height={height + 6}
          rx={halfW + 4}
          fill="none"
          stroke={ringColor}
          strokeWidth={2.4}
          strokeDasharray={highlight === 'target' ? '5 3' : undefined}
          opacity={0.9}
        />
      )}

      {/* Tube interior background */}
      <path
        d={`M 2.5 ${rimY} L 2.5 ${bodyBottomY} A ${rx} ${rx} 0 0 0 ${width - 2.5} ${bodyBottomY} L ${width - 2.5} ${rimY} Z`}
        fill="#F8FAFC"
        fillOpacity={0.75}
      />

      {/* Clipped liquid & precipitate */}
      <g clipPath={`url(#${clipId})`}>
        {clampedFill > 0.01 && (
          <>
            <rect
              x={1}
              y={liquidTopY}
              width={width - 2}
              height={liquidHeight + 6}
              fill={liquidColor}
              fillOpacity={liquidOpacity}
            />
            {/* Concave meniscus highlight */}
            <path
              d={`M 2 ${liquidTopY} Q ${halfW} ${liquidTopY + 3.5} ${width - 2} ${liquidTopY}`}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={1.6}
              strokeOpacity={0.65}
            />
          </>
        )}

        {/* Muddy sludge haze overlay */}
        {isMuddySludge && (
          <rect
            x={1}
            y={Math.min(liquidTopY, height * 0.35)}
            width={width - 2}
            height={height}
            fill="#57534E"
            fillOpacity={0.42}
          />
        )}

        {/* Precipitate: settled pellet vs suspended cloud */}
        {precipitateColor && clampedPrecip > 0.04 && (
          pelletSettled ? (
            <g>
              <path
                d={`M 3 ${height - pelletH - 3} Q ${halfW} ${height - pelletH - 7} ${width - 3} ${height - pelletH - 3} L ${width - 3} ${height} L 3 ${height} Z`}
                fill={precipitateColor}
                fillOpacity={0.97}
                stroke={precipitateColor === '#F8FAFC' ? '#94A3B8' : '#0F172A'}
                strokeWidth={0.7}
                strokeOpacity={0.35}
              />
              {/* Subtle granular texture on top of pellet */}
              <circle cx={halfW - 6} cy={height - pelletH} r={1.4} fill="#FFFFFF" opacity={0.38} />
              <circle cx={halfW + 5} cy={height - pelletH + 2} r={1.2} fill="#0F172A" opacity={0.14} />
            </g>
          ) : (
            <g>
              {/* Soft base haze */}
              <rect
                x={3}
                y={height - pelletH * 1.15 - 6}
                width={width - 6}
                height={pelletH * 1.15 + 10}
                fill={precipitateColor}
                fillOpacity={0.45 * clampedPrecip}
              />
              {PRECIP_SEEDS.slice(0, visibleDots).map((pt, idx) => (
                <circle
                  key={idx}
                  cx={3 + pt.cx * (width - 6)}
                  cy={Math.max(liquidTopY + 5, height - 6 - (1 - pt.cy) * Math.max(24, liquidHeight * 0.72))}
                  r={pt.r}
                  fill={precipitateColor}
                  fillOpacity={0.92}
                  stroke={precipitateColor === '#F8FAFC' ? '#94A3B8' : 'none'}
                  strokeWidth={0.5}
                />
              ))}
            </g>
          )
        )}
      </g>

      {/* Pouring liquid stream when tilted */}
      {pouringStreamColor && Math.abs(tiltDeg) > 25 && (
        <path
          d={`M ${tiltDeg > 0 ? width - 2 : 2} ${rimY + 2} Q ${tiltDeg > 0 ? width + 22 : -22} ${rimY + 12} ${tiltDeg > 0 ? width + 26 : -26} ${rimY + 62}`}
          fill="none"
          stroke={pouringStreamColor}
          strokeWidth={4}
          strokeLinecap="round"
          strokeOpacity={0.85}
        />
      )}

      {/* Glass shading & rim */}
      <path
        d={`M 2.5 ${rimY} L 2.5 ${bodyBottomY} A ${rx} ${rx} 0 0 0 ${width - 2.5} ${bodyBottomY} L ${width - 2.5} ${rimY} Z`}
        fill={`url(#${clipId}-glass)`}
        stroke="#475569"
        strokeWidth={1.6}
      />
      <rect
        x={0.5}
        y={3}
        width={width - 1}
        height={4.2}
        rx={2}
        fill="#E2E8F0"
        stroke="#475569"
        strokeWidth={1.3}
      />
      {/* Left specular glint */}
      <line
        x1={8}
        y1={rimY + 8}
        x2={8}
        y2={bodyBottomY - 4}
        stroke="#FFFFFF"
        strokeWidth={2}
        strokeLinecap="round"
        opacity={0.72}
      />

      {/* Optional mini badges above rim */}
      {tempBadgeC !== null && tempBadgeC !== undefined && (
        <g transform={`translate(${halfW}, -12)`}>
          <rect
            x={-20}
            y={-8}
            width={40}
            height={14}
            rx={6}
            fill={tempBadgeC >= 55 ? '#FEF2F2' : tempBadgeC <= 10 ? '#EFF6FF' : '#F8FAFC'}
            stroke={tempBadgeC >= 55 ? '#DC2626' : tempBadgeC <= 10 ? '#2563EB' : '#94A3B8'}
            strokeWidth={1}
          />
          <text
            x={0}
            y={2.5}
            textAnchor="middle"
            fontSize={8.5}
            fontWeight={800}
            fill={tempBadgeC >= 55 ? '#B91C1C' : tempBadgeC <= 10 ? '#1D4ED8' : '#334155'}
            style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
          >
            {Math.round(tempBadgeC)} °C
          </text>
        </g>
      )}

      {phBadge !== null && phBadge !== undefined && (
        <g transform={`translate(${halfW}, ${tempBadgeC !== null ? -28 : -12})`}>
          <rect
            x={-21}
            y={-8}
            width={42}
            height={14}
            rx={6}
            fill={getPhStripColor(phBadge)}
            stroke="#0F172A"
            strokeOpacity={0.25}
            strokeWidth={0.9}
          />
          <text
            x={0}
            y={2.5}
            textAnchor="middle"
            fontSize={8.2}
            fontWeight={900}
            fill={phBadge >= 4.2 && phBadge <= 5.6 ? '#0F172A' : '#FFFFFF'}
            style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
          >
            pH {phBadge.toFixed(1)}
          </text>
        </g>
      )}

      {/* Label pill below tube */}
      <g transform={`translate(${halfW}, ${height + 14})`}>
        <rect
          x={-Math.max(24, width * 0.68)}
          y={-8}
          width={Math.max(48, width * 1.36)}
          height={sublabel ? 24 : 16}
          rx={6}
          fill="#FFFFFF"
          fillOpacity={0.92}
          stroke="#CBD5E1"
          strokeWidth={0.9}
        />
        <text
          x={0}
          y={3}
          textAnchor="middle"
          fontSize={9.2}
          fontWeight={800}
          fill="#0F172A"
        >
          {label}
        </text>
        {sublabel && (
          <text
            x={0}
            y={12.5}
            textAnchor="middle"
            fontSize={7.3}
            fontWeight={700}
            fill="#64748B"
            style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
          >
            {sublabel}
          </text>
        )}
      </g>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. DropperBottleSVG                                                        */
/* -------------------------------------------------------------------------- */

export interface DropperBottleSVGProps {
  x: number;
  y: number;
  formula: string;
  caption?: string;
  capColor: string;
  liquidColor?: string;
  width?: number;
  height?: number;
  isDragging?: boolean;
  isDripping?: boolean;
  dropPhase?: number; // 0..1 continuous rAF phase
  dropsCount?: number;
  highlight?: boolean;
  testId?: string;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
}

export const DropperBottleSVG: React.FC<DropperBottleSVGProps> = ({
  x,
  y,
  formula,
  caption,
  capColor,
  liquidColor = '#E0F2FE',
  width = 48,
  height = 68,
  isDragging = false,
  isDripping = false,
  dropPhase = 0,
  dropsCount = 0,
  highlight = false,
  testId,
  onPointerDown,
}) => {
  const halfW = width / 2;
  const tilt = isDripping ? -135 : isDragging ? -12 : 0;
  const dropOffsetY = isDripping ? 10 + (dropPhase % 1) * 34 : 0;

  return (
    <g
      data-testid={testId}
      transform={`translate(${x}, ${y})`}
      onPointerDown={onPointerDown}
      style={{ cursor: 'grab', touchAction: 'none', userSelect: 'none' }}
    >
      {/* Generous invisible hit area for mobile touch */}
      <rect
        x={-6}
        y={-8}
        width={width + 12}
        height={height + 18}
        rx={10}
        fill="transparent"
      />

      <g transform={`rotate(${tilt}, ${halfW}, ${height * 0.48})`}>
        {highlight && !isDragging && (
          <rect
            x={-3}
            y={-3}
            width={width + 6}
            height={height + 6}
            rx={10}
            fill="none"
            stroke="#0EA5E9"
            strokeWidth={2}
            strokeDasharray="4 3"
          />
        )}

        {/* Rubber dropper bulb & tip */}
        <path
          d={`M ${halfW - 4.5} 14 L ${halfW - 3.5} 5 A 3.5 4 0 0 1 ${halfW + 3.5} 5 L ${halfW + 4.5} 14 Z`}
          fill={capColor}
          stroke="#0F172A"
          strokeWidth={1.1}
        />
        {/* Pipette nozzle collar */}
        <rect
          x={halfW - 8}
          y={13}
          width={16}
          height={6}
          rx={2}
          fill="#334155"
        />
        {/* Bottle shoulders */}
        <path
          d={`M ${halfW - 8} 19 L ${halfW - 11} 23 L 4 29 L 4 ${height - 7} Q 4 ${height} 11 ${height} L ${width - 11} ${height} Q ${width - 4} ${height} ${width - 4} ${height - 7} L ${width - 4} 29 L ${halfW + 11} 23 L ${halfW + 8} 19 Z`}
          fill="#F8FAFC"
          stroke="#475569"
          strokeWidth={1.5}
        />
        {/* Liquid inside bottle */}
        <rect
          x={6}
          y={33}
          width={width - 12}
          height={height - 36}
          rx={4}
          fill={liquidColor}
          fillOpacity={0.62}
        />
        {/* High-contrast label */}
        <rect
          x={5.5}
          y={34}
          width={width - 11}
          height={23}
          rx={3.5}
          fill="#FFFFFF"
          stroke={capColor}
          strokeWidth={1.3}
        />
        <text
          x={halfW}
          y={45.5}
          textAnchor="middle"
          fontSize={formula.length > 8 ? 7.2 : 8.2}
          fontWeight={900}
          fill="#0F172A"
          style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
        >
          {formula}
        </text>
        {caption && (
          <text
            x={halfW}
            y={53.5}
            textAnchor="middle"
            fontSize={6.2}
            fontWeight={700}
            fill="#64748B"
          >
            {caption}
          </text>
        )}
      </g>

      {/* Animated falling droplet straight downward in world coordinates */}
      {isDripping && (
        <g transform={`translate(${halfW}, ${height * 0.48 + 20})`}>
          <path
            d={`M 0 ${dropOffsetY - 5} C 3.5 ${dropOffsetY} 4 ${dropOffsetY + 4} 0 ${dropOffsetY + 6} C -4 ${dropOffsetY + 4} -3.5 ${dropOffsetY} 0 ${dropOffsetY - 5} Z`}
            fill={liquidColor === '#E0F2FE' ? '#38BDF8' : liquidColor}
            stroke="#0284C7"
            strokeWidth={0.8}
          />
          {dropPhase > 0.35 && (
            <circle
              cx={0}
              cy={((dropPhase - 0.35) % 1) * 28}
              r={2.5}
              fill={liquidColor === '#E0F2FE' ? '#38BDF8' : liquidColor}
            />
          )}
        </g>
      )}

      {/* Drop counter badge */}
      {dropsCount > 0 && !isDragging && (
        <g transform={`translate(${width - 2}, 4)`}>
          <rect x={-12} y={-7} width={22} height={13} rx={6} fill="#0F172A" />
          <text
            x={-1}
            y={2.5}
            textAnchor="middle"
            fontSize={7.8}
            fontWeight={800}
            fill="#FFFFFF"
            style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
          >
            +{dropsCount}
          </text>
        </g>
      )}
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. MiniCentrifugeSVG                                                       */
/* -------------------------------------------------------------------------- */

export interface MiniCentrifugeSVGProps {
  x: number;
  y: number;
  width?: number;
  height?: number;
  slotALabel: string | null;
  slotBLabel: string | null;
  lidClosed: boolean;
  isSpinning: boolean;
  spinAngleDeg?: number;
  imbalanced?: boolean;
  isAr: boolean;
  highlightSlot?: boolean;
  onToggleLid: () => void;
  onPressSpin: () => void;
  onSlotClick?: (slot: 'A' | 'B') => void;
}

export const MiniCentrifugeSVG: React.FC<MiniCentrifugeSVGProps> = ({
  x,
  y,
  width = 136,
  height = 112,
  slotALabel,
  slotBLabel,
  lidClosed,
  isSpinning,
  spinAngleDeg = 0,
  imbalanced = false,
  isAr,
  highlightSlot = false,
  onToggleLid,
  onPressSpin,
  onSlotClick,
}) => {
  const shakeX = imbalanced ? Math.sin(spinAngleDeg * 0.45) * 4.5 : 0;
  const shakeY = imbalanced ? Math.cos(spinAngleDeg * 0.6) * 2.2 : 0;
  const bothLoaded = Boolean(slotALabel && slotBLabel);
  const canSpin = !isSpinning && Boolean(slotALabel || slotBLabel) && lidClosed;

  return (
    <g
      data-testid="mini-centrifuge-svg"
      transform={`translate(${x + shakeX}, ${y + shakeY})`}
    >
      {/* Shadow */}
      <ellipse
        cx={width / 2}
        cy={height + 3}
        rx={width * 0.46}
        ry={6}
        fill="#0F172A"
        opacity={0.14}
      />

      {/* Base body */}
      <rect
        x={4}
        y={32}
        width={width - 8}
        height={height - 32}
        rx={16}
        fill="#E2E8F0"
        stroke={imbalanced ? '#DC2626' : '#475569'}
        strokeWidth={imbalanced ? 2.4 : 1.6}
      />
      <rect
        x={10}
        y={38}
        width={width - 20}
        height={height - 48}
        rx={12}
        fill="#F8FAFC"
      />

      {/* Rotor chamber well */}
      <ellipse
        cx={width / 2}
        cy={48}
        rx={52}
        ry={20}
        fill="#334155"
        stroke={highlightSlot ? '#10B981' : '#0F172A'}
        strokeWidth={highlightSlot ? 2.5 : 1.4}
      />

      {/* Rotating rotor cross inside chamber */}
      <g transform={`translate(${width / 2}, 48)`}>
        <g transform={`rotate(${isSpinning ? spinAngleDeg : 0})`}>
          <line x1={-34} y1={0} x2={34} y2={0} stroke="#94A3B8" strokeWidth={3.5} strokeLinecap="round" />
          <circle cx={0} cy={0} r={6} fill="#CBD5E1" stroke="#0F172A" strokeWidth={1.1} />

          {/* Slot A (left) */}
          <g
            transform="translate(-26, 0)"
            onClick={(e) => {
              e.stopPropagation();
              if (!lidClosed && onSlotClick) onSlotClick('A');
            }}
            style={{ cursor: !lidClosed && slotALabel ? 'pointer' : 'default' }}
          >
            <circle
              cx={0}
              cy={0}
              r={10}
              fill={slotALabel ? '#0EA5E9' : '#1E293B'}
              stroke={slotALabel ? '#E0F2FE' : '#64748B'}
              strokeWidth={1.8}
            />
            <text
              x={0}
              y={3}
              textAnchor="middle"
              fontSize={7}
              fontWeight={900}
              fill="#FFFFFF"
            >
              {slotALabel ? slotALabel.slice(0, 3) : 'A'}
            </text>
          </g>

          {/* Slot B (right) */}
          <g
            transform="translate(26, 0)"
            onClick={(e) => {
              e.stopPropagation();
              if (!lidClosed && onSlotClick) onSlotClick('B');
            }}
            style={{ cursor: !lidClosed && slotBLabel ? 'pointer' : 'default' }}
          >
            <circle
              cx={0}
              cy={0}
              r={10}
              fill={slotBLabel ? '#38BDF8' : '#1E293B'}
              stroke={slotBLabel ? '#E0F2FE' : '#64748B'}
              strokeWidth={1.8}
            />
            <text
              x={0}
              y={3}
              textAnchor="middle"
              fontSize={7}
              fontWeight={900}
              fill="#FFFFFF"
            >
              {slotBLabel ? slotBLabel.slice(0, 3) : 'B'}
            </text>
          </g>
        </g>
      </g>

      {/* Hinged lid (tap or pull to toggle) */}
      <g
        data-testid="centrifuge-lid-handle"
        onClick={(e) => {
          e.stopPropagation();
          if (!isSpinning) onToggleLid();
        }}
        style={{ cursor: isSpinning ? 'not-allowed' : 'pointer' }}
      >
        {lidClosed ? (
          <g>
            <path
              d={`M 14 48 A ${width / 2 - 14} 24 0 0 1 ${width - 14} 48 L ${width - 14} 46 A ${width / 2 - 14} 20 0 0 1 14 46 Z`}
              fill="#BAE6FD"
              fillOpacity={0.55}
              stroke="#0284C7"
              strokeWidth={1.8}
            />
            <ellipse
              cx={width / 2}
              cy={48}
              rx={53}
              ry={20}
              fill="#7DD3FC"
              fillOpacity={0.28}
              stroke="#0284C7"
              strokeWidth={1.8}
            />
            <rect
              x={width / 2 - 18}
              y={22}
              width={36}
              height={8}
              rx={4}
              fill="#0284C7"
            />
          </g>
        ) : (
          <g>
            <path
              d={`M 18 28 Q ${width / 2} 2 ${width - 18} 28`}
              fill="#BAE6FD"
              fillOpacity={0.45}
              stroke="#0284C7"
              strokeWidth={1.8}
            />
            <rect
              x={width / 2 - 20}
              y={4}
              width={40}
              height={13}
              rx={6}
              fill="#FFFFFF"
              stroke="#0284C7"
              strokeWidth={1.2}
            />
            <text
              x={width / 2}
              y={13}
              textAnchor="middle"
              fontSize={7.3}
              fontWeight={800}
              fill="#0369A1"
            >
              {isAr ? 'أغلق' : 'Close Lid'}
            </text>
          </g>
        )}
      </g>

      {/* Status LED + physical on-device Spin switch */}
      <circle
        cx={22}
        cy={height - 17}
        r={4}
        fill={
          imbalanced
            ? '#EF4444'
            : isSpinning
              ? '#0EA5E9'
              : bothLoaded && lidClosed
                ? '#10B981'
                : '#F59E0B'
        }
      />

      <text
        x={30}
        y={height - 14}
        fontSize={7.5}
        fontWeight={800}
        fill="#334155"
      >
        {isAr
          ? isSpinning
            ? 'يدور...'
            : imbalanced
              ? 'غير متوازن!'
              : bothLoaded
                ? 'متوازن'
                : 'A / B'
          : isSpinning
            ? 'Spin...'
            : imbalanced
              ? 'Unbal!'
              : bothLoaded
                ? 'Balanced'
                : 'A / B'}
      </text>

      {/* Physical Spin Button drawn INSIDE the SVG centrifuge chassis */}
      <g
        data-testid="centrifuge-spin-btn"
        onClick={(e) => {
          e.stopPropagation();
          if (canSpin) onPressSpin();
        }}
        style={{ cursor: canSpin ? 'pointer' : 'not-allowed' }}
        opacity={canSpin ? 1 : 0.45}
      >
        <rect
          x={width - 54}
          y={height - 26}
          width={42}
          height={18}
          rx={6}
          fill={isSpinning ? '#0284C7' : bothLoaded && lidClosed ? '#059669' : '#D97706'}
          stroke="#0F172A"
          strokeWidth={1.1}
        />
        <text
          x={width - 33}
          y={height - 14.5}
          textAnchor="middle"
          fontSize={8}
          fontWeight={900}
          fill="#FFFFFF"
        >
          {isAr ? 'تدوير' : 'SPIN'}
        </text>
      </g>

      {/* Title plate */}
      <text
        x={width / 2}
        y={height - 34}
        textAnchor="middle"
        fontSize={7.2}
        fontWeight={800}
        fill="#64748B"
      >
        {isAr ? 'جهاز الطرد المركزي' : 'MINI CENTRIFUGE'}
      </text>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. DualThermalBathSVG                                                      */
/* -------------------------------------------------------------------------- */

export interface DualThermalBathSVGProps {
  x: number;
  y: number;
  hotTempLabel?: string;
  hotOnly?: boolean;
  isAr: boolean;
  activeBath?: 'hot' | 'ice' | null;
  steamPhase?: number;
}

export const DualThermalBathSVG: React.FC<DualThermalBathSVGProps> = ({
  x,
  y,
  hotTempLabel = '80 °C',
  hotOnly = false,
  isAr,
  activeBath = null,
  steamPhase = 0,
}) => {
  const sOffset = (steamPhase % 1) * 8;
  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Hot Bath */}
      <g data-testid="hot-bath-dock">
        <rect
          x={0}
          y={0}
          width={86}
          height={86}
          rx={12}
          fill={activeBath === 'hot' ? '#FEE2E2' : '#FFF1F2'}
          stroke={activeBath === 'hot' ? '#DC2626' : '#FCA5A5'}
          strokeWidth={activeBath === 'hot' ? 2.5 : 1.5}
        />
        {/* Warm water */}
        <rect x={8} y={24} width={70} height={46} rx={6} fill="#F87171" fillOpacity={0.34} />
        <line x1={12} y1={24} x2={74} y2={24} stroke="#EF4444" strokeWidth={1.6} strokeOpacity={0.55} />
        {/* Animated steam curls positioned cleanly outside the top border */}
        <path
          d={`M 22 ${-2 - sOffset * 0.5} Q 17 ${-8 - sOffset * 0.5} 22 ${-14 - sOffset * 0.5}`}
          fill="none"
          stroke="#EF4444"
          strokeWidth={1.6}
          strokeOpacity={0.55}
          strokeLinecap="round"
        />
        <path
          d={`M 43 ${-4 - sOffset * 0.6} Q 48 ${-10 - sOffset * 0.6} 43 ${-16 - sOffset * 0.6}`}
          fill="none"
          stroke="#EF4444"
          strokeWidth={1.6}
          strokeOpacity={0.62}
          strokeLinecap="round"
        />
        <path
          d={`M 64 ${-2 - sOffset * 0.45} Q 59 ${-8 - sOffset * 0.45} 64 ${-14 - sOffset * 0.45}`}
          fill="none"
          stroke="#EF4444"
          strokeWidth={1.6}
          strokeOpacity={0.5}
          strokeLinecap="round"
        />
        <text x={43} y={79} textAnchor="middle" fontSize={8.5} fontWeight={900} fill="#B91C1C">
          {isAr ? 'حمام ساخن' : 'Hot Bath'}
        </text>
        <text
          x={43}
          y={15}
          textAnchor="middle"
          fontSize={8.2}
          fontWeight={900}
          fill="#991B1B"
          style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
        >
          {hotTempLabel}
        </text>
      </g>

      {/* Ice Bath */}
      {!hotOnly && (
        <g transform="translate(98, 0)" data-testid="ice-bath-dock">
          <rect
            x={0}
            y={0}
            width={86}
            height={86}
            rx={12}
            fill={activeBath === 'ice' ? '#DBEAFE' : '#EFF6FF'}
            stroke={activeBath === 'ice' ? '#2563EB' : '#93C5FD'}
            strokeWidth={activeBath === 'ice' ? 2.5 : 1.5}
          />
          <rect x={8} y={24} width={70} height={46} rx={6} fill="#60A5FA" fillOpacity={0.32} />
          {/* Ice cubes */}
          <rect x={16} y={29} width={14} height={12} rx={3} fill="#FFFFFF" fillOpacity={0.86} stroke="#60A5FA" strokeWidth={1} transform="rotate(-10, 23, 35)" />
          <rect x={36} y={33} width={15} height={12} rx={3} fill="#FFFFFF" fillOpacity={0.86} stroke="#60A5FA" strokeWidth={1} transform="rotate(8, 43, 39)" />
          <rect x={57} y={28} width={13} height={11} rx={3} fill="#FFFFFF" fillOpacity={0.86} stroke="#60A5FA" strokeWidth={1} transform="rotate(-6, 63, 33)" />
          <text x={43} y={79} textAnchor="middle" fontSize={8.5} fontWeight={900} fill="#1D4ED8">
            {isAr ? 'حمام ثلجي' : 'Ice Bath'}
          </text>
          <text
            x={43}
            y={15}
            textAnchor="middle"
            fontSize={8.2}
            fontWeight={900}
            fill="#1E40AF"
            style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
          >
            0 °C
          </text>
        </g>
      )}
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. DraggablePhStripSVG                                                     */
/* -------------------------------------------------------------------------- */

export interface DraggablePhStripSVGProps {
  x: number;
  y: number;
  readingPh: number | null;
  highlight?: boolean;
  isAr: boolean;
  testId?: string;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
}

export const DraggablePhStripSVG: React.FC<DraggablePhStripSVGProps> = ({
  x,
  y,
  readingPh,
  highlight = false,
  isAr,
  testId,
  onPointerDown,
}) => {
  const tipColor = readingPh !== null ? getPhStripColor(readingPh) : '#FEF08A';
  return (
    <g
      data-testid={testId ?? 'draggable-ph-strip'}
      transform={`translate(${x}, ${y})`}
      onPointerDown={onPointerDown}
      style={{ cursor: 'grab', touchAction: 'none', userSelect: 'none' }}
    >
      <rect x={-12} y={-8} width={44} height={92} rx={8} fill="transparent" />
      {highlight && (
        <rect
          x={-4}
          y={-4}
          width={28}
          height={82}
          rx={6}
          fill="none"
          stroke="#0EA5E9"
          strokeWidth={2}
          strokeDasharray="4 2"
        />
      )}
      {/* Paper body */}
      <rect
        x={2}
        y={0}
        width={16}
        height={72}
        rx={3}
        fill="#FEF9C3"
        stroke="#A16207"
        strokeWidth={1.1}
      />
      {/* Indicator dipped tip */}
      <rect
        x={2}
        y={50}
        width={16}
        height={22}
        rx={2.5}
        fill={tipColor}
        stroke="#0F172A"
        strokeOpacity={0.22}
        strokeWidth={0.8}
      />
      <text
        x={10}
        y={28}
        textAnchor="middle"
        fontSize={7.8}
        fontWeight={900}
        fill="#854D0E"
        transform="rotate(-90, 10, 28)"
      >
        pH
      </text>
      {/* Badge */}
      <g transform="translate(10, 84)">
        <rect
          x={-22}
          y={-7}
          width={44}
          height={14}
          rx={5}
          fill="#FFFFFF"
          stroke="#CBD5E1"
          strokeWidth={0.9}
        />
        <text
          x={0}
          y={2.5}
          textAnchor="middle"
          fontSize={7.6}
          fontWeight={900}
          fill="#0F172A"
          style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
        >
          {readingPh !== null ? `pH ${readingPh.toFixed(1)}` : isAr ? 'شريط pH' : 'pH Strip'}
        </text>
      </g>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. QualRealityBridgeCard (Scene 4 ONLY)                                    */
/* -------------------------------------------------------------------------- */

export interface QualRealityBridgeCardProps {
  mode: LabRunMode;
  submitted: boolean;
  lang: Language;
}

const HOTSPOTS = [
  {
    id: 'agcl',
    xPct: 16,
    yPct: 72,
    title: { ar: 'راسب AgCl الأبيض', en: 'White AgCl Precipitate' },
    formula: 'K_sp = 1.8 × 10⁻¹⁰',
    desc: {
      ar: 'يبقى AgCl صلباً في الماء الساخن (85 °C) ويذوب في فائض NH₃ مكوناً [Ag(NH₃)₂]⁺ ثم يعود للترسيب بـ HNO₃.',
      en: 'AgCl stays insoluble in hot water (85 °C), dissolves in excess NH₃ as [Ag(NH₃)₂]⁺, and re-precipitates with HNO₃.',
    },
  },
  {
    id: 'pbi2',
    xPct: 39,
    yPct: 72,
    title: { ar: 'راسب PbI₂ الأصفر الذهبي', en: 'Golden-Yellow PbI₂' },
    formula: 'K_sp = 9.8 × 10⁻⁹',
    desc: {
      ar: 'يُفصل PbCl₂ بالتسخين عند 85 °C، وعند إضافة 0.1 M KI يتكون راسب أصفر ذهبي لامع يؤكد Pb²⁺.',
      en: 'Hot extraction at 85 °C frees Pb²⁺; adding 0.1 M KI precipitates glittering golden-yellow PbI₂ crystals.',
    },
  },
  {
    id: 'cuoh2',
    xPct: 62,
    yPct: 72,
    title: { ar: 'راسب Cu(OH)₂ الأزرق السماوي', en: 'Sky-Blue Cu(OH)₂' },
    formula: '[Cu(NH₃)₄]²⁺',
    desc: {
      ar: 'يترسب Cu(OH)₂ عند pH ≈ 9 ثم يذوب في فائض 6 M NH₃ (pH ≥ 10) مكوناً معقداً أزرق ياقوتياً داكناً.',
      en: 'Precipitates as sky-blue Cu(OH)₂ at pH ≈ 9, then redissolves in excess NH₃ (pH ≥ 10) into deep sapphire [Cu(NH₃)₄]²⁺.',
    },
  },
  {
    id: 'feoh3',
    xPct: 84,
    yPct: 72,
    title: { ar: 'راسب Fe(OH)₃ البني الصدئ', en: 'Rust-Brown Fe(OH)₃' },
    formula: '[Fe(SCN)]²⁺',
    desc: {
      ar: 'لا يذوب Fe(OH)₃ في الأمونيا؛ يُعاد إذابته بـ 6 M HCl ثم يعطي لوناً أحمر دموياً داكناً مع KSCN.',
      en: 'Insoluble in NH₃; redissolves in 6 M HCl and turns instant blood-red upon adding 0.1 M KSCN.',
    },
  },
] as const;

export const QualRealityBridgeCard: React.FC<QualRealityBridgeCardProps> = ({
  mode,
  submitted,
  lang,
}) => {
  const isAr = lang === 'ar';
  const [img1Failed, setImg1Failed] = useState(false);
  const [img2Failed, setImg2Failed] = useState(false);
  const [activeSpot, setActiveSpot] = useState<string>('agcl');

  const isLocked = mode === 'realistic' && !submitted;
  const currentSpot = HOTSPOTS.find((h) => h.id === activeSpot) ?? HOTSPOTS[0];

  if (isLocked) {
    return (
      <section
        data-testid="reality-bridge-locked"
        className="rounded-2xl border border-slate-300 bg-slate-100/90 p-4 flex items-center gap-3"
      >
        <div className="w-10 h-10 rounded-xl bg-slate-200 text-slate-600 flex items-center justify-center shrink-0">
          <Lock className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="space-y-0.5">
          <h3 className="text-sm font-extrabold text-slate-800">
            {isAr ? 'جسر الواقع (مقفول في وضع الامتحان)' : 'Reality Bridge (Locked in Exam Mode)'}
          </h3>
          <p className="text-xs font-semibold text-slate-600 leading-relaxed">
            {isAr
              ? 'أرسل تقريرك التحليلي النهائي أولاً لفتح صور المقارنة المخبرية الحقيقية للرواسب واتزان الكوبالت.'
              : 'Submit your final diagnostic report first to unlock real lab reference photos for precipitates and cobalt equilibrium.'}
          </p>
        </div>
      </section>
    );
  }

  return (
    <section
      data-testid="reality-bridge-card"
      className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/80 via-white to-sky-50/60 p-4 space-y-3.5 shadow-2xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              {isAr ? 'جسر الواقع · أطلس الرواسب الحقيقية' : 'Reality Bridge · Authentic Precipitate Atlas'}
            </h3>
            <p className="text-[11px] font-semibold text-slate-500">
              {isAr
                ? 'اضغط على النقاط التفاعلية لمقارنة ألوان الرواسب الحقيقية وتأثير الأيون المشترك'
                : 'Tap hotspots to compare authentic precipitate colors, K_sp selectivity & common-ion effect'}
            </p>
          </div>
        </div>
      </div>

      {/* 2 Atlas Reference Frames with crisp photographic-style SVG fallbacks */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Frame 1: 4 Precipitates */}
        <div className="relative rounded-xl border border-slate-200 bg-white overflow-hidden">
          {!img1Failed ? (
            <img
              src="/images/atlas/precipitates-agcl-pbi2-cuoh2-feoh3.webp"
              alt={isAr ? 'ألوان رواسب التحليل النوعي الأربعة' : 'Four qualitative analysis precipitate colors'}
              onError={() => setImg1Failed(true)}
              className="w-full h-44 object-cover"
            />
          ) : (
            <svg viewBox="0 0 320 156" className="w-full h-44 block bg-gradient-to-b from-slate-100 to-slate-200">
              <defs>
                <linearGradient id="atlas-bg1" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#F8FAFC" />
                  <stop offset="100%" stopColor="#E2E8F0" />
                </linearGradient>
              </defs>
              <rect x="0" y="0" width="320" height="156" fill="url(#atlas-bg1)" />
              {/* Bench & rack */}
              <rect x="12" y="128" width="296" height="22" rx="4" fill="#CBD5E1" />
              <rect x="26" y="106" width="268" height="8" rx="2" fill="#94A3B8" />
              <rect x="26" y="64" width="268" height="5" rx="2" fill="#94A3B8" opacity="0.7" />
              {/* Tube 1: AgCl white */}
              <g transform="translate(36, 20)">
                <rect x="0" y="0" width="30" height="106" rx="15" fill="#F1F5F9" stroke="#64748B" strokeWidth="1.5" />
                <rect x="2" y="36" width="26" height="68" rx="12" fill="#E2E8F0" fillOpacity="0.55" />
                <path d="M 3 78 Q 15 72 27 78 L 27 92 A 12 12 0 0 1 3 92 Z" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.9" />
                <text x="15" y="122" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#0F172A">AgCl</text>
              </g>
              {/* Tube 2: PbI2 golden yellow */}
              <g transform="translate(108, 20)">
                <rect x="0" y="0" width="30" height="106" rx="15" fill="#FEFCE8" stroke="#64748B" strokeWidth="1.5" />
                <rect x="2" y="36" width="26" height="68" rx="12" fill="#FEF08A" fillOpacity="0.6" />
                <path d="M 3 76 Q 15 70 27 76 L 27 92 A 12 12 0 0 1 3 92 Z" fill="#EAB308" />
                <circle cx="10" cy="64" r="1.8" fill="#FACC15" />
                <circle cx="20" cy="58" r="1.5" fill="#CA8A04" />
                <text x="15" y="122" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#854D0E">PbI₂</text>
              </g>
              {/* Tube 3: Cu(OH)2 sky blue */}
              <g transform="translate(180, 20)">
                <rect x="0" y="0" width="30" height="106" rx="15" fill="#F0F9FF" stroke="#64748B" strokeWidth="1.5" />
                <rect x="2" y="36" width="26" height="68" rx="12" fill="#7DD3FC" fillOpacity="0.58" />
                <path d="M 3 75 Q 15 69 27 75 L 27 92 A 12 12 0 0 1 3 92 Z" fill="#0284C7" />
                <text x="15" y="122" textAnchor="middle" fontSize="9" fontWeight="900" fill="#075985">Cu(OH)₂</text>
              </g>
              {/* Tube 4: Fe(OH)3 rust brown */}
              <g transform="translate(252, 20)">
                <rect x="0" y="0" width="30" height="106" rx="15" fill="#FFF7ED" stroke="#64748B" strokeWidth="1.5" />
                <rect x="2" y="36" width="26" height="68" rx="12" fill="#FDBA74" fillOpacity="0.48" />
                <path d="M 3 74 Q 15 68 27 74 L 27 92 A 12 12 0 0 1 3 92 Z" fill="#9A3412" />
                <text x="15" y="122" textAnchor="middle" fontSize="9" fontWeight="900" fill="#7C2D12">Fe(OH)₃</text>
              </g>
            </svg>
          )}

          {/* Interactive Hotspots */}
          {HOTSPOTS.map((spot) => (
            <button
              key={spot.id}
              type="button"
              onClick={() => setActiveSpot(spot.id)}
              aria-label={spot.title[lang]}
              style={{ left: `${spot.xPct}%`, top: `${spot.yPct}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black transition-transform shadow-sm cursor-pointer ${
                activeSpot === spot.id
                  ? 'bg-indigo-600 text-white scale-115 ring-2 ring-white'
                  : 'bg-white/95 text-indigo-700 border border-indigo-400 hover:scale-105'
              }`}
            >
              <Info className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          ))}
        </div>

        {/* Frame 2: Cobalt Equilibrium Pink <-> Royal Blue */}
        <div className="relative rounded-xl border border-slate-200 bg-white overflow-hidden">
          {!img2Failed ? (
            <img
              src="/images/atlas/cobalt-equilibrium-pink-blue.webp"
              alt={isAr ? 'اتزان الكوبالت الوردي والأزرق الملكي' : 'Cobalt pink to royal blue equilibrium'}
              onError={() => setImg2Failed(true)}
              className="w-full h-44 object-cover"
            />
          ) : (
            <svg viewBox="0 0 320 166" direction="ltr" style={{ direction: 'ltr' }} className="w-full h-44 block bg-gradient-to-b from-slate-50 to-slate-200">
              <rect x="0" y="0" width="320" height="166" fill="#F8FAFC" />
              {/* Left Tube: Pink cold */}
              <g transform="translate(56, 14)">
                <rect x="0" y="0" width="36" height="96" rx="18" fill="#FCE7F3" stroke="#64748B" strokeWidth="1.6" />
                <rect x="2.5" y="24" width="31" height="70" rx="15" fill="#F472B6" fillOpacity="0.88" />
                <text x="18" y="114" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#2563EB" direction="ltr">0 °C</text>
              </g>
              {/* Double arrow */}
              <g transform="translate(160, 62)">
                <text x="0" y="2" textAnchor="middle" fontSize="22" fontWeight="900" fill="#334155">⇌</text>
                <text x="0" y="-17" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#DC2626" direction="ltr">+ Cl⁻ / ΔH &gt; 0</text>
                <text x="0" y="19" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#2563EB" direction={isAr ? 'rtl' : 'ltr'}>
                  {isAr ? '+ H₂O / تبريد' : '+ H₂O / Cool'}
                </text>
              </g>
              {/* Right Tube: Royal blue hot */}
              <g transform="translate(228, 14)">
                <rect x="0" y="0" width="36" height="96" rx="18" fill="#DBEAFE" stroke="#64748B" strokeWidth="1.6" />
                <rect x="2.5" y="24" width="31" height="70" rx="15" fill="#1D4ED8" fillOpacity="0.92" />
                <text x="18" y="114" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#DC2626" direction="ltr">80 °C</text>
              </g>
              <text x="160" y="152" textAnchor="middle" fontSize="9.2" fontWeight="800" fill="#475569" direction="ltr">
                {isAr
                  ? '[Co(H₂O)₆]²⁺ (وردي) + 4Cl⁻ ⇌ [CoCl₄]²⁻ (أزرق) + 6H₂O'
                  : '[Co(H₂O)₆]²⁺ (pink) + 4Cl⁻ ⇌ [CoCl₄]²⁻ (blue) + 6H₂O'}
              </text>
            </svg>
          )}
        </div>
      </div>

      {/* Selected Hotspot Insight */}
      <div className="rounded-xl border border-indigo-200 bg-white p-3 flex items-start gap-2.5">
        <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0 mt-0.5">
          <FlaskConical className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center flex-wrap gap-2">
            <span className="text-xs font-extrabold text-slate-900">
              {renderChemBidi(currentSpot.title[lang], isAr)}
            </span>
            <ChemText className="font-lab-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
              {currentSpot.formula}
            </ChemText>
          </div>
          <p className="text-xs font-semibold text-slate-600 leading-relaxed">
            {renderChemBidi(currentSpot.desc[lang], isAr)}
          </p>
        </div>
      </div>
    </section>
  );
};

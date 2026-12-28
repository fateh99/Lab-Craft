import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Columns2,
  Eye,
  HelpCircle,
  ImageOff,
  Lock,
  Maximize2,
  RotateCw,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CHROMOSOME_SPECS,
  KARYOTYPE_GROUPS,
  type ChromosomeKind,
  type KaryotypeGroupId,
  type KaryotypeMorphology,
} from '../../data/molecularCases';
import {
  getGroupChromosomes,
  getGroupProgress,
  getPairSlotIds,
  type ClinicalKaryotypingState,
  type KaryotypeSpecimenItem,
  type MetaphaseQualityReport,
} from '../../engine/clinicalKaryotypingEngine';
import type { Language } from '../../types/lab';
import type { LabMode } from '../../types/labDiagnostics';
import { renderChemBidi } from '../common/ChemText';
import { getPhysicalDragStyle } from './MolecularPrimitives';

/* -------------------------------------------------------------------------- */
/* 1. ChromosomeSVG — Authentic G-banded sister-chromatid renderer            */
/* -------------------------------------------------------------------------- */

export interface ChromosomeSVGProps {
  kind: ChromosomeKind;
  x?: number;
  y?: number;
  scale?: number;
  orientation?: 0 | 180;
  selected?: boolean;
  showMorphBadge?: boolean; // Training-only p/q label helper
  showLabel?: boolean;
  ghosted?: boolean; // Faint unbanded state when Trypsin+Giemsa skipped
  highlightLandmark?: boolean; // Training-only glowing signature G-band pulse
  opacity?: number;
}

export const ChromosomeSVG: React.FC<ChromosomeSVGProps> = ({
  kind,
  x = 0,
  y = 0,
  scale = 1,
  orientation = 0,
  selected = false,
  showMorphBadge = false,
  showLabel = false,
  ghosted = false,
  highlightLandmark = false,
  opacity = 1,
}) => {
  const spec = CHROMOSOME_SPECS[kind];
  const h = spec.heightPx;
  const halfH = h / 2;
  const cenY = -halfH + h * spec.centromereRatio;
  const armW = h >= 50 ? 6.2 : h >= 36 ? 5.6 : 5.1;
  const halfSpan = armW * 0.62;
  const clipId = `chr-clip-${kind}-${Math.round(h)}`;
  const bodyFill = ghosted ? '#E2E8F0' : '#F4F1EA';
  const bodyStroke = ghosted
    ? '#CBD5E1'
    : selected
    ? '#0284C7'
    : '#334155';

  // Two sister chromatids pinched inward at the centromere
  const topY = -halfH;
  const botY = halfH;
  const leftPath = [
    `M ${(-halfSpan).toFixed(2)} ${topY.toFixed(2)}`,
    `C ${(-halfSpan - armW * 0.52).toFixed(2)} ${(topY + 2).toFixed(2)}, ${(-halfSpan - armW * 0.52).toFixed(2)} ${(cenY - 3).toFixed(2)}, ${(-1.1).toFixed(2)} ${cenY.toFixed(2)}`,
    `C ${(-halfSpan - armW * 0.52).toFixed(2)} ${(cenY + 3).toFixed(2)}, ${(-halfSpan - armW * 0.52).toFixed(2)} ${(botY - 2).toFixed(2)}, ${(-halfSpan).toFixed(2)} ${botY.toFixed(2)}`,
    `C ${(-halfSpan + armW * 0.42).toFixed(2)} ${(botY - 2).toFixed(2)}, ${(-0.5).toFixed(2)} ${(cenY + 2).toFixed(2)}, ${(-0.4).toFixed(2)} ${cenY.toFixed(2)}`,
    `C ${(-0.5).toFixed(2)} ${(cenY - 2).toFixed(2)}, ${(-halfSpan + armW * 0.42).toFixed(2)} ${(topY + 2).toFixed(2)}, ${(-halfSpan).toFixed(2)} ${topY.toFixed(2)}`,
    'Z',
  ].join(' ');
  const rightPath = [
    `M ${halfSpan.toFixed(2)} ${topY.toFixed(2)}`,
    `C ${(halfSpan + armW * 0.52).toFixed(2)} ${(topY + 2).toFixed(2)}, ${(halfSpan + armW * 0.52).toFixed(2)} ${(cenY - 3).toFixed(2)}, ${(1.1).toFixed(2)} ${cenY.toFixed(2)}`,
    `C ${(halfSpan + armW * 0.52).toFixed(2)} ${(cenY + 3).toFixed(2)}, ${(halfSpan + armW * 0.52).toFixed(2)} ${(botY - 2).toFixed(2)}, ${halfSpan.toFixed(2)} ${botY.toFixed(2)}`,
    `C ${(halfSpan - armW * 0.42).toFixed(2)} ${(botY - 2).toFixed(2)}, ${(0.5).toFixed(2)} ${(cenY + 2).toFixed(2)}, ${(0.4).toFixed(2)} ${cenY.toFixed(2)}`,
    `C ${(0.5).toFixed(2)} ${(cenY - 2).toFixed(2)}, ${(halfSpan - armW * 0.42).toFixed(2)} ${(topY + 2).toFixed(2)}, ${halfSpan.toFixed(2)} ${topY.toFixed(2)}`,
    'Z',
  ].join(' ');

  return (
    <g
      transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${scale})`}
      opacity={opacity}
    >
      {selected && (
        <ellipse
          cx={0}
          cy={0}
          rx={armW * 1.9}
          ry={halfH + 7}
          fill="rgba(14,165,233,0.12)"
          stroke="#0284C7"
          strokeWidth={1.6 / Math.max(0.6, scale)}
          strokeDasharray="3 2"
        />
      )}

      <g transform={`rotate(${orientation})`}>
        <defs>
          <clipPath id={clipId}>
            <path d={leftPath} />
            <path d={rightPath} />
          </clipPath>
        </defs>

        {/* Acrocentric satellite stalks + knobs on 13,14,15,21,22,der22 (NOT Y) */}
        {spec.satellites && !ghosted && (
          <g>
            <line x1={-halfSpan * 0.85} y1={topY} x2={-halfSpan * 0.95} y2={topY - 3.6} stroke="#475569" strokeWidth="0.9" />
            <line x1={halfSpan * 0.85} y1={topY} x2={halfSpan * 0.95} y2={topY - 3.6} stroke="#475569" strokeWidth="0.9" />
            <circle cx={-halfSpan * 0.95} cy={topY - 4.8} r="1.5" fill="#1E293B" />
            <circle cx={halfSpan * 0.95} cy={topY - 4.8} r="1.5" fill="#1E293B" />
          </g>
        )}

        {/* Base chromatid silhouette */}
        <path d={leftPath} fill={bodyFill} stroke={bodyStroke} strokeWidth={1.05} />
        <path d={rightPath} fill={bodyFill} stroke={bodyStroke} strokeWidth={1.05} />

        {/* Clipped G-bands & optional der(9) pale 22q graft */}
        {!ghosted && (
          <g clipPath={`url(#${clipId})`}>
            {spec.bands.map((b, idx) => {
              const bandTop = topY + b.start * h;
              const bandH = Math.max(1.8, (b.end - b.start) * h);
              const shade = b.density >= 0.88 ? '#1E293B' : b.density >= 0.72 ? '#334155' : '#64748B';
              return (
                <rect
                  key={idx}
                  x={-16}
                  y={bandTop}
                  width={32}
                  height={bandH}
                  fill={shade}
                  opacity={Math.min(0.95, b.density)}
                />
              );
            })}
            {spec.distalGraft && (
              <rect
                x={-16}
                y={topY + spec.distalGraft.start * h}
                width={32}
                height={(spec.distalGraft.end - spec.distalGraft.start) * h}
                fill={spec.distalGraft.color}
                opacity={0.95}
              />
            )}
            {/* Training-only live pulse on signature darkest G-band */}
            {highlightLandmark && !spec.distalGraft && spec.bands.length > 0 && (() => {
              const landmark = spec.bands.reduce(
                (best, cur) => (cur.density > best.density ? cur : best),
                spec.bands[0]
              );
              const ly = topY + landmark.start * h;
              const lh = Math.max(2.4, (landmark.end - landmark.start) * h);
              return (
                <rect
                  x={-16}
                  y={ly}
                  width={32}
                  height={lh}
                  fill="#0EA5E9"
                  opacity={0.45}
                >
                  <animate attributeName="opacity" values="0.2;0.65;0.2" dur="1.4s" repeatCount="indefinite" />
                </rect>
              );
            })()}
          </g>
        )}

        {/* Centromere constriction band */}
        <line
          x1={-armW * 0.9}
          y1={cenY}
          x2={armW * 0.9}
          y2={cenY}
          stroke={ghosted ? '#94A3B8' : '#0F172A'}
          strokeWidth={1.1}
          strokeOpacity={0.7}
        />
        <circle cx={0} cy={cenY} r={1.6} fill={ghosted ? '#CBD5E1' : '#0F172A'} />

        {/* Subtle der(9) / Ph callout accent outline */}
        {!ghosted && kind === 'der9' && (
          <rect
            x={-armW * 1.15}
            y={topY + 0.82 * h}
            width={armW * 2.3}
            height={Math.max(4, 0.16 * h)}
            rx={2}
            fill="none"
            stroke="#CA8A04"
            strokeWidth={1}
          />
        )}
        {!ghosted && kind === 'der22' && (
          <circle
            cx={0}
            cy={0}
            r={halfH + 4}
            fill="none"
            stroke="#E11D48"
            strokeWidth={0.9}
            strokeDasharray="2 2"
          />
        )}

        {/* Training-only p/q orientation hint */}
        {showMorphBadge && !ghosted && (
          <g transform={`rotate(${-orientation})`} pointerEvents="none">
            <text
              x={armW * 1.5 + 3}
              y={orientation === 0 ? topY + 6 : botY - 2}
              fontSize={7.2}
              fontWeight={800}
              fill={orientation === 0 ? '#0D9488' : '#DC2626'}
              fontFamily="ui-monospace, monospace"
            >
              p
            </text>
            <text
              x={armW * 1.5 + 3}
              y={orientation === 0 ? botY - 2 : topY + 6}
              fontSize={7.2}
              fontWeight={800}
              fill="#64748B"
              fontFamily="ui-monospace, monospace"
            >
              q
            </text>
          </g>
        )}
      </g>

      {showLabel && (
        <text
          x={0}
          y={halfH + 12}
          textAnchor="middle"
          fontSize={8.5}
          fontWeight={800}
          fill="#0F172A"
          fontFamily="ui-monospace, monospace"
        >
          {spec.displayLabel}
        </text>
      )}
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. CultureHarvestBenchSVG + HarvestDropperSVG                              */
/* -------------------------------------------------------------------------- */

export interface CultureBenchSVGProps {
  bloodTransferred: boolean;
  phaAdded: boolean;
  flaskInIncubator: boolean;
  cultureProgressPct: number;
  cultureComplete: boolean;
  isAr: boolean;
  drawnTubeColor: string;
  hideBloodTube?: boolean;
  hidePhaVial?: boolean;
  hideFlask?: boolean;
}

export const CultureFlaskSVG: React.FC<{
  x: number;
  y: number;
  bloodTransferred: boolean;
  phaAdded: boolean;
  cultureComplete: boolean;
  dragging?: boolean;
  tiltDeg?: number;
  style?: React.CSSProperties;
}> = ({ x, y, bloodTransferred, phaAdded, cultureComplete, dragging = false, tiltDeg = 0 }) => (
  <g
    data-testid="rpmi-flask"
    transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${tiltDeg}) scale(${dragging ? 1.06 : 1})`}
    style={getPhysicalDragStyle(dragging, bloodTransferred && phaAdded ? 'grab' : 'default')}
  >
    <path
      d="M -10 -34 L 10 -34 L 10 -12 L 28 18 L 28 48 Q 28 54 22 54 L -22 54 Q -28 54 -28 48 L -28 18 L -10 -12 Z"
      fill="#FFFFFF"
      fillOpacity="0.92"
      stroke="#334155"
      strokeWidth="2"
    />
    <path
      d="M -25 22 L 25 22 L 25 48 Q 25 51 21 51 L -21 51 Q -25 51 -25 48 Z"
      fill={bloodTransferred ? '#BE123C' : '#F43F5E'}
      opacity={bloodTransferred ? 0.85 : 0.45}
    />
    {phaAdded && (
      <g fill="#FDE047" opacity="0.9">
        <circle cx="-12" cy="34" r="2.2" />
        <circle cx="4" cy="40" r="2.5" />
        <circle cx="13" cy="31" r="2" />
        <circle cx="-4" cy="28" r="1.8" />
      </g>
    )}
    <rect x="-12" y="-42" width="24" height="10" rx="2.5" fill={cultureComplete ? '#10B981' : '#0284C7'} stroke="#0F172A" strokeWidth="1.2" />
    <rect x="-24" y="6" width="48" height="15" rx="3" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.9" />
    <text x="0" y="16.5" textAnchor="middle" fontSize="7.4" fontWeight="800" fill="#0F172A" fontFamily="ui-monospace, monospace">
      RPMI-1640
    </text>
    {bloodTransferred && (
      <text x="0" y="43" textAnchor="middle" fontSize="7" fontWeight="800" fill="#FFFFFF" fontFamily="ui-monospace, monospace">
        {phaAdded ? (cultureComplete ? '72h READY' : '+PHA') : '+BLOOD'}
      </text>
    )}
  </g>
);

export const CultureBloodTubeSVG: React.FC<{
  x: number;
  y: number;
  drawnTubeColor: string;
  isAr: boolean;
  dragging?: boolean;
  tiltDeg?: number;
}> = ({ x, y, drawnTubeColor, isAr, dragging = false, tiltDeg = 0 }) => (
  <g
    data-testid="culture-source-tube"
    transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${tiltDeg}) scale(${dragging ? 1.07 : 1})`}
    style={getPhysicalDragStyle(dragging, 'grab')}
  >
    <rect x="-13" y="-34" width="26" height="68" rx="10" fill="#FFFFFF" stroke="#334155" strokeWidth="1.8" />
    <rect x="-11" y="-12" width="22" height="44" rx="8" fill="#991B1B" />
    <rect x="-15" y="-46" width="30" height="14" rx="4" fill={drawnTubeColor} stroke="#0F172A" strokeWidth="1.3" />
    {!dragging && (
      <text x="0" y="48" textAnchor="middle" fontSize="8.2" fontWeight="800" fill="#0F172A" direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
        {isAr ? 'الدم المسحوب' : 'Whole Blood'}
      </text>
    )}
  </g>
);

export const CulturePhaVialSVG: React.FC<{
  x: number;
  y: number;
  phaAdded: boolean;
  isAr: boolean;
  dragging?: boolean;
  tiltDeg?: number;
}> = ({ x, y, phaAdded, isAr, dragging = false, tiltDeg = 0 }) => (
  <g
    data-testid="pha-vial"
    transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${tiltDeg}) scale(${dragging ? 1.07 : 1})`}
    opacity={phaAdded && !dragging ? 0.45 : 1}
    style={getPhysicalDragStyle(dragging, 'grab')}
  >
    <rect x="-13" y="-22" width="26" height="42" rx="5" fill="#FEF9C3" stroke="#CA8A04" strokeWidth="1.6" />
    <rect x="-10" y="-30" width="20" height="9" rx="2" fill="#CA8A04" stroke="#713F12" strokeWidth="1.1" />
    <text x="0" y="2" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#713F12" fontFamily="ui-monospace, monospace">
      PHA
    </text>
    {!dragging && (
      <text x="0" y="36" textAnchor="middle" fontSize="7.4" fontWeight="800" fill="#713F12" direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
        {isAr ? 'محفّز انقسام' : 'Mitogen'}
      </text>
    )}
  </g>
);

export const CultureBenchSVG: React.FC<CultureBenchSVGProps> = ({
  bloodTransferred,
  phaAdded,
  flaskInIncubator,
  cultureProgressPct,
  cultureComplete,
  isAr,
  drawnTubeColor,
  hideBloodTube = false,
  hidePhaVial = false,
  hideFlask = false,
}) => {
  const flaskX = flaskInIncubator ? 286 : 165;
  const flaskY = flaskInIncubator ? 168 : 226;

  return (
    <g>
      {/* Clean bench surface */}
      <rect x="10" y="292" width="380" height="44" rx="10" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="1.2" />
      <rect x="16" y="298" width="368" height="8" rx="4" fill="#F8FAFC" opacity="0.65" />

      {/* 37 °C CO2 Incubator cabinet on right */}
      <g data-testid="culture-incubator">
        <rect x="228" y="88" width="144" height="204" rx="14" fill="#F8FAFC" stroke="#475569" strokeWidth="2.2" />
        <rect x="242" y="102" width="116" height="28" rx="6" fill="#0F172A" />
        <text
          x="300"
          y="120"
          textAnchor="middle"
          fontSize="11.5"
          fontWeight="800"
          fill={cultureComplete ? '#34D399' : '#38BDF8'}
          fontFamily="ui-monospace, monospace"
          direction="ltr"
        >
          {flaskInIncubator
            ? `37.0°C · ${Math.round((cultureProgressPct / 100) * 72)}h / 72h`
            : '37.0°C · 5% CO₂'}
        </text>
        <rect
          x="244"
          y="142"
          width="112"
          height="118"
          rx="8"
          fill={flaskInIncubator ? '#FFFBEB' : '#EFF6FF'}
          stroke="#94A3B8"
          strokeWidth="1.4"
          strokeDasharray={flaskInIncubator ? undefined : '4 3'}
        />
        <line x1="250" y1="230" x2="350" y2="230" stroke="#64748B" strokeWidth="2.5" />
        <rect x="248" y="268" width="104" height="10" rx="5" fill="#CBD5E1" />
        <rect
          x="248"
          y="268"
          width={Math.max(0, (cultureProgressPct / 100) * 104)}
          height="10"
          rx="5"
          fill={cultureComplete ? '#10B981' : '#0284C7'}
        />
      </g>

      {/* RPMI-1640 Culture Flask or empty dashed slot */}
      {!hideFlask ? (
        <CultureFlaskSVG
          x={flaskX}
          y={flaskY}
          bloodTransferred={bloodTransferred}
          phaAdded={phaAdded}
          cultureComplete={cultureComplete}
        />
      ) : (
        <rect x={flaskX - 28} y={flaskY - 38} width="56" height="92" rx="10" fill="#F1F5F9" opacity="0.32" stroke="#64748B" strokeWidth="1.4" strokeDasharray="4 3" />
      )}

      {/* Drawn blood tube resting on left or empty dashed slot */}
      {!hideBloodTube ? (
        <CultureBloodTubeSVG x={56} y={232} drawnTubeColor={drawnTubeColor} isAr={isAr} />
      ) : (
        <rect x={41} y={188} width="30" height="80" rx="10" fill="#F1F5F9" opacity="0.32" stroke="#64748B" strokeWidth="1.4" strokeDasharray="4 3" />
      )}

      {/* PHA mitogen vial or empty dashed slot */}
      {!hidePhaVial ? (
        <CulturePhaVialSVG x={106} y={244} phaAdded={phaAdded} isAr={isAr} />
      ) : (
        <rect x={92} y={214} width="28" height="52" rx="6" fill="#F1F5F9" opacity="0.32" stroke="#64748B" strokeWidth="1.4" strokeDasharray="4 3" />
      )}
    </g>
  );
};

export interface HarvestDropperSVGProps {
  x: number;
  y: number;
  hasSuspension: boolean;
  isDragging?: boolean;
  tiltDeg?: number;
  showLabel?: boolean;
  isAr?: boolean;
}

export const HarvestDropperSVG: React.FC<HarvestDropperSVGProps> = ({
  x,
  y,
  hasSuspension,
  isDragging = false,
  tiltDeg = 0,
  showLabel = false,
  isAr = true,
}) => (
  <g
    transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${tiltDeg}) scale(${isDragging ? 1.07 : 1})`}
    style={getPhysicalDragStyle(isDragging, 'grab')}
  >
    {/* Generous invisible hitbox */}
    <rect x="-22" y="-38" width="44" height="68" rx="8" fill="transparent" />
    {/* Rubber bulb */}
    <rect x="-7" y="-34" width="14" height="18" rx="7" fill="#0F766E" stroke="#115E59" strokeWidth="1.3" />
    {/* Glass barrel */}
    <path d="M -5 -16 L 5 -16 L 2.2 14 L -2.2 14 Z" fill="#F8FAFC" stroke="#334155" strokeWidth="1.4" />
    {hasSuspension && (
      <path d="M -3.5 -2 L 3.5 -2 L 1.8 14 L -1.8 14 Z" fill="#CBD5E1" />
    )}
    {/* Hanging drop */}
    {hasSuspension && (
      <circle cx="0" cy="18" r="3" fill="#38BDF8" stroke="#0284C7" strokeWidth="0.9" />
    )}
    {/* Crisp label beneath resting green dropper so beginners recognize it */}
    {showLabel && !isDragging && (
      <g transform="translate(0, 32)" pointerEvents="none">
        <rect
          x="-32"
          y="-8.5"
          width="64"
          height="16.5"
          rx="8"
          fill="#FFFFFF"
          stroke="#99F6E4"
          strokeWidth="1"
        />
        <text
          x="0"
          y="3"
          textAnchor="middle"
          fontSize="8.8"
          fontWeight="700"
          fill="#0F172A"
          direction={isAr ? 'rtl' : 'ltr'}
          unicodeBidi="plaintext"
        >
          {isAr ? 'قطّارة الحصاد' : 'Dropper'}
        </text>
      </g>
    )}
  </g>
);

/* -------------------------------------------------------------------------- */
/* 2B. Authentic Dropper Reagent Bottles, Stain Jar, Glass Slide & Scope      */
/* -------------------------------------------------------------------------- */

export interface DropperReagentBottleSVGProps {
  x: number;
  y: number;
  label: string;
  subLabel?: string;
  capColor: string;
  liquidColor: string;
  tintColor?: string;
  variant?: 'dropper' | 'stain-jar';
  done?: boolean;
  highlight?: boolean;
  dragging?: boolean;
  tiltDeg?: number;
  isAr: boolean;
  testId?: string;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
}

export const DropperReagentBottleSVG: React.FC<DropperReagentBottleSVGProps> = ({
  x,
  y,
  label,
  subLabel,
  capColor,
  liquidColor,
  tintColor = '#F8FAFC',
  variant = 'dropper',
  done = false,
  highlight = false,
  dragging = false,
  tiltDeg = 0,
  isAr,
  testId,
  onPointerDown,
}) => {
  const isJar = variant === 'stain-jar';
  return (
    <g
      data-testid={testId}
      transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${tiltDeg}) scale(${dragging ? 1.07 : 1})`}
      opacity={done && !dragging ? 0.56 : 1}
      style={getPhysicalDragStyle(dragging, onPointerDown ? 'grab' : 'default')}
      onPointerDown={onPointerDown}
    >
      {/* Generous invisible hitbox */}
      <rect x="-26" y="-28" width="52" height="62" rx="10" fill="transparent" />

      {/* Next-step soft pulsing halo — ends cleanly at y=22 so caption below never overlaps */}
      {highlight && !done && !dragging && (
        <rect
          x={isJar ? -25 : -20}
          y={isJar ? -24 : -28}
          width={isJar ? 50 : 40}
          height={isJar ? 45 : 49.5}
          rx="10"
          fill="rgba(14,165,233,0.10)"
          stroke="#0284C7"
          strokeWidth="1.5"
          strokeDasharray="3 2"
          pointerEvents="none"
        />
      )}

      {isJar ? (
        /* Coplin-style G-Band staining jar */
        <g pointerEvents="none">
          {/* Lid rim */}
          <rect x="-17" y="-21" width="34" height="7" rx="2.5" fill={capColor} stroke="#0F172A" strokeWidth="1.2" />
          {/* Jar glass shoulders + body */}
          <path
            d="M -18 -14 L 18 -14 L 19 -9 L 19 15 Q 19 19 15 19 L -15 19 Q -19 19 -19 15 L -19 -9 Z"
            fill={tintColor}
            fillOpacity="0.95"
            stroke="#334155"
            strokeWidth="1.4"
          />
          {/* Stain liquid + meniscus */}
          <path
            d="M -17 -1 L 17 -1 L 17 14 Q 17 17 14 17 L -14 17 Q -17 17 -17 14 Z"
            fill={liquidColor}
            fillOpacity="0.9"
          />
          <ellipse cx="0" cy="-1" rx="17" ry="2.2" fill="#A78BFA" opacity="0.6" />
          {/* Faint slide peeking inside */}
          <rect x="-5" y="-12" width="10" height="24" rx="1.5" fill="#FFFFFF" fillOpacity="0.35" stroke="#DDD6FE" strokeWidth="0.7" />
          {/* Glass highlight */}
          <line x1="-13" y1="-10" x2="-13" y2="14" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.6" strokeLinecap="round" />
          {/* Label strip */}
          <rect x="-16" y="2" width="32" height="11" rx="2" fill="#FFFFFF" fillOpacity="0.94" stroke="#CBD5E1" strokeWidth="0.7" />
          <text
            x="0"
            y="10"
            textAnchor="middle"
            fontSize="6.1"
            fontWeight="900"
            fill="#1E1B4B"
            fontFamily="ui-monospace, monospace"
            direction="ltr"
          >
            {label}
          </text>
        </g>
      ) : (
        /* Authentic glass dropper reagent bottle */
        <g pointerEvents="none">
          {/* Rubber pipette bulb */}
          <rect x="-5.5" y="-27" width="11" height="9" rx="4.5" fill={capColor} stroke="#0F172A" strokeWidth="1" />
          {/* Ribbed screw collar */}
          <rect x="-8" y="-19" width="16" height="5.5" rx="2" fill="#1E293B" stroke="#0F172A" strokeWidth="0.9" />
          <line x1="-4.5" y1="-18" x2="-4.5" y2="-14.5" stroke="#64748B" strokeWidth="0.8" />
          <line x1="0" y1="-18" x2="0" y2="-14.5" stroke="#64748B" strokeWidth="0.8" />
          <line x1="4.5" y1="-18" x2="4.5" y2="-14.5" stroke="#64748B" strokeWidth="0.8" />
          {/* Bottle shoulders & cylindrical body */}
          <path
            d="M -6.5 -13.5 L 6.5 -13.5 L 13 -6.5 L 13 15.5 Q 13 19.5 9 19.5 L -9 19.5 Q -13 19.5 -13 15.5 L -13 -6.5 Z"
            fill={tintColor}
            fillOpacity="0.95"
            stroke="#334155"
            strokeWidth="1.4"
          />
          {/* Liquid fill + meniscus */}
          <path
            d="M -11.6 1 L 11.6 1 L 11.6 15 Q 11.6 18 8.6 18 L -8.6 18 Q -11.6 18 -11.6 15 Z"
            fill={liquidColor}
            fillOpacity="0.86"
          />
          <ellipse cx="0" cy="1" rx="11.6" ry="1.8" fill="#FFFFFF" opacity="0.45" />
          {/* Specular glass reflection */}
          <line x1="-9" y1="-4" x2="-9" y2="15" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.65" strokeLinecap="round" />
          {/* Wrap-around paper label */}
          <rect x="-12.5" y="1" width="25" height="12" rx="1.8" fill="#FFFFFF" fillOpacity="0.95" stroke="#CBD5E1" strokeWidth="0.7" />
          <text
            x="0"
            y="9.4"
            textAnchor="middle"
            fontSize="6.1"
            fontWeight="900"
            fill="#0F172A"
            fontFamily="ui-monospace, monospace"
            direction="ltr"
          >
            {label}
          </text>
        </g>
      )}

      {/* Done check badge */}
      {done && (
        <g transform="translate(13, -15)" pointerEvents="none">
          <circle cx="0" cy="0" r="6" fill="#10B981" stroke="#FFFFFF" strokeWidth="1.2" />
          <text x="0" y="2.8" textAnchor="middle" fontSize="7.4" fontWeight="900" fill="#FFFFFF">
            ✓
          </text>
        </g>
      )}

      {/* High-contrast caption below bottle with generous clearance from base & dashed halo */}
      {subLabel && (
        <text
          x="0"
          y={isJar ? 32.5 : 33.5}
          textAnchor="middle"
          fontSize="9.6"
          fontWeight="700"
          fill={done ? '#059669' : '#0F172A'}
          direction={isAr && /[\u0600-\u06FF]/.test(subLabel) ? 'rtl' : 'ltr'}
          unicodeBidi="isolate"
          pointerEvents="none"
        >
          {subLabel}
        </text>
      )}
    </g>
  );
};

export interface GlassMicroscopeSlideSVGProps {
  x: number;
  y: number;
  dropped?: boolean;
  stained?: boolean;
  oiled?: boolean;
  isAr: boolean;
  scale?: number;
  draggable?: boolean;
  dragging?: boolean;
  tiltDeg?: number;
  highlight?: boolean;
  showCaption?: boolean;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
}

export const GlassMicroscopeSlideSVG: React.FC<GlassMicroscopeSlideSVGProps> = ({
  x,
  y,
  dropped = false,
  stained = false,
  oiled = false,
  isAr,
  scale = 1,
  draggable = false,
  dragging = false,
  tiltDeg = 0,
  highlight = false,
  showCaption = true,
  onPointerDown,
}) => (
  <g
    transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${tiltDeg}) scale(${(dragging ? scale * 1.07 : scale).toFixed(3)})`}
    style={getPhysicalDragStyle(dragging, draggable ? 'grab' : 'default')}
    onPointerDown={draggable ? onPointerDown : undefined}
  >
    {/* Generous hitbox */}
    <rect x="-46" y="-20" width="92" height="40" rx="8" fill="transparent" />

    {highlight && !dragging && (
      <rect
        x="-43"
        y="-14"
        width="86"
        height="28"
        rx="6"
        fill="rgba(14,165,233,0.10)"
        stroke="#0284C7"
        strokeWidth="1.6"
        strokeDasharray="4 2"
        pointerEvents="none"
      />
    )}

    {/* Glass bevel shadow */}
    <rect x="-38" y="-9.5" width="78" height="22" rx="3" fill="#CBD5E1" opacity="0.45" pointerEvents="none" />

    {/* Translucent glass body */}
    <rect
      x="-39"
      y="-11"
      width="78"
      height="22"
      rx="2.5"
      fill={stained ? '#EDE9FE' : '#E0F2FE'}
      fillOpacity="0.88"
      stroke="#334155"
      strokeWidth="1.35"
      pointerEvents="none"
    />

    {/* Frosted writing end on left */}
    <rect
      x="-38.3"
      y="-10.3"
      width="20"
      height="20.6"
      rx="2"
      fill="#F8FAFC"
      stroke="#CBD5E1"
      strokeWidth="0.9"
      pointerEvents="none"
    />
    <line x1="-35" y1="-3.5" x2="-22" y2="-3.5" stroke="#94A3B8" strokeWidth="1" pointerEvents="none" />
    <line x1="-35" y1="1" x2="-24" y2="1" stroke="#94A3B8" strokeWidth="0.8" pointerEvents="none" />
    <text
      x="-28.5"
      y="7.6"
      textAnchor="middle"
      fontSize="4.6"
      fontWeight="900"
      fill="#475569"
      fontFamily="ui-monospace, monospace"
      direction="ltr"
      pointerEvents="none"
    >
      {stained ? 'G-B' : 'Pt'}
    </text>

    {/* Specular diagonal reflection */}
    <line x1="-12" y1="-9" x2="2" y2="9" stroke="#FFFFFF" strokeWidth="2" opacity="0.55" pointerEvents="none" />

    {/* Dropped cell suspension film */}
    {dropped && !stained && (
      <g opacity="0.8" pointerEvents="none">
        <ellipse cx="10" cy="0" rx="16" ry="6.5" fill="#7DD3FC" opacity="0.55" />
        <circle cx="4" cy="-2" r="1.4" fill="#0284C7" />
        <circle cx="14" cy="1.8" r="1.5" fill="#0284C7" />
        <circle cx="9" cy="2.5" r="1.1" fill="#0369A1" />
      </g>
    )}

    {/* Giemsa G-Band stained smear patch */}
    {stained && (
      <g pointerEvents="none">
        <ellipse cx="11" cy="0" rx="18" ry="7.2" fill="#8B5CF6" opacity="0.45" />
        <ellipse cx="12" cy="0" rx="12" ry="4.5" fill="#6D28D9" opacity="0.52" />
        <circle cx="7" cy="-1" r="1.1" fill="#312E81" />
        <circle cx="15" cy="1.5" r="1.1" fill="#312E81" />
      </g>
    )}

    {/* Immersion oil bead sheen */}
    {oiled && (
      <ellipse cx="11" cy="0" rx="5.5" ry="4" fill="#FEF08A" fillOpacity="0.82" stroke="#CA8A04" strokeWidth="0.9" pointerEvents="none" />
    )}

    {showCaption && (
      <text
        x="0"
        y="25.5"
        textAnchor="middle"
        fontSize="9.6"
        fontWeight="700"
        fill={stained ? '#5B21B6' : '#0F172A'}
        direction={isAr ? 'rtl' : 'ltr'}
        unicodeBidi="plaintext"
        pointerEvents="none"
      >
        {stained ? (
          isAr ? (
            <>
              {'شريحة '}
              <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">G-Band</tspan>
            </>
          ) : (
            'G-Band Slide'
          )
        ) : dropped ? (
          isAr ? 'شريحة مجفّفة' : 'Dropped Slide'
        ) : isAr ? (
          'شريحة مبردة'
        ) : (
          'Chilled Slide'
        )}
      </text>
    )}
  </g>
);

export interface CompoundMicroscopeSVGProps {
  x: number;
  y: number;
  slidePlaced: boolean;
  oilApplied: boolean;
  focusPct: number; // 0..100
  highlightZone?: 'stage' | 'oil' | 'focus' | null;
  isAr: boolean;
  onFocusPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
}

export const CompoundMicroscopeSVG: React.FC<CompoundMicroscopeSVGProps> = ({
  x,
  y,
  slidePlaced,
  oilApplied,
  focusPct,
  highlightZone = null,
  isAr,
  onFocusPointerDown,
}) => {
  const isFocused = slidePlaced && focusPct >= 80;
  const knobAngle = (focusPct / 100) * 180;
  const lampGlow = slidePlaced ? (isFocused ? 0.95 : 0.72) : 0.28;

  return (
    <g transform={`translate(${x}, ${y})`} data-testid="compound-microscope">
      {/* Subtle tabletop shadow */}
      <ellipse cx="0" cy="88" rx="58" ry="10" fill="#CBD5E1" opacity="0.55" pointerEvents="none" />

      {/* Heavy cast base */}
      <path
        d="M -52 72 L 46 72 Q 52 72 52 80 L 52 86 Q 52 90 46 90 L -50 90 Q -56 90 -56 84 L -56 78 Q -56 72 -52 72 Z"
        fill="#1E293B"
        stroke="#0F172A"
        strokeWidth="1.6"
        pointerEvents="none"
      />
      <rect x="-46" y="75" width="84" height="4" rx="2" fill="#334155" opacity="0.85" pointerEvents="none" />

      {/* Condenser lamp + light cone */}
      <ellipse cx="-16" cy="70" rx="14" ry="5" fill="#475569" stroke="#0F172A" strokeWidth="1" pointerEvents="none" />
      <ellipse cx="-16" cy="68" rx="8" ry="2.8" fill={slidePlaced ? '#BAE6FD' : '#64748B'} opacity={lampGlow} pointerEvents="none" />
      {slidePlaced && (
        <polygon
          points="-24,68 -8,68 -4,14 -28,14"
          fill="url(#scope-beam-grad)"
          opacity={oilApplied ? 0.6 : 0.42}
          pointerEvents="none"
        />
      )}
      <defs>
        <linearGradient id="scope-beam-grad" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#E0F2FE" stopOpacity="0.05" />
        </linearGradient>
      </defs>

      {/* Curved ergonomic C-arm */}
      <path
        d="M 16 72 C 42 52, 46 -22, 22 -64 L 8 -58 C 28 -22, 26 42, -2 72 Z"
        fill="#E2E8F0"
        stroke="#334155"
        strokeWidth="1.6"
        pointerEvents="none"
      />
      <path
        d="M 10 66 C 32 46, 36 -18, 15 -56"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        opacity="0.7"
        strokeLinecap="round"
        pointerEvents="none"
      />

      {/* Optical head block */}
      <path
        d="M -28 -70 L 22 -70 L 24 -52 L -26 -52 Z"
        fill="#F1F5F9"
        stroke="#334155"
        strokeWidth="1.6"
        pointerEvents="none"
      />

      {/* Inclined Eyepiece tube + ocular lens */}
      <g transform="translate(-14, -70) rotate(-26)" pointerEvents="none">
        <rect x="-7" y="-34" width="14" height="34" rx="2.5" fill="#1E293B" stroke="#0F172A" strokeWidth="1.3" />
        <rect x="-9" y="-42" width="18" height="10" rx="3" fill="#0F172A" stroke="#334155" strokeWidth="1" />
        <ellipse cx="0" cy="-42" rx="7" ry="2.2" fill={isFocused ? '#38BDF8' : '#1E293B'} opacity={isFocused ? 0.9 : 0.7} />
      </g>

      {/* Rotating nosepiece turret */}
      <path
        d="M -30 -52 L -2 -52 L -6 -41 L -26 -41 Z"
        fill="#334155"
        stroke="#0F172A"
        strokeWidth="1.3"
        pointerEvents="none"
      />

      {/* 3 Objectives: 10× (yellow), 40× (blue), 100× OIL (white/silver active vertical) */}
      {/* 10× left angled */}
      <g transform="translate(-26, -44) rotate(24)" pointerEvents="none">
        <rect x="-3.5" y="0" width="7" height="18" rx="1.5" fill="#CBD5E1" stroke="#334155" strokeWidth="1" />
        <rect x="-3.5" y="12" width="7" height="2.8" fill="#EAB308" />
      </g>
      {/* 40× right angled */}
      <g transform="translate(-6, -44) rotate(-24)" pointerEvents="none">
        <rect x="-3.5" y="0" width="7" height="20" rx="1.5" fill="#CBD5E1" stroke="#334155" strokeWidth="1" />
        <rect x="-3.5" y="13" width="7" height="2.8" fill="#0284C7" />
      </g>
      {/* 100× OIL center vertical active barrel */}
      <g transform="translate(-16, -41)" pointerEvents="none">
        <rect x="-4.5" y="0" width="9" height="27" rx="1.5" fill="#F8FAFC" stroke="#334155" strokeWidth="1.2" />
        <rect x="-4.5" y="17" width="9" height="3.2" fill="#0F172A" />
        <rect x="-4.5" y="20.2" width="9" height="2.8" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.6" />
        <rect x="-3" y="27" width="6" height="3" rx="0.8" fill="#1E293B" />
        {/* Hanging golden oil meniscus touching slide when applied */}
        {oilApplied && (
          <ellipse cx="0" cy="34" rx="4.5" ry="3.2" fill="#FDE047" stroke="#CA8A04" strokeWidth="0.8" opacity="0.92" />
        )}
      </g>

      {/* Mechanical stage + metal slide clips */}
      <g data-testid="microscope-stage-drop">
        <rect
          x="-52"
          y="8"
          width="74"
          height="7"
          rx="2"
          fill="#0F172A"
          stroke={highlightZone === 'stage' ? '#0284C7' : '#334155'}
          strokeWidth={highlightZone === 'stage' ? 2 : 1.2}
        />
        {/* Stage drop highlight halo */}
        {highlightZone === 'stage' && !slidePlaced && (
          <rect
            x="-56"
            y="-4"
            width="82"
            height="22"
            rx="6"
            fill="rgba(14,165,233,0.14)"
            stroke="#0284C7"
            strokeWidth="1.6"
            strokeDasharray="4 2"
            pointerEvents="none"
          />
        )}
        {/* Miniature stained slide clamped on stage once dropped */}
        {slidePlaced && (
          <g transform="translate(-15, 4)" pointerEvents="none">
            <rect x="-26" y="-2.5" width="52" height="6" rx="1.2" fill="#DDD6FE" stroke="#4C1D95" strokeWidth="0.9" />
            <ellipse cx="2" cy="0.5" rx="8" ry="2.2" fill="#7C3AED" opacity="0.7" />
            {oilApplied && <ellipse cx="0" cy="-2.2" rx="4" ry="2" fill="#FEF08A" stroke="#CA8A04" strokeWidth="0.7" />}
          </g>
        )}
        {/* Metal stage clips */}
        <path d="M -42 8 L -42 1 L -30 1 L -30 3.5" fill="none" stroke="#94A3B8" strokeWidth="1.6" strokeLinecap="round" pointerEvents="none" />
        <path d="M 10 8 L 10 1 L -2 1 L -2 3.5" fill="none" stroke="#94A3B8" strokeWidth="1.6" strokeLinecap="round" pointerEvents="none" />
      </g>

      {/* Oil drop target indicator when slide is on stage and oil not applied yet */}
      {slidePlaced && !oilApplied && highlightZone === 'oil' && (
        <ellipse
          cx="-16"
          cy="-4"
          rx="14"
          ry="10"
          fill="rgba(234,179,8,0.16)"
          stroke="#CA8A04"
          strokeWidth="1.5"
          strokeDasharray="3 2"
          pointerEvents="none"
        />
      )}

      {/* Draggable Coarse / Fine Focus Knob */}
      <g
        data-testid="microscope-focus-knob"
        transform="translate(26, 36)"
        style={{ cursor: slidePlaced ? 'ns-resize' : 'default' }}
        onPointerDown={slidePlaced ? onFocusPointerDown : undefined}
      >
        <rect x="-24" y="-24" width="48" height="48" rx="14" fill="transparent" />
        {highlightZone === 'focus' && slidePlaced && !isFocused && (
          <circle
            cx="0"
            cy="0"
            r="20"
            fill="rgba(14,165,233,0.14)"
            stroke="#0284C7"
            strokeWidth="1.6"
            strokeDasharray="3 2"
            pointerEvents="none"
          />
        )}
        <circle cx="0" cy="0" r="14" fill="#334155" stroke="#0F172A" strokeWidth="1.5" pointerEvents="none" />
        <g transform={`rotate(${knobAngle.toFixed(0)})`} pointerEvents="none">
          {[0, 45, 90, 135].map((a) => (
            <line key={a} x1="-11" y1="0" x2="11" y2="0" stroke="#64748B" strokeWidth="1.2" transform={`rotate(${a})`} />
          ))}
          <circle cx="0" cy="0" r="7.5" fill={isFocused ? '#10B981' : '#94A3B8'} stroke="#0F172A" strokeWidth="1.1" />
          <line x1="0" y1="-6.5" x2="0" y2="-2.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        </g>
        {/* Focus label shifted slightly right/below on a crisp white pill backdrop so it never cuts across the dark arm */}
        <g transform="translate(14, 29)" pointerEvents="none">
          <rect
            x="-31"
            y="-9"
            width="62"
            height="17.5"
            rx="8.75"
            fill="#FFFFFF"
            stroke={isFocused ? '#6EE7B7' : slidePlaced ? '#7DD3FC' : '#CBD5E1'}
            strokeWidth="1.1"
          />
          <text
            x="0"
            y="3"
            textAnchor="middle"
            fontSize="9.2"
            fontWeight="700"
            fill={isFocused ? '#059669' : slidePlaced ? '#0369A1' : '#0F172A'}
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="plaintext"
          >
            {isAr ? 'ضبط البؤرة' : 'Focus'}
          </text>
        </g>
      </g>

      {/* Objective active label pill cleanly below base */}
      <g transform="translate(-8, 104)" pointerEvents="none">
        <rect
          x="-54"
          y="-10"
          width="108"
          height="20"
          rx="10"
          fill={isFocused ? '#065F46' : slidePlaced ? '#0F172A' : '#E2E8F0'}
          stroke={isFocused ? '#059669' : slidePlaced ? '#334155' : '#CBD5E1'}
          strokeWidth="0.9"
        />
        <text
          x="0"
          y="3.4"
          textAnchor="middle"
          fontSize="9.4"
          fontWeight="700"
          fill={isFocused ? '#ECFDF5' : slidePlaced ? '#38BDF8' : '#0F172A'}
          direction={isAr ? 'rtl' : 'ltr'}
          unicodeBidi="plaintext"
        >
          {slidePlaced ? (
            isFocused ? (
              <tspan direction="ltr" fontFamily="ui-monospace, monospace">
                100× OIL · 100% ✓
              </tspan>
            ) : (
              <>
                {isAr ? 'التركيز: ' : 'Focus: '}
                <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">
                  {`${Math.round(focusPct)}%`}
                </tspan>
              </>
            )
          ) : isAr ? (
            'المجهر • فارغ'
          ) : (
            'Scope · Empty'
          )}
        </text>
      </g>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 2C. HarvestCauseEffectCard — Live Training-Only "Why?" Cell Preview        */
/* -------------------------------------------------------------------------- */

export type HarvestVisualPhase =
  | 'idle'
  | 'colcemid'
  | 'kcl'
  | 'fixative'
  | 'dropped-optimal'
  | 'dropped-low'
  | 'stained';

export interface HarvestCauseEffectCardProps {
  phase: HarvestVisualPhase;
  lang: Language;
}

const HARVEST_EXPLAIN: Record<HarvestVisualPhase, { ar: string; en: string; titleAr: string; titleEn: string }> = {
  idle: {
    titleAr: 'خلايا لمفاوية جاهزة للحصاد',
    titleEn: 'Lymphocytes Ready for Harvest',
    ar: 'ابدأ بإضافة Colcemid إلى أنبوب الحصاد لإيقاف الانقسام وتكديس الصبغيات.',
    en: 'Start by dragging Colcemid into the harvest tube to arrest dividing cells.',
  },
  colcemid: {
    titleAr: 'Colcemid • إيقاف الطور الاستوائي',
    titleEn: 'Colcemid · Metaphase Arrest',
    ar: 'يوقف الانقسام في الطور الاستوائي فتتكدّس الصبغيات.',
    en: 'Arrests cells in metaphase so chromosomes condense visibly.',
  },
  kcl: {
    titleAr: '0.075 M KCl • انتفاخ ناقص التوتر',
    titleEn: '0.075 M KCl · Hypotonic Swelling',
    ar: 'محلول ناقص التوتر ينفخ الخلية لتباعد الصبغيات.',
    en: 'Hypotonic swelling expands cells and separates chromosomes.',
  },
  fixative: {
    titleAr: "Carnoy's (3:1) • تثبيت الصبغيات",
    titleEn: "Carnoy's (3:1) · Fixation",
    ar: 'يثبّت الصبغيات ويحافظ على شكلها.',
    en: 'Fixes chromosome morphology and removes cytoplasmic debris.',
  },
  'dropped-optimal': {
    titleAr: 'إسقاط 40–60 cm • انفجار مثالي',
    titleEn: 'Drop at 40–60 cm · Clean Burst',
    ar: 'الإسقاط المرتفع يفجّر النواة فتنتشر الصبغيات منفردة.',
    en: 'High drop height bursts nuclei cleanly so chromosomes spread apart.',
  },
  'dropped-low': {
    titleAr: 'إسقاط < 25 cm • انتشار متداخل',
    titleEn: 'Drop < 25 cm · Overlapping',
    ar: 'الارتفاع المنخفض لا يفجّر النواة جيداً فتتداخل الصبغيات معاً.',
    en: 'Low drop height leaves nuclei cramped with overlapping chromosomes.',
  },
  stained: {
    titleAr: 'Trypsin + Giemsa • أشرطة G-Band',
    titleEn: 'Trypsin + Giemsa · G-Bands',
    ar: 'تلوين يُظهر أشرطة G-Band الداكنة والفاتحة لتمييز كل زوج.',
    en: 'Staining reveals unique dark/light G-band barcodes for pairing.',
  },
};

export const HarvestCauseEffectCard: React.FC<HarvestCauseEffectCardProps> = ({
  phase,
  lang,
}) => {
  const isAr = lang === 'ar';
  const copy = HARVEST_EXPLAIN[phase];
  const isWarn = phase === 'dropped-low';

  const toneClasses =
    phase === 'colcemid'
      ? 'bg-violet-50/90 border-violet-200'
      : phase === 'kcl'
      ? 'bg-sky-50/90 border-sky-200'
      : phase === 'fixative'
      ? 'bg-teal-50/90 border-teal-200'
      : phase === 'dropped-optimal'
      ? 'bg-emerald-50/90 border-emerald-200'
      : phase === 'dropped-low'
      ? 'bg-amber-50/95 border-amber-300'
      : phase === 'stained'
      ? 'bg-indigo-50/90 border-indigo-200'
      : 'bg-slate-50/95 border-slate-200';

  return (
    <div
      data-testid="harvest-cause-effect-card"
      className={`w-full max-w-[460px] shrink-0 rounded-2xl border px-3.5 py-2.5 flex items-center gap-3 shadow-sm transition-colors duration-200 ${toneClasses}`}
    >
      {/* Enlarged Live Animated Cell / Chromosome State Bubble (58×56 px, seated right in RTL) */}
      <svg
        viewBox="0 0 60 52"
        direction="ltr"
        className="w-[58px] h-[56px] shrink-0 rounded-xl bg-white border border-slate-200 shadow-2xs"
        style={{ direction: 'ltr' }}
      >
        {phase === 'idle' && (
          <g transform="translate(0, 4)">
            <circle cx="30" cy="22" r="15" fill="#FEE2E2" stroke="#E11D48" strokeWidth="1.5" />
            <circle cx="30" cy="22" r="7.5" fill="#9F1239" opacity="0.68" />
          </g>
        )}
        {phase === 'colcemid' && (
          <g transform="translate(0, 4)">
            <circle cx="30" cy="22" r="16" fill="#EDE9FE" stroke="#7C3AED" strokeWidth="1.6" />
            <line x1="20" y1="22" x2="40" y2="22" stroke="#7C3AED" strokeWidth="1.1" strokeDasharray="2 2" />
            <g transform="translate(24,22) rotate(12)"><rect x="-2" y="-7" width="4" height="14" rx="1.5" fill="#4C1D95" /></g>
            <g transform="translate(30,22) rotate(-8)"><rect x="-2" y="-8" width="4" height="16" rx="1.5" fill="#5B21B6" /></g>
            <g transform="translate(36,22) rotate(22)"><rect x="-2" y="-6" width="4" height="12" rx="1.5" fill="#4C1D95" /></g>
          </g>
        )}
        {phase === 'kcl' && (
          <g transform="translate(0, 4)">
            <circle cx="30" cy="22" r="20" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.6" strokeDasharray="3 2" />
            <g transform="translate(19,17) rotate(32)"><rect x="-1.6" y="-5" width="3.2" height="10" rx="1.2" fill="#0369A1" /></g>
            <g transform="translate(41,16) rotate(-40)"><rect x="-1.6" y="-5" width="3.2" height="10" rx="1.2" fill="#0369A1" /></g>
            <g transform="translate(29,30) rotate(72)"><rect x="-1.6" y="-5" width="3.2" height="10" rx="1.2" fill="#0284C7" /></g>
            <g transform="translate(32,12) rotate(-12)"><rect x="-1.6" y="-5" width="3.2" height="10" rx="1.2" fill="#0369A1" /></g>
          </g>
        )}
        {phase === 'fixative' && (
          <g transform="translate(0, 4)">
            <circle cx="30" cy="22" r="17" fill="#CCFBF1" stroke="#0F766E" strokeWidth="1.6" />
            <g transform="translate(22,18) rotate(20)"><rect x="-1.8" y="-5.5" width="3.6" height="11" rx="1.4" fill="#115E59" /></g>
            <g transform="translate(38,19) rotate(-25)"><rect x="-1.8" y="-5.5" width="3.6" height="11" rx="1.4" fill="#0F766E" /></g>
            <g transform="translate(30,29) rotate(60)"><rect x="-1.8" y="-5.5" width="3.6" height="11" rx="1.4" fill="#115E59" /></g>
          </g>
        )}
        {phase === 'dropped-optimal' && (
          <g transform="translate(0, 4)">
            <path d="M 10 22 A 20 16 0 0 1 20 8 M 42 8 A 20 16 0 0 1 50 24 M 44 35 A 20 16 0 0 1 16 35" fill="none" stroke="#16A34A" strokeWidth="1.4" strokeDasharray="3 2" />
            <g transform="translate(15,15) rotate(24)"><ChromosomeSVG kind="1" scale={0.23} /></g>
            <g transform="translate(42,14) rotate(-35)"><ChromosomeSVG kind="4" scale={0.23} /></g>
            <g transform="translate(30,22) rotate(12)"><ChromosomeSVG kind="9" scale={0.24} /></g>
            <g transform="translate(18,32) rotate(-65)"><ChromosomeSVG kind="13" scale={0.25} /></g>
            <g transform="translate(44,32) rotate(50)"><ChromosomeSVG kind="21" scale={0.29} /></g>
          </g>
        )}
        {phase === 'dropped-low' && (
          <g transform="translate(0, 4)">
            <circle cx="30" cy="22" r="15" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.5" />
            <g transform="translate(27,20) rotate(25)"><ChromosomeSVG kind="1" scale={0.23} /></g>
            <g transform="translate(33,22) rotate(-42)"><ChromosomeSVG kind="4" scale={0.23} /></g>
            <g transform="translate(29,25) rotate(72)"><ChromosomeSVG kind="9" scale={0.23} /></g>
            <g transform="translate(31,18) rotate(-14)"><ChromosomeSVG kind="13" scale={0.23} /></g>
          </g>
        )}
        {phase === 'stained' && (
          <g transform="translate(0, 4)">
            <g transform="translate(18,22) rotate(-6)"><ChromosomeSVG kind="1" scale={0.46} /></g>
            <g transform="translate(31,22) rotate(0)"><ChromosomeSVG kind="9" scale={0.52} /></g>
            <g transform="translate(44,24) rotate(6)"><ChromosomeSVG kind="21" scale={0.64} /></g>
          </g>
        )}
      </svg>

      <div className="min-w-0 flex-1 space-y-0.5">
        <div className={`text-[15px] sm:text-[16px] font-extrabold leading-snug ${isWarn ? 'text-amber-950' : 'text-slate-900'}`}>
          {renderChemBidi(isAr ? copy.titleAr : copy.titleEn, isAr, 'font-mono')}
        </div>
        <p className={`text-[13.5px] sm:text-[14px] font-medium leading-relaxed ${isWarn ? 'text-amber-900' : 'text-slate-700'}`}>
          {renderChemBidi(isAr ? copy.ar : copy.en, isAr, 'font-mono')}
        </p>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2D. Scene2ObservationCard — Prominent High-Contrast Teaching Card (390px)  */
/* -------------------------------------------------------------------------- */

export interface Scene2ObservationCardProps {
  caseId: string;
  mode: LabMode;
  lang: Language;
  initialPhase: HarvestVisualPhase;
  appliedPhases: readonly HarvestVisualPhase[];
}

const REAGENT_CHIP_LABELS: Record<HarvestVisualPhase, string> = {
  idle: 'Start',
  colcemid: 'Colcemid',
  kcl: 'KCl',
  fixative: "Carnoy's",
  'dropped-optimal': '40–60 cm',
  'dropped-low': '< 25 cm',
  stained: 'Giemsa',
};

const ReagentMiniIllustration: React.FC<{ phase: HarvestVisualPhase }> = ({ phase }) => (
  <svg
    viewBox="0 0 64 48"
    direction="ltr"
    className="w-[62px] h-[48px] shrink-0 rounded-lg bg-white border border-slate-200 shadow-2xs"
    style={{ direction: 'ltr' }}
  >
    {phase === 'idle' && (
      <g>
        <circle cx="32" cy="24" r="15" fill="#FEE2E2" stroke="#E11D48" strokeWidth="1.4" />
        <circle cx="32" cy="24" r="7.5" fill="#9F1239" opacity="0.65" />
      </g>
    )}
    {phase === 'colcemid' && (
      <g>
        <circle cx="32" cy="24" r="16" fill="#EDE9FE" stroke="#7C3AED" strokeWidth="1.5" />
        <line x1="21" y1="24" x2="43" y2="24" stroke="#7C3AED" strokeWidth="1" strokeDasharray="2 2" />
        <g transform="translate(25,24) rotate(12)"><rect x="-2.2" y="-7.5" width="4.4" height="15" rx="1.6" fill="#4C1D95" /></g>
        <g transform="translate(32,24) rotate(-8)"><rect x="-2.2" y="-8.5" width="4.4" height="17" rx="1.6" fill="#5B21B6" /></g>
        <g transform="translate(39,24) rotate(22)"><rect x="-2.2" y="-6.5" width="4.4" height="13" rx="1.6" fill="#4C1D95" /></g>
      </g>
    )}
    {phase === 'kcl' && (
      <g>
        <circle cx="32" cy="24" r="20" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.6" strokeDasharray="3 2" />
        <g transform="translate(20,18) rotate(32)"><rect x="-1.8" y="-5.5" width="3.6" height="11" rx="1.2" fill="#0369A1" /></g>
        <g transform="translate(44,17) rotate(-40)"><rect x="-1.8" y="-5.5" width="3.6" height="11" rx="1.2" fill="#0369A1" /></g>
        <g transform="translate(30,33) rotate(72)"><rect x="-1.8" y="-5.5" width="3.6" height="11" rx="1.2" fill="#0284C7" /></g>
        <g transform="translate(34,12) rotate(-12)"><rect x="-1.8" y="-5.5" width="3.6" height="11" rx="1.2" fill="#0369A1" /></g>
      </g>
    )}
    {phase === 'fixative' && (
      <g>
        <circle cx="32" cy="24" r="17" fill="#CCFBF1" stroke="#0F766E" strokeWidth="1.6" />
        <g transform="translate(23,20) rotate(20)"><rect x="-2" y="-6" width="4" height="12" rx="1.4" fill="#115E59" /></g>
        <g transform="translate(41,21) rotate(-25)"><rect x="-2" y="-6" width="4" height="12" rx="1.4" fill="#0F766E" /></g>
        <g transform="translate(32,32) rotate(60)"><rect x="-2" y="-6" width="4" height="12" rx="1.4" fill="#115E59" /></g>
      </g>
    )}
    {phase === 'dropped-optimal' && (
      <g>
        <path d="M 11 24 A 21 17 0 0 1 22 9 M 44 9 A 21 17 0 0 1 53 26 M 47 38 A 21 17 0 0 1 17 38" fill="none" stroke="#16A34A" strokeWidth="1.4" strokeDasharray="3 2" />
        <g transform="translate(16,16) rotate(24)"><ChromosomeSVG kind="1" scale={0.24} /></g>
        <g transform="translate(45,15) rotate(-35)"><ChromosomeSVG kind="4" scale={0.24} /></g>
        <g transform="translate(32,24) rotate(12)"><ChromosomeSVG kind="9" scale={0.25} /></g>
        <g transform="translate(19,35) rotate(-65)"><ChromosomeSVG kind="13" scale={0.26} /></g>
        <g transform="translate(47,35) rotate(50)"><ChromosomeSVG kind="21" scale={0.3} /></g>
      </g>
    )}
    {phase === 'dropped-low' && (
      <g>
        <circle cx="32" cy="24" r="15" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.5" />
        <g transform="translate(29,22) rotate(25)"><ChromosomeSVG kind="1" scale={0.24} /></g>
        <g transform="translate(35,24) rotate(-42)"><ChromosomeSVG kind="4" scale={0.24} /></g>
        <g transform="translate(31,28) rotate(72)"><ChromosomeSVG kind="9" scale={0.24} /></g>
        <g transform="translate(33,19) rotate(-14)"><ChromosomeSVG kind="13" scale={0.24} /></g>
      </g>
    )}
    {phase === 'stained' && (
      <g>
        <g transform="translate(18,24) rotate(-6)"><ChromosomeSVG kind="1" scale={0.48} /></g>
        <g transform="translate(33,24) rotate(0)"><ChromosomeSVG kind="9" scale={0.54} /></g>
        <g transform="translate(48,26) rotate(6)"><ChromosomeSVG kind="21" scale={0.66} /></g>
      </g>
    )}
  </svg>
);

export const Scene2ObservationCard: React.FC<Scene2ObservationCardProps> = ({
  caseId,
  mode,
  lang,
  initialPhase,
  appliedPhases,
}) => {
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<'notes' | 'reagents'>('notes');
  const [selectedPhase, setSelectedPhase] = useState<HarvestVisualPhase>(
    appliedPhases.includes('stained') ? 'stained' : initialPhase
  );

  // Exam Mode: strictly neutral non-spoiler microscope guidance!
  if (mode === 'exam') {
    return (
      <section
        data-testid="harvest-cause-effect-card"
        className="w-full shrink-0 rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1 shadow-2xs"
      >
        <h3 className="text-[14px] font-bold text-slate-900">
          {isAr ? 'ماذا نلاحظ تحت المجهر؟' : 'What to observe under the microscope?'}
        </h3>
        <p className="text-[13px] leading-relaxed font-medium text-slate-800">
          {isAr
            ? 'اضبط العدسة الزيتية والتركيز البؤري وافحص الانتشار وسجّل مؤشر الانقسام ثم انتقل لترتيب الصبغيات.'
            : 'Switch to the oil-immersion lens, sharpen the focus, inspect the spread and mitotic index, then proceed to chromosome sorting.'}
        </p>
      </section>
    );
  }

  const copy = HARVEST_EXPLAIN[selectedPhase];
  const uniquePhases = Array.from(new Set(appliedPhases.length ? appliedPhases : [selectedPhase]));

  return (
    <section
      data-testid="harvest-cause-effect-card"
      className="w-full shrink-0 rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2 shadow-2xs"
    >
      {/* Header + Switcher Pills */}
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[14px] font-bold text-slate-900 leading-tight">
          {isAr ? 'ماذا نلاحظ تحت المجهر؟' : 'What do we observe?'}
        </h3>
        <div className="flex items-center gap-1 shrink-0" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'notes'}
            onClick={() => setTab('notes')}
            className={`h-7 px-2.5 rounded-lg text-[12px] font-bold border cursor-pointer whitespace-nowrap transition-colors ${
              tab === 'notes'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
          >
            {isAr ? 'ملاحظات الانتشار' : 'Spread Notes'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'reagents'}
            onClick={() => setTab('reagents')}
            className={`h-7 px-2.5 rounded-lg text-[12px] font-bold border cursor-pointer whitespace-nowrap transition-colors ${
              tab === 'reagents'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
          >
            {isAr ? 'تأثير الكواشف' : 'Reagents'}
          </button>
        </div>
      </div>

      {/* Tab Content */}
      {tab === 'notes' ? (
        caseId === 'cml-hbsag' ? (
          <div className="space-y-1.5 text-[13px] leading-relaxed text-slate-800">
            <div className="flex items-start gap-2">
              <span className="mt-1.5 w-3 h-3 rounded-xs bg-amber-300 border border-amber-600 shrink-0" aria-hidden />
              <span>
                {isAr ? (
                  <>
                    {'القطعة المتبادلة على الصبغي 9 '}
                    <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-bold font-mono text-slate-900">
                      (der(9))
                    </span>
                  </>
                ) : (
                  <>
                    {'Translocated distal segment on chromosome 9 '}
                    <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-bold font-mono text-slate-900">
                      (der(9))
                    </span>
                  </>
                )}
              </span>
            </div>
            <div className="flex items-start gap-2">
              <span className="mt-1.5 w-3 h-3 rounded-full border-2 border-dashed border-rose-600 shrink-0" aria-hidden />
              <span>
                {isAr ? (
                  <>
                    {'صبغي فيلادلفيا القصير '}
                    <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-bold font-mono text-slate-900">
                      der(22)
                    </span>
                    {' الناتج عن التبادل '}
                    <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-bold font-mono text-slate-900">
                      t(9;22)
                    </span>
                  </>
                ) : (
                  <>
                    {'Shortened Philadelphia chromosome '}
                    <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-bold font-mono text-slate-900">
                      der(22)
                    </span>
                    {' from reciprocal '}
                    <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-bold font-mono text-slate-900">
                      t(9;22)
                    </span>
                  </>
                )}
              </span>
            </div>
          </div>
        ) : caseId === 'down-tsh' ? (
          <div className="space-y-1.5 text-[13px] leading-relaxed text-slate-800">
            <div className="flex items-start gap-2">
              <span className="mt-1.5 w-3 h-3 rounded-full border-2 border-dashed border-teal-600 shrink-0" aria-hidden />
              <span>
                {isAr ? (
                  <>
                    {'نسخة إضافية من الصبغي 21 (تثلّث الصبغي 21 — '}
                    <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-bold font-mono text-slate-900">
                      47, XX, +21
                    </span>
                    {').'}
                  </>
                ) : (
                  <>
                    {'Extra copy of chromosome 21 (Trisomy 21 — '}
                    <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-bold font-mono text-slate-900">
                      47, XX, +21
                    </span>
                    {').'}
                  </>
                )}
              </span>
            </div>
          </div>
        ) : (
          <p className="text-[13px] leading-relaxed text-slate-800">
            {isAr ? (
              <>
                {'صبغيات سليمة واضحة بأشرطة '}
                <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-bold font-mono">
                  G-Band
                </span>
                {' دون تبادل أو زيادة عددية ('}
                <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-bold font-mono">
                  46, XY
                </span>
                {').'}
              </>
            ) : (
              <>
                {'Normal intact '}
                <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-bold font-mono">
                  G-Band
                </span>
                {' spread with no translocation or aneuploidy ('}
                <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-bold font-mono">
                  46, XY
                </span>
                {').'}
              </>
            )}
          </p>
        )
      ) : (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {uniquePhases.map((ph) => (
              <button
                key={ph}
                type="button"
                onClick={() => setSelectedPhase(ph)}
                className={`h-7 px-2.5 rounded-full text-[12px] font-bold border cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedPhase === ph
                    ? 'bg-violet-700 text-white border-violet-700'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                  {REAGENT_CHIP_LABELS[ph]}
                </span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2.5">
            <ReagentMiniIllustration phase={selectedPhase} />
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="text-[13px] font-bold text-slate-900 leading-tight">
                {selectedPhase === 'stained' ? (
                  <>
                    <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-mono">
                      Trypsin + Giemsa
                    </span>
                    {' · '}
                    <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-mono">
                      G-Band
                    </span>
                  </>
                ) : (
                  renderChemBidi(isAr ? copy.titleAr : copy.titleEn, isAr, 'font-mono')
                )}
              </div>
              <p className="text-[13px] leading-relaxed text-slate-800">
                {selectedPhase === 'stained' ? (
                  isAr ? (
                    <>
                      {'تلوين يُظهر أشرطة '}
                      <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-semibold font-mono">
                        G-Band
                      </span>
                      {' الداكنة والفاتحة لتمييز كل زوج صبغي بدقة.'}
                    </>
                  ) : (
                    'Reveals dark and light G-Band barcodes to accurately distinguish every chromosome pair.'
                  )
                ) : (
                  renderChemBidi(isAr ? copy.ar : copy.en, isAr, 'font-mono')
                )}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. MetaphaseMicroscopeSVG — 1000× oil optical viewport (empty until stage) */
/* -------------------------------------------------------------------------- */

export interface MetaphaseMicroscopeSVGProps {
  quality: MetaphaseQualityReport;
  caseId: string;
  x?: number;
  y?: number;
  radius?: number;
  isAr: boolean;
  hasSlide?: boolean;
  focusPct?: number;
  oilApplied?: boolean;
}

export const MetaphaseMicroscopeSVG: React.FC<MetaphaseMicroscopeSVGProps> = ({
  quality,
  caseId,
  x = 200,
  y = 148,
  radius = 86,
  isAr,
  hasSlide = true,
  focusPct = 100,
  oilApplied = true,
}) => {
  const spreadCoords: Array<{ cx: number; cy: number; rot: number; kind: ChromosomeKind }> = [
    { cx: -32, cy: -28, rot: 22, kind: '1' },
    { cx: 18, cy: -36, rot: -48, kind: '2' },
    { cx: -50, cy: 12, rot: 74, kind: '3' },
    { cx: 44, cy: -4, rot: 128, kind: '4' },
    { cx: -10, cy: 6, rot: -15, kind: caseId === 'cml-hbsag' ? 'der9' : '9' },
    { cx: 22, cy: 36, rot: 55, kind: '11' },
    { cx: -34, cy: 42, rot: -72, kind: '13' },
    { cx: 4, cy: -52, rot: 110, kind: '16' },
    { cx: -8, cy: 52, rot: 18, kind: '21' },
    { cx: 48, cy: 26, rot: -32, kind: caseId === 'cml-hbsag' ? 'der22' : '22' },
    { cx: -52, cy: -20, rot: 145, kind: 'X' },
    { cx: 8, cy: -8, rot: -115, kind: caseId === 'down-tsh' ? '21' : 'Y' },
  ];

  const isFocused = hasSlide && focusPct >= 80;
  const blurPx = !hasSlide
    ? 0
    : focusPct >= 95
    ? oilApplied
      ? 0
      : 0.6
    : Math.max(0.5, ((100 - focusPct) / 100) * 6.5);
  const scaleFactor = radius / 86;

  return (
    <g transform={`translate(${x}, ${y})`} data-testid="metaphase-microscope">
      {/* Top optical label badge placed CLEANLY ABOVE the ocular bezel (zero rim clipping!) */}
      <g transform={`translate(0, ${-radius - 24})`}>
        <rect x="-76" y="-9.5" width="152" height="19" rx="9.5" fill="#0F172A" stroke="#334155" strokeWidth="1" />
        <text
          x="0"
          y="3.5"
          textAnchor="middle"
          fontSize="8.6"
          fontWeight="800"
          fill={isFocused ? '#38BDF8' : '#CBD5E1'}
          direction={hasSlide && isFocused ? 'ltr' : isAr ? 'rtl' : 'ltr'}
          unicodeBidi="plaintext"
        >
          {!hasSlide ? (
            isAr ? 'العدسة • ضع الشريحة' : 'Lens · Insert Slide'
          ) : !isFocused ? (
            <>
              <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">1000× OIL</tspan>
              {' · '}
              <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">
                {`${Math.round(focusPct)}%`}
              </tspan>
            </>
          ) : (
            <tspan direction="ltr" fontFamily="ui-monospace, monospace">
              {`1000× OIL • MI ${quality.mitoticIndexPct.toFixed(1)}%`}
            </tspan>
          )}
        </text>
      </g>

      {/* Dark brass/slate ocular bezel */}
      <circle cx="0" cy="0" r={radius + 10} fill="#1E293B" stroke="#0F172A" strokeWidth="3" />
      <circle
        cx="0"
        cy="0"
        r={radius}
        fill={
          !hasSlide
            ? '#0B1120'
            : quality.status === 'clean'
            ? '#F8FAFC'
            : quality.status === 'faint-no-giemsa'
            ? '#F1F5F9'
            : '#E2E8F0'
        }
        stroke="#475569"
        strokeWidth="2"
      />

      {/* Empty dark standby state — NO premature chromosomes or MI! */}
      {!hasSlide ? (
        <g pointerEvents="none">
          <circle cx="0" cy="0" r={radius * 0.6} fill="none" stroke="#334155" strokeWidth="1" strokeDasharray="4 4" />
          <line x1={-radius + 18} y1="0" x2={radius - 18} y2="0" stroke="#334155" strokeWidth="0.7" opacity="0.5" />
          <line x1="0" y1={-radius + 18} x2="0" y2={radius - 18} stroke="#334155" strokeWidth="0.7" opacity="0.5" />
          <text
            x="0"
            y="4"
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="800"
            fill="#94A3B8"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="plaintext"
          >
            {isAr ? 'الشريحة غير موضوعة' : 'No slide on stage'}
          </text>
        </g>
      ) : (
        <g>
          {/* Hairline optical reticle */}
          <line x1={-radius + 8} y1="0" x2={radius - 8} y2="0" stroke="#94A3B8" strokeWidth="0.6" strokeDasharray="3 4" opacity="0.45" />
          <line x1="0" y1={-radius + 8} x2="0" y2={radius - 8} stroke="#94A3B8" strokeWidth="0.6" strokeDasharray="3 4" opacity="0.45" />

          {/* Optical spread with real live focus blur */}
          <g style={{ filter: blurPx > 0 ? `blur(${blurPx.toFixed(1)}px)` : undefined, transition: 'filter 180ms ease-out' }}>
            {quality.status === 'no-metaphases-wrong-tube' && (
              <g>
                {[
                  [-36, -24],
                  [24, -30],
                  [-14, 18],
                  [38, 22],
                  [0, -4],
                  [-40, 32],
                ].map(([nx, ny], i) => (
                  <circle key={i} cx={nx * scaleFactor} cy={ny * scaleFactor} r={10.5 * scaleFactor} fill="#334155" stroke="#0F172A" strokeWidth="1.2" opacity="0.82" />
                ))}
                <text
                  x="0"
                  y={radius - 20}
                  textAnchor="middle"
                  fontSize="9"
                  fontWeight="800"
                  fill="#DC2626"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="plaintext"
                >
                  {isAr ? 'نوى ساكنة فقط (0 أطوار)' : 'Non-dividing nuclei (0)'}
                </text>
              </g>
            )}

            {quality.status === 'tangled-no-colcemid-kcl' && (
              <g opacity="0.9" transform={`scale(${scaleFactor.toFixed(2)})`}>
                <path
                  d="M -22 -14 C -40 8, 20 34, 28 -10 C 36 -38, -28 -32, -8 12 C 12 42, -38 22, 18 4 C 34 -4, -18 -26, 8 -20"
                  fill="none"
                  stroke="#1E293B"
                  strokeWidth="7"
                  strokeLinecap="round"
                  opacity="0.72"
                />
                <path
                  d="M -16 12 C 18 -22, 32 24, -6 24 C -36 16, 12 -32, 22 0"
                  fill="none"
                  stroke="#334155"
                  strokeWidth="5"
                  strokeLinecap="round"
                  opacity="0.78"
                />
              </g>
            )}

            {quality.status === 'overlapping-low-drop' && (
              <g>
                {spreadCoords.map((s, idx) => (
                  <g key={idx} transform={`translate(${(s.cx * 0.36 * scaleFactor).toFixed(1)}, ${(s.cy * 0.36 * scaleFactor).toFixed(1)}) rotate(${s.rot})`}>
                    <ChromosomeSVG kind={s.kind} scale={0.48 * scaleFactor} opacity={0.84} />
                  </g>
                ))}
              </g>
            )}

            {quality.status === 'faint-no-giemsa' && (
              <g>
                {spreadCoords.map((s, idx) => (
                  <g key={idx} transform={`translate(${(s.cx * scaleFactor).toFixed(1)}, ${(s.cy * scaleFactor).toFixed(1)}) rotate(${s.rot})`}>
                    <ChromosomeSVG kind={s.kind} scale={0.48 * scaleFactor} ghosted opacity={0.55} />
                  </g>
                ))}
              </g>
            )}

            {quality.status === 'clean' && (
              <g>
                {spreadCoords.map((s, idx) => (
                  <g key={idx} transform={`translate(${(s.cx * scaleFactor).toFixed(1)}, ${(s.cy * scaleFactor).toFixed(1)}) rotate(${s.rot})`}>
                    <ChromosomeSVG kind={s.kind} scale={0.5 * scaleFactor} />
                  </g>
                ))}
              </g>
            )}
          </g>

          {/* Subtle oil/focus prompt inside viewfinder when blurred */}
          {!isFocused && (
            <g transform={`translate(0, ${radius - 26})`} pointerEvents="none">
              <rect x="-56" y="-9" width="112" height="18" rx="9" fill="rgba(15,23,42,0.82)" />
              <text
                x="0"
                y="3.5"
                textAnchor="middle"
                fontSize="8"
                fontWeight="800"
                fill="#FDE047"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="plaintext"
              >
                {isAr ? 'أدر مقبض البؤرة للتوضيح' : 'Drag focus knob to sharpen'}
              </text>
            </g>
          )}
        </g>
      )}
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 3B. Scene 3 Training-Only "How to Pair Chromosomes" Coach Helpers          */
/* -------------------------------------------------------------------------- */

export const DENVER_GROUP_RULES: Record<KaryotypeGroupId, { ar: string; en: string }> = {
  A: {
    ar: 'المجموعة A (1–3): الأطول — 1 و3 وسطي، 2 تحت وسطي',
    en: 'Group A (1–3): Longest — 1 & 3 metacentric, 2 submetacentric',
  },
  B: {
    ar: 'المجموعة B (4–5): طويلة وتحت وسطية بذراع p قصير نسبياً',
    en: 'Group B (4–5): Large submetacentric with short p-arm',
  },
  C1: {
    ar: 'المجموعة C1 (6–9): متوسطة تحت وسطية — لاحظ شريط 9 الداكن بالذراع q',
    en: 'Group C1 (6–9): Medium submetacentric — look for dark band on 9q',
  },
  C2: {
    ar: 'المجموعة C2 (10–12): متوسطة تحت وسطية — قارن الطول والأشرطة الوسطى',
    en: 'Group C2 (10–12): Medium submetacentric — compare length & mid-bands',
  },
  D: {
    ar: 'المجموعة D (13–15): متوسطة وطرفية السنترومير مع سواتل علوية',
    en: 'Group D (13–15): Medium acrocentric with upper satellites',
  },
  E: {
    ar: 'المجموعة E (16–18): قصيرة — 16 وسطي، 17 و18 تحت وسطي',
    en: 'Group E (16–18): Short — 16 metacentric, 17 & 18 submetacentric',
  },
  F: {
    ar: 'المجموعة F (19–20): قصيرة جداً ووسطية السنترومير (متناظرة)',
    en: 'Group F (19–20): Very short metacentric (symmetric arms)',
  },
  G: {
    ar: 'المجموعة G (21–22 + Y): الأقصر، طرفية بسواتل (Y بلا سواتل)',
    en: 'Group G (21–22 + Y): Shortest, acrocentric with satellites (Y has none)',
  },
};

export const MORPHOLOGY_LABELS: Record<KaryotypeMorphology, { ar: string; en: string }> = {
  metacentric: { ar: 'وسطي', en: 'Metacentric' },
  submetacentric: { ar: 'تحت وسطي', en: 'Submetacentric' },
  acrocentric: { ar: 'طرفي', en: 'Acrocentric' },
};

export const CHROMOSOME_PAIR_HINTS: Record<ChromosomeKind, { ar: string; en: string }> = {
  '1': { ar: 'الأطول إطلاقاً بذراعين متساويين تقريباً → زوج 1', en: 'Longest chromosome with near-equal arms → pair 1' },
  '2': { ar: 'طويل جداً لكن السنترومير مائل قليلاً للأعلى → زوج 2', en: 'Very long with slightly high centromere → pair 2' },
  '3': { ar: 'ثالث الأطول ووسطي بشريط داكن في الذراع p → زوج 3', en: 'Third longest, metacentric with dark p-band → pair 3' },
  '4': { ar: 'أطول قليلاً من 5 وبشريط داكن عريض قريب من الوسط → زوج 4', en: 'Slightly taller than 5 with wide mid-band → pair 4' },
  '5': { ar: 'أقصر قليلاً من 4 مع شريطين واضحين بالذراع q → زوج 5', en: 'Slightly shorter than 4 with dual q-bands → pair 5' },
  '6': { ar: 'الأطول في المجموعة C1 بشريط داكن سفلي → زوج 6', en: 'Tallest in C1 with heavy distal q-band → pair 6' },
  '7': { ar: 'وسط المجموعة C1 بشريطين عريضين متقاربين → زوج 7', en: 'Mid-C1 with two prominent dark q-bands → pair 7' },
  '8': { ar: 'تحت وسطي أقصر من 7 بثلاثة أشرطة متدرجة → زوج 8', en: 'Submetacentric shorter than 7, stepped bands → pair 8' },
  '9': { ar: 'شريط داكن عريض ومميّز أعلى الذراع q → زوج 9', en: 'Signature broad dark band on upper q-arm → pair 9' },
  der9: { ar: 'متطاول بطرف أصفر فاتح من 22q (انتقال) → زوج 9', en: 'Elongated with pale 22q distal graft → pair 9' },
  '10': { ar: 'الأطول في C2 بشريطين واضحين متباعدين → زوج 10', en: 'Longest in C2 with two spaced dark bands → pair 10' },
  '11': { ar: 'شريط داكن سميك بالمنتصف وسنترومير أقل ارتفاعاً → زوج 11', en: 'Thick dark mid-band, lower centromere → pair 11' },
  '12': { ar: 'الأقصر في C2 مع ذراع p قصيرة واضحة → زوج 12', en: 'Shortest in C2 with distinctly short p-arm → pair 12' },
  '13': { ar: 'الأطول في المجموعة D مع سواتل وشريطين كثيفين → زوج 13', en: 'Tallest in D with satellites & twin dark bands → pair 13' },
  '14': { ar: 'وسط المجموعة D بشريطين واضحين وسواتل → زوج 14', en: 'Mid-D with two balanced q-bands & satellites → pair 14' },
  '15': { ar: 'الأقصر في D بثلاثة أشرطة أدق وسواتل → زوج 15', en: 'Shortest in D with three finer q-bands → pair 15' },
  '16': { ar: 'وسطي السنترومير بشريط داكن سميك وسطه → زوج 16', en: 'Metacentric with thick central dark band → pair 16' },
  '17': { ar: 'تحت وسطي أقصر من 16 وشريطه السفلي داكن → زوج 17', en: 'Submetacentric with darker distal q-band → pair 17' },
  '18': { ar: 'الأقصر في E بشريطين عريضين شديدي الدكانة → زوج 18', en: 'Shortest in E with two heavy dark q-bands → pair 18' },
  '19': { ar: 'وسطي صغير وباهت الأشرطة نسبياً → زوج 19', en: 'Small metacentric with relatively pale bands → pair 19' },
  '20': { ar: 'وسطي صغير بشريطين داكنين أوضح من 19 → زوج 20', en: 'Small metacentric with darker dual bands → pair 20' },
  '21': { ar: 'الأقصر مع سواتل وشريط داكن قريب من المنتصف → زوج 21', en: 'Shortest satellited with thick mid q-band → pair 21' },
  '22': { ar: 'أطول قليلاً من 21 مع سواتل وشريطين متساويين → زوج 22', en: 'Slightly taller than 21 with two q-bands → pair 22' },
  der22: { ar: 'قصير جداً ومبتور الذراع q → صبغي فيلادلفيا der(22)', en: 'Very short, truncated q-arm → Philadelphia der(22)' },
  X: { ar: 'كبير وتحت وسطي يماثل المجموعة C ← خانة X / Y', en: 'Large submetacentric resembling Group C → X / Y slot' },
  Y: { ar: 'قصير طرفي بلا سواتل وذراع q داكن جداً ← خانة X / Y', en: 'Short acrocentric, NO satellites, very dark q → X / Y slot' },
};

/* -------------------------------------------------------------------------- */
/* 3C. Exam-Safe Labels + "محقق الصبغيات" Detective Match Helpers & Card      */
/* -------------------------------------------------------------------------- */

/**
 * Exam Mode MUST NEVER reveal total chromosome count (e.g. 47) or per-group denominator (e.g. G+Sex 0/7).
 */
export function getExamSafeCountLabel(
  placed: number,
  total: number,
  mode: LabMode,
  isAr: boolean
): string {
  if (mode === 'exam') {
    return isAr ? `مرتّب: ${placed}` : `Sorted: ${placed}`;
  }
  return `${placed}/${total}`;
}

export function getExamSafeGroupTabLabel(
  placed: number,
  total: number,
  mode: LabMode
): string {
  if (mode === 'exam') {
    return `(${placed})`;
  }
  return `${placed}/${total}`;
}

const PAIR_DEFAULT_KIND_MAP: Record<string, ChromosomeKind> = {
  '1': '1', '2': '2', '3': '3',
  '4': '4', '5': '5',
  '6': '6', '7': '7', '8': '8', '9': '9',
  '10': '10', '11': '11', '12': '12',
  '13': '13', '14': '14', '15': '15',
  '16': '16', '17': '17', '18': '18',
  '19': '19', '20': '20',
  '21': '21', '22': '22',
  Sex: 'X',
};

export interface DetectiveClueData {
  kind: ChromosomeKind;
  expectedPairKey: string;
  morphLabel: string;
  morphology: KaryotypeMorphology;
  pRatioPct: number;
  qRatioPct: number;
  hasSatellites: boolean;
  inverted: boolean;
  isTranslocation: boolean;
  iscnRuleText: string;
  bandClue: string;
}

/**
 * Pure helper powering the Training-Mode Detective Match Card.
 * Strictly returns null in Exam Mode so zero morphological or diagnostic clues leak.
 */
export function buildDetectiveClue(
  item: KaryotypeSpecimenItem | null,
  mode: LabMode,
  isAr: boolean
): DetectiveClueData | null {
  if (mode === 'exam' || !item) return null;

  const spec = CHROMOSOME_SPECS[item.kind];
  const pRatioPct = Math.max(12, Math.min(50, Math.round(spec.centromereRatio * 100)));
  const qRatioPct = 100 - pRatioPct;
  const baseMorph = MORPHOLOGY_LABELS[spec.morphology][isAr ? 'ar' : 'en'];
  const morphLabel = spec.satellites
    ? isAr
      ? `${baseMorph} + سواتل`
      : `${baseMorph} + sat.`
    : baseMorph;

  const inverted = item.currentOrientation === 180;
  const isTranslocation = item.kind === 'der9' || item.kind === 'der22';

  let bandClue = CHROMOSOME_PAIR_HINTS[item.kind][isAr ? 'ar' : 'en'];
  if (isAr) {
    if (item.kind === '1') bandClue = 'أطول صبغي + ذراعان شبه متساويين + حزمة قاتمة بارزة قرب القسيم';
    else if (item.kind === '2') bandClue = 'طويل أيضاً لكن القسيم أقرب للأعلى (ذراع p أقصر بوضوح من q)';
    else if (item.kind === '21') bandClue = 'صغير جداً بذراع p دقيق مع سواتل — افحص عدد النسخ في المجموعة G!';
    else if (item.kind === 'der9') bandClue = 'شريط أصفر مُضاف طرفياً على q (انتقال متبادل من الصبغي 22)';
    else if (item.kind === 'der22') bandClue = 'صبغي فيلادلفيا (Ph): قصير ومبتور الذراع q بسبب انتقال t(9;22)';
  }

  return {
    kind: item.kind,
    expectedPairKey: item.expectedPairKey,
    morphLabel,
    morphology: spec.morphology,
    pRatioPct,
    qRatioPct,
    hasSatellites: Boolean(spec.satellites),
    inverted,
    isTranslocation,
    iscnRuleText: isAr
      ? 'مقلوب! حسب قاعدة ISCN نضع الذراع القصير p دائماً للأعلى والذراع الطويل q للأسفل — انقر لتدويره 180°.'
      : 'Inverted! ISCN places the short p-arm UP and long q-arm DOWN — tap to flip 180°.',
    bandClue,
  };
}

/**
 * Generates a warm, educational comparative explanation when a learner drops into the wrong slot.
 */
export function buildMismatchExplanation(
  item: KaryotypeSpecimenItem,
  attemptedPairKey: string,
  isAr: boolean
): string {
  const actualSpec = CHROMOSOME_SPECS[item.kind];
  const targetKind: ChromosomeKind =
    PAIR_DEFAULT_KIND_MAP[attemptedPairKey] ?? (attemptedPairKey === 'Sex' ? 'X' : item.kind);
  const targetSpec = CHROMOSOME_SPECS[targetKind];
  const actualMorph = MORPHOLOGY_LABELS[actualSpec.morphology][isAr ? 'ar' : 'en'];
  const targetMorph = MORPHOLOGY_LABELS[targetSpec.morphology][isAr ? 'ar' : 'en'];
  const pairLbl = attemptedPairKey === 'Sex' ? 'X / Y' : attemptedPairKey;

  if (!isAr) {
    if (actualSpec.morphology !== targetSpec.morphology) {
      return `Not pair ${pairLbl}: this piece is ${actualMorph} (p:q ratio), whereas pair ${pairLbl} is ${targetMorph}.`;
    }
    if (actualSpec.heightPx > targetSpec.heightPx + 4) {
      return `Not pair ${pairLbl}: this chromosome is noticeably longer than pair ${pairLbl}. Compare against the ruler & bands.`;
    }
    if (actualSpec.heightPx + 4 < targetSpec.heightPx) {
      return `Not pair ${pairLbl}: this chromosome is shorter than pair ${pairLbl}. Check the ghost silhouette!`;
    }
    return `Close, but not pair ${pairLbl}: check the G-band barcode stripes carefully.`;
  }

  if (actualSpec.morphology !== targetSpec.morphology) {
    if (actualSpec.morphology === 'metacentric' && targetSpec.morphology === 'submetacentric') {
      return `ليس الزوج ${pairLbl}: لاحظ أن ذراعَي هذا الصبغي شبه متساويين (${actualMorph})، بينما الزوج ${pairLbl} يملك ذراعاً قصيراً p واضح القِصر (${targetMorph}).`;
    }
    return `ليس الزوج ${pairLbl}: هذا الصبغي ${actualMorph}، بينما الزوج ${pairLbl} ${targetMorph}. طابق موضع القسيم المركزي أولاً!`;
  }
  if (actualSpec.heightPx > targetSpec.heightPx + 4) {
    return `ليس الزوج ${pairLbl}: هذا الصبغي أطول من القالب الظلي للزوج ${pairLbl}. قارنه بالمسطرة الجانبية!`;
  }
  if (actualSpec.heightPx + 4 < targetSpec.heightPx) {
    return `ليس الزوج ${pairLbl}: هذا الصبغي أقصر من الزوج ${pairLbl}. افحص الطول وموقع الأشرطة القاتمة!`;
  }
  return `قريب جداً! لكنه ليس الزوج ${pairLbl}: طابق باركود الأشرطة القاتمة والفاتحة مع القالب.`;
}

/**
 * Concise 1-line "Aha!" proof message shown after a correct placement in Training Mode.
 */
export function buildMatchSuccessProof(
  item: KaryotypeSpecimenItem,
  justFlippedRight: boolean,
  isAr: boolean
): string {
  const lbl = item.expectedPairKey === 'Sex' ? 'X / Y' : item.expectedPairKey;
  if (justFlippedRight) {
    return isAr
      ? `أحسنت! الذراع القصير p الآن للأعلى وفق ISCN — وتطابق مع الزوج ${lbl}.`
      : `Nice! Short p-arm is upright per ISCN and matches pair ${lbl}.`;
  }
  if (isAr) {
    if (item.kind === '1') return 'ممتاز! تطابق الزوج 1 — الأطول إطلاقاً بذراعين متساويين تقريباً.';
    if (item.kind === '2') return 'ممتاز! تطابق الزوج 2 — طويل بذراع p أقصر من q.';
    if (item.kind === '21') return 'ممتاز! تطابق الزوج 21 — صغير طرفي بسواتل في المجموعة G.';
    if (item.kind === 'der22') return 'اكتشاف عبقري! هذا صبغي فيلادلفيا der(22) المبتور في CML.';
    if (item.kind === 'der9') return 'اكتشاف رائع! هذا der(9) الحامل للشريط المنقول من 22q.';
    return `ممتاز! تطابق الزوج ${lbl} (${MORPHOLOGY_LABELS[CHROMOSOME_SPECS[item.kind].morphology].ar}).`;
  }
  return `Spot on! Matched pair ${lbl} (${MORPHOLOGY_LABELS[CHROMOSOME_SPECS[item.kind].morphology].en}).`;
}

/** Soft translucent ISCN ghost silhouette placed inside EMPTY slots in Training Mode ONLY. */
export const GhostIdeogramSlotSVG: React.FC<{
  kind: ChromosomeKind;
  x: number;
  y: number;
  scale?: number;
  pulse?: boolean;
}> = ({ kind, x, y, scale = 0.9, pulse = false }) => {
  const spec = CHROMOSOME_SPECS[kind];
  const h = spec.heightPx;
  const halfH = h / 2;
  const cenY = -halfH + h * spec.centromereRatio;
  const armW = h >= 50 ? 6.2 : h >= 36 ? 5.6 : 5.1;
  const halfSpan = armW * 0.62;
  const topY = -halfH;
  const botY = halfH;

  const leftPath = [
    `M ${(-halfSpan).toFixed(2)} ${topY.toFixed(2)}`,
    `C ${(-halfSpan - armW * 0.5).toFixed(2)} ${(topY + 2).toFixed(2)}, ${(-halfSpan - armW * 0.5).toFixed(2)} ${(cenY - 3).toFixed(2)}, ${(-1.1).toFixed(2)} ${cenY.toFixed(2)}`,
    `C ${(-halfSpan - armW * 0.5).toFixed(2)} ${(cenY + 3).toFixed(2)}, ${(-halfSpan - armW * 0.5).toFixed(2)} ${(botY - 2).toFixed(2)}, ${(-halfSpan).toFixed(2)} ${botY.toFixed(2)}`,
    `C ${(-halfSpan + armW * 0.4).toFixed(2)} ${(botY - 2).toFixed(2)}, ${(-0.5).toFixed(2)} ${(cenY + 2).toFixed(2)}, ${(-0.4).toFixed(2)} ${cenY.toFixed(2)}`,
    `C ${(-0.5).toFixed(2)} ${(cenY - 2).toFixed(2)}, ${(-halfSpan + armW * 0.4).toFixed(2)} ${(topY + 2).toFixed(2)}, ${(-halfSpan).toFixed(2)} ${topY.toFixed(2)}`,
    'Z',
  ].join(' ');
  const rightPath = [
    `M ${halfSpan.toFixed(2)} ${topY.toFixed(2)}`,
    `C ${(halfSpan + armW * 0.5).toFixed(2)} ${(topY + 2).toFixed(2)}, ${(halfSpan + armW * 0.5).toFixed(2)} ${(cenY - 3).toFixed(2)}, ${(1.1).toFixed(2)} ${cenY.toFixed(2)}`,
    `C ${(halfSpan + armW * 0.5).toFixed(2)} ${(cenY + 3).toFixed(2)}, ${(halfSpan + armW * 0.5).toFixed(2)} ${(botY - 2).toFixed(2)}, ${halfSpan.toFixed(2)} ${botY.toFixed(2)}`,
    `C ${(halfSpan - armW * 0.4).toFixed(2)} ${(botY - 2).toFixed(2)}, ${(0.5).toFixed(2)} ${(cenY + 2).toFixed(2)}, ${(0.4).toFixed(2)} ${cenY.toFixed(2)}`,
    `C ${(0.5).toFixed(2)} ${(cenY - 2).toFixed(2)}, ${(halfSpan - armW * 0.4).toFixed(2)} ${(topY + 2).toFixed(2)}, ${halfSpan.toFixed(2)} ${topY.toFixed(2)}`,
    'Z',
  ].join(' ');

  const landmarkBands = [...spec.bands].sort((a, b) => b.density - a.density).slice(0, 2);
  const clipId = `ghost-slot-${kind}`;

  return (
    <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${scale})`} pointerEvents="none" opacity={pulse ? 0.92 : 0.44}>
      <defs>
        <clipPath id={clipId}>
          <path d={leftPath} />
          <path d={rightPath} />
        </clipPath>
      </defs>
      {pulse && (
        <ellipse
          cx={0}
          cy={0}
          rx={armW * 2.1}
          ry={halfH + 6}
          fill="rgba(14,165,233,0.18)"
          stroke="#0284C7"
          strokeWidth={1.3}
          strokeDasharray="3 2"
        >
          <animate attributeName="opacity" values="0.35;0.95;0.35" dur="1.1s" repeatCount="indefinite" />
        </ellipse>
      )}
      {spec.satellites && (
        <g stroke="#94A3B8" strokeWidth="0.9" fill="#94A3B8">
          <circle cx={-halfSpan * 0.95} cy={topY - 4.2} r="1.2" />
          <circle cx={halfSpan * 0.95} cy={topY - 4.2} r="1.2" />
        </g>
      )}
      <path d={leftPath} fill={pulse ? '#E0F2FE' : '#E2E8F0'} stroke={pulse ? '#0284C7' : '#94A3B8'} strokeWidth="1" strokeDasharray="2 1.5" />
      <path d={rightPath} fill={pulse ? '#E0F2FE' : '#E2E8F0'} stroke={pulse ? '#0284C7' : '#94A3B8'} strokeWidth="1" strokeDasharray="2 1.5" />
      <g clipPath={`url(#${clipId})`}>
        {landmarkBands.map((b, i) => (
          <rect
            key={i}
            x={-14}
            y={topY + b.start * h}
            width={28}
            height={Math.max(2.2, (b.end - b.start) * h)}
            fill={pulse ? '#0369A1' : '#64748B'}
            opacity={pulse ? 0.55 : 0.42}
          />
        ))}
      </g>
      {/* Subtle centromere notch line */}
      <line x1={-armW * 1.1} y1={cenY} x2={armW * 1.1} y2={cenY} stroke={pulse ? '#0284C7' : '#64748B'} strokeWidth="1" strokeDasharray="1.5 1.5" />
    </g>
  );
};

/* Kept exported for backwards compatibility with any external import */
export const KaryotypeQuickKeyBar: React.FC<{ isAr: boolean }> = () => null;
export const ChromosomeComparisonStrip: React.FC<{
  item: KaryotypeSpecimenItem | null;
  isAr: boolean;
}> = ({ item, isAr }) => (
  <DetectiveMatchCard
    mode="training"
    item={item}
    isAr={isAr}
    showBlueprints={true}
    onToggleBlueprints={() => {}}
    matchStreak={0}
    feedback={null}
  />
);

export interface DetectiveMatchCardProps {
  mode: LabMode;
  item: KaryotypeSpecimenItem | null;
  isAr: boolean;
  showBlueprints: boolean;
  onToggleBlueprints: () => void;
  matchStreak: number;
  feedback: { tone: 'ok' | 'warn'; text: string } | null;
  totalPlaced?: number;
  totalChromosomes?: number;
}

/**
 * Prominent full-width "محقق الصبغيات" Detective Match Card seated directly ABOVE the karyogram slot box.
 * Strictly returns null in Exam Mode so zero morphological or diagnostic hints are exposed.
 */
export const DetectiveMatchCard: React.FC<DetectiveMatchCardProps> = ({
  mode,
  item,
  isAr,
  showBlueprints,
  onToggleBlueprints,
  matchStreak,
  feedback,
  totalPlaced = 0,
  totalChromosomes = 46,
}) => {
  if (mode === 'exam') return null;

  const clue = buildDetectiveClue(item, mode, isAr);

  return (
    <section
      data-testid="karyo-detective-card"
      className="w-full max-w-xl shrink-0 px-1.5"
    >
      <div
        className={`rounded-2xl border px-3.5 py-2.5 space-y-2 transition-colors ${
          feedback?.tone === 'ok'
            ? 'bg-emerald-50/90 border-emerald-300'
            : feedback?.tone === 'warn'
            ? 'bg-amber-50/95 border-amber-300'
            : clue?.inverted
            ? 'bg-amber-50/90 border-amber-300'
            : 'bg-slate-50 border-slate-200'
        }`}
      >
        {/* Top Title Row + Streak + Blueprints Toggle */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 min-w-0">
            <Sparkles className="w-4 h-4 text-teal-600 shrink-0" aria-hidden="true" />
            <h2 className="text-[14px] sm:text-[15px] font-black text-slate-900 leading-tight truncate">
              {clue
                ? isAr
                  ? `محقق الصبغيات · ${clue.morphLabel}`
                  : `Chromosome Detective · ${clue.morphLabel}`
                : isAr
                ? 'محقق الصبغيات'
                : 'Chromosome Detective'}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {matchStreak > 0 && (
              <span
                data-testid="karyo-streak-badge"
                className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[12px] font-black text-amber-950"
              >
                {isAr ? `سلسلة: ${matchStreak} ★` : `Streak: ${matchStreak} ★`}
              </span>
            )}
            <button
              type="button"
              data-testid="karyo-toggle-blueprints"
              onClick={onToggleBlueprints}
              className={`h-7 px-2.5 rounded-full border text-[12px] font-extrabold cursor-pointer transition-colors whitespace-nowrap ${
                showBlueprints
                  ? 'bg-sky-600 border-sky-600 text-white'
                  : 'bg-white border-slate-300 text-slate-700 hover:border-sky-400'
              }`}
            >
              {showBlueprints
                ? isAr
                  ? 'إظهار القوالب'
                  : 'Blueprints ON'
                : isAr
                ? 'تحدّي ذاتي'
                : 'Self-Test'}
            </button>
          </div>
        </div>

        {/* Instant "Aha!" or Comparative Feedback Strip */}
        {feedback && (
          <div
            data-testid="karyo-detective-feedback"
            role="status"
            className={`rounded-xl border px-3 py-1.5 text-[13px] font-extrabold leading-snug ${
              feedback.tone === 'ok'
                ? 'bg-emerald-100/90 border-emerald-300 text-emerald-950'
                : 'bg-amber-100/90 border-amber-400 text-amber-950'
            }`}
          >
            {renderChemBidi(feedback.text, isAr, 'font-mono')}
          </div>
        )}

        {/* Active Selected Chromosome Clues */}
        {clue ? (
          <div className="space-y-1.5">
            {/* 1. Mini p : q Visual Arm-Ratio Bar */}
            <div className="flex items-center gap-2">
              <div className="text-[12px] font-extrabold text-slate-700 shrink-0">
                <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-mono">p : q</span>
              </div>
              <div className="flex-1 h-3 rounded-full overflow-hidden flex border border-slate-300 bg-white" dir="ltr">
                <div
                  className="bg-teal-500 h-full transition-all"
                  style={{ width: `${clue.pRatioPct}%` }}
                  title={`p-arm ${clue.pRatioPct}%`}
                />
                <div className="w-[2px] bg-slate-900 shrink-0" />
                <div
                  className="bg-indigo-500 h-full transition-all"
                  style={{ width: `${clue.qRatioPct}%` }}
                  title={`q-arm ${clue.qRatioPct}%`}
                />
              </div>
              <span className="text-[12px] font-black text-slate-800 shrink-0">
                <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-mono">
                  {clue.pRatioPct}:{clue.qRatioPct}
                </span>
              </span>
            </div>

            {/* 2. ISCN Orientation Rule Nudge when Inverted */}
            {clue.inverted && (
              <div
                data-testid="karyo-inverted-nudge"
                className="rounded-xl bg-amber-100 border border-amber-300 px-2.5 py-1.5 flex items-start gap-1.5 text-[13px] font-extrabold text-amber-950 leading-snug"
              >
                <RotateCw className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{renderChemBidi(clue.iscnRuleText, isAr, 'font-mono')}</span>
              </div>
            )}

            {/* 3. Signature Band Clue */}
            <p
              data-testid="karyo-band-clue"
              className={`text-[13px] font-bold leading-snug ${
                clue.isTranslocation ? 'text-amber-900' : 'text-slate-800'
              }`}
            >
              <strong>{isAr ? 'بصمة الأشرطة: ' : 'Band clue: '}</strong>
              {renderChemBidi(clue.bandClue, isAr, 'font-mono')}
            </p>
          </div>
        ) : (
          /* Default Idle 3-Icon Visual Formula Bar (always visible, never collapsed!) */
          <div className="space-y-1.5">
            <div className="grid grid-cols-3 gap-1.5 text-center">
              <div className="rounded-xl bg-white border border-slate-200 px-1.5 py-1.5">
                <div className="text-[12px] font-black text-slate-900">
                  {isAr ? '1. الطول' : '1. Length'}
                </div>
                <div className="text-[12px] font-bold text-slate-600 leading-tight">
                  {isAr ? 'الأطول ← الأقصر' : 'Long → Short'}
                </div>
              </div>
              <div className="rounded-xl bg-white border border-slate-200 px-1.5 py-1.5">
                <div className="text-[12px] font-black text-slate-900">
                  {isAr ? (
                    <>
                      {'2. القسيم ('}
                      <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-mono">p:q</span>
                      {')'}
                    </>
                  ) : (
                    '2. Centromere'
                  )}
                </div>
                <div className="text-[12px] font-bold text-slate-600 leading-tight">
                  {isAr ? 'وسطي / طرفي' : 'Meta / Acro'}
                </div>
              </div>
              <div className="rounded-xl bg-white border border-slate-200 px-1.5 py-1.5">
                <div className="text-[12px] font-black text-slate-900">
                  {isAr ? '3. الأشرطة' : '3. G-Bands'}
                </div>
                <div className="text-[12px] font-bold text-slate-600 leading-tight">
                  {isAr ? 'طابق الباركود' : 'Match stripes'}
                </div>
              </div>
            </div>
            {totalChromosomes === 47 && (
              <p className="text-[12px] font-bold text-indigo-800 text-center">
                {isAr ? (
                  <>
                    {'ملاحظة تشخيصية: عدّ جميع الصبغيات ('}
                    <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-mono">{totalPlaced}/{totalChromosomes}</span>
                    {') — وجود 47 صبغياً يعني تثلثاً!'}
                  </>
                ) : (
                  `Diagnostic clue: count all chromosomes (${totalPlaced}/${totalChromosomes}) — 47 indicates trisomy!`
                )}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. KaryogramBoardSVG — 8-group interactive full 46/47 board + 1.8× loupe   */
/* -------------------------------------------------------------------------- */

export interface KaryogramDragState {
  itemId: string;
  x: number;
  y: number;
  startedFromSlot: string | null;
}

export interface SlotHitTarget {
  slotId: string;
  pairKey: string;
  cx: number;
  cy: number;
}

export function computeKaryogramSlots(
  group: KaryotypeGroupId,
  mode: LabMode,
  items: KaryotypeSpecimenItem[]
): SlotHitTarget[] {
  const groupSpec = KARYOTYPE_GROUPS.find((g) => g.id === group) ?? KARYOTYPE_GROUPS[0];
  const pairCount = groupSpec.pairs.length;
  const targets: SlotHitTarget[] = [];

  // Show 3rd slot on pair 21 gently in Training when case has +21, OR always allow subtle + slot in G+Sex so Exam never spoils Trisomy 21
  const hasPlacedThird21 = items.some((i) => i.placedSlotId === 'pair-21-2');
  const hasThree21 = items.filter((i) => i.kind === '21').length === 3;
  const showThird21 =
    group === 'G' && ((mode === 'training' && hasThree21) || hasPlacedThird21 || mode === 'exam');

  const boxW = pairCount === 4 ? 92 : pairCount === 3 ? 124 : 178;
  const totalW = boxW * pairCount + (pairCount - 1) * 8;
  const startX = (420 - totalW) / 2;

  groupSpec.pairs.forEach((pairKey, pIdx) => {
    const slotIds = getPairSlotIds(pairKey, pairKey === '21' && showThird21);
    const cellX = startX + pIdx * (boxW + 8);
    const count = slotIds.length;
    const innerPad = 14;
    const usableW = boxW - innerPad * 2;
    const stepX = count > 1 ? usableW / (count - 1) : 0;

    slotIds.forEach((slotId, sIdx) => {
      const cx = count === 1 ? cellX + boxW / 2 : cellX + innerPad + sIdx * stepX;
      const cy = mode === 'training' ? 159 : 148;
      targets.push({ slotId, pairKey, cx, cy });
    });
  });

  return targets;
}

export function computeTrayPositions(
  groupItems: KaryotypeSpecimenItem[]
): Array<{ item: KaryotypeSpecimenItem; x: number; y: number }> {
  const unplaced = groupItems.filter((i) => i.placedSlotId === null);
  const cols = unplaced.length <= 4 ? unplaced.length : Math.min(5, Math.ceil(unplaced.length / 2));
  const rows = Math.ceil(unplaced.length / Math.max(1, cols));
  const out: Array<{ item: KaryotypeSpecimenItem; x: number; y: number }> = [];

  unplaced.forEach((item, idx) => {
    const r = Math.floor(idx / Math.max(1, cols));
    const c = idx % Math.max(1, cols);
    const itemsInRow = r === rows - 1 ? unplaced.length - r * cols : cols;
    const spacing = itemsInRow <= 2 ? 120 : itemsInRow <= 4 ? 86 : 70;
    const rowStartX = 210 - ((itemsInRow - 1) * spacing) / 2;
    const x = rowStartX + c * spacing;
    const y = rows === 1 ? 336 : r === 0 ? 302 : 386;
    out.push({ item, x, y });
  });

  return out;
}

export interface KaryogramBoardSVGProps {
  state: ClinicalKaryotypingState;
  isAr: boolean;
  drag: KaryogramDragState | null;
  selectedItemId: string | null;
  showBlueprints?: boolean;
  totalPlaced?: number;
  onSelectGroup: (group: KaryotypeGroupId) => void;
  onItemPointerDown: (
    e: React.PointerEvent<SVGGElement>,
    item: KaryotypeSpecimenItem,
    originX: number,
    originY: number
  ) => void;
}

export const KaryogramBoardSVG: React.FC<KaryogramBoardSVGProps> = ({
  state,
  isAr,
  drag,
  selectedItemId,
  showBlueprints = true,
  totalPlaced = 0,
  onSelectGroup,
  onItemPointerDown,
}) => {
  const groupSpec = KARYOTYPE_GROUPS.find((g) => g.id === state.activeGroup) ?? KARYOTYPE_GROUPS[0];
  const groupItems = getGroupChromosomes(state, state.activeGroup);
  const slots = computeKaryogramSlots(state.activeGroup, state.mode, state.items);
  const trayPositions = computeTrayPositions(groupItems);

  const pairCount = groupSpec.pairs.length;
  const boxW = pairCount === 4 ? 92 : pairCount === 3 ? 124 : 178;
  const totalW = boxW * pairCount + (pairCount - 1) * 8;
  const startX = (420 - totalW) / 2;

  const draggedItem = drag ? state.items.find((i) => i.id === drag.itemId) ?? null : null;
  const activeItem = draggedItem ?? (selectedItemId ? state.items.find((i) => i.id === selectedItemId) ?? null : null);

  const placedMap = new Map<string, KaryotypeSpecimenItem>();
  for (const item of state.items) {
    if (item.placedSlotId) placedMap.set(item.placedSlotId, item);
  }
  const showTrainingCoach = state.mode === 'training';
  const showFlipLabels = showTrainingCoach && totalPlaced < 2;
  const firstUpsideDownId = showFlipLabels
    ? trayPositions.find((p) => p.item.currentOrientation === 180)?.item.id ?? null
    : null;
  const boxTopY = showTrainingCoach ? 90 : 78;
  const groupRule = DENVER_GROUP_RULES[state.activeGroup][isAr ? 'ar' : 'en'];

  // Compute gentle horizontal centromere datum Y for reference in Training Mode
  const datumCy = showTrainingCoach ? 159 : 148;

  return (
    <g>
      {/* Background workspace card (tightened — NO duplicate bottom tab strip!) */}
      <rect x="4" y="4" width="412" height="430" rx="14" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.4" />

      {/* SINGLE Crisp Top Group Selector Bar (2 rows × 4 for comfortable 390px tap targets) */}
      {KARYOTYPE_GROUPS.map((grp, idx) => {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        const tw = 96;
        const th = 26;
        const tx = 14 + col * 99;
        const ty = 12 + row * 30;
        const active = grp.id === state.activeGroup;
        const prog = getGroupProgress(state, grp.id);
        // CRITICAL: Never leak true totals (e.g. G+Sex 0/7) in Exam Mode!
        const badgeText = getExamSafeGroupTabLabel(prog.placed, prog.total, state.mode);
        const complete = state.mode === 'training' && prog.placed === prog.total && prog.total > 0;

        return (
          <g
            key={grp.id}
            data-testid={`karyo-tab-${grp.id}`}
            transform={`translate(${tx}, ${ty})`}
            style={{ cursor: 'pointer' }}
            onClick={() => onSelectGroup(grp.id)}
          >
            <rect
              x="0"
              y="0"
              width={tw}
              height={th}
              rx="7"
              fill={active ? '#0F172A' : complete ? '#ECFDF5' : '#F8FAFC'}
              stroke={active ? '#0F172A' : complete ? '#10B981' : '#CBD5E1'}
              strokeWidth="1.2"
            />
            <text
              x="8"
              y="16.5"
              fontSize="9"
              fontWeight="800"
              fill={active ? '#FFFFFF' : '#0F172A'}
              fontFamily="ui-monospace, monospace"
              direction="ltr"
            >
              {grp.label}
            </text>
            <text
              x={tw - 7}
              y="16.5"
              textAnchor="end"
              fontSize="8.2"
              fontWeight="800"
              fill={active ? '#38BDF8' : complete ? '#059669' : '#64748B'}
              fontFamily="ui-monospace, monospace"
              direction="ltr"
            >
              {badgeText}
            </text>
          </g>
        );
      })}

      {/* Training-ONLY concise group rule strip */}
      {showTrainingCoach && (
        <g data-testid="karyo-active-group-rule" transform="translate(14, 70)">
          <rect x="0" y="0" width="392" height="17" rx="5" fill="#EEF2FF" stroke="#C7D2FE" strokeWidth="1" />
          <text
            x="196"
            y="11.5"
            textAnchor="middle"
            fontSize="7.8"
            fontWeight="800"
            fill="#312E81"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="plaintext"
          >
            {groupRule}
          </text>
        </g>
      )}

      {/* Training-ONLY Left-Edge Mini Size Ruler */}
      {showTrainingCoach && (
        <g transform={`translate(7, ${boxTopY + 26})`} pointerEvents="none" opacity={0.75}>
          <line x1="2" y1="0" x2="2" y2="76" stroke="#64748B" strokeWidth="1" />
          <line x1="0" y1="0" x2="5" y2="0" stroke="#64748B" strokeWidth="1" />
          <line x1="0" y1="25" x2="4" y2="25" stroke="#64748B" strokeWidth="0.9" />
          <line x1="0" y1="50" x2="4" y2="50" stroke="#64748B" strokeWidth="0.9" />
          <line x1="0" y1="76" x2="5" y2="76" stroke="#64748B" strokeWidth="1" />
        </g>
      )}

      {/* Pair Slot Boxes */}
      {groupSpec.pairs.map((pairKey, pIdx) => {
        const bx = startX + pIdx * (boxW + 8);
        const pairSlots = slots.filter((s) => s.pairKey === pairKey);
        const displayTitle = pairKey === 'Sex' ? 'X / Y' : pairKey;
        const refKind = PAIR_DEFAULT_KIND_MAP[pairKey] ?? '1';
        const morphTag = MORPHOLOGY_LABELS[CHROMOSOME_SPECS[refKind].morphology][isAr ? 'ar' : 'en'];
        const allPairSlotsFilled =
          pairSlots.length > 0 && pairSlots.every((sl) => placedMap.has(sl.slotId));
        const pairHeaderMatches =
          showTrainingCoach &&
          allPairSlotsFilled &&
          pairSlots.every((sl) => placedMap.get(sl.slotId)?.expectedPairKey === pairKey);

        return (
          <g key={pairKey}>
            <rect
              x={bx}
              y={boxTopY}
              width={boxW}
              height={showTrainingCoach ? 114 : 122}
              rx="10"
              fill={pairHeaderMatches ? '#F0FDF4' : '#F8FAFC'}
              stroke={pairHeaderMatches ? '#10B981' : '#CBD5E1'}
              strokeWidth={pairHeaderMatches ? 1.8 : 1.3}
            />
            {/* Pair header bar (emerald ✓ when complete in Training Mode) */}
            <rect
              x={bx}
              y={boxTopY}
              width={boxW}
              height="20"
              rx="10"
              fill={pairHeaderMatches ? '#BBF7D0' : '#E2E8F0'}
            />
            <rect
              x={bx}
              y={boxTopY + 10}
              width={boxW}
              height="10"
              fill={pairHeaderMatches ? '#BBF7D0' : '#E2E8F0'}
            />
            <text
              x={bx + boxW / 2}
              y={boxTopY + 13.5}
              textAnchor="middle"
              fontSize="8.8"
              fontWeight="900"
              fill={pairHeaderMatches ? '#065F46' : '#0F172A'}
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="plaintext"
            >
              {showTrainingCoach ? (
                <>
                  <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">
                    {displayTitle}
                  </tspan>
                  {pairHeaderMatches ? ' ✓' : ` • ${morphTag}`}
                </>
              ) : (
                <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">
                  {displayTitle}
                </tspan>
              )}
            </text>

            {/* Training-ONLY Horizontal Centromere Datum Reference Line */}
            {showTrainingCoach && (
              <line
                x1={bx + 6}
                y1={datumCy - 4}
                x2={bx + boxW - 6}
                y2={datumCy - 4}
                stroke="#94A3B8"
                strokeWidth="0.9"
                strokeDasharray="3 2"
                pointerEvents="none"
                opacity={0.7}
              />
            )}

            {/* Individual drop slots */}
            {pairSlots.map((slot) => {
              const occupying = placedMap.get(slot.slotId);
              const isExtraOptional = slot.slotId === 'pair-21-2';
              const displayCy = slot.cy;
              const isDragHover =
                drag &&
                Math.hypot(drag.x - slot.cx, drag.y - displayCy) < 28;
              const wrongInTraining =
                occupying &&
                state.mode === 'training' &&
                (occupying.expectedPairKey !== slot.pairKey || occupying.currentOrientation === 180);
              const pulseGhost =
                showTrainingCoach &&
                showBlueprints &&
                !occupying &&
                activeItem !== null &&
                activeItem.expectedPairKey === slot.pairKey;

              return (
                <g key={slot.slotId} data-testid={`karyo-slot-${slot.slotId}`}>
                  <rect
                    x={slot.cx - 17}
                    y={boxTopY + 24}
                    width="34"
                    height={showTrainingCoach ? 82 : 88}
                    rx="7"
                    fill={
                      isDragHover
                        ? 'rgba(14,165,233,0.18)'
                        : occupying
                        ? wrongInTraining
                          ? '#FEF2F2'
                          : '#F0FDF4'
                        : '#FFFFFF'
                    }
                    stroke={
                      isDragHover
                        ? '#0284C7'
                        : occupying
                        ? wrongInTraining
                          ? '#DC2626'
                          : '#10B981'
                        : isExtraOptional
                        ? '#CBD5E1'
                        : '#94A3B8'
                    }
                    strokeWidth={isDragHover ? 2 : 1.2}
                    strokeDasharray={occupying ? undefined : isExtraOptional ? '2 3' : '4 3'}
                  />

                  {/* Training-ONLY Translucent ISCN Ghost Ideogram Silhouette */}
                  {showTrainingCoach && showBlueprints && !occupying && !isExtraOptional && (
                    <GhostIdeogramSlotSVG
                      kind={refKind}
                      x={slot.cx}
                      y={displayCy}
                      scale={0.88}
                      pulse={pulseGhost}
                    />
                  )}

                  {isExtraOptional && !occupying && (
                    <text
                      x={slot.cx}
                      y={displayCy + 4}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill="#CBD5E1"
                    >
                      +
                    </text>
                  )}

                  {/* Placed chromosome inside slot */}
                  {occupying && drag?.itemId !== occupying.id && (
                    <g
                      data-testid={`karyo-chr-${occupying.id}`}
                      style={{ cursor: 'grab', touchAction: 'none' }}
                      onPointerDown={(e) => onItemPointerDown(e, occupying, slot.cx, displayCy)}
                    >
                      <ChromosomeSVG
                        kind={occupying.kind}
                        x={slot.cx}
                        y={displayCy}
                        scale={0.95}
                        orientation={occupying.currentOrientation}
                        selected={selectedItemId === occupying.id}
                        showMorphBadge={state.mode === 'training'}
                      />
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        );
      })}

      {/* Unplaced Specimen Tray (expanded cleanly into reclaimed bottom space) */}
      <rect
        x="14"
        y="212"
        width="392"
        height="214"
        rx="12"
        fill="#F1F5F9"
        stroke="#CBD5E1"
        strokeWidth="1.3"
      />
      <text
        x="210"
        y="231"
        textAnchor="middle"
        fontSize="9.2"
        fontWeight="800"
        fill="#334155"
        direction={isAr ? 'rtl' : 'ltr'}
        unicodeBidi="plaintext"
      >
        {trayPositions.length === 0 ? (
          isAr ? 'اكتملت هذه المجموعة ✓ — اختر المجموعة التالية أعلاه' : 'Group Complete ✓ — Select next group tab above'
        ) : isAr ? (
          <>
            {'انقر لقلب الصبغي '}
            <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">180°</tspan>
            {' ('}
            <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">p</tspan>
            {' للأعلى) أو اسحبه إلى زوجه'}
          </>
        ) : (
          'Tap to flip 180° (p-arm up) or drag into its matching pair'
        )}
      </text>

      {trayPositions.map(({ item, x, y }) => {
        if (drag?.itemId === item.id) {
          return (
            <rect
              key={`${item.id}-ghost`}
              x={x - 16}
              y={y - 32}
              width="32"
              height="64"
              rx="8"
              fill="#F1F5F9"
              opacity="0.34"
              stroke="#64748B"
              strokeWidth="1.3"
              strokeDasharray="4 3"
              pointerEvents="none"
            />
          );
        }
        const showFlipHint = item.id === firstUpsideDownId;
        const spec = CHROMOSOME_SPECS[item.kind];
        return (
          <g
            key={item.id}
            data-testid={`karyo-chr-${item.id}`}
            style={{ cursor: 'grab', touchAction: 'none', userSelect: 'none' }}
            onPointerDown={(e) => onItemPointerDown(e, item, x, y)}
          >
            {/* Generous invisible hit area for reliable 390px mobile taps/drags */}
            <rect x={x - 28} y={y - 42} width="56" height="84" rx="10" fill="transparent" />
            <ChromosomeSVG
              kind={item.kind}
              x={x}
              y={y}
              scale={1.08}
              orientation={item.currentOrientation}
              selected={selectedItemId === item.id}
              showMorphBadge={state.mode === 'training'}
              highlightLandmark={showTrainingCoach && selectedItemId === item.id}
            />
            {/* Offset ⟳ تدوير 180° hint pill cleanly ABOVE chromosome (never covering bands/p/q!) */}
            {showFlipHint && (
              <g transform={`translate(${x}, ${y - Math.max(44, spec.heightPx * 0.62 + 22)})`} pointerEvents="none">
                <rect x="-32" y="-8.5" width="64" height="16" rx="8" fill="#D97706" stroke="#FFFFFF" strokeWidth="1" />
                <text
                  x="0"
                  y="3"
                  textAnchor="middle"
                  fontSize="6.9"
                  fontWeight="900"
                  fill="#FFFFFF"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="plaintext"
                >
                  {isAr ? (
                    <>
                      {'⟳ تدوير '}
                      <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">180°</tspan>
                    </>
                  ) : (
                    '⟳ Rotate 180°'
                  )}
                </text>
              </g>
            )}
          </g>
        );
      })}

      {/* Active dragged chromosome + 1.8× Floating G-band Loupe */}
      {drag && draggedItem && (
        <g pointerEvents="none" style={{ filter: 'drop-shadow(0 6px 8px rgba(15,23,42,0.28))' }}>
          <ChromosomeSVG
            kind={draggedItem.kind}
            x={drag.x}
            y={drag.y}
            scale={1.14}
            orientation={draggedItem.currentOrientation}
            selected
          />
          {state.loupeEnabled && (
            <g transform={`translate(${Math.max(48, Math.min(372, drag.x))}, ${Math.max(54, drag.y - 72)})`}>
              <circle cx="0" cy="0" r="36" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.6" />
              <circle cx="0" cy="0" r="33" fill="#F8FAFC" stroke="#0284C7" strokeWidth="1" strokeDasharray="3 2" />
              <ChromosomeSVG
                kind={draggedItem.kind}
                x={0}
                y={0}
                scale={0.86}
                orientation={draggedItem.currentOrientation}
              />
              <rect x="-18" y="26" width="36" height="12" rx="6" fill="#0F172A" />
              <text
                x="0"
                y="34.5"
                textAnchor="middle"
                fontSize="7"
                fontWeight="800"
                fill="#38BDF8"
                fontFamily="ui-monospace, monospace"
              >
                1.8×
              </text>
            </g>
          )}
        </g>
      )}
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. KaryotypeRealityBridgeCard — Scene 4 ONLY, Exam-locked until submit     */
/* -------------------------------------------------------------------------- */

export type AtlasMediaStatus = 'loading' | 'loaded' | 'missing';

export interface AtlasPhotoItem {
  id: 'spread' | 'normal' | 't21' | 'ph' | 'bands';
  src: string;
  isDiagramOnly?: boolean;
  title: { ar: string; en: string };
  caption: { ar: string; en: string };
  /** Configurable creator & license — rendered ONLY when real image status === 'loaded'. */
  credit: string;
  license: string;
  fallbackKind: 'spread' | 'normal' | 't21' | 'ph' | 'bands';
}

export const KARYOTYPE_ATLAS_ITEMS: readonly AtlasPhotoItem[] = [
  {
    id: 'spread',
    src: '/images/atlas/karyo-metaphase-spread.webp',
    title: { ar: 'انتشار استوائي حقيقي (Metaphase Spread)', en: 'Real Metaphase Spread' },
    caption: {
      ar: 'خلايا لمفاوية محفّزة بـ PHA ومتوقفة بـ Colcemid عند 1000×',
      en: 'PHA-stimulated, Colcemid-arrested lymphocytes at 1000× oil',
    },
    credit: 'Wikimedia Commons',
    license: 'CC BY-SA',
    fallbackKind: 'spread',
  },
  {
    id: 'normal',
    src: '/images/atlas/karyo-normal-46xy.webp',
    title: { ar: 'مخطط ذكري طبيعي (46,XY)', en: 'Normal Male 46,XY' },
    caption: {
      ar: '22 زوجاً جسمياً متماثلاً مع صبغي X كبير و Y قصير بلا سواتل',
      en: '22 symmetric autosomal pairs with large X and short non-satellited Y',
    },
    credit: 'Wikimedia Commons / NHGRI',
    license: 'Public Domain',
    fallbackKind: 'normal',
  },
  {
    id: 't21',
    src: '/images/atlas/karyo-trisomy-21.webp',
    title: { ar: 'مرجع تثلث 21 (47,XY,+21 / مقارنة بـ 47,XX,+21)', en: 'Reference Trisomy 21 (47,XY,+21 vs 47,XX,+21)' },
    caption: {
      ar: 'مثال مرجعي لذكر (47,XY,+21) للمقارنة البصرية مع الحالة الأنثوية (47,XX,+21)',
      en: 'Reference male G-band example (47,XY,+21) shown for comparison vs. female (47,XX,+21)',
    },
    credit: 'Wikimedia Commons / NHGRI',
    license: 'Public Domain',
    fallbackKind: 't21',
  },
  {
    id: 'ph',
    src: '/images/atlas/karyo-philadelphia-t9-22.webp',
    title: { ar: 'صبغي فيلادلفيا (CML t(9;22))', en: 'Philadelphia Chromosome (CML t(9;22))' },
    caption: {
      ar: 'انتقال متبادل ينتج der(9) متطاولاً و der(22) [Ph] قصيراً',
      en: 'Reciprocal exchange creating elongated der(9) and shortened Ph der(22)',
    },
    credit: 'Wikimedia Commons',
    license: 'CC BY-SA',
    fallbackKind: 'ph',
  },
  {
    id: 'bands',
    src: '/images/atlas/karyo-morphology-pq.webp',
    isDiagramOnly: true,
    title: { ar: 'مواقع القسيم المركزي (p / q)', en: 'Centromere Morphology Guide (p / q)' },
    caption: {
      ar: 'مخطط توضيحي مرجعي لمقارنة الذراع القصير (p) للأعلى والطويل (q) للأسفل',
      en: 'Reference schematic comparing short p-arm (up), long q-arm (down), and centromere position',
    },
    credit: '',
    license: '',
    fallbackKind: 'bands',
  },
];

export function getAtlasCandidateUrls(src: string): string[] {
  const base = src.replace(/\.(webp|png|jpe?g)$/i, '');
  return [`${base}.webp`, `${base}.jpg`, `${base}.png`];
}

export function getAtlasFilename(src: string): string {
  const parts = src.split('/');
  return parts[parts.length - 1] ?? src;
}

export function resolveAtlasCardAttribution(
  item: AtlasPhotoItem,
  status: AtlasMediaStatus
): { showAttribution: boolean; text: string } {
  if (item.isDiagramOnly || status !== 'loaded' || !item.credit.trim()) {
    return { showAttribution: false, text: '' };
  }
  return {
    showAttribution: true,
    text: item.license.trim() ? `${item.credit} • ${item.license}` : item.credit,
  };
}

/** Isolates cytogenetic tokens, karyotype formulas, and magnifications cleanly in RTL Arabic. */
const CYTO_TOKEN_RE =
  /(CML t\(9;22\)|Metaphase Spread|47,XY,\+21|47,XX,\+21|46,XY|t\(9;22\)|der\(22\)|der\(9\)|G-Bands?|Colcemid|Heparin|1000×|ISCN|EDTA|PHA|SST|p \/ q|p\/q|karyo-[a-z0-9-]+\.(?:webp|jpg|png)|(?<![A-Za-z0-9])(?:Ph|X|Y|p|q)(?![A-Za-z0-9]))/g;

function renderCytoText(text: string, isAr: boolean): React.ReactNode {
  if (!isAr) return text;
  const parts = text.split(CYTO_TOKEN_RE);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (idx % 2 === 1) {
      return (
        <span
          key={idx}
          dir="ltr"
          className="inline-block [unicode-bidi:isolate] font-mono font-bold"
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const HOTSPOTS: readonly {
  id: 'tube' | 'bands' | 'abnormal';
  label: { ar: string; en: string };
  body: { ar: string; en: string };
}[] = [
  {
    id: 'tube',
    label: { ar: 'Heparin مقابل EDTA', en: 'Green Heparin vs EDTA' },
    body: {
      ar: 'تحتاج زراعة الكروموسومات إلى خلايا لمفاوية حية في أنبوب الهيبارين الأخضر. أما EDTA فيوقف الانقسام ويُعطي 0 أطوار استوائية، وأنبوب SST يجلّط الدم.',
      en: 'Cytogenetic culture requires live dividing lymphocytes in Green Sodium Heparin. EDTA kills mitotic response (0 metaphases) and SST clots the blood.',
    },
  },
  {
    id: 'bands',
    label: { ar: 'الشكل وأشرطة p / q', en: 'Morphology & p / q G-Bands' },
    body: {
      ar: 'المجموعة A وسطية السنترومير، بينما D (13–15) و G (21–22) طرفية السنترومير مع سواتل علوية. وفق ISCN يُوضع الذراع p دائماً للأعلى و q للأسفل.',
      en: 'Group A is metacentric, while D (13–15) and G (21–22) are acrocentric with satellites. ISCN always places the short p-arm upward and long q-arm downward.',
    },
  },
  {
    id: 'abnormal',
    label: { ar: 'تثلث 21 وفيلادلفيا', en: 'Trisomy 21 vs Ph der(22)' },
    body: {
      ar: 'يضيف تثلث الصبغي 21 نسخة ثالثة كاملة (47 صبغياً)، بينما يحافظ انتقال t(9;22) المتبادل على 46 صبغياً مع تكوين der(9) المتطاول و der(22) [Ph] القصير.',
      en: 'Trisomy 21 adds a third copy (47 chromosomes), whereas balanced t(9;22) retains 46 chromosomes with elongated der(9) and shortened Ph der(22).',
    },
  },
];

const AtlasSvgFallback: React.FC<{
  kind: AtlasPhotoItem['fallbackKind'];
  className?: string;
}> = ({ kind, className = 'w-full h-32' }) => (
  <svg
    viewBox="0 0 180 108"
    direction="ltr"
    preserveAspectRatio="xMidYMid meet"
    className={`${className} bg-white rounded-lg border border-slate-200`}
    style={{ direction: 'ltr' }}
  >
    {kind === 'spread' && (
      <g transform="translate(90, 54)">
        <circle cx="0" cy="0" r="44" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
        <ChromosomeSVG kind="1" x={-20} y={-10} scale={0.42} />
        <ChromosomeSVG kind="4" x={18} y={-16} scale={0.42} />
        <ChromosomeSVG kind="13" x={-4} y={18} scale={0.42} />
        <ChromosomeSVG kind="21" x={22} y={14} scale={0.48} />
      </g>
    )}
    {kind === 'normal' && (
      <g transform="translate(90, 58)">
        <ChromosomeSVG kind="1" x={-62} y={0} scale={0.62} />
        <ChromosomeSVG kind="1" x={-46} y={0} scale={0.62} />
        <ChromosomeSVG kind="9" x={-18} y={0} scale={0.62} />
        <ChromosomeSVG kind="9" x={-2} y={0} scale={0.62} />
        <ChromosomeSVG kind="21" x={26} y={0} scale={0.78} />
        <ChromosomeSVG kind="21" x={40} y={0} scale={0.78} />
        <ChromosomeSVG kind="X" x={58} y={0} scale={0.56} />
        <ChromosomeSVG kind="Y" x={72} y={6} scale={0.7} />
      </g>
    )}
    {kind === 't21' && (
      <g transform="translate(90, 56)">
        <ChromosomeSVG kind="21" x={-26} y={0} scale={1.15} showLabel />
        <ChromosomeSVG kind="21" x={0} y={0} scale={1.15} showLabel />
        <ChromosomeSVG kind="21" x={26} y={0} scale={1.15} showLabel />
        <rect x="-46" y="-28" width="92" height="58" rx="8" fill="none" stroke="#E11D48" strokeWidth="1.5" strokeDasharray="4 3" />
      </g>
    )}
    {kind === 'ph' && (
      <g transform="translate(90, 54)">
        <ChromosomeSVG kind="9" x={-46} y={0} scale={0.85} showLabel />
        <ChromosomeSVG kind="der9" x={-18} y={0} scale={0.85} showLabel />
        <ChromosomeSVG kind="22" x={24} y={6} scale={0.95} showLabel />
        <ChromosomeSVG kind="der22" x={48} y={10} scale={0.95} showLabel />
      </g>
    )}
    {kind === 'bands' && (
      <g transform="translate(90, 54)">
        <ChromosomeSVG kind="1" x={-46} y={0} scale={0.82} showMorphBadge />
        <ChromosomeSVG kind="4" x={0} y={0} scale={0.85} showMorphBadge />
        <ChromosomeSVG kind="14" x={46} y={0} scale={0.92} showMorphBadge />
      </g>
    )}
  </svg>
);

export interface KaryotypeRealityBridgeCardProps {
  mode: LabMode;
  submitted: boolean;
  lang: Language;
  /** Optional override for deterministic rendering in unit tests */
  initialMediaStatus?: Partial<Record<AtlasPhotoItem['id'], AtlasMediaStatus>>;
}

export const KaryotypeRealityBridgeCard: React.FC<KaryotypeRealityBridgeCardProps> = ({
  mode,
  submitted,
  lang,
  initialMediaStatus,
}) => {
  const isAr = lang === 'ar';
  const locked = mode === 'exam' && !submitted;
  const [viewMode, setViewMode] = useState<'side-by-side' | 'full-photo'>('side-by-side');
  const [activeSpot, setActiveSpot] = useState<'tube' | 'bands' | 'abnormal'>('tube');
  const [candidateIdx, setCandidateIdx] = useState<Partial<Record<AtlasPhotoItem['id'], number>>>({});
  const [mediaStatus, setMediaStatus] = useState<Partial<Record<AtlasPhotoItem['id'], AtlasMediaStatus>>>(
    () => initialMediaStatus ?? {}
  );
  const [lightboxItem, setLightboxItem] = useState<AtlasPhotoItem | null>(null);
  const [zoomLevel, setZoomLevel] = useState<1 | 2 | 3>(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [panStart, setPanStart] = useState<{ x: number; y: number } | null>(null);
  const [compareInModal, setCompareInModal] = useState(false);

  const spotObj = HOTSPOTS.find((h) => h.id === activeSpot) ?? HOTSPOTS[0];
  const realSlots = KARYOTYPE_ATLAS_ITEMS.filter((i) => !i.isDiagramOnly);
  const loadedRealCount = realSlots.filter((i) => (mediaStatus[i.id] ?? 'loading') === 'loaded').length;

  useEffect(() => {
    if (!lightboxItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxItem(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxItem]);

  const openLightbox = (item: AtlasPhotoItem) => {
    setLightboxItem(item);
    setZoomLevel(1);
    setPanOffset({ x: 0, y: 0 });
    setCompareInModal(false);
  };

  const handleImgError = (item: AtlasPhotoItem) => {
    const candidates = getAtlasCandidateUrls(item.src);
    const currentIdx = candidateIdx[item.id] ?? 0;
    if (currentIdx + 1 < candidates.length) {
      setCandidateIdx((prev) => ({ ...prev, [item.id]: currentIdx + 1 }));
    } else {
      setMediaStatus((prev) => ({ ...prev, [item.id]: 'missing' }));
    }
  };

  const handleImgLoad = (item: AtlasPhotoItem) => {
    setMediaStatus((prev) => ({ ...prev, [item.id]: 'loaded' }));
  };

  const activeLightboxSrc = lightboxItem
    ? getAtlasCandidateUrls(lightboxItem.src)[candidateIdx[lightboxItem.id] ?? 0] ?? lightboxItem.src
    : '';

  return (
    <section
      data-testid="karyotype-reality-bridge"
      data-locked={locked ? 'true' : 'false'}
      className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-2xs space-y-3"
    >
      {/* Header Bar + Compact View Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {locked ? (
            <Lock className="w-4 h-4 text-amber-600 shrink-0" />
          ) : (
            <Sparkles className="w-4 h-4 text-teal-600 shrink-0" />
          )}
          <h3 className="text-[14px] sm:text-[15px] font-black text-slate-900 leading-snug">
            {isAr ? 'جسر الواقع المخبري – أطلس الكروموسومات الحقيقي' : 'Reality Bridge – Real Cytogenetics Atlas'}
          </h3>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!locked && (
            <div
              role="group"
              aria-label={isAr ? 'وضع عرض الأطلس' : 'Atlas view mode'}
              className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5"
            >
              <button
                type="button"
                data-testid="atlas-view-split-btn"
                onClick={() => setViewMode('side-by-side')}
                className={`h-7 px-2.5 rounded-md text-[12px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  viewMode === 'side-by-side'
                    ? 'bg-white text-teal-800 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? 'جنباً إلى جنب' : 'Side-by-Side'}</span>
              </button>
              <button
                type="button"
                data-testid="atlas-view-full-btn"
                onClick={() => setViewMode('full-photo')}
                className={`h-7 px-2.5 rounded-md text-[12px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  viewMode === 'full-photo'
                    ? 'bg-white text-teal-800 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? 'الصورة كاملة' : 'Full Photo'}</span>
              </button>
            </div>
          )}

          <span
            data-testid="atlas-header-status-badge"
            className={`text-[12px] font-bold px-2.5 py-0.5 rounded-full border whitespace-nowrap ${
              locked
                ? 'bg-amber-50 text-amber-800 border-amber-200'
                : loadedRealCount > 0
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            {locked
              ? isAr ? 'مقفل في الامتحان' : 'Exam Locked'
              : loadedRealCount > 0
              ? isAr ? `أطلس حقيقي (${loadedRealCount}/${realSlots.length})` : `Real Atlas (${loadedRealCount}/${realSlots.length})`
              : isAr ? 'مخططات توضيحية' : 'Schematic Reference'}
          </span>
        </div>
      </div>

      {locked ? (
        <div
          data-testid="karyotype-reality-bridge-locked"
          className="relative overflow-hidden rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-center"
        >
          <div aria-hidden="true" className="blur-sm opacity-35 pointer-events-none select-none grid grid-cols-2 gap-2 mb-2">
            <AtlasSvgFallback kind="spread" className="w-full h-16" />
            <AtlasSvgFallback kind="normal" className="w-full h-16" />
          </div>
          <div className="relative z-10 space-y-1">
            <Eye className="w-5 h-5 text-amber-600 mx-auto" />
            <p className="text-[13px] font-bold text-amber-900 leading-relaxed">
              {isAr
                ? 'تُكشف صور المرجع الحقيقية بعد اعتماد التقرير النهائي في وضع الامتحان.'
                : 'Real reference micrographs unlock immediately after you submit your Exam report.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3">
            {KARYOTYPE_ATLAS_ITEMS.map((item) => {
              const status: AtlasMediaStatus = item.isDiagramOnly
                ? 'missing'
                : mediaStatus[item.id] ?? 'loading';
              const candidates = getAtlasCandidateUrls(item.src);
              const activeSrc = candidates[candidateIdx[item.id] ?? 0] ?? item.src;
              const isLoaded = !item.isDiagramOnly && status === 'loaded';
              const isMissing = !item.isDiagramOnly && status === 'missing';
              const attribution = resolveAtlasCardAttribution(item, status);
              const fileName = getAtlasFilename(item.src);

              return (
                <figure
                  key={item.id}
                  data-testid={`atlas-card-${item.id}`}
                  data-media-status={item.isDiagramOnly ? 'diagram-only' : status}
                  className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 flex flex-col gap-2.5"
                >
                  {/* Card Title & Honest Source Status Pill */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-[14px] font-extrabold text-slate-900 leading-snug">
                      {renderCytoText(item.title[lang], isAr)}
                    </span>
                    {item.isDiagramOnly ? (
                      <span className="text-[12px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
                        {isAr ? 'مخطط توضيحي مرجعي' : 'Reference Schematic'}
                      </span>
                    ) : isLoaded ? (
                      <span className="text-[12px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
                        {isAr ? 'أطلس حقيقي' : 'Real Micrograph'}
                      </span>
                    ) : (
                      <span className="text-[12px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200 whitespace-nowrap">
                        {isAr ? 'بانتظار الصورة الحقيقية (أضف ملف WebP)' : 'Awaiting real WebP micrograph'}
                      </span>
                    )}
                  </div>

                  {/* Card 5: Schematic-Only Guide (with optional future WebP slot silently hidden if missing) */}
                  {item.isDiagramOnly ? (
                    <div className="space-y-1.5">
                      {!isMissing && status === 'loaded' ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <img
                            src={activeSrc}
                            alt={item.title[lang]}
                            loading="lazy"
                            decoding="async"
                            onLoad={() => handleImgLoad(item)}
                            onError={() => handleImgError(item)}
                            className="w-full h-36 object-contain bg-white rounded-lg border border-slate-200"
                          />
                          <AtlasSvgFallback kind={item.fallbackKind} className="w-full h-36" />
                        </div>
                      ) : (
                        <AtlasSvgFallback kind={item.fallbackKind} className="w-full h-32" />
                      )}
                    </div>
                  ) : (
                    /* Cards 1–4: Side-by-Side (default) OR Full-Photo Expand Mode */
                    <div
                      className={
                        viewMode === 'full-photo'
                          ? 'grid grid-cols-1 gap-2'
                          : 'grid grid-cols-2 gap-2'
                      }
                    >
                      {/* Real Stained Micrograph Slot */}
                      <div className="flex flex-col gap-1 min-w-0">
                        <span className="text-[12px] font-bold text-slate-600 text-center">
                          {isAr ? 'صورة حقيقية مصبوغة' : 'Real Stained Micrograph'}
                        </span>
                        <div
                          className={`relative rounded-lg border bg-white overflow-hidden flex items-center justify-center ${
                            viewMode === 'full-photo' ? 'min-h-[210px]' : 'h-32'
                          } ${isLoaded ? 'border-emerald-200' : 'border-dashed border-amber-300 bg-amber-50/40'}`}
                        >
                          {!isMissing && (
                            <img
                              src={activeSrc}
                              alt={item.title[lang]}
                              loading="lazy"
                              decoding="async"
                              onLoad={() => handleImgLoad(item)}
                              onError={() => handleImgError(item)}
                              className={`w-full h-full object-contain bg-white transition-opacity ${
                                isLoaded ? 'opacity-100' : 'opacity-0 absolute inset-0 pointer-events-none'
                              }`}
                            />
                          )}

                          {isLoaded ? (
                            <button
                              type="button"
                              data-testid={`atlas-zoom-btn-${item.id}`}
                              onClick={() => openLightbox(item)}
                              aria-label={isAr ? 'تكبير الصورة الحقيقية' : 'Zoom real micrograph'}
                              className="absolute inset-0 flex items-end justify-end p-1.5 bg-transparent hover:bg-slate-900/10 cursor-zoom-in transition-colors"
                            >
                              <span className="inline-flex items-center gap-1 rounded-full bg-slate-900/80 text-white px-2 py-0.5 text-[12px] font-bold shadow-xs">
                                <ZoomIn className="w-3 h-3 shrink-0" />
                                <span>{isAr ? 'تكبير' : 'Zoom'}</span>
                              </span>
                            </button>
                          ) : (
                            <div className="p-2 text-center space-y-1">
                              <ImageOff className="w-5 h-5 text-amber-600 mx-auto" aria-hidden="true" />
                              <p className="text-[12px] font-bold text-amber-950 leading-snug">
                                {isAr ? 'أضف الصورة الحقيقية هنا' : 'Drop real image here'}
                              </p>
                              {mode === 'training' && (
                                <p className="text-[12px] text-slate-600 font-mono break-all">
                                  <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                                    {fileName}
                                  </span>
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Simplified Schematic G-Band SVG Side */}
                      <div className="flex flex-col gap-1 min-w-0">
                        <span className="text-[12px] font-bold text-slate-600 text-center">
                          {renderCytoText(isAr ? 'مخطط G-Band مبسّط' : 'Simplified G-Band SVG', isAr)}
                        </span>
                        <AtlasSvgFallback
                          kind={item.fallbackKind}
                          className={viewMode === 'full-photo' ? 'w-full h-32' : 'w-full h-32'}
                        />
                      </div>
                    </div>
                  )}

                  {/* Caption + Honest Verified Attribution ONLY when image is actually loaded */}
                  <figcaption className="space-y-1">
                    <p className="text-[13px] leading-relaxed text-slate-700 font-medium">
                      {renderCytoText(item.caption[lang], isAr)}
                    </p>
                    {attribution.showAttribution && (
                      <p
                        data-testid={`atlas-credit-${item.id}`}
                        className="text-[12px] font-semibold text-slate-500"
                        dir="ltr"
                      >
                        {attribution.text}
                      </p>
                    )}
                  </figcaption>
                </figure>
              );
            })}
          </div>

          {/* 3 Interactive Educational Hotspots */}
          <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3 space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {HOTSPOTS.map((spot) => (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => setActiveSpot(spot.id)}
                  className={`px-2.5 py-1 rounded-full text-[12px] font-bold border cursor-pointer transition-colors ${
                    activeSpot === spot.id
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-white text-teal-900 border-teal-200 hover:bg-teal-100'
                  }`}
                >
                  {renderCytoText(spot.label[lang], isAr)}
                </button>
              ))}
            </div>
            <p className="text-[13px] leading-relaxed text-slate-800 font-medium">
              {renderCytoText(spotObj.body[lang], isAr)}
            </p>
          </div>
        </div>
      )}

      {/* Full-Screen Tap-to-Zoom Lightbox Modal */}
      {lightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="atlas-zoom-lightbox"
          className="fixed inset-0 z-50 bg-slate-950/90 flex flex-col p-3 sm:p-5"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="w-full max-w-4xl mx-auto flex-1 min-h-0 flex flex-col gap-2.5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Controls */}
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 text-white">
              <div className="text-[14px] font-extrabold leading-snug">
                {renderCytoText(lightboxItem.title[lang], isAr)}
              </div>
              <div className="flex items-center gap-1.5">
                {([1, 2, 3] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => {
                      setZoomLevel(lvl);
                      if (lvl === 1) setPanOffset({ x: 0, y: 0 });
                    }}
                    className={`h-8 px-2.5 rounded-lg text-[12px] font-bold border cursor-pointer inline-flex items-center gap-1 ${
                      zoomLevel === lvl
                        ? 'bg-teal-500 text-white border-teal-400'
                        : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                    }`}
                  >
                    {lvl === 1 ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
                    <span dir="ltr" className="font-mono">{`${lvl}×`}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setCompareInModal((v) => !v)}
                  className={`h-8 px-2.5 rounded-lg text-[12px] font-bold border cursor-pointer ${
                    compareInModal
                      ? 'bg-sky-600 text-white border-sky-400'
                      : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  {isAr ? 'مقارنة مع المخطط' : 'Compare SVG'}
                </button>
                <button
                  type="button"
                  data-testid="atlas-lightbox-close"
                  onClick={() => setLightboxItem(null)}
                  aria-label={isAr ? 'إغلاق' : 'Close'}
                  className="h-8 w-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Image + Optional Schematic Compare Stage */}
            <div
              className={`flex-1 min-h-0 rounded-xl bg-white p-2 overflow-hidden grid gap-2 ${
                compareInModal ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
              }`}
            >
              <div
                className="relative w-full h-full overflow-hidden flex items-center justify-center bg-slate-50 rounded-lg border border-slate-200"
                style={{ cursor: zoomLevel > 1 ? 'grab' : 'default', touchAction: 'none' }}
                onPointerDown={(e) => {
                  if (zoomLevel === 1) return;
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  setPanStart({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y });
                }}
                onPointerMove={(e) => {
                  if (!panStart || zoomLevel === 1) return;
                  setPanOffset({ x: e.clientX - panStart.x, y: e.clientY - panStart.y });
                }}
                onPointerUp={(e) => {
                  if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  setPanStart(null);
                }}
                onPointerCancel={() => setPanStart(null)}
              >
                <img
                  src={activeLightboxSrc}
                  alt={lightboxItem.title[lang]}
                  draggable={false}
                  style={{
                    transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomLevel})`,
                    transition: panStart ? 'none' : 'transform 160ms ease',
                  }}
                  className="max-w-full max-h-full object-contain select-none"
                />
              </div>

              {compareInModal && (
                <div className="w-full h-full flex flex-col items-center justify-center bg-slate-50 rounded-lg border border-slate-200 p-2 gap-1">
                  <span className="text-[12px] font-bold text-slate-600">
                    {renderCytoText(isAr ? 'مخطط G-Band مبسّط' : 'Simplified G-Band SVG', isAr)}
                  </span>
                  <AtlasSvgFallback kind={lightboxItem.fallbackKind} className="w-full flex-1 min-h-0 max-h-[260px]" />
                </div>
              )}
            </div>

            {/* Caption + Verified License */}
            <div className="shrink-0 rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 text-slate-200 space-y-0.5">
              <p className="text-[13px] leading-relaxed">
                {renderCytoText(lightboxItem.caption[lang], isAr)}
              </p>
              {resolveAtlasCardAttribution(lightboxItem, 'loaded').showAttribution && (
                <p className="text-[12px] text-slate-400 font-semibold" dir="ltr">
                  {resolveAtlasCardAttribution(lightboxItem, 'loaded').text}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

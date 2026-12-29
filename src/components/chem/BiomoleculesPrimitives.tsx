import React, { useState } from 'react';
import { Eye, Lock, Microscope } from 'lucide-react';
import type { Language } from '../../types/lab';
import type { LabMode } from '../../types/labDiagnostics';
import {
  BIOMOLECULES_ATLAS_SLOTS,
  REAGENT_META,
  formatTimerClock,
  shouldShowAtlasAttribution,
  type AtlasImageStatus,
  type BiomoleculeReagentId,
  type BiomoleculeTubeId,
  type TubeVisualAppearance,
} from './biomoleculesEngine';
import { renderChemBidi } from '../common/ChemText';
import { LtrToken } from '../common/TrainingCoachKit';

/* -------------------------------------------------------------------------- */
/* 1. AssayTestTubeSVG (Realistic Borosilicate Glass + Biochemical Optics)    */
/* -------------------------------------------------------------------------- */

export interface AssayTestTubeSVGProps {
  id: BiomoleculeTubeId;
  x: number;
  y: number;
  sampleMl: number; // 0..3.8 (target 2.0 mL)
  visual: TubeVisualAppearance;
  label: string;
  reagentHint?: string;
  hasStopper?: boolean;
  stopperOn?: boolean;
  boiling?: boolean;
  selected?: boolean;
  highlighted?: boolean;
  /** Shows the crisp 2.0 mL target line in Training Mode ONLY */
  showTargetLine?: boolean;
  /** Floating live volume gauge shown strictly while actively pouring */
  liveGauge?: {
    currentMl: number;
    targetMl: number;
    showTarget: boolean; // true in training, false in exam
    color?: string;
  } | null;
  swirlAngleDeg?: number;
  shakeOffsetX?: number;
  shakeOffsetY?: number;
  scale?: number;
  showBadge?: boolean;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  onClick?: () => void;
  testId?: string;
  /** Render internal elements only without wrapping interactive role */
  ariaLabel?: string;
}

export const AssayTestTubeSVG: React.FC<AssayTestTubeSVGProps> = ({
  id,
  x,
  y,
  sampleMl,
  visual,
  label,
  reagentHint,
  hasStopper = false,
  stopperOn = false,
  boiling = false,
  selected = false,
  highlighted = false,
  showTargetLine = false,
  liveGauge = null,
  swirlAngleDeg = 0,
  shakeOffsetX = 0,
  shakeOffsetY = 0,
  scale = 1,
  showBadge = true,
  onPointerDown,
  onClick,
  testId,
  ariaLabel,
}) => {
  const clipId = `bio-tube-clip-${id}-${Math.round(scale * 100)}`;
  const gradGlassId = `bio-tube-glass-${id}`;
  const gradSampleId = `bio-sample-sky-${id}`;
  const hasLiquid = visual.statusCode !== 'empty' || sampleMl >= 0.08;
  // Interior bottom y=46, top rim y=-52 (total usable interior height ~92 units → 3.8 mL max)
  // 1.0 mL ≈ 20px, 2.0 mL ≈ 40px, 3.0 mL ≈ 60px, 3.8 mL ≈ 76px
  const sampleHeight = sampleMl > 0 ? Math.min(76, (sampleMl / 3.8) * 76) : 0;
  const reagentBonus =
    visual.statusCode === 'reagent-only'
      ? 26
      : visual.statusCode !== 'sample-only' && visual.statusCode !== 'empty'
        ? 14
        : 0;
  const fillHeight = hasLiquid ? Math.min(84, Math.max(sampleMl >= 0.08 ? 4 : 20, sampleHeight + reagentBonus)) : 0;
  const surfaceY = 46 - fillHeight;
  const targetLineY = 46 - (2.0 / 3.8) * 76; // exact 2.0 mL graduation line (~6.0)
  const isSampleOnly = visual.statusCode === 'sample-only';
  const liquidOpacity = isSampleOnly ? 0.8 : visual.dilutedSignal ? 0.72 : 0.96;

  return (
    <g
      data-testid={testId ?? `bio-tube-${id}`}
      transform={`translate(${x + shakeOffsetX}, ${y + shakeOffsetY}) scale(${scale}) rotate(${swirlAngleDeg}, 0, -24)`}
      onPointerDown={onPointerDown}
      onClick={onClick}
      style={{ cursor: onPointerDown || onClick ? 'grab' : 'default' }}
      role={onClick || onPointerDown ? 'button' : undefined}
      aria-label={ariaLabel ?? `${label} ${visual.labelEn}`}
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M -16,-52 L 16,-52 L 16,28 A 16,18 0 0 1 -16,28 Z" />
        </clipPath>
        <linearGradient id={gradGlassId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(255,255,255,0.68)" />
          <stop offset="18%" stopColor="rgba(255,255,255,0.14)" />
          <stop offset="55%" stopColor="rgba(148,163,184,0.06)" />
          <stop offset="86%" stopColor="rgba(255,255,255,0.32)" />
          <stop offset="100%" stopColor="rgba(100,116,139,0.22)" />
        </linearGradient>
        <linearGradient id={gradSampleId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.78" />
          <stop offset="100%" stopColor="#7DD3FC" stopOpacity="0.82" />
        </linearGradient>
      </defs>

      {/* Soft contact shadow / selection aura */}
      {(selected || highlighted) && (
        <rect
          x="-24"
          y="-60"
          width="48"
          height="112"
          rx="20"
          fill={highlighted ? 'rgba(14,165,233,0.16)' : 'rgba(16,185,129,0.14)'}
          stroke={highlighted ? '#0284C7' : '#059669'}
          strokeWidth="2.2"
          strokeDasharray={highlighted ? '4 3' : undefined}
        />
      )}

      {/* Subtle glass body backing */}
      <path
        d="M -17,-54 L 17,-54 L 17,28 A 17,19 0 0 1 -17,28 Z"
        fill="rgba(241,245,249,0.52)"
        stroke="#475569"
        strokeWidth="1.7"
      />

      {/* Clipped interior liquid, rings, droplets, precipitates */}
      <g clipPath={`url(#${clipId})`}>
        {hasLiquid && (
          <>
            {/* Main liquid column (crisp pale sky-blue gradient for aqueous sample!) */}
            <rect
              x="-18"
              y={surfaceY}
              width="36"
              height={48 - surfaceY + 4}
              fill={isSampleOnly ? `url(#${gradSampleId})` : visual.liquidColor}
              opacity={liquidOpacity}
            />

            {/* Subtle depth shadow at right side of liquid */}
            <rect
              x="5"
              y={surfaceY}
              width="12"
              height={48 - surfaceY + 4}
              fill={isSampleOnly ? 'rgba(2,132,199,0.14)' : 'rgba(15,23,42,0.12)'}
            />

            {/* Vertical specular reflection inside liquid */}
            {isSampleOnly && (
              <rect
                x="-12"
                y={surfaceY + 2}
                width="3"
                height={Math.max(4, 44 - surfaceY)}
                rx="1.5"
                fill="#FFFFFF"
                opacity="0.65"
              />
            )}

            {/* Unmixed / Biuret violet / Lugol surface ring */}
            {visual.topRingColor && !visual.lipidRingActive && (
              <rect
                x="-17"
                y={surfaceY}
                width="34"
                height={visual.unmixedTopOnly ? 12 : 5}
                fill={visual.topRingColor}
                opacity={visual.unmixedTopOnly ? 0.92 : 0.45}
              />
            )}

            {/* Sudan III bright red-orange floating nonpolar lipid ring + oil globules */}
            {visual.lipidRingActive && (
              <>
                <rect x="-17" y={surfaceY} width="34" height="12" fill="#DC2626" opacity="0.95" />
                <rect x="-17" y={surfaceY + 11} width="34" height="4" fill="#F97316" opacity="0.85" />
                <ellipse cx="-6" cy={surfaceY + 4} rx="4" ry="2.2" fill="#FDBA74" opacity="0.7" />
                <ellipse cx="7" cy={surfaceY + 6} rx="3.4" ry="1.8" fill="#FEE2E2" opacity="0.55" />
                {visual.oilDroplets && (
                  <>
                    <circle cx="-8" cy={surfaceY + 21} r="2.2" fill="#EA580C" opacity="0.85" />
                    <circle cx="4" cy={surfaceY + 26} r="1.8" fill="#DC2626" opacity="0.8" />
                    <circle cx="-2" cy={surfaceY + 33} r="1.5" fill="#F97316" opacity="0.75" />
                    <circle cx="8" cy={surfaceY + 19} r="1.4" fill="#DC2626" opacity="0.7" />
                  </>
                )}
              </>
            )}

            {/* Granular settled precipitate (Benedict brick-red Cu₂O / yellow / green / contamination) */}
            {visual.bottomPrecipitateColor && visual.precipitateHeight > 0 && (
              <g>
                <rect
                  x="-17"
                  y={47 - visual.precipitateHeight}
                  width="34"
                  height={visual.precipitateHeight + 2}
                  fill={visual.bottomPrecipitateColor}
                  opacity="0.95"
                />
                {/* Fine granular texture dots */}
                <circle cx="-9" cy={46 - visual.precipitateHeight * 0.5} r="1.4" fill="#FEF2F2" opacity="0.28" />
                <circle cx="-2" cy={45 - visual.precipitateHeight * 0.35} r="1.7" fill="#450A0A" opacity="0.32" />
                <circle cx="6" cy={45 - visual.precipitateHeight * 0.6} r="1.4" fill="#FEF2F2" opacity="0.25" />
                <circle cx="2" cy={46 - visual.precipitateHeight * 0.85} r="1.1" fill="#450A0A" opacity="0.28" />
              </g>
            )}

            {/* Boiling bubbles inside tube */}
            {boiling && (
              <g>
                <circle cx="-5" cy={surfaceY + 28} r="1.9" fill="#FFFFFF" opacity="0.72">
                  <animate attributeName="cy" values={`${40};${surfaceY + 2}`} dur="0.95s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.8;0.1" dur="0.95s" repeatCount="indefinite" />
                </circle>
                <circle cx="4" cy={surfaceY + 18} r="1.4" fill="#FFFFFF" opacity="0.68">
                  <animate attributeName="cy" values={`${42};${surfaceY + 2}`} dur="1.25s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.75;0.1" dur="1.25s" repeatCount="indefinite" />
                </circle>
                <circle cx="0" cy={surfaceY + 10} r="1.2" fill="#FFFFFF" opacity="0.62">
                  <animate attributeName="cy" values={`${38};${surfaceY + 1}`} dur="0.78s" repeatCount="indefinite" />
                </circle>
              </g>
            )}

            {/* Concave meniscus arc (#0284C7 1.5px for clear sample readability) */}
            <path
              d={`M -16,${surfaceY} Q 0,${surfaceY + 4.5} 16,${surfaceY}`}
              fill="none"
              stroke={isSampleOnly ? '#0284C7' : 'rgba(255,255,255,0.82)'}
              strokeWidth={isSampleOnly ? '1.5' : '1.8'}
            />
          </>
        )}

        {/* Volume graduation ticks (1.0 / 2.0 / 3.0 mL) */}
        <line x1="7" y1={46 - (3.0 / 3.8) * 76} x2="15" y2={46 - (3.0 / 3.8) * 76} stroke="#334155" strokeWidth="1.2" opacity="0.72" />
        <line x1="5" y1={targetLineY} x2="15" y2={targetLineY} stroke="#0F172A" strokeWidth="1.3" opacity="0.82" />
        <line x1="7" y1={46 - (1.0 / 3.8) * 76} x2="15" y2={46 - (1.0 / 3.8) * 76} stroke="#334155" strokeWidth="1.2" opacity="0.72" />

        {/* Training-ONLY target line at 2.0 mL (strictly hidden in Exam Mode!) */}
        {showTargetLine && (
          <line
            x1="-16"
            y1={targetLineY}
            x2="16"
            y2={targetLineY}
            stroke="#0284C7"
            strokeWidth="1.8"
            strokeDasharray="3 2"
          />
        )}

        {/* Cross-mix contamination swirl cue */}
        {visual.contaminated && (
          <text
            x="0"
            y="8"
            textAnchor="middle"
            fontSize="12"
            fontWeight="900"
            fill="#FEF08A"
            direction="ltr"
          >
            !
          </text>
        )}
      </g>

      {/* Glass specular sheen overlay */}
      <path
        d="M -16,-52 L 16,-52 L 16,28 A 16,18 0 0 1 -16,28 Z"
        fill={`url(#${gradGlassId})`}
        pointerEvents="none"
      />
      <path
        d="M -11,-46 L -11,26"
        stroke="rgba(255,255,255,0.8)"
        strokeWidth="2.4"
        strokeLinecap="round"
        pointerEvents="none"
      />

      {/* Tiny crisp graduation text outside right edge */}
      {scale >= 0.9 && (
        <text
          x="19"
          y={targetLineY + 2.5}
          fontSize="6.8"
          fontWeight="800"
          fill={showTargetLine ? '#0369A1' : '#475569'}
          direction="ltr"
          unicodeBidi="isolate"
          pointerEvents="none"
        >
          2
        </text>
      )}

      {/* Rounded glass rim lip */}
      <rect x="-20" y="-57" width="40" height="5.5" rx="2.7" fill="#E2E8F0" stroke="#475569" strokeWidth="1.5" />

      {/* Rubber stopper (for Sudan III vigorous shaking) */}
      {hasStopper && stopperOn && (
        <g pointerEvents="none">
          <path d="M -15,-68 L 15,-68 L 12,-54 L -12,-54 Z" fill="#334155" stroke="#0F172A" strokeWidth="1.4" />
          <ellipse cx="0" cy="-68" rx="15" ry="3.2" fill="#475569" stroke="#0F172A" strokeWidth="1" />
        </g>
      )}

      {/* Floating live volume gauge while pouring (above tube mouth) */}
      {liveGauge && (
        <g transform="translate(0, -82)" pointerEvents="none">
          <rect
            x={liveGauge.showTarget ? -42 : -29}
            y="-12"
            width={liveGauge.showTarget ? 84 : 58}
            height="22"
            rx="7"
            fill="#0F172A"
            stroke={liveGauge.color ?? '#38BDF8'}
            strokeWidth="1.6"
          />
          <text
            x="0"
            y="3"
            textAnchor="middle"
            fontSize="11.5"
            fontWeight="900"
            fontFamily="monospace"
            fill="#F8FAFC"
            direction="ltr"
            unicodeBidi="isolate"
          >
            {liveGauge.showTarget
              ? `${liveGauge.currentMl.toFixed(1)} / ${liveGauge.targetMl.toFixed(1)} mL`
              : `${liveGauge.currentMl.toFixed(1)} mL`}
          </text>
        </g>
      )}

      {/* Optional tube label sticker & crisp LTR code (≥12px effective on 390px) */}
      {showBadge && (
        <g transform="translate(0, 62)" pointerEvents="none">
          <rect x="-25" y="-10" width="50" height="19" rx="5.5" fill="#0F172A" />
          <text
            x="0"
            y="3.5"
            textAnchor="middle"
            fontSize="12.5"
            fontWeight="900"
            fill="#F8FAFC"
            direction="ltr"
            unicodeBidi="isolate"
          >
            {label}
          </text>
          {reagentHint && (
            <text
              x="0"
              y="22"
              textAnchor="middle"
              fontSize="11.5"
              fontWeight="800"
              fill="#0F172A"
              direction="ltr"
              unicodeBidi="isolate"
            >
              {reagentHint}
            </text>
          )}
        </g>
      )}
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. ReagentDropperBottleSVG (Glass/Amber Dropper Bottle)                    */
/* -------------------------------------------------------------------------- */

export interface ReagentDropperBottleSVGProps {
  reagentId: BiomoleculeReagentId;
  x: number;
  y: number;
  dragging?: boolean;
  pouring?: boolean;
  completed?: boolean;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  testId?: string;
}

export const ReagentDropperBottleSVG: React.FC<ReagentDropperBottleSVGProps> = ({
  reagentId,
  x,
  y,
  dragging = false,
  pouring = false,
  completed = false,
  onPointerDown,
  testId,
}) => {
  const meta = REAGENT_META[reagentId];
  const isAmber = Boolean(meta.amberGlass);

  return (
    <g
      data-testid={testId ?? `bio-reagent-${reagentId}`}
      transform={`translate(${x}, ${y}) rotate(${pouring ? -28 : 0}) scale(${dragging ? 1.07 : 1})`}
      onPointerDown={onPointerDown}
      style={{ cursor: 'grab' }}
      role="button"
      aria-label={`${meta.label} dropper bottle`}
    >
      {/* Active continuous pour stream & falling droplets */}
      {pouring && (
        <g pointerEvents="none">
          <line
            x1="0"
            y1="-40"
            x2="0"
            y2="34"
            stroke={meta.liquidColor}
            strokeWidth="3.6"
            strokeLinecap="round"
            opacity="0.72"
            strokeDasharray="6 4"
          >
            <animate attributeName="stroke-dashoffset" values="20;0" dur="0.32s" repeatCount="indefinite" />
          </line>
          <circle cx="0" cy="-38" r="3.4" fill={meta.liquidColor}>
            <animate attributeName="cy" values="-36;32" dur="0.42s" repeatCount="indefinite" />
          </circle>
          <circle cx="0" cy="-38" r="2.6" fill={meta.liquidColor} opacity="0.88">
            <animate attributeName="cy" values="-36;34" dur="0.42s" begin="0.21s" repeatCount="indefinite" />
          </circle>
        </g>
      )}

      {/* Ground shadow */}
      {!dragging && <ellipse cx="0" cy="41" rx="22" ry="4.5" fill="rgba(15,23,42,0.16)" />}

      {/* Dropper rubber bulb */}
      <path
        d="M -7,-46 C -7,-58 7,-58 7,-46 L 6,-34 L -6,-34 Z"
        fill={isAmber ? '#78350F' : '#1E293B'}
        stroke="#0F172A"
        strokeWidth="1.2"
      />
      {/* Threaded collar */}
      <rect x="-11" y="-35" width="22" height="10" rx="3" fill={meta.collarColor} stroke="#0F172A" strokeWidth="1.2" />

      {/* Bottle shoulder & glass body */}
      <path
        d="M -11,-25 L 11,-25 L 22,-8 L 22,34 A 6,6 0 0 1 16,40 L -16,40 A 6,6 0 0 1 -22,34 L -22,-8 Z"
        fill={isAmber ? '#92400E' : '#F1F5F9'}
        stroke={isAmber ? '#451A03' : '#475569'}
        strokeWidth="1.6"
      />

      {/* Colored liquid visible inside */}
      <rect
        x="-19.5"
        y="1"
        width="39"
        height="36"
        rx="4"
        fill={meta.liquidColor}
        opacity={isAmber ? 0.8 : 0.72}
      />

      {/* Specular glass reflection */}
      <rect x="-16" y="-6" width="4.5" height="40" rx="2" fill="rgba(255,255,255,0.45)" pointerEvents="none" />

      {/* Printed reagent label card (high-contrast legible typography) */}
      <rect x="-22" y="3" width="44" height="29" rx="4" fill="#FFFFFF" stroke={meta.collarColor} strokeWidth="1.5" />
      <rect x="-22" y="3" width="44" height="6" rx="2" fill={meta.collarColor} />
      <text
        x="0"
        y="18.5"
        textAnchor="middle"
        fontSize={reagentId === 'sudan' ? '8.4' : '9.4'}
        fontWeight="900"
        fill="#0F172A"
        direction="ltr"
        unicodeBidi="isolate"
      >
        {meta.label}
      </text>
      <text
        x="0"
        y="28"
        textAnchor="middle"
        fontSize="7.5"
        fontWeight="800"
        fill="#334155"
      >
        {meta.shortAr}
      </text>

      {/* Tiny completion check badge */}
      {completed && (
        <g transform="translate(18, -22)" pointerEvents="none">
          <circle cx="0" cy="0" r="8.5" fill="#059669" stroke="#FFFFFF" strokeWidth="1.8" />
          <path d="M -3.5,0 L -1,2.6 L 3.8,-2.5" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 2b. NegativeControlRackMiniSVG (Compact 4-Tube dH₂O Reference Rack)        */
/* -------------------------------------------------------------------------- */

export interface NegativeControlRackMiniSVGProps {
  x: number;
  y: number;
  expanded: boolean;
  isAr: boolean;
  onToggle: () => void;
}

const NEG_REF_COLORS = [
  { key: 'ben', fill: '#0284C7', ar: 'أزرق', en: 'Blue' },
  { key: 'biu', fill: '#60A5FA', ar: 'سماوي', en: 'Sky' },
  { key: 'lug', fill: '#B45309', ar: 'كهرماني', en: 'Amber' },
  { key: 'sud', fill: '#FB923C', ar: 'برتقالي', en: 'Org' },
] as const;

export const NegativeControlRackMiniSVG: React.FC<NegativeControlRackMiniSVGProps> = ({
  x,
  y,
  expanded,
  isAr,
  onToggle,
}) => (
  <g
    data-testid="bio-negative-ref-rack"
    transform={`translate(${x}, ${y})`}
    onClick={onToggle}
    style={{ cursor: 'pointer' }}
    role="button"
    aria-label={isAr ? 'مقارنة الشاهد السالب بالماء المقطر' : 'Toggle negative dH₂O reference rack'}
  >
    <rect
      x="-90"
      y="-46"
      width="180"
      height="92"
      rx="13"
      fill={expanded ? '#ECFDF5' : '#FFFFFF'}
      stroke={expanded ? '#059669' : '#94A3B8'}
      strokeWidth={expanded ? '2' : '1.6'}
    />
    {/* Header with strict LTR isolation for dH₂O */}
    <text x="0" y="-27" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#0F172A">
      {isAr ? (
        <>
          شاهد سالب (<tspan direction="ltr" unicodeBidi="isolate">dH₂O</tspan>)
        </>
      ) : (
        'Negative Control (dH₂O)'
      )}
    </text>

    {/* Mini metallic rack base behind 4 tiny tubes */}
    <rect x="-72" y="13" width="144" height="6" rx="3" fill="#475569" opacity="0.85" />
    <rect x="-70" y="-12" width="140" height="4" rx="2" fill="#94A3B8" opacity="0.7" />

    {NEG_REF_COLORS.map((item, idx) => {
      const tx = -54 + idx * 36;
      return (
        <g key={item.key} transform={`translate(${tx}, -2)`}>
          {/* Glass tube silhouette */}
          <rect x="-7" y="-16" width="14" height="32" rx="6" fill="#F8FAFC" stroke="#475569" strokeWidth="1.2" />
          {/* Baseline negative reagent color */}
          <rect x="-5.5" y="-2" width="11" height="16.5" rx="4.5" fill={item.fill} opacity={expanded ? 0.96 : 0.72} />
          {/* Gloss streak */}
          <rect x="-3.5" y="-12" width="2" height="22" rx="1" fill="#FFFFFF" opacity="0.55" />
          {/* Tiny color label when expanded */}
          {expanded && (
            <text x="0" y="29" textAnchor="middle" fontSize="8.8" fontWeight="800" fill="#0F172A">
              {isAr ? item.ar : item.en}
            </text>
          )}
        </g>
      );
    })}

    {/* Compact CTA footer pill when collapsed */}
    {!expanded && (
      <g transform="translate(0, 30)">
        <rect x="-54" y="-9.5" width="108" height="18" rx="9" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1" />
        <text x="0" y="3.5" textAnchor="middle" fontSize="10.2" fontWeight="900" fill="#0369A1">
          {isAr ? 'اضغط للمقارنة' : 'Tap to compare'}
        </text>
      </g>
    )}
  </g>
);

/* -------------------------------------------------------------------------- */
/* 3. BoilingWaterBathSVG (Brand-Neutral 95.0 °C Bath w/ Physical START Pad)  */
/* -------------------------------------------------------------------------- */

export interface BoilingWaterBathSVGProps {
  x: number;
  y: number;
  tempC: number;
  boilSeconds: number;
  running: boolean;
  hasTubeInside: boolean;
  dropHighlight?: boolean;
  isAr: boolean;
  onTogglePower: () => void;
  testId?: string;
}

export const BoilingWaterBathSVG: React.FC<BoilingWaterBathSVGProps> = ({
  x,
  y,
  tempC,
  boilSeconds,
  running,
  hasTubeInside,
  dropHighlight = false,
  isAr,
  onTogglePower,
  testId = 'bio-water-bath',
}) => {
  const timerStr = formatTimerClock(boilSeconds);
  const done = boilSeconds >= 180;

  return (
    <g data-testid={testId} transform={`translate(${x}, ${y})`}>
      {/* Ground bench shadow */}
      <ellipse cx="0" cy="126" rx="76" ry="8" fill="rgba(15,23,42,0.18)" />

      {/* Rubber instrument feet */}
      <rect x="-64" y="114" width="18" height="10" rx="3" fill="#0F172A" />
      <rect x="46" y="114" width="18" height="10" rx="3" fill="#0F172A" />

      {/* Recessed stainless-steel thermal well rim (accepts clamped tube!) */}
      <rect
        x="-62"
        y="-4"
        width="124"
        height="34"
        rx="10"
        fill={dropHighlight ? '#BAE6FD' : '#CBD5E1'}
        stroke={dropHighlight ? '#0284C7' : '#475569'}
        strokeWidth={dropHighlight ? 3 : 2}
        strokeDasharray={dropHighlight ? '5 3' : undefined}
      />
      <rect x="-52" y="2" width="104" height="22" rx="6" fill="#0C4A6E" opacity="0.88" />
      {/* Shimmering hot water surface inside well */}
      <rect x="-49" y="5" width="98" height="16" rx="4" fill="#0EA5E9" opacity="0.62" />

      {/* Rising steam wisps when running or hot */}
      {(running || hasTubeInside) && (
        <g pointerEvents="none" opacity={running ? 0.78 : 0.35}>
          <path d="M -26,0 Q -32,-16 -22,-28 T -26,-52" fill="none" stroke="#E2E8F0" strokeWidth="3.5" strokeLinecap="round">
            <animate attributeName="opacity" values="0.15;0.75;0.05" dur="2.1s" repeatCount="indefinite" />
          </path>
          <path d="M 0,-2 Q 6,-18 -4,-34 T 2,-58" fill="none" stroke="#F1F5F9" strokeWidth="3.5" strokeLinecap="round">
            <animate attributeName="opacity" values="0.2;0.8;0.05" dur="1.75s" begin="0.4s" repeatCount="indefinite" />
          </path>
          <path d="M 26,0 Q 32,-14 22,-28 T 28,-50" fill="none" stroke="#E2E8F0" strokeWidth="3" strokeLinecap="round">
            <animate attributeName="opacity" values="0.12;0.7;0.05" dur="2.4s" begin="0.8s" repeatCount="indefinite" />
          </path>
        </g>
      )}

      {/* Main powder-coated benchtop chassis */}
      <path
        d="M -68,26 L 68,26 A 8,8 0 0 1 76,34 L 76,108 A 8,8 0 0 1 68,116 L -68,116 A 8,8 0 0 1 -76,108 L -76,34 A 8,8 0 0 1 -68,26 Z"
        fill="#E2E8F0"
        stroke="#475569"
        strokeWidth="2"
      />
      <rect x="-70" y="32" width="140" height="7" rx="3" fill="#CBD5E1" />

      {/* Slanted dark control fascia */}
      <rect x="-64" y="45" width="128" height="60" rx="8" fill="#0F172A" stroke="#334155" strokeWidth="1.6" />

      {/* Title label on fascia (strict bidi isolation) */}
      <text x="0" y="56" textAnchor="middle" fontSize="8.2" fontWeight="800" fill="#CBD5E1">
        {isAr ? (
          <>
            حمام مائي • <tspan direction="ltr" unicodeBidi="isolate">95.0 °C</tspan>
          </>
        ) : (
          <tspan direction="ltr" unicodeBidi="isolate">WATER BATH • 95.0 °C</tspan>
        )}
      </text>

      {/* Dual LED readout screen */}
      <rect x="-56" y="61" width="70" height="35" rx="5" fill="#020617" stroke="#1E293B" strokeWidth="1.2" />
      <text x="-50" y="75" fontSize="10.5" fontWeight="900" fontFamily="monospace" fill="#FB923C" direction="ltr">
        {`${tempC.toFixed(1)} °C`}
      </text>
      <text
        x="-50"
        y="90"
        fontSize="9.8"
        fontWeight="900"
        fontFamily="monospace"
        fill={done ? '#34D399' : '#38BDF8'}
        direction="ltr"
      >
        {`${timerStr} / 3:00`}
      </text>
      {/* Heating indicator LED */}
      <circle cx="6" cy="71" r="3.4" fill={running ? '#EF4444' : done ? '#10B981' : '#334155'}>
        {running && <animate attributeName="opacity" values="1;0.35;1" dur="0.9s" repeatCount="indefinite" />}
      </circle>

      {/* Physical ON-DEVICE tactile START / STOP SVG pad */}
      <g
        data-testid="bio-bath-power-btn"
        onClick={(e) => {
          e.stopPropagation();
          onTogglePower();
        }}
        role="button"
        tabIndex={0}
        aria-label={running ? 'Stop water bath' : 'Start water bath'}
        style={{ cursor: 'pointer' }}
      >
        <rect
          x="20"
          y="61"
          width="38"
          height="35"
          rx="6"
          fill={running ? '#DC2626' : done ? '#059669' : '#0284C7'}
          stroke={running ? '#FCA5A5' : '#7DD3FC'}
          strokeWidth="1.8"
        />
        <text
          x="39"
          y="77"
          textAnchor="middle"
          fontSize="8.6"
          fontWeight="900"
          fill="#FFFFFF"
          direction="ltr"
        >
          {running ? 'STOP' : done ? 'DONE' : 'START'}
        </text>
        <text
          x="39"
          y="89"
          textAnchor="middle"
          fontSize="6.8"
          fontWeight="800"
          fill="#E0F2FE"
        >
          {running ? (isAr ? 'إيقاف' : 'HOLD') : done ? (isAr ? 'مكتمل' : 'OK') : isAr ? 'تشغيل' : 'HEAT'}
        </text>
      </g>

      {/* Simmering indicator bar */}
      {running && (
        <rect x="-56" y="99" width={Math.min(112, (boilSeconds / 180) * 112)} height="3" rx="1.5" fill="#F97316" />
      )}
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. TestTubeClampSVG (Wooden Handle + Spring Wire Clamp)                    */
/* -------------------------------------------------------------------------- */

export interface TestTubeClampSVGProps {
  x: number;
  y: number;
  attached?: boolean;
  dragging?: boolean;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  testId?: string;
}

export const TestTubeClampSVG: React.FC<TestTubeClampSVGProps> = ({
  x,
  y,
  attached = false,
  dragging = false,
  onPointerDown,
  testId = 'bio-tube-clamp',
}) => (
  <g
    data-testid={testId}
    transform={`translate(${x}, ${y}) rotate(${attached ? -12 : -22}) scale(${dragging ? 1.08 : 1})`}
    onPointerDown={onPointerDown}
    style={{ cursor: 'grab' }}
    role="button"
    aria-label="Wooden test tube clamp"
  >
    {/* Wire spring jaws */}
    <path
      d="M -20,-8 L -2,-3 C 4,-3 12,-5 18,-5 L 18,5 C 12,5 4,3 -2,3 L -20,8"
      fill="none"
      stroke="#64748B"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Jaw grip pads */}
    <rect x="-22" y="-12" width="6" height="24" rx="2.5" fill="#94A3B8" stroke="#334155" strokeWidth="1.2" />
    {/* Turned wooden handle */}
    <rect x="18" y="-6.5" width="46" height="13" rx="5.5" fill="#B45309" stroke="#78350F" strokeWidth="1.5" />
    <line x1="25" y1="-2" x2="57" y2="-2" stroke="#D97706" strokeWidth="1.5" opacity="0.6" />
    <circle cx="57" cy="0" r="2.2" fill="#78350F" />
  </g>
);

/* -------------------------------------------------------------------------- */
/* 5. BenedictScaleLegendSVG (5-Tube Authentic Quantitative Color Ramp)       */
/* -------------------------------------------------------------------------- */

export const BenedictScaleLegendSVG: React.FC<{ isAr: boolean }> = ({ isAr }) => {
  const stops = [
    { key: '-', color: '#0284C7', bottom: null, lblAr: 'أزرق', badge: '0%', lblEn: 'Blue' },
    { key: '+', color: '#16A34A', bottom: '#15803D', lblAr: 'أخضر', badge: '+', lblEn: 'Green' },
    { key: '++a', color: '#EAB308', bottom: '#CA8A04', lblAr: 'أصفر', badge: '++', lblEn: 'Yellow' },
    { key: '++b', color: '#EA580C', bottom: '#C2410C', lblAr: 'برتقالي', badge: '++', lblEn: 'Orange' },
    { key: '+++', color: '#DC2626', bottom: '#991B1B', lblAr: 'قرميدي', badge: '+++', lblEn: 'Brick' },
  ];

  return (
    <svg
      viewBox="0 0 260 62"
      className="w-full h-auto"
      direction="ltr"
      role="img"
      aria-label={isAr ? 'تدرّج ألوان كاشف Benedict' : 'Benedict color gradient scale'}
    >
      <rect x="0" y="0" width="260" height="62" rx="8" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
      {stops.map((st, idx) => {
        const cx = 26 + idx * 52;
        return (
          <g key={st.key} transform={`translate(${cx}, 6)`}>
            <rect x="-10" y="2" width="20" height="28" rx="7" fill={st.color} stroke="#475569" strokeWidth="1.2" />
            {st.bottom && (
              <rect x="-9" y="21" width="18" height="8" rx="4" fill={st.bottom} opacity="0.95" />
            )}
            <rect x="-7" y="4" width="3" height="18" rx="1.5" fill="rgba(255,255,255,0.45)" />
            <text x="0" y="41" textAnchor="middle" fontSize="7.2" fontWeight="800" fill="#0F172A">
              {isAr ? st.lblAr : st.lblEn}
            </text>
            <text
              x="0"
              y="50.5"
              textAnchor="middle"
              fontSize="6.8"
              fontWeight="900"
              fill={st.key === '-' ? '#0369A1' : '#334155'}
              direction="ltr"
              unicodeBidi="isolate"
            >
              {`(${st.badge})`}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. BiomoleculesRealityBridgeCard (Scene 4 ONLY — Honest Atlas Attribution) */
/* -------------------------------------------------------------------------- */

export interface BiomoleculesRealityBridgeCardProps {
  mode: LabMode;
  submitted: boolean;
  lang: Language;
}

export const BiomoleculesRealityBridgeCard: React.FC<BiomoleculesRealityBridgeCardProps> = ({
  mode,
  submitted,
  lang,
}) => {
  const isAr = lang === 'ar';
  const isLocked = mode === 'exam' && !submitted;
  const [activeSlot, setActiveSlot] = useState<'benedict' | 'biuret' | 'lugol-sudan'>('benedict');
  const [imgStatus, setImgStatus] = useState<Record<string, AtlasImageStatus>>({
    benedict: 'loading',
    biuret: 'loading',
    'lugol-sudan': 'loading',
  });

  const renderSchematic = (slotId: 'benedict' | 'biuret' | 'lugol-sudan') => {
    if (slotId === 'benedict') {
      return <BenedictScaleLegendSVG isAr={isAr} />;
    }
    if (slotId === 'biuret') {
      return (
        <svg viewBox="0 0 220 76" className="w-full h-auto" direction="ltr" role="img" aria-label="Biuret comparison schematic">
          <rect width="220" height="76" rx="8" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
          {/* Negative */}
          <g transform="translate(65, 10)">
            <rect x="-14" y="2" width="28" height="44" rx="10" fill="#60A5FA" stroke="#334155" strokeWidth="1.5" />
            <text x="0" y="60" textAnchor="middle" fontSize="8" fontWeight="800" fill="#0F172A">
              {isAr ? 'أزرق (−)' : 'Blue (−)'}
            </text>
          </g>
          {/* Positive */}
          <g transform="translate(155, 10)">
            <rect x="-14" y="2" width="28" height="44" rx="10" fill="#7C3AED" stroke="#334155" strokeWidth="1.5" />
            <text x="0" y="60" textAnchor="middle" fontSize="8" fontWeight="800" fill="#4C1D95">
              {isAr ? 'بنفسجي (+)' : 'Violet (+)'}
            </text>
          </g>
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 220 76" className="w-full h-auto" direction="ltr" role="img" aria-label="Lugol and Sudan III schematic">
        <rect width="220" height="76" rx="8" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
        {/* Lugol */}
        <g transform="translate(65, 10)">
          <rect x="-14" y="2" width="28" height="44" rx="10" fill="#1E1B4B" stroke="#334155" strokeWidth="1.5" />
          <text x="0" y="60" textAnchor="middle" fontSize="7.6" fontWeight="800" fill="#0F172A">
            Lugol (+)
          </text>
        </g>
        {/* Sudan III */}
        <g transform="translate(155, 10)">
          <rect x="-14" y="2" width="28" height="44" rx="10" fill="rgba(254,215,170,0.65)" stroke="#334155" strokeWidth="1.5" />
          <rect x="-13" y="8" width="26" height="11" rx="2" fill="#DC2626" />
          <text x="0" y="60" textAnchor="middle" fontSize="7.6" fontWeight="800" fill="#991B1B">
            Sudan III (+)
          </text>
        </g>
      </svg>
    );
  };

  return (
    <section
      data-testid="bio-reality-bridge"
      className="rounded-2xl border border-sky-200 bg-sky-50/60 p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-sky-600 text-white shrink-0">
            {isLocked ? (
              <Lock className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Microscope className="w-4 h-4" aria-hidden="true" />
            )}
          </span>
          <div>
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
              {isAr
                ? 'جسر الواقع المخبري – مقارنة الكواشف الحقيقية'
                : 'Reality Bridge – Real Assay Comparison'}
            </h3>
            <p className="text-[10.5px] font-semibold text-slate-600">
              {isAr
                ? 'مقارنة نتائجك مع المخطط الكيميائي والصور المرجعية الحقيقية'
                : 'Compare your tube colors against reference chemistry and real lab imagery'}
            </p>
          </div>
        </div>
      </div>

      {isLocked ? (
        <div
          data-testid="bio-reality-bridge-locked"
          className="rounded-xl border border-dashed border-amber-300 bg-amber-50/75 p-4 text-center space-y-1"
        >
          <p className="text-xs font-extrabold text-amber-950">
            {isAr
              ? 'وضع الامتحان يُقفل جسر الواقع حتى اعتماد النتيجة النهائية'
              : 'Exam Mode locks the Reality Bridge until final submission'}
          </p>
          <p className="text-[11px] font-semibold text-amber-800">
            {isAr
              ? 'أرسل قراءاتك وتعريف العيّنة المجهولة لفتح الصور والشروحات.'
              : 'Submit your readings and sample identification to unlock references.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {BIOMOLECULES_ATLAS_SLOTS.map((slot) => {
              const status = imgStatus[slot.id] ?? 'loading';
              const showCredit = shouldShowAtlasAttribution(status);
              const isSelected = activeSlot === slot.id;

              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setActiveSlot(slot.id)}
                  className={`text-start rounded-xl border p-2.5 space-y-2 transition-all cursor-pointer ${
                    isSelected
                      ? 'border-sky-500 bg-white ring-2 ring-sky-200'
                      : 'border-slate-200 bg-white/85 hover:border-sky-300'
                  }`}
                >
                  <div className="text-xs font-extrabold text-slate-900">
                    {renderChemBidi(isAr ? slot.title.ar : slot.title.en, isAr)}
                  </div>

                  {/* Hidden probe while loading; reveal full photo box strictly ONLY when status === 'loaded' */}
                  {status === 'loading' && (
                    <img
                      src={slot.src}
                      alt=""
                      aria-hidden="true"
                      loading="lazy"
                      onLoad={() => setImgStatus((p) => ({ ...p, [slot.id]: 'loaded' }))}
                      onError={() => setImgStatus((p) => ({ ...p, [slot.id]: 'missing' }))}
                      className="hidden"
                    />
                  )}
                  {status === 'loaded' && (
                    <div className="relative rounded-lg overflow-hidden bg-slate-100 border border-slate-200 aspect-[16/10] flex items-center justify-center">
                      <img
                        src={slot.src}
                        alt={isAr ? slot.title.ar : slot.title.en}
                        loading="lazy"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  )}

                  {/* Schematic diagram always crisp at full width */}
                  {renderSchematic(slot.id)}

                  {/* Honest attribution ONLY when real photo loaded; otherwise tiny compact footer pill */}
                  {showCredit ? (
                    <div className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                      <Eye className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <LtrToken>{slot.credit}</LtrToken>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1 rounded-md bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11.5px] font-semibold text-slate-500">
                      <span>
                        {isAr
                          ? 'رسم توضيحي • الصورة المرجعية قيد الإضافة'
                          : 'Diagram • Reference photo pending'}
                      </span>
                    </div>
                  )}

                  <p className="text-xs font-semibold text-slate-600 leading-relaxed">
                    {renderChemBidi(isAr ? slot.caption.ar : slot.caption.en, isAr)}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Interactive Hotspot Biochemistry Deep Dive */}
          <div className="rounded-xl border border-sky-200 bg-white p-3 text-[11px] font-semibold text-slate-800 leading-relaxed space-y-1">
            {activeSlot === 'benedict' && (
              <p>
                {isAr ? (
                  <>
                    <strong>فخ السكروز غير المرجع:</strong> تستهلك الرابطة الغليكوزيدية في السكروز مجموعتَي الألدهيد والكيتون الحرّتَين فلا يستطيع اختزال{' '}
                    <LtrToken>Cu²⁺</LtrToken> إلى <LtrToken>Cu₂O</LtrToken> حتى بعد الغليان لمدة{' '}
                    <LtrToken>3:00</LtrToken> دقائق! على العكس، يمتلك الغلوكوز واللاكتوز طرفاً مرجِعاً حراً.
                  </>
                ) : (
                  <>
                    <strong>Non-reducing Sucrose Trap:</strong> Sucrose locks both reactive anomeric carbons inside its glycosidic bond, so it cannot reduce{' '}
                    <LtrToken>Cu²⁺</LtrToken> to brick-red <LtrToken>Cu₂O</LtrToken> even after boiling 3:00 min.
                  </>
                )}
              </p>
            )}
            {activeSlot === 'biuret' && (
              <p>
                {isAr ? (
                  <>
                    <strong>شرط الرابطتَين الببتيديتَين:</strong> يحتاج معقد{' '}
                    <LtrToken>Biuret</LtrToken> (<LtrToken>CuSO₄ / NaOH</LtrToken>) إلى{' '}
                    <LtrToken>≥ 2</LtrToken> رابطة ببتيدية (ثلاثي ببتيد فأكثر) عند حرارة الغرفة؛ لذا تعطي الأحماض الأمينية الحرة نتيجة سلبية (أزرق).
                  </>
                ) : (
                  <>
                    <strong>Peptide Bond Rule:</strong> The violet coordination complex requires{' '}
                    <LtrToken>≥ 2</LtrToken> peptide bonds at room temperature; free amino acids stay pale blue.
                  </>
                )}
              </p>
            )}
            {activeSlot === 'lugol-sudan' && (
              <p>
                {isAr ? (
                  <>
                    <strong>انحسار لون اليود بالحرارة وتوزّع الدهون:</strong> تسخين أنبوب{' '}
                    <LtrToken>Lugol</LtrToken> يفكك حلزون الأميلوز عكسياً فتخرج أيونات{' '}
                    <LtrToken>I₃⁻</LtrToken> ويبهت اللون إلى الكهرماني، ثم يعود عند التبريد. أما صبغة{' '}
                    <LtrToken>Sudan III</LtrToken> فهي محبة للدهون فتذوب في الطور غير القطبي مكوّنةً حلقة حمراء-برتقالية علوية.
                  </>
                ) : (
                  <>
                    <strong>Heat-Reversible Helix &amp; Dye Partitioning:</strong> Boiling unwinds the amylose helix, expelling{' '}
                    <LtrToken>I₃⁻</LtrToken> until cooled. Lipophilic <LtrToken>Sudan III</LtrToken> dissolves preferentially in nonpolar oil droplets to form a floating red-orange layer.
                  </>
                )}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

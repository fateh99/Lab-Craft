import React, { useId, useState } from 'react';
import { Lock, Sparkles } from 'lucide-react';
import type { Language } from '../../types/lab';
import type { LabMode } from '../../types/labDiagnostics';
import { renderChemBidi } from '../common/ChemText';
import {
  BRADFORD_ATLAS_SLOTS,
  BRADFORD_INCUBATION_FULL_SEC,
  BRADFORD_LAMBDA_MAX_NM,
  BRADFORD_LAMBDA_MIN_NM,
  BRADFORD_STANDARDS,
  computeBradfordLiquidStyle,
  computeBradfordRawVsWater,
  formatBradfordClock,
  shouldShowBradfordAtlasAttribution,
  type AtlasLoadStatus,
  type BradfordCuvetteKind,
  type BradfordTubeState,
} from './bradfordEngine';

/* -------------------------------------------------------------------------- */
/* 1. BradfordCuvetteSVG (1.00 cm / 0.50 cm narrow trap / stained trap)       */
/*    Supports continuous two-phase mixing blend, meniscus slosh, radial      */
/*    progress ring, foam bubbles artifact, and tap-rejection micro-hint.     */
/* -------------------------------------------------------------------------- */

export interface BradfordCuvetteSVGProps {
  x?: number;
  y?: number;
  scale?: number;
  label: string;
  subLabel?: string;
  kind?: BradfordCuvetteKind;
  sampleUl: number;
  bufferUl?: number;
  coomassieMl: number;
  concMgMl: number;
  mixed?: boolean;
  /** 0 (two-phase unmixed) .. 1 (homogeneous mixed) */
  mixProgress?: number;
  elapsedSec?: number;
  recordedA?: number | null;
  tiltDeg?: number;
  /** Independent liquid meniscus lag angle during drag mixing */
  sloshAngle?: number;
  /** Show compact radial mixing progress ring next to cuvette while dragging */
  showMixRing?: boolean;
  /** Render meniscus protein foam/micro-bubbles from violent shaking */
  hasFoam?: boolean;
  /** Show subtle drag-back-and-forth hint when user merely taps cuvette */
  showTapHint?: boolean;
  /** Arabic locale for micro-hint text */
  isAr?: boolean;
  highlight?: boolean;
  isRead?: boolean;
  isOverRange?: boolean;
  testId?: string;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerMove?: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerUp?: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerCancel?: (e: React.PointerEvent<SVGGElement>) => void;
}

export const BradfordCuvetteSVG: React.FC<BradfordCuvetteSVGProps> = ({
  x = 0,
  y = 0,
  scale = 1,
  label,
  subLabel,
  kind = 'clean-1cm',
  sampleUl,
  bufferUl = 0,
  coomassieMl,
  concMgMl,
  mixed = true,
  mixProgress,
  elapsedSec = BRADFORD_INCUBATION_FULL_SEC,
  recordedA = null,
  tiltDeg = 0,
  sloshAngle = 0,
  showMixRing = false,
  hasFoam = false,
  showTapHint = false,
  isAr = true,
  highlight = false,
  isRead = false,
  isOverRange = false,
  testId = 'bradford-cuvette',
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
}) => {
  const uid = useId().replace(/:/g, '');
  const isNarrow = kind === 'narrow-05cm';
  const isStained = kind === 'stained-1cm';
  const isWater = kind === 'water-ref';

  const totalSampleUl = sampleUl + bufferUl;
  const fillFrac = isWater
    ? 0.85
    : Math.max(0, Math.min(1, (totalSampleUl / 100) * 0.14 + (coomassieMl / 1.5) * 0.86));
  const liqHeight = 52 * fillFrac;
  const liqY = 64 - liqHeight;

  const effectiveMix = Math.max(0, Math.min(1, mixProgress ?? (mixed ? 1 : 0)));
  const hasTwoPhase = !isWater && coomassieMl >= 0.45 && totalSampleUl >= 35 && effectiveMix < 0.99;

  const liquid = isWater
    ? { fill: '#E0F2FE', topSurface: '#BAE6FD', opacity: 0.72, isClear: true }
    : computeBradfordLiquidStyle(concMgMl, coomassieMl, totalSampleUl, elapsedSec, effectiveMix >= 0.98);

  // Unmixed upper reddish-brown Coomassie layer fades as mixProgress -> 1
  const unmixedStyle = computeBradfordLiquidStyle(0, coomassieMl, 0, elapsedSec, true);

  // Inner cavity width: narrow 0.50 cm is visibly half width!
  const cavityW = isNarrow ? 12 : 24;
  const cavityX = -cavityW / 2;

  // Radial progress ring geometry
  const ringR = 11.5;
  const ringCirc = 2 * Math.PI * ringR;
  const ringDashOffset = ringCirc * (1 - effectiveMix);

  const meniscusRot = -tiltDeg * 0.45 + sloshAngle * 0.65;

  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale}) rotate(${tiltDeg}, 0, 34)`}
      data-testid={testId}
      data-kind={kind}
      data-mix-progress={effectiveMix.toFixed(2)}
      data-has-foam={hasFoam ? 'true' : 'false'}
      style={{ touchAction: 'none', userSelect: 'none', cursor: onPointerDown ? 'grab' : 'default' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
      <defs>
        <clipPath id={`bcuvClip-${uid}`}>
          <rect x={cavityX} y="10" width={cavityW} height="54" rx="1.5" />
        </clipPath>
        <linearGradient id={`bcuvGlass-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(226,232,240,0.78)" />
          <stop offset="25%" stopColor="rgba(255,255,255,0.34)" />
          <stop offset="75%" stopColor="rgba(255,255,255,0.16)" />
          <stop offset="100%" stopColor="rgba(203,213,225,0.78)" />
        </linearGradient>
      </defs>

      {/* Generous invisible pointer hitbox for effortless mobile grab */}
      <rect x="-24" y="-2" width="48" height="82" fill="transparent" />

      {/* Highlight ring */}
      {highlight && (
        <rect
          x="-20"
          y="2"
          width="40"
          height="68"
          rx="7"
          fill="none"
          stroke="#0284C7"
          strokeWidth="2.4"
          strokeDasharray="4 3"
        />
      )}

      {/* Bench contact shadow */}
      <ellipse cx="0" cy="68.5" rx="15" ry="3.2" fill="rgba(15,23,42,0.19)" />

      {/* Outer plastic PMMA/PS body */}
      <rect
        x="-15"
        y="7"
        width="30"
        height="59"
        rx="2.6"
        fill={`url(#bcuvGlass-${uid})`}
        stroke={isStained ? '#1D4ED8' : isNarrow ? '#64748B' : '#475569'}
        strokeWidth={isStained ? 1.9 : 1.5}
      />

      {/* Narrow 0.50 cm thick semi-micro side walls (clearly realistic optical cue) */}
      {isNarrow && (
        <>
          <rect x="-14" y="8.5" width="7.8" height="56" fill="rgba(148,163,184,0.62)" />
          <rect x="6.2" y="8.5" width="7.8" height="56" fill="rgba(148,163,184,0.62)" />
        </>
      )}

      {/* Liquid inside optical cavity */}
      <g clipPath={`url(#bcuvClip-${uid})`}>
        {fillFrac > 0.01 && (
          <g transform={`rotate(${meniscusRot}, 0, ${Math.max(16, liqY + 6)})`}>
            {/* Base homogeneous / final blended color */}
            <rect
              x={cavityX - 10}
              y={liqY}
              width={cavityW + 20}
              height={liqHeight + 26}
              fill={liquid.fill}
              opacity={hasTwoPhase ? 0.28 + 0.72 * effectiveMix : liquid.opacity}
            />

            {/* Two-phase unmixed state: reddish-brown dye over pale protein layer */}
            {hasTwoPhase && (
              <g opacity={1 - effectiveMix}>
                <rect
                  x={cavityX - 10}
                  y={liqY}
                  width={cavityW + 20}
                  height={Math.max(8, liqHeight * 0.74)}
                  fill={unmixedStyle.fill}
                  opacity="0.92"
                />
                {/* Soft mixing interface ribbon */}
                <rect
                  x={cavityX - 10}
                  y={liqY + Math.max(8, liqHeight * 0.72)}
                  width={cavityW + 20}
                  height="6"
                  fill={concMgMl > 0.15 ? '#0F766E' : '#B45309'}
                  opacity="0.45"
                />
                <rect
                  x={cavityX - 10}
                  y={liqY + Math.max(12, liqHeight * 0.76)}
                  width={cavityW + 20}
                  height={liqHeight * 0.4 + 20}
                  fill="#DBEAFE"
                  opacity="0.88"
                />
              </g>
            )}

            {/* Meniscus highlight ellipse */}
            <ellipse
              cx="0"
              cy={liqY}
              rx={cavityW * 0.72}
              ry="2.5"
              fill={hasTwoPhase && effectiveMix < 0.45 ? unmixedStyle.topSurface : liquid.topSurface}
            />

            {/* Protein foam / micro-bubbles trapped by violent shaking */}
            {hasFoam && (
              <g opacity="0.92" data-testid={`${testId}-foam`}>
                <rect
                  x={cavityX - 6}
                  y={liqY - 2.6}
                  width={cavityW + 12}
                  height="4.4"
                  rx="2"
                  fill="rgba(255,255,255,0.82)"
                />
                <circle cx={-cavityW * 0.32} cy={liqY + 1.2} r="1.6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.5" />
                <circle cx={0} cy={liqY + 2.4} r="1.9" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.5" />
                <circle cx={cavityW * 0.28} cy={liqY + 0.8} r="1.4" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.5" />
                <circle cx={-cavityW * 0.16} cy={liqY + 4.8} r="1.2" fill="rgba(255,255,255,0.85)" />
                <circle cx={cavityW * 0.18} cy={liqY + 5.6} r="1.1" fill="rgba(255,255,255,0.85)" />
              </g>
            )}
          </g>
        )}

        {/* Dye-stained reused cuvette bluish residue film along inner walls */}
        {isStained && (
          <g opacity="0.62">
            <rect x={cavityX} y="28" width="4.8" height="36" fill="#1D4ED8" />
            <rect x={cavityX + cavityW - 4.8} y="34" width="4.8" height="30" fill="#1E40AF" />
            <line x1="-9" y1="20" x2="8" y2="39" stroke="#93C5FD" strokeWidth="1.2" />
            <line x1="-6" y1="41" x2="10" y2="52" stroke="#BFDBFE" strokeWidth="1.1" />
          </g>
        )}
      </g>

      {/* Glass specular highlight */}
      <line x1="-9.5" y1="11" x2="-9.5" y2="61" stroke="rgba(255,255,255,0.65)" strokeWidth="1.6" strokeLinecap="round" />

      {/* Optical path arrow mark */}
      <polygon points="0,12 2.8,15.2 0,18.4 -2.8,15.2" fill="rgba(255,255,255,0.82)" stroke="#64748B" strokeWidth="0.6" />

      {/* Top lip */}
      <rect x="-16.5" y="5.5" width="33" height="3.2" rx="1.1" fill="#CBD5E1" stroke="#64748B" strokeWidth="0.85" />

      {/* Read / over-range status dot */}
      {isRead && (
        <>
          <circle
            cx="14"
            cy="9"
            r="6.2"
            fill={isOverRange ? '#E11D48' : '#059669'}
            stroke="#FFFFFF"
            strokeWidth="1.4"
          />
          <text x="14" y="12.2" textAnchor="middle" fontSize="8.4" fontWeight="900" fill="#FFFFFF">
            {isOverRange ? '!' : '✓'}
          </text>
        </>
      )}

      {/* Compact unmixed indicator dot when ready to shake */}
      {!isRead && !isWater && coomassieMl >= 1.2 && totalSampleUl >= 35 && effectiveMix < 1 && !showMixRing && (
        <g transform="translate(15, 7)">
          <circle r="5.5" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.3" />
          <text x="0" y="3" textAnchor="middle" fontSize="7.4" fontWeight="900" fill="#92400E">
            ↔
          </text>
        </g>
      )}

      {/* Compact mixed ✓ badge when finished */}
      {!isRead && !isWater && coomassieMl >= 1.2 && effectiveMix >= 1 && !showMixRing && (
        <g transform="translate(14, 9)">
          <circle r="5.6" fill={hasFoam ? '#F59E0B' : '#059669'} stroke="#FFFFFF" strokeWidth="1.2" />
          <text x="0" y="2.8" textAnchor="middle" fontSize="7.8" fontWeight="900" fill="#FFFFFF">
            {hasFoam ? '!' : '✓'}
          </text>
        </g>
      )}

      {/* Radial Mixing Progress Ring (visible while actively dragging) */}
      {showMixRing && (
        <g transform="translate(0, -14)" data-testid={`${testId}-mix-ring`}>
          <circle r={ringR + 1.5} fill="rgba(255,255,255,0.96)" stroke="#E2E8F0" strokeWidth="1" />
          <circle r={ringR} fill="none" stroke="#E2E8F0" strokeWidth="3.2" />
          <circle
            r={ringR}
            fill="none"
            stroke={effectiveMix >= 1 ? '#059669' : hasFoam ? '#D97706' : '#0284C7'}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeDasharray={ringCirc}
            strokeDashoffset={ringDashOffset}
            transform="rotate(-90)"
          />
          <text
            x="0"
            y="3.3"
            textAnchor="middle"
            fontSize="8.2"
            fontWeight="900"
            fill={effectiveMix >= 1 ? '#047857' : '#0F172A'}
            direction="ltr"
          >
            {effectiveMix >= 1 ? '✓' : `${Math.round(effectiveMix * 100)}%`}
          </text>
        </g>
      )}

      {/* Unobtrusive micro-hint shown ONLY after single tap (zero tap-to-shake) */}
      {showTapHint && !showMixRing && (
        <g transform="translate(0, -18)" data-testid={`${testId}-tap-hint`}>
          <rect x="-46" y="-12" width="92" height="20" rx="6" fill="#0F172A" opacity="0.94" />
          <text
            x="0"
            y="1.5"
            textAnchor="middle"
            fontSize="8.8"
            fontWeight="800"
            fill="#FDE047"
          >
            {isAr ? 'اسحب ↔ للمزج' : 'Drag ↔ to mix'}
          </text>
        </g>
      )}

      {/* Crisp high-contrast label beneath */}
      {label && (
        <text
          x="0"
          y="80.5"
          textAnchor="middle"
          fontSize="11.2"
          fontWeight="900"
          fill={isStained ? '#1E3A8A' : isNarrow ? '#B45309' : '#0F172A'}
          direction="ltr"
          unicodeBidi="isolate"
        >
          {label}
        </text>
      )}
      {subLabel && (
        <text
          x="0"
          y="92.5"
          textAnchor="middle"
          fontSize="9.2"
          fontWeight="700"
          fill="#334155"
          direction="ltr"
          unicodeBidi="isolate"
        >
          {subLabel}
        </text>
      )}
      {recordedA !== null && (
        <text
          x="0"
          y={subLabel ? '104' : '94'}
          textAnchor="middle"
          fontSize="10"
          fontWeight="900"
          fontFamily="monospace"
          fill={isOverRange ? '#BE123C' : '#047857'}
          direction="ltr"
          unicodeBidi="isolate"
        >
          {recordedA.toFixed(3)}
        </text>
      )}
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. CoomassieBottleSVG (Bold G-250 / 1.5 mL, no microscopic H3PO4 text)     */
/* -------------------------------------------------------------------------- */

export interface CoomassieBottleSVGProps {
  x: number;
  y: number;
  scale?: number;
  tiltDeg?: number;
  isPouring?: boolean;
  highlight?: boolean;
  lang: Language;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerMove?: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerUp?: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerCancel?: (e: React.PointerEvent<SVGGElement>) => void;
}

export const CoomassieBottleSVG: React.FC<CoomassieBottleSVGProps> = ({
  x,
  y,
  scale = 1,
  tiltDeg = 0,
  isPouring = false,
  highlight = false,
  lang,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
}) => {
  const isAr = lang === 'ar';
  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale}) rotate(${tiltDeg}, 0, -4)`}
      data-testid="coomassie-bottle"
      style={{ touchAction: 'none', userSelect: 'none', cursor: 'grab' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
      {/* Generous touch hitbox */}
      <rect x="-32" y="-36" width="64" height="90" fill="transparent" />

      {highlight && (
        <rect
          x="-32"
          y="-36"
          width="64"
          height="84"
          rx="11"
          fill="none"
          stroke="#D97706"
          strokeWidth="2.4"
          strokeDasharray="4 3"
        />
      )}

      {/* Grounded contact shadow */}
      <ellipse cx="0" cy="43" rx="24" ry="5" fill="rgba(15,23,42,0.22)" />

      {/* Amber bottle cap & neck */}
      <rect x="-11" y="-33" width="22" height="11" rx="2.6" fill="#1E293B" stroke="#0F172A" strokeWidth="1.2" />
      <line x1="-7" y1="-32" x2="-7" y2="-23" stroke="#475569" strokeWidth="1" />
      <line x1="-2" y1="-32" x2="-2" y2="-23" stroke="#475569" strokeWidth="1" />
      <line x1="3" y1="-32" x2="3" y2="-23" stroke="#475569" strokeWidth="1" />
      <line x1="8" y1="-32" x2="8" y2="-23" stroke="#475569" strokeWidth="1" />
      <rect x="-8.5" y="-22" width="17" height="10" fill="#92400E" stroke="#78350F" strokeWidth="1.2" />

      {/* Amber glass body */}
      <path
        d="M -9,-12 Q -25,-6 -25,10 L -25,36 Q -25,42 -18,42 L 18,42 Q 25,42 25,36 L 25,10 Q 25,-6 9,-12 Z"
        fill="#78350F"
        stroke="#451A03"
        strokeWidth="1.8"
      />
      {/* Reddish-brown liquid level inside */}
      <rect x="-21" y="10" width="42" height="29" rx="2.5" fill="#9A3412" opacity="0.92" />
      <line x1="-20" y1="-2" x2="-17" y2="33" stroke="rgba(255,237,213,0.42)" strokeWidth="2.4" strokeLinecap="round" />

      {/* Continuous pour stream when held tilted over rim */}
      {isPouring && (
        <g>
          <path
            d="M -2,-33 Q -22,-32 -28,22"
            fill="none"
            stroke="#9A3412"
            strokeWidth="4.2"
            strokeLinecap="round"
            opacity="0.92"
          />
          <path
            d="M -2,-33 Q -21,-31 -27,22"
            fill="none"
            stroke="#FDBA74"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.7"
          />
        </g>
      )}

      {/* High-contrast crisp cream label (bold G-250 + 1.5 mL, zero tiny text!) */}
      <rect x="-21" y="0" width="42" height="31" rx="3.5" fill="#FFFBEB" stroke="#D97706" strokeWidth="1.3" />
      <text
        x="0"
        y="14"
        textAnchor="middle"
        fontSize="11.2"
        fontWeight="900"
        fill="#78350F"
        direction="ltr"
        unicodeBidi="isolate"
      >
        G-250
      </text>
      <text
        x="0"
        y="26.5"
        textAnchor="middle"
        fontSize="9.8"
        fontWeight="800"
        fill="#9A3412"
        direction="ltr"
        unicodeBidi="isolate"
      >
        1.5 mL
      </text>

      <text x="0" y="56.5" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#78350F">
        {isAr ? 'كاشف برادفورد' : 'Bradford Dye'}
      </text>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. BradfordStandardBottleSVG (Larger, higher-contrast labels)              */
/* -------------------------------------------------------------------------- */

export const BradfordStandardBottleSVG: React.FC<{
  x: number;
  y: number;
  label: string;
  subLabel?: string;
  accent?: string;
  scale?: number;
  highlight?: boolean;
  testId?: string;
}> = ({ x, y, label, subLabel, accent = '#0284C7', scale = 1, highlight = false, testId }) => (
  <g transform={`translate(${x}, ${y}) scale(${scale})`} data-testid={testId}>
    {highlight && (
      <rect x="-21" y="-29" width="42" height="63" rx="8" fill="none" stroke={accent} strokeWidth="2.3" strokeDasharray="3 2" />
    )}
    <ellipse cx="0" cy="27" rx="14.5" ry="3.2" fill="rgba(15,23,42,0.18)" />
    {/* Cap */}
    <rect x="-8.5" y="-24" width="17" height="8" rx="2" fill={accent} stroke="#0F172A" strokeWidth="1.2" />
    {/* Microtube / Reagent vial body */}
    <rect x="-13" y="-16" width="26" height="41" rx="4.5" fill="#F8FAFC" stroke="#475569" strokeWidth="1.5" />
    <rect x="-10.5" y="1" width="21" height="21" rx="3" fill="#E0F2FE" opacity="0.92" />
    {/* Label band */}
    <rect x="-12" y="-8" width="24" height="15" rx="2" fill="#FFFFFF" stroke={accent} strokeWidth="1.1" />
    <text
      x="0"
      y="3.2"
      textAnchor="middle"
      fontSize="9.2"
      fontWeight="900"
      fill="#0F172A"
      direction="ltr"
      unicodeBidi="isolate"
    >
      {label}
    </text>
    {subLabel && (
      <text
        x="0"
        y="39"
        textAnchor="middle"
        fontSize="10"
        fontWeight="800"
        fill="#334155"
        direction="ltr"
        unicodeBidi="isolate"
      >
        {subLabel}
      </text>
    )}
  </g>
);

/* -------------------------------------------------------------------------- */
/* 4. BradfordMicropipetteSVG (Larger ergonomic plunger, crisp 100 µL window) */
/* -------------------------------------------------------------------------- */

export const BradfordMicropipetteSVG: React.FC<{
  x: number;
  y: number;
  scale?: number;
  hasTip: boolean;
  loadedVolumeUl: number;
  isDirtyTip?: boolean;
  highlight?: boolean;
  isDragging?: boolean;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerMove?: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerUp?: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerCancel?: (e: React.PointerEvent<SVGGElement>) => void;
}> = ({
  x,
  y,
  scale = 1,
  hasTip,
  loadedVolumeUl,
  isDirtyTip = false,
  highlight = false,
  isDragging = false,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
}) => (
  <g
    transform={`translate(${x}, ${y}) scale(${scale}) rotate(${isDragging ? -12 : 0})`}
    data-testid="bradford-micropipette"
    style={{ touchAction: 'none', userSelect: 'none', cursor: 'grab' }}
    onPointerDown={onPointerDown}
    onPointerMove={onPointerMove}
    onPointerUp={onPointerUp}
    onPointerCancel={onPointerCancel}
  >
    {highlight && (
      <rect x="-24" y="-54" width="48" height="108" rx="11" fill="none" stroke="#0284C7" strokeWidth="2.4" strokeDasharray="4 3" />
    )}
    {/* Invisible generous hitbox */}
    <rect x="-26" y="-52" width="52" height="106" fill="transparent" />

    {/* Plunger button cap */}
    <rect x="-7" y="-50" width="14" height="12" rx="3" fill="#0284C7" stroke="#0F172A" strokeWidth="1.3" />
    {/* Finger hook / ejector collar */}
    <rect x="-12" y="-38" width="24" height="6" rx="2.5" fill="#334155" />
    {/* Main handle body */}
    <rect x="-9" y="-32" width="18" height="39" rx="5" fill="#F1F5F9" stroke="#334155" strokeWidth="1.6" />
    {/* Digital volume readout window */}
    <rect x="-7" y="-23" width="14" height="16" rx="2.2" fill="#0F172A" />
    <text
      x="0"
      y="-11.5"
      textAnchor="middle"
      fontSize="8.6"
      fontWeight="900"
      fill="#38BDF8"
      fontFamily="monospace"
      direction="ltr"
      unicodeBidi="isolate"
    >
      {loadedVolumeUl > 0 ? loadedVolumeUl : '100'}
    </text>
    {/* Lower shaft cone */}
    <polygon points="-5.2,7 5.2,7 3.2,28 -3.2,28" fill="#94A3B8" stroke="#334155" strokeWidth="1.2" />
    {/* Attached sterile tip */}
    {hasTip && (
      <g data-testid="pipette-attached-tip">
        <polygon
          points="-4.6,27 4.6,27 1.2,49 -1.2,49"
          fill={isDirtyTip ? '#FDE68A' : 'rgba(224,242,254,0.92)'}
          stroke={isDirtyTip ? '#D97706' : '#0284C7'}
          strokeWidth="1.3"
        />
        {loadedVolumeUl > 0 && (
          <polygon points="-2.7,35 2.7,35 1.2,48 -1.2,48" fill="#0EA5E9" opacity="0.9" />
        )}
      </g>
    )}
  </g>
);

/* -------------------------------------------------------------------------- */
/* 5. BradfordTipBoxSVG & BradfordWasteBinSVG (Clean label clearance!)        */
/* -------------------------------------------------------------------------- */

export const BradfordTipBoxSVG: React.FC<{
  x: number;
  y: number;
  scale?: number;
  usedCount: number;
  lang: Language;
  highlight?: boolean;
}> = ({ x, y, scale = 1, usedCount, lang, highlight = false }) => {
  const isAr = lang === 'ar';
  const totalSlots = 12;
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`} data-testid="bradford-tip-box">
      {highlight && (
        <rect x="-39" y="-27" width="78" height="54" rx="9" fill="none" stroke="#0284C7" strokeWidth="2.4" strokeDasharray="4 3" />
      )}
      {/* Hinged translucent open lid slightly peeking above */}
      <rect x="-33" y="-25" width="66" height="8" rx="3" fill="#BAE6FD" stroke="#0284C7" strokeWidth="1.2" opacity="0.85" />
      {/* Outer tray */}
      <rect x="-34" y="-19" width="68" height="39" rx="6" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.8" />
      <rect x="-29" y="-14" width="58" height="29" rx="3.5" fill="#FFFFFF" stroke="#7DD3FC" strokeWidth="1.1" />
      {Array.from({ length: totalSlots }).map((_, idx) => {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        const cx = -20 + col * 13.3;
        const cy = -8 + row * 8.5;
        const empty = idx < usedCount;
        return (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r="3.4"
            fill={empty ? '#E2E8F0' : '#FACC15'}
            stroke={empty ? '#94A3B8' : '#CA8A04'}
            strokeWidth="1"
          />
        );
      })}
      {/* Label sits cleanly BELOW outer rim — zero overlap */}
      <text x="0" y="34" textAnchor="middle" fontSize="11.2" fontWeight="900" fill="#0369A1">
        {isAr ? 'رؤوس معقّمة' : 'Sterile Tips'}
      </text>
    </g>
  );
};

export const BradfordWasteBinSVG: React.FC<{
  x: number;
  y: number;
  scale?: number;
  count: number;
  lang: Language;
  highlight?: boolean;
}> = ({ x, y, scale = 1, count, lang, highlight = false }) => {
  const isAr = lang === 'ar';
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`} data-testid="bradford-waste-bin">
      {highlight && (
        <rect x="-32" y="-28" width="64" height="58" rx="9" fill="none" stroke="#E11D48" strokeWidth="2.4" strokeDasharray="4 3" />
      )}
      <ellipse cx="0" cy="24" rx="20" ry="3.5" fill="rgba(15,23,42,0.16)" />
      {/* Tapered body */}
      <polygon points="-23,-14 23,-14 18,23 -18,23" fill="#FFF1F2" stroke="#E11D48" strokeWidth="1.8" />
      {/* Hinged red flap lid */}
      <rect x="-25" y="-21" width="50" height="8" rx="2.5" fill="#BE123C" />
      <rect x="-13" y="-17.5" width="26" height="3" rx="1" fill="#FDA4AF" opacity="0.7" />
      {/* Readable counter badge */}
      <rect x="-12" y="-5" width="24" height="19" rx="4" fill="#FFE4E6" stroke="#FB7185" strokeWidth="1" />
      <text
        x="0"
        y="9.5"
        textAnchor="middle"
        fontSize="12"
        fontWeight="900"
        fill="#9F1239"
        direction="ltr"
        unicodeBidi="isolate"
      >
        {count > 0 ? `${count}` : '×'}
      </text>
      <text x="0" y="37" textAnchor="middle" fontSize="11.2" fontWeight="900" fill="#9F1239">
        {isAr ? 'نفايات الرؤوس' : 'Tip Waste'}
      </text>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. BradfordTimerPadSVG (Renamed مؤقت التحضين, Countdown 05:00 -> 00:00!)   */
/* -------------------------------------------------------------------------- */

export const BradfordTimerPadSVG: React.FC<{
  x: number;
  y: number;
  scale?: number;
  elapsedSec: number;
  running: boolean;
  lang: Language;
  highlight?: boolean;
  onToggle: () => void;
}> = ({ x, y, scale = 1, elapsedSec, running, lang, highlight = false, onToggle }) => {
  const isAr = lang === 'ar';
  const done = elapsedSec >= BRADFORD_INCUBATION_FULL_SEC;
  const remainingSec = Math.max(0, BRADFORD_INCUBATION_FULL_SEC - elapsedSec);
  const pct = Math.min(1, elapsedSec / BRADFORD_INCUBATION_FULL_SEC);

  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale})`}
      data-testid="bradford-timer-pad"
      role="button"
      tabIndex={0}
      aria-label={isAr ? 'مؤقت التحضين 5 دقائق' : '5-minute incubation timer'}
      style={{ cursor: 'pointer', touchAction: 'none' }}
      onPointerDown={(e) => {
        e.stopPropagation();
        onToggle();
      }}
    >
      {highlight && (
        <rect
          x="-88"
          y="-36"
          width="176"
          height="72"
          rx="14"
          fill="none"
          stroke="#059669"
          strokeWidth="2.8"
          strokeDasharray="5 3"
        />
      )}

      {/* Grounded bench shadow */}
      <rect x="-80" y="-28" width="160" height="62" rx="12" fill="rgba(15,23,42,0.18)" />
      {/* Benchtop chassis */}
      <rect
        x="-82"
        y="-31"
        width="164"
        height="62"
        rx="12"
        fill="#0F172A"
        stroke={done ? '#10B981' : '#334155'}
        strokeWidth="2.2"
      />
      {/* LCD recess */}
      <rect x="-73" y="-23" width="90" height="40" rx="6" fill="#020617" stroke="#1E293B" strokeWidth="1.2" />

      {/* Title & room-temp tag */}
      <text x="-28" y="-12" textAnchor="middle" fontSize="9.4" fontWeight="800" fill="#CBD5E1">
        {isAr ? 'مؤقت التحضين' : 'Incubation Timer'}
      </text>

      {/* Large LED countdown digits (05:00 -> 00:00) */}
      <text
        x="-28"
        y="11"
        textAnchor="middle"
        fontSize="21.5"
        fontWeight="900"
        fontFamily="monospace"
        fill={done ? '#34D399' : '#FDE047'}
        direction="ltr"
        unicodeBidi="isolate"
      >
        {formatBradfordClock(remainingSec)}
      </text>

      {/* Progress bar across lower housing */}
      <rect x="-73" y="21.5" width="146" height="5" rx="2.5" fill="#1E293B" />
      <rect
        x="-73"
        y="21.5"
        width={146 * pct}
        height="5"
        rx="2.5"
        fill={done ? '#10B981' : '#F59E0B'}
      />

      {/* Big unmistakable physical button pad: بدء / إيقاف / تم */}
      <rect
        x="24"
        y="-23"
        width="50"
        height="40"
        rx="8"
        fill={done ? '#059669' : running ? '#D97706' : '#0284C7'}
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="1.4"
      />
      <text x="49" y="-1" textAnchor="middle" fontSize="13.5" fontWeight="900" fill="#FFFFFF">
        {done
          ? isAr
            ? 'تم ✓'
            : 'DONE'
          : running
            ? isAr
              ? 'إيقاف'
              : 'STOP'
            : isAr
              ? 'بدء'
              : 'START'}
      </text>
      <text x="49" y="11" textAnchor="middle" fontSize="7.4" fontWeight="700" fill="rgba(255,255,255,0.9)">
        {isAr ? 'حرارة الغرفة' : 'Room Temp'}
      </text>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 7. BradfordSpectrumOverlaySVG (Peak label cleanly ABOVE crest, Exam-safe)  */
/* -------------------------------------------------------------------------- */

export const BradfordSpectrumOverlaySVG: React.FC<{
  lang: Language;
  currentLambdaNm: number;
  highlightPeak?: boolean;
  /** Hide bound blue curve in exam mode before student sweeps near 595 nm */
  showBoundCurve?: boolean;
}> = ({ lang, currentLambdaNm, highlightPeak = true, showBoundCurve = true }) => {
  const isAr = lang === 'ar';
  const W = 340;
  const H = 122;
  const padL = 28;
  const padR = 14;
  const padT = 30; // Generous headroom so 595 nm sits well above the crest!
  const padB = 22;
  const pW = W - padL - padR;
  const pH = H - padT - padB;
  const xMap = (nm: number) =>
    padL + ((nm - BRADFORD_LAMBDA_MIN_NM) / (BRADFORD_LAMBDA_MAX_NM - BRADFORD_LAMBDA_MIN_NM)) * pW;
  const yMap = (a: number) => padT + pH - (Math.min(1.4, Math.max(0, a)) / 1.4) * pH;

  const buildCurve = (c: number) => {
    const pts: string[] = [];
    for (let nm = 400; nm <= 700; nm += 6) {
      pts.push(`${xMap(nm).toFixed(1)},${yMap(computeBradfordRawVsWater(c, nm, 300)).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-full select-none"
      direction="ltr"
      data-testid="bradford-spectrum-overlay"
    >
      <rect width={W} height={H} rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />

      {/* Top isolated LTR legend (zero collision with curves!) */}
      <text x={padL + pW} y="15" textAnchor="end" fontSize="10.2" fontWeight="800" fill="#334155">
        <tspan direction="ltr" unicodeBidi="isolate" fill="#9A3412">
          {isAr ? '465 nm (بني)' : '465 nm (Brown)'}
        </tspan>
        <tspan dx="5" fill="#64748B">→</tspan>
        <tspan dx="5" direction="ltr" unicodeBidi="isolate" fill="#1D4ED8">
          {isAr ? '595 nm (أزرق)' : '595 nm (Blue)'}
        </tspan>
      </text>

      {/* Axes */}
      <line x1={padL} y1={padT} x2={padL} y2={padT + pH} stroke="#64748B" strokeWidth="1.2" />
      <line x1={padL} y1={padT + pH} x2={padL + pW} y2={padT + pH} stroke="#64748B" strokeWidth="1.2" />

      {/* Unbound brown curve (0.00 mg/mL) */}
      <polyline points={buildCurve(0.0)} fill="none" stroke="#B45309" strokeWidth="2.2" strokeDasharray="5 3" />

      {/* Bound blue curve (1.00 mg/mL) — can be hidden in exam mode until swept */}
      {showBoundCurve && (
        <polyline points={buildCurve(1.0)} fill="none" stroke="#1D4ED8" strokeWidth="2.6" />
      )}

      {/* Current λ marker */}
      <line
        x1={xMap(currentLambdaNm)}
        y1={padT - 2}
        x2={xMap(currentLambdaNm)}
        y2={padT + pH}
        stroke="#059669"
        strokeWidth="2"
        strokeDasharray="3 2"
      />

      {/* Unbound crest label safely above plot line */}
      <text
        x={xMap(465)}
        y={padT - 8}
        textAnchor="middle"
        fontSize="10"
        fontWeight="900"
        fill="#9A3412"
        direction="ltr"
        unicodeBidi="isolate"
      >
        465 nm
      </text>

      {/* Bound 595 nm peak label cleanly above curve crest with zero line crossing */}
      {highlightPeak && showBoundCurve && (
        <g data-testid="spectrum-peak-595-label">
          <rect x={xMap(595) - 24} y={padT - 19} width="48" height="15" rx="4" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="0.9" />
          <text
            x={xMap(595)}
            y={padT - 8}
            textAnchor="middle"
            fontSize="10.2"
            fontWeight="900"
            fill="#1D4ED8"
            direction="ltr"
            unicodeBidi="isolate"
          >
            595 nm
          </text>
        </g>
      )}

      {/* Bottom wavelength ticks */}
      <text x={padL} y={H - 6} textAnchor="start" fontSize="9.6" fontWeight="700" fill="#475569">400</text>
      <text x={xMap(550)} y={H - 6} textAnchor="middle" fontSize="9.6" fontWeight="700" fill="#475569">550 nm</text>
      <text x={padL + pW} y={H - 6} textAnchor="end" fontSize="9.6" fontWeight="700" fill="#475569">700</text>
    </svg>
  );
};

/* -------------------------------------------------------------------------- */
/* 8. BradfordColorScaleSVG (Training-Mode ONLY Reference Strip)              */
/* -------------------------------------------------------------------------- */

export const BradfordColorScaleSVG: React.FC<{ isAr: boolean }> = ({ isAr }) => (
  <div
    data-testid="bradford-color-scale"
    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 space-y-1"
  >
    <div className="flex items-center justify-between gap-2 text-[12px] font-extrabold text-slate-800">
      <span>
        {isAr ? (
          <>
            التركيز القياسي (<span dir="ltr" className="inline-block [unicode-bidi:isolate] font-lab-mono">mg/mL</span>)
          </>
        ) : (
          'Standard Conc. (mg/mL)'
        )}
      </span>
      <span dir="ltr" className="text-[11.5px] font-bold text-slate-500 [unicode-bidi:isolate]">
        S0 → S5
      </span>
    </div>

    <div className="grid grid-cols-6 gap-1.5" dir="ltr">
      {BRADFORD_STANDARDS.map((s) => {
        const style = computeBradfordLiquidStyle(s.concMgMl, 1.5, 100, 300, true);
        return (
          <div key={s.id} className="flex flex-col items-center gap-0.5">
            <div
              className="w-full h-5 rounded-md border border-slate-700/40 shadow-2xs"
              style={{ backgroundColor: style.fill }}
            />
            <span className="text-[12px] leading-none font-black font-lab-mono text-slate-900">
              {s.concMgMl.toFixed(2)}
            </span>
            <span className="text-[11px] leading-none font-bold text-slate-600">
              {s.id}
            </span>
          </div>
        );
      })}
    </div>

    <p className="text-[11.5px] font-bold text-sky-900 text-center leading-tight pt-0.5">
      {isAr
        ? 'يتحوّل اللون تدريجياً نحو الأزرق الساطع أثناء التحضين (5 دقائق)'
        : 'Color gradually shifts toward bright blue during the 5-minute incubation.'}
    </p>
  </div>
);

/* -------------------------------------------------------------------------- */
/* 9. BradfordRealityBridgeCard (Scene 4 ONLY — Honest Atlas Fallback)        */
/* -------------------------------------------------------------------------- */

export interface BradfordRealityBridgeCardProps {
  lang: Language;
  mode: LabMode;
  submitted: boolean;
}

export const BradfordRealityBridgeCard: React.FC<BradfordRealityBridgeCardProps> = ({
  lang,
  mode,
  submitted,
}) => {
  const isAr = lang === 'ar';
  const [activeId, setActiveId] = useState<'color-gradient' | 'calibration-curve' | 'cuvette-stain'>(
    'color-gradient'
  );
  const [statusById, setStatusById] = useState<Record<string, AtlasLoadStatus>>({});
  const isLocked = mode === 'exam' && !submitted;

  const active = BRADFORD_ATLAS_SLOTS.find((s) => s.id === activeId) ?? BRADFORD_ATLAS_SLOTS[0];

  const renderSchematic = (id: 'color-gradient' | 'calibration-curve' | 'cuvette-stain') => {
    if (id === 'color-gradient') {
      return (
        <svg viewBox="0 0 220 120" className="w-full h-full" direction="ltr">
          <rect width="220" height="120" fill="#F8FAFC" />
          {BRADFORD_STANDARDS.map((s, idx) => {
            const st = computeBradfordLiquidStyle(s.concMgMl, 1.5, 100, 300, true);
            const x = 16 + idx * 32;
            return (
              <g key={s.id}>
                <rect x={x} y="24" width="22" height="62" rx="3" fill={st.fill} stroke="#334155" strokeWidth="1" />
                <text x={x + 11} y="100" textAnchor="middle" fontSize="8" fontWeight="800" fill="#334155">
                  {s.concMgMl.toFixed(1)}
                </text>
              </g>
            );
          })}
          <text x="110" y="15" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#1E3A8A">
            465 nm → 595 nm (BSA)
          </text>
        </svg>
      );
    }
    if (id === 'calibration-curve') {
      return (
        <svg viewBox="0 0 220 120" className="w-full h-full" direction="ltr">
          <rect width="220" height="120" fill="#F8FAFC" />
          <line x1="28" y1="14" x2="28" y2="98" stroke="#334155" strokeWidth="1.5" />
          <line x1="28" y1="98" x2="202" y2="98" stroke="#334155" strokeWidth="1.5" />
          <line x1="28" y1="50" x2="202" y2="50" stroke="#E11D48" strokeWidth="1" strokeDasharray="4 3" />
          <line x1="28" y1="98" x2="180" y2="14" stroke="#0284C7" strokeWidth="1.8" strokeDasharray="3 3" />
          <path d="M 28,98 L 112,50 Q 156,34 198,29" fill="none" stroke="#1D4ED8" strokeWidth="2.6" />
          <circle cx="182" cy="32" r="4" fill="#E11D48" />
          <circle cx="104" cy="54" r="4" fill="#059669" />
          <text x="195" y="45" textAnchor="end" fontSize="7.5" fontWeight="800" fill="#BE123C">
            1.00 mg/mL
          </text>
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 220 120" className="w-full h-full" direction="ltr">
        <rect width="220" height="120" fill="#F8FAFC" />
        <rect x="26" y="20" width="38" height="72" rx="3" fill="#E0F2FE" stroke="#059669" strokeWidth="2" />
        <text x="45" y="106" textAnchor="middle" fontSize="7.8" fontWeight="800" fill="#047857">1.00 cm</text>
        <rect x="92" y="20" width="38" height="72" rx="3" fill="#E2E8F0" stroke="#D97706" strokeWidth="2" />
        <rect x="104" y="24" width="14" height="64" fill="#1D4ED8" opacity="0.5" />
        <text x="111" y="106" textAnchor="middle" fontSize="7.8" fontWeight="800" fill="#B45309">0.50 cm</text>
        <rect x="158" y="20" width="38" height="72" rx="3" fill="#DBEAFE" stroke="#1D4ED8" strokeWidth="2" />
        <rect x="162" y="44" width="8" height="44" fill="#1D4ED8" opacity="0.55" />
        <text x="177" y="106" textAnchor="middle" fontSize="7.8" fontWeight="800" fill="#1E3A8A">+0.110 A</text>
      </svg>
    );
  };

  return (
    <section
      data-testid="bradford-reality-bridge"
      className="rounded-2xl border border-blue-200 bg-gradient-to-br from-white via-sky-50/45 to-amber-50/35 p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              {isAr ? 'جسر الواقع المخبري' : 'Laboratory Reality Bridge'}
            </h3>
            <p className="text-xs font-semibold text-slate-500">
              {isAr
                ? 'اربط تحوّل صبغ Coomassie G-250 وتسطّح المنحنى بتطبيقات المختبر الحقيقي'
                : 'Connect Coomassie G-250 shifts, dye depletion, and cuvette choice to real benchwork'}
            </p>
          </div>
        </div>
        {isLocked && (
          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 border border-amber-300 px-2.5 py-1 text-xs font-extrabold text-amber-900">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            {isAr ? 'مقفل حتى التسليم' : 'Locked Until Submit'}
          </span>
        )}
      </div>

      {isLocked ? (
        <div
          data-testid="bradford-reality-bridge-locked"
          className="rounded-xl border border-dashed border-amber-300 bg-amber-50/80 p-4 text-center space-y-1"
        >
          <p className="text-sm font-extrabold text-amber-950">
            {isAr
              ? 'وضع الامتحان يقفل جسر الواقع حتى تسليم التقرير'
              : 'Exam Mode locks Reality Bridge until report submission'}
          </p>
          <p className="text-xs font-semibold text-amber-800">
            {isAr
              ? 'سلّم حساباتك أعلاه لفتح البطاقات التفسيرية ومقارنة نتيجتك بالمرجع.'
              : 'Submit your calculations above to unlock visual bench references.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {BRADFORD_ATLAS_SLOTS.map((slot) => {
              const status: AtlasLoadStatus = statusById[slot.id] ?? 'loading';
              const showReal = status === 'loaded';
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setActiveId(slot.id)}
                  className={`text-start rounded-xl border p-2 transition-all cursor-pointer ${
                    activeId === slot.id
                      ? 'border-blue-500 bg-white ring-2 ring-blue-200'
                      : 'border-slate-200 bg-white/85 hover:border-blue-300'
                  }`}
                >
                  {status === 'loading' && (
                    <img
                      src={slot.src}
                      alt=""
                      aria-hidden="true"
                      loading="lazy"
                      onLoad={() =>
                        setStatusById((prev) => ({ ...prev, [slot.id]: 'loaded' }))
                      }
                      onError={() =>
                        setStatusById((prev) => ({ ...prev, [slot.id]: 'missing' }))
                      }
                      className="hidden"
                    />
                  )}
                  {showReal && (
                    <div className="relative rounded-lg overflow-hidden bg-slate-100 aspect-[16/10] mb-1.5 flex items-center justify-center">
                      <img
                        src={slot.src}
                        alt={slot.title[lang]}
                        loading="lazy"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  )}
                  <div className="rounded-lg overflow-hidden bg-slate-50 border border-slate-200 mb-1.5">
                    {renderSchematic(slot.id)}
                  </div>
                  {shouldShowBradfordAtlasAttribution(status) ? (
                    <p className="text-[11px] font-semibold text-emerald-700 mb-1" dir="ltr">
                      {slot.creditLabel}
                    </p>
                  ) : (
                    <span className="inline-flex items-center rounded-md bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11.5px] font-semibold text-slate-500 mb-1">
                      {isAr
                        ? 'رسم توضيحي • الصورة المرجعية قيد الإضافة'
                        : 'Diagram • Reference photo pending'}
                    </span>
                  )}
                  <div className="text-xs font-extrabold text-slate-900">
                    {renderChemBidi(slot.title[lang], isAr)}
                  </div>
                  <div className="text-xs font-medium text-slate-600 leading-snug mt-0.5">
                    {renderChemBidi(slot.shortDesc[lang], isAr)}
                  </div>
                </button>
              );
            })}
          </div>
          <div className="rounded-xl border border-blue-200 bg-white p-3 text-[13px] font-semibold text-slate-700 leading-relaxed">
            {renderChemBidi(active.detail[lang], isAr)}
          </div>
        </div>
      )}
    </section>
  );
};

export type { BradfordTubeState };

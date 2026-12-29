import React, { useId, useState } from 'react';
import { Lock, Play, Pause, Sparkles } from 'lucide-react';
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
  elapsedSec?: number;
  recordedA?: number | null;
  tiltDeg?: number;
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
  elapsedSec = BRADFORD_INCUBATION_FULL_SEC,
  recordedA = null,
  tiltDeg = 0,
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

  const liquid = isWater
    ? { fill: '#E0F2FE', topSurface: '#BAE6FD', opacity: 0.7, isClear: true }
    : computeBradfordLiquidStyle(concMgMl, coomassieMl, totalSampleUl, elapsedSec, mixed);

  // Inner cavity width: narrow 0.50 cm is visibly half width!
  const cavityW = isNarrow ? 12 : 24;
  const cavityX = -cavityW / 2;

  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale}) rotate(${tiltDeg}, 0, 34)`}
      data-testid={testId}
      data-kind={kind}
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
          <stop offset="0%" stopColor="rgba(226,232,240,0.72)" />
          <stop offset="25%" stopColor="rgba(255,255,255,0.28)" />
          <stop offset="75%" stopColor="rgba(255,255,255,0.14)" />
          <stop offset="100%" stopColor="rgba(203,213,225,0.72)" />
        </linearGradient>
      </defs>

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
          strokeWidth="2.2"
          strokeDasharray="4 3"
        />
      )}

      {/* Bench shadow */}
      <ellipse cx="0" cy="69" rx="14" ry="3" fill="rgba(15,23,42,0.16)" />

      {/* Outer plastic PMMA/PS body */}
      <rect
        x="-15"
        y="7"
        width="30"
        height="59"
        rx="2.5"
        fill={`url(#bcuvGlass-${uid})`}
        stroke={isStained ? '#1D4ED8' : isNarrow ? '#D97706' : '#475569'}
        strokeWidth={isStained || isNarrow ? 1.8 : 1.4}
      />

      {/* Narrow 0.50 cm thick semi-micro side walls */}
      {isNarrow && (
        <>
          <rect x="-14" y="8.5" width="7.8" height="56" fill="rgba(148,163,184,0.52)" />
          <rect x="6.2" y="8.5" width="7.8" height="56" fill="rgba(148,163,184,0.52)" />
        </>
      )}

      {/* Liquid inside optical cavity */}
      <g clipPath={`url(#bcuvClip-${uid})`}>
        {fillFrac > 0.01 && (
          <g transform={`rotate(${-tiltDeg * 0.55}, 0, ${Math.max(16, liqY + 6)})`}>
            <rect
              x={cavityX - 8}
              y={liqY}
              width={cavityW + 16}
              height={liqHeight + 24}
              fill={liquid.fill}
              opacity={liquid.opacity}
            />
            <ellipse
              cx="0"
              cy={liqY}
              rx={cavityW * 0.65}
              ry="2.2"
              fill={liquid.topSurface}
            />
          </g>
        )}

        {/* Unmixed stratified layer cue (brown dye floating subtly over clear sample) */}
        {!mixed && coomassieMl >= 1.2 && totalSampleUl >= 45 && !isWater && (
          <rect
            x={cavityX}
            y="53"
            width={cavityW}
            height="11"
            fill="#1D4ED8"
            opacity="0.28"
          />
        )}

        {/* Dye-stained reused cuvette bluish residue film along inner walls */}
        {isStained && (
          <g opacity="0.58">
            <rect x={cavityX} y="30" width="4.5" height="34" fill="#1D4ED8" />
            <rect x={cavityX + cavityW - 4.5} y="36" width="4.5" height="28" fill="#1E40AF" />
            <line x1="-8" y1="22" x2="7" y2="38" stroke="#93C5FD" strokeWidth="1" />
            <line x1="-5" y1="42" x2="9" y2="51" stroke="#BFDBFE" strokeWidth="0.9" />
          </g>
        )}
      </g>

      {/* Glass specular highlight */}
      <line x1="-9" y1="11" x2="-9" y2="61" stroke="rgba(255,255,255,0.58)" strokeWidth="1.4" strokeLinecap="round" />

      {/* Optical arrow / mark */}
      <polygon points="0,12 2.6,15 0,18 -2.6,15" fill="rgba(255,255,255,0.78)" stroke="#64748B" strokeWidth="0.6" />

      {/* Top lip */}
      <rect x="-16" y="6" width="32" height="3" rx="1" fill="#CBD5E1" stroke="#64748B" strokeWidth="0.8" />

      {/* Check / over-range status dot */}
      {isRead && (
        <circle
          cx="13"
          cy="10"
          r="5"
          fill={isOverRange ? '#E11D48' : '#059669'}
          stroke="#FFFFFF"
          strokeWidth="1.2"
        />
      )}
      {isRead && (
        <text x="13" y="12.5" textAnchor="middle" fontSize="6.5" fontWeight="900" fill="#FFFFFF">
          {isOverRange ? '!' : '✓'}
        </text>
      )}

      {/* Label beneath */}
      {label && (
        <text
          x="0"
          y="78"
          textAnchor="middle"
          fontSize="8.8"
          fontWeight="900"
          fill={isStained ? '#1E3A8A' : isNarrow ? '#B45309' : '#0F172A'}
          direction="ltr"
        >
          {label}
        </text>
      )}
      {subLabel && (
        <text
          x="0"
          y="87.5"
          textAnchor="middle"
          fontSize="7.4"
          fontWeight="700"
          fill="#475569"
          direction="ltr"
        >
          {subLabel}
        </text>
      )}
      {recordedA !== null && (
        <text
          x="0"
          y={subLabel ? '96' : '88'}
          textAnchor="middle"
          fontSize="7.8"
          fontWeight="900"
          fontFamily="monospace"
          fill={isOverRange ? '#BE123C' : '#047857'}
          direction="ltr"
        >
          {recordedA.toFixed(3)}
        </text>
      )}
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. CoomassieBottleSVG (Dark Amber Light-Sensitive Reagent Bottle)          */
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
      {highlight && (
        <rect
          x="-30"
          y="-34"
          width="60"
          height="78"
          rx="10"
          fill="none"
          stroke="#D97706"
          strokeWidth="2.2"
          strokeDasharray="4 3"
        />
      )}

      {/* Shadow */}
      <ellipse cx="0" cy="40" rx="22" ry="4.5" fill="rgba(15,23,42,0.18)" />

      {/* Amber bottle cap & neck */}
      <rect x="-10" y="-30" width="20" height="10" rx="2.5" fill="#1E293B" stroke="#0F172A" strokeWidth="1.2" />
      <rect x="-8" y="-20" width="16" height="9" fill="#92400E" stroke="#78350F" strokeWidth="1.2" />

      {/* Amber glass body */}
      <path
        d="M -8,-11 Q -22,-6 -22,8 L -22,34 Q -22,39 -16,39 L 16,39 Q 22,39 22,34 L 22,8 Q 22,-6 8,-11 Z"
        fill="#78350F"
        stroke="#451A03"
        strokeWidth="1.6"
      />
      {/* Reddish-brown liquid level inside */}
      <rect x="-19" y="10" width="38" height="26" rx="2" fill="#9A3412" opacity="0.88" />
      <line x1="-18" y1="-2" x2="-15" y2="30" stroke="rgba(255,237,213,0.38)" strokeWidth="2.2" strokeLinecap="round" />

      {/* Pouring stream when tilted */}
      {isPouring && (
        <path
          d="M -1,-31 Q -18,-36 -28,-6"
          fill="none"
          stroke="#B45309"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      )}

      {/* High-contrast cream label */}
      <rect x="-18" y="0" width="36" height="26" rx="3" fill="#FFFBEB" stroke="#D97706" strokeWidth="1" />
      <text x="0" y="9" textAnchor="middle" fontSize="6.4" fontWeight="900" fill="#78350F" direction="ltr">
        Coomassie
      </text>
      <text x="0" y="16.5" textAnchor="middle" fontSize="6.6" fontWeight="900" fill="#9A3412" direction="ltr">
        G-250
      </text>
      <text x="0" y="23" textAnchor="middle" fontSize="5.4" fontWeight="700" fill="#78350F" direction="ltr">
        H₃PO₄ • 1.5 mL
      </text>

      <text x="0" y="51" textAnchor="middle" fontSize="8" fontWeight="800" fill="#78350F">
        {isAr ? 'كاشف برادفورد' : 'Bradford Dye'}
      </text>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. BradfordStandardBottleSVG                                               */
/* -------------------------------------------------------------------------- */

export const BradfordStandardBottleSVG: React.FC<{
  x: number;
  y: number;
  label: string;
  subLabel?: string;
  accent?: string;
  highlight?: boolean;
  testId?: string;
}> = ({ x, y, label, subLabel, accent = '#0284C7', highlight = false, testId }) => (
  <g transform={`translate(${x}, ${y})`} data-testid={testId}>
    {highlight && (
      <rect x="-19" y="-26" width="38" height="58" rx="7" fill="none" stroke={accent} strokeWidth="2" strokeDasharray="3 2" />
    )}
    <ellipse cx="0" cy="24" rx="13" ry="2.8" fill="rgba(15,23,42,0.14)" />
    {/* Cap */}
    <rect x="-7" y="-21" width="14" height="7" rx="1.8" fill={accent} stroke="#0F172A" strokeWidth="1" />
    {/* Microtube / Reagent vial body */}
    <rect x="-11" y="-14" width="22" height="36" rx="4" fill="#F8FAFC" stroke="#475569" strokeWidth="1.3" />
    <rect x="-9" y="2" width="18" height="18" rx="2.5" fill="#E0F2FE" opacity="0.88" />
    {/* Label band */}
    <rect x="-10.5" y="-6" width="21" height="12" rx="1.5" fill="#FFFFFF" stroke={accent} strokeWidth="0.8" />
    <text x="0" y="2.5" textAnchor="middle" fontSize="6.6" fontWeight="900" fill="#0F172A" direction="ltr">
      {label}
    </text>
    {subLabel && (
      <text x="0" y="33" textAnchor="middle" fontSize="7" fontWeight="700" fill="#475569" direction="ltr">
        {subLabel}
      </text>
    )}
  </g>
);

/* -------------------------------------------------------------------------- */
/* 4. BradfordMicropipetteSVG (with attached/dirty tip & fluid slug)          */
/* -------------------------------------------------------------------------- */

export const BradfordMicropipetteSVG: React.FC<{
  x: number;
  y: number;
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
    transform={`translate(${x}, ${y}) rotate(${isDragging ? -12 : 0})`}
    data-testid="bradford-micropipette"
    style={{ touchAction: 'none', userSelect: 'none', cursor: 'grab' }}
    onPointerDown={onPointerDown}
    onPointerMove={onPointerMove}
    onPointerUp={onPointerUp}
    onPointerCancel={onPointerCancel}
  >
    {highlight && (
      <rect x="-18" y="-50" width="36" height="98" rx="9" fill="none" stroke="#0284C7" strokeWidth="2.2" strokeDasharray="4 3" />
    )}
    {/* Invisible generous hitbox */}
    <rect x="-20" y="-48" width="40" height="96" fill="transparent" />

    {/* Plunger cap */}
    <rect x="-5" y="-46" width="10" height="10" rx="2.5" fill="#0284C7" stroke="#0F172A" strokeWidth="1" />
    {/* Ejector collar */}
    <rect x="-8" y="-36" width="16" height="5" rx="2" fill="#334155" />
    {/* Body handle */}
    <rect x="-6.5" y="-31" width="13" height="36" rx="4" fill="#F1F5F9" stroke="#475569" strokeWidth="1.3" />
    {/* Volume readout window */}
    <rect x="-4.5" y="-22" width="9" height="13" rx="1.5" fill="#0F172A" />
    <text x="0" y="-13" textAnchor="middle" fontSize="5.2" fontWeight="900" fill="#38BDF8" fontFamily="monospace" direction="ltr">
      {loadedVolumeUl > 0 ? loadedVolumeUl : '100'}
    </text>
    {/* Lower cone */}
    <polygon points="-4,5 4,5 2.4,24 -2.4,24" fill="#94A3B8" stroke="#475569" strokeWidth="1" />
    {/* Attached sterile tip */}
    {hasTip && (
      <g data-testid="pipette-attached-tip">
        <polygon
          points="-3.6,23 3.6,23 0.9,44 -0.9,44"
          fill={isDirtyTip ? '#FDE68A' : 'rgba(224,242,254,0.88)'}
          stroke={isDirtyTip ? '#D97706' : '#0284C7'}
          strokeWidth="1.1"
        />
        {loadedVolumeUl > 0 && (
          <polygon points="-2.1,31 2.1,31 0.9,43 -0.9,43" fill="#0EA5E9" opacity="0.88" />
        )}
      </g>
    )}
  </g>
);

/* -------------------------------------------------------------------------- */
/* 5. BradfordTipBoxSVG & BradfordWasteBinSVG                                 */
/* -------------------------------------------------------------------------- */

export const BradfordTipBoxSVG: React.FC<{
  x: number;
  y: number;
  usedCount: number;
  lang: Language;
  highlight?: boolean;
}> = ({ x, y, usedCount, lang, highlight = false }) => {
  const isAr = lang === 'ar';
  const totalSlots = 12;
  return (
    <g transform={`translate(${x}, ${y})`} data-testid="bradford-tip-box">
      {highlight && (
        <rect x="-34" y="-22" width="68" height="44" rx="7" fill="none" stroke="#0284C7" strokeWidth="2.2" strokeDasharray="4 3" />
      )}
      <rect x="-30" y="-18" width="60" height="36" rx="5" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.5" />
      <rect x="-26" y="-14" width="52" height="28" rx="3" fill="#FFFFFF" stroke="#7DD3FC" strokeWidth="1" />
      {Array.from({ length: totalSlots }).map((_, idx) => {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        const cx = -18 + col * 12;
        const cy = -8 + row * 8;
        const empty = idx < usedCount;
        return (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r="3"
            fill={empty ? '#E2E8F0' : '#FACC15'}
            stroke={empty ? '#94A3B8' : '#CA8A04'}
            strokeWidth="0.9"
          />
        );
      })}
      <text x="0" y="29" textAnchor="middle" fontSize="7.4" fontWeight="800" fill="#0369A1">
        {isAr ? 'رؤوس معقمة' : 'Sterile Tips'}
      </text>
    </g>
  );
};

export const BradfordWasteBinSVG: React.FC<{
  x: number;
  y: number;
  count: number;
  lang: Language;
  highlight?: boolean;
}> = ({ x, y, count, lang, highlight = false }) => {
  const isAr = lang === 'ar';
  return (
    <g transform={`translate(${x}, ${y})`} data-testid="bradford-waste-bin">
      {highlight && (
        <rect x="-28" y="-24" width="56" height="50" rx="8" fill="none" stroke="#E11D48" strokeWidth="2.2" strokeDasharray="4 3" />
      )}
      <polygon points="-20,-14 20,-14 16,22 -16,22" fill="#FFF1F2" stroke="#E11D48" strokeWidth="1.5" />
      <rect x="-22" y="-19" width="44" height="6" rx="2" fill="#BE123C" />
      <text x="0" y="4" textAnchor="middle" fontSize="8" fontWeight="900" fill="#9F1239" direction="ltr">
        {count > 0 ? `${count}` : '×'}
      </text>
      <text x="0" y="33" textAnchor="middle" fontSize="7.4" fontWeight="800" fill="#9F1239">
        {isAr ? 'نفايات الرؤوس' : 'Tip Waste'}
      </text>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. BradfordTimerPadSVG (Physical on-device START/PAUSE SVG sensor)         */
/* -------------------------------------------------------------------------- */

export const BradfordTimerPadSVG: React.FC<{
  x: number;
  y: number;
  elapsedSec: number;
  running: boolean;
  lang: Language;
  highlight?: boolean;
  onToggle: () => void;
}> = ({ x, y, elapsedSec, running, lang, highlight = false, onToggle }) => {
  const isAr = lang === 'ar';
  const done = elapsedSec >= BRADFORD_INCUBATION_FULL_SEC;
  const pct = Math.min(1, elapsedSec / BRADFORD_INCUBATION_FULL_SEC);
  return (
    <g
      transform={`translate(${x}, ${y})`}
      data-testid="bradford-timer-pad"
      role="button"
      tabIndex={0}
      aria-label={isAr ? 'مؤقت حضانة 5 دقائق' : '5-minute incubation timer'}
      style={{ cursor: 'pointer', touchAction: 'none' }}
      onPointerDown={(e) => {
        e.stopPropagation();
        onToggle();
      }}
    >
      {highlight && (
        <rect x="-46" y="-26" width="92" height="52" rx="11" fill="none" stroke="#059669" strokeWidth="2.4" strokeDasharray="4 3" />
      )}
      <rect x="-42" y="-22" width="84" height="44" rx="9" fill="#0F172A" stroke={done ? '#10B981' : '#334155'} strokeWidth="1.8" />
      <text x="-12" y="-5" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#94A3B8">
        {isAr ? 'الحضانة' : 'Incub.'}
      </text>
      <text x="-12" y="10" textAnchor="middle" fontSize="13.5" fontWeight="900" fontFamily="monospace" fill={done ? '#34D399' : '#FDE047'} direction="ltr">
        {formatBradfordClock(elapsedSec)}
      </text>
      {/* Progress bar */}
      <rect x="-35" y="15" width="70" height="3.5" rx="1.5" fill="#1E293B" />
      <rect x="-35" y="15" width={70 * pct} height="3.5" rx="1.5" fill={done ? '#10B981' : '#F59E0B'} />
      {/* Physical button pill */}
      <rect x="17" y="-13" width="20" height="22" rx="5" fill={done ? '#059669' : running ? '#D97706' : '#0284C7'} />
      {running && !done ? (
        <g transform="translate(21, -7)">
          <Pause width={12} height={12} color="#FFFFFF" />
        </g>
      ) : (
        <g transform="translate(21, -7)">
          <Play width={12} height={12} color="#FFFFFF" />
        </g>
      )}
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 7. BradfordSpectrumOverlaySVG (Dual-Peak 465 -> 595 nm Isosbestic Shift)   */
/* -------------------------------------------------------------------------- */

export const BradfordSpectrumOverlaySVG: React.FC<{
  lang: Language;
  currentLambdaNm: number;
  highlightPeak?: boolean;
}> = ({ lang, currentLambdaNm, highlightPeak = true }) => {
  const isAr = lang === 'ar';
  const W = 280;
  const H = 96;
  const padL = 26;
  const padR = 10;
  const padT = 10;
  const padB = 18;
  const pW = W - padL - padR;
  const pH = H - padT - padB;
  const xMap = (nm: number) => padL + ((nm - BRADFORD_LAMBDA_MIN_NM) / (BRADFORD_LAMBDA_MAX_NM - BRADFORD_LAMBDA_MIN_NM)) * pW;
  const yMap = (a: number) => padT + pH - (Math.min(1.4, Math.max(0, a)) / 1.4) * pH;

  const buildCurve = (c: number) => {
    const pts: string[] = [];
    for (let nm = 400; nm <= 700; nm += 6) {
      pts.push(`${xMap(nm).toFixed(1)},${yMap(computeBradfordRawVsWater(c, nm, 300)).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full select-none" direction="ltr" data-testid="bradford-spectrum-overlay">
      <rect width={W} height={H} rx="9" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
      <line x1={padL} y1={padT} x2={padL} y2={padT + pH} stroke="#64748B" strokeWidth="1" />
      <line x1={padL} y1={padT + pH} x2={padL + pW} y2={padT + pH} stroke="#64748B" strokeWidth="1" />
      {/* Unbound brown curve (0.00 mg/mL) */}
      <polyline points={buildCurve(0.0)} fill="none" stroke="#B45309" strokeWidth="2" strokeDasharray="4 2" />
      {/* Bound blue curve (1.00 mg/mL) */}
      <polyline points={buildCurve(1.0)} fill="none" stroke="#1D4ED8" strokeWidth="2.2" />
      {/* Current λ marker */}
      <line x1={xMap(currentLambdaNm)} y1={padT} x2={xMap(currentLambdaNm)} y2={padT + pH} stroke="#059669" strokeWidth="1.6" strokeDasharray="3 2" />
      {/* Labels */}
      <text x={xMap(465)} y={padT + 10} textAnchor="middle" fontSize="7.4" fontWeight="800" fill="#9A3412">
        465 nm
      </text>
      {highlightPeak && (
        <text x={xMap(595)} y={padT + 10} textAnchor="middle" fontSize="7.6" fontWeight="900" fill="#1D4ED8">
          595 nm ↑
        </text>
      )}
      <text x={padL} y={H - 5} textAnchor="start" fontSize="6.8" fill="#64748B">400</text>
      <text x={xMap(550)} y={H - 5} textAnchor="middle" fontSize="6.8" fill="#64748B">550 nm</text>
      <text x={padL + pW} y={H - 5} textAnchor="end" fontSize="6.8" fill="#64748B">700</text>
      <text x={padL + pW - 2} y={padT + 22} textAnchor="end" fontSize="6.8" fontWeight="700" fill="#475569">
        {isAr ? 'بني ← أزرق' : 'Brown → Blue'}
      </text>
    </svg>
  );
};

/* -------------------------------------------------------------------------- */
/* 8. BradfordColorScaleSVG (Compact Training-Mode Reference Swatch Bar)      */
/* -------------------------------------------------------------------------- */

export const BradfordColorScaleSVG: React.FC<{ isAr: boolean }> = ({ isAr }) => (
  <svg viewBox="0 0 360 54" className="w-full h-auto select-none" direction="ltr" data-testid="bradford-color-scale">
    <rect width="360" height="54" rx="8" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
    {BRADFORD_STANDARDS.map((s, idx) => {
      const style = computeBradfordLiquidStyle(s.concMgMl, 1.5, 100, 300, true);
      const bx = 14 + idx * 57;
      return (
        <g key={s.id} transform={`translate(${bx}, 6)`}>
          <rect width="46" height="22" rx="4" fill={style.fill} stroke="#334155" strokeWidth="0.9" />
          <text x="23" y="34" textAnchor="middle" fontSize="8" fontWeight="900" fill="#0F172A">
            {s.concMgMl.toFixed(2)}
          </text>
          <text x="23" y="43" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#64748B">
            {s.id}
          </text>
        </g>
      );
    })}
    <text x="348" y="44" textAnchor="end" fontSize="6.2" fontWeight="700" fill="#475569">
      {isAr ? 'mg/mL' : 'mg/mL'}
    </text>
  </svg>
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
                  {/* Hidden probe while loading; show photo box strictly ONLY when loaded */}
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

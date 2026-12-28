import React, { useState } from 'react';
import { Eye, Lock, Sparkles } from 'lucide-react';
import {
  VACUTAINER_TUBES,
  type VacutainerTubeType,
} from '../../data/molecularCases';
import type { Language } from '../../types/lab';
import type { LabMode } from '../../types/labDiagnostics';
import type {
  ElisaAssayPhase,
  ElisaWellId,
  ElisaWellState,
  MeasuredOdSet,
  PipetteTipState,
} from '../../engine/clinicalElisaEngine';
import { getWellDisplayColor } from '../../engine/clinicalElisaEngine';
import { ChemText, renderChemBidi } from '../common/ChemText';

/* -------------------------------------------------------------------------- */
/* 1. PhlebotomyArmSVG                                                        */
/* -------------------------------------------------------------------------- */

export interface PhlebotomyArmSVGProps {
  x?: number;
  y?: number;
  scale?: number;
  tourniquetApplied: boolean;
  tourniquetRemoved: boolean;
  tourniquetSeconds: number;
  alcoholWiped: boolean;
  /** Continuous disinfection progress (0..100). Defaults to 100 when alcoholWiped else 0. */
  alcoholProgressPct?: number;
  /** Brief drying shimmer right after reaching 100% disinfection */
  alcoholDrying?: boolean;
  needleInserted: boolean;
  needleRemoved?: boolean;
  canRemoveNeedle?: boolean;
  /** Training-only animated outward pull arrow along needle shaft */
  showPullNeedleArrow?: boolean;
  /** Softly highlight the puncture dot after needle withdrawal while awaiting gauze */
  punctureHighlight?: boolean;
  needleOffset?: { x: number; y: number };
  onNeedlePointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  onTourniquetPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  bloodFlash: boolean;
  gauzeApplied: boolean;
  isAr?: boolean;
  highlightZone?: 'tourniquet' | 'vein' | 'remove-needle' | 'gauze' | null;
}

export const PhlebotomyArmSVG: React.FC<PhlebotomyArmSVGProps> = ({
  x = 0,
  y = 0,
  scale = 1,
  tourniquetApplied,
  tourniquetRemoved,
  tourniquetSeconds,
  alcoholWiped,
  alcoholProgressPct,
  alcoholDrying = false,
  needleInserted,
  needleRemoved = false,
  canRemoveNeedle = false,
  showPullNeedleArrow = false,
  punctureHighlight = false,
  needleOffset,
  onNeedlePointerDown,
  onTourniquetPointerDown,
  bloodFlash,
  gauzeApplied,
  isAr = false,
  highlightZone = null,
}) => {
  const showTourniquetOnArm = tourniquetApplied && !tourniquetRemoved;
  const over60s = tourniquetSeconds > 60;
  const veinSwollen = showTourniquetOnArm;
  const showInsertedNeedle = needleInserted && !needleRemoved;
  const showGauzeOverVein = gauzeApplied && needleRemoved;
  const effectiveAlcoholPct = Math.max(
    0,
    Math.min(100, Math.round(alcoholProgressPct ?? (alcoholWiped ? 100 : 0)))
  );
  const alcoholDone = effectiveAlcoholPct >= 100;
  const ringR = 14;
  const ringC = 2 * Math.PI * ringR;
  const ringDashOffset = ringC * (1 - effectiveAlcoholPct / 100);

  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      {/* Soft clinical armrest cushion */}
      <rect
        x="14"
        y="32"
        width="348"
        height="122"
        rx="28"
        fill="#E2E8F0"
        stroke="#94A3B8"
        strokeWidth="1.8"
      />
      <rect x="24" y="40" width="328" height="106" rx="22" fill="#F1F5F9" />

      {/* Forearm & upper arm silhouette */}
      <path
        d="M 20 62 Q 118 46 210 54 Q 290 60 358 68 L 358 128 Q 290 134 210 136 Q 118 142 20 128 Z"
        fill="#F2C8A8"
        stroke="#C08A68"
        strokeWidth="2"
      />
      {/* Soft skin contour highlight */}
      <path
        d="M 38 72 Q 126 58 212 65 Q 284 71 344 76"
        fill="none"
        stroke="#FCE2CE"
        strokeWidth="6.5"
        strokeLinecap="round"
        opacity="0.58"
        pointerEvents="none"
      />

      {/* Antecubital fossa crease */}
      <path
        d="M 188 62 Q 198 95 186 130"
        fill="none"
        stroke="#CF9571"
        strokeWidth="2.2"
        opacity="0.5"
        pointerEvents="none"
      />

      {/* Venous network: cephalic, basilic & median cubital vein */}
      <path
        d="M 74 86 Q 140 78 202 84 Q 262 88 338 82"
        fill="none"
        stroke={veinSwollen ? '#2563EB' : '#64748B'}
        strokeWidth={veinSwollen ? 5.2 : 2.8}
        strokeLinecap="round"
        opacity={veinSwollen ? 0.62 : 0.34}
        pointerEvents="none"
      />
      <path
        d="M 88 116 Q 150 112 206 106 Q 268 102 336 112"
        fill="none"
        stroke={veinSwollen ? '#2563EB' : '#64748B'}
        strokeWidth={veinSwollen ? 4.8 : 2.6}
        strokeLinecap="round"
        opacity={veinSwollen ? 0.54 : 0.28}
        pointerEvents="none"
      />
      {/* Median cubital target vein */}
      <path
        d="M 174 82 Q 204 94 236 105"
        fill="none"
        stroke={veinSwollen ? '#1D4ED8' : '#475569'}
        strokeWidth={veinSwollen ? 6.8 : 3.6}
        strokeLinecap="round"
        opacity={veinSwollen ? 0.78 : 0.42}
        pointerEvents="none"
      />

      {/* Expanding 70% alcohol antiseptic wet sheen (STRICTLY pointer-events: none!) */}
      {effectiveAlcoholPct > 0 && (
        <g pointerEvents="none">
          <ellipse
            cx="204"
            cy="94"
            rx={16 + (effectiveAlcoholPct / 100) * 26}
            ry={10 + (effectiveAlcoholPct / 100) * 16}
            fill={
              alcoholDone && !alcoholDrying
                ? 'rgba(16,185,129,0.16)'
                : 'rgba(6,182,212,0.28)'
            }
            stroke={
              alcoholDone && !alcoholDrying
                ? '#10B981'
                : '#06B6D4'
            }
            strokeWidth={alcoholDone ? 2 : 1.6}
            strokeDasharray={alcoholDone && !alcoholDrying ? undefined : '5 3'}
          />
          {alcoholDrying && (
            <ellipse
              cx="204"
              cy="94"
              rx="38"
              ry="23"
              fill="none"
              stroke="#67E8F9"
              strokeWidth="2.4"
              opacity="0.85"
            >
              <animate
                attributeName="opacity"
                values="0.9;0.25;0.9"
                dur="0.65s"
                repeatCount="indefinite"
              />
            </ellipse>
          )}
        </g>
      )}

      {/* Subtle target guidance ring for vein site */}
      {highlightZone === 'vein' && (
        <circle
          cx="204"
          cy="94"
          r="24"
          fill="rgba(14,165,233,0.1)"
          stroke="#0284C7"
          strokeWidth="2.2"
          strokeDasharray="5 3"
          pointerEvents="none"
        />
      )}

      {/* Radial alcohol progress ring & bold percentage beside puncture zone (never covers vein center!) */}
      {(effectiveAlcoholPct > 0 || highlightZone === 'vein') && !showInsertedNeedle && !showGauzeOverVein && (
        <g transform="translate(274, 54)" pointerEvents="none" data-testid="alcohol-progress-ring">
          <rect
            x="-26"
            y="-20"
            width="102"
            height="40"
            rx="12"
            fill="#FFFFFF"
            stroke={alcoholDone && !alcoholDrying ? '#10B981' : '#06B6D4'}
            strokeWidth="1.6"
            opacity="0.96"
          />
          <circle
            cx="-4"
            cy="0"
            r={ringR}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="3.5"
          />
          <circle
            cx="-4"
            cy="0"
            r={ringR}
            fill="none"
            stroke={alcoholDone && !alcoholDrying ? '#059669' : '#0891B2'}
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={ringC}
            strokeDashoffset={ringDashOffset}
            transform="rotate(-90 -4 0)"
          />
          <text
            x="-4"
            y="4"
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="900"
            fontFamily="ui-monospace, monospace"
            fill={alcoholDone && !alcoholDrying ? '#047857' : '#0E7490'}
            direction="ltr"
          >
            {alcoholDone && !alcoholDrying ? '✓' : `${effectiveAlcoholPct}%`}
          </text>
          <text
            x="44"
            y="-2"
            textAnchor="middle"
            fontSize="9.8"
            fontWeight="800"
            fill={alcoholDone && !alcoholDrying ? '#047857' : '#0F172A'}
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="plaintext"
          >
            {alcoholDrying
              ? isAr
                ? 'جاري الجفاف…'
                : 'Drying…'
              : alcoholDone
                ? isAr
                  ? 'معقّم وجاف'
                  : 'Clean & Dry'
                : isAr
                  ? 'تعقيم 70%'
                  : 'Scrub 70%'}
          </text>
          <text
            x="44"
            y="11"
            textAnchor="middle"
            fontSize="8.8"
            fontWeight="800"
            fontFamily="ui-monospace, monospace"
            fill={alcoholDone && !alcoholDrying ? '#059669' : '#0E7490'}
            direction="ltr"
          >
            {alcoholDone && !alcoholDrying ? '100% ✓' : `${effectiveAlcoholPct}%`}
          </text>
        </g>
      )}

      {/* Tourniquet applied above antecubital site */}
      {showTourniquetOnArm && (
        <g
          data-testid="arm-tourniquet"
          style={{ cursor: onTourniquetPointerDown ? 'grab' : 'default', touchAction: 'none' }}
          onPointerDown={onTourniquetPointerDown}
        >
          <rect
            x="82"
            y="44"
            width="42"
            height="98"
            fill="transparent"
          />
          <rect
            x="92"
            y="50"
            width="22"
            height="86"
            rx="5"
            fill={over60s ? '#DC2626' : '#0284C7'}
            stroke={over60s ? '#7F1D1D' : '#0C4A6E'}
            strokeWidth="1.6"
          />
          {/* Knot loop */}
          <path
            d="M 103 52 Q 86 30 98 22 Q 112 18 114 52"
            fill="none"
            stroke={over60s ? '#B91C1C' : '#0369A1'}
            strokeWidth="5.2"
            strokeLinecap="round"
          />
          {/* Live timer badge */}
          <rect
            x="70"
            y="8"
            width="66"
            height="24"
            rx="12"
            fill={over60s ? '#FEF2F2' : '#0F172A'}
            stroke={over60s ? '#DC2626' : '#0F172A'}
            strokeWidth="1.4"
          />
          <text
            x="103"
            y="24.5"
            textAnchor="middle"
            fontSize="12.5"
            fontWeight="800"
            fontFamily="ui-monospace, monospace"
            fill={over60s ? '#B91C1C' : '#FFFFFF'}
            direction="ltr"
          >
            {tourniquetSeconds}s{over60s ? '!' : ''}
          </text>
        </g>
      )}

      {/* Tourniquet zone target cue */}
      {highlightZone === 'tourniquet' && !showTourniquetOnArm && (
        <rect
          x="84"
          y="44"
          width="38"
          height="98"
          rx="10"
          fill="rgba(14,165,233,0.14)"
          stroke="#0284C7"
          strokeWidth="2.4"
          strokeDasharray="6 4"
          pointerEvents="none"
        />
      )}

      {/* Realistic tiny puncture dot left behind once butterfly needle is withdrawn */}
      {needleRemoved && !showGauzeOverVein && (
        <g pointerEvents="none" data-testid="puncture-dot">
          {(punctureHighlight || highlightZone === 'gauze') && (
            <circle
              cx="204"
              cy="94"
              r="22"
              fill="rgba(16,185,129,0.14)"
              stroke="#059669"
              strokeWidth="2.2"
              strokeDasharray="5 3"
            >
              <animate
                attributeName="r"
                values="18;24;18"
                dur="1.2s"
                repeatCount="indefinite"
              />
            </circle>
          )}
          <circle cx="204" cy="94" r="4.2" fill="#B91C1C" stroke="#7F1D1D" strokeWidth="0.9" />
          <circle cx="204" cy="94" r="1.4" fill="#FCA5A5" />
        </g>
      )}

      {/* Sterile gauze pad snapped dead-center over puncture dot ONLY after needle is withdrawn */}
      {showGauzeOverVein && (
        <g data-testid="applied-gauze" pointerEvents="none">
          {/* Adhesive tape strips */}
          <rect
            x="166"
            y="88"
            width="76"
            height="12"
            rx="3"
            fill="rgba(254,243,199,0.92)"
            stroke="#D97706"
            strokeWidth="1"
          />
          {/* Solid white woven sterile gauze pad */}
          <rect
            x="181"
            y="72"
            width="46"
            height="44"
            rx="6"
            fill="#FFFFFF"
            stroke="#475569"
            strokeWidth="1.8"
          />
          <g stroke="#CBD5E1" strokeWidth="1" opacity="0.9">
            <line x1="181" y1="84" x2="227" y2="84" />
            <line x1="181" y1="94" x2="227" y2="94" />
            <line x1="181" y1="104" x2="227" y2="104" />
            <line x1="193" y1="72" x2="193" y2="116" />
            <line x1="204" y1="72" x2="204" y2="116" />
            <line x1="215" y1="72" x2="215" y2="116" />
          </g>
          <circle cx="204" cy="94" r="3.4" fill="#DC2626" opacity="0.5" />
          {/* Compact pressure applied badge */}
          <g transform="translate(204, 56)">
            <rect
              x="-44"
              y="-11"
              width="88"
              height="21"
              rx="10.5"
              fill="#ECFDF5"
              stroke="#059669"
              strokeWidth="1.4"
            />
            <text
              x="0"
              y="3.5"
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="800"
              fill="#047857"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="plaintext"
            >
              {isAr ? 'ضغط موضعي ✓' : 'Pressure ✓'}
            </text>
          </g>
        </g>
      )}

      {/* Subtle anatomical label tucked safely inside bottom edge of armrest */}
      <g transform="translate(188, 143)" pointerEvents="none">
        <rect
          x="-80"
          y="-10"
          width="160"
          height="20"
          rx="10"
          fill="rgba(255,255,255,0.95)"
          stroke="#94A3B8"
          strokeWidth="1.1"
        />
        <text
          x="0"
          y="4"
          textAnchor="middle"
          fontSize="11"
          fontWeight="800"
          fill="#0F172A"
          direction={isAr ? 'rtl' : 'ltr'}
          unicodeBidi="plaintext"
        >
          {isAr ? 'الوريد المرفقي المتوسط' : 'Median Cubital Vein'}
        </text>
      </g>

      {/* ABSOLUTE TOP INTERACTIVE LAYER: Inserted Butterfly Needle (always above arm, sheen, tubing & gauze!) */}
      {showInsertedNeedle && (
        <g
          data-testid="inserted-needle"
          transform={`translate(${204 + (needleOffset?.x ?? 0)}, ${94 + (needleOffset?.y ?? 0)}) rotate(-14)`}
          style={{
            cursor: canRemoveNeedle ? 'grab' : 'default',
            pointerEvents: 'auto',
            touchAction: 'none',
          }}
          onPointerDown={onNeedlePointerDown}
        >
          {/* Ready-to-pull halo once blood draw complete & tourniquet released */}
          {(canRemoveNeedle || highlightZone === 'remove-needle') && (
            <rect
              x="-8"
              y="-28"
              width="78"
              height="56"
              rx="14"
              fill="rgba(13,148,136,0.16)"
              stroke="#0D9488"
              strokeWidth="2.4"
              strokeDasharray="5 3"
              pointerEvents="none"
            />
          )}
          {/* Subtle animated pull-away arrow pointing outward along needle shaft axis */}
          {(showPullNeedleArrow || (canRemoveNeedle && highlightZone === 'remove-needle')) && (
            <g transform="translate(68, 0)" pointerEvents="none">
              <g>
                <animateTransform
                  attributeName="transform"
                  type="translate"
                  values="0 0; 12 0; 0 0"
                  dur="1.05s"
                  repeatCount="indefinite"
                />
                <line x1="0" y1="0" x2="26" y2="0" stroke="#0F766E" strokeWidth="3.5" strokeLinecap="round" />
                <polygon points="24,-7 38,0 24,7" fill="#0F766E" />
              </g>
              <rect
                x="-12"
                y="-30"
                width="96"
                height="20"
                rx="10"
                fill="#0F172A"
              />
              <text
                x="36"
                y="-16"
                textAnchor="middle"
                fontSize="10.2"
                fontWeight="800"
                fill="#FFFFFF"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="plaintext"
              >
                {isAr ? 'اسحب الإبرة للخارج' : 'Pull needle out'}
              </text>
            </g>
          )}
          {/* Needle shaft entering vein */}
          <line x1="-2" y1="0" x2="26" y2="0" stroke="#334155" strokeWidth="2.8" pointerEvents="none" />
          {/* Safety hub */}
          <rect x="24" y="-8" width="20" height="16" rx="3.5" fill="#0D9488" stroke="#115E59" strokeWidth="1.4" pointerEvents="none" />
          {/* Clear flash chamber */}
          <rect
            x="44"
            y="-5"
            width="18"
            height="10"
            rx="2.5"
            fill={bloodFlash ? '#DC2626' : '#F8FAFC'}
            stroke="#334155"
            strokeWidth="1.2"
            pointerEvents="none"
          />
          {/* Butterfly wings */}
          <path d="M 28 -8 L 37 -22 L 44 -8 Z" fill="#CCFBF1" stroke="#0F766E" strokeWidth="1.2" pointerEvents="none" />
          <path d="M 28 8 L 37 22 L 44 8 Z" fill="#CCFBF1" stroke="#0F766E" strokeWidth="1.2" pointerEvents="none" />
          {/* Generous invisible hitbox (>= 48x48 rendered px) for effortless finger pulling */}
          <rect x="-18" y="-34" width="106" height="68" rx="14" fill="transparent" />
        </g>
      )}
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. VacutainerTubeSVG & Rack                                                */
/* -------------------------------------------------------------------------- */

export interface VacutainerTubeSVGProps {
  type: VacutainerTubeType;
  x?: number;
  y?: number;
  scale?: number;
  rotationDeg?: number;
  fillPct?: number; // 0..100
  separated?: boolean;
  hemolyzed?: boolean;
  selected?: boolean;
  label?: string;
}

export const VacutainerTubeSVG: React.FC<VacutainerTubeSVGProps> = ({
  type,
  x = 0,
  y = 0,
  scale = 1,
  rotationDeg = 0,
  fillPct = 0,
  separated = false,
  hemolyzed = false,
  selected = false,
  label,
}) => {
  const meta = VACUTAINER_TUBES[type];
  const clampedFill = Math.max(0, Math.min(100, fillPct));
  const innerHeight = 62;
  const fillPx = (clampedFill / 100) * innerHeight;
  const fillTopY = 82 - fillPx;

  const topLiquidColor = hemolyzed
    ? '#F43F5E'
    : type === 'sst-yellow'
      ? '#FDE047'
      : '#FEF08A';

  return (
    <g
      transform={`translate(${x}, ${y}) rotate(${rotationDeg}) scale(${scale})`}
      data-testid={`vacutainer-tube-${type}`}
    >
      {/* Selected subtle ring */}
      {selected && (
        <rect
          x="-20"
          y="-6"
          width="40"
          height="100"
          rx="10"
          fill="rgba(14,165,233,0.12)"
          stroke="#0284C7"
          strokeWidth="2"
          strokeDasharray="4 2"
        />
      )}

      {/* Rubber cap */}
      <rect
        x="-13"
        y="0"
        width="26"
        height="18"
        rx="4"
        fill={meta.capHex}
        stroke="#0F172A"
        strokeWidth="1.2"
      />
      <rect
        x="-10"
        y="3"
        width="6"
        height="12"
        rx="2"
        fill={meta.capHighlightHex}
        opacity="0.6"
      />

      {/* Glass body */}
      <path
        d="M -11 18 L 11 18 L 11 76 Q 11 88 0 88 Q -11 88 -11 76 Z"
        fill="#F8FAFC"
        stroke="#64748B"
        strokeWidth="1.5"
      />

      {/* Liquid inside */}
      {clampedFill > 0 && !separated && (
        <path
          d={`M -10 ${fillTopY} L 10 ${fillTopY} L 10 76 Q 10 86.5 0 86.5 Q -10 86.5 -10 76 Z`}
          fill={hemolyzed ? '#E11D48' : '#991B1B'}
        />
      )}

      {/* Separated serum/plasma + gel + packed RBCs */}
      {separated && (
        <g>
          {/* Serum or plasma top layer */}
          <rect x="-10" y="34" width="20" height="22" fill={topLiquidColor} />
          {/* SST yellow gel separator barrier */}
          {type === 'sst-yellow' && (
            <rect x="-10" y="55" width="20" height="6" fill="#CBD5E1" stroke="#94A3B8" strokeWidth="0.6" />
          )}
          {/* Clot / Packed RBCs bottom layer */}
          <path
            d={`M -10 ${type === 'sst-yellow' ? 61 : 56} L 10 ${type === 'sst-yellow' ? 61 : 56} L 10 76 Q 10 86.5 0 86.5 Q -10 86.5 -10 76 Z`}
            fill="#7F1D1D"
          />
        </g>
      )}

      {/* Glass white specular reflection */}
      <rect x="-8" y="21" width="3" height="58" rx="1.5" fill="#FFFFFF" opacity="0.65" />

      {/* Tube additive paper label */}
      <rect x="-10" y="30" width="20" height="22" rx="1.5" fill="#FFFFFF" opacity={separated ? 0.25 : 0.85} stroke="#CBD5E1" strokeWidth="0.6" />
      <text
        x="0"
        y="44"
        textAnchor="middle"
        fontSize="6.5"
        fontWeight="900"
        fontFamily="ui-monospace, monospace"
        fill="#0F172A"
        direction="ltr"
      >
        {label ?? meta.capLabel}
      </text>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. MiniCentrifugeSVG                                                       */
/* -------------------------------------------------------------------------- */

export interface MiniCentrifugeSVGProps {
  x?: number;
  y?: number;
  sampleLoaded: boolean;
  balanceLoaded: boolean;
  lidClosed: boolean;
  running: boolean;
  progressPct: number;
  unbalanced: boolean;
  tubeType: VacutainerTubeType;
  isAr?: boolean;
}

export const MiniCentrifugeSVG: React.FC<MiniCentrifugeSVGProps> = ({
  x = 0,
  y = 0,
  sampleLoaded,
  balanceLoaded,
  lidClosed,
  running,
  progressPct,
  unbalanced,
  tubeType,
  isAr = false,
}) => {
  const rotorAngle = running ? progressPct * 18 : 0;
  const shakeX = running && unbalanced ? Math.sin(progressPct * 1.9) * 5 : 0;

  return (
    <g transform={`translate(${x + shakeX}, ${y})`} data-testid="mini-centrifuge">
      {/* Base body */}
      <rect
        x="0"
        y="28"
        width="210"
        height="136"
        rx="20"
        fill="#F8FAFC"
        stroke="#64748B"
        strokeWidth="2"
      />
      <rect x="12" y="128" width="186" height="26" rx="10" fill="#0F172A" />

      {/* Digital status screen */}
      <rect x="24" y="134" width="112" height="14" rx="4" fill="#0C4A6E" />
      <text
        x="80"
        y="144.5"
        textAnchor="middle"
        fontSize="8.5"
        fontWeight="800"
        fontFamily="ui-monospace, monospace"
        fill="#7DD3FC"
        direction="ltr"
      >
        {running
          ? `${Math.round(progressPct)}% • 3000g`
          : unbalanced
            ? 'ERR: UNBALANCED'
            : lidClosed
              ? 'READY • 3000g'
              : 'OPEN LID'}
      </text>

      {/* Start power switch button on SVG front panel */}
      <g data-testid="centrifuge-power-btn" style={{ cursor: 'pointer' }}>
        <circle
          cx="166"
          cy="141"
          r="10"
          fill={running ? '#16A34A' : lidClosed ? '#0284C7' : '#475569'}
          stroke="#FFFFFF"
          strokeWidth="1.5"
        />
        <text
          x="166"
          y="144"
          textAnchor="middle"
          fontSize="6.5"
          fontWeight="900"
          fill="#FFFFFF"
          direction="ltr"
        >
          {running ? 'ON' : 'GO'}
        </text>
      </g>

      {/* Rotor chamber */}
      <ellipse cx="105" cy="78" rx="76" ry="38" fill="#1E293B" stroke="#475569" strokeWidth="2" />
      <g transform={`translate(105, 78) rotate(${rotorAngle})`}>
        {/* Rotor disc */}
        <circle cx="0" cy="0" r="28" fill="#334155" stroke="#94A3B8" strokeWidth="1.5" />
        {/* Rotor Well A (Left — Patient sample) */}
        <circle
          cx="-44"
          cy="0"
          r="14"
          fill={sampleLoaded ? VACUTAINER_TUBES[tubeType].capHex : '#0F172A'}
          stroke={sampleLoaded ? '#FFFFFF' : '#38BDF8'}
          strokeWidth="2"
          strokeDasharray={sampleLoaded ? undefined : '4 2'}
        />
        <text
          x="-44"
          y="3"
          textAnchor="middle"
          fontSize="7"
          fontWeight="900"
          fill={sampleLoaded ? '#0F172A' : '#7DD3FC'}
          direction="ltr"
        >
          {sampleLoaded ? 'PT' : 'A'}
        </text>

        {/* Rotor Well B (Right — Water counterbalance) */}
        <circle
          cx="44"
          cy="0"
          r="14"
          fill={balanceLoaded ? '#38BDF8' : '#0F172A'}
          stroke={balanceLoaded ? '#FFFFFF' : '#94A3B8'}
          strokeWidth="2"
          strokeDasharray={balanceLoaded ? undefined : '4 2'}
        />
        <text
          x="44"
          y="3"
          textAnchor="middle"
          fontSize="7"
          fontWeight="900"
          fill={balanceLoaded ? '#0F172A' : '#94A3B8'}
          direction="ltr"
        >
          {balanceLoaded ? 'H₂O' : 'B'}
        </text>
      </g>

      {/* Transparent polycarbonate lid */}
      {lidClosed ? (
        <ellipse
          cx="105"
          cy="78"
          rx="78"
          ry="40"
          fill="rgba(224,242,254,0.36)"
          stroke="#0284C7"
          strokeWidth="2"
          style={{ cursor: 'pointer' }}
        />
      ) : (
        <g data-testid="centrifuge-open-lid" style={{ cursor: 'grab' }}>
          <ellipse
            cx="105"
            cy="22"
            rx="68"
            ry="18"
            fill="rgba(224,242,254,0.68)"
            stroke="#0284C7"
            strokeWidth="1.8"
          />
          <text
            x="105"
            y="25"
            textAnchor="middle"
            fontSize="8.5"
            fontWeight="800"
            fill="#0C4A6E"
          >
            {isAr ? 'اسحب لإغلاق الغطاء' : 'Drag lid to close'}
          </text>
        </g>
      )}
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. MicropipetteSVG, TipBoxSVG, WasteBinSVG                                 */
/* -------------------------------------------------------------------------- */

const TIP_PLUG_COLOR: Record<PipetteTipState, string | null> = {
  none: null,
  clean: null,
  nc: '#CBD5E1',
  pc: '#F59E0B',
  patient: '#FDE047',
  conjugate: '#FB923C',
  tmb: '#2563EB',
  stop: '#E2E8F0',
};

export interface MicropipetteSVGProps {
  x: number;
  y: number;
  tipState: PipetteTipState;
  angleDeg?: number;
  scale?: number;
}

export const MicropipetteSVG: React.FC<MicropipetteSVGProps> = ({
  x,
  y,
  tipState,
  angleDeg = 0,
  scale = 1,
}) => {
  const plugColor = TIP_PLUG_COLOR[tipState];
  const hasTip = tipState !== 'none';

  return (
    <g
      transform={`translate(${x}, ${y}) rotate(${angleDeg}) scale(${scale})`}
      data-testid="micropipette-tool"
      style={{ cursor: 'grab' }}
    >
      {/* Generous invisible pointer hitbox (>= 44x44 rendered px) */}
      <rect x="-24" y="-88" width="48" height="128" fill="transparent" />
      {/* Ergonomic Plunger cap */}
      <rect x="-8" y="-84" width="16" height="9" rx="3.5" fill="#0284C7" stroke="#0C4A6E" strokeWidth="1.1" />
      <rect x="-3.5" y="-75" width="7" height="10" fill="#94A3B8" stroke="#475569" strokeWidth="0.6" />
      {/* Finger hook */}
      <path d="M 9 -60 Q 17 -60 15 -50 Q 14 -46 9 -47 Z" fill="#0284C7" stroke="#0C4A6E" strokeWidth="0.9" />
      {/* Body handle with subtle side grip */}
      <rect x="-10" y="-65" width="20" height="45" rx="6" fill="#F8FAFC" stroke="#334155" strokeWidth="1.5" />
      <rect x="-7" y="-56" width="14" height="20" rx="2.5" fill="#0F172A" />
      <text
        x="0"
        y="-43"
        textAnchor="middle"
        fontSize="6.8"
        fontWeight="900"
        fontFamily="ui-monospace, monospace"
        fill="#7DD3FC"
        direction="ltr"
      >
        50
      </text>
      <text
        x="0"
        y="-38"
        textAnchor="middle"
        fontSize="4.2"
        fontWeight="800"
        fontFamily="ui-monospace, monospace"
        fill="#94A3B8"
        direction="ltr"
      >
        µL
      </text>
      {/* Ejector collar */}
      <rect x="-8" y="-20" width="16" height="7" rx="1.8" fill="#0D9488" stroke="#0F766E" strokeWidth="0.8" />
      {/* Shaft cone */}
      <path d="M -5.5 -13 L 5.5 -13 L 3 12 L -3 12 Z" fill="#CBD5E1" stroke="#475569" strokeWidth="1.1" />
      <line x1="-1.8" y1="-10" x2="-1" y2="10" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.7" />
      {/* Disposable pipette tip */}
      {hasTip && (
        <g>
          <path
            d="M -4.2 12 L 4.2 12 L 1.4 36 L -1.4 36 Z"
            fill="rgba(255,255,255,0.9)"
            stroke="#64748B"
            strokeWidth="1"
          />
          {plugColor && (
            <path
              d="M -2.7 21 L 2.7 21 L 1.25 35 L -1.25 35 Z"
              fill={plugColor}
            />
          )}
        </g>
      )}
    </g>
  );
};

export const TipBoxSVG: React.FC<{
  x: number;
  y: number;
  isAr: boolean;
  highlight?: boolean;
  usedSlots?: number;
}> = ({ x, y, isAr, highlight = false, usedSlots = 0 }) => (
  <g transform={`translate(${x}, ${y})`} data-testid="elisa-tip-box">
    {/* Hinged translucent open lid peeking behind */}
    <rect
      x="2"
      y="-8"
      width="70"
      height="10"
      rx="3"
      fill="rgba(186,230,253,0.55)"
      stroke={highlight ? '#0284C7' : '#94A3B8'}
      strokeWidth="1"
    />
    {/* Outer rack housing */}
    <rect
      x="0"
      y="0"
      width="74"
      height="50"
      rx="8"
      fill={highlight ? '#E0F2FE' : '#F1F5F9'}
      stroke={highlight ? '#0284C7' : '#64748B'}
      strokeWidth={highlight ? 2.2 : 1.4}
    />
    {/* Sterile blue tip grid (blanks out consumed tips) */}
    {[0, 1, 2, 3].map((row) =>
      [0, 1, 2, 3, 4].map((col) => {
        const idx = row * 5 + col;
        const consumed = idx < usedSlots;
        return (
          <circle
            key={`${row}-${col}`}
            cx={12 + col * 12.5}
            cy={10.5 + row * 9.5}
            r="3.2"
            fill={consumed ? '#E2E8F0' : '#FFFFFF'}
            stroke={consumed ? '#94A3B8' : '#0284C7'}
            strokeWidth={consumed ? 0.8 : 1.2}
            strokeDasharray={consumed ? '1.5 1.5' : undefined}
          />
        );
      })
    )}
    {/* Label cleanly BELOW outer rim — never overlaps bottom tip circles! */}
    <text
      x="37"
      y="62"
      textAnchor="middle"
      fontSize="8.5"
      fontWeight="800"
      fill="#0F172A"
      direction={isAr ? 'rtl' : 'ltr'}
      unicodeBidi="plaintext"
    >
      {isAr ? 'أطراف معقّمة' : 'Fresh Tips'}
    </text>
  </g>
);

export const WasteBinSVG: React.FC<{ x: number; y: number; isAr: boolean; highlight?: boolean }> = ({
  x,
  y,
  isAr,
  highlight = false,
}) => (
  <g transform={`translate(${x}, ${y})`} data-testid="elisa-waste-bin">
    {/* Hinged red lid slightly angled open */}
    <path
      d="M 4 8 L 58 2 L 60 8 L 4 12 Z"
      fill="#DC2626"
      stroke="#7F1D1D"
      strokeWidth="1.1"
    />
    {/* Drop-slot rim */}
    <rect
      x="2"
      y="9"
      width="60"
      height="7"
      rx="3"
      fill="#B91C1C"
      stroke="#7F1D1D"
      strokeWidth="1"
    />
    {/* Bin body */}
    <path
      d="M 7 16 L 57 16 L 52 50 L 12 50 Z"
      fill={highlight ? '#FEF2F2' : '#FEE2E2'}
      stroke={highlight ? '#DC2626' : '#B91C1C'}
      strokeWidth={highlight ? 2.2 : 1.4}
    />
    {/* Inner drop slot hint */}
    <rect x="18" y="10.8" width="28" height="3.2" rx="1.6" fill="#450A0A" opacity="0.65" />
    {/* Minimal biohazard emblem */}
    <circle cx="32" cy="33" r="6" fill="none" stroke="#B91C1C" strokeWidth="1.4" opacity="0.7" />
    <circle cx="32" cy="33" r="2.2" fill="#B91C1C" opacity="0.7" />
    {/* Label cleanly BELOW bin body */}
    <text
      x="32"
      y="62"
      textAnchor="middle"
      fontSize="8.5"
      fontWeight="900"
      fill="#7F1D1D"
      direction={isAr ? 'rtl' : 'ltr'}
      unicodeBidi="plaintext"
    >
      {isAr ? 'نفايات' : 'WASTE'}
    </text>
  </g>
);

/* -------------------------------------------------------------------------- */
/* 5. ElisaStripPlateSVG, ElisaWashCombSVG, ElisaReaderSVG                    */
/* -------------------------------------------------------------------------- */

const WELL_LABELS: Record<ElisaWellId, string> = {
  blank: 'Blank',
  nc: 'NC',
  pc: 'PC',
  pt1: 'Pt-1',
  pt2: 'Pt-2',
};

/** Exact 4 wells washed by the PBST comb (Blank is NOT washed in clinicalElisaEngine). */
export const ELISA_WASH_TARGET_WELLS: readonly ElisaWellId[] = ['nc', 'pc', 'pt1', 'pt2'];
export const ELISA_WASH_COMB_NOZZLE_COUNT = ELISA_WASH_TARGET_WELLS.length; // 4 aligned nozzles

export interface ElisaStripPlateSVGProps {
  x?: number;
  y?: number;
  wells: Record<ElisaWellId, ElisaWellState>;
  phase: ElisaAssayPhase;
  hemolyzedSerum: boolean;
  highlightWell?: ElisaWellId | 'all' | 'washed' | null;
  measuredOd?: MeasuredOdSet | null;
  readComplete?: boolean;
  isAr?: boolean;
  dragReady?: boolean;
  showDragGripHint?: boolean;
}

export const ElisaStripPlateSVG: React.FC<ElisaStripPlateSVGProps> = ({
  x = 0,
  y = 0,
  wells,
  phase,
  hemolyzedSerum,
  highlightWell = null,
  measuredOd = null,
  readComplete = false,
  isAr = true,
  dragReady = false,
  showDragGripHint = false,
}) => {
  const order: ElisaWellId[] = ['blank', 'nc', 'pc', 'pt1', 'pt2'];
  const showNumericOd = Boolean(readComplete && measuredOd);

  const getWellStatusLabel = (id: ElisaWellId, well: ElisaWellState): string => {
    if (showNumericOd && measuredOd) return measuredOd[id].toFixed(2);
    if ((phase === 'wash-1' || phase === 'wash-2') && id !== 'blank') {
      const washCount = phase === 'wash-1' ? well.washCount1 : well.washCount2;
      return `${washCount}/3W`;
    }
    if (well.stopAdded) return isAr ? 'موقوف' : 'STOP';
    if (well.tmbAdded) return '+TMB';
    if (well.conjugateAdded) return '+HRP';
    if (well.washCount1 >= 3 && id !== 'blank') return isAr ? 'مغسول' : 'WASHED';
    if (well.sampleAdded) return isAr ? 'مصل' : 'SERUM';
    if (id === 'blank') return isAr ? 'شاهد' : 'BLANK';
    return isAr ? 'فارغ' : '—';
  };

  return (
    <g transform={`translate(${x}, ${y})`} data-testid="elisa-strip-plate">
      {/* Recessed plate carrier housing */}
      <rect
        x="0"
        y="0"
        width="340"
        height="94"
        rx="12"
        fill="#FFFFFF"
        stroke={dragReady ? '#0D9488' : '#475569'}
        strokeWidth={dragReady ? 2.4 : 2}
      />
      <rect x="8" y="8" width="324" height="78" rx="8" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />

      {/* Subtle glowing side grip handle when strip movement is unlocked */}
      {dragReady && (
        <g data-testid="elisa-strip-drag-grip" pointerEvents="none">
          <rect x="-10" y="24" width="12" height="46" rx="4" fill="#0D9488" stroke="#FFFFFF" strokeWidth="1.2" />
          <line x1="-6" y1="36" x2="-6" y2="58" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="-3" y1="36" x2="-3" y2="58" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
          {showDragGripHint && (
            <g transform="translate(170, -10)">
              <rect x="-46" y="-9" width="92" height="17" rx="8.5" fill="#0D9488" stroke="#FFFFFF" strokeWidth="1.2" />
              <text
                x="0"
                y="2.5"
                textAnchor="middle"
                fontSize="8.5"
                fontWeight="900"
                fill="#FFFFFF"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="plaintext"
              >
                {isAr ? 'اسحب الشريحة' : 'Drag Strip'}
              </text>
            </g>
          )}
        </g>
      )}

      {order.map((id, idx) => {
        const cx = 42 + idx * 64;
        const cy = 46;
        const well = wells[id];
        const fill = getWellDisplayColor(well, phase, hemolyzedSerum);
        const isHighlighted =
          highlightWell === id ||
          highlightWell === 'all' ||
          (highlightWell === 'washed' && id !== 'blank');
        const statusText = getWellStatusLabel(id, well);
        const isLatinStatus = /^[+\dA-Z—/.-]+$/i.test(statusText);

        return (
          <g key={id} data-testid={`elisa-well-${id}`}>
            {/* Generous touch target / wash alignment halo */}
            <circle
              cx={cx}
              cy={cy}
              r="24"
              fill={isHighlighted ? 'rgba(14,165,233,0.14)' : 'transparent'}
              stroke={isHighlighted ? '#0284C7' : 'transparent'}
              strokeWidth="2"
              strokeDasharray={isHighlighted ? '4 2' : undefined}
            />
            {/* Optical flat-bottom well */}
            <circle cx={cx} cy={cy} r="19.5" fill="#FFFFFF" stroke="#64748B" strokeWidth="1.6" />
            <circle cx={cx} cy={cy} r="16.5" fill={fill} />
            {/* Specular rim */}
            <path
              d={`M ${cx - 9} ${cy - 7} Q ${cx} ${cy - 13} ${cx + 9} ${cy - 7}`}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2"
              opacity="0.72"
              strokeLinecap="round"
            />
            {/* Well ID above */}
            <text
              x={cx}
              y="20"
              textAnchor="middle"
              fontSize="9"
              fontWeight="900"
              fontFamily="ui-monospace, monospace"
              fill="#0F172A"
              direction="ltr"
              unicodeBidi="isolate"
            >
              {WELL_LABELS[id]}
            </text>
            {/* Factual assay progression label below */}
            <text
              x={cx}
              y="81"
              textAnchor="middle"
              fontSize="7.8"
              fontWeight="800"
              fontFamily={isLatinStatus ? 'ui-monospace, monospace' : undefined}
              fill={
                showNumericOd
                  ? '#0C4A6E'
                  : well.stopAdded
                    ? '#92400E'
                    : well.tmbAdded
                      ? '#1D4ED8'
                      : well.conjugateAdded
                        ? '#C2410C'
                        : '#475569'
              }
              direction={isLatinStatus ? 'ltr' : isAr ? 'rtl' : 'ltr'}
              unicodeBidi={isLatinStatus ? 'isolate' : 'plaintext'}
            >
              {statusText}
            </text>
          </g>
        );
      })}
    </g>
  );
};

export const ElisaWashCombSVG: React.FC<{
  x: number;
  y: number;
  isAr: boolean;
  active?: boolean;
  streaming?: boolean;
  showGuide?: boolean;
}> = ({ x, y, isAr, active = false, streaming = false, showGuide = false }) => {
  // 4 nozzles spaced EXACTLY 64px apart so when comb x=132 they sit dead-center over NC(146), PC(210), Pt-1(274), Pt-2(338)!
  const nozzleXs = [14, 78, 142, 206];
  return (
    <g transform={`translate(${x}, ${y})`} data-testid="elisa-wash-comb" data-nozzle-count="4" style={{ cursor: 'grab' }}>
      {/* Generous grab handle hitbox */}
      <rect x="-6" y="-6" width="232" height="50" fill="transparent" />
      {/* Training alignment guide lines descending to NC..Pt-2 */}
      {showGuide &&
        nozzleXs.map((nx) => (
          <line
            key={`g-${nx}`}
            x1={nx}
            y1={40}
            x2={nx}
            y2={76}
            stroke="#0284C7"
            strokeWidth="1.2"
            strokeDasharray="3 3"
            opacity="0.6"
            pointerEvents="none"
          />
        ))}
      {/* Manifold bar */}
      <rect
        x="0"
        y="0"
        width="220"
        height="24"
        rx="7"
        fill={active ? '#0284C7' : '#0EA5E9'}
        stroke="#0C4A6E"
        strokeWidth="1.5"
      />
      {/* Subtle sheen */}
      <rect x="6" y="3" width="208" height="4" rx="2" fill="#FFFFFF" opacity="0.28" pointerEvents="none" />
      {/* 4 steel dispensing nozzles aligned to NC, PC, Pt-1, Pt-2 */}
      {nozzleXs.map((nx) => (
        <g key={nx}>
          <rect x={nx - 3.5} y="24" width="7" height="16" rx="1.5" fill="#CBD5E1" stroke="#475569" strokeWidth="1" />
          <circle cx={nx} cy="40" r="2" fill="#0EA5E9" />
          {streaming && (
            <g pointerEvents="none">
              <line x1={nx} y1="41" x2={nx} y2="66" stroke="#38BDF8" strokeWidth="3" strokeLinecap="round" opacity="0.72" />
              <circle cx={nx - 2} cy="56" r="1.8" fill="#7DD3FC" opacity="0.85" />
              <circle cx={nx + 2.5} cy="63" r="1.5" fill="#BAE6FD" opacity="0.9" />
            </g>
          )}
        </g>
      ))}
      <text
        x="110"
        y="15.5"
        textAnchor="middle"
        fontSize="9.2"
        fontWeight="900"
        fill="#FFFFFF"
        direction={isAr ? 'rtl' : 'ltr'}
        unicodeBidi="plaintext"
        pointerEvents="none"
      >
        {isAr ? (
          <>
            {'مشط الغسيل '}
            <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">
              PBST
            </tspan>
          </>
        ) : (
          'PBST Wash Comb'
        )}
      </text>
    </g>
  );
};

export interface ElisaReaderSVGProps {
  x: number;
  y: number;
  plateInserted: boolean;
  ready: boolean;
  isAr: boolean;
  measuredOd?: MeasuredOdSet | null;
  readComplete?: boolean;
  isScanning?: boolean;
  scanPct?: number;
  showTrainingGlow?: boolean;
}

/**
 * Brand-neutral realistic benchtop ELISA Microplate Reader (176 × 152 units).
 * Features 3D-perspective ABS chassis, angled LCD with isolated bar preview,
 * motorized 5-well carrier tray, optical 450 nm sweep beam, louvers, and rubber feet.
 */
export const ElisaReaderSVG: React.FC<ElisaReaderSVGProps> = ({
  x,
  y,
  plateInserted,
  ready,
  isAr,
  measuredOd = null,
  readComplete = false,
  isScanning = false,
  scanPct = 0,
  showTrainingGlow = false,
}) => {
  const barKeys: ElisaWellId[] = ['blank', 'nc', 'pc', 'pt1', 'pt2'];
  const shortLabels = ['B', 'NC', 'PC', 'P1', 'P2'];
  const showResults = Boolean(readComplete && measuredOd);
  const clampedScan = Math.max(0, Math.min(100, scanPct));
  const trayRetractY = isScanning || showResults ? -4 : 5;
  const beamX = 24 + (clampedScan / 100) * 124;
  const highlightTray = ready && !plateInserted && !isScanning && !showResults && showTrainingGlow;

  const statusText = isScanning
    ? isAr
      ? 'جاري القراءة…'
      : 'Scanning…'
    : showResults
      ? isAr
        ? 'اكتملت القراءة ✓'
        : 'Read Complete ✓'
      : isAr
        ? 'جاهز'
        : 'Ready';

  const statusFill = isScanning ? '#38BDF8' : showResults ? '#4ADE80' : '#93C5FD';
  const ledFill = isScanning ? '#22D3EE' : showResults ? '#22C55E' : ready ? '#10B981' : '#64748B';

  return (
    <g transform={`translate(${x}, ${y})`} data-testid="elisa-reader-unit">
      <defs>
        <linearGradient id="er-body-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#F1F5F9" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <linearGradient id="er-top-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
        <linearGradient id="er-fascia-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id="er-beam-grad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#06B6D4" stopOpacity="0" />
          <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#06B6D4" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Soft elliptical bench contact shadow */}
      <ellipse cx="88" cy="151" rx="86" ry="6.5" fill="#0F172A" opacity="0.16" pointerEvents="none" />

      {/* 4 dark rubber bench feet */}
      <rect x="14" y="144" width="22" height="7" rx="3" fill="#1E293B" />
      <rect x="140" y="144" width="22" height="7" rx="3" fill="#1E293B" />
      <rect x="30" y="142" width="16" height="5" rx="2" fill="#334155" />
      <rect x="130" y="142" width="16" height="5" rx="2" fill="#334155" />

      {/* 3D-perspective outer ABS chassis */}
      <path
        d="M 16 4 Q 20 0 28 0 L 148 0 Q 156 0 160 4 L 172 22 L 172 136 Q 172 146 162 146 L 14 146 Q 4 146 4 136 L 4 22 Z"
        fill="url(#er-body-grad)"
        stroke={highlightTray ? '#0284C7' : '#64748B'}
        strokeWidth={highlightTray ? 2.2 : 1.5}
      />

      {/* Top perspective lid deck & hinge seam */}
      <path
        d="M 16 4 Q 20 1 28 1 L 148 1 Q 156 1 160 4 L 168 18 L 8 18 Z"
        fill="url(#er-top-grad)"
        stroke="#CBD5E1"
        strokeWidth="0.9"
      />
      <line x1="22" y1="8" x2="154" y2="8" stroke="#94A3B8" strokeWidth="0.9" opacity="0.6" />
      <line x1="12" y1="18" x2="164" y2="18" stroke="#94A3B8" strokeWidth="1" opacity="0.5" />

      {/* Side recessed ventilation louvers */}
      {[96, 103, 110].map((ly) => (
        <g key={`rv-${ly}`} opacity="0.55">
          <line x1="8" y1={ly} x2="14" y2={ly} stroke="#475569" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="162" y1={ly} x2="168" y2={ly} stroke="#475569" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      ))}

      {/* Dark slate angled fascia panel */}
      <rect
        x="13"
        y="22"
        width="150"
        height="63"
        rx="8"
        fill="url(#er-fascia-grad)"
        stroke="#475569"
        strokeWidth="1"
      />

      {/* Fascia title line + Power LED + Filter chip */}
      <circle cx="23" cy="31.5" r="3" fill={ledFill} stroke="#0F172A" strokeWidth="0.6">
        {isScanning && <animate attributeName="opacity" values="1;0.35;1" dur="0.7s" repeatCount="indefinite" />}
      </circle>
      <text
        x="31"
        y="34.5"
        textAnchor="start"
        fontSize="8"
        fontWeight="900"
        fill="#E2E8F0"
        direction={isAr ? 'rtl' : 'ltr'}
        unicodeBidi="plaintext"
      >
        {isAr ? (
          <>
            {'قارئ '}
            <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">
              OD
            </tspan>
          </>
        ) : (
          <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">
            READER
          </tspan>
        )}
      </text>
      <rect x="112" y="26" width="44" height="11" rx="3.5" fill="#1E293B" stroke="#38BDF8" strokeWidth="0.8" />
      <text
        x="134"
        y="34.2"
        textAnchor="middle"
        fontSize="7.4"
        fontWeight="900"
        fontFamily="ui-monospace, monospace"
        fill="#7DD3FC"
        direction="ltr"
        unicodeBidi="isolate"
      >
        450 nm
      </text>

      {/* Recessed dark LCD screen housing the status + isolated 5-well bar preview */}
      <rect x="19" y="40" width="138" height="40" rx="5" fill="#020617" stroke="#1E293B" strokeWidth="1" />
      {/* Subtle LCD glass sheen */}
      <path d="M 21 42 L 155 42 L 155 50 L 21 56 Z" fill="#FFFFFF" opacity="0.04" pointerEvents="none" />

      {/* Status text inside LCD top row (zero overlap with bars!) */}
      <text
        x="88"
        y="50.5"
        textAnchor="middle"
        fontSize="7.8"
        fontWeight="900"
        fill={statusFill}
        direction={isAr ? 'rtl' : 'ltr'}
        unicodeBidi="plaintext"
        data-testid="elisa-reader-status"
      >
        {statusText}
      </text>

      {/* Faint baseline inside LCD */}
      <line x1="25" y1="69" x2="151" y2="69" stroke="#334155" strokeWidth="0.8" />

      {/* Live 5-well bar preview strictly inside LCD */}
      <g transform="translate(27, 53)" data-testid="elisa-reader-lcd-bars">
        {barKeys.map((k, idx) => {
          const bx = idx * 25.5;
          const activeH =
            showResults && measuredOd
              ? Math.max(2.5, Math.min(15, (measuredOd[k] / 2.2) * 15))
              : isScanning && clampedScan >= (idx + 1) * 18
                ? 5 + (idx === 2 ? 8 : idx >= 3 ? 6 : 1)
                : 0;
          const fill =
            k === 'pc' ? '#38BDF8' : k === 'nc' || k === 'blank' ? '#94A3B8' : '#2DD4BF';
          return (
            <g key={k}>
              {activeH > 0 ? (
                <rect x={bx} y={16 - activeH} width="16" height={activeH} rx="1.6" fill={fill} opacity={showResults ? 1 : 0.6} />
              ) : (
                <line x1={bx + 2} y1="15" x2={bx + 14} y2="15" stroke="#475569" strokeWidth="1.2" strokeDasharray="2 2" />
              )}
              <text
                x={bx + 8}
                y="24"
                textAnchor="middle"
                fontSize="6.1"
                fontWeight="800"
                fontFamily="ui-monospace, monospace"
                fill="#94A3B8"
                direction="ltr"
                unicodeBidi="isolate"
              >
                {shortLabels[idx]}
              </text>
            </g>
          );
        })}
        {isScanning && (
          <rect
            x={Math.max(0, Math.min(118, (clampedScan / 100) * 118))}
            y="1"
            width="2.2"
            height="15"
            rx="1"
            fill="#38BDF8"
            opacity="0.95"
          />
        )}
      </g>

      {/* Recessed front carrier aperture bay */}
      <rect
        x="17"
        y="91"
        width="142"
        height="25"
        rx="5"
        fill="#0F172A"
        stroke={highlightTray ? '#0284C7' : '#475569'}
        strokeWidth={highlightTray ? 1.8 : 1.1}
      />
      {/* Metallic guide rail tracks */}
      <line x1="20" y1="95" x2="20" y2="112" stroke="#94A3B8" strokeWidth="1.4" />
      <line x1="156" y1="95" x2="156" y2="112" stroke="#94A3B8" strokeWidth="1.4" />

      {/* Motorized protruding 5-well carrier tray */}
      <g
        transform={`translate(0, ${trayRetractY})`}
        style={{ transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        data-testid="elisa-reader-tray"
      >
        <rect
          x="21"
          y="96"
          width="134"
          height="22"
          rx="4"
          fill={isScanning || showResults ? '#E0F2FE' : highlightTray ? '#E0F2FE' : '#E2E8F0'}
          stroke={highlightTray || isScanning ? '#0284C7' : '#64748B'}
          strokeWidth={highlightTray ? 1.7 : 1.1}
        />
        {/* 5-well recessed strip cradle guides */}
        {barKeys.map((k, idx) => {
          const wx = 34 + idx * 27;
          const docked = isScanning || showResults;
          return (
            <circle
              key={`tw-${k}`}
              cx={wx}
              cy="106"
              r="7"
              fill={
                docked
                  ? k === 'pc' || k === 'pt1' || k === 'pt2'
                    ? '#FACC15'
                    : '#E2E8F0'
                  : '#F8FAFC'
              }
              stroke={docked ? '#0F766E' : '#94A3B8'}
              strokeWidth="1"
              strokeDasharray={docked ? undefined : '2 1.5'}
            />
          );
        })}
        {/* Front metallic tray lip handle */}
        <rect x="64" y="114.5" width="48" height="4.5" rx="2" fill="#475569" />
      </g>

      {/* Optical 450 nm sweep beam across docked wells during scanning */}
      {isScanning && (
        <g pointerEvents="none" data-testid="elisa-reader-scan-beam">
          <rect x={beamX - 8} y="90" width="16" height="28" fill="url(#er-beam-grad)" />
          <line x1={beamX} y1="90" x2={beamX} y2="118" stroke="#7DD3FC" strokeWidth="1.6" />
        </g>
      )}

      {/* Prompt label strictly on lower white bezel lip (zero overlap with bars or tray!) */}
      {!isScanning && !showResults && (
        <text
          x="88"
          y="137"
          textAnchor="middle"
          fontSize="8.2"
          fontWeight="800"
          fill={highlightTray ? '#0369A1' : '#334155'}
          direction={isAr ? 'rtl' : 'ltr'}
          unicodeBidi="plaintext"
        >
          {isAr ? 'اسحب الشريحة للقراءة' : 'Drop Strip to Read'}
        </text>
      )}
      {showResults && (
        <text
          x="88"
          y="137"
          textAnchor="middle"
          fontSize="7.8"
          fontWeight="800"
          fill="#0F766E"
          direction={isAr ? 'rtl' : 'ltr'}
          unicodeBidi="plaintext"
        >
          {isAr ? 'تم حفظ قراءات OD₄₅₀' : 'OD₄₅₀ Readings Logged'}
        </text>
      )}
      {isScanning && (
        <text
          x="88"
          y="137"
          textAnchor="middle"
          fontSize="7.8"
          fontWeight="800"
          fill="#0284C7"
          direction="ltr"
          fontFamily="ui-monospace, monospace"
        >
          {`${Math.round(clampedScan)}%`}
        </text>
      )}
    </g>
  );
};

export interface ElisaIncubatorSVGProps {
  x: number;
  y: number;
  plateInserted: boolean;
  ready: boolean;
  isAr: boolean;
  progressPct: number;
  bothRoundsDone?: boolean;
  showTrainingGlow?: boolean;
}

/**
 * Brand-neutral realistic benchtop Microplate Incubator (184 × 152 units).
 * Matching perspective, height, rubber feet, and contact shadow with ElisaReaderSVG.
 */
export const ElisaIncubatorSVG: React.FC<ElisaIncubatorSVGProps> = ({
  x,
  y,
  plateInserted,
  ready,
  isAr,
  progressPct,
  bothRoundsDone = false,
  showTrainingGlow = false,
}) => {
  const pct = Math.max(0, Math.min(100, Math.round(progressPct)));
  const ringR = 16;
  const ringC = 2 * Math.PI * ringR;
  const highlightBay = ready && !plateInserted && showTrainingGlow;

  const subStatus = plateInserted
    ? isAr
      ? `تحضين… ${pct}%`
      : `Incubating… ${pct}%`
    : bothRoundsDone
      ? isAr
        ? 'اكتمل التحضين ✓'
        : 'Incubation Done ✓'
      : isAr
        ? 'جاهز'
        : 'Ready';

  return (
    <g transform={`translate(${x}, ${y})`} data-testid="elisa-incubator-unit">
      <defs>
        <linearGradient id="ei-body-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="58%" stopColor="#F1F5F9" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <linearGradient id="ei-top-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
        <linearGradient id="ei-block-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
        <linearGradient id="ei-warm-glass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={plateInserted ? '#FDE68A' : '#E2E8F0'} stopOpacity={plateInserted ? '0.45' : '0.2'} />
          <stop offset="100%" stopColor={plateInserted ? '#F59E0B' : '#94A3B8'} stopOpacity={plateInserted ? '0.22' : '0.1'} />
        </linearGradient>
      </defs>

      {/* Soft elliptical bench contact shadow */}
      <ellipse cx="92" cy="151" rx="90" ry="6.5" fill="#0F172A" opacity="0.16" pointerEvents="none" />

      {/* 4 dark rubber bench feet */}
      <rect x="14" y="144" width="22" height="7" rx="3" fill="#1E293B" />
      <rect x="148" y="144" width="22" height="7" rx="3" fill="#1E293B" />
      <rect x="30" y="142" width="16" height="5" rx="2" fill="#334155" />
      <rect x="138" y="142" width="16" height="5" rx="2" fill="#334155" />

      {/* 3D-perspective matte cabinet chassis */}
      <path
        d="M 16 4 Q 20 0 28 0 L 156 0 Q 164 0 168 4 L 180 22 L 180 136 Q 180 146 170 146 L 14 146 Q 4 146 4 136 L 4 22 Z"
        fill="url(#ei-body-grad)"
        stroke={highlightBay || plateInserted ? '#D97706' : '#64748B'}
        strokeWidth={highlightBay || plateInserted ? 2.2 : 1.5}
      />

      {/* Top perspective lid deck & seam */}
      <path
        d="M 16 4 Q 20 1 28 1 L 156 1 Q 164 1 168 4 L 176 18 L 8 18 Z"
        fill="url(#ei-top-grad)"
        stroke="#CBD5E1"
        strokeWidth="0.9"
      />
      <line x1="22" y1="8" x2="162" y2="8" stroke="#94A3B8" strokeWidth="0.9" opacity="0.6" />
      <line x1="12" y1="18" x2="172" y2="18" stroke="#94A3B8" strokeWidth="1" opacity="0.5" />

      {/* Side cooling louver vents */}
      {[92, 99, 106, 113].map((ly) => (
        <g key={`iv-${ly}`} opacity="0.55">
          <line x1="7.5" y1={ly} x2="12" y2={ly} stroke="#475569" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="172" y1={ly} x2="176.5" y2={ly} stroke="#475569" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      ))}

      {/* Digital temperature controller panel */}
      <rect x="13" y="22" width="158" height="41" rx="8" fill="#1E293B" stroke="#475569" strokeWidth="1" />

      {/* Dark LED display readout */}
      <rect x="19" y="27" width="110" height="31" rx="5" fill="#020617" stroke="#334155" strokeWidth="0.9" />
      <circle cx="28" cy="37" r="2.7" fill={plateInserted ? '#F59E0B' : '#64748B'}>
        {plateInserted && <animate attributeName="opacity" values="1;0.35;1" dur="0.9s" repeatCount="indefinite" />}
      </circle>
      <text
        x="35"
        y="39.5"
        textAnchor="start"
        fontSize="6.6"
        fontWeight="900"
        fontFamily="ui-monospace, monospace"
        fill={plateInserted ? '#FBBF24' : '#64748B'}
        direction="ltr"
        unicodeBidi="isolate"
      >
        HEAT
      </text>
      <text
        x="122"
        y="40.5"
        textAnchor="end"
        fontSize="11"
        fontWeight="900"
        fontFamily="ui-monospace, monospace"
        fill="#FCD34D"
        direction="ltr"
        unicodeBidi="isolate"
      >
        37.0 °C
      </text>
      <text
        x="74"
        y="53"
        textAnchor="middle"
        fontSize="7.5"
        fontWeight="800"
        fill={bothRoundsDone && !plateInserted ? '#4ADE80' : plateInserted ? '#FDE68A' : '#94A3B8'}
        direction={isAr ? 'rtl' : 'ltr'}
        unicodeBidi="plaintext"
        data-testid="elisa-incubator-status"
      >
        {subStatus}
      </text>

      {/* Decorative membrane Up/Down temperature pads */}
      <rect x="136" y="28" width="27" height="12" rx="4" fill="#334155" stroke="#475569" strokeWidth="0.8" />
      <path d="M 149.5 31.2 L 145.5 36.4 L 153.5 36.4 Z" fill="#94A3B8" />
      <rect x="136" y="44" width="27" height="12" rx="4" fill="#334155" stroke="#475569" strokeWidth="0.8" />
      <path d="M 149.5 52.8 L 145.5 47.6 L 153.5 47.6 Z" fill="#94A3B8" />

      {/* Brushed aluminum door bezel framing thermal chamber */}
      <rect
        x="14"
        y="69"
        width="156"
        height="71"
        rx="8"
        fill="#CBD5E1"
        stroke={highlightBay ? '#D97706' : '#64748B'}
        strokeWidth={highlightBay ? 1.8 : 1.1}
      />

      {/* Right-side vertical door latch/handle */}
      <rect x="160.5" y="85" width="5.5" height="38" rx="2.5" fill="#475569" stroke="#1E293B" strokeWidth="0.8" />

      {/* Tinted acrylic viewing chamber */}
      <rect
        x="20"
        y="75"
        width="136"
        height="59"
        rx="6"
        fill={plateInserted ? '#78350F' : '#1E293B'}
        stroke="#475569"
        strokeWidth="1"
      />

      {/* Machined aluminum heating block inside chamber */}
      <rect
        x="26"
        y="102"
        width="124"
        height="26"
        rx="4"
        fill="url(#ei-block-grad)"
        stroke="#475569"
        strokeWidth="0.9"
      />
      <line x1="28" y1="106" x2="148" y2="106" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.45" />

      {/* Warm amber interior glow + rising shimmer lines when incubating */}
      {plateInserted ? (
        <g>
          {/* Rising thermal shimmer waves */}
          {[42, 62, 82, 102].map((sx, idx) => (
            <path
              key={`sh-${sx}`}
              d={`M ${sx} 98 Q ${sx - 3} 90 ${sx} 84 T ${sx} 78`}
              fill="none"
              stroke="#FCD34D"
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity="0.55"
            >
              <animate
                attributeName="opacity"
                values="0.2;0.75;0.2"
                dur={`${1.1 + idx * 0.15}s`}
                repeatCount="indefinite"
              />
            </path>
          ))}
          {/* Docked miniature 5-well ELISA strip inside heated block */}
          <rect x="30" y="99" width="84" height="22" rx="4" fill="#FFFFFF" stroke="#0F766E" strokeWidth="1.1" />
          {[0, 1, 2, 3, 4].map((idx) => (
            <circle
              key={`iw-${idx}`}
              cx={40 + idx * 16}
              cy="110"
              r="5.2"
              fill={idx >= 2 ? '#FDBA74' : '#FEF3C7'}
              stroke="#92400E"
              strokeWidth="0.8"
            />
          ))}
          {/* Live radial progress ring cleanly seated on right side */}
          <g transform="translate(133, 104)">
            <circle r={ringR} fill="#0F172A" opacity="0.35" />
            <circle r={ringR} fill="none" stroke="#FDE68A" strokeWidth="3.2" opacity="0.55" />
            <circle
              r={ringR}
              fill="none"
              stroke="#F59E0B"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeDasharray={ringC}
              strokeDashoffset={ringC * (1 - pct / 100)}
              transform="rotate(-90)"
            />
            <text
              y="3"
              textAnchor="middle"
              fontSize="7.4"
              fontWeight="900"
              fontFamily="ui-monospace, monospace"
              fill="#FEF3C7"
              direction="ltr"
            >
              {`${pct}%`}
            </text>
          </g>
        </g>
      ) : (
        <g>
          {/* Idle recessed strip bay outline */}
          <rect
            x="30"
            y="95"
            width="116"
            height="20"
            rx="4"
            fill={highlightBay ? '#FEF3C7' : '#F8FAFC'}
            fillOpacity={highlightBay ? 0.92 : 0.85}
            stroke={highlightBay ? '#D97706' : '#64748B'}
            strokeWidth="1.2"
            strokeDasharray="4 2.5"
          />
          <text
            x="88"
            y="108"
            textAnchor="middle"
            fontSize="7.6"
            fontWeight="800"
            fill={highlightBay ? '#92400E' : '#334155'}
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="plaintext"
          >
            {isAr ? 'اسحب الشريحة للتحضين' : 'Drop Strip to Incubate'}
          </text>
        </g>
      )}

      {/* Tinted acrylic window overlay + diagonal reflection */}
      <rect
        x="20"
        y="75"
        width="136"
        height="59"
        rx="6"
        fill="url(#ei-warm-glass)"
        pointerEvents="none"
      />
      <path d="M 28 77 L 54 77 L 36 132 L 22 132 Z" fill="#FFFFFF" opacity="0.11" pointerEvents="none" />
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. ElisaRealityBridgeCard (Scene 4 ONLY — Exam Mode Locked Until Submit)   */
/* -------------------------------------------------------------------------- */

export interface ElisaRealityBridgeCardProps {
  lang: Language;
  mode: LabMode;
  submitted: boolean;
}

type HotspotId = 'binding' | 'chromogen' | 'optics';

export const ElisaRealityBridgeCard: React.FC<ElisaRealityBridgeCardProps> = ({
  lang,
  mode,
  submitted,
}) => {
  const isAr = lang === 'ar';
  const [plateFailed, setPlateFailed] = useState(false);
  const [readerFailed, setReaderFailed] = useState(false);
  const [activeHotspot, setActiveHotspot] = useState<HotspotId>('binding');

  const isLocked = mode === 'exam' && !submitted;

  const hotspotText: Record<HotspotId, { title: { ar: string; en: string }; body: { ar: string; en: string } }> = {
    binding: {
      title: { ar: '1. ارتباط الساندويتش المناعي', en: '1. Sandwich Immune Binding' },
      body: {
        ar: 'يحتجز الجسم المضاد المثبّت في قاع البئر المستضد (TSH أو HBsAg)، ثم يُغسل البئر ثلاث مرات لإزالة البروتينات غير المرتبطة قبل إضافة HRP-Conjugate.',
        en: 'Capture antibody immobilized on the polystyrene well binds the antigen (TSH or HBsAg); 3× PBST washes remove unbound proteins before HRP-Conjugate.',
      },
    },
    chromogen: {
      title: { ar: '2. تحوّل لون TMB وإيقافه بـ H₂SO₄', en: '2. TMB Color Shift & H₂SO₄ Stop' },
      body: {
        ar: 'يؤكسد إنزيم HRP ركيزة TMB إلى لون أزرق (650 nm)، ثم يحوّل حمض H₂SO₄ التفاعل إلى لون أصفر مستقر يُقاس بدقة عند 450 nm.',
        en: 'HRP oxidizes TMB substrate to blue (650 nm); H₂SO₄ stop solution arrests the reaction and shifts it to stable yellow measured at 450 nm.',
      },
    },
    optics: {
      title: { ar: '3. قراءة OD₄₅₀ والتحقق من QC', en: '3. 450 nm Read & QC Validation' },
      body: {
        ar: 'يُقرأ كل بئر رأسياً بحزمة ضوء 450 nm، ويجب التحقق من بقاء NC ≤ 0.20 و PC ≥ 1.00 قبل اعتماد نسبة S/CO للتشخيص السريري.',
        en: 'Each well is scanned vertically at 450 nm; NC ≤ 0.20 and PC ≥ 1.00 must pass before reporting S/CO for clinical action.',
      },
    },
  };

  return (
    <section
      data-testid="elisa-reality-bridge"
      aria-label={isAr ? 'جسر الواقع المخبري — ELISA' : 'Laboratory Reality Bridge — ELISA'}
      className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
              {isAr ? 'جسر الواقع المخبري (ELISA الحقيقي)' : 'Laboratory Reality Bridge (Real ELISA)'}
            </h3>
            <p className="text-[11px] font-medium text-slate-500">
              {isAr
                ? 'اربط نتائج المحاكاة بصفيحة 96 بئراً وقارئ المطياف الفعلي'
                : 'Connect your run to a real 96-well plate and 450 nm microplate reader'}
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
          data-testid="elisa-reality-bridge-locked"
          className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 p-4 text-center space-y-1"
        >
          <p className="text-xs font-extrabold text-amber-950">
            {isAr
              ? 'تُحجب الصور المرجعية مؤقتاً في وضع الامتحان'
              : 'Reference visuals are blurred/locked during Exam Mode'}
          </p>
          <p className="text-[11px] font-medium text-amber-800">
            {isAr
              ? 'أدخل S/CO واختر قرارَي المختبر والسريرية ثم اعتمد الإجابة لفتح جسر الواقع.'
              : 'Submit your S/CO calculation and Dual Decision to unlock the real reference bridge.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Image 1: 96-well ELISA plate */}
            <figure className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
              <div className="relative aspect-[16/10] bg-slate-100 flex items-center justify-center">
                {!plateFailed ? (
                  <img
                    src="/images/atlas/elisa-plate-96well-real.webp"
                    alt={isAr ? 'صفيحة ELISA ذات 96 بئراً حقيقية' : 'Real 96-well ELISA microplate'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    onError={() => setPlateFailed(true)}
                  />
                ) : (
                  <svg viewBox="0 0 240 150" className="w-full h-full" role="img" aria-label="96-well ELISA microplate diagram">
                    <rect width="240" height="150" fill="#F8FAFC" />
                    <rect x="20" y="18" width="200" height="114" rx="8" fill="#FFFFFF" stroke="#475569" strokeWidth="2" />
                    {[0, 1, 2, 3, 4, 5].map((r) =>
                      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((c) => {
                        const isYellow = r < 2 || (r === 2 && c < 6);
                        const isBlue = r === 3 && c < 4;
                        return (
                          <circle
                            key={`${r}-${c}`}
                            cx={36 + c * 18}
                            cy={32 + r * 17}
                            r="6.2"
                            fill={
                              isYellow
                                ? r === 0 && c < 2
                                  ? '#FEF9C3'
                                  : '#EAB308'
                                : isBlue
                                  ? '#2563EB'
                                  : '#F1F5F9'
                            }
                            stroke="#94A3B8"
                            strokeWidth="0.9"
                          />
                        );
                      })
                    )}
                  </svg>
                )}
                <span className="absolute top-1.5 end-1.5 inline-flex items-center gap-1 rounded bg-slate-900/75 px-2 py-0.5 text-[10px] font-bold text-white">
                  <Eye className="w-3 h-3" aria-hidden="true" />
                  {isAr ? 'صفيحة 96 بئراً' : '96-Well Plate'}
                </span>
              </div>
              <figcaption className="px-2.5 py-1.5 text-[10px] font-medium text-slate-500 flex items-center justify-between gap-2">
                <span>{isAr ? 'تدرّج اللون الأصفر بعد H₂SO₄' : 'Yellow chromogen after H₂SO₄'}</span>
                <ChemText className="text-[9.5px] text-slate-400">CC BY-SA 4.0 — Wikimedia Commons</ChemText>
              </figcaption>
            </figure>

            {/* Image 2: Microplate Reader 450 nm */}
            <figure className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
              <div className="relative aspect-[16/10] bg-slate-100 flex items-center justify-center">
                {!readerFailed ? (
                  <img
                    src="/images/atlas/elisa-reader-real.webp"
                    alt={isAr ? 'قارئ صفائح ELISA عند 450 نانومتر' : 'Real 450 nm ELISA microplate reader'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    onError={() => setReaderFailed(true)}
                  />
                ) : (
                  <svg viewBox="0 0 240 150" className="w-full h-full" role="img" aria-label="450 nm ELISA reader optical diagram">
                    <rect width="240" height="150" fill="#F8FAFC" />
                    <rect x="34" y="24" width="172" height="102" rx="12" fill="#E2E8F0" stroke="#475569" strokeWidth="2" />
                    <rect x="52" y="38" width="136" height="32" rx="5" fill="#0F172A" />
                    <text x="120" y="58" textAnchor="middle" fontSize="11" fontWeight="900" fontFamily="ui-monospace, monospace" fill="#4ADE80" direction="ltr">
                      λ = 450 nm • OD OK
                    </text>
                    <rect x="56" y="84" width="128" height="16" rx="3" fill="#0D9488" />
                    <rect x="66" y="88" width="108" height="8" rx="1" fill="#FDE047" />
                    <line x1="120" y1="70" x2="120" y2="112" stroke="#2563EB" strokeWidth="2" strokeDasharray="3 2" />
                    <text x="120" y="120" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#334155">
                      {isAr ? 'مسار الضوء العمودي' : 'Vertical optical beam'}
                    </text>
                  </svg>
                )}
                <span className="absolute top-1.5 end-1.5 inline-flex items-center gap-1 rounded bg-slate-900/75 px-2 py-0.5 text-[10px] font-bold text-white">
                  <Eye className="w-3 h-3" aria-hidden="true" />
                  {isAr ? 'قارئ 450 nm' : '450 nm Reader'}
                </span>
              </div>
              <figcaption className="px-2.5 py-1.5 text-[10px] font-medium text-slate-500 flex items-center justify-between gap-2">
                <span>{isAr ? 'قياس الامتصاصية عند 450 nm' : 'Vertical absorbance scan at 450 nm'}</span>
                <ChemText className="text-[9.5px] text-slate-400">CC BY-SA 4.0 — Wikimedia Commons</ChemText>
              </figcaption>
            </figure>
          </div>

          {/* 3 Interactive Scientific Hotspots */}
          <div className="grid grid-cols-3 gap-1.5" role="tablist" aria-label={isAr ? 'نقاط علمية تفاعلية' : 'Scientific hotspots'}>
            {(['binding', 'chromogen', 'optics'] as HotspotId[]).map((hid) => (
              <button
                key={hid}
                type="button"
                role="tab"
                aria-selected={activeHotspot === hid}
                onClick={() => setActiveHotspot(hid)}
                className={`px-2 py-1.5 rounded-lg border text-[10.5px] font-bold cursor-pointer transition-colors ${
                  activeHotspot === hid
                    ? 'bg-teal-600 text-white border-teal-700'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {hotspotText[hid].title[lang]}
              </button>
            ))}
          </div>
          <div className="rounded-xl border border-teal-100 bg-teal-50/50 px-3 py-2 text-[11.5px] font-medium text-slate-800 leading-relaxed">
            {renderChemBidi(hotspotText[activeHotspot].body[lang], isAr, 'font-mono')}
          </div>
        </div>
      )}
    </section>
  );
};

/* -------------------------------------------------------------------------- */
/* 10. Authentic Shared Phlebotomy Tools & Tactile Drag Primitives            */
/* -------------------------------------------------------------------------- */

export const DRAG_SHADOW_FILTER = 'drop-shadow(0 7px 9px rgba(15, 23, 42, 0.28))';
export const DRAG_SNAP_TRANSITION = 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)';

export const getPhysicalDragStyle = (
  dragging: boolean,
  cursor: 'grab' | 'grabbing' | 'pointer' | 'default' = 'grab'
): React.CSSProperties => ({
  cursor: dragging ? 'grabbing' : cursor,
  touchAction: 'none',
  userSelect: 'none',
  WebkitUserSelect: 'none',
  filter: dragging ? DRAG_SHADOW_FILTER : undefined,
  transition: dragging ? 'filter 120ms ease' : `${DRAG_SNAP_TRANSITION}, filter 120ms ease`,
});

export interface EmptyDashedSlotSVGProps {
  x: number;
  y: number;
  w?: number;
  h?: number;
  rx?: number;
  label?: string;
  isAr?: boolean;
}

/**
 * Subtle empty dashed placeholder left behind on a rack/shelf while the real SVG tool is airborne.
 */
export const EmptyDashedSlotSVG: React.FC<EmptyDashedSlotSVGProps> = ({
  x,
  y,
  w = 40,
  h = 40,
  rx = 9,
  label,
  isAr = false,
}) => (
  <g transform={`translate(${x}, ${y})`} opacity={0.34} pointerEvents="none">
    <rect
      x={-w / 2}
      y={-h / 2}
      width={w}
      height={h}
      rx={rx}
      fill="#F1F5F9"
      stroke="#64748B"
      strokeWidth="1.4"
      strokeDasharray="4 3"
    />
    {label && (
      <text
        x="0"
        y={h / 2 + 10}
        textAnchor="middle"
        fontSize="6.8"
        fontWeight="700"
        fill="#64748B"
        direction={isAr ? 'rtl' : 'ltr'}
        unicodeBidi="plaintext"
      >
        {label}
      </text>
    )}
  </g>
);

export interface PhlebotomyToolSVGProps {
  x: number;
  y: number;
  scale?: number;
  tiltDeg?: number;
  dragging?: boolean;
  opacity?: number;
  completed?: boolean;
  isAr?: boolean;
  showLabel?: boolean;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  testId?: string;
}

const ToolCheckBadge: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x}, ${y})`} pointerEvents="none">
    <circle cx="0" cy="0" r="8" fill="#10B981" stroke="#FFFFFF" strokeWidth="1.6" />
    <path
      d="M -3.5 0.2 L -1 2.7 L 3.8 -2.4"
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </g>
);

/** Elastic blue tourniquet strap with clasp buckle */
export const TourniquetBandSVG: React.FC<PhlebotomyToolSVGProps> = ({
  x,
  y,
  scale = 1,
  tiltDeg = 0,
  dragging = false,
  opacity = 1,
  completed = false,
  isAr = false,
  showLabel = true,
  onPointerDown,
  testId,
}) => (
  <g
    data-testid={testId}
    transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${tiltDeg}) scale(${(dragging ? scale * 1.07 : scale).toFixed(3)})`}
    opacity={opacity}
    style={getPhysicalDragStyle(dragging, onPointerDown ? 'grab' : 'default')}
    onPointerDown={onPointerDown}
  >
    <rect x="-34" y="-22" width="68" height="44" fill="transparent" />
    {/* Elastic strap loops */}
    <path
      d="M -27 -7 Q 0 -16 27 -7 L 27 5 Q 0 -4 -27 5 Z"
      fill="#0284C7"
      stroke="#0C4A6E"
      strokeWidth="1.5"
    />
    <path
      d="M -25 3 Q 0 12 25 3"
      fill="none"
      stroke="#38BDF8"
      strokeWidth="4.2"
      strokeLinecap="round"
    />
    {/* Quick-release clasp buckle */}
    <rect x="-8" y="-11" width="16" height="14" rx="3" fill="#F8FAFC" stroke="#0C4A6E" strokeWidth="1.4" />
    <line x1="-2.8" y1="-8.5" x2="-2.8" y2="0.5" stroke="#0284C7" strokeWidth="1.4" />
    <line x1="2.8" y1="-8.5" x2="2.8" y2="0.5" stroke="#0284C7" strokeWidth="1.4" />
    {completed && !dragging && <ToolCheckBadge x={24} y={-14} />}
    {showLabel && (
      <text
        x="0"
        y="22"
        textAnchor="middle"
        fontSize="11.5"
        fontWeight="700"
        fill="#0F172A"
        direction={isAr ? 'rtl' : 'ltr'}
        unicodeBidi="plaintext"
        pointerEvents="none"
      >
        {isAr ? 'رباط' : 'Tourniquet'}
      </text>
    )}
  </g>
);

/** Foil-backed 70% isopropyl alcohol prep swab pad */
export const AlcoholSwabSVG: React.FC<PhlebotomyToolSVGProps> = ({
  x,
  y,
  scale = 1,
  tiltDeg = 0,
  dragging = false,
  opacity = 1,
  completed = false,
  isAr = false,
  showLabel = true,
  onPointerDown,
  testId,
}) => (
  <g
    data-testid={testId}
    transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${tiltDeg}) scale(${(dragging ? scale * 1.07 : scale).toFixed(3)})`}
    opacity={opacity}
    style={getPhysicalDragStyle(dragging, onPointerDown ? 'grab' : 'default')}
    onPointerDown={onPointerDown}
  >
    <rect x="-32" y="-22" width="64" height="44" fill="transparent" />
    {/* Crisp foil-backed pad */}
    <rect x="-20" y="-14" width="40" height="26" rx="5.5" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.6" />
    <rect x="-15" y="-10" width="30" height="18" rx="3.2" fill="#FFFFFF" stroke="#7DD3FC" strokeWidth="1.2" />
    {/* Corner tear notch & liquid droplet accent */}
    <path d="M 11 -13 L 19 -5 L 19 -13 Z" fill="#06B6D4" opacity="0.72" />
    <text
      x="0"
      y="2.5"
      textAnchor="middle"
      fontSize="10"
      fontWeight="900"
      fill="#0369A1"
      fontFamily="ui-monospace, monospace"
      direction="ltr"
      pointerEvents="none"
    >
      70%
    </text>
    {completed && !dragging && <ToolCheckBadge x={20} y={-14} />}
    {showLabel && (
      <text
        x="0"
        y="22"
        textAnchor="middle"
        fontSize="11.5"
        fontWeight="700"
        fill="#0F172A"
        direction={isAr ? 'rtl' : 'ltr'}
        unicodeBidi="plaintext"
        pointerEvents="none"
      >
        {isAr ? (
          <>
            {'كحول '}
            <tspan direction="ltr" unicodeBidi="isolate">70%</tspan>
          </>
        ) : (
          '70% Swab'
        )}
      </text>
    )}
  </g>
);

/** Winged butterfly blood-collection needle with beveled steel cannula */
export const ButterflyNeedleSVG: React.FC<PhlebotomyToolSVGProps> = ({
  x,
  y,
  scale = 1,
  tiltDeg = 0,
  dragging = false,
  opacity = 1,
  completed = false,
  isAr = false,
  showLabel = true,
  onPointerDown,
  testId,
}) => (
  <g
    data-testid={testId}
    transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${tiltDeg}) scale(${(dragging ? scale * 1.07 : scale).toFixed(3)})`}
    opacity={opacity}
    style={getPhysicalDragStyle(dragging, onPointerDown ? 'grab' : 'default')}
    onPointerDown={onPointerDown}
  >
    <rect x="-34" y="-22" width="68" height="44" fill="transparent" />
    {/* Transparent flexible tubing tail */}
    <path d="M -29 2 Q -19 -2 -12 0" fill="none" stroke="#64748B" strokeWidth="3.2" strokeLinecap="round" />
    <path d="M -29 2 Q -19 -2 -12 0" fill="none" stroke="#E2E8F0" strokeWidth="1.4" strokeLinecap="round" />
    {/* Butterfly grip wings */}
    <path d="M -9 -2 L 3 -14 L 9 -11 L 3 -2 Z" fill="#14B8A6" stroke="#0F766E" strokeWidth="1.3" />
    <path d="M -9 2 L 3 14 L 9 11 L 3 2 Z" fill="#0D9488" stroke="#115E59" strokeWidth="1.3" />
    {/* Central hub barrel */}
    <rect x="-12" y="-4.2" width="23" height="8.4" rx="3" fill="#0F766E" stroke="#115E59" strokeWidth="1.4" />
    {/* Steel cannula & beveled tip */}
    <line x1="11" y1="0" x2="30" y2="0" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" />
    <polygon points="29,-1.7 35,0 29,1.7" fill="#475569" />
    {completed && !dragging && <ToolCheckBadge x={24} y={-14} />}
    {showLabel && (
      <text
        x="0"
        y="22"
        textAnchor="middle"
        fontSize="11.5"
        fontWeight="700"
        fill="#0F172A"
        direction={isAr ? 'rtl' : 'ltr'}
        unicodeBidi="plaintext"
        pointerEvents="none"
      >
        {isAr ? 'إبرة' : 'Needle'}
      </text>
    )}
  </g>
);

/** Crisp solid white folded woven sterile gauze compress */
export const SterileGauzeSVG: React.FC<PhlebotomyToolSVGProps> = ({
  x,
  y,
  scale = 1,
  tiltDeg = 0,
  dragging = false,
  opacity = 1,
  completed = false,
  isAr = false,
  showLabel = true,
  onPointerDown,
  testId,
}) => (
  <g
    data-testid={testId}
    transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${tiltDeg}) scale(${(dragging ? scale * 1.07 : scale).toFixed(3)})`}
    opacity={opacity}
    style={getPhysicalDragStyle(dragging, onPointerDown ? 'grab' : 'default')}
    onPointerDown={onPointerDown}
  >
    <rect x="-30" y="-22" width="60" height="44" fill="transparent" />
    {/* Soft base shadow layer for depth */}
    <rect x="-15" y="-11" width="34" height="26" rx="4.5" fill="#CBD5E1" stroke="#64748B" strokeWidth="1.2" />
    {/* Solid crisp white folded sterile gauze sheet */}
    <rect x="-18" y="-14" width="34" height="26" rx="4.5" fill="#FFFFFF" stroke="#334155" strokeWidth="1.6" />
    {/* Woven mesh crosshatch */}
    <g stroke="#CBD5E1" strokeWidth="0.95" opacity="0.95" pointerEvents="none">
      <line x1="-12" y1="-10" x2="-12" y2="8" />
      <line x1="-5" y1="-10" x2="-5" y2="8" />
      <line x1="2" y1="-10" x2="2" y2="8" />
      <line x1="9" y1="-10" x2="9" y2="8" />
      <line x1="-15" y1="-5" x2="13" y2="-5" />
      <line x1="-15" y1="2" x2="13" y2="2" />
    </g>
    {/* Tiny sterile seal corner accent */}
    <circle cx="-11" cy="-8" r="1.5" fill="#0EA5E9" opacity="0.55" pointerEvents="none" />
    {completed && !dragging && <ToolCheckBadge x={19} y={-14} />}
    {showLabel && (
      <text
        x="0"
        y="22"
        textAnchor="middle"
        fontSize="11.5"
        fontWeight="700"
        fill="#0F172A"
        direction={isAr ? 'rtl' : 'ltr'}
        unicodeBidi="plaintext"
        pointerEvents="none"
      >
        {isAr ? 'شاش' : 'Gauze'}
      </text>
    )}
  </g>
);

export { SharedPhlebotomyStage, type SharedPhlebotomyStageProps } from './SharedPhlebotomyStage';


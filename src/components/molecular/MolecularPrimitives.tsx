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
  tourniquetApplied: boolean;
  tourniquetRemoved: boolean;
  tourniquetSeconds: number;
  alcoholWiped: boolean;
  needleInserted: boolean;
  bloodFlash: boolean;
  gauzeApplied: boolean;
  isAr?: boolean;
  highlightZone?: 'tourniquet' | 'vein' | null;
}

export const PhlebotomyArmSVG: React.FC<PhlebotomyArmSVGProps> = ({
  x = 0,
  y = 0,
  tourniquetApplied,
  tourniquetRemoved,
  tourniquetSeconds,
  alcoholWiped,
  needleInserted,
  bloodFlash,
  gauzeApplied,
  isAr = false,
  highlightZone = null,
}) => {
  const showTourniquetOnArm = tourniquetApplied && !tourniquetRemoved;
  const over60s = tourniquetSeconds > 60;
  const veinSwollen = showTourniquetOnArm;

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Soft clinical armrest cushion */}
      <rect
        x="18"
        y="34"
        width="344"
        height="118"
        rx="28"
        fill="#E2E8F0"
        stroke="#CBD5E1"
        strokeWidth="1.5"
      />
      <rect x="28" y="42" width="324" height="102" rx="22" fill="#F1F5F9" />

      {/* Forearm & upper arm silhouette */}
      <path
        d="M 24 62 Q 120 48 210 56 Q 290 62 356 68 L 356 126 Q 290 132 210 134 Q 120 140 24 128 Z"
        fill="#F2C8A8"
        stroke="#C59373"
        strokeWidth="1.8"
      />
      {/* Soft skin contour highlight */}
      <path
        d="M 42 72 Q 128 60 212 66 Q 284 72 342 76"
        fill="none"
        stroke="#FCE2CE"
        strokeWidth="6"
        strokeLinecap="round"
        opacity="0.55"
      />

      {/* Antecubital fossa crease */}
      <path
        d="M 188 64 Q 198 95 186 128"
        fill="none"
        stroke="#D49F7E"
        strokeWidth="2"
        opacity="0.45"
      />

      {/* Venous network: cephalic, basilic & median cubital vein */}
      <path
        d="M 78 86 Q 140 78 202 84 Q 262 88 338 82"
        fill="none"
        stroke={veinSwollen ? '#2563EB' : '#64748B'}
        strokeWidth={veinSwollen ? 4.8 : 2.6}
        strokeLinecap="round"
        opacity={veinSwollen ? 0.58 : 0.3}
      />
      <path
        d="M 92 114 Q 150 112 206 106 Q 268 102 336 112"
        fill="none"
        stroke={veinSwollen ? '#2563EB' : '#64748B'}
        strokeWidth={veinSwollen ? 4.4 : 2.4}
        strokeLinecap="round"
        opacity={veinSwollen ? 0.5 : 0.25}
      />
      {/* Median cubital target vein */}
      <path
        d="M 176 82 Q 204 94 234 104"
        fill="none"
        stroke={veinSwollen ? '#1D4ED8' : '#475569'}
        strokeWidth={veinSwollen ? 6.2 : 3.2}
        strokeLinecap="round"
        opacity={veinSwollen ? 0.72 : 0.36}
      />

      {/* Subtle target guidance ring for vein site */}
      {highlightZone === 'vein' && (
        <circle
          cx="204"
          cy="94"
          r="22"
          fill="rgba(14,165,233,0.12)"
          stroke="#0284C7"
          strokeWidth="2"
          strokeDasharray="5 3"
        />
      )}

      {/* 70% Alcohol clean sheen */}
      {alcoholWiped && (
        <ellipse
          cx="204"
          cy="94"
          rx="32"
          ry="20"
          fill="rgba(56,189,248,0.22)"
          stroke="#38BDF8"
          strokeWidth="1.2"
          strokeDasharray="4 3"
        />
      )}

      {/* Tourniquet applied above antecubital site */}
      {showTourniquetOnArm && (
        <g data-testid="arm-tourniquet" style={{ cursor: 'grab' }}>
          <rect
            x="92"
            y="50"
            width="22"
            height="86"
            rx="5"
            fill={over60s ? '#DC2626' : '#0284C7'}
            stroke={over60s ? '#7F1D1D' : '#0C4A6E'}
            strokeWidth="1.5"
          />
          {/* Knot loop */}
          <path
            d="M 103 52 Q 86 30 98 22 Q 112 18 114 52"
            fill="none"
            stroke={over60s ? '#B91C1C' : '#0369A1'}
            strokeWidth="5"
            strokeLinecap="round"
          />
          {/* Live timer pill */}
          <rect
            x="72"
            y="10"
            width="62"
            height="22"
            rx="11"
            fill={over60s ? '#FEF2F2' : '#0F172A'}
            stroke={over60s ? '#DC2626' : '#0F172A'}
            strokeWidth="1.2"
          />
          <text
            x="103"
            y="25"
            textAnchor="middle"
            fontSize="11"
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
          x="86"
          y="46"
          width="34"
          height="94"
          rx="8"
          fill="rgba(14,165,233,0.14)"
          stroke="#0284C7"
          strokeWidth="2"
          strokeDasharray="5 3"
        />
      )}

      {/* Inserted Vacutainer needle hub & blood flash */}
      {needleInserted && (
        <g data-testid="inserted-needle" transform="translate(204, 94) rotate(-14)">
          {/* Needle shaft entering vein */}
          <line x1="-2" y1="0" x2="26" y2="0" stroke="#475569" strokeWidth="2.2" />
          {/* Safety hub */}
          <rect x="24" y="-7" width="18" height="14" rx="3" fill="#0D9488" stroke="#115E59" strokeWidth="1.2" />
          {/* Clear flash chamber */}
          <rect
            x="42"
            y="-4.5"
            width="18"
            height="9"
            rx="2"
            fill={bloodFlash ? '#DC2626' : '#F8FAFC'}
            stroke="#475569"
            strokeWidth="1"
          />
          {/* Butterfly wings */}
          <path d="M 28 -7 L 36 -20 L 42 -7 Z" fill="#CCFBF1" stroke="#0F766E" strokeWidth="1" />
          <path d="M 28 7 L 36 20 L 42 7 Z" fill="#CCFBF1" stroke="#0F766E" strokeWidth="1" />
          {/* Tubing leading downward to docked tube */}
          <path
            d="M 60 0 Q 78 4 86 24"
            fill="none"
            stroke={bloodFlash ? '#B91C1C' : '#CBD5E1'}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Sterile gauze pad pressed on puncture site */}
      {gauzeApplied && (
        <g data-testid="applied-gauze">
          <rect
            x="184"
            y="76"
            width="40"
            height="36"
            rx="4"
            fill="#FFFFFF"
            stroke="#94A3B8"
            strokeWidth="1.4"
          />
          <line x1="184" y1="88" x2="224" y2="88" stroke="#E2E8F0" strokeWidth="1" />
          <line x1="184" y1="100" x2="224" y2="100" stroke="#E2E8F0" strokeWidth="1" />
          <line x1="197" y1="76" x2="197" y2="112" stroke="#E2E8F0" strokeWidth="1" />
          <line x1="211" y1="76" x2="211" y2="112" stroke="#E2E8F0" strokeWidth="1" />
          <circle cx="204" cy="94" r="3.5" fill="#DC2626" opacity="0.55" />
          {/* Adhesive tape strip */}
          <rect x="174" y="90" width="60" height="8" rx="2" fill="rgba(254,243,199,0.8)" stroke="#D97706" strokeWidth="0.7" />
        </g>
      )}

      {/* Subtle anatomical label */}
      <text
        x="204"
        y="148"
        textAnchor="middle"
        fontSize="10"
        fontWeight="700"
        fill="#475569"
      >
        {isAr ? 'الوريد المرفقي المتوسط' : 'Median Cubital Vein'}
      </text>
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
}

export const MicropipetteSVG: React.FC<MicropipetteSVGProps> = ({
  x,
  y,
  tipState,
  angleDeg = 0,
}) => {
  const plugColor = TIP_PLUG_COLOR[tipState];
  const hasTip = tipState !== 'none';

  return (
    <g
      transform={`translate(${x}, ${y}) rotate(${angleDeg})`}
      data-testid="micropipette-tool"
      style={{ cursor: 'grab' }}
    >
      {/* Plunger cap */}
      <rect x="-7" y="-82" width="14" height="8" rx="3" fill="#0284C7" stroke="#0C4A6E" strokeWidth="1" />
      <rect x="-3.5" y="-74" width="7" height="10" fill="#94A3B8" />
      {/* Body handle */}
      <rect x="-9" y="-64" width="18" height="44" rx="5" fill="#F8FAFC" stroke="#334155" strokeWidth="1.5" />
      {/* Volume window */}
      <rect x="-6" y="-54" width="12" height="18" rx="2" fill="#0F172A" />
      <text
        x="0"
        y="-42"
        textAnchor="middle"
        fontSize="6.5"
        fontWeight="900"
        fontFamily="ui-monospace, monospace"
        fill="#7DD3FC"
        direction="ltr"
      >
        50
      </text>
      {/* Ejector collar */}
      <rect x="-7" y="-20" width="14" height="7" rx="1.5" fill="#0D9488" />
      {/* Shaft */}
      <path d="M -5 -13 L 5 -13 L 3 12 L -3 12 Z" fill="#CBD5E1" stroke="#475569" strokeWidth="1" />
      {/* Disposable pipette tip */}
      {hasTip && (
        <g>
          <path
            d="M -4 12 L 4 12 L 1.4 36 L -1.4 36 Z"
            fill="rgba(255,255,255,0.85)"
            stroke="#64748B"
            strokeWidth="1"
          />
          {plugColor && (
            <path
              d="M -2.6 22 L 2.6 22 L 1.3 35 L -1.3 35 Z"
              fill={plugColor}
            />
          )}
        </g>
      )}
    </g>
  );
};

export const TipBoxSVG: React.FC<{ x: number; y: number; isAr: boolean; highlight?: boolean }> = ({
  x,
  y,
  isAr,
  highlight = false,
}) => (
  <g transform={`translate(${x}, ${y})`} data-testid="elisa-tip-box">
    <rect
      x="0"
      y="0"
      width="74"
      height="58"
      rx="8"
      fill={highlight ? '#E0F2FE' : '#F1F5F9'}
      stroke={highlight ? '#0284C7' : '#64748B'}
      strokeWidth={highlight ? 2.2 : 1.4}
    />
    {[0, 1, 2, 3].map((row) =>
      [0, 1, 2, 3, 4].map((col) => (
        <circle
          key={`${row}-${col}`}
          cx={12 + col * 12.5}
          cy={12 + row * 9}
          r="3.2"
          fill="#FFFFFF"
          stroke="#0284C7"
          strokeWidth="1"
        />
      ))
    )}
    <text x="37" y="53" textAnchor="middle" fontSize="8" fontWeight="800" fill="#0F172A">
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
    <path
      d="M 6 12 L 58 12 L 52 58 L 12 58 Z"
      fill={highlight ? '#FEF2F2' : '#FEE2E2'}
      stroke={highlight ? '#DC2626' : '#B91C1C'}
      strokeWidth={highlight ? 2.2 : 1.4}
    />
    <rect x="2" y="4" width="60" height="8" rx="3" fill="#B91C1C" />
    <text x="32" y="39" textAnchor="middle" fontSize="8" fontWeight="900" fill="#7F1D1D">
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

export interface ElisaStripPlateSVGProps {
  x?: number;
  y?: number;
  wells: Record<ElisaWellId, ElisaWellState>;
  phase: ElisaAssayPhase;
  hemolyzedSerum: boolean;
  highlightWell?: ElisaWellId | 'all' | null;
  measuredOd?: MeasuredOdSet | null;
}

export const ElisaStripPlateSVG: React.FC<ElisaStripPlateSVGProps> = ({
  x = 0,
  y = 0,
  wells,
  phase,
  hemolyzedSerum,
  highlightWell = null,
  measuredOd = null,
}) => {
  const order: ElisaWellId[] = ['blank', 'nc', 'pc', 'pt1', 'pt2'];

  return (
    <g transform={`translate(${x}, ${y})`} data-testid="elisa-strip-plate">
      {/* Plate carrier housing */}
      <rect
        x="0"
        y="0"
        width="340"
        height="92"
        rx="12"
        fill="#FFFFFF"
        stroke="#475569"
        strokeWidth="2"
      />
      <rect x="8" y="8" width="324" height="76" rx="8" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />

      {order.map((id, idx) => {
        const cx = 42 + idx * 64;
        const cy = 44;
        const well = wells[id];
        const fill = getWellDisplayColor(well, phase, hemolyzedSerum);
        const isHighlighted = highlightWell === id || highlightWell === 'all';
        const showWashBadge = phase === 'wash-1' || phase === 'wash-2';
        const washCount = phase === 'wash-1' ? well.washCount1 : well.washCount2;

        return (
          <g key={id} data-testid={`elisa-well-${id}`}>
            {/* Generous touch target ring */}
            <circle
              cx={cx}
              cy={cy}
              r="25"
              fill={isHighlighted ? 'rgba(14,165,233,0.14)' : 'transparent'}
              stroke={isHighlighted ? '#0284C7' : 'transparent'}
              strokeWidth="2"
              strokeDasharray={isHighlighted ? '4 2' : undefined}
            />
            {/* Optical flat-bottom well */}
            <circle cx={cx} cy={cy} r="20" fill="#FFFFFF" stroke="#64748B" strokeWidth="1.6" />
            <circle cx={cx} cy={cy} r="17" fill={fill} />
            {/* Specular rim */}
            <path
              d={`M ${cx - 10} ${cy - 8} Q ${cx} ${cy - 14} ${cx + 10} ${cy - 8}`}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2"
              opacity="0.7"
              strokeLinecap="round"
            />
            {/* Label above */}
            <text
              x={cx}
              y="19"
              textAnchor="middle"
              fontSize="9"
              fontWeight="900"
              fontFamily="ui-monospace, monospace"
              fill="#0F172A"
              direction="ltr"
            >
              {WELL_LABELS[id]}
            </text>
            {/* Status below */}
            <text
              x={cx}
              y="80"
              textAnchor="middle"
              fontSize="8"
              fontWeight="800"
              fontFamily="ui-monospace, monospace"
              fill={measuredOd ? '#0C4A6E' : '#475569'}
              direction="ltr"
            >
              {measuredOd
                ? measuredOd[id].toFixed(2)
                : showWashBadge && id !== 'blank'
                  ? `${washCount}/3W`
                  : well.stopAdded
                    ? 'STOP'
                    : well.tmbAdded
                      ? 'TMB'
                      : well.conjugateAdded
                        ? 'HRP'
                        : well.sampleAdded
                          ? 'OK'
                          : '—'}
            </text>
          </g>
        );
      })}
    </g>
  );
};

export const ElisaWashCombSVG: React.FC<{ x: number; y: number; isAr: boolean; active?: boolean }> = ({
  x,
  y,
  isAr,
  active = false,
}) => (
  <g transform={`translate(${x}, ${y})`} data-testid="elisa-wash-comb" style={{ cursor: 'grab' }}>
    <rect
      x="0"
      y="0"
      width="112"
      height="22"
      rx="6"
      fill={active ? '#0284C7' : '#0EA5E9'}
      stroke="#0C4A6E"
      strokeWidth="1.4"
    />
    {[18, 44, 70, 96].map((nx) => (
      <rect key={nx} x={nx - 3} y="22" width="6" height="16" rx="1.5" fill="#CBD5E1" stroke="#475569" strokeWidth="1" />
    ))}
    <text x="56" y="14" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#FFFFFF">
      {isAr ? 'مشط الغسيل PBST' : 'PBST Wash Comb'}
    </text>
  </g>
);

export const ElisaReaderSVG: React.FC<{
  x: number;
  y: number;
  plateInserted: boolean;
  ready: boolean;
  isAr: boolean;
}> = ({ x, y, plateInserted, ready, isAr }) => (
  <g transform={`translate(${x}, ${y})`} data-testid="elisa-reader-unit">
    <rect
      x="0"
      y="0"
      width="148"
      height="66"
      rx="10"
      fill="#F8FAFC"
      stroke={ready ? '#0284C7' : '#64748B'}
      strokeWidth={ready ? 2.2 : 1.5}
    />
    <rect x="10" y="10" width="128" height="20" rx="5" fill="#0F172A" />
    <text
      x="74"
      y="23"
      textAnchor="middle"
      fontSize="9"
      fontWeight="900"
      fontFamily="ui-monospace, monospace"
      fill={plateInserted ? '#4ADE80' : '#7DD3FC'}
      direction="ltr"
    >
      {plateInserted ? 'READING 450nm…' : 'READER • 450 nm'}
    </text>
    {/* Plate bay slot */}
    <rect
      x="18"
      y="38"
      width="112"
      height="14"
      rx="3"
      fill={plateInserted ? '#0D9488' : '#E2E8F0'}
      stroke="#475569"
      strokeWidth="1.2"
    />
    <text x="74" y="61" textAnchor="middle" fontSize="8" fontWeight="800" fill="#334155">
      {isAr ? 'اسحب الشريحة للقراءة' : 'Drop Strip to Read'}
    </text>
  </g>
);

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

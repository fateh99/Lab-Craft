import React, { useState } from 'react';
import { Eye, Lock, Sparkles } from 'lucide-react';
import {
  CHROMOSOME_SPECS,
  KARYOTYPE_GROUPS,
  type ChromosomeKind,
  type KaryotypeGroupId,
} from '../../data/molecularCases';
import {
  getGroupChromosomes,
  getGroupProgress,
  getPairSlotIds,
  type ClinicalKaryotypingState,
  type DropHeightZone,
  type KaryotypeSpecimenItem,
  type MetaphaseQualityReport,
} from '../../engine/clinicalKaryotypingEngine';
import type { Language } from '../../types/lab';
import type { LabMode } from '../../types/labDiagnostics';
import { renderChemBidi } from '../common/ChemText';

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
}

export const CultureBenchSVG: React.FC<CultureBenchSVGProps> = ({
  bloodTransferred,
  phaAdded,
  flaskInIncubator,
  cultureProgressPct,
  cultureComplete,
  isAr,
  drawnTubeColor,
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
        {/* Inner glass window */}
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
        {/* Shelf */}
        <line x1="250" y1="230" x2="350" y2="230" stroke="#64748B" strokeWidth="2.5" />
        {/* Progress bar */}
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

      {/* RPMI-1640 Culture Flask */}
      <g
        data-testid="rpmi-flask"
        transform={`translate(${flaskX}, ${flaskY})`}
        style={{ cursor: bloodTransferred && phaAdded && !flaskInIncubator ? 'grab' : 'default' }}
      >
        <path
          d="M -10 -34 L 10 -34 L 10 -12 L 28 18 L 28 48 Q 28 54 22 54 L -22 54 Q -28 54 -28 48 L -28 18 L -10 -12 Z"
          fill="#FFFFFF"
          fillOpacity="0.92"
          stroke="#334155"
          strokeWidth="2"
        />
        {/* Pink-red RPMI medium */}
        <path
          d="M -25 22 L 25 22 L 25 48 Q 25 51 21 51 L -21 51 Q -25 51 -25 48 Z"
          fill={bloodTransferred ? '#BE123C' : '#F43F5E'}
          opacity={bloodTransferred ? 0.85 : 0.45}
        />
        {/* PHA sparkle dots when stimulated */}
        {phaAdded && (
          <g fill="#FDE047" opacity="0.9">
            <circle cx="-12" cy="34" r="2.2" />
            <circle cx="4" cy="40" r="2.5" />
            <circle cx="13" cy="31" r="2" />
            <circle cx="-4" cy="28" r="1.8" />
          </g>
        )}
        {/* Screw cap */}
        <rect x="-12" y="-42" width="24" height="10" rx="2.5" fill={cultureComplete ? '#10B981' : '#0284C7'} stroke="#0F172A" strokeWidth="1.2" />
        <rect x="-24" y="6" width="48" height="15" rx="3" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.9" />
        <text
          x="0"
          y="16.5"
          textAnchor="middle"
          fontSize="7.4"
          fontWeight="800"
          fill="#0F172A"
          fontFamily="ui-monospace, monospace"
        >
          RPMI-1640
        </text>
        {bloodTransferred && (
          <text
            x="0"
            y="43"
            textAnchor="middle"
            fontSize="7"
            fontWeight="800"
            fill="#FFFFFF"
            fontFamily="ui-monospace, monospace"
          >
            {phaAdded ? (cultureComplete ? '72h READY' : '+PHA') : '+BLOOD'}
          </text>
        )}
      </g>

      {/* Drawn blood tube resting on left */}
      <g data-testid="culture-source-tube" transform="translate(56, 232)">
        <rect x="-13" y="-34" width="26" height="68" rx="10" fill="#FFFFFF" stroke="#334155" strokeWidth="1.8" />
        <rect x="-11" y="-12" width="22" height="44" rx="8" fill="#991B1B" />
        <rect x="-15" y="-46" width="30" height="14" rx="4" fill={drawnTubeColor} stroke="#0F172A" strokeWidth="1.3" />
        <text
          x="0"
          y="48"
          textAnchor="middle"
          fontSize="8.2"
          fontWeight="800"
          fill="#0F172A"
        >
          {isAr ? 'الدم المسحوب' : 'Whole Blood'}
        </text>
      </g>

      {/* PHA mitogen vial */}
      <g
        data-testid="pha-vial"
        transform="translate(106, 244)"
        opacity={phaAdded ? 0.45 : 1}
      >
        <rect x="-13" y="-22" width="26" height="42" rx="5" fill="#FEF9C3" stroke="#CA8A04" strokeWidth="1.6" />
        <rect x="-10" y="-30" width="20" height="9" rx="2" fill="#CA8A04" stroke="#713F12" strokeWidth="1.1" />
        <text
          x="0"
          y="2"
          textAnchor="middle"
          fontSize="8.5"
          fontWeight="900"
          fill="#713F12"
          fontFamily="ui-monospace, monospace"
        >
          PHA
        </text>
        <text
          x="0"
          y="36"
          textAnchor="middle"
          fontSize="7.4"
          fontWeight="800"
          fill="#713F12"
        >
          {isAr ? 'محفّز انقسام' : 'Mitogen'}
        </text>
      </g>
    </g>
  );
};

export interface HarvestDropperSVGProps {
  x: number;
  y: number;
  hasSuspension: boolean;
  isDragging?: boolean;
}

export const HarvestDropperSVG: React.FC<HarvestDropperSVGProps> = ({
  x,
  y,
  hasSuspension,
  isDragging = false,
}) => (
  <g
    transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}
    style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
  >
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
  </g>
);

/* -------------------------------------------------------------------------- */
/* 3. MetaphaseMicroscopeSVG — 1000× oil optical viewport                     */
/* -------------------------------------------------------------------------- */

export interface MetaphaseMicroscopeSVGProps {
  quality: MetaphaseQualityReport;
  caseId: string;
  x?: number;
  y?: number;
  radius?: number;
  isAr: boolean;
}

export const MetaphaseMicroscopeSVG: React.FC<MetaphaseMicroscopeSVGProps> = ({
  quality,
  caseId,
  x = 200,
  y = 148,
  radius = 86,
  isAr,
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

  return (
    <g transform={`translate(${x}, ${y})`} data-testid="metaphase-microscope">
      {/* Dark brass/slate ocular bezel */}
      <circle cx="0" cy="0" r={radius + 10} fill="#1E293B" stroke="#0F172A" strokeWidth="3" />
      <circle
        cx="0"
        cy="0"
        r={radius}
        fill={quality.status === 'clean' ? '#F8FAFC' : quality.status === 'faint-no-giemsa' ? '#F1F5F9' : '#E2E8F0'}
        stroke="#475569"
        strokeWidth="2"
      />

      {/* Hairline optical reticle */}
      <line x1={-radius + 8} y1="0" x2={radius - 8} y2="0" stroke="#94A3B8" strokeWidth="0.6" strokeDasharray="3 4" opacity="0.45" />
      <line x1="0" y1={-radius + 8} x2="0" y2={radius - 8} stroke="#94A3B8" strokeWidth="0.6" strokeDasharray="3 4" opacity="0.45" />

      {/* Optical renderings based on real lab physics */}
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
            <circle key={i} cx={nx} cy={ny} r="10.5" fill="#334155" stroke="#0F172A" strokeWidth="1.2" opacity="0.82" />
          ))}
          <text
            x="0"
            y={radius - 20}
            textAnchor="middle"
            fontSize="9"
            fontWeight="800"
            fill="#DC2626"
          >
            {isAr ? 'نوى ساكنة فقط (0 أطوار)' : 'Non-dividing nuclei (0)'}
          </text>
        </g>
      )}

      {quality.status === 'tangled-no-colcemid-kcl' && (
        <g opacity="0.9">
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
            <g key={idx} transform={`translate(${s.cx * 0.36}, ${s.cy * 0.36}) rotate(${s.rot})`}>
              <ChromosomeSVG kind={s.kind} scale={0.46} opacity={0.84} />
            </g>
          ))}
        </g>
      )}

      {quality.status === 'faint-no-giemsa' && (
        <g>
          {spreadCoords.map((s, idx) => (
            <g key={idx} transform={`translate(${s.cx}, ${s.cy}) rotate(${s.rot})`}>
              <ChromosomeSVG kind={s.kind} scale={0.44} ghosted opacity={0.55} />
            </g>
          ))}
        </g>
      )}

      {quality.status === 'clean' && (
        <g>
          {spreadCoords.map((s, idx) => (
            <g key={idx} transform={`translate(${s.cx}, ${s.cy}) rotate(${s.rot})`}>
              <ChromosomeSVG kind={s.kind} scale={0.44} />
            </g>
          ))}
        </g>
      )}

      {/* Top optical label badge */}
      <rect x="-46" y={-radius - 20} width="92" height="17" rx="8.5" fill="#0F172A" />
      <text
        x="0"
        y={-radius - 8.5}
        textAnchor="middle"
        fontSize="8.8"
        fontWeight="800"
        fill="#38BDF8"
        fontFamily="ui-monospace, monospace"
        direction="ltr"
      >
        1000× OIL · MI {quality.mitoticIndexPct.toFixed(1)}%
      </text>
    </g>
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
      const cy = 142;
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

  // Compact ISCN quick-review strip showing which of the 8 groups are completely filled
  const placedMap = new Map<string, KaryotypeSpecimenItem>();
  for (const item of state.items) {
    if (item.placedSlotId) placedMap.set(item.placedSlotId, item);
  }

  return (
    <g>
      {/* Background workspace card */}
      <rect x="4" y="4" width="412" height="512" rx="14" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.4" />

      {/* 8 Group Selector Tabs (2 rows × 4 for crisp 390px tap targets) */}
      {KARYOTYPE_GROUPS.map((grp, idx) => {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        const tw = 96;
        const th = 26;
        const tx = 14 + col * 99;
        const ty = 12 + row * 31;
        const active = grp.id === state.activeGroup;
        const prog = getGroupProgress(state, grp.id);
        const complete = prog.placed === prog.total && prog.total > 0;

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
              fontSize="8.8"
              fontWeight="800"
              fill={active ? '#FFFFFF' : '#0F172A'}
              fontFamily="ui-monospace, monospace"
            >
              {grp.label}
            </text>
            <text
              x={tw - 7}
              y="16.5"
              textAnchor="end"
              fontSize="7.6"
              fontWeight="800"
              fill={active ? '#38BDF8' : complete ? '#059669' : '#64748B'}
              fontFamily="ui-monospace, monospace"
            >
              {prog.placed}/{prog.total}
            </text>
          </g>
        );
      })}

      {/* Pair Slot Boxes */}
      {groupSpec.pairs.map((pairKey, pIdx) => {
        const bx = startX + pIdx * (boxW + 8);
        const pairSlots = slots.filter((s) => s.pairKey === pairKey);
        const displayTitle =
          pairKey === 'Sex' ? 'X / Y' : pairKey;

        return (
          <g key={pairKey}>
            <rect
              x={bx}
              y="82"
              width={boxW}
              height="120"
              rx="10"
              fill="#F8FAFC"
              stroke="#CBD5E1"
              strokeWidth="1.3"
            />
            {/* Pair header bar */}
            <rect x={bx} y="82" width={boxW} height="20" rx="10" fill="#E2E8F0" />
            <rect x={bx} y="92" width={boxW} height="10" fill="#E2E8F0" />
            <text
              x={bx + boxW / 2}
              y="95.5"
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="900"
              fill="#0F172A"
              fontFamily="ui-monospace, monospace"
            >
              {displayTitle}
            </text>

            {/* Individual drop slots */}
            {pairSlots.map((slot) => {
              const occupying = placedMap.get(slot.slotId);
              const isExtraOptional = slot.slotId === 'pair-21-2';
              const isDragHover =
                drag &&
                Math.hypot(drag.x - slot.cx, drag.y - slot.cy) < 28;
              const wrongInTraining =
                occupying &&
                state.mode === 'training' &&
                (occupying.expectedPairKey !== slot.pairKey || occupying.currentOrientation === 180);

              return (
                <g key={slot.slotId} data-testid={`karyo-slot-${slot.slotId}`}>
                  <rect
                    x={slot.cx - 17}
                    y="108"
                    width="34"
                    height="82"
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
                  {isExtraOptional && !occupying && (
                    <text
                      x={slot.cx}
                      y="153"
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill="#CBD5E1"
                    >
                      +
                    </text>
                  )}

                  {/* Placed chromosome inside slot (draggable to swap/remove in Exam or Training) */}
                  {occupying && drag?.itemId !== occupying.id && (
                    <g
                      data-testid={`karyo-chr-${occupying.id}`}
                      style={{ cursor: 'grab', touchAction: 'none' }}
                      onPointerDown={(e) => onItemPointerDown(e, occupying, slot.cx, slot.cy)}
                    >
                      <ChromosomeSVG
                        kind={occupying.kind}
                        x={slot.cx}
                        y={slot.cy}
                        scale={0.96}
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

      {/* Unplaced Specimen Tray */}
      <rect
        x="14"
        y="214"
        width="392"
        height="224"
        rx="12"
        fill="#F1F5F9"
        stroke="#CBD5E1"
        strokeWidth="1.3"
      />
      <text
        x="210"
        y="233"
        textAnchor="middle"
        fontSize="9.2"
        fontWeight="800"
        fill="#334155"
      >
        {trayPositions.length === 0
          ? isAr
            ? 'اكتملت هذه المجموعة ✓ — اختر المجموعة التالية أعلاه'
            : 'Group Complete ✓ — Select next group tab above'
          : isAr
          ? 'انقر لقلب الصبغي 180° (p للأعلى) أو اسحبه إلى زوجه'
          : 'Tap to flip 180° (p-arm up) or drag into its matching pair'}
      </text>

      {trayPositions.map(({ item, x, y }) => {
        if (drag?.itemId === item.id) return null;
        return (
          <g
            key={item.id}
            data-testid={`karyo-chr-${item.id}`}
            style={{ cursor: 'grab', touchAction: 'none' }}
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
            />
          </g>
        );
      })}

      {/* Bottom Compact ISCN Quick-Review Strip */}
      <g transform="translate(14, 448)">
        <rect x="0" y="0" width="392" height="58" rx="10" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1.2" />
        <text
          x="12"
          y="16"
          fontSize="8"
          fontWeight="800"
          fill="#64748B"
        >
          {isAr ? 'مراجعة سريعة لجميع المجموعات (ISCN)' : 'Full Karyogram Progress (Groups A–G)'}
        </text>
        {KARYOTYPE_GROUPS.map((grp, idx) => {
          const prog = getGroupProgress(state, grp.id);
          const done = prog.placed === prog.total;
          const bx = 12 + idx * 46.5;
          return (
            <g
              key={grp.id}
              transform={`translate(${bx}, 24)`}
              style={{ cursor: 'pointer' }}
              onClick={() => onSelectGroup(grp.id)}
            >
              <rect
                x="0"
                y="0"
                width="42"
                height="24"
                rx="6"
                fill={done ? '#DCFCE7' : grp.id === state.activeGroup ? '#E0F2FE' : '#FFFFFF'}
                stroke={done ? '#10B981' : grp.id === state.activeGroup ? '#0284C7' : '#CBD5E1'}
                strokeWidth="1.1"
              />
              <text
                x="21"
                y="11"
                textAnchor="middle"
                fontSize="7.4"
                fontWeight="900"
                fill="#0F172A"
                fontFamily="ui-monospace, monospace"
              >
                {grp.id}
              </text>
              <text
                x="21"
                y="20"
                textAnchor="middle"
                fontSize="6.7"
                fontWeight="800"
                fill={done ? '#047857' : '#64748B'}
                fontFamily="ui-monospace, monospace"
              >
                {prog.placed}/{prog.total}
              </text>
            </g>
          );
        })}
      </g>

      {/* Active dragged chromosome + 1.8× Floating G-band Loupe */}
      {drag && draggedItem && (
        <g pointerEvents="none">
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

interface AtlasPhotoItem {
  id: string;
  src: string;
  title: { ar: string; en: string };
  caption: { ar: string; en: string };
  credit: string;
  fallbackKind: 'spread' | 'normal' | 't21' | 'ph' | 'bands';
}

const KARYOTYPE_ATLAS_ITEMS: readonly AtlasPhotoItem[] = [
  {
    id: 'spread',
    src: '/images/atlas/metaphase-spread-real.webp',
    title: { ar: 'انتشار استوائي حقيقي', en: 'Real Metaphase Spread' },
    caption: {
      ar: 'خلايا لمفاوية محفّزة بـ PHA ومتوقفة بـ Colcemid عند 1000×',
      en: 'PHA-stimulated, Colcemid-arrested lymphocytes at 1000× oil',
    },
    credit: 'Wikimedia Commons · CC BY-SA',
    fallbackKind: 'spread',
  },
  {
    id: 'normal',
    src: '/images/atlas/karyotype-normal-46xy.webp',
    title: { ar: 'مخطط ذكري طبيعي 46,XY', en: 'Normal Male 46,XY' },
    caption: {
      ar: '22 زوجاً جسمياً متماثلاً مع صبغي X كبير و Y قصير بلا سواتل',
      en: '22 symmetric autosomal pairs with X and short non-satellited Y',
    },
    credit: 'Wikimedia Commons / NHGRI · Public Domain',
    fallbackKind: 'normal',
  },
  {
    id: 't21',
    src: '/images/atlas/karyotype-trisomy21.webp',
    title: { ar: 'مرجع تثلث 21 (ذكر 47,XY,+21)', en: 'Reference Trisomy 21 (47,XY,+21)' },
    caption: {
      ar: 'صورة مرجعية لذكر (47,XY,+21) — مقارنةً بحالة ليان الأنثوية (47,XX,+21)',
      en: 'Reference male example (47,XY,+21) shown for comparison vs. Layan (47,XX,+21)',
    },
    credit: 'Wikimedia Commons / NHGRI · Public Domain',
    fallbackKind: 't21',
  },
  {
    id: 'ph',
    src: '/images/atlas/philadelphia-t9-22-cml.webp',
    title: { ar: 'صبغي فيلادلفيا t(9;22) (CML)', en: 'Philadelphia t(9;22) (CML)' },
    caption: {
      ar: 'انتقال متبادل ينتج der(9) متطاولاً و der(22) [Ph] قصيراً',
      en: 'Reciprocal exchange creating elongated der(9) and shortened Ph der(22)',
    },
    credit: 'Wikimedia Commons · CC BY-SA',
    fallbackKind: 'ph',
  },
  {
    id: 'bands',
    src: '/images/atlas/karyotype-bands-guide.webp',
    title: { ar: 'دليل أشرطة G-Bands', en: 'G-Band Morphology Guide' },
    caption: {
      ar: 'مقارنة الذراع القصير (p) للأعلى والطويل (q) للأسفل وموقع السنترومير',
      en: 'Compare short p-arm (up), long q-arm (down), and centromere position',
    },
    credit: 'Wikimedia Commons / NCBI · Public Domain',
    fallbackKind: 'bands',
  },
];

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
    label: { ar: 'الشكل وأشرطة p/q', en: 'Morphology & p/q G-Bands' },
    body: {
      ar: 'المجموعة A وسطية السنترومير، بينما D (13–15) و G (21–22) طرفية السنترومير مع سواتل علوية. وفق ISCN يُوضع الذراع p دائماً للأعلى.',
      en: 'Group A is metacentric, while D (13–15) and G (21–22) are acrocentric with satellites. ISCN always places the short p-arm upward.',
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

const AtlasSvgFallback: React.FC<{ kind: AtlasPhotoItem['fallbackKind'] }> = ({ kind }) => (
  <svg viewBox="0 0 180 108" className="w-full h-24 bg-slate-50 rounded-lg border border-slate-200">
    {kind === 'spread' && (
      <g transform="translate(90, 54)">
        <circle cx="0" cy="0" r="44" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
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
}

export const KaryotypeRealityBridgeCard: React.FC<KaryotypeRealityBridgeCardProps> = ({
  mode,
  submitted,
  lang,
}) => {
  const isAr = lang === 'ar';
  const locked = mode === 'exam' && !submitted;
  const [activeSpot, setActiveSpot] = useState<'tube' | 'bands' | 'abnormal'>('tube');
  const [failedImgs, setFailedImgs] = useState<Record<string, boolean>>({});
  const spotObj = HOTSPOTS.find((h) => h.id === activeSpot) ?? HOTSPOTS[0];

  return (
    <section
      data-testid="karyotype-reality-bridge"
      className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-2xs"
    >
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-1.5">
          {locked ? (
            <Lock className="w-4 h-4 text-amber-600 shrink-0" />
          ) : (
            <Sparkles className="w-4 h-4 text-teal-600 shrink-0" />
          )}
          <h3 className="text-xs sm:text-sm font-black text-slate-900">
            {isAr ? 'جسر الواقع المخبري — أطلس الكروموسومات الحقيقي' : 'Reality Bridge — Real Cytogenetics Atlas'}
          </h3>
        </div>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
          {locked ? (isAr ? 'مقفل في الامتحان' : 'Exam Locked') : isAr ? 'أطلس حقيقي' : 'Real Atlas'}
        </span>
      </div>

      {locked ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-center">
          <Eye className="w-5 h-5 text-amber-600 mx-auto mb-1" />
          <p className="text-xs font-bold text-amber-900">
            {isAr
              ? 'تُكشف صور المرجع الحقيقية بعد اعتماد التقرير النهائي في وضع الامتحان.'
              : 'Real reference micrographs unlock immediately after you submit your Exam report.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {KARYOTYPE_ATLAS_ITEMS.map((item) => (
              <figure
                key={item.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-2 flex flex-col gap-1.5"
              >
                {failedImgs[item.id] ? (
                  <AtlasSvgFallback kind={item.fallbackKind} />
                ) : (
                  <img
                    src={item.src}
                    alt={item.title[lang]}
                    referrerPolicy="no-referrer"
                    onError={() => setFailedImgs((prev) => ({ ...prev, [item.id]: true }))}
                    className="w-full h-24 object-contain bg-white rounded-lg border border-slate-200"
                  />
                )}
                <figcaption className="space-y-0.5">
                  <div className="text-[11px] font-extrabold text-slate-900">
                    {renderChemBidi(item.title[lang], isAr)}
                  </div>
                  <p className="text-[10px] leading-snug text-slate-600">
                    {renderChemBidi(item.caption[lang], isAr)}
                  </p>
                  <p className="text-[9px] text-slate-400" dir="ltr">
                    {item.credit}
                  </p>
                </figcaption>
              </figure>
            ))}
          </div>

          {/* 3 Interactive Educational Hotspots */}
          <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-2.5 space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {HOTSPOTS.map((spot) => (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => setActiveSpot(spot.id)}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold border cursor-pointer transition-colors ${
                    activeSpot === spot.id
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-white text-teal-900 border-teal-200 hover:bg-teal-100'
                  }`}
                >
                  {renderChemBidi(spot.label[lang], isAr)}
                </button>
              ))}
            </div>
            <p className="text-[11px] leading-relaxed text-slate-700 font-semibold">
              {renderChemBidi(spotObj.body[lang], isAr)}
            </p>
          </div>
        </div>
      )}
    </section>
  );
};

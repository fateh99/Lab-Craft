import React from 'react';
import type { Language } from '../../types/lab';
import {
  BENCH_KINGDOMS,
  CHALLENGE_TIMEPOINTS,
  ChallengeKingdomId,
  ChallengeTimepoint,
  CosmeticMatrixId,
  TIMEPOINT_DIAL_ANGLES,
} from '../../engine/cosmeticsChallengeEngine';

export const KINGDOM_COLORS: Record<ChallengeKingdomId, { main: string; light: string; border: string }> = {
  bacteria: { main: '#0284C7', light: '#E0F2FE', border: '#38BDF8' },
  yeast: { main: '#D97706', light: '#FEF3C7', border: '#FBBF24' },
  mold: { main: '#059669', light: '#D1FAE5', border: '#34D399' },
};

/**
 * High-detail layered SVG for either a 20 g Wide-Mouth Cosmetic Cream Jar
 * or a 20 mL Translucent Amber Botanical Shampoo Bottle.
 */
export function CosmeticContainerSvg({
  matrixId,
  kingdom,
  lidOpen,
  inoculated,
  homogenizePct,
  homogenized,
  foamLevel = 0,
  tiltDeg = 0,
  highlighted = false,
  compact = false,
  lang = 'en',
}: {
  matrixId: CosmeticMatrixId;
  kingdom: ChallengeKingdomId;
  lidOpen: boolean;
  inoculated: boolean;
  homogenizePct: number;
  homogenized: boolean;
  foamLevel?: number;
  tiltDeg?: number;
  highlighted?: boolean;
  compact?: boolean;
  lang?: Language;
}) {
  const isAr = lang === 'ar';
  const kc = KINGDOM_COLORS[kingdom];
  const shortCode = kingdom === 'bacteria' ? 'P. aerug.' : kingdom === 'yeast' ? 'C. alb.' : 'A. bras.';
  const scale = compact ? 0.82 : 1;

  if (matrixId === 'face-cream') {
    const swirlOpacity = Math.min(1, homogenizePct / 100);
    return (
      <g transform={`scale(${scale})`}>
        {/* Soft drop shadow */}
        <ellipse cx="0" cy="48" rx="44" ry="8" fill="#0F172A" opacity="0.14" />

        {/* Highlight halo */}
        {highlighted && (
          <rect
            x="-48"
            y="-40"
            width="96"
            height="94"
            rx="16"
            fill="none"
            stroke="#0EA5E9"
            strokeWidth="2.5"
            strokeDasharray="6 4"
          />
        )}

        {/* Frosted glass wide-mouth jar body */}
        <rect
          x="-42"
          y="-16"
          width="84"
          height="62"
          rx="14"
          fill="#F8FAFC"
          stroke="#CBD5E1"
          strokeWidth="2"
        />
        {/* Inner cream mass visible through frosted wall */}
        <rect
          x="-38"
          y="-10"
          width="76"
          height="52"
          rx="10"
          fill="#FFFFFF"
          opacity="0.92"
        />
        {/* Subtle vertical glass sheen */}
        <rect x="-34" y="-10" width="11" height="50" rx="5" fill="#E2E8F0" opacity="0.45" />
        <rect x="24" y="-10" width="6" height="50" rx="3" fill="#FFFFFF" opacity="0.8" />

        {/* Jar neck / metallic screw threads */}
        <rect
          x="-36"
          y="-24"
          width="72"
          height="10"
          rx="3"
          fill="#E2E8F0"
          stroke="#94A3B8"
          strokeWidth="1.4"
        />
        <line x1="-34" y1="-21" x2="34" y2="-21" stroke="#94A3B8" strokeWidth="1" opacity="0.7" />
        <line x1="-34" y1="-17" x2="34" y2="-17" stroke="#94A3B8" strokeWidth="1" opacity="0.7" />

        {/* Top cream surface & silky O/W swirl when lid is open */}
        <ellipse
          cx="0"
          cy="-23"
          rx="33"
          ry="9"
          fill="#FFFDF9"
          stroke="#E2E8F0"
          strokeWidth="1.4"
        />
        {lidOpen && (
          <g>
            {/* Silky emulsion swirl */}
            <path
              d="M -18 -23 C -12 -28, 12 -28, 18 -23 C 12 -19, -10 -19, -8 -23 C -5 -26, 6 -26, 6 -23"
              fill="none"
              stroke="#E2E8F0"
              strokeWidth="2"
              strokeLinecap="round"
            />
            {/* Inoculum droplet visible before homogenization blends it in */}
            {inoculated && !homogenized && (
              <ellipse
                cx="0"
                cy="-23"
                rx={6 + swirlOpacity * 14}
                ry={3 + swirlOpacity * 3}
                fill={kc.main}
                opacity={Math.max(0.18, 0.85 - swirlOpacity * 0.65)}
              />
            )}
            {/* Subtle tint once fully homogenized */}
            {homogenized && (
              <ellipse cx="0" cy="-23" rx="28" ry="6.5" fill={kc.light} opacity="0.55" />
            )}
          </g>
        )}

        {/* Twist-off metallic white lid (closed vs slid off to upper-right) */}
        <g
          transform={lidOpen ? 'translate(26, -42) rotate(18)' : 'translate(0, -31)'}
          style={{ transition: 'transform 260ms cubic-bezier(0.22,1,0.36,1)' }}
        >
          <rect
            x="-38"
            y="-8"
            width="76"
            height="14"
            rx="5"
            fill="#F1F5F9"
            stroke="#64748B"
            strokeWidth="1.6"
          />
          <rect x="-34" y="-6" width="68" height="4" rx="2" fill="#FFFFFF" opacity="0.85" />
          {/* Knurled grip ridges */}
          {[-26, -18, -10, -2, 6, 14, 22].map((gx) => (
            <line
              key={gx}
              x1={gx}
              y1="-5"
              x2={gx}
              y2="4"
              stroke="#94A3B8"
              strokeWidth="1.2"
              opacity="0.7"
            />
          ))}
        </g>

        {/* Crisp clinical label on jar body */}
        <rect
          x="-34"
          y="2"
          width="68"
          height="32"
          rx="6"
          fill="#FFFFFF"
          stroke={kc.border}
          strokeWidth="1.6"
        />
        <rect x="-34" y="2" width="68" height="9" rx="5" fill={kc.main} />
        <text
          x="0"
          y="9.2"
          textAnchor="middle"
          fontSize="6.8"
          fontWeight="800"
          fill="#FFFFFF"
          direction="ltr"
          unicodeBidi="bidi-override"
        >
          {shortCode}
        </text>
        <text
          x="0"
          y="21"
          textAnchor="middle"
          fontSize="8.2"
          fontWeight="800"
          fill="#0F172A"
          direction="ltr"
        >
          20 g O/W
        </text>
        <text
          x="0"
          y="30.5"
          textAnchor="middle"
          fontSize={isAr ? '6.8' : '6.6'}
          fontWeight="700"
          fill={homogenized ? '#059669' : inoculated ? '#0284C7' : '#64748B'}
          direction={isAr ? 'rtl' : 'ltr'}
          unicodeBidi="embed"
        >
          {homogenized
            ? isAr
              ? 'مزج 100% ✓'
              : '100% MIXED ✓'
            : inoculated
              ? isAr
                ? `مزج ${Math.round(homogenizePct)}%`
                : `MIX ${Math.round(homogenizePct)}%`
              : lidOpen
                ? isAr
                  ? 'مفتوح · 200µL'
                  : 'OPEN · 200µL'
                : isAr
                  ? 'افتح الغطاء'
                  : 'TWIST LID'}
        </text>

        {/* Progress arc when stirring */}
        {inoculated && homogenizePct > 0 && homogenizePct < 100 && (
          <g transform="translate(0, 42)">
            <rect x="-30" y="0" width="60" height="4.5" rx="2.2" fill="#E2E8F0" />
            <rect
              x="-30"
              y="0"
              width={Math.max(4, (homogenizePct / 100) * 60)}
              height="4.5"
              rx="2.2"
              fill={kc.main}
            />
          </g>
        )}
      </g>
    );
  }

  // Translucent Amber Botanical Shampoo Bottle (20 mL)
  const clampedTilt = Math.max(-22, Math.min(22, tiltDeg));
  const foamH = Math.min(24, (foamLevel / 100) * 24);
  return (
    <g transform={`scale(${scale}) rotate(${clampedTilt})`}>
      <ellipse cx="0" cy="52" rx="34" ry="7" fill="#0F172A" opacity="0.14" />

      {highlighted && (
        <rect
          x="-38"
          y="-46"
          width="76"
          height="104"
          rx="16"
          fill="none"
          stroke="#D97706"
          strokeWidth="2.5"
          strokeDasharray="6 4"
        />
      )}

      {/* Bottle translucent amber shell */}
      <path
        d="M -14 -32 L 14 -32 L 26 -14 L 26 42 C 26 47, 21 50, 16 50 L -16 50 C -21 50, -26 47, -26 42 L -26 -14 Z"
        fill="#FEF3C7"
        fillOpacity="0.55"
        stroke="#B45309"
        strokeWidth="2"
      />

      {/* Golden botanical surfactant gel inside */}
      <path
        d={`M -23 ${-2 + clampedTilt * 0.25} Q 0 ${2 - clampedTilt * 0.15}, 23 ${-2 - clampedTilt * 0.25} L 23 41 C 23 45, 19 47, 15 47 L -15 47 C -19 47, -23 45, -23 41 Z`}
        fill="#F59E0B"
        fillOpacity="0.62"
      />

      {/* Inoculum swirl cloud inside shampoo */}
      {inoculated && (
        <ellipse
          cx="0"
          cy="14"
          rx={homogenized ? 18 : 8 + (homogenizePct / 100) * 10}
          ry={homogenized ? 14 : 5 + (homogenizePct / 100) * 8}
          fill={kc.main}
          opacity={homogenized ? 0.28 : 0.52}
        />
      )}

      {/* Realistic foaming bubbles when shaken too fast */}
      {foamH > 1 && (
        <g>
          <rect
            x="-22"
            y={-2 - foamH}
            width="44"
            height={foamH + 2}
            rx="6"
            fill="#FFFFFF"
            fillOpacity="0.92"
            stroke="#FDE68A"
            strokeWidth="1"
          />
          {[-14, -6, 3, 12, -10, 0, 9].map((bx, i) => (
            <circle
              key={i}
              cx={bx}
              cy={-2 - (foamH * ((i % 3) + 1)) / 3.5}
              r={i % 2 === 0 ? 3.2 : 2.3}
              fill="#FFFFFF"
              stroke="#CBD5E1"
              strokeWidth="0.7"
            />
          ))}
        </g>
      )}

      {/* Specular glass reflection */}
      <rect x="-20" y="-12" width="6" height="54" rx="3" fill="#FFFFFF" opacity="0.5" />

      {/* Flip/screw cap */}
      <g
        transform={lidOpen ? 'translate(22, -46) rotate(24)' : 'translate(0, -40)'}
        style={{ transition: 'transform 260ms cubic-bezier(0.22,1,0.36,1)' }}
      >
        <rect
          x="-15"
          y="-6"
          width="30"
          height="14"
          rx="4"
          fill="#1E293B"
          stroke="#0F172A"
          strokeWidth="1.4"
        />
        <rect x="-11" y="-4" width="22" height="3" rx="1.5" fill="#64748B" opacity="0.65" />
      </g>

      {/* Bottle front label */}
      <rect
        x="-23"
        y="4"
        width="46"
        height="34"
        rx="5"
        fill="#FFFFFF"
        fillOpacity="0.96"
        stroke={kc.border}
        strokeWidth="1.5"
      />
      <rect x="-23" y="4" width="46" height="9" rx="4" fill={kc.main} />
      <text x="0" y="11" textAnchor="middle" fontSize="6.4" fontWeight="800" fill="#FFFFFF" direction="ltr">
        {shortCode}
      </text>
      <text
        x="0"
        y="22.5"
        textAnchor="middle"
        fontSize="7.4"
        fontWeight="800"
        fill="#0F172A"
        direction={isAr ? 'rtl' : 'ltr'}
        unicodeBidi="embed"
      >
        {isAr ? '20 mL جل' : '20 mL GEL'}
      </text>
      <text
        x="0"
        y="33"
        textAnchor="middle"
        fontSize="6.2"
        fontWeight="700"
        fill={homogenized ? '#059669' : foamLevel >= 60 ? '#DC2626' : '#0284C7'}
        direction={isAr ? 'rtl' : 'ltr'}
        unicodeBidi="embed"
      >
        {homogenized
          ? isAr
            ? 'ممزوج ✓'
            : 'MIXED ✓'
          : foamLevel >= 60
            ? isAr
              ? 'رغوة!'
              : 'FOAM!'
            : inoculated
              ? isAr
                ? `إمالة ${Math.round(homogenizePct)}%`
                : `TILT ${Math.round(homogenizePct)}%`
              : lidOpen
                ? isAr
                  ? 'مفتوح'
                  : 'OPEN'
                : isAr
                  ? 'افتح الغطاء'
                  : 'OPEN CAP'}
      </text>

      {inoculated && homogenizePct > 0 && homogenizePct < 100 && (
        <g transform="translate(0, 44)">
          <rect x="-22" y="0" width="44" height="4" rx="2" fill="#E2E8F0" />
          <rect
            x="-22"
            y="0"
            width={Math.max(4, (homogenizePct / 100) * 44)}
            height="4"
            rx="2"
            fill={kc.main}
          />
        </g>
      )}
    </g>
  );
}

/**
 * Color-coded Challenge Organism Inoculum Vial (10⁵–10⁶ vs 10⁴–10⁵ CFU/g target).
 */
export function ChallengeVialSvg({
  kingdom,
  highlighted = false,
  compact = false,
}: {
  kingdom: ChallengeKingdomId;
  highlighted?: boolean;
  compact?: boolean;
}) {
  const kc = KINGDOM_COLORS[kingdom];
  const info = BENCH_KINGDOMS.find((k) => k.id === kingdom)!;
  const s = compact ? 0.86 : 1;
  return (
    <g transform={`scale(${s})`}>
      {highlighted && (
        <rect
          x="-24"
          y="-34"
          width="48"
          height="74"
          rx="10"
          fill="none"
          stroke={kc.main}
          strokeWidth="2"
          strokeDasharray="4 3"
        />
      )}
      <rect x="-15" y="-22" width="30" height="54" rx="8" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.6" />
      {/* Liquid inoculum */}
      <rect x="-13" y="-2" width="26" height="32" rx="6" fill={kc.main} fillOpacity="0.82" />
      <rect x="-10" y="-16" width="4" height="42" rx="2" fill="#FFFFFF" opacity="0.55" />
      {/* Screw cap */}
      <rect x="-12" y="-30" width="24" height="10" rx="3" fill={kc.main} stroke="#0F172A" strokeWidth="1.1" />
      {/* Micro label */}
      <rect x="-14" y="6" width="28" height="16" rx="3" fill="#FFFFFF" fillOpacity="0.95" />
      <text x="0" y="13.5" textAnchor="middle" fontSize="6.2" fontWeight="900" fill="#0F172A">
        {info.shortTag}
      </text>
      <text x="0" y="20" textAnchor="middle" fontSize="5.4" fontWeight="700" fill={kc.main}>
        {kingdom === 'bacteria' ? '10⁵–10⁶' : '10⁴–10⁵'}
      </text>
    </g>
  );
}

/**
 * Brand-neutral 200 µL Micropipette.
 * Local origin (0,0) sits at grip center; tip apex sits at (0, +58).
 * When dragged, position group at translate(pt.x, pt.y - 54) so tip apex aligns at (pt.x, pt.y + 4).
 */
export function CosmeticsPipetteSvg({
  hasTip,
  cargoColor,
  volumeLabel = '200 µL',
  horizontal = false,
}: {
  hasTip: boolean;
  cargoColor: string | null;
  volumeLabel?: string;
  horizontal?: boolean;
}) {
  return (
    <g transform={horizontal ? 'rotate(-90)' : undefined}>
      {/* Plunger button */}
      <rect x="-6" y="-58" width="12" height="10" rx="3" fill="#0D9488" stroke="#115E59" strokeWidth="1.3" />
      <rect x="-3" y="-48" width="6" height="8" fill="#CBD5E1" />
      {/* Ergonomic handle body */}
      <path
        d="M -11 -40 L 11 -40 L 9 10 L -9 10 Z"
        fill="#FFFFFF"
        stroke="#475569"
        strokeWidth="1.6"
      />
      <rect x="-10" y="-32" width="20" height="14" rx="2.5" fill="#0F172A" />
      <text
        x="0"
        y="-23"
        textAnchor="middle"
        fontSize="5.1"
        fontWeight="800"
        fill="#5EEAD4"
        fontFamily="monospace"
        direction="ltr"
      >
        {volumeLabel}
      </text>
      {/* Teal grip collar */}
      <rect x="-9" y="-12" width="18" height="10" rx="3" fill="#0D9488" />
      {/* Lower shaft */}
      <path d="M -5 10 L 5 10 L 3 28 L -3 28 Z" fill="#E2E8F0" stroke="#64748B" strokeWidth="1.3" />

      {/* Detachable sterile polypropylene tip */}
      {hasTip && (
        <g>
          <path
            d="M -4.2 26 L 4.2 26 L 1.4 58 L -1.4 58 Z"
            fill="#E0F2FE"
            fillOpacity="0.85"
            stroke="#0284C7"
            strokeWidth="1.2"
          />
          {cargoColor && (
            <path
              d="M -2.8 39 L 2.8 39 L 1.2 57 L -1.2 57 Z"
              fill={cargoColor}
              fillOpacity="0.92"
            />
          )}
        </g>
      )}
    </g>
  );
}

/**
 * Polished stainless steel cosmetic mixing spatula (for viscous O/W cream homogenization).
 */
export function SterileSpatulaSvg({
  stainedColor = null,
  horizontal = false,
}: {
  stainedColor?: string | null;
  horizontal?: boolean;
}) {
  return (
    <g transform={horizontal ? 'rotate(-90)' : undefined}>
      {/* Upper handle */}
      <rect x="-4" y="-46" width="8" height="54" rx="4" fill="#CBD5E1" stroke="#475569" strokeWidth="1.4" />
      <rect x="-2" y="-42" width="2.2" height="46" rx="1" fill="#FFFFFF" opacity="0.75" />
      {/* Tapered neck */}
      <path d="M -3 8 L 3 8 L 2 24 L -2 24 Z" fill="#94A3B8" stroke="#475569" strokeWidth="1.2" />
      {/* Rounded mixing blade */}
      <path
        d="M -2 24 C -8 28, -8 44, 0 50 C 8 44, 8 28, 2 24 Z"
        fill="#E2E8F0"
        stroke="#475569"
        strokeWidth="1.4"
      />
      {/* Cream / strain coating if used */}
      {stainedColor && (
        <path
          d="M -4.5 34 C -5.5 41, -3 47, 0 49 C 3 47, 5.5 41, 4.5 34 Z"
          fill={stainedColor}
          opacity="0.75"
        />
      )}
    </g>
  );
}

/**
 * Sterile Pipette Tip Box + Biohazard Tip Eject Waste Bin
 */
export function TipBoxSvg({ highlighted = false, lang = 'en' }: { highlighted?: boolean; lang?: Language }) {
  const isAr = lang === 'ar';
  return (
    <g>
      {highlighted && (
        <rect
          x="-32"
          y="-24"
          width="64"
          height="50"
          rx="10"
          fill="none"
          stroke="#0EA5E9"
          strokeWidth="2.2"
          strokeDasharray="5 3"
        />
      )}
      <rect x="-28" y="-18" width="56" height="38" rx="7" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.8" />
      <rect x="-24" y="-14" width="48" height="24" rx="4" fill="#0284C7" fillOpacity="0.2" />
      {[-16, -8, 0, 8, 16].map((tx) =>
        [-8, 0, 8].map((ty) => (
          <circle
            key={`${tx}-${ty}`}
            cx={tx}
            cy={ty - 2}
            r="2.4"
            fill="#FFFFFF"
            stroke="#0284C7"
            strokeWidth="1"
          />
        ))
      )}
      <text
        x="0"
        y="17.5"
        textAnchor="middle"
        fontSize={isAr ? '6.8' : '6.5'}
        fontWeight="800"
        fill="#0369A1"
        direction={isAr ? 'rtl' : 'ltr'}
        unicodeBidi="embed"
      >
        {isAr ? 'أطراف معقمة' : 'STERILE TIPS'}
      </text>
    </g>
  );
}

export function WasteBinSvg({ highlighted = false, lang = 'en' }: { highlighted?: boolean; lang?: Language }) {
  const isAr = lang === 'ar';
  return (
    <g>
      {highlighted && (
        <rect
          x="-28"
          y="-26"
          width="56"
          height="54"
          rx="10"
          fill="none"
          stroke="#E11D48"
          strokeWidth="2.2"
          strokeDasharray="5 3"
        />
      )}
      <path
        d="M -20 -16 L 20 -16 L 16 22 C 16 24, 14 26, 11 26 L -11 26 C -14 26, -16 24, -16 22 Z"
        fill="#FFF1F2"
        stroke="#E11D48"
        strokeWidth="1.8"
      />
      <rect x="-23" y="-22" width="46" height="7" rx="3" fill="#E11D48" />
      <text
        x="0"
        y="4"
        textAnchor="middle"
        fontSize="7"
        fontWeight="900"
        fill="#BE123C"
        direction={isAr ? 'rtl' : 'ltr'}
        unicodeBidi="embed"
      >
        {isAr ? 'نفاية الأطراف' : 'TIP WASTE'}
      </text>
      <text
        x="0"
        y="14"
        textAnchor="middle"
        fontSize="6"
        fontWeight="700"
        fill="#9F1239"
        direction={isAr ? 'rtl' : 'ltr'}
        unicodeBidi="embed"
      >
        {isAr ? 'طرد' : 'EJECT'}
      </text>
    </g>
  );
}

/**
 * 9 mL Eugon LT 100 / Modified Letheen Neutralizer Tube with Tween 80, Lecithin & Glass Beads.
 */
export function EugonNeutralizerTubeSvg({
  hasSample,
  shakePct,
  neutralized,
  shakeOffsetX = 0,
  highlighted = false,
  lang = 'en',
}: {
  hasSample: boolean;
  shakePct: number;
  neutralized: boolean;
  shakeOffsetX?: number;
  highlighted?: boolean;
  lang?: Language;
}) {
  const isAr = lang === 'ar';
  const beadJitter = shakeOffsetX * 0.45;
  const emulsionDisperse = Math.min(1, shakePct / 100);
  return (
    <g transform={`translate(${shakeOffsetX}, 0) rotate(${shakeOffsetX * 0.35})`}>
      {highlighted && (
        <rect
          x="-26"
          y="-66"
          width="52"
          height="136"
          rx="14"
          fill="none"
          stroke="#0EA5E9"
          strokeWidth="2.4"
          strokeDasharray="5 4"
        />
      )}

      {/* Borosilicate glass tube */}
      <path
        d="M -18 -54 L 18 -54 L 18 42 C 18 54, 10 62, 0 62 C -10 62, -18 54, -18 42 Z"
        fill="#F8FAFC"
        fillOpacity="0.72"
        stroke="#64748B"
        strokeWidth="2"
      />
      {/* Rolled glass rim */}
      <rect x="-21" y="-58" width="42" height="6" rx="3" fill="#E2E8F0" stroke="#64748B" strokeWidth="1.5" />

      {/* 9 mL Eugon LT 100 golden-amber broth */}
      <path
        d="M -16 -10 L 16 -10 L 16 42 C 16 52, 9 59, 0 59 C -9 59, -16 52, -16 42 Z"
        fill={neutralized ? '#FDE68A' : '#FCD34D'}
        fillOpacity={neutralized ? 0.85 : 0.65}
      />

      {/* Emulsion sample blob -> disperses smoothly into homogeneous neutralized suspension */}
      {hasSample && (
        <g>
          {!neutralized ? (
            <ellipse
              cx={shakeOffsetX * 0.2}
              cy={-4 + emulsionDisperse * 16}
              rx={9 + emulsionDisperse * 5}
              ry={6 - emulsionDisperse * 2}
              fill="#FFFFFF"
              fillOpacity={0.9 - emulsionDisperse * 0.4}
            />
          ) : (
            <ellipse cx="0" cy="18" rx="13" ry="20" fill="#FFFBEB" fillOpacity="0.45" />
          )}
        </g>
      )}

      {/* Sparkling Glass Beads at bottom of neutralizer tube */}
      {[
        { x: -8, y: 48 },
        { x: 0, y: 52 },
        { x: 8, y: 48 },
        { x: -4, y: 43 },
        { x: 5, y: 43 },
        { x: 0, y: 38 },
      ].map((b, i) => (
        <circle
          key={i}
          cx={b.x + (i % 2 === 0 ? beadJitter : -beadJitter)}
          cy={b.y - Math.abs(beadJitter) * (i % 3) * 0.6}
          r="3.4"
          fill="#E0F2FE"
          stroke="#94A3B8"
          strokeWidth="0.9"
        />
      ))}

      {/* Glass highlight */}
      <rect x="-13" y="-48" width="4.5" height="86" rx="2.2" fill="#FFFFFF" opacity="0.65" />

      {/* Label strip */}
      <rect x="-26" y="-36" width="52" height="22" rx="4" fill="#FFFFFF" stroke="#D97706" strokeWidth="1.3" />
      <text x="0" y="-26.5" textAnchor="middle" fontSize="6.2" fontWeight="900" fill="#92400E" direction="ltr">
        EUGON LT 100
      </text>
      <text
        x="0"
        y="-18"
        textAnchor="middle"
        fontSize="5.4"
        fontWeight="700"
        fill="#64748B"
        direction={isAr ? 'rtl' : 'ltr'}
        unicodeBidi="embed"
      >
        {isAr ? '9 mL + خرز' : '9 mL + Beads'}
      </text>

      {/* Shake progress bar */}
      {hasSample && (
        <g transform="translate(0, 68)">
          <rect x="-24" y="0" width="48" height="5" rx="2.5" fill="#E2E8F0" />
          <rect
            x="-24"
            y="0"
            width={Math.max(4, (shakePct / 100) * 48)}
            height="5"
            rx="2.5"
            fill={neutralized ? '#059669' : '#D97706'}
          />
        </g>
      )}
    </g>
  );
}

/**
 * Translucent TSA / SDA Agar Plate with aliquot drop, spread sheen, and colony dots once logged.
 */
export function CosmeticsAgarPlateSvg({
  hasAliquot,
  spreadPct,
  logged,
  colonyCountVisual = 14,
  highlighted = false,
  compact = false,
  lang = 'en',
}: {
  hasAliquot: boolean;
  spreadPct: number;
  logged: boolean;
  colonyCountVisual?: number;
  highlighted?: boolean;
  compact?: boolean;
  lang?: Language;
}) {
  const isAr = lang === 'ar';
  const r = compact ? 42 : 50;
  const spreadRadius = Math.max(8, (spreadPct / 100) * (r - 8));
  const seedPoints = [
    [-16, -12], [12, -16], [18, 4], [-14, 14], [2, 18], [-22, 2], [6, -2],
    [-6, -20], [16, -6], [-8, 6], [10, 14], [-18, -2], [20, -10], [0, -10],
    [-12, -18], [8, 6], [-4, 16], [14, 10],
  ];
  const visibleColonies = seedPoints.slice(0, Math.min(seedPoints.length, colonyCountVisual));

  return (
    <g>
      {highlighted && (
        <circle
          cx="0"
          cy="0"
          r={r + 8}
          fill="none"
          stroke="#0EA5E9"
          strokeWidth="2.4"
          strokeDasharray="6 4"
        />
      )}
      {/* Dish outer rim */}
      <circle cx="0" cy="0" r={r + 3} fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1.8" />
      {/* TSA / SDA translucent nutrient agar */}
      <circle cx="0" cy="0" r={r - 1} fill="#FEF9C3" stroke="#FDE047" strokeWidth="1.2" />
      <circle cx="0" cy="0" r={r - 6} fill="#FEFCE8" fillOpacity="0.55" />

      {/* Aliquot droplet / spread sheen */}
      {hasAliquot && !logged && (
        <circle
          cx="0"
          cy="0"
          r={spreadRadius}
          fill="#38BDF8"
          fillOpacity={Math.max(0.16, 0.45 - (spreadPct / 100) * 0.25)}
          stroke="#0284C7"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
      )}

      {/* Logged CFU colonies (bacteria, yeast, mold dots) */}
      {logged &&
        visibleColonies.map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx * (compact ? 0.8 : 1)}
            cy={cy * (compact ? 0.8 : 1)}
            r={idx % 4 === 0 ? 3.2 : 2.1}
            fill={idx % 3 === 0 ? '#0284C7' : idx % 3 === 1 ? '#D97706' : '#059669'}
            opacity="0.85"
          />
        ))}

      {/* Curved glass highlight */}
      <path
        d={`M ${-r * 0.65} ${-r * 0.45} A ${r * 0.78} ${r * 0.78} 0 0 1 ${r * 0.45} ${-r * 0.65}`}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="3.5"
        strokeLinecap="round"
        opacity="0.72"
      />

      <text
        x="0"
        y={r + 16}
        textAnchor="middle"
        fontSize="8.5"
        fontWeight="800"
        fill="#334155"
        direction={isAr ? 'rtl' : 'ltr'}
        unicodeBidi="embed"
      >
        {logged
          ? 'TSA / SDA ✓'
          : hasAliquot
            ? isAr
              ? `فرد ${Math.round(spreadPct)}%`
              : `SPREAD ${Math.round(spreadPct)}%`
            : isAr
              ? 'آغار TSA / SDA'
              : 'TSA / SDA AGAR'}
      </text>
    </g>
  );
}

/**
 * Sterile L-Spreader ("Hockey Stick" cell spreader).
 */
export function LSpreaderSvg() {
  return (
    <g>
      <path
        d="M 0 -42 L 0 16 L 26 28"
        fill="none"
        stroke="#0284C7"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 0 -42 L 0 16 L 26 28"
        fill="none"
        stroke="#BAE6FD"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

/**
 * 22.5 °C ± 2.5 °C Incubator with a rotatable physical 28-Day Dial (T0 -> T7 -> T14 -> T28).
 */
export function IncubatorRotaryDialSvg({
  activeTimepoint,
  dialAngleDeg,
  canAdvance,
  nextTimepoint,
  compact = false,
}: {
  activeTimepoint: ChallengeTimepoint;
  dialAngleDeg: number;
  canAdvance: boolean;
  nextTimepoint: ChallengeTimepoint | null;
  compact?: boolean;
}) {
  const s = compact ? 0.84 : 1;
  return (
    <g transform={`scale(${s})`}>
      {/* Incubator chassis */}
      <rect
        x="-64"
        y="-62"
        width="128"
        height="128"
        rx="14"
        fill="#1E293B"
        stroke="#475569"
        strokeWidth="2"
      />
      {/* Digital 22.5 °C display */}
      <rect x="-52" y="-52" width="104" height="22" rx="5" fill="#0F172A" stroke="#334155" strokeWidth="1.2" />
      <circle cx="-42" cy="-41" r="3" fill={canAdvance ? '#10B981' : '#38BDF8'} />
      <text
        x="4"
        y="-37.5"
        textAnchor="middle"
        fontSize="9.2"
        fontWeight="900"
        fill="#38BDF8"
        fontFamily="monospace"
        direction="ltr"
      >
        22.5 °C · {activeTimepoint}
      </text>

      {/* Rotary dial outer track */}
      <g transform="translate(0, 14)">
        {canAdvance && (
          <circle
            cx="0"
            cy="0"
            r="39"
            fill="none"
            stroke="#10B981"
            strokeWidth="2.5"
            strokeDasharray="6 4"
          />
        )}
        <circle cx="0" cy="0" r="33" fill="#0F172A" stroke="#475569" strokeWidth="2" />

        {/* 4 Timepoint notch markers */}
        {CHALLENGE_TIMEPOINTS.map((tp) => {
          const deg = TIMEPOINT_DIAL_ANGLES[tp];
          const rad = ((deg - 90) * Math.PI) / 180;
          const lx = Math.cos(rad) * 43;
          const ly = Math.sin(rad) * 43;
          const isCurrent = tp === activeTimepoint;
          const isNext = tp === nextTimepoint && canAdvance;
          return (
            <g key={tp}>
              <text
                x={lx}
                y={ly + 3}
                textAnchor="middle"
                fontSize="8.2"
                fontWeight="900"
                fill={isCurrent ? '#38BDF8' : isNext ? '#34D399' : '#94A3B8'}
              >
                {tp}
              </text>
            </g>
          );
        })}

        {/* Rotatable knurled metallic knob */}
        <g
          transform={`rotate(${dialAngleDeg})`}
          style={{ transition: 'transform 220ms cubic-bezier(0.22,1,0.36,1)' }}
        >
          <circle cx="0" cy="0" r="24" fill="#334155" stroke="#94A3B8" strokeWidth="2" />
          <circle cx="0" cy="0" r="18" fill="#1E293B" stroke="#64748B" strokeWidth="1.2" />
          {/* Pointer indicator */}
          <rect x="-2.5" y="-22" width="5" height="14" rx="2.5" fill={canAdvance ? '#34D399' : '#38BDF8'} />
        </g>
      </g>
    </g>
  );
}

import React, { useId, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  Lock,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { Language } from '../../types/lab';
import type { LabRunMode } from '../../types/labDiagnostics';
import {
  QC_ERROR_TOLERANCE_PCT,
  TARGET_DILUTED_MOLARITY,
  TARGET_STOCK_MOLARITY,
  computeCuSO4Color,
  computeParallaxApparentOffsetMl,
  type ChemEvaluationResult,
} from './chemEngine';
import { TOUCH_POINTER_Y_OFFSET_PX } from '../../utils/kineticPointer';

/* -------------------------------------------------------------------------- */
/* 1. AnalyticalBalanceSVG                                                    */
/* -------------------------------------------------------------------------- */

export interface AnalyticalBalanceSVGProps {
  x?: number;
  y?: number;
  scale?: number;
  lang: Language;
  displayMassFormatted: string;
  isStable: boolean;
  isTared: boolean;
  shieldOpen: boolean;
  boatOnPan: boolean;
  crystalsGrams: number;
  onToggleShield: (open: boolean) => void;
  onTare: () => void;
  highlightTare?: boolean;
  highlightShield?: boolean;
  highlightPan?: boolean;
  panDropActive?: boolean;
  /** Optional crystal appearance override (defaults to azure blue CuSO4·5H2O) */
  crystalColor?: 'blue' | 'white';
  /** Optional mass ceiling used to visually scale the crystal heap on the boat */
  crystalScaleMaxG?: number;
}

export const AnalyticalBalanceSVG: React.FC<AnalyticalBalanceSVGProps> = ({
  x = 0,
  y = 0,
  scale = 1,
  lang,
  displayMassFormatted,
  isStable,
  isTared,
  shieldOpen,
  boatOnPan,
  crystalsGrams,
  onToggleShield,
  onTare,
  highlightTare = false,
  highlightShield = false,
  highlightPan = false,
  panDropActive = false,
  crystalColor = 'blue',
  crystalScaleMaxG = 6.3,
}) => {
  const uid = useId().replace(/:/g, '');
  const isAr = lang === 'ar';
  const dragStartY = useRef<number | null>(null);
  const movedRef = useRef(false);

  // Crystal heap visual radius from mass
  const crystalFill = Math.max(0, Math.min(1, crystalsGrams / crystalScaleMaxG));
  const crystalColors =
    crystalColor === 'white'
      ? {
          fill: '#F1F5F9',
          stroke: '#94A3B8',
          f1: '#FFFFFF',
          f2: '#E2E8F0',
          f3: '#CBD5E1',
        }
      : {
          fill: '#0284C7',
          stroke: '#0369A1',
          f1: '#7DD3FC',
          f2: '#BAE6FD',
          f3: '#38BDF8',
        };

  const handleDoorPointerDown = (e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pointerY =
      e.pointerType === 'touch' ? e.clientY + TOUCH_POINTER_Y_OFFSET_PX : e.clientY;
    dragStartY.current = pointerY;
    movedRef.current = false;
  };

  const handleDoorPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    if (dragStartY.current === null) return;
    const pointerY =
      e.pointerType === 'touch' ? e.clientY + TOUCH_POINTER_Y_OFFSET_PX : e.clientY;
    const dy = pointerY - dragStartY.current;
    if (Math.abs(dy) > 10) {
      movedRef.current = true;
      if (dy < -14 && !shieldOpen) {
        onToggleShield(true);
        dragStartY.current = pointerY;
      } else if (dy > 14 && shieldOpen) {
        onToggleShield(false);
        dragStartY.current = pointerY;
      }
    }
  };

  const handleDoorPointerUp = (e: React.PointerEvent<SVGGElement>) => {
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (dragStartY.current !== null && !movedRef.current) {
      onToggleShield(!shieldOpen);
    }
    dragStartY.current = null;
    movedRef.current = false;
  };

  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale})`}
      data-testid="analytical-balance-svg"
      style={{ touchAction: 'none', userSelect: 'none' }}
    >
      <defs>
        <linearGradient id={`balBody-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="65%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <linearGradient id={`balGlass-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="rgba(224,242,254,0.42)" />
          <stop offset="50%" stopColor="rgba(255,255,255,0.14)" />
          <stop offset="100%" stopColor="rgba(186,230,253,0.34)" />
        </linearGradient>
        <linearGradient id={`panMetal-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#94A3B8" />
          <stop offset="50%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#64748B" />
        </linearGradient>
      </defs>

      {/* Soft bench shadow */}
      <ellipse cx="105" cy="212" rx="96" ry="10" fill="rgba(15,23,42,0.14)" />

      {/* Draft-shield glass chamber frame */}
      <rect
        x="24"
        y="12"
        width="162"
        height="122"
        rx="8"
        fill="rgba(241,245,249,0.55)"
        stroke="#94A3B8"
        strokeWidth="2.5"
      />
      {/* Back glass interior */}
      <rect x="30" y="18" width="150" height="112" rx="5" fill="rgba(255,255,255,0.72)" />
      {/* Top stainless handle rail */}
      <rect x="22" y="8" width="166" height="8" rx="4" fill="#64748B" />

      {/* Weighing Pan Stem & Stainless Plate */}
      <rect x="99" y="114" width="12" height="18" rx="2" fill="#475569" />
      <ellipse
        cx="105"
        cy="115"
        rx="44"
        ry="7"
        fill={`url(#panMetal-${uid})`}
        stroke={panDropActive ? '#0EA5E9' : '#475569'}
        strokeWidth={panDropActive ? 2.5 : 1.5}
      />
      {highlightPan && (
        <ellipse
          cx="105"
          cy="114"
          rx="48"
          ry="11"
          fill="none"
          stroke="#0EA5E9"
          strokeWidth="2"
          strokeDasharray="4 3"
        />
      )}

      {/* Weighing Boat + CuSO4·5H2O Crystals on Pan */}
      {boatOnPan && (
        <g transform="translate(105, 108)" data-testid="balance-boat-on-pan">
          {/* Boat translucent polymer tray */}
          <path
            d="M -32,-4 L 32,-4 L 24,6 L -24,6 Z"
            fill="#F8FAFC"
            stroke="#64748B"
            strokeWidth="1.4"
          />
          <ellipse cx="0" cy="-4" rx="32" ry="4.5" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1" />

          {/* Reagent crystals heap */}
          {crystalFill > 0 && (
            <g>
              <path
                d={`M ${-22 * crystalFill},-3 Q 0,${-4 - 22 * crystalFill} ${22 * crystalFill},-3 Z`}
                fill={crystalColors.fill}
                stroke={crystalColors.stroke}
                strokeWidth="1"
              />
              {/* Sparkle crystal facets */}
              {crystalFill > 0.12 && (
                <>
                  <circle cx={-6 * crystalFill} cy={-6 * crystalFill} r="1.8" fill={crystalColors.f1} />
                  <circle cx={4 * crystalFill} cy={-8 * crystalFill} r="1.5" fill={crystalColors.f2} />
                  <circle cx={1 * crystalFill} cy={-4 * crystalFill} r="1.7" fill={crystalColors.f3} />
                </>
              )}
            </g>
          )}
        </g>
      )}

      {/* Sliding Front Draft-Shield Glass Door (draggable up/down + tap fallback) */}
      <g
        data-testid="balance-draft-shield"
        role="button"
        tabIndex={0}
        aria-label={
          isAr
            ? shieldOpen
              ? 'إغلاق حاجز الهواء الزجاجي'
              : 'فتح حاجز الهواء الزجاجي'
            : shieldOpen
              ? 'Close glass draft shield'
              : 'Open glass draft shield'
        }
        onPointerDown={handleDoorPointerDown}
        onPointerMove={handleDoorPointerMove}
        onPointerUp={handleDoorPointerUp}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggleShield(!shieldOpen);
          }
        }}
        className="cursor-grab active:cursor-grabbing"
      >
        <g
          transform={`translate(0, ${shieldOpen ? -62 : 0})`}
          style={{ transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        >
          <rect
            x="28"
            y="18"
            width="154"
            height="112"
            rx="4"
            fill={`url(#balGlass-${uid})`}
            stroke={highlightShield ? '#0EA5E9' : '#38BDF8'}
            strokeWidth={highlightShield ? 2.4 : 1.3}
          />
          {/* Diagonal glass glare */}
          <line x1="44" y1="28" x2="72" y2="56" stroke="rgba(255,255,255,0.65)" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="56" y1="28" x2="76" y2="48" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" strokeLinecap="round" />
          {/* Door grip handle */}
          <rect x="83" y="114" width="44" height="9" rx="4.5" fill="#475569" />
          <line x1="93" y1="118.5" x2="117" y2="118.5" stroke="#CBD5E1" strokeWidth="1.8" strokeLinecap="round" />
        </g>
        {/* Subtle door status tag */}
        <rect
          x="130"
          y="21"
          width="48"
          height="15"
          rx="4"
          fill={shieldOpen ? '#FEF3C7' : '#DCFCE7'}
          stroke={shieldOpen ? '#F59E0B' : '#10B981'}
          strokeWidth="1"
        />
        <text
          x="154"
          y="31.5"
          textAnchor="middle"
          fontSize="8.5"
          fontWeight="800"
          fill={shieldOpen ? '#92400E' : '#065F46'}
        >
          {shieldOpen ? (isAr ? 'مفتوح' : 'OPEN') : isAr ? 'مغلق' : 'SHUT'}
        </text>
      </g>

      {/* Balance Base Chassis */}
      <path
        d="M 14,132 L 196,132 L 204,198 Q 204,206 194,206 L 16,206 Q 6,206 6,198 Z"
        fill={`url(#balBody-${uid})`}
        stroke="#94A3B8"
        strokeWidth="2"
      />
      <rect x="20" y="206" width="18" height="5" rx="2" fill="#334155" />
      <rect x="172" y="206" width="18" height="5" rx="2" fill="#334155" />

      {/* 4-Decimal Digital LCD Panel */}
      <rect
        x="24"
        y="144"
        width="120"
        height="46"
        rx="6"
        fill="#0F172A"
        stroke="#334155"
        strokeWidth="1.8"
      />
      <rect x="29" y="148" width="110" height="38" rx="4" fill="#0B2239" />

      {/* Stability badge & TARE status inside LCD */}
      <circle
        cx="38"
        cy="157"
        r="3.2"
        fill={isStable ? '#10B981' : '#F59E0B'}
      />
      <text
        x="45"
        y="160"
        fontSize="8"
        fontWeight="700"
        fill={isStable ? '#34D399' : '#FBBF24'}
        direction="ltr"
      >
        {isStable ? (isAr ? 'مستقر' : 'STABLE') : isAr ? 'متذبذب' : 'DRAFT'}
      </text>
      {isTared && (
        <text x="132" y="160" textAnchor="end" fontSize="8" fontWeight="800" fill="#38BDF8">
          NET
        </text>
      )}

      {/* 4-decimal readout */}
      <text
        x="126"
        y="180"
        textAnchor="end"
        fontSize="19"
        fontWeight="800"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        fill="#E0F2FE"
        direction="ltr"
        data-testid="balance-lcd-readout"
      >
        {displayMassFormatted}
      </text>
      <text
        x="130"
        y="180"
        fontSize="11"
        fontWeight="700"
        fill="#7DD3FC"
        direction="ltr"
      >
        g
      </text>

      {/* Hardware TARE Button */}
      <g
        data-testid="balance-tare-btn"
        role="button"
        tabIndex={0}
        aria-label={isAr ? 'تصفير الميزان التحليلي TARE' : 'Tare analytical balance'}
        onClick={(e) => {
          e.stopPropagation();
          onTare();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onTare();
          }
        }}
        className="cursor-pointer"
      >
        <rect
          x="151"
          y="148"
          width="43"
          height="38"
          rx="8"
          fill={isTared ? '#059669' : '#2563EB'}
          stroke={highlightTare ? '#FBBF24' : '#1E40AF'}
          strokeWidth={highlightTare ? 2.5 : 1.5}
        />
        <text
          x="172.5"
          y="165"
          textAnchor="middle"
          fontSize="9.5"
          fontWeight="900"
          fill="#FFFFFF"
          direction="ltr"
        >
          TARE
        </text>
        <text
          x="172.5"
          y="178"
          textAnchor="middle"
          fontSize="7.5"
          fontWeight="700"
          fill="#E0F2FE"
        >
          {isAr ? 'تصفير' : '0.0000'}
        </text>
      </g>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. VolumetricFlaskSVG                                                      */
/* -------------------------------------------------------------------------- */

export interface VolumetricFlaskSVGProps {
  x?: number;
  y?: number;
  scale?: number;
  capacityMl: 250 | 100;
  volumeMl: number;
  molarity: number;
  stoppered: boolean;
  inversionsCount?: number;
  inversionTiltDeg?: number;
  isStratified?: boolean;
  funnelInserted?: boolean;
  labelBadge?: string;
  highlightMark?: boolean;
  lang: Language;
  testId?: string;
}

export const VolumetricFlaskSVG: React.FC<VolumetricFlaskSVGProps> = ({
  x = 0,
  y = 0,
  scale = 1,
  capacityMl,
  volumeMl,
  molarity,
  stoppered,
  inversionsCount,
  inversionTiltDeg = 0,
  isStratified = false,
  funnelInserted = false,
  labelBadge,
  highlightMark = false,
  lang,
  testId = 'volumetric-flask-svg',
}) => {
  const uid = useId().replace(/:/g, '');
  const isAr = lang === 'ar';
  const color = computeCuSO4Color(molarity);

  // Map volumeMl onto flask height. Bulb occupies y = 110..210 (~94% of capacity);
  // neck runs from y = 18..110 with etched calibration mark at y = 58.
  const markVol = capacityMl;
  const bulbMaxVol = capacityMl * 0.92;
  const markY = 58;
  const neckTopY = 18;
  const neckBottomY = 110;
  const bulbBottomY = 208;

  let liquidTopY = bulbBottomY;
  if (volumeMl <= 0) {
    liquidTopY = bulbBottomY;
  } else if (volumeMl <= bulbMaxVol) {
    const frac = volumeMl / bulbMaxVol;
    liquidTopY = bulbBottomY - frac * (bulbBottomY - neckBottomY);
  } else {
    // Inside narrow neck: bulbMaxVol is at neckBottomY (110), markVol is at markY (58)
    const neckSpanMl = markVol - bulbMaxVol;
    const mlPerPx = neckSpanMl / (neckBottomY - markY);
    liquidTopY = Math.max(neckTopY + 4, markY - (volumeMl - markVol) / mlPerPx);
  }

  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale})`}
      data-testid={testId}
      style={{ touchAction: 'none', userSelect: 'none' }}
    >
      <defs>
        <clipPath id={`flaskClip-${uid}`}>
          <path d="M 48,18 L 72,18 L 72,102 C 72,120 108,142 108,176 C 108,198 92,210 60,210 C 28,210 12,198 12,176 C 12,142 48,120 48,102 Z" />
        </clipPath>
        <linearGradient id={`flaskStrat-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(224,242,254,0.35)" />
          <stop offset="48%" stopColor="rgba(56,189,248,0.52)" />
          <stop offset="100%" stopColor={color.deepRgba} />
        </linearGradient>
        <linearGradient id={`flaskGlass-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(255,255,255,0.55)" />
          <stop offset="35%" stopColor="rgba(255,255,255,0.08)" />
          <stop offset="80%" stopColor="rgba(255,255,255,0.12)" />
          <stop offset="100%" stopColor="rgba(226,232,240,0.5)" />
        </linearGradient>
      </defs>

      {/* Bench shadow */}
      <ellipse cx="60" cy="214" rx="46" ry="6" fill="rgba(15,23,42,0.13)" />

      {/* Rotating flask group for tactile inversion */}
      <g
        transform={`rotate(${inversionTiltDeg}, 60, 125)`}
        style={{ transition: inversionTiltDeg === 0 ? 'transform 220ms ease-out' : undefined }}
      >
        {/* Flask glass body */}
        <path
          d="M 46,16 L 74,16 L 72,22 L 72,102 C 72,120 110,142 110,176 C 110,199 93,212 60,212 C 27,212 10,199 10,176 C 10,142 48,120 48,102 L 48,22 Z"
          fill="rgba(248,250,252,0.72)"
          stroke="#64748B"
          strokeWidth="2.2"
        />

        {/* Liquid fill clipped cleanly inside flask silhouette */}
        <g clipPath={`url(#flaskClip-${uid})`}>
          {volumeMl > 0 && (
            <>
              <rect
                x="8"
                y={liquidTopY}
                width="104"
                height={216 - liquidTopY}
                fill={isStratified ? `url(#flaskStrat-${uid})` : color.fillRgba}
              />
              {/* Concave meniscus arc */}
              <path
                d={`M 45,${liquidTopY - 2} Q 60,${liquidTopY + 5} 75,${liquidTopY - 2}`}
                fill="none"
                stroke={color.surfaceRgba}
                strokeWidth="3"
              />
              <ellipse
                cx="60"
                cy={liquidTopY + 1}
                rx={liquidTopY < 105 ? 12 : 34}
                ry="3"
                fill={color.surfaceRgba}
              />
            </>
          )}
        </g>

        {/* Glass specular glare */}
        <path
          d="M 52,25 L 52,104 C 52,120 21,142 21,175"
          fill="none"
          stroke="rgba(255,255,255,0.75)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M 48,18 L 72,18 L 72,102 C 72,120 108,142 108,176 C 108,198 92,210 60,210 C 28,210 12,198 12,176 C 12,142 48,120 48,102 Z"
          fill={`url(#flaskGlass-${uid})`}
          pointerEvents="none"
        />

        {/* Etched Calibration Mark Ring */}
        <line
          x1="46"
          y1={markY}
          x2="74"
          y2={markY}
          stroke={highlightMark ? '#0EA5E9' : '#0F172A'}
          strokeWidth={highlightMark ? 2.8 : 2}
        />
        <text
          x="79"
          y={markY + 3}
          fontSize="8.5"
          fontWeight="800"
          fill="#0F172A"
          direction="ltr"
        >
          {capacityMl} mL
        </text>

        {/* Class A Technical Stamp on Bulb */}
        <circle cx="60" cy="168" r="22" fill="rgba(255,255,255,0.62)" stroke="rgba(148,163,184,0.6)" strokeWidth="1" />
        <text
          x="60"
          y="165"
          textAnchor="middle"
          fontSize="9.5"
          fontWeight="900"
          fill="#0F172A"
          direction="ltr"
        >
          {capacityMl} mL
        </text>
        <text
          x="60"
          y="176"
          textAnchor="middle"
          fontSize="7"
          fontWeight="700"
          fill="#334155"
          direction="ltr"
        >
          Class A · 20°C
        </text>
        {labelBadge && (
          <text
            x="60"
            y="186"
            textAnchor="middle"
            fontSize="6.8"
            fontWeight="800"
            fill="#0369A1"
            direction="ltr"
          >
            {labelBadge}
          </text>
        )}

        {/* Ground Glass Stopper when capped */}
        {stoppered && (
          <g data-testid={`${testId}-stopper`}>
            <path
              d="M 50,18 L 53,-2 L 67,-2 L 70,18 Z"
              fill="#CBD5E1"
              stroke="#475569"
              strokeWidth="1.5"
            />
            <ellipse cx="60" cy="-6" rx="11" ry="6" fill="#E2E8F0" stroke="#475569" strokeWidth="1.5" />
          </g>
        )}

        {/* Funnel seated in neck when transferring */}
        {funnelInserted && (
          <g data-testid={`${testId}-funnel`}>
            <path
              d="M 32,-22 L 88,-22 L 65,6 L 64,40 L 56,40 L 55,6 Z"
              fill="rgba(224,242,254,0.65)"
              stroke="#475569"
              strokeWidth="1.6"
            />
            <ellipse cx="60" cy="-22" rx="28" ry="4" fill="rgba(255,255,255,0.55)" stroke="#64748B" strokeWidth="1.2" />
          </g>
        )}
      </g>

      {/* Inversion progress pill */}
      {typeof inversionsCount === 'number' && inversionsCount > 0 && (
        <g transform="translate(60, -24)">
          <rect
            x="-32"
            y="-10"
            width="64"
            height="18"
            rx="9"
            fill={inversionsCount >= 10 ? '#059669' : '#0EA5E9'}
          />
          <text
            x="0"
            y="2.5"
            textAnchor="middle"
            fontSize="9"
            fontWeight="800"
            fill="#FFFFFF"
            direction="ltr"
          >
            {isAr ? `قلب ${inversionsCount}/10` : `Mix ${inversionsCount}/10`}
          </text>
        </g>
      )}
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. MeniscusLoupeOverlay                                                    */
/* -------------------------------------------------------------------------- */

export interface MeniscusLoupeOverlayProps {
  cx: number;
  cy: number;
  radius?: number;
  capacityMl: 250 | 100;
  currentVolumeMl: number;
  eyeAngleDeg: number;
  onChangeEyeAngle: (deg: number) => void;
  molarity: number;
  mode: LabRunMode;
  lang: Language;
  visible: boolean;
}

export const MeniscusLoupeOverlay: React.FC<MeniscusLoupeOverlayProps> = ({
  cx,
  cy,
  radius = 66,
  capacityMl,
  currentVolumeMl,
  eyeAngleDeg,
  onChangeEyeAngle,
  molarity,
  mode,
  lang,
  visible,
}) => {
  const uid = useId().replace(/:/g, '');
  const isAr = lang === 'ar';
  if (!visible) return null;

  const color = computeCuSO4Color(molarity);
  // Parallax shifts the perceived calibration mark relative to the true liquid surface
  const parallaxMl = computeParallaxApparentOffsetMl(eyeAngleDeg);
  const volumeDiffMl = currentVolumeMl - capacityMl;
  // Scale: 1 mL inside loupe = 9 SVG px for ultra-crisp fine drop control
  const pxPerMl = 9.5;
  const meniscusBottomY = cy - volumeDiffMl * pxPerMl;
  // Calibration line sits at cy, shifted visually by parallax angle
  const perceivedMarkY = cy - parallaxMl * pxPerMl;
  const eyeAligned = Math.abs(eyeAngleDeg) <= 2;
  const isOnTarget = Math.abs(volumeDiffMl) <= 0.2 && eyeAligned;
  const isOvershot = volumeDiffMl > 0.35;

  return (
    <g
      data-testid="meniscus-loupe-overlay"
      style={{ touchAction: 'none', userSelect: 'none' }}
    >
      <defs>
        <clipPath id={`loupeClip-${uid}`}>
          <circle cx={cx} cy={cy} r={radius - 3} />
        </clipPath>
      </defs>

      {/* Outer magnifying bezel */}
      <circle
        cx={cx}
        cy={cy}
        r={radius + 3}
        fill="#0F172A"
        opacity="0.16"
      />
      <circle
        cx={cx}
        cy={cy}
        r={radius}
        fill="#F8FAFC"
        stroke={
          mode === 'guided' && isOvershot
            ? '#E11D48'
            : mode === 'guided' && isOnTarget
              ? '#059669'
              : '#0EA5E9'
        }
        strokeWidth="3.5"
      />

      <g clipPath={`url(#loupeClip-${uid})`}>
        {/* Zoomed flask neck walls */}
        <rect
          x={cx - 34}
          y={cy - radius}
          width="68"
          height={radius * 2}
          fill="#FFFFFF"
          stroke="#94A3B8"
          strokeWidth="2"
        />

        {/* Zoomed liquid column + concave meniscus curve */}
        <path
          d={`M ${cx - 33},${meniscusBottomY - 12} Q ${cx},${meniscusBottomY + 12} ${cx + 33},${meniscusBottomY - 12} L ${cx + 33},${cy + radius + 5} L ${cx - 33},${cy + radius + 5} Z`}
          fill={color.fillRgba}
        />
        {/* Meniscus bottom tangent arc (thick dark contrast rim) */}
        <path
          d={`M ${cx - 33},${meniscusBottomY - 12} Q ${cx},${meniscusBottomY + 12} ${cx + 33},${meniscusBottomY - 12}`}
          fill="none"
          stroke="#0369A1"
          strokeWidth="3.2"
        />

        {/* Etched Calibration Mark shifted by Eye-Level Angle */}
        <line
          x1={cx - 42}
          y1={perceivedMarkY}
          x2={cx + 42}
          y2={perceivedMarkY}
          stroke="#0F172A"
          strokeWidth="2.4"
        />
        <text
          x={cx + radius - 7}
          y={perceivedMarkY - 5}
          textAnchor="end"
          fontSize="8"
          fontWeight="800"
          fill="#0F172A"
          direction="ltr"
        >
          {capacityMl}.0
        </text>

        {/* Eye-level alignment dashed guide in Guided mode */}
        {mode === 'guided' && (
          <line
            x1={cx - 45}
            y1={cy}
            x2={cx + 45}
            y2={cy}
            stroke={eyeAligned ? '#10B981' : '#F59E0B'}
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />
        )}
      </g>

      {/* Loupe header pill */}
      <rect
        x={cx - 52}
        y={cy - radius - 22}
        width="104"
        height="18"
        rx="9"
        fill="#0F172A"
      />
      <text
        x={cx}
        y={cy - radius - 10}
        textAnchor="middle"
        fontSize="8.5"
        fontWeight="800"
        fill="#E0F2FE"
        direction="ltr"
      >
        {mode === 'guided'
          ? `${currentVolumeMl.toFixed(2)} / ${capacityMl}.00 mL`
          : isAr
            ? `عدسة 3.5× · ${Math.round(eyeAngleDeg)}°`
            : `3.5× Loupe · ${Math.round(eyeAngleDeg)}°`}
      </text>

      {/* Parallax angle pill below loupe */}
      <rect
        x={cx - 56}
        y={cy + radius + 5}
        width="112"
        height="18"
        rx="9"
        fill={eyeAligned ? '#DCFCE7' : '#FEF3C7'}
        stroke={eyeAligned ? '#10B981' : '#F59E0B'}
        strokeWidth="1.2"
      />
      <text
        x={cx}
        y={cy + radius + 17}
        textAnchor="middle"
        fontSize="8.5"
        fontWeight="800"
        fill={eyeAligned ? '#065F46' : '#92400E'}
      >
        {eyeAligned
          ? isAr
            ? 'مستوى العين 0° ✓'
            : 'Eye-Level 0° ✓'
          : eyeAngleDeg > 0
            ? isAr
              ? `من الأعلى (+${Math.round(eyeAngleDeg)}°)`
              : `Above (+${Math.round(eyeAngleDeg)}°)`
            : isAr
              ? `من الأسفل (${Math.round(eyeAngleDeg)}°)`
              : `Below (${Math.round(eyeAngleDeg)}°)`}
      </text>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. ChemPostLabAutopsy                                                      */
/* -------------------------------------------------------------------------- */

export interface AutopsyComparisonCard {
  labelAr: string;
  labelEn: string;
  targetFormatted: string;
  actualFormatted: string;
  errorPct: number;
  inSpec: boolean;
  actualTestId?: string;
}

export interface AutopsyFindingLike {
  id: string;
  code: string;
  impactPct: number;
  title: { ar: string; en: string };
  whatWentWrong: { ar: string; en: string };
  whyThisHappened: { ar: string; en: string };
  whatIsCorrect: { ar: string; en: string };
}

export interface ChemPostLabAutopsyProps {
  evaluation:
    | ChemEvaluationResult
    | {
        passed: boolean;
        findings: AutopsyFindingLike[];
      };
  mode: LabRunMode;
  lang: Language;
  /** Optional generic comparison cards (used by Calorimetry/Titration modules) */
  comparisonCards?: AutopsyComparisonCard[];
  flawlessTitle?: { ar: string; en: string };
  flawlessDescription?: { ar: string; en: string };
  /** Optional number of hints revealed during an Exam Mode attempt */
  hintsUsedCount?: number;
}

export const ChemPostLabAutopsy: React.FC<ChemPostLabAutopsyProps> = ({
  evaluation,
  mode,
  lang,
  comparisonCards,
  flawlessTitle,
  flawlessDescription,
  hintsUsedCount = 0,
}) => {
  const isAr = lang === 'ar';
  const legacyEval =
    !comparisonCards && 'stockErrorPct' in evaluation
      ? (evaluation as ChemEvaluationResult)
      : null;

  const cards: AutopsyComparisonCard[] = comparisonCards
    ? comparisonCards
    : legacyEval
      ? [
          {
            labelAr: 'المحلول الأم (250 mL Stock)',
            labelEn: 'Stock Solution (250 mL)',
            targetFormatted: `${TARGET_STOCK_MOLARITY.toFixed(4)} M`,
            actualFormatted: `${legacyEval.trueStockMolarity.toFixed(4)} M`,
            errorPct: legacyEval.stockErrorPct,
            inSpec: Math.abs(legacyEval.stockErrorPct) <= QC_ERROR_TOLERANCE_PCT,
            actualTestId: 'autopsy-true-stock-m',
          },
          {
            labelAr: 'المحلول المخفف (100 mL Dilution)',
            labelEn: 'Diluted Solution (100 mL)',
            targetFormatted: `${TARGET_DILUTED_MOLARITY.toFixed(4)} M`,
            actualFormatted: `${legacyEval.trueDilutedMolarity.toFixed(4)} M`,
            errorPct: legacyEval.dilutedErrorPct,
            inSpec: Math.abs(legacyEval.dilutedErrorPct) <= QC_ERROR_TOLERANCE_PCT,
            actualTestId: 'autopsy-true-diluted-m',
          },
        ]
      : [];

  return (
    <section
      data-testid="chem-post-lab-autopsy"
      aria-label={
        isAr ? 'التشريح التحليلي للنتائج والأخطاء' : 'Quantitative Post-Lab Autopsy'
      }
      className="space-y-3"
    >
      {mode === 'realistic' && (
        <div
          data-testid="chem-exam-physics-badge"
          className="flex items-center justify-between gap-2 flex-wrap rounded-xl border border-amber-300/80 bg-amber-50 px-3 py-1.5 text-[11px] font-extrabold text-amber-950"
        >
          <span>
            {isAr
              ? 'وضع الامتحان · فيزياء الأثر الكامل'
              : 'Exam Mode · Full Consequence Physics'}
          </span>
          {hintsUsedCount > 0 && (
            <span className="font-lab-mono tabular-nums text-amber-800">
              {isAr
                ? `تلميحات مستخدمة: ${hintsUsedCount}`
                : `Hints used: ${hintsUsedCount}`}
            </span>
          )}
        </div>
      )}

      {/* Target vs True Comparison Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {cards.map((card, i) => (
          <div
            key={i}
            className={`rounded-2xl border p-3 ${
              card.inSpec
                ? 'border-emerald-200 bg-emerald-50/70'
                : 'border-rose-200 bg-rose-50/70'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[11px] font-extrabold text-slate-700">
                {isAr ? (
                  <span style={{ unicodeBidi: 'isolate' }}>{card.labelAr}</span>
                ) : (
                  card.labelEn
                )}
              </span>
              <span
                dir="ltr"
                className={`font-lab-mono text-[11px] font-extrabold px-2 py-0.5 rounded-lg shrink-0 ${
                  card.inSpec
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                {card.errorPct >= 0 ? '+' : ''}
                {card.errorPct.toFixed(2)}%
              </span>
            </div>
            <div className="flex items-baseline justify-between text-xs font-bold gap-2">
              <span className="text-slate-500">
                {isAr ? 'الهدف:' : 'Target:'}{' '}
                <span dir="ltr" className="inline-block font-lab-mono text-slate-800">
                  {card.targetFormatted}
                </span>
              </span>
              <span className="text-slate-500">
                {isAr ? 'الفعلي:' : 'Actual:'}{' '}
                <span
                  dir="ltr"
                  data-testid={card.actualTestId}
                  className={`inline-block font-lab-mono font-extrabold ${
                    card.inSpec ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {card.actualFormatted}
                </span>
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Zero errors -> Flawless Badge */}
      {evaluation.findings.length === 0 && evaluation.passed ? (
        <div
          data-testid="chem-autopsy-flawless"
          className="rounded-2xl border border-emerald-200 bg-emerald-50/90 p-3.5 flex items-start gap-3"
        >
          <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-0.5">
            <h3 className="text-xs sm:text-sm font-extrabold text-emerald-950">
              {flawlessTitle
                ? flawlessTitle[lang]
                : isAr
                  ? 'تحضير وتخفيف قياسي مثالي'
                  : 'Flawless Primary Standard Execution'}
            </h3>
            <p className="text-xs font-semibold text-emerald-800 leading-relaxed">
              {flawlessDescription ? (
                flawlessDescription[lang]
              ) : isAr ? (
                mode === 'realistic' ? (
                  <>
                    حققت دقة وزنية وحجمية فائقة في وضع الامتحان ضمن هامش ضبط الجودة{' '}
                    <span dir="ltr" className="inline-block font-lab-mono font-bold">
                      ±1.5%
                    </span>{' '}
                    دون أي مخالفة.
                  </>
                ) : (
                  <>
                    أتممت جميع خطوات التوزين والشطف الكمي وضبط التقعّر والتخفيف بدقة كاملة ضمن{' '}
                    <span dir="ltr" className="inline-block font-lab-mono font-bold">
                      ±1.5%
                    </span>
                    .
                  </>
                )
              ) : mode === 'realistic' ? (
                'Executed in Exam Mode within ±1.5% QC tolerance with zero gravimetric or volumetric errors.'
              ) : (
                'Completed weighing, 2× quantitative rinsing, meniscus leveling, and dilution within ±1.5% QC spec.'
              )}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-slate-700 shrink-0" aria-hidden="true" />
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-800">
                {isAr
                  ? 'تشريح الأخطاء الإجرائية وحساب الأثر الكمي'
                  : 'Procedural Error Autopsy & Quantitative Impact'}
              </h3>
            </div>
            <span className="font-lab-mono text-[11px] font-extrabold px-2 py-0.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700">
              {isAr
                ? `${evaluation.findings.length} أخطاء`
                : `${evaluation.findings.length} Issues`}
            </span>
          </div>

          {evaluation.findings.map((finding, idx) => (
            <article
              key={finding.id}
              data-testid={`chem-autopsy-finding-${finding.code}`}
              className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2 shadow-2xs"
            >
              <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-100">
                <span className="text-[11px] font-extrabold text-slate-800">
                  {isAr
                    ? `#${idx + 1} · ${finding.title.ar}`
                    : `#${idx + 1} · ${finding.title.en}`}
                </span>
                {finding.impactPct !== 0 && (
                  <span
                    className="font-lab-mono text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700"
                  >
                    {isAr ? 'الأثر: ' : 'Impact: '}
                    <span dir="ltr" className="inline-block">
                      {finding.impactPct > 0 ? '+' : ''}
                      {finding.impactPct.toFixed(1)}%
                    </span>
                  </span>
                )}
              </div>

              <div className="rounded-xl border border-rose-200 bg-rose-50/90 p-2.5 flex items-start gap-2">
                <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="text-xs font-semibold text-rose-950 leading-relaxed">
                  {finding.whatWentWrong[lang]}
                </p>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-2.5 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="text-xs font-semibold text-amber-950 leading-relaxed">
                  {finding.whyThisHappened[lang]}
                </p>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/90 p-2.5 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="text-xs font-semibold text-emerald-950 leading-relaxed">
                  {finding.whatIsCorrect[lang]}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. ChemRealityBridgeCard (جسر الواقع)                                     */
/* -------------------------------------------------------------------------- */

export interface ChemRealityBridgeCardProps {
  lang: Language;
  mode: LabRunMode;
  submitted: boolean;
}

export const ChemRealityBridgeCard: React.FC<ChemRealityBridgeCardProps> = ({
  lang,
  mode,
  submitted,
}) => {
  const isAr = lang === 'ar';
  const [activeHotspot, setActiveHotspot] = useState<'meniscus' | 'tare'>('meniscus');
  const [meniscusImgFailed, setMeniscusImgFailed] = useState(false);
  const [balanceImgFailed, setBalanceImgFailed] = useState(false);

  const isLocked = mode === 'realistic' && !submitted;

  return (
    <section
      data-testid="chem-reality-bridge"
      aria-label={isAr ? 'جسر الواقع المخبري' : 'Laboratory Reality Bridge'}
      className="rounded-2xl border border-sky-200 bg-gradient-to-br from-white via-sky-50/60 to-slate-50 p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
              {isAr ? 'جسر الواقع المخبري (Reality Bridge)' : 'Laboratory Reality Bridge'}
            </h3>
            <p className="text-[11px] font-semibold text-slate-500">
              {isAr
                ? 'اربط المحاكاة بالتجهيزات الحقيقية ومعايير التحليل الدستوري'
                : 'Connect the simulation to real analytical glassware & bench standards'}
            </p>
          </div>
        </div>
        {isLocked && (
          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 border border-amber-300 px-2.5 py-1 text-[11px] font-extrabold text-amber-900">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            {isAr ? 'مقفل حتى التسليم' : 'Locked Until Submit'}
          </span>
        )}
      </div>

      {isLocked ? (
        <div
          data-testid="reality-bridge-locked"
          className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 p-4 text-center space-y-1"
        >
          <p className="text-xs font-extrabold text-amber-950">
            {isAr
              ? 'وضع الامتحان يُخفي الإرشادات البصرية مؤقتاً'
              : 'Exam Mode locks reference diagrams until submission'}
          </p>
          <p className="text-[11px] font-semibold text-amber-800">
            {isAr
              ? 'أكمل التحضير والتخفيف ثم اعتمد النتيجة النهائية لفتح جسر الواقع.'
              : 'Complete preparation and submit your final dilution to unlock visual reference cards.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Interactive Hotspot Tabs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Slot 1: Meniscus Eye-Level */}
            <div
              onClick={() => setActiveHotspot('meniscus')}
              className={`rounded-xl border p-2.5 cursor-pointer transition-all ${
                activeHotspot === 'meniscus'
                  ? 'border-sky-500 bg-white ring-2 ring-sky-200'
                  : 'border-slate-200 bg-white/80 hover:border-sky-300'
              }`}
            >
              <div className="relative rounded-lg overflow-hidden bg-slate-100 aspect-[16/10] flex items-center justify-center mb-2">
                {!meniscusImgFailed ? (
                  <img
                    src="/images/atlas/meniscus-eye-level.webp"
                    alt={
                      isAr
                        ? 'قراءة السطح المقعر على مستوى العين'
                        : 'Concave meniscus reading at eye level'
                    }
                    className="w-full h-full object-cover"
                    onError={() => setMeniscusImgFailed(true)}
                  />
                ) : (
                  <svg
                    viewBox="0 0 240 150"
                    className="w-full h-full"
                    role="img"
                    aria-label={
                      isAr
                        ? 'رسم توضيحي لاختلاف المنظر والتقعّر'
                        : 'Concave meniscus and parallax diagram'
                    }
                  >
                    <rect width="240" height="150" fill="#F8FAFC" />
                    {/* Flask neck cross-section */}
                    <rect x="85" y="12" width="70" height="126" fill="#FFFFFF" stroke="#64748B" strokeWidth="2.5" />
                    <path d="M 86,68 Q 120,86 154,68 L 154,137 L 86,137 Z" fill="rgba(2,132,199,0.55)" />
                    <path d="M 86,68 Q 120,86 154,68" fill="none" stroke="#0369A1" strokeWidth="2.5" />
                    {/* Calibration line tangent to meniscus bottom (y=77) */}
                    <line x1="72" y1="77" x2="168" y2="77" stroke="#0F172A" strokeWidth="2" />
                    {/* Eye at 0 deg */}
                    <circle cx="34" cy="77" r="10" fill="#DCFCE7" stroke="#059669" strokeWidth="2" />
                    <circle cx="34" cy="77" r="3.5" fill="#065F46" />
                    <line x1="44" y1="77" x2="82" y2="77" stroke="#059669" strokeWidth="1.8" strokeDasharray="4 2" />
                    <text x="174" y="80" fontSize="9.5" fontWeight="800" fill="#065F46" direction="ltr">
                      0° OK
                    </text>
                    {/* Parallax upper eye */}
                    <circle cx="34" cy="34" r="8" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.6" />
                    <line x1="42" y1="36" x2="115" y2="76" stroke="#D97706" strokeWidth="1.2" strokeDasharray="3 2" />
                    <text x="174" y="42" fontSize="8.5" fontWeight="700" fill="#B45309">
                      {isAr ? 'أعلى ← خطأ' : 'High → Bias'}
                    </text>
                  </svg>
                )}
                <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-1 rounded-md bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold text-white">
                  <Eye className="w-3 h-3" aria-hidden="true" />
                  {isAr ? 'التقعّر واختلاف المنظر' : 'Meniscus & Parallax'}
                </span>
              </div>
              <p className="text-[11px] font-bold text-slate-800 leading-snug">
                {isAr
                  ? 'انظر بمستوى العين (0°) لقاع السطح المقعر وتوقف عن الصب عند ملامسته الخط.'
                  : 'Align eye at 0° with the concave meniscus bottom tangent to the etched ring.'}
              </p>
            </div>

            {/* Slot 2: Balance Tare & Weighing */}
            <div
              onClick={() => setActiveHotspot('tare')}
              className={`rounded-xl border p-2.5 cursor-pointer transition-all ${
                activeHotspot === 'tare'
                  ? 'border-sky-500 bg-white ring-2 ring-sky-200'
                  : 'border-slate-200 bg-white/80 hover:border-sky-300'
              }`}
            >
              <div className="relative rounded-lg overflow-hidden bg-slate-100 aspect-[16/10] flex items-center justify-center mb-2">
                {!balanceImgFailed ? (
                  <img
                    src="/images/atlas/balance-tare-weighing.webp"
                    alt={
                      isAr
                        ? 'تصفير الميزان التحليلي وإغلاق حاجز الهواء'
                        : 'Analytical balance tare and closed draft shield'
                    }
                    className="w-full h-full object-cover"
                    onError={() => setBalanceImgFailed(true)}
                  />
                ) : (
                  <svg
                    viewBox="0 0 240 150"
                    className="w-full h-full"
                    role="img"
                    aria-label={
                      isAr
                        ? 'رسم توضيحي للميزان التحليلي وزر التصفير'
                        : 'Analytical balance tare and primary standard diagram'
                    }
                  >
                    <rect width="240" height="150" fill="#F8FAFC" />
                    <rect x="65" y="14" width="110" height="72" rx="5" fill="#E0F2FE" fillOpacity="0.45" stroke="#64748B" strokeWidth="2" />
                    <ellipse cx="120" cy="74" rx="34" ry="5" fill="#94A3B8" />
                    <path d="M 96,68 L 144,68 L 138,74 L 102,74 Z" fill="#FFFFFF" stroke="#64748B" strokeWidth="1.2" />
                    <path d="M 106,68 Q 120,52 134,68 Z" fill="#0284C7" />
                    <rect x="44" y="88" width="152" height="48" rx="6" fill="#E2E8F0" stroke="#64748B" strokeWidth="2" />
                    <rect x="56" y="96" width="84" height="30" rx="4" fill="#0F172A" />
                    <text x="132" y="116" textAnchor="end" fontSize="13" fontWeight="800" fontFamily="monospace" fill="#38BDF8" direction="ltr">
                      6.2420 g
                    </text>
                    <rect x="148" y="96" width="36" height="30" rx="5" fill="#059669" />
                    <text x="166" y="114" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#FFFFFF" direction="ltr">
                      TARE
                    </text>
                  </svg>
                )}
                <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-1 rounded-md bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold text-white">
                  {isAr ? 'التصفير والمادة القياسية' : 'Tare & Primary Standard'}
                </span>
              </div>
              <p className="text-[11px] font-bold text-slate-800 leading-snug">
                {isAr
                  ? 'صفّر القارب وأغلق أبواب الهواء؛ CuSO₄·5H₂O نقي غير متميّع ذو كتلة مولية عالية (249.68).'
                  : 'Tare the boat and shut draft doors; CuSO₄·5H₂O offers high purity & molar mass (249.68).'}
              </p>
            </div>
          </div>

          {/* Interactive Hotspot Detail Panel */}
          <div className="rounded-xl border border-sky-200 bg-white p-3 text-xs font-semibold text-slate-700 leading-relaxed">
            {activeHotspot === 'meniscus' ? (
              <p>
                {isAr
                  ? 'التقعّر الزجاجي في المحاليل المائية ينشأ عن التلاصق الشعري بين الماء والسيليكا. أي انحراف زاوي عن مستوى العين (0°) يولّد خطأ اختلاف المنظر (Parallax)، وفي الدورق 100 mL يكون خطأ المليمتر الواحد أعلى بـ 2.5 مرة منه في 250 mL.'
                  : 'Aqueous concave menisci arise from capillary adhesion to borosilicate glass. Viewing above (+15°) or below (-15°) shifts the perceived graduation line (Parallax Error), impacting a 100 mL flask 2.5× more strongly than 250 mL.'}
              </p>
            ) : (
              <p>
                {isAr
                  ? 'شروط المادة القياسية الأولية: نقاوة عالية ومعلومة، ثبات في الهواء دون تميّع، وكتلة مولية كبيرة (249.68 g/mol) لتقليل الخطأ النسبي في الميزان التحليلي (±0.1 mg). يجب أيضاً شطف البيكر والقمع مرتين لنقل كل جزيء مذاب.'
                  : 'Primary Standard criteria require high known purity, non-hygroscopic air stability, and high molar mass (249.68 g/mol) to minimize relative balance uncertainty (±0.1 mg), paired with 2× quantitative beaker/funnel rinsing.'}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

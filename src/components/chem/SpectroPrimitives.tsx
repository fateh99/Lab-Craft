import React, { useId, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Lock,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { Language } from '../../types/lab';
import type { LabRunMode } from '../../types/labDiagnostics';
import { renderChemBidi } from '../common/ChemText';
import {
  LAMBDA_MAX_NM,
  LAMBDA_MIN_NM,
  LAMBDA_PEAK_NM,
  LINEAR_ABSORBANCE_LIMIT,
  QC_CONC_TOLERANCE_PCT,
  QC_MIN_R_SQUARED,
  computeKMnO4Epsilon,
  computeKMnO4LiquidStyle,
  computeOpticalAbsorbance,
  wavelengthToColorHex,
  type CuvetteOrientation,
  type LinearRegressionResult,
  type SpectrumSamplePoint,
  type UvVisEvaluationResult,
} from './spectroEngine';

/* -------------------------------------------------------------------------- */
/* 1. OpticalCuvetteSVG                                                       */
/* -------------------------------------------------------------------------- */

export interface OpticalCuvetteSVGProps {
  x?: number;
  y?: number;
  scale?: number;
  lang: Language;
  label: string;
  filledMl: number; // 0..3.0 mL
  concMm: number;
  smudgeOpacity: number; // 0..1
  bubbleCount: number; // 0..3
  orientation: CuvetteOrientation;
  capped?: boolean;
  /** Tilt angle in degrees when mixing/inverting */
  tiltDeg?: number;
  highlight?: boolean;
  selected?: boolean;
  testId?: string;
  /** Optional interactive handlers wired by the workbench */
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerMove?: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerUp?: (e: React.PointerEvent<SVGGElement>) => void;
  onTapBubble?: () => void;
  onRotateOrientation?: () => void;
  showRotateHandle?: boolean;
  showMiniBadges?: boolean;
}

export const OpticalCuvetteSVG: React.FC<OpticalCuvetteSVGProps> = ({
  x = 0,
  y = 0,
  scale = 1,
  lang,
  label,
  filledMl,
  concMm,
  smudgeOpacity,
  bubbleCount,
  orientation,
  capped = false,
  tiltDeg = 0,
  highlight = false,
  selected = false,
  testId = 'optical-cuvette',
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onTapBubble,
  onRotateOrientation,
  showRotateHandle = true,
  showMiniBadges = true,
}) => {
  const uid = useId().replace(/:/g, '');
  const isAr = lang === 'ar';
  const fillFrac = Math.max(0, Math.min(1, filledMl / 3.0));
  const liquid = computeKMnO4LiquidStyle(concMm);
  const liqHeight = 56 * fillFrac;
  const liqY = 66 - liqHeight;
  const isFrosted = orientation === 'frosted';

  const rimSwipeStartX = useRef<number | null>(null);

  const handleRimDown = (e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    rimSwipeStartX.current = e.clientX;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const handleRimUp = (e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (rimSwipeStartX.current !== null && onRotateOrientation) {
      const dx = Math.abs(e.clientX - rimSwipeStartX.current);
      if (dx >= 4 || e.type === 'pointerup') {
        onRotateOrientation();
      }
    }
    rimSwipeStartX.current = null;
  };

  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale}) rotate(${tiltDeg}, 0, 36)`}
      data-testid={testId}
      data-orientation={orientation}
      data-smudge={smudgeOpacity.toFixed(2)}
      data-bubbles={bubbleCount}
      style={{ touchAction: 'none', userSelect: 'none', cursor: 'grab' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      <defs>
        <clipPath id={`cuvInner-${uid}`}>
          <rect x="-13" y="8" width="26" height="58" rx="1.5" />
        </clipPath>
        <linearGradient id={`cuvGlass-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(226,232,240,0.65)" />
          <stop offset="22%" stopColor="rgba(255,255,255,0.22)" />
          <stop offset="78%" stopColor="rgba(255,255,255,0.12)" />
          <stop offset="100%" stopColor="rgba(203,213,225,0.68)" />
        </linearGradient>
        <pattern
          id={`frostedRibs-${uid}`}
          width="4"
          height="6"
          patternUnits="userSpaceOnUse"
        >
          <rect width="4" height="6" fill="rgba(226,232,240,0.72)" />
          <line x1="0" y1="0" x2="0" y2="6" stroke="#94A3B8" strokeWidth="1" opacity="0.55" />
          <line x1="2" y1="0" x2="2" y2="6" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.7" />
        </pattern>
      </defs>

      {/* Subtle highlight ring */}
      {(highlight || selected) && (
        <rect
          x="-21"
          y="0"
          width="42"
          height="74"
          rx="7"
          fill="none"
          stroke={selected ? '#0284C7' : '#A21CAF'}
          strokeWidth="2.2"
          strokeDasharray={selected ? undefined : '4 3'}
        />
      )}

      {/* Ground shadow */}
      <ellipse cx="0" cy="72" rx="15" ry="3.2" fill="rgba(15,23,42,0.18)" />

      {/* Outer quartz cuvette body */}
      <rect
        x="-16"
        y="6"
        width="32"
        height="63"
        rx="2.5"
        fill={`url(#cuvGlass-${uid})`}
        stroke={isFrosted ? '#64748B' : '#475569'}
        strokeWidth="1.6"
      />

      {/* Distinct side rails showing clear vs frosted faces */}
      {!isFrosted ? (
        <>
          <rect x="-15.5" y="7.5" width="3" height="60" fill="rgba(148,163,184,0.45)" />
          <rect x="12.5" y="7.5" width="3" height="60" fill="rgba(148,163,184,0.45)" />
        </>
      ) : (
        <rect
          x="-14.5"
          y="7.5"
          width="29"
          height="60"
          rx="1.5"
          fill={`url(#frostedRibs-${uid})`}
          opacity="0.72"
        />
      )}

      {/* Liquid inside inner optical clipPath */}
      <g clipPath={`url(#cuvInner-${uid})`}>
        {fillFrac > 0.01 && (
          <g>
            {/* Gravity-counter-rotated liquid surface when inverted/swirled */}
            <g transform={`rotate(${-tiltDeg * 0.55}, 0, ${Math.max(16, liqY + 6)})`}>
              <rect
                x="-22"
                y={liqY}
                width="44"
                height={liqHeight + 24}
                fill={liquid.fill}
                opacity={isFrosted ? 0.58 : 1}
              />
              <ellipse
                cx="0"
                cy={liqY}
                rx="16"
                ry="2.6"
                fill={liquid.topSurface}
              />
            </g>

            {/* Meniscus rim highlight */}
            <line
              x1="-12"
              y1={liqY + 0.5}
              x2="12"
              y2={liqY + 0.5}
              stroke="rgba(255,255,255,0.65)"
              strokeWidth="0.9"
            />
          </g>
        )}

        {/* Trapped air bubbles on optical wall */}
        {bubbleCount > 0 && fillFrac > 0.12 && (
          <g
            data-testid={`${testId}-bubbles`}
            onPointerDown={(e) => {
              if (onTapBubble) {
                e.stopPropagation();
                onTapBubble();
              }
            }}
            style={{ cursor: onTapBubble ? 'pointer' : 'inherit' }}
          >
            <circle cx="-6" cy={Math.max(liqY + 12, 34)} r="3.4" fill="rgba(255,255,255,0.72)" stroke="#FFFFFF" strokeWidth="1" />
            {bubbleCount >= 2 && (
              <circle cx="5" cy={Math.max(liqY + 20, 44)} r="2.6" fill="rgba(255,255,255,0.72)" stroke="#FFFFFF" strokeWidth="0.9" />
            )}
            {bubbleCount >= 3 && (
              <circle cx="-2" cy={Math.max(liqY + 26, 52)} r="2.1" fill="rgba(255,255,255,0.72)" stroke="#FFFFFF" strokeWidth="0.8" />
            )}
          </g>
        )}

        {/* Translucent fingerprint smudge overlay (scrubbed by tissue) */}
        {smudgeOpacity > 0.04 && (
          <g opacity={smudgeOpacity} data-testid={`${testId}-smudge`}>
            <ellipse cx="1" cy="36" rx="9" ry="12" fill="rgba(255,251,235,0.52)" />
            <ellipse cx="1" cy="36" rx="6.5" ry="9" fill="none" stroke="rgba(180,150,120,0.48)" strokeWidth="0.8" strokeDasharray="2.5 1.8" />
            <ellipse cx="1" cy="36" rx="4" ry="5.5" fill="none" stroke="rgba(180,150,120,0.44)" strokeWidth="0.8" />
            <ellipse cx="1" cy="36" rx="1.8" ry="2.6" fill="none" stroke="rgba(180,150,120,0.4)" strokeWidth="0.7" />
          </g>
        )}
      </g>

      {/* Glass specular shine */}
      <line x1="-10" y1="10" x2="-10" y2="63" stroke="rgba(255,255,255,0.55)" strokeWidth="1.6" strokeLinecap="round" />

      {/* Top optical diamond mark (visible on clear face) */}
      {!isFrosted && (
        <polygon points="0,11 3.2,14.5 0,18 -3.2,14.5" fill="rgba(255,255,255,0.75)" stroke="#64748B" strokeWidth="0.6" />
      )}

      {/* Optional cap (for Diluted B inversion mixing) */}
      {capped && (
        <rect x="-17" y="-1" width="34" height="8.5" rx="2.5" fill="#1E293B" stroke="#0F172A" strokeWidth="1" />
      )}

      {/* Subtle top-rim rotate handle to toggle Clear <-> Frosted */}
      {showRotateHandle && onRotateOrientation && (
        <g
          data-testid={`${testId}-rotate-handle`}
          role="button"
          tabIndex={0}
          aria-label={isAr ? 'تدوير الخلية 90° بين الوجه الشفاف والخشن' : 'Rotate cuvette 90° clear/frosted'}
          onPointerDown={handleRimDown}
          onPointerUp={handleRimUp}
          style={{ cursor: 'ew-resize' }}
          transform="translate(0, -10)"
        >
          <circle cx="0" cy="0" r="8.5" fill={isFrosted ? '#FEF3C7' : '#E0F2FE'} stroke={isFrosted ? '#D97706' : '#0284C7'} strokeWidth="1.3" />
          <path
            d="M -4,0 A 4,4 0 1 1 2.2,3.3"
            fill="none"
            stroke={isFrosted ? '#B45309' : '#0369A1'}
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <polygon points="3.5,2.2 0.8,3.6 2.8,5.1" fill={isFrosted ? '#B45309' : '#0369A1'} />
        </g>
      )}

      {/* Cuvette Base Label */}
      <text
        x="0"
        y="80"
        textAnchor="middle"
        fontSize="8.8"
        fontWeight="800"
        fill="#0F172A"
        direction="ltr"
      >
        {label}
      </text>

      {/* Compact optical status dots (zero text clutter) */}
      {showMiniBadges && (smudgeOpacity > 0.15 || bubbleCount > 0 || isFrosted) && (
        <g transform="translate(15, 10)">
          {isFrosted && <circle cx="0" cy="0" r="4" fill="#D97706" stroke="#FFFFFF" strokeWidth="1" />}
          {smudgeOpacity > 0.15 && (
            <circle cx="0" cy={isFrosted ? 9.5 : 0} r="4" fill="#E11D48" stroke="#FFFFFF" strokeWidth="1" />
          )}
          {bubbleCount > 0 && (
            <circle
              cx="0"
              cy={(isFrosted ? 9.5 : 0) + (smudgeOpacity > 0.15 ? 9.5 : 0)}
              r="4"
              fill="#0284C7"
              stroke="#FFFFFF"
              strokeWidth="1"
            />
          )}
        </g>
      )}
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. LintFreeTissueSVG (Folded Optical Wipe)                                 */
/* -------------------------------------------------------------------------- */

export interface LintFreeTissueSVGProps {
  x?: number;
  y?: number;
  scale?: number;
  lang: Language;
  isDragging?: boolean;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerMove?: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerUp?: (e: React.PointerEvent<SVGGElement>) => void;
  highlight?: boolean;
}

export const LintFreeTissueSVG: React.FC<LintFreeTissueSVGProps> = ({
  x = 0,
  y = 0,
  scale = 1,
  lang,
  isDragging = false,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  highlight = false,
}) => {
  const isAr = lang === 'ar';
  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale}) rotate(${isDragging ? -12 : -4})`}
      data-testid="lint-free-tissue"
      role="button"
      aria-label={isAr ? 'منديل عدسات خالٍ من الوبر' : 'Lint-free optical tissue'}
      style={{ touchAction: 'none', userSelect: 'none', cursor: 'grab' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      {highlight && (
        <ellipse cx="0" cy="0" rx="28" ry="18" fill="none" stroke="#0EA5E9" strokeWidth="2" strokeDasharray="4 3" />
      )}
      <ellipse cx="0" cy="13" rx="22" ry="3.8" fill="rgba(15,23,42,0.14)" />
      {/* Back folded ply */}
      <path
        d="M -21,-8 L 16,-14 L 24,5 L -16,12 Z"
        fill="#E2E8F0"
        stroke="#94A3B8"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Front soft folded tissue sheet */}
      <path
        d="M -23,-2 Q -4,-16 19,-9 Q 22,4 16,11 Q -4,16 -20,9 Z"
        fill="#FFFFFF"
        stroke="#CBD5E1"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      {/* Delicate fold creases */}
      <path d="M -16,2 Q 0,-4 15,1" fill="none" stroke="#E2E8F0" strokeWidth="1.1" />
      <path d="M -12,7 Q 2,3 12,6" fill="none" stroke="#E2E8F0" strokeWidth="0.9" />
      {/* Horizontal label placed cleanly below tissue graphic and dashed halo */}
      <text
        x="0"
        y="32"
        textAnchor="middle"
        fontSize="8.2"
        fontWeight="800"
        fill="#475569"
        transform={`rotate(${isDragging ? 12 : 4})`}
      >
        {isAr ? 'منديل عدسات' : 'Lens Wipe'}
      </text>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 2b. Pure Hinged Lid Gesture Resolver (reused by SVG & unit tests)          */
/* -------------------------------------------------------------------------- */

export interface LidGestureResult {
  nextLidOpen: boolean;
  reason: 'drag-open' | 'drag-close' | 'tap-toggle' | 'none';
}

export function resolveLidDragMove(
  lidOpen: boolean,
  dxSvg: number,
  dySvg: number
): LidGestureResult {
  // Dragging downward (dy >= +16) or pulling strongly across toward the closed lip (>= 18) closes the lid
  if (lidOpen && (dySvg >= 16 || (dySvg >= 10 && Math.hypot(dxSvg, dySvg) >= 18))) {
    return { nextLidOpen: false, reason: 'drag-close' };
  }
  // Dragging upward (dy <= -16) opens the lid
  if (!lidOpen && dySvg <= -16) {
    return { nextLidOpen: true, reason: 'drag-open' };
  }
  return { nextLidOpen: lidOpen, reason: 'none' };
}

export function resolveLidPointerUp(
  lidOpen: boolean,
  dxSvg: number,
  dySvg: number,
  alreadyToggledByDrag: boolean
): LidGestureResult {
  if (alreadyToggledByDrag) {
    return { nextLidOpen: lidOpen, reason: 'none' };
  }
  // Direct tap toggle when total movement < 10 SVG units
  if (Math.hypot(dxSvg, dySvg) < 10) {
    return { nextLidOpen: !lidOpen, reason: 'tap-toggle' };
  }
  // Also allow a crisp short swipe-close/open released in [10, 16) toward the lid direction
  if (lidOpen && dySvg >= 10) {
    return { nextLidOpen: false, reason: 'drag-close' };
  }
  if (!lidOpen && dySvg <= -10) {
    return { nextLidOpen: true, reason: 'drag-open' };
  }
  return { nextLidOpen: lidOpen, reason: 'none' };
}

/* -------------------------------------------------------------------------- */
/* 3. UvVisSpectrometerSVG                                                    */
/* -------------------------------------------------------------------------- */

export interface UvVisSpectrometerSVGProps {
  x?: number;
  y?: number;
  scale?: number;
  lang: Language;
  wavelengthNm: number;
  displayedA: number;
  transmittancePct: number;
  lidOpen: boolean;
  isBlankZeroed: boolean;
  hasChamberCuvette: boolean;
  chamberCuvette?: {
    label: string;
    filledMl: number;
    concMm: number;
    smudgeOpacity: number;
    bubbleCount: number;
    orientation: CuvetteOrientation;
    capped?: boolean;
  } | null;
  hasScatterArtifact?: boolean;
  isOverRange?: boolean;
  chamberDropActive?: boolean;
  highlightLid?: boolean;
  highlightZero?: boolean;
  highlightDial?: boolean;
  onToggleLid: (open: boolean) => void;
  onZeroPress: () => void;
  onWavelengthChange: (nm: number) => void;
  onChamberCuvettePointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  onChamberCuvettePointerMove?: (e: React.PointerEvent<SVGGElement>) => void;
  onChamberCuvettePointerUp?: (e: React.PointerEvent<SVGGElement>) => void;
  onTapChamberBubble?: () => void;
  onRotateChamberCuvette?: () => void;
  /** Optional custom chamber liquid appearance (e.g. Bradford Coomassie blue/brown) */
  chamberCustomNode?: React.ReactNode;
  /** Optional sub-label on ZERO pad (defaults to BLANK / 0.000 OK) */
  zeroSubLabel?: string;
  svgRef?: React.RefObject<SVGSVGElement | null>;
}

export const UvVisSpectrometerSVG: React.FC<UvVisSpectrometerSVGProps> = ({
  x = 0,
  y = 0,
  scale = 1,
  lang,
  wavelengthNm,
  displayedA,
  transmittancePct,
  lidOpen,
  isBlankZeroed,
  hasChamberCuvette,
  chamberCuvette,
  hasScatterArtifact = false,
  isOverRange = false,
  chamberDropActive = false,
  highlightLid = false,
  highlightZero = false,
  highlightDial = false,
  onToggleLid,
  onZeroPress,
  onWavelengthChange,
  onChamberCuvettePointerDown,
  onChamberCuvettePointerMove,
  onChamberCuvettePointerUp,
  onTapChamberBubble,
  onRotateChamberCuvette,
  chamberCustomNode,
  zeroSubLabel,
}) => {
  const uid = useId().replace(/:/g, '');
  const isAr = lang === 'ar';
  const beamColor = wavelengthToColorHex(wavelengthNm);

  // Transmitted beam intensity drops smoothly with displayedA
  const beamOpacityOut = Math.max(0.1, Math.min(0.95, Math.pow(10, -displayedA * 0.65)));

  // Slider geometry: x in [18..182], maps 400..700 nm
  const sliderTrackX1 = 22;
  const sliderTrackX2 = 178;
  const sliderNorm = (wavelengthNm - LAMBDA_MIN_NM) / (LAMBDA_MAX_NM - LAMBDA_MIN_NM);
  const knobX = sliderTrackX1 + sliderNorm * (sliderTrackX2 - sliderTrackX1);

  const sliderDragging = useRef(false);
  const trackGroupRef = useRef<SVGGElement | null>(null);
  const lidGroupRef = useRef<SVGGElement | null>(null);
  const lidDragStartSvg = useRef<{ x: number; y: number } | null>(null);
  const lidActionFiredRef = useRef(false);
  const lidOpenAtDownRef = useRef(lidOpen);

  const clientToLocalSvg = (clientX: number, clientY: number, el: SVGGraphicsElement | null) => {
    const ownerSvg = el?.ownerSVGElement;
    if (ownerSvg && typeof ownerSvg.getScreenCTM === 'function') {
      const ctm = ownerSvg.getScreenCTM();
      if (ctm) {
        const inv = ctm.inverse();
        return {
          x: (clientX * inv.a + clientY * inv.c + inv.e) / scale,
          y: (clientX * inv.b + clientY * inv.d + inv.f) / scale,
        };
      }
    }
    return { x: clientX / Math.max(0.01, scale), y: clientY / Math.max(0.01, scale) };
  };

  const resetLidGesture = (el?: SVGGElement | null, pointerId?: number) => {
    if (el && pointerId !== undefined && el.hasPointerCapture?.(pointerId)) {
      el.releasePointerCapture(pointerId);
    }
    lidDragStartSvg.current = null;
    lidActionFiredRef.current = false;
  };

  const updateWavelengthFromClientX = (clientX: number) => {
    const el = trackGroupRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const frac = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const nm = Math.round(LAMBDA_MIN_NM + frac * (LAMBDA_MAX_NM - LAMBDA_MIN_NM));
    onWavelengthChange(nm);
  };

  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale})`}
      data-testid="uv-vis-spectrometer"
      style={{ touchAction: 'none', userSelect: 'none' }}
    >
      <defs>
        <linearGradient id={`specBody-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="65%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <linearGradient id={`specSpectrum-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#7C3AED" />
          <stop offset="22%" stopColor="#2563EB" />
          <stop offset="42%" stopColor="#16A34A" />
          <stop offset="60%" stopColor="#EAB308" />
          <stop offset="82%" stopColor="#EA580C" />
          <stop offset="100%" stopColor="#DC2626" />
        </linearGradient>
        <filter id={`beamGlow-${uid}`} x="-20%" y="-60%" width="140%" height="220%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Bench shadow */}
      <ellipse cx="145" cy="186" rx="140" ry="11" fill="rgba(15,23,42,0.16)" />

      {/* Main neutral benchtop housing */}
      <rect
        x="4"
        y="24"
        width="282"
        height="156"
        rx="14"
        fill={`url(#specBody-${uid})`}
        stroke="#64748B"
        strokeWidth="2.2"
      />
      {/* Accent top trim stripe */}
      <rect x="4" y="24" width="282" height="10" rx="5" fill="#1E293B" />

      {/* Internal Optical Cutaway Window (Left-Center) */}
      <rect
        x="14"
        y="42"
        width="176"
        height="90"
        rx="9"
        fill="#0F172A"
        stroke={chamberDropActive ? '#38BDF8' : '#334155'}
        strokeWidth={chamberDropActive ? 2.6 : 1.8}
      />

      {/* Light Source Lamp */}
      <circle cx="30" cy="88" r="7" fill="#FEF08A" stroke="#F59E0B" strokeWidth="1.5" />
      <line x1="36" y1="88" x2="54" y2="88" stroke="#FEF9C3" strokeWidth="3.2" strokeLinecap="round" />

      {/* Monochromator Prism */}
      <polygon
        points="54,75 72,88 54,101"
        fill="rgba(186,230,253,0.45)"
        stroke="#94A3B8"
        strokeWidth="1.2"
      />

      {/* Incident Monochromatic Beam (prism -> cuvette) — dimmer when lid open, crisp monochromatic when closed */}
      <line
        x1="70"
        y1="88"
        x2="108"
        y2="88"
        stroke={beamColor}
        strokeWidth="5.5"
        opacity={lidOpen ? '0.45' : '0.96'}
        filter={`url(#beamGlow-${uid})`}
      />
      {/* Sample Chamber Slot */}
      <rect
        x="105"
        y="48"
        width="44"
        height="78"
        rx="5"
        fill={
          chamberDropActive
            ? 'rgba(56,189,248,0.2)'
            : lidOpen
              ? 'rgba(51,65,85,0.88)'
              : 'rgba(15,23,42,0.98)'
        }
        stroke={chamberDropActive ? '#38BDF8' : lidOpen ? '#64748B' : '#334155'}
        strokeWidth={chamberDropActive ? 2 : 1.2}
        strokeDasharray={hasChamberCuvette ? undefined : '4 3'}
      />

      {/* Transmitted Beam (cuvette -> detector) */}
      <line
        x1="146"
        y1="88"
        x2="173"
        y2="88"
        stroke={beamColor}
        strokeWidth={hasScatterArtifact ? '8.5' : '5'}
        opacity={lidOpen ? Math.min(0.45, beamOpacityOut) : beamOpacityOut}
        strokeDasharray={hasScatterArtifact ? '4 2.5' : undefined}
        filter={`url(#beamGlow-${uid})`}
      />
      {/* Extra scattered rays if smudge / bubble / frosted */}
      {hasScatterArtifact && hasChamberCuvette && (
        <g stroke={beamColor} strokeWidth="1.2" opacity="0.55">
          <line x1="142" y1="84" x2="168" y2="66" />
          <line x1="142" y1="92" x2="168" y2="110" />
          <line x1="142" y1="86" x2="166" y2="75" />
        </g>
      )}

      {/* Detector Photodiode */}
      <rect x="172" y="75" width="11" height="26" rx="2" fill="#334155" stroke="#94A3B8" strokeWidth="1.2" />
      <rect x="174" y="80" width="4" height="16" rx="1" fill={beamColor} opacity={beamOpacityOut} />

      {/* Tiny optical labels inside cutaway */}
      <text x="30" y="124" textAnchor="middle" fontSize="6.8" fontWeight="700" fill="#94A3B8">
        {isAr ? 'مصباح' : 'Lamp'}
      </text>
      <text x="63" y="124" textAnchor="middle" fontSize="6.8" fontWeight="700" fill="#94A3B8">
        {isAr ? 'موشور' : 'Prism'}
      </text>
      <text x="176" y="124" textAnchor="middle" fontSize="6.8" fontWeight="700" fill="#94A3B8">
        {isAr ? 'كاشف' : 'Det'}
      </text>

      {/* Docked Cuvette inside Sample Chamber — positioned strictly BELOW the open lid grip zone (y >= 46) */}
      {chamberCustomNode ? (
        <g opacity={lidOpen ? 1 : 0.72} style={{ transition: 'opacity 180ms ease' }}>
          {chamberCustomNode}
        </g>
      ) : (
        chamberCuvette && (
          <g opacity={lidOpen ? 1 : 0.72} style={{ transition: 'opacity 180ms ease' }}>
            <OpticalCuvetteSVG
              x={127}
              y={59}
              scale={0.78}
              lang={lang}
              label=""
              filledMl={chamberCuvette.filledMl}
              concMm={chamberCuvette.concMm}
              smudgeOpacity={chamberCuvette.smudgeOpacity}
              bubbleCount={chamberCuvette.bubbleCount}
              orientation={chamberCuvette.orientation}
              capped={chamberCuvette.capped}
              testId="chamber-cuvette"
              showRotateHandle={lidOpen}
              showMiniBadges={true}
              onPointerDown={lidOpen ? onChamberCuvettePointerDown : undefined}
              onPointerMove={lidOpen ? onChamberCuvettePointerMove : undefined}
              onPointerUp={lidOpen ? onChamberCuvettePointerUp : undefined}
              onTapBubble={lidOpen ? onTapChamberBubble : undefined}
              onRotateOrientation={lidOpen ? onRotateChamberCuvette : undefined}
            />
          </g>
        )
      )}

      {/* Draggable / Tappable Hinged Compartment Lid — STRICTLY ABOVE docked cuvette in SVG z-order! */}
      <g
        ref={lidGroupRef}
        data-testid="spectrometer-lid"
        data-lid-open={lidOpen ? 'true' : 'false'}
        role="button"
        tabIndex={0}
        aria-label={
          isAr
            ? lidOpen
              ? 'إغلاق غطاء حجرة العيّنة'
              : 'فتح غطاء حجرة العيّنة'
            : lidOpen
              ? 'Close sample compartment lid'
              : 'Open sample compartment lid'
        }
        onPointerDown={(e) => {
          e.stopPropagation();
          lidDragStartSvg.current = clientToLocalSvg(e.clientX, e.clientY, e.currentTarget);
          lidActionFiredRef.current = false;
          lidOpenAtDownRef.current = lidOpen;
          e.currentTarget.setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!lidDragStartSvg.current) return;
          e.stopPropagation();
          if (lidActionFiredRef.current) return;
          const pt = clientToLocalSvg(e.clientX, e.clientY, e.currentTarget);
          const res = resolveLidDragMove(
            lidOpenAtDownRef.current,
            pt.x - lidDragStartSvg.current.x,
            pt.y - lidDragStartSvg.current.y
          );
          if (res.reason !== 'none') {
            lidActionFiredRef.current = true;
            onToggleLid(res.nextLidOpen);
          }
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          if (lidDragStartSvg.current) {
            const pt = clientToLocalSvg(e.clientX, e.clientY, e.currentTarget);
            const res = resolveLidPointerUp(
              lidOpenAtDownRef.current,
              pt.x - lidDragStartSvg.current.x,
              pt.y - lidDragStartSvg.current.y,
              lidActionFiredRef.current
            );
            if (res.reason !== 'none') {
              onToggleLid(res.nextLidOpen);
            }
          }
          resetLidGesture(e.currentTarget, e.pointerId);
        }}
        onPointerCancel={(e) => {
          e.stopPropagation();
          resetLidGesture(e.currentTarget, e.pointerId);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggleLid(!lidOpen);
          }
        }}
        style={{ cursor: 'pointer', touchAction: 'none' }}
      >
        {/* Hinged physical lid panel — pivots upward cleanly INSIDE viewBox bounds with 180 ms hinge animation */}
        <g
          style={{
            transformBox: 'view-box',
            transformOrigin: '105px 42px',
            transform: lidOpen ? 'rotate(-36deg)' : 'rotate(0deg)',
            transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <rect
            x="96"
            y="34"
            width="62"
            height="14"
            rx="4.5"
            fill={lidOpen ? '#334155' : '#475569'}
            stroke={highlightLid ? '#38BDF8' : '#0F172A'}
            strokeWidth={highlightLid ? 2.4 : 1.5}
          />
          {/* Sleek brushed metallic grip strip */}
          <rect x="112" y="38.5" width="30" height="4.5" rx="2.2" fill={lidOpen ? '#F8FAFC' : '#CBD5E1'} />
          {/* Crisp chevron cue pointing down when open, up when closed */}
          <path
            d={lidOpen ? 'M 123,37 L 127,40.8 L 131,37' : 'M 123,41 L 127,37.2 L 131,41'}
            fill="none"
            stroke="#0F172A"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* High-contrast horizontal status pill & grip bar */}
        <g transform={lidOpen ? 'translate(127, 15)' : 'translate(127, 24)'} style={{ transition: 'transform 180ms ease' }}>
          <rect
            x="-26"
            y="-9"
            width="52"
            height="16"
            rx="8"
            fill={lidOpen ? '#0F172A' : '#1E293B'}
            stroke={highlightLid ? '#38BDF8' : lidOpen ? '#F59E0B' : '#34D399'}
            strokeWidth={highlightLid ? 1.8 : 1.2}
          />
          <text
            x="0"
            y="2.5"
            textAnchor="middle"
            fontSize="7.4"
            fontWeight="900"
            fill={lidOpen ? '#FDE68A' : '#6EE7B7'}
          >
            {isAr ? (lidOpen ? '▾ مفتوح' : '▴ مغلق') : lidOpen ? '▾ Open' : '▴ Closed'}
          </text>
        </g>

        {/* Invisible generous touch hitbox (>= 68×48 SVG units ≈ >= 48×48 rendered px on mobile), STRICTLY ABOVE docked cuvette body */}
        <rect
          x="93"
          y={lidOpen ? -8 : 10}
          width="68"
          height={lidOpen ? 48 : 50}
          rx="10"
          fill="transparent"
          data-testid="spectrometer-lid-hitbox"
        />
      </g>

      {/* Right Digital Front Panel */}
      <rect
        x="196"
        y="42"
        width="80"
        height="126"
        rx="9"
        fill="#0F172A"
        stroke="#334155"
        strokeWidth="1.6"
      />
      {/* λ display */}
      <text x="204" y="57" fontSize="7.4" fontWeight="700" fill="#94A3B8" direction="ltr">
        λ (nm)
      </text>
      <text
        x="268"
        y="71"
        textAnchor="end"
        fontSize="16"
        fontWeight="900"
        fontFamily="monospace"
        fill={beamColor}
        direction="ltr"
        data-testid="spec-display-lambda"
      >
        {wavelengthNm}
      </text>
      <line x1="204" y1="77" x2="268" y2="77" stroke="#1E293B" strokeWidth="1" />

      {/* Absorbance A display */}
      <text x="204" y="90" fontSize="7.4" fontWeight="700" fill="#94A3B8" direction="ltr">
        Abs (A)
      </text>
      <text
        x="268"
        y="108"
        textAnchor="end"
        fontSize="18"
        fontWeight="900"
        fontFamily="monospace"
        fill={isOverRange ? '#FB7185' : '#34D399'}
        direction="ltr"
        data-testid="spec-display-absorbance"
      >
        {displayedA.toFixed(3)}
      </text>
      {/* %T tiny line */}
      <text
        x="268"
        y="121"
        textAnchor="end"
        fontSize="8.8"
        fontWeight="700"
        fontFamily="monospace"
        fill="#7DD3FC"
        direction="ltr"
        data-testid="spec-display-transmittance"
      >
        {`${transmittancePct.toFixed(1)}%T`}
      </text>

      {/* Physical On-Device SVG ZERO / BLANK Sensor Pad */}
      <g
        data-testid="spec-zero-pad"
        role="button"
        tabIndex={0}
        aria-label={isAr ? 'تصفير الجهاز على الماء المقطر ZERO' : 'Zero spectrometer on blank'}
        onPointerDown={(e) => {
          e.stopPropagation();
          onZeroPress();
        }}
        style={{ cursor: 'pointer' }}
      >
        <rect
          x="204"
          y="131"
          width="64"
          height="28"
          rx="6"
          fill={isBlankZeroed ? '#059669' : '#0284C7'}
          stroke={highlightZero ? '#FDE047' : '#BAE6FD'}
          strokeWidth={highlightZero ? 2.6 : 1.2}
        />
        <text
          x="236"
          y="144"
          textAnchor="middle"
          fontSize="8.5"
          fontWeight="900"
          fill="#FFFFFF"
          direction="ltr"
        >
          ZERO
        </text>
        <text
          x="236"
          y="153.5"
          textAnchor="middle"
          fontSize="6.6"
          fontWeight="800"
          fill="#E0F2FE"
          direction="ltr"
        >
          {zeroSubLabel ?? (isBlankZeroed ? '0.000 OK' : 'BLANK')}
        </text>
      </g>

      {/* Draggable Wavelength Tuning Slider (400–700 nm) */}
      <g
        transform="translate(0, 140)"
        data-testid="spec-wavelength-slider"
        role="slider"
        aria-label={isAr ? 'قرص ضبط الطول الموجي 400–700 nm' : 'Wavelength dial 400–700 nm'}
        aria-valuemin={LAMBDA_MIN_NM}
        aria-valuemax={LAMBDA_MAX_NM}
        aria-valuenow={wavelengthNm}
        style={{ cursor: 'ew-resize', touchAction: 'none' }}
        onPointerDown={(e) => {
          e.stopPropagation();
          sliderDragging.current = true;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          updateWavelengthFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (!sliderDragging.current) return;
          e.stopPropagation();
          updateWavelengthFromClientX(e.clientX);
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          sliderDragging.current = false;
          if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        }}
      >
        {/* Invisible wide touch target */}
        <rect x="14" y="-6" width="174" height="30" fill="transparent" />
        {/* Rainbow track */}
        <g ref={trackGroupRef}>
          <rect
            x={sliderTrackX1}
            y="6"
            width={sliderTrackX2 - sliderTrackX1}
            height="10"
            rx="5"
            fill={`url(#specSpectrum-${uid})`}
            stroke={highlightDial ? '#FACC15' : '#475569'}
            strokeWidth={highlightDial ? 2.2 : 1.2}
          />
        </g>
        {/* Tick labels */}
        <text x={sliderTrackX1} y="27" textAnchor="start" fontSize="7.4" fontWeight="800" fill="#475569" direction="ltr">
          400
        </text>
        <text x={(sliderTrackX1 + sliderTrackX2) / 2} y="27" textAnchor="middle" fontSize="7.4" fontWeight="800" fill="#475569" direction="ltr">
          550 nm
        </text>
        <text x={sliderTrackX2} y="27" textAnchor="end" fontSize="7.4" fontWeight="800" fill="#475569" direction="ltr">
          700
        </text>
        {/* Draggable knob */}
        <circle cx={knobX} cy="11" r="9.5" fill="#0F172A" stroke="#FFFFFF" strokeWidth="2.2" />
        <circle cx={knobX} cy="11" r="4.2" fill={beamColor} />
      </g>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. BeerLambertChartSVG (Spectrum Scan + Calibration Curve)                 */
/* -------------------------------------------------------------------------- */

export interface BeerLambertChartSVGProps {
  mode: 'spectrum' | 'calibration';
  lang: Language;
  compact?: boolean;
  /** For spectrum mode */
  currentWavelengthNm?: number;
  spectrumTrace?: SpectrumSamplePoint[];
  showReferenceCurve?: boolean;
  /** For calibration mode */
  points?: Array<{ x: number; y: number; label: string; isUnknown?: boolean; isOverRange?: boolean }>;
  regression?: LinearRegressionResult;
  showNonlinearZone?: boolean;
  /** Optional calibration overrides for Bradford / custom assays (Lab #6 defaults preserved!) */
  maxX?: number;
  maxY?: number;
  xAxisLabel?: string;
  yAxisLabel?: string;
  xTicks?: number[];
  yTicks?: number[];
  linearLimitY?: number;
  linearLimitLabel?: string;
  fitEndX?: number;
  nonlinearCurveFn?: (x: number) => number;
  lineColor?: string;
  pointColor?: string;
  testId?: string;
}

export const BeerLambertChartSVG: React.FC<BeerLambertChartSVGProps> = ({
  mode,
  lang,
  compact = false,
  currentWavelengthNm = 525,
  spectrumTrace = [],
  showReferenceCurve = false,
  points = [],
  regression,
  showNonlinearZone = true,
  maxX,
  maxY,
  xAxisLabel,
  yAxisLabel,
  xTicks,
  yTicks,
  linearLimitY,
  linearLimitLabel,
  fitEndX,
  nonlinearCurveFn,
  lineColor = '#0284C7',
  pointColor = '#A21CAF',
  testId = 'beer-lambert-chart',
}) => {
  const isAr = lang === 'ar';
  const W = compact ? 290 : 420;
  const H = compact ? 105 : 220;
  const padL = compact ? 32 : 46;
  const padR = compact ? 12 : 18;
  const padT = compact ? 12 : 20;
  const padB = compact ? 22 : 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  if (mode === 'spectrum') {
    const xMap = (nm: number) =>
      padL + ((nm - LAMBDA_MIN_NM) / (LAMBDA_MAX_NM - LAMBDA_MIN_NM)) * plotW;
    const maxA = 0.55;
    const yMap = (a: number) => padT + plotH - (Math.min(maxA, Math.max(0, a)) / maxA) * plotH;

    // Build faint reference curve for 0.200 mM KMnO4 (only in Training mode)
    const refPts: string[] = [];
    for (let nm = 400; nm <= 700; nm += 4) {
      const a = computeKMnO4Epsilon(nm) * 0.2;
      refPts.push(`${xMap(nm).toFixed(1)},${yMap(a).toFixed(1)}`);
    }

    const sortedTrace = [...spectrumTrace].sort((a, b) => a.wavelengthNm - b.wavelengthNm);
    const traceD = sortedTrace
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xMap(p.wavelengthNm).toFixed(1)},${yMap(p.absorbance).toFixed(1)}`)
      .join(' ');

    return (
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-full select-none"
        data-testid={testId}
        role="img"
        aria-label={isAr ? 'طيف امتصاص برمنغنات البوتاسيوم' : 'KMnO4 absorption spectrum'}
      >
        <rect width={W} height={H} rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
        {/* Axes */}
        <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#64748B" strokeWidth="1.2" />
        <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="#64748B" strokeWidth="1.2" />
        {/* Grid */}
        {[0, 0.25, 0.5].map((tick) => (
          <g key={tick}>
            <line
              x1={padL}
              y1={yMap(tick)}
              x2={padL + plotW}
              y2={yMap(tick)}
              stroke="#E2E8F0"
              strokeDasharray="3 3"
            />
            <text x={padL - 4} y={yMap(tick) + 3} textAnchor="end" fontSize="8" fontWeight="700" fill="#64748B" direction="ltr">
              {tick.toFixed(2)}
            </text>
          </g>
        ))}
        {/* X ticks — do NOT highlight/spoiler 525 nm in Exam mode before scanning */}
        {(showReferenceCurve ? [400, 500, 525, 600, 700] : [400, 500, 600, 700]).map((nm) => (
          <text
            key={nm}
            x={xMap(nm)}
            y={padT + plotH + 12}
            textAnchor="middle"
            fontSize={showReferenceCurve && nm === 525 ? '8.2' : '7.5'}
            fontWeight={showReferenceCurve && nm === 525 ? '900' : '700'}
            fill={showReferenceCurve && nm === 525 ? '#059669' : '#64748B'}
            direction="ltr"
          >
            {nm}
          </text>
        ))}
        {/* Reference curve hint in Training mode */}
        {showReferenceCurve && (
          <polyline
            points={refPts.join(' ')}
            fill="none"
            stroke="#D8B4FE"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
        )}
        {/* Student live traced curve */}
        {sortedTrace.length > 1 && (
          <path d={traceD} fill="none" stroke="#A21CAF" strokeWidth="2.4" strokeLinejoin="round" />
        )}
        {/* Peak marker */}
        <line
          x1={xMap(currentWavelengthNm)}
          y1={padT}
          x2={xMap(currentWavelengthNm)}
          y2={padT + plotH}
          stroke={wavelengthToColorHex(currentWavelengthNm)}
          strokeWidth="1.8"
          strokeDasharray="3 2"
        />
        <text
          x={padL + plotW - 2}
          y={padT + 9}
          textAnchor="end"
          fontSize="8"
          fontWeight="800"
          fill="#475569"
          direction="ltr"
        >
          {`λ = ${currentWavelengthNm} nm`}
        </text>
      </svg>
    );
  }

  // Calibration Curve Mode
  const effMaxC = maxX ?? 0.78;
  const effMaxA = maxY ?? 1.65;
  const effLinearLimit = linearLimitY ?? LINEAR_ABSORBANCE_LIMIT;
  const effFitEndX = fitEndX ?? 0.45;
  const effYTicks = yTicks ?? [0, 0.5, 1.0, 1.5];
  const effXTicks = xTicks ?? [0, 0.2, 0.4, 0.6];
  const xMap = (c: number) => padL + (Math.min(effMaxC, Math.max(0, c)) / effMaxC) * plotW;
  const yMap = (a: number) => padT + plotH - (Math.min(effMaxA, Math.max(0, a)) / effMaxA) * plotH;

  // Theoretical dashed curve showing nonlinear deviation above linear limit
  const nonlinearPts: string[] = [];
  const stepX = effMaxC / 36;
  for (let c = 0; c <= effMaxC + 0.0001; c += stepX) {
    const optA = nonlinearCurveFn ? nonlinearCurveFn(c) : computeOpticalAbsorbance(2.2 * c);
    nonlinearPts.push(`${xMap(c).toFixed(1)},${yMap(optA).toFixed(1)}`);
  }

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-full select-none"
      data-testid={testId}
      role="img"
      aria-label={isAr ? 'منحنى معايرة القياس الطيفي' : 'Spectrophotometric calibration curve'}
    >
      <rect width={W} height={H} rx="12" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />

      {/* Nonlinear shaded zone above linear limit */}
      {showNonlinearZone && (
        <>
          <rect
            x={padL}
            y={padT}
            width={plotW}
            height={Math.max(0, yMap(effLinearLimit) - padT)}
            fill="rgba(254,226,226,0.42)"
          />
          <line
            x1={padL}
            y1={yMap(effLinearLimit)}
            x2={padL + plotW}
            y2={yMap(effLinearLimit)}
            stroke="#E11D48"
            strokeWidth="1.1"
            strokeDasharray="4 3"
          />
          <text
            x={padL + 6}
            y={Math.max(padT + 10, yMap(effLinearLimit) - 4)}
            fontSize={compact ? '7' : '8.2'}
            fontWeight="800"
            fill="#BE123C"
          >
            {linearLimitLabel ??
              (isAr ? 'حد الخطية A > 1.0 (ضوء شارد)' : 'Linear limit A > 1.0 (stray light)')}
          </text>
        </>
      )}

      {/* Axes */}
      <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#334155" strokeWidth="1.4" />
      <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="#334155" strokeWidth="1.4" />

      {/* Y ticks */}
      {effYTicks.map((tick) => (
        <g key={tick}>
          <line x1={padL} y1={yMap(tick)} x2={padL + plotW} y2={yMap(tick)} stroke="#E2E8F0" strokeDasharray="3 3" />
          <text x={padL - 5} y={yMap(tick) + 3} textAnchor="end" fontSize={compact ? '7.2' : '8.5'} fontWeight="700" fill="#64748B" direction="ltr">
            {tick.toFixed(1)}
          </text>
        </g>
      ))}

      {/* X ticks */}
      {effXTicks.map((c) => (
        <text
          key={c}
          x={xMap(c)}
          y={padT + plotH + (compact ? 12 : 15)}
          textAnchor="middle"
          fontSize={compact ? '7.2' : '8.5'}
          fontWeight="700"
          fill="#64748B"
          direction="ltr"
        >
          {c.toFixed(1)}
        </text>
      ))}

      {!compact && (
        <>
          <text x={padL + plotW / 2} y={H - 5} textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#334155" direction="ltr">
            {xAxisLabel ?? '[KMnO₄] (mM)'}
          </text>
          <text
            x="13"
            y={padT + plotH / 2}
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="800"
            fill="#334155"
            transform={`rotate(-90, 13, ${padT + plotH / 2})`}
            direction="ltr"
          >
            {yAxisLabel ?? 'Abs (A)'}
          </text>
        </>
      )}

      {/* Ideal nonlinear reference tail */}
      {showNonlinearZone && (
        <polyline
          points={nonlinearPts.join(' ')}
          fill="none"
          stroke={nonlinearCurveFn ? '#94A3B8' : '#CBD5E1'}
          strokeWidth="1.5"
          strokeDasharray="3 3"
        />
      )}

      {/* Linear regression fit line */}
      {regression?.valid && (
        <line
          x1={xMap(0)}
          y1={yMap(regression.intercept)}
          x2={xMap(effFitEndX)}
          y2={yMap(regression.slope * effFitEndX + regression.intercept)}
          stroke={lineColor}
          strokeWidth={compact ? '1.8' : '2.4'}
        />
      )}

      {/* Plotted points */}
      {points.map((pt, idx) => (
        <g key={`${pt.label}-${idx}`}>
          <circle
            cx={xMap(pt.x)}
            cy={yMap(pt.y)}
            r={compact ? 3.5 : 5}
            fill={pt.isOverRange ? '#E11D48' : pt.isUnknown ? '#059669' : pointColor}
            stroke="#FFFFFF"
            strokeWidth="1.4"
          />
          {!compact && (
            <text
              x={xMap(pt.x)}
              y={yMap(pt.y) - 8}
              textAnchor="middle"
              fontSize="8"
              fontWeight="800"
              fill={pt.isOverRange ? '#BE123C' : pt.isUnknown ? '#047857' : '#1E3A8A'}
              direction="ltr"
            >
              {pt.label}
            </text>
          )}
        </g>
      ))}

      {/* Regression summary chip inside top-right corner */}
      {regression?.valid && (
        <g transform={`translate(${padL + plotW - (compact ? 116 : 158)}, ${padT + 4})`}>
          <rect
            width={compact ? 114 : 154}
            height={compact ? 26 : 34}
            rx="6"
            fill="rgba(255,255,255,0.92)"
            stroke="#CBD5E1"
          />
          <text
            x={compact ? 57 : 77}
            y={compact ? 11 : 14}
            textAnchor="middle"
            fontSize={compact ? '7.2' : '8.8'}
            fontWeight="800"
            fontFamily="monospace"
            fill="#0F172A"
            direction="ltr"
          >
            {`A = ${regression.slope.toFixed(3)}C ${regression.intercept >= 0 ? '+' : '−'} ${Math.abs(regression.intercept).toFixed(3)}`}
          </text>
          <text
            x={compact ? 57 : 77}
            y={compact ? 21 : 27}
            textAnchor="middle"
            fontSize={compact ? '7.2' : '8.6'}
            fontWeight="800"
            fontFamily="monospace"
            fill={regression.rSquared >= QC_MIN_R_SQUARED ? '#047857' : '#BE123C'}
            direction="ltr"
          >
            {`R² = ${regression.rSquared.toFixed(4)}`}
          </text>
        </g>
      )}
    </svg>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. SpectroPostLabAutopsy                                                   */
/* -------------------------------------------------------------------------- */

export const SpectroPostLabAutopsy: React.FC<{
  result: UvVisEvaluationResult;
  lang: Language;
  workedCalculations?: React.ReactNode;
}> = ({ result, lang, workedCalculations }) => {
  const isAr = lang === 'ar';
  return (
    <section
      data-testid="spectro-postlab-autopsy"
      className={`rounded-2xl border p-3.5 sm:p-4 space-y-3 ${
        result.passed
          ? 'border-emerald-300 bg-emerald-50/75'
          : 'border-rose-300 bg-rose-50/75'
      }`}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              result.passed
                ? 'bg-emerald-600 text-white'
                : 'bg-rose-600 text-white'
            }`}
          >
            {result.passed ? (
              <Award className="w-5 h-5" aria-hidden="true" />
            ) : (
              <XCircle className="w-5 h-5" aria-hidden="true" />
            )}
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              {result.passed
                ? isAr
                  ? 'اجتياز ضبط الجودة (±3.0%)'
                  : 'QC Passed (±3.0% Spec)'
                : isAr
                  ? 'فشل ضبط الجودة — تشريح الأخطاء'
                  : 'QC Failed — Error Autopsy'}
            </h3>
            <p className="text-[11px] font-semibold text-slate-600">
              {isAr
                ? renderChemBidi(`R² = ${result.regression.rSquared.toFixed(4)} • حد القبول ≥ ${QC_MIN_R_SQUARED.toFixed(3)} و ±${QC_CONC_TOLERANCE_PCT.toFixed(1)}%`, true)
                : `R² = ${result.regression.rSquared.toFixed(4)} • Spec: ≥ ${QC_MIN_R_SQUARED.toFixed(3)} & ±${QC_CONC_TOLERANCE_PCT.toFixed(1)}%`}
            </p>
          </div>
        </div>
        <span
          dir="ltr"
          className={`font-lab-mono text-base font-black px-3 py-1 rounded-xl border ${
            result.passed
              ? 'bg-white border-emerald-300 text-emerald-800'
              : 'bg-white border-rose-300 text-rose-800'
          }`}
        >
          {`${result.score}%`}
        </span>
      </div>

      {/* Findings list */}
      {result.findings.length === 0 ? (
        <div className="rounded-xl bg-white border border-emerald-200 p-3 flex items-center gap-2 text-xs font-bold text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            {isAr
              ? 'لم تُرصد أي أخطاء بصرية أو حسابية — تنفيذ قياسي مطابق لقانون بير–لامبرت.'
              : 'Zero optical or calculation errors recorded — textbook Beer-Lambert technique!'}
          </span>
        </div>
      ) : (
        <div className="space-y-2">
          {result.findings.map((f) => (
            <div
              key={f.id}
              className="rounded-xl bg-white border border-slate-200 p-2.5 space-y-1.5 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-extrabold text-slate-900 inline-flex items-center gap-1.5">
                  <AlertTriangle
                    className={`w-3.5 h-3.5 shrink-0 ${
                      f.severity === 'critical'
                        ? 'text-rose-600'
                        : f.severity === 'major'
                          ? 'text-amber-600'
                          : 'text-sky-600'
                    }`}
                  />
                  {renderChemBidi(f.title[lang], isAr)}
                </span>
                {f.impactA !== undefined && (
                  <span dir="ltr" className="font-lab-mono font-extrabold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded-md">
                    {`${f.impactA >= 0 ? '+' : ''}${f.impactA.toFixed(3)} A`}
                  </span>
                )}
                {f.impactPct !== undefined && (
                  <span dir="ltr" className="font-lab-mono font-extrabold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded-md">
                    {`${f.impactPct >= 0 ? '+' : ''}${f.impactPct.toFixed(1)}%`}
                  </span>
                )}
              </div>
              <p className="font-semibold text-rose-900 bg-rose-50/70 rounded-lg px-2 py-1">
                {renderChemBidi(f.whatWentWrong[lang], isAr)}
              </p>
              <p className="font-medium text-amber-950 bg-amber-50/70 rounded-lg px-2 py-1">
                {renderChemBidi(f.whyThisHappened[lang], isAr)}
              </p>
              <p className="font-semibold text-emerald-900 bg-emerald-50/70 rounded-lg px-2 py-1">
                {renderChemBidi(f.whatIsCorrect[lang], isAr)}
              </p>
            </div>
          ))}
        </div>
      )}

      {workedCalculations}
    </section>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. SpectroRealityBridgeCard (Scene 4 ONLY, locked in Exam Mode pre-submit) */
/* -------------------------------------------------------------------------- */

export const SpectroRealityBridgeCard: React.FC<{
  lang: Language;
  mode: LabRunMode;
  submitted: boolean;
}> = ({ lang, mode, submitted }) => {
  const isAr = lang === 'ar';
  const [activeSpot, setActiveSpot] = useState<'spectrum' | 'cuvette' | 'stray'>('spectrum');
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});
  const isLocked = mode === 'realistic' && !submitted;

  const cards = [
    {
      id: 'spectrum' as const,
      src: '/images/atlas/uv-vis-kmno4-spectrum.webp',
      titleAr: 'اللون المتمّم وامتصاص KMnO₄',
      titleEn: 'Complementary Color Absorption',
      shortAr: 'تمتص البرمنغنات الضوء الأخضر (525 nm) فترى العين اللون البنفسجي المتمّم.',
      shortEn: 'KMnO₄ absorbs vivid green (525 nm), transmitting complementary purple.',
      detailAr:
        'عندما يسقط الضوء الأبيض عبر محلول KMnO₄، تمتص أيونات MnO₄⁻ الحزمة الخضراء عند 525 nm بشدة (انتقال شحنة إلكترونية). يمر باقي الطيف (الأحمر والأزرق) فيُدرك المحلول باللون البنفسجي الزاهي.',
      detailEn:
        'MnO₄⁻ ions strongly absorb green light near 525 nm via ligand-to-metal charge transfer. Unabsorbed red and blue wavelengths transmit to the eye, producing the signature vivid purple hue.',
    },
    {
      id: 'cuvette' as const,
      src: '/images/atlas/cuvette-handling-frosted-clear.webp',
      titleAr: 'الكوارتز مقابل الزجاج ومسكة الخلية',
      titleEn: 'Quartz vs. Glass & Frosted Handling',
      shortAr: 'استخدم الكوارتز تحت 340 nm وأمسك الخلية من الجانبين الخشنين فقط.',
      shortEn: 'Use quartz below 340 nm and hold cuvettes solely by frosted sides.',
      detailAr:
        'يمتص الزجاج العادي والبلاستيك (PMMA) الأشعة فوق البنفسجية (< 340 nm) لذا يلزم الكوارتز للنطاق UV، بينما تكفي خلايا الزجاج في النطاق المرئي (400–700 nm). الإمساك بالوجه الشفاف يترك بصمات دهنية تشتّت الحزمة وتضيف خطأ (+0.115 A).',
      detailEn:
        'Standard glass and PMMA absorb UV radiation (< 340 nm), requiring quartz cuvettes for UV work while glass/PMMA work across visible 400–700 nm. Always grip frosted ribbed sides to avoid scattering fingerprints.',
    },
    {
      id: 'stray' as const,
      src: '/images/atlas/beer-lambert-linear-limit.webp',
      titleAr: 'انحراف الضوء الشارد فوق A > 1.0',
      titleEn: 'Stray-Light Deviation Above A > 1.0',
      shortAr: 'فوق A = 1.0 ينحني المنحنى للأسفل؛ التخفيف 1:2 يعيد القراءة للخط المستقيم.',
      shortEn: 'Above A = 1.0 stray light curves downward; 1:2 dilution restores linearity.',
      detailAr:
        'عند الامتصاص المرتفع جداً يقل الضوء النافذ بشدة فيصبح الضوء الشارد داخل الجهاز مؤثراً ويعيق الصدق الخطي لقانون بير–لامبرت. تخفيف المجهول B بنسبة 1:2 يعيده إلى منطقة A ≈ 0.79 الدقيقة ثم نضرب بمعامل التخفيف DF = 2.',
      detailEn:
        'At high absorbance (A > 1.0), transmitted intensity drops below 10% and stray monochromator light produces negative deviation. Diluting Unknown B 1:2 returns it to the accurate linear region (A ≈ 0.79), then multiplying by DF = 2 recovers true concentration.',
    },
  ];

  const active = cards.find((c) => c.id === activeSpot) ?? cards[0];

  return (
    <section
      data-testid="spectro-reality-bridge"
      className="rounded-2xl border border-sky-200 bg-gradient-to-br from-white via-sky-50/50 to-purple-50/40 p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
              {isAr ? 'جسر الواقع المخبري' : 'Laboratory Reality Bridge'}
            </h3>
            <p className="text-[11px] font-semibold text-slate-500">
              {isAr
                ? 'اربط طيف الامتصاص وخلايا الكوارتز بتطبيقات المختبر الحقيقي'
                : 'Connect spectral optics, cuvettes, and dilution limits to real bench work'}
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
          className="rounded-xl border border-dashed border-amber-300 bg-amber-50/75 p-4 text-center space-y-1"
        >
          <p className="text-xs font-extrabold text-amber-950">
            {isAr
              ? 'وضع الامتحان يقفل جسر الواقع حتى تسليم التقرير'
              : 'Exam Mode locks Reality Bridge until report submission'}
          </p>
          <p className="text-[11px] font-semibold text-amber-800">
            {isAr
              ? 'أرسل حساباتك في الأعلى لفتح البطاقات المرجعية ومقارنتها بنتيجتك.'
              : 'Submit your analytical calculations above to unlock visual optics cards.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {cards.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => setActiveSpot(card.id)}
                className={`text-start rounded-xl border p-2 transition-all cursor-pointer ${
                  activeSpot === card.id
                    ? 'border-purple-500 bg-white ring-2 ring-purple-200'
                    : 'border-slate-200 bg-white/80 hover:border-purple-300'
                }`}
              >
                <div className="relative rounded-lg overflow-hidden bg-slate-100 aspect-[16/10] mb-1.5 flex items-center justify-center">
                  {!imgFailed[card.id] ? (
                    <img
                      src={card.src}
                      alt={isAr ? card.titleAr : card.titleEn}
                      className="w-full h-full object-cover"
                      onError={() =>
                        setImgFailed((prev) => ({ ...prev, [card.id]: true }))
                      }
                    />
                  ) : card.id === 'spectrum' ? (
                    <svg viewBox="0 0 220 130" className="w-full h-full">
                      <rect width="220" height="130" fill="#F8FAFC" />
                      <circle cx="110" cy="65" r="46" fill="none" stroke="#E2E8F0" strokeWidth="18" />
                      <path d="M 110,19 A 46,46 0 0 1 156,65" fill="none" stroke="#16A34A" strokeWidth="18" />
                      <path d="M 110,111 A 46,46 0 0 1 64,65" fill="none" stroke="#A21CAF" strokeWidth="18" />
                      <line x1="142" y1="33" x2="78" y2="97" stroke="#0F172A" strokeWidth="2" strokeDasharray="4 3" />
                      <text x="110" y="61" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#15803D" direction="ltr">
                        Abs 525 nm
                      </text>
                      <text x="110" y="74" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#86198F">
                        {isAr ? 'نرى بنفسجياً' : 'See Purple'}
                      </text>
                    </svg>
                  ) : card.id === 'cuvette' ? (
                    <svg viewBox="0 0 220 130" className="w-full h-full">
                      <rect width="220" height="130" fill="#F8FAFC" />
                      <rect x="40" y="20" width="44" height="84" rx="4" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2" />
                      <text x="62" y="62" textAnchor="middle" fontSize="9" fontWeight="800" fill="#0369A1" direction="ltr">
                        Quartz
                      </text>
                      <text x="62" y="75" textAnchor="middle" fontSize="8" fontWeight="700" fill="#0369A1" direction="ltr">
                        &lt; 340 nm
                      </text>
                      <rect x="136" y="20" width="44" height="84" rx="4" fill="#F1F5F9" stroke="#64748B" strokeWidth="2" />
                      <text x="158" y="62" textAnchor="middle" fontSize="9" fontWeight="800" fill="#334155" direction="ltr">
                        Glass
                      </text>
                      <text x="158" y="75" textAnchor="middle" fontSize="8" fontWeight="700" fill="#475569" direction="ltr">
                        400–700 nm
                      </text>
                    </svg>
                  ) : (
                    <svg viewBox="0 0 220 130" className="w-full h-full">
                      <rect width="220" height="130" fill="#F8FAFC" />
                      <line x1="28" y1="18" x2="28" y2="108" stroke="#334155" strokeWidth="1.5" />
                      <line x1="28" y1="108" x2="202" y2="108" stroke="#334155" strokeWidth="1.5" />
                      <line x1="28" y1="54" x2="202" y2="54" stroke="#E11D48" strokeWidth="1.1" strokeDasharray="4 3" />
                      <line x1="28" y1="108" x2="180" y2="18" stroke="#0284C7" strokeWidth="2" strokeDasharray="3 3" />
                      <path d="M 28,108 L 116,54 Q 160,34 198,28" fill="none" stroke="#A21CAF" strokeWidth="2.5" />
                      <text x="188" y="48" textAnchor="end" fontSize="8" fontWeight="800" fill="#BE123C" direction="ltr">
                        A = 1.0
                      </text>
                    </svg>
                  )}
                </div>
                <div className="text-[11px] font-extrabold text-slate-900">
                  {renderChemBidi(isAr ? card.titleAr : card.titleEn, isAr)}
                </div>
                <div className="text-[10.5px] font-medium text-slate-600 leading-snug mt-0.5">
                  {renderChemBidi(isAr ? card.shortAr : card.shortEn, isAr)}
                </div>
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-purple-200 bg-white p-3 text-xs font-semibold text-slate-700 leading-relaxed">
            {renderChemBidi(isAr ? active.detailAr : active.detailEn, isAr)}
          </div>
        </div>
      )}
    </section>
  );
};

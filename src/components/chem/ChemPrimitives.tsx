import React, { useEffect, useId, useRef, useState } from 'react';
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
  getSvgPoint,
  type ChemEvaluationResult,
} from './chemEngine';
import { TOUCH_POINTER_Y_OFFSET_PX } from '../../utils/kineticPointer';
import { ChemText, renderChemBidi } from '../common/ChemText';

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
/* 2. VolumetricFlaskSVG (Gravity-Aligned Liquid Physics)                     */
/* -------------------------------------------------------------------------- */

const FLASK_PIVOT_X = 60;
const FLASK_PIVOT_Y = 125;
const FLASK_CAVITY_TOP_Y = 18;
const FLASK_CAVITY_BOT_Y = 209;
const FLASK_MARK_Y = 58;
const FLASK_NECK_BOT_Y = 102;
const FLASK_MAX_HALF_W = 47;
const FLASK_CAVITY_PATH =
  'M 49,18 L 71,18 L 71,102 C 71,120 107,142 107,176 C 107,197 91,209 60,209 C 29,209 13,197 13,176 C 13,142 49,120 49,102 Z';

interface CavitySlice {
  localY: number;
  halfW: number;
  height: number;
  area: number;
}

function cubicBezier1D(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

function sampleRightCurveHalfWidth(
  yTarget: number,
  y0: number,
  y1: number,
  y2: number,
  y3: number,
  x0: number,
  x1: number,
  x2: number,
  x3: number
): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) * 0.5;
    if (cubicBezier1D(y0, y1, y2, y3, mid) < yTarget) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return Math.max(0, cubicBezier1D(x0, x1, x2, x3, (lo + hi) * 0.5) - FLASK_PIVOT_X);
}

function getFlaskCavityHalfWidth(localY: number): number {
  if (localY <= FLASK_NECK_BOT_Y) return 11;
  if (localY <= 176) {
    return sampleRightCurveHalfWidth(localY, 102, 120, 142, 176, 71, 71, 107, 107);
  }
  return sampleRightCurveHalfWidth(localY, 176, 197, 209, 209, 107, 107, 91, 60);
}

const FLASK_SLICE_COUNT = 44;
const FLASK_SLICE_HEIGHT = (FLASK_CAVITY_BOT_Y - FLASK_CAVITY_TOP_Y) / FLASK_SLICE_COUNT;
const FLASK_CAVITY_SLICES: CavitySlice[] = Array.from({ length: FLASK_SLICE_COUNT }, (_, idx) => {
  const localY = FLASK_CAVITY_TOP_Y + (idx + 0.5) * FLASK_SLICE_HEIGHT;
  const halfW = getFlaskCavityHalfWidth(localY);
  return {
    localY,
    halfW,
    height: FLASK_SLICE_HEIGHT,
    area: 2 * halfW * FLASK_SLICE_HEIGHT,
  };
});

function computeUprightAreaBelowY(uprightSurfaceY: number): number {
  let area = 0;
  for (let i = 0; i < FLASK_CAVITY_SLICES.length; i++) {
    const s = FLASK_CAVITY_SLICES[i];
    const top = s.localY - s.height * 0.5;
    const bot = s.localY + s.height * 0.5;
    if (bot <= uprightSurfaceY) continue;
    if (top >= uprightSurfaceY) {
      area += s.area;
    } else {
      area += s.area * ((bot - uprightSurfaceY) / s.height);
    }
  }
  return area;
}

const FLASK_TOTAL_CAVITY_AREA = computeUprightAreaBelowY(FLASK_CAVITY_TOP_Y);

/**
 * Computes the horizontal gravity-aligned liquid surface Y in the counter-rotated
 * (world-oriented) frame centered at (FLASK_PIVOT_X, FLASK_PIVOT_Y) such that the
 * 2D cross-sectional area below the surface matches the upright volume area.
 */
function solveGravitySurfaceY(uprightSurfaceY: number, angleDeg: number): {
  surfaceY: number;
  worldMinY: number;
  worldMaxY: number;
} {
  const rad = (angleDeg * Math.PI) / 180;
  const cosT = Math.cos(rad);
  const absCos = Math.abs(cosT);
  const absSin = Math.abs(Math.sin(rad));

  let worldMinY = Infinity;
  let worldMaxY = -Infinity;
  for (let i = 0; i < FLASK_CAVITY_SLICES.length; i++) {
    const s = FLASK_CAVITY_SLICES[i];
    const wy = FLASK_PIVOT_Y + (s.localY - FLASK_PIVOT_Y) * cosT;
    const halfSpan = s.halfW * absSin + s.height * 0.5 * absCos;
    if (wy - halfSpan < worldMinY) worldMinY = wy - halfSpan;
    if (wy + halfSpan > worldMaxY) worldMaxY = wy + halfSpan;
  }

  const targetArea = Math.min(
    FLASK_TOTAL_CAVITY_AREA,
    Math.max(0, computeUprightAreaBelowY(uprightSurfaceY))
  );
  if (targetArea <= 1) {
    return { surfaceY: worldMaxY, worldMinY, worldMaxY };
  }
  if (targetArea >= FLASK_TOTAL_CAVITY_AREA - 1) {
    return { surfaceY: worldMinY, worldMinY, worldMaxY };
  }

  let lo = worldMinY;
  let hi = worldMaxY;
  for (let iter = 0; iter < 14; iter++) {
    const mid = (lo + hi) * 0.5;
    let submerged = 0;
    for (let i = 0; i < FLASK_CAVITY_SLICES.length; i++) {
      const s = FLASK_CAVITY_SLICES[i];
      const wy = FLASK_PIVOT_Y + (s.localY - FLASK_PIVOT_Y) * cosT;
      const halfSpan = s.halfW * absSin + s.height * 0.5 * absCos;
      const bot = wy + halfSpan;
      const top = wy - halfSpan;
      if (bot <= mid) continue;
      if (top >= mid) {
        submerged += s.area;
      } else {
        submerged += s.area * ((bot - mid) / Math.max(0.0001, bot - top));
      }
    }
    if (submerged > targetArea) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return { surfaceY: (lo + hi) * 0.5, worldMinY, worldMaxY };
}

function parseRgbaString(rgba: string): [number, number, number, number] {
  const m = rgba.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (!m) return [14, 165, 233, 0.72];
  return [
    Number(m[1]),
    Number(m[2]),
    Number(m[3]),
    m[4] !== undefined ? Number(m[4]) : 1,
  ];
}

function lerpRgbaString(from: string, to: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const a = parseRgbaString(from);
  const b = parseRgbaString(to);
  const r = Math.round(a[0] + (b[0] - a[0]) * clamped);
  const g = Math.round(a[1] + (b[1] - a[1]) * clamped);
  const bl = Math.round(a[2] + (b[2] - a[2]) * clamped);
  const al = +(a[3] + (b[3] - a[3]) * clamped).toFixed(3);
  return `rgba(${r},${g},${bl},${al})`;
}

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

  // Track velocity-driven damped slosh wave (±8°) and rising air bubbles via rAF (only active when moving/inverted)
  const [physState, setPhysState] = useState({ sloshTilt: 0, wavePhase: 0, bubblePhase: 0 });
  const targetAngleRef = useRef(inversionTiltDeg);
  const prevAngleRef = useRef(inversionTiltDeg);
  const sloshAmpRef = useRef(0);
  const sloshPhaseRef = useRef(0);
  const bubblePhaseRef = useRef(0);
  const lastTsRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  targetAngleRef.current = inversionTiltDeg;

  useEffect(() => {
    const absAngle = Math.abs(inversionTiltDeg);
    const delta = Math.abs(inversionTiltDeg - prevAngleRef.current);

    if (delta > 0.15) {
      // Pump damped slosh oscillation proportionally to angular movement, capped cleanly at ±8°
      sloshAmpRef.current = Math.min(8, Math.max(sloshAmpRef.current, delta * 0.42 + 1.2));
    }

    const needsLoop = absAngle > 68 || sloshAmpRef.current > 0.15 || delta > 0.15;
    if (!needsLoop || rafRef.current !== null) {
      prevAngleRef.current = inversionTiltDeg;
      return;
    }

    lastTsRef.current = null;
    const step = (ts: number) => {
      if (lastTsRef.current === null) {
        lastTsRef.current = ts;
      }
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTsRef.current) / 1000));
      lastTsRef.current = ts;

      const curAngle = targetAngleRef.current;
      const angularDelta = curAngle - prevAngleRef.current;
      const omega = angularDelta / dt;
      prevAngleRef.current = curAngle;

      if (Math.abs(omega) > 10) {
        const kick = Math.min(8, Math.abs(omega) * 0.022);
        sloshAmpRef.current = Math.min(8, Math.max(sloshAmpRef.current, kick));
      } else {
        sloshAmpRef.current *= Math.exp(-4.0 * dt);
      }

      sloshPhaseRef.current += dt * 11.2;
      const isInverted = Math.abs(curAngle) > 70;
      if (isInverted) {
        bubblePhaseRef.current = (bubblePhaseRef.current + dt * 0.85) % 1;
      }

      const sloshTilt =
        sloshAmpRef.current > 0.08
          ? Math.max(-8, Math.min(8, Math.sin(sloshPhaseRef.current) * sloshAmpRef.current))
          : 0;

      setPhysState({
        sloshTilt,
        wavePhase: sloshPhaseRef.current,
        bubblePhase: bubblePhaseRef.current,
      });

      if (isInverted || sloshAmpRef.current > 0.12) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        sloshAmpRef.current = 0;
        setPhysState((prev) =>
          prev.sloshTilt === 0 ? prev : { ...prev, sloshTilt: 0 }
        );
      }
    };

    rafRef.current = requestAnimationFrame(step);
  }, [inversionTiltDeg]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  // Map volumeMl onto upright flask height (bulb: 110..209, etched mark: y = 58, neck top: y = 18)
  const markVol = capacityMl;
  const bulbMaxVol = capacityMl * 0.92;
  const markY = FLASK_MARK_Y;
  const neckTopY = FLASK_CAVITY_TOP_Y;
  const neckBottomY = 110;
  const bulbBottomY = FLASK_CAVITY_BOT_Y;

  let uprightLiquidTopY = bulbBottomY;
  if (volumeMl <= 0) {
    uprightLiquidTopY = bulbBottomY;
  } else if (volumeMl <= bulbMaxVol) {
    const frac = volumeMl / bulbMaxVol;
    uprightLiquidTopY = bulbBottomY - frac * (bulbBottomY - neckBottomY);
  } else {
    const neckSpanMl = markVol - bulbMaxVol;
    const mlPerPx = neckSpanMl / (neckBottomY - markY);
    uprightLiquidTopY = Math.max(neckTopY + 3, markY - (volumeMl - markVol) / mlPerPx);
  }

  // Solve gravity-aligned surface Y conserving 2D cavity cross-sectional area at any angle
  const { surfaceY, worldMinY, worldMaxY } = solveGravitySurfaceY(
    uprightLiquidTopY,
    inversionTiltDeg
  );

  // Subtle wavy surface driven by slosh energy; calms to authentic concave meniscus at 0°
  const sloshEnergy = Math.min(1, Math.abs(physState.sloshTilt) / 6);
  const waveAmp = 1.4 + sloshEnergy * 4.8;
  const wShift = Math.sin(physState.wavePhase) * waveAmp;
  const isNearUpright = Math.abs(inversionTiltDeg) < 12 && sloshEnergy < 0.08;

  // Oversized world-aligned liquid polygon so no corner ever reveals a gap inside the clipPath
  const liquidLeftX = FLASK_PIVOT_X - 135;
  const liquidRightX = FLASK_PIVOT_X + 135;
  const liquidBottomY = worldMaxY + 130;

  const liquidPathD = isNearUpright
    ? `M ${liquidLeftX},${surfaceY - 2} Q ${FLASK_PIVOT_X},${surfaceY + 4.5} ${liquidRightX},${surfaceY - 2} L ${liquidRightX},${liquidBottomY} L ${liquidLeftX},${liquidBottomY} Z`
    : `M ${liquidLeftX},${surfaceY} Q ${FLASK_PIVOT_X - 42},${surfaceY - wShift} ${FLASK_PIVOT_X},${surfaceY + wShift * 0.25} T ${liquidRightX},${surfaceY} L ${liquidRightX},${liquidBottomY} L ${liquidLeftX},${liquidBottomY} Z`;

  const surfaceRimD = isNearUpright
    ? `M ${FLASK_PIVOT_X - 48},${surfaceY - 1.5} Q ${FLASK_PIVOT_X},${surfaceY + 4.5} ${FLASK_PIVOT_X + 48},${surfaceY - 1.5}`
    : `M ${liquidLeftX},${surfaceY} Q ${FLASK_PIVOT_X - 42},${surfaceY - wShift} ${FLASK_PIVOT_X},${surfaceY + wShift * 0.25} T ${liquidRightX},${surfaceY}`;

  // Smooth homogenization gradient: stratified at 0/10 -> uniform azure blue at 10/10
  const mixProgress = Math.min(1, Math.max(0, (inversionsCount ?? 0) / 10));
  const useGradient = isStratified && mixProgress < 0.99;
  const gradTopColor = lerpRgbaString('rgba(224,242,254,0.34)', color.fillRgba, mixProgress);
  const gradMidColor = lerpRgbaString('rgba(56,189,248,0.56)', color.fillRgba, mixProgress);
  const gradBotColor = lerpRgbaString(color.deepRgba, color.fillRgba, mixProgress);

  // Rising air bubbles when inverted (|angle| > 70°): travel along flask local axis from stopper neck (y=24) up into bulb (y=178)
  const showBubbles = volumeMl > 0 && Math.abs(inversionTiltDeg) > 70;
  const bubbles = [
    { offset: 0, xAmp: 3.5, freq: 10, r: 3.2, alpha: 0.72 },
    { offset: 0.34, xAmp: -4.2, freq: 12, r: 2.4, alpha: 0.65 },
    { offset: 0.68, xAmp: 2.8, freq: 8.5, r: 3.9, alpha: 0.58 },
  ];

  const invFraction = `${inversionsCount ?? 0}/10`;

  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale})`}
      data-testid={testId}
      data-tilt-deg={Math.round(inversionTiltDeg)}
      style={{ touchAction: 'none', userSelect: 'none' }}
    >
      <defs>
        <clipPath id={`flask-cavity-${uid}`}>
          <path d={FLASK_CAVITY_PATH} />
        </clipPath>
        <linearGradient
          id={`flaskStrat-${uid}`}
          gradientUnits="userSpaceOnUse"
          x1={FLASK_PIVOT_X}
          y1={Math.max(worldMinY, surfaceY)}
          x2={FLASK_PIVOT_X}
          y2={worldMaxY}
        >
          <stop offset="0%" stopColor={gradTopColor} />
          <stop offset="46%" stopColor={gradMidColor} />
          <stop offset="100%" stopColor={gradBotColor} />
        </linearGradient>
        <linearGradient id={`flaskGlass-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(255,255,255,0.55)" />
          <stop offset="35%" stopColor="rgba(255,255,255,0.08)" />
          <stop offset="80%" stopColor="rgba(255,255,255,0.12)" />
          <stop offset="100%" stopColor="rgba(226,232,240,0.5)" />
        </linearGradient>
      </defs>

      {/* Bench shadow */}
      <ellipse cx={FLASK_PIVOT_X} cy="214" rx="46" ry="6" fill="rgba(15,23,42,0.13)" />

      {/* Rotating flask group driven smoothly by rAF */}
      <g transform={`rotate(${inversionTiltDeg}, ${FLASK_PIVOT_X}, ${FLASK_PIVOT_Y})`}>
        {/* Flask glass body */}
        <path
          d="M 46,16 L 74,16 L 72,22 L 72,102 C 72,120 110,142 110,176 C 110,199 93,212 60,212 C 27,212 10,199 10,176 C 10,142 48,120 48,102 L 48,22 Z"
          fill="rgba(248,250,252,0.74)"
          stroke="#64748B"
          strokeWidth="2.2"
        />

        {/* Gravity-aligned liquid clipped strictly inside the inner glass cavity (bulb + neck up to stopper base) */}
        <g clipPath={`url(#flask-cavity-${uid})`}>
          {volumeMl > 0 && (
            <g
              data-testid={`${testId}-liquid`}
              data-surface-y={Math.round(surfaceY)}
              transform={`rotate(${-inversionTiltDeg + physState.sloshTilt}, ${FLASK_PIVOT_X}, ${FLASK_PIVOT_Y})`}
            >
              <path
                d={liquidPathD}
                fill={useGradient ? `url(#flaskStrat-${uid})` : color.fillRgba}
              />
              {/* Crisp top surface meniscus / wavy rim */}
              <path
                d={surfaceRimD}
                fill="none"
                stroke={color.surfaceRgba}
                strokeWidth="3"
                strokeLinecap="round"
              />
              {/* Subtle translucent surface sheen ellipse when nearly upright */}
              {isNearUpright && (
                <ellipse
                  cx={FLASK_PIVOT_X}
                  cy={surfaceY + 1}
                  rx={surfaceY < 105 ? 11.5 : Math.min(FLASK_MAX_HALF_W, 34)}
                  ry="2.6"
                  fill={color.surfaceRgba}
                  opacity="0.55"
                />
              )}
            </g>
          )}

          {/* Rising translucent air bubbles traveling upward through the neck into the inverted bulb */}
          {showBubbles && (
            <g data-testid={`${testId}-bubbles`} pointerEvents="none">
              {bubbles.map((b, idx) => {
                const p = (physState.bubblePhase + b.offset) % 1;
                const by = 26 + p * 156;
                const maxWobble = by < 104 ? 4.5 : 18;
                const bx =
                  FLASK_PIVOT_X +
                  Math.sin(p * b.freq + idx * 1.9) *
                    Math.min(maxWobble, Math.abs(b.xAmp) * (by < 104 ? 1 : 2.6));
                const fade = p < 0.12 ? p / 0.12 : p > 0.85 ? (1 - p) / 0.15 : 1;
                return (
                  <g
                    key={idx}
                    transform={`translate(${bx}, ${by})`}
                    opacity={+(b.alpha * fade).toFixed(2)}
                  >
                    <circle
                      r={b.r}
                      fill="rgba(255,255,255,0.68)"
                      stroke="rgba(186,230,253,0.9)"
                      strokeWidth="0.9"
                    />
                    <circle
                      cx={-b.r * 0.32}
                      cy={-b.r * 0.32}
                      r={b.r * 0.28}
                      fill="#FFFFFF"
                    />
                  </g>
                );
              })}
            </g>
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
          d={FLASK_CAVITY_PATH}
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
        <circle cx={FLASK_PIVOT_X} cy="168" r="22" fill="rgba(255,255,255,0.62)" stroke="rgba(148,163,184,0.6)" strokeWidth="1" />
        <text
          x={FLASK_PIVOT_X}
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
          x={FLASK_PIVOT_X}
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
            x={FLASK_PIVOT_X}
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
            <ellipse cx={FLASK_PIVOT_X} cy="-6" rx="11" ry="6" fill="#E2E8F0" stroke="#475569" strokeWidth="1.5" />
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
            <ellipse cx={FLASK_PIVOT_X} cy="-22" rx="28" ry="4" fill="rgba(255,255,255,0.55)" stroke="#64748B" strokeWidth="1.2" />
          </g>
        )}
      </g>

      {/* Inversion progress pill */}
      {typeof inversionsCount === 'number' && inversionsCount > 0 && (
        <g transform="translate(60, -24)">
          <rect
            x="-34"
            y="-10"
            width="68"
            height="18"
            rx="9"
            fill={inversionsCount >= 10 ? '#059669' : '#0EA5E9'}
          />
          {isAr ? (
            <g pointerEvents="none">
              <text
                x="-12"
                y="2.5"
                textAnchor="middle"
                fontSize="8.8"
                fontWeight="800"
                fill="#FFFFFF"
                direction="ltr"
              >
                {invFraction}
              </text>
              <text
                x="14"
                y="2.5"
                textAnchor="middle"
                fontSize="9"
                fontWeight="800"
                fill="#FFFFFF"
                direction="rtl"
              >
                قلب
              </text>
            </g>
          ) : (
            <text
              x="0"
              y="2.5"
              textAnchor="middle"
              fontSize="9"
              fontWeight="800"
              fill="#FFFFFF"
              direction="ltr"
            >
              {`Mix ${invFraction}`}
            </text>
          )}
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
  const isDraggingEyeRef = useRef(false);
  const isAr = lang === 'ar';
  if (!visible) return null;

  const clampedDeg = Math.max(-15, Math.min(15, eyeAngleDeg));
  const color = computeCuSO4Color(molarity);
  // Parallax shifts the perceived calibration mark relative to the true liquid surface
  const parallaxMl = computeParallaxApparentOffsetMl(clampedDeg);
  const volumeDiffMl = currentVolumeMl - capacityMl;
  // Scale: 1 mL inside loupe = 9.5 SVG px for ultra-crisp fine drop control
  const pxPerMl = 9.5;
  const meniscusBottomY = cy - volumeDiffMl * pxPerMl;
  // Calibration line sits at cy, shifted visually by parallax angle
  const perceivedMarkY = cy - parallaxMl * pxPerMl;
  const eyeAligned = Math.abs(clampedDeg) <= 1.5;
  const isOnTarget = Math.abs(volumeDiffMl) <= 0.2 && eyeAligned;
  const isOvershot = volumeDiffMl > 0.35;

  // Integrated vertical Eye-Level track beside the zoom lens (+15° top -> 0° center -> -15° bottom)
  const trackX = cx + radius + 24;
  const trackTopY = cy - radius + 8;
  const trackBottomY = cy + radius - 8;
  const trackHeight = trackBottomY - trackTopY;
  const trackMidY = cy;
  const handleT = (15 - clampedDeg) / 30;
  const handleY = trackTopY + handleT * trackHeight;

  const updateAngleFromPointer = (e: React.PointerEvent<SVGGElement>) => {
    const svg = e.currentTarget.ownerSVGElement;
    if (!svg) return;
    const pt = getSvgPoint(svg, e.clientX, e.clientY);
    const t = Math.max(0, Math.min(1, (pt.y - trackTopY) / trackHeight));
    const rawDeg = 15 - t * 30;
    const nextDeg =
      mode === 'guided' && Math.abs(rawDeg) <= 1.5
        ? 0
        : Math.round(rawDeg * 2) / 2;
    onChangeEyeAngle(nextDeg);
  };

  const handleSliderPointerDown = (e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    isDraggingEyeRef.current = true;
    updateAngleFromPointer(e);
  };

  const handleSliderPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    if (!isDraggingEyeRef.current) return;
    e.stopPropagation();
    updateAngleFromPointer(e);
  };

  const handleSliderPointerUp = (e: React.PointerEvent<SVGGElement>) => {
    if (!isDraggingEyeRef.current) return;
    e.stopPropagation();
    isDraggingEyeRef.current = false;
  };

  const roundedDeg = Math.round(clampedDeg);
  const absFormatted = roundedDeg > 0 ? `+${roundedDeg}°` : `${roundedDeg}°`;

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

        {/* Eye-level alignment dashed guide in Training mode */}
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

      {/* Sight-line connector from draggable Eye handle to loupe center */}
      <line
        x1={trackX - 13}
        y1={handleY}
        x2={cx + radius - 2}
        y2={cy}
        stroke={eyeAligned ? '#10B981' : '#F59E0B'}
        strokeWidth="1.4"
        strokeDasharray="3 2.5"
        opacity="0.78"
        pointerEvents="none"
      />

      {/* Integrated Vertical Eye-Level Slider Track (+15° top / 0° center / -15° bottom) */}
      <g
        data-testid="meniscus-eye-slider-track"
        role="slider"
        aria-label={isAr ? 'زاوية مستوى العين' : 'Eye-Level Angle'}
        aria-valuemin={-15}
        aria-valuemax={15}
        aria-valuenow={roundedDeg}
        onPointerDown={handleSliderPointerDown}
        onPointerMove={handleSliderPointerMove}
        onPointerUp={handleSliderPointerUp}
        onPointerCancel={handleSliderPointerUp}
        style={{ cursor: 'ns-resize', touchAction: 'none', userSelect: 'none' }}
      >
        {/* Generous invisible thumb hit target along the entire vertical track */}
        <rect
          x={trackX - 20}
          y={trackTopY - 16}
          width={40}
          height={trackHeight + 32}
          rx={14}
          fill="transparent"
        />

        {/* Track pill backing */}
        <rect
          x={trackX - 4}
          y={trackTopY}
          width={8}
          height={trackHeight}
          rx={4}
          fill="#E2E8F0"
          stroke="#94A3B8"
          strokeWidth={1.1}
        />

        {/* Active offset fill from center 0° to handle */}
        <rect
          x={trackX - 2.5}
          y={Math.min(trackMidY, handleY)}
          width={5}
          height={Math.max(2, Math.abs(handleY - trackMidY))}
          rx={2.5}
          fill={eyeAligned ? '#10B981' : '#F59E0B'}
          pointerEvents="none"
        />

        {/* Top (+15°) & bottom (-15°) ticks + labels */}
        <line
          x1={trackX - 8}
          y1={trackTopY}
          x2={trackX + 8}
          y2={trackTopY}
          stroke="#64748B"
          strokeWidth={1.2}
          pointerEvents="none"
        />
        <text
          x={trackX}
          y={trackTopY - 15}
          textAnchor="middle"
          fontSize="8.2"
          fontWeight="800"
          fill="#475569"
          direction="ltr"
          pointerEvents="none"
        >
          +15°
        </text>

        <line
          x1={trackX - 8}
          y1={trackBottomY}
          x2={trackX + 8}
          y2={trackBottomY}
          stroke="#64748B"
          strokeWidth={1.2}
          pointerEvents="none"
        />
        <text
          x={trackX}
          y={trackBottomY + 21}
          textAnchor="middle"
          fontSize="8.2"
          fontWeight="800"
          fill="#475569"
          direction="ltr"
          pointerEvents="none"
        >
          -15°
        </text>

        {/* Center 0° reference tick (highlighted green in Training mode) */}
        <line
          x1={trackX - 11}
          y1={trackMidY}
          x2={trackX + 11}
          y2={trackMidY}
          stroke={mode === 'guided' || eyeAligned ? '#059669' : '#64748B'}
          strokeWidth={mode === 'guided' || eyeAligned ? 2.6 : 1.5}
          strokeLinecap="round"
          pointerEvents="none"
        />
        <text
          x={trackX + 14}
          y={trackMidY + 3}
          textAnchor="start"
          fontSize="7.4"
          fontWeight="900"
          fill={mode === 'guided' || eyeAligned ? '#059669' : '#64748B'}
          direction="ltr"
          pointerEvents="none"
        >
          0°
        </text>

        {/* Prominent draggable Eye handle */}
        <g
          data-testid="meniscus-eye-slider-handle"
          transform={`translate(${trackX}, ${handleY})`}
        >
          {/* Generous mobile thumb hit circle */}
          <circle cx={0} cy={0} r={20} fill="transparent" />
          {/* Drop shadow */}
          <circle cx={0} cy={1.5} r={12.5} fill="#0F172A" opacity={0.18} />
          {/* Outer knob */}
          <circle
            cx={0}
            cy={0}
            r={12}
            fill="#FFFFFF"
            stroke={eyeAligned ? '#059669' : '#D97706'}
            strokeWidth={2.4}
          />
          {/* Crisp vector eye icon */}
          <path
            d="M -7.5 0 Q 0 -6.2 7.5 0 Q 0 6.2 -7.5 0 Z"
            fill={eyeAligned ? '#ECFDF5' : '#FEF3C7'}
            stroke={eyeAligned ? '#047857' : '#B45309'}
            strokeWidth={1.2}
          />
          <circle
            cx={0}
            cy={0}
            r={2.8}
            fill={eyeAligned ? '#059669' : '#D97706'}
          />
          <circle cx={-0.8} cy={-0.8} r={0.9} fill="#FFFFFF" />
        </g>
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
            ? `عدسة 3.5× · ${absFormatted}`
            : `3.5× Loupe · ${absFormatted}`}
      </text>

      {/* Localized Parallax angle status pill directly below loupe */}
      <rect
        x={cx - 63}
        y={cy + radius + 5}
        width="126"
        height="19"
        rx="9.5"
        fill={eyeAligned ? '#DCFCE7' : '#FEF3C7'}
        stroke={eyeAligned ? '#10B981' : '#F59E0B'}
        strokeWidth="1.2"
      />
      {isAr ? (
        <g pointerEvents="none">
          <text
            x={cx - 34}
            y={cy + radius + 17.5}
            textAnchor="middle"
            fontSize="8.2"
            fontWeight="800"
            fill={eyeAligned ? '#065F46' : '#92400E'}
            direction="ltr"
          >
            {eyeAligned
              ? '(0°)'
              : roundedDeg > 0
                ? `(+${roundedDeg}°)`
                : `(${roundedDeg}°)`}
          </text>
          <text
            x={cx + 22}
            y={cy + radius + 17.5}
            textAnchor="middle"
            fontSize="8.4"
            fontWeight="800"
            fill={eyeAligned ? '#065F46' : '#92400E'}
            direction="rtl"
          >
            {eyeAligned
              ? 'مستوى العين'
              : roundedDeg > 0
                ? 'من الأعلى'
                : 'من الأسفل'}
          </text>
        </g>
      ) : (
        <text
          x={cx}
          y={cy + radius + 17.5}
          textAnchor="middle"
          fontSize="8.4"
          fontWeight="800"
          fill={eyeAligned ? '#065F46' : '#92400E'}
          direction="ltr"
          pointerEvents="none"
        >
          {eyeAligned
            ? 'Eye-Level (0°)'
            : roundedDeg > 0
              ? `Above (+${roundedDeg}°)`
              : `Below (${roundedDeg}°)`}
        </text>
      )}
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
  /** Optional worked calculation review shown after submission (e.g. for wrong Exam answers) */
  workedCalculations?: React.ReactNode;
}

export const ChemPostLabAutopsy: React.FC<ChemPostLabAutopsyProps> = ({
  evaluation,
  mode,
  lang,
  comparisonCards,
  flawlessTitle,
  flawlessDescription,
  hintsUsedCount = 0,
  workedCalculations,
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
                {isAr ? renderChemBidi(card.labelAr, true) : card.labelEn}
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
                <ChemText className="font-lab-mono text-slate-800">
                  {card.targetFormatted}
                </ChemText>
              </span>
              <span className="text-slate-500">
                {isAr ? 'الفعلي:' : 'Actual:'}{' '}
                <span
                  dir="ltr"
                  data-testid={card.actualTestId}
                  className={`inline-block [unicode-bidi:isolate] font-lab-mono font-extrabold ${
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

      {workedCalculations && (
        <div data-testid="autopsy-worked-calculations" className="space-y-2">
          {workedCalculations}
        </div>
      )}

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
              {isAr ? 'جسر الواقع المخبري' : 'Laboratory Reality Bridge'}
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
                  ? renderChemBidi('انظر بمستوى العين (0°) لقاع السطح المقعر وتوقف عن الصب عند ملامسته الخط.', true)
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
                  ? renderChemBidi('صفّر القارب وأغلق أبواب الهواء؛ CuSO₄·5H₂O نقي غير متميّع ذو كتلة مولية عالية (249.68).', true)
                  : 'Tare the boat and shut draft doors; CuSO₄·5H₂O offers high purity & molar mass (249.68).'}
              </p>
            </div>
          </div>

          {/* Interactive Hotspot Detail Panel */}
          <div className="rounded-xl border border-sky-200 bg-white p-3 text-xs font-semibold text-slate-700 leading-relaxed">
            {activeHotspot === 'meniscus' ? (
              <p>
                {isAr
                  ? renderChemBidi('التقعّر الزجاجي في المحاليل المائية ينشأ عن التلاصق الشعري بين الماء والسيليكا. أي انحراف زاوي عن مستوى العين (0°) يولّد خطأ اختلاف المنظر، وفي الدورق 100 mL يكون خطأ المليمتر الواحد أعلى بـ 2.5 مرة منه في 250 mL.', true)
                  : 'Aqueous concave menisci arise from capillary adhesion to borosilicate glass. Viewing above (+15°) or below (-15°) shifts the perceived graduation line (Parallax Error), impacting a 100 mL flask 2.5× more strongly than 250 mL.'}
              </p>
            ) : (
              <p>
                {isAr
                  ? renderChemBidi('شروط المادة القياسية الأولية: نقاوة عالية ومعلومة، ثبات في الهواء دون تميّع، وكتلة مولية كبيرة (249.68 g/mol) لتقليل الخطأ النسبي في الميزان التحليلي (±0.1 mg). يجب أيضاً شطف البيكر والقمع مرتين لنقل كل جزيء مذاب.', true)
                  : 'Primary Standard criteria require high known purity, non-hygroscopic air stability, and high molar mass (249.68 g/mol) to minimize relative balance uncertainty (±0.1 mg), paired with 2× quantitative beaker/funnel rinsing.'}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

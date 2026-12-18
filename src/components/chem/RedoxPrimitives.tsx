import React, { useEffect, useId, useRef, useState } from 'react';
import { Award, CheckCircle2, Lock, Sparkles, XCircle } from 'lucide-react';
import type { Language } from '../../types/lab';
import type { LabRunMode } from '../../types/labDiagnostics';
import { getSvgPoint } from './chemEngine';
import {
  REDOX_QC_TOLERANCE_PCT,
  computeBuretteParallaxOffsetMl,
  getObservedBuretteReadingMl,
  getStopcockMode,
  type BuretteLiquidType,
  type RedoxEvaluationResult,
  type RedoxFlaskOpticalState,
} from './redoxEngine';

/* -------------------------------------------------------------------------- */
/* 1. TactileBuretteSVG                                                       */
/* -------------------------------------------------------------------------- */

export interface TactileBuretteSVGProps {
  x: number;
  y: number;
  scale?: number;
  readingMl: number; // 0.00 top .. 50.00 bottom
  liquidType: BuretteLiquidType;
  hasBubble: boolean;
  funnelOnBurette: boolean;
  stopcockAngleDeg: number; // 0 closed .. 90 full stream
  onChangeStopcockAngle: (deg: number) => void;
  pouringIntoTip?: boolean;
  dropPhase?: number; // 0..1 continuous animation phase from rAF
  lang: Language;
  highlightFunnel?: boolean;
  highlightStopcock?: boolean;
  testId?: string;
}

export const TactileBuretteSVG: React.FC<TactileBuretteSVGProps> = ({
  x,
  y,
  scale = 1,
  readingMl,
  liquidType,
  hasBubble,
  funnelOnBurette,
  stopcockAngleDeg,
  onChangeStopcockAngle,
  pouringIntoTip = false,
  dropPhase = 0,
  lang,
  highlightFunnel = false,
  highlightStopcock = false,
  testId = 'tactile-burette-svg',
}) => {
  const uid = useId().replace(/:/g, '');
  const isAr = lang === 'ar';
  const valveGroupRef = useRef<SVGGElement | null>(null);
  const draggingRef = useRef(false);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const startAngleRef = useRef(0);
  const movedRef = useRef(false);

  // Burette glass tube geometry (local coordinates)
  // Scale: 0.00 mL at y = 26, 50.00 mL at y = 236 (4.2 px per mL)
  const tubeTopY = 20;
  const zeroY = 26;
  const fiftyY = 236;
  const spanPx = fiftyY - zeroY;
  const clampedReading = Math.max(0, Math.min(50, readingMl));
  const meniscusY = zeroY + (clampedReading / 50) * spanPx;
  const fillBottomY = 262;
  const liquidVisible = clampedReading < 49.95;

  const isPurple = liquidType === 'opaque-purple';
  const liquidFill = isPurple ? '#581C87' : 'rgba(186, 230, 253, 0.72)';
  const liquidRim = isPurple ? '#3B0764' : '#0284C7';
  const flowMode = getStopcockMode(stopcockAngleDeg);

  const handleValvePointerDown = (e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const svg = e.currentTarget.ownerSVGElement;
    const pt = getSvgPoint(svg, e.clientX, e.clientY, {
      pointerType: e.pointerType,
    });
    draggingRef.current = true;
    movedRef.current = false;
    startPosRef.current = pt;
    startAngleRef.current = stopcockAngleDeg;
  };

  const handleValvePointerMove = (e: React.PointerEvent<SVGGElement>) => {
    if (!draggingRef.current || !startPosRef.current) return;
    e.stopPropagation();
    const svg = e.currentTarget.ownerSVGElement;
    const pt = getSvgPoint(svg, e.clientX, e.clientY, {
      pointerType: e.pointerType,
    });
    const dx = pt.x - startPosRef.current.x;
    const dy = pt.y - startPosRef.current.y;
    if (Math.hypot(dx, dy) > 4) {
      movedRef.current = true;
    }
    // Dragging handle rightward OR downward smoothly rotates stopcock 0° → 90°
    const deltaAngle = (dx + dy * 0.65) * 2.1;
    const nextAngle = Math.max(0, Math.min(90, startAngleRef.current + deltaAngle));
    onChangeStopcockAngle(nextAngle);
  };

  const handleValvePointerUp = (e: React.PointerEvent<SVGGElement>) => {
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    // Quick tap closes the valve instantly (realistic lab reflex)
    if (draggingRef.current && !movedRef.current && stopcockAngleDeg > 10) {
      onChangeStopcockAngle(0);
    }
    draggingRef.current = false;
    startPosRef.current = null;
  };

  // Graduated ticks every 5 mL major, 1 mL minor
  const ticks: React.ReactNode[] = [];
  for (let ml = 0; ml <= 50; ml += 2) {
    const ty = zeroY + (ml / 50) * spanPx;
    const isMajor = ml % 10 === 0;
    ticks.push(
      <g key={ml}>
        <line
          x1={isMajor ? 18 : 22}
          y1={ty}
          x2={30}
          y2={ty}
          stroke={isMajor ? '#0F172A' : '#475569'}
          strokeWidth={isMajor ? 1.3 : 0.7}
        />
        {isMajor && (
          <text
            x={15}
            y={ty + 3}
            textAnchor="end"
            fontSize="7.2"
            fontWeight="800"
            fill="#0F172A"
            direction="ltr"
          >
            {ml}
          </text>
        )}
      </g>
    );
  }

  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale})`}
      data-testid={testId}
      style={{ touchAction: 'none', userSelect: 'none' }}
    >
      <defs>
        <clipPath id={`burette-tube-${uid}`}>
          <rect x="20" y={tubeTopY} width="12" height={fillBottomY - tubeTopY} rx="1.5" />
        </clipPath>
        <linearGradient id={`burette-glass-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(255,255,255,0.65)" />
          <stop offset="40%" stopColor="rgba(255,255,255,0.1)" />
          <stop offset="100%" stopColor="rgba(203,213,225,0.45)" />
        </linearGradient>
      </defs>

      {/* Retort stand rod & clamp */}
      <rect x="-24" y="-8" width="5.5" height="398" rx="2.5" fill="#475569" />
      <rect x="-24" y="114" width="46" height="8" rx="3" fill="#64748B" />
      <rect x="16" y="109" width="20" height="18" rx="4" fill="#334155" stroke="#94A3B8" strokeWidth="1" />
      <rect x="-66" y="382" width="118" height="12" rx="4" fill="#334155" />

      {/* Glass tube outer shell */}
      <rect
        x="19"
        y={tubeTopY}
        width="14"
        height="242"
        rx="2"
        fill="rgba(248,250,252,0.82)"
        stroke="#475569"
        strokeWidth="1.6"
      />

      {/* Burette tip below stopcock */}
      <path
        d="M 22,276 L 30,276 L 27.6,312 L 24.4,312 Z"
        fill="rgba(248,250,252,0.86)"
        stroke="#475569"
        strokeWidth="1.4"
      />

      {/* Liquid column clipped inside burette */}
      <g clipPath={`url(#burette-tube-${uid})`}>
        {liquidVisible && (
          <>
            <rect
              x="20"
              y={meniscusY}
              width="12"
              height={fillBottomY - meniscusY}
              fill={liquidFill}
            />
            {isPurple ? (
              // Opaque purple KMnO4: flat dark top edge (bottom meniscus invisible)
              <line
                x1="20"
                y1={meniscusY}
                x2="32"
                y2={meniscusY}
                stroke={liquidRim}
                strokeWidth="2.4"
              />
            ) : (
              // Clear Na2S2O3: distinct curved concave meniscus
              <path
                d={`M 20,${meniscusY - 3.2} Q 26,${meniscusY + 2.6} 32,${meniscusY - 3.2}`}
                fill="none"
                stroke={liquidRim}
                strokeWidth="2"
              />
            )}
          </>
        )}
        {pouringIntoTip && (
          <rect
            x="23"
            y={tubeTopY}
            width="6"
            height={Math.max(8, meniscusY - tubeTopY)}
            fill={liquidFill}
            opacity="0.7"
          />
        )}
      </g>

      {/* Liquid inside tip below stopcock */}
      {liquidVisible && (
        <path
          d="M 23,276 L 29,276 L 27.1,308 L 24.9,308 Z"
          fill={liquidFill}
        />
      )}

      {/* Trapped air bubble in burette tip (must be bled into waste beaker!) */}
      {hasBubble && (
        <g data-testid={`${testId}-bubble`}>
          <ellipse
            cx="26"
            cy="294"
            rx="2.3"
            ry="5.5"
            fill="#FFFFFF"
            stroke="#94A3B8"
            strokeWidth="0.9"
          />
          <line
            x1="31"
            y1="294"
            x2="43"
            y2="294"
            stroke="#E11D48"
            strokeWidth="1"
            strokeDasharray="2 1.5"
          />
          <text
            x="45"
            y="296.5"
            fontSize="6.8"
            fontWeight="800"
            fill="#BE123C"
            direction={isAr ? 'rtl' : 'ltr'}
          >
            {isAr ? 'فقاعة' : 'Air'}
          </text>
        </g>
      )}

      {/* Glass glare + graduation ticks */}
      <rect
        x="20"
        y={tubeTopY}
        width="12"
        height="242"
        fill={`url(#burette-glass-${uid})`}
        pointerEvents="none"
      />
      <g pointerEvents="none">{ticks}</g>

      {/* Removable top transfer funnel */}
      {funnelOnBurette && (
        <g data-testid={`${testId}-funnel`}>
          <path
            d="M 8,-8 L 44,-8 L 29,14 L 28,25 L 24,25 L 23,14 Z"
            fill={highlightFunnel ? 'rgba(186,230,253,0.72)' : 'rgba(241,245,249,0.78)'}
            stroke={highlightFunnel ? '#0284C7' : '#475569'}
            strokeWidth={highlightFunnel ? 2 : 1.4}
          />
          <ellipse
            cx="26"
            cy="-8"
            rx="18"
            ry="3.2"
            fill="rgba(255,255,255,0.6)"
            stroke={highlightFunnel ? '#0284C7' : '#64748B'}
            strokeWidth="1.2"
          />
        </g>
      )}

      {/* Falling drop / continuous stream below burette tip */}
      {flowMode !== 'closed' && liquidVisible && (
        <g pointerEvents="none" data-testid={`${testId}-stream`}>
          {flowMode === 'dropwise' ? (
            <circle
              cx="26"
              cy={315 + dropPhase * 52}
              r="3.2"
              fill={isPurple ? '#6B21A8' : '#38BDF8'}
            />
          ) : (
            <line
              x1="26"
              y1="312"
              x2="26"
              y2="370"
              stroke={isPurple ? '#6B21A8' : '#38BDF8'}
              strokeWidth="2.8"
              strokeLinecap="round"
              opacity="0.88"
            />
          )}
        </g>
      )}

      {/* Stopcock body */}
      <rect x="14" y="261" width="24" height="15" rx="4" fill="#CBD5E1" stroke="#334155" strokeWidth="1.5" />

      {/* Tactile draggable stopcock valve lever (0° closed .. 90° open stream) */}
      <g
        ref={valveGroupRef}
        data-testid={`${testId}-stopcock`}
        role="slider"
        aria-label={isAr ? 'صنبور السحاحة' : 'Burette Stopcock'}
        aria-valuemin={0}
        aria-valuemax={90}
        aria-valuenow={Math.round(stopcockAngleDeg)}
        transform={`translate(26, 268.5)`}
        onPointerDown={handleValvePointerDown}
        onPointerMove={handleValvePointerMove}
        onPointerUp={handleValvePointerUp}
        onPointerCancel={handleValvePointerUp}
        style={{ cursor: 'grab', touchAction: 'none', userSelect: 'none' }}
      >
        {/* Generous thumb hitbox r >= 22 */}
        <circle cx={0} cy={0} r={24} fill="transparent" />
        {highlightStopcock && (
          <circle
            cx={0}
            cy={0}
            r={18}
            fill="none"
            stroke="#0EA5E9"
            strokeWidth="1.8"
            strokeDasharray="3 2.5"
          />
        )}
        <g transform={`rotate(${stopcockAngleDeg})`}>
          <rect
            x="-17"
            y="-4.5"
            width="34"
            height="9"
            rx="4.5"
            fill={
              flowMode === 'closed'
                ? '#475569'
                : flowMode === 'dropwise'
                  ? '#0284C7'
                  : '#E11D48'
            }
            stroke="#0F172A"
            strokeWidth="1.3"
          />
          <circle cx="0" cy="0" r="5.5" fill="#F8FAFC" stroke="#0F172A" strokeWidth="1.4" />
        </g>
        {/* Status badge next to stopcock */}
        <g transform="translate(38, 0)" pointerEvents="none">
          <rect
            x="-18"
            y="-8"
            width="44"
            height="16"
            rx="8"
            fill={
              flowMode === 'closed'
                ? '#F1F5F9'
                : flowMode === 'dropwise'
                  ? '#E0F2FE'
                  : '#FFE4E6'
            }
            stroke={
              flowMode === 'closed'
                ? '#94A3B8'
                : flowMode === 'dropwise'
                  ? '#0284C7'
                  : '#E11D48'
            }
            strokeWidth="1"
          />
          <text
            x="4"
            y="2.8"
            textAnchor="middle"
            fontSize="6.8"
            fontWeight="800"
            fill={
              flowMode === 'closed'
                ? '#334155'
                : flowMode === 'dropwise'
                  ? '#0369A1'
                  : '#BE123C'
            }
            direction={isAr ? 'rtl' : 'ltr'}
          >
            {flowMode === 'closed'
              ? isAr
                ? 'مغلق'
                : 'Closed'
              : flowMode === 'dropwise'
                ? isAr
                  ? 'نقطي'
                  : 'Drop'
                : isAr
                  ? 'سيل'
                  : 'Stream'}
          </text>
        </g>
      </g>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. BuretteMeniscusLoupeSVG (Integrated Vertical Eye-Level Slider)           */
/* -------------------------------------------------------------------------- */

export interface BuretteMeniscusLoupeSVGProps {
  cx: number;
  cy: number;
  radius?: number;
  trueReadingMl: number;
  liquidType: BuretteLiquidType;
  eyeAngleDeg: number; // +15 top .. 0 level .. -15 bottom
  onChangeEyeAngle: (deg: number) => void;
  mode: LabRunMode;
  lang: Language;
  visible?: boolean;
  testId?: string;
}

export const BuretteMeniscusLoupeSVG: React.FC<BuretteMeniscusLoupeSVGProps> = ({
  cx,
  cy,
  radius = 46,
  trueReadingMl,
  liquidType,
  eyeAngleDeg,
  onChangeEyeAngle,
  mode,
  lang,
  visible = true,
  testId = 'burette-loupe-overlay',
}) => {
  const uid = useId().replace(/:/g, '');
  const isAr = lang === 'ar';
  const draggingRef = useRef(false);

  if (!visible) return null;

  const isPurple = liquidType === 'opaque-purple';
  const trackX = cx + radius + 22;
  const trackTopY = cy - radius + 6;
  const trackBottomY = cy + radius - 6;
  const trackHeight = trackBottomY - trackTopY;
  const trackMidY = cy;

  const clampedDeg = Math.max(-15, Math.min(15, eyeAngleDeg));
  const roundedDeg = Math.round(clampedDeg);
  const eyeAligned = Math.abs(clampedDeg) <= 1.5;
  const handleY = trackTopY + ((15 - clampedDeg) / 30) * trackHeight;

  const observedMl = getObservedBuretteReadingMl(trueReadingMl, clampedDeg);
  const parallaxOffsetMl = computeBuretteParallaxOffsetMl(clampedDeg);

  // Visual shift inside the lens: 0.1 mL = 22 px inside 3.5x magnified lens
  const pxPerMl = 54;
  const trueSurfaceY = cy;
  const shiftedTickCenterY = trueSurfaceY - parallaxOffsetMl * pxPerMl;

  const updateAngleFromPointer = (e: React.PointerEvent<SVGGElement>) => {
    const svg = e.currentTarget.ownerSVGElement;
    const pt = getSvgPoint(svg, e.clientX, e.clientY, {
      pointerType: e.pointerType,
    });
    const frac = Math.max(0, Math.min(1, (pt.y - trackTopY) / Math.max(1, trackHeight)));
    const rawDeg = 15 - frac * 30;
    if (mode === 'guided' && Math.abs(rawDeg) <= 1.5) {
      onChangeEyeAngle(0);
    } else {
      onChangeEyeAngle(Math.round(rawDeg * 2) / 2);
    }
  };

  // Magnified 0.1 mL graduation marks around trueReadingMl
  const startTick = Math.floor((trueReadingMl - 0.8) * 10);
  const endTick = Math.ceil((trueReadingMl + 0.8) * 10);
  const tickNodes: React.ReactNode[] = [];
  for (let t = startTick; t <= endTick; t++) {
    const ml = t / 10;
    if (ml < 0 || ml > 50) continue;
    const yTick = shiftedTickCenterY + (ml - trueReadingMl) * pxPerMl;
    const isWhole = t % 10 === 0;
    const isHalf = t % 5 === 0 && !isWhole;
    tickNodes.push(
      <g key={t}>
        <line
          x1={cx - 28}
          y1={yTick}
          x2={cx + (isWhole ? 14 : isHalf ? 6 : -4)}
          y2={yTick}
          stroke="#0F172A"
          strokeWidth={isWhole ? 2 : isHalf ? 1.4 : 0.9}
        />
        {(isWhole || isHalf) && (
          <text
            x={cx + 18}
            y={yTick + 3}
            fontSize="7.4"
            fontWeight="800"
            fill="#0F172A"
            direction="ltr"
          >
            {ml.toFixed(1)}
          </text>
        )}
      </g>
    );
  }

  return (
    <g
      data-testid={testId}
      style={{ touchAction: 'none', userSelect: 'none' }}
    >
      <defs>
        <clipPath id={`bloupe-clip-${uid}`}>
          <circle cx={cx} cy={cy} r={radius - 1.5} />
        </clipPath>
      </defs>

      {/* Lens backing & rim */}
      <circle cx={cx} cy={cy + 3} r={radius + 2} fill="rgba(15,23,42,0.14)" />
      <circle
        cx={cx}
        cy={cy}
        r={radius}
        fill="#FFFFFF"
        stroke={eyeAligned ? '#059669' : '#0284C7'}
        strokeWidth="3"
      />

      <g clipPath={`url(#bloupe-clip-${uid})`}>
        {/* Zoomed burette glass walls */}
        <rect
          x={cx - 28}
          y={cy - radius}
          width="56"
          height={radius * 2}
          fill="#F8FAFC"
          stroke="#94A3B8"
          strokeWidth="1.8"
        />

        {isPurple ? (
          // Opaque dark-purple KMnO4 column: top edge aligned, bottom meniscus hidden
          <>
            <rect
              x={cx - 27}
              y={trueSurfaceY}
              width="54"
              height={radius + 4}
              fill="#581C87"
            />
            <line
              x1={cx - 27}
              y1={trueSurfaceY}
              x2={cx + 27}
              y2={trueSurfaceY}
              stroke="#3B0764"
              strokeWidth="2.8"
            />
          </>
        ) : (
          // Clear Na2S2O3 solution: translucent concave meniscus (read bottom curve)
          <>
            <path
              d={`M ${cx - 27},${trueSurfaceY - 12} Q ${cx},${trueSurfaceY + 12} ${cx + 27},${trueSurfaceY - 12} L ${cx + 27},${cy + radius + 4} L ${cx - 27},${cy + radius + 4} Z`}
              fill="rgba(186,230,253,0.72)"
            />
            <path
              d={`M ${cx - 27},${trueSurfaceY - 12} Q ${cx},${trueSurfaceY + 12} ${cx + 27},${trueSurfaceY - 12}`}
              fill="none"
              stroke="#0369A1"
              strokeWidth="2.8"
            />
          </>
        )}

        {/* Magnified ticks shifted by parallax eye angle */}
        <g pointerEvents="none">{tickNodes}</g>

        {/* Horizontal eye-level guide line */}
        {mode === 'guided' && (
          <line
            x1={cx - radius}
            y1={cy}
            x2={cx + radius}
            y2={cy}
            stroke={eyeAligned ? '#10B981' : '#F59E0B'}
            strokeWidth="1.3"
            strokeDasharray="3 2.5"
          />
        )}
      </g>

      {/* Sight-line connector from draggable eye handle */}
      <line
        x1={trackX - 11}
        y1={handleY}
        x2={cx + radius - 1}
        y2={cy}
        stroke={eyeAligned ? '#10B981' : '#F59E0B'}
        strokeWidth="1.2"
        strokeDasharray="3 2"
        opacity="0.78"
        pointerEvents="none"
      />

      {/* Integrated Vertical Eye-Level Slider Track (+15° / 0° / -15°) */}
      <g
        data-testid="burette-eye-slider-track"
        role="slider"
        aria-label={isAr ? 'زاوية مستوى العين للسحاحة' : 'Burette Eye-Level Angle'}
        aria-valuemin={-15}
        aria-valuemax={15}
        aria-valuenow={roundedDeg}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          draggingRef.current = true;
          updateAngleFromPointer(e);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          e.stopPropagation();
          updateAngleFromPointer(e);
        }}
        onPointerUp={(e) => {
          if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
          draggingRef.current = false;
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
        style={{ cursor: 'ns-resize', touchAction: 'none', userSelect: 'none' }}
      >
        <rect
          x={trackX - 20}
          y={trackTopY - 16}
          width={40}
          height={trackHeight + 32}
          rx={14}
          fill="transparent"
        />
        <rect
          x={trackX - 3.5}
          y={trackTopY}
          width={7}
          height={trackHeight}
          rx={3.5}
          fill="#E2E8F0"
          stroke="#94A3B8"
          strokeWidth={1}
        />
        <rect
          x={trackX - 2.2}
          y={Math.min(trackMidY, handleY)}
          width={4.4}
          height={Math.max(2, Math.abs(handleY - trackMidY))}
          rx={2.2}
          fill={eyeAligned ? '#10B981' : '#F59E0B'}
          pointerEvents="none"
        />
        <text x={trackX} y={trackTopY - 14} textAnchor="middle" fontSize="7.4" fontWeight="800" fill="#475569" direction="ltr" pointerEvents="none">
          +15°
        </text>
        <text x={trackX} y={trackBottomY + 20} textAnchor="middle" fontSize="7.4" fontWeight="800" fill="#475569" direction="ltr" pointerEvents="none">
          -15°
        </text>
        <line
          x1={trackX - 9}
          y1={trackMidY}
          x2={trackX + 9}
          y2={trackMidY}
          stroke={mode === 'guided' || eyeAligned ? '#059669' : '#64748B'}
          strokeWidth={mode === 'guided' || eyeAligned ? 2.4 : 1.4}
          strokeLinecap="round"
          pointerEvents="none"
        />
        <g transform={`translate(${trackX}, ${handleY})`}>
          <circle cx={0} cy={0} r={20} fill="transparent" />
          <circle cx={0} cy={1} r={11} fill="#0F172A" opacity={0.16} />
          <circle
            cx={0}
            cy={0}
            r={10.5}
            fill="#FFFFFF"
            stroke={eyeAligned ? '#059669' : '#D97706'}
            strokeWidth={2.2}
          />
          <path
            d="M -6.5 0 Q 0 -5.2 6.5 0 Q 0 5.2 -6.5 0 Z"
            fill={eyeAligned ? '#ECFDF5' : '#FEF3C7'}
            stroke={eyeAligned ? '#047857' : '#B45309'}
            strokeWidth={1.1}
          />
          <circle cx={0} cy={0} r={2.3} fill={eyeAligned ? '#059669' : '#D97706'} />
        </g>
      </g>

      {/* Top digital reading pill */}
      <rect x={cx - 48} y={cy - radius - 21} width="96" height="17" rx="8.5" fill="#0F172A" />
      <text
        x={cx}
        y={cy - radius - 9.5}
        textAnchor="middle"
        fontSize="8.2"
        fontWeight="800"
        fill="#E0F2FE"
        direction="ltr"
      >
        {observedMl.toFixed(2)} mL
      </text>

      {/* Subtle analytical rule badge directly below reading */}
      <text
        x={cx}
        y={cy - radius - 26}
        textAnchor="middle"
        fontSize="6.7"
        fontWeight="800"
        fill={isPurple ? '#6B21A8' : '#0369A1'}
        direction={isAr ? 'rtl' : 'ltr'}
      >
        {isPurple
          ? isAr
            ? 'اقرأ الحافة العليا'
            : 'Read TOP edge'
          : isAr
            ? 'اقرأ قاع التقعّر'
            : 'Read BOTTOM curve'}
      </text>

      {/* Symmetric status pill directly under lens (zero bidi flipping) */}
      <rect
        x={cx - 56}
        y={cy + radius + 5}
        width="112"
        height="17"
        rx="8.5"
        fill={eyeAligned ? '#DCFCE7' : '#FEF3C7'}
        stroke={eyeAligned ? '#10B981' : '#F59E0B'}
        strokeWidth="1.1"
      />
      {isAr ? (
        <g pointerEvents="none">
          <text
            x={cx - 31}
            y={cy + radius + 16.5}
            textAnchor="middle"
            fontSize="7.6"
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
            x={cx + 20}
            y={cy + radius + 16.5}
            textAnchor="middle"
            fontSize="7.8"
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
          y={cy + radius + 16.5}
          textAnchor="middle"
          fontSize="7.8"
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
/* 3. RedoxFlaskSVG (250 mL Erlenmeyer with swirl slosh, steam & ppt)         */
/* -------------------------------------------------------------------------- */

export interface RedoxFlaskSVGProps {
  x: number;
  y: number;
  scale?: number;
  optical: RedoxFlaskOpticalState;
  tempC: number;
  swirlEnergy: number; // 0..1
  labelText: string;
  lang: Language;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerMove?: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerUp?: (e: React.PointerEvent<SVGGElement>) => void;
  highlight?: boolean;
  testId?: string;
}

export const RedoxFlaskSVG: React.FC<RedoxFlaskSVGProps> = ({
  x,
  y,
  scale = 1,
  optical,
  tempC,
  swirlEnergy,
  labelText,
  lang,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  highlight = false,
  testId = 'redox-flask-svg',
}) => {
  const uid = useId().replace(/:/g, '');
  const isAr = lang === 'ar';
  const [phase, setPhase] = useState(0);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  const needsAnim = swirlEnergy > 0.05 || tempC >= 55 || optical.hasCl2Bubbles;
  useEffect(() => {
    if (!needsAnim) return;
    lastTsRef.current = null;
    const step = (ts: number) => {
      if (lastTsRef.current === null) lastTsRef.current = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTsRef.current) / 1000));
      lastTsRef.current = ts;
      setPhase((p) => p + dt * 5.2);
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [needsAnim]);

  const waveAmp = 1 + swirlEnergy * 6.5;
  const wShift = Math.sin(phase * 1.9) * waveAmp;
  const surfaceY = 66;
  const bodyPath =
    'M 38,8 L 62,8 L 60,14 L 60,36 L 94,96 Q 98,104 88,106 L 12,106 Q 2,104 6,96 L 40,36 L 40,14 Z';
  const cavityPath =
    'M 41,14 L 59,14 L 59,36 L 91,96 Q 94,102 86,104 L 14,104 Q 6,102 9,96 L 41,36 Z';

  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale})`}
      data-testid={testId}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      style={{ cursor: 'grab', touchAction: 'none', userSelect: 'none' }}
    >
      <defs>
        <clipPath id={`rf-cav-${uid}`}>
          <path d={cavityPath} />
        </clipPath>
        <linearGradient id={`rf-gl-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(255,255,255,0.52)" />
          <stop offset="42%" stopColor="rgba(255,255,255,0.06)" />
          <stop offset="100%" stopColor="rgba(226,232,240,0.45)" />
        </linearGradient>
      </defs>

      {/* Contact shadow */}
      <ellipse cx="50" cy="110" rx="38" ry="5" fill="rgba(15,23,42,0.14)" />

      {/* Warm steam ripples when heated >= 55 °C */}
      {tempC >= 55 && (
        <g pointerEvents="none" opacity="0.62">
          {[0, 1, 2].map((i) => {
            const sp = (phase * 0.3 + i * 0.33) % 1;
            const sy = 4 - sp * 28;
            const sx = 42 + i * 8 + Math.sin(phase + i * 2) * 3.5;
            return (
              <path
                key={i}
                d={`M ${sx},${sy} Q ${sx - 3},${sy - 5} ${sx + 2},${sy - 10}`}
                fill="none"
                stroke="#94A3B8"
                strokeWidth="1.5"
                strokeLinecap="round"
                opacity={1 - sp}
              />
            );
          })}
        </g>
      )}

      {/* Flask outer body */}
      <path
        d={bodyPath}
        fill="rgba(248,250,252,0.75)"
        stroke={highlight ? '#0EA5E9' : '#475569'}
        strokeWidth={highlight ? 2.6 : 1.9}
      />

      {/* Clipped liquid & reaction physics */}
      <g clipPath={`url(#rf-cav-${uid})`}>
        <path
          d={`M 0,${surfaceY} Q 25,${surfaceY - wShift} 50,${surfaceY + wShift * 0.3} T 100,${surfaceY} L 100,110 L 0,110 Z`}
          fill={optical.fillColor}
        />
        <path
          d={`M 0,${surfaceY} Q 25,${surfaceY - wShift} 50,${surfaceY + wShift * 0.3} T 100,${surfaceY}`}
          fill="none"
          stroke={optical.surfaceColor}
          strokeWidth="2.2"
        />

        {/* Transient swirling purple bloom before equivalence */}
        {optical.bloomOpacity > 0.05 && (
          <ellipse
            cx={50 + Math.sin(phase * 2.2) * (6 + swirlEnergy * 10)}
            cy={surfaceY + 12}
            rx={10 + swirlEnergy * 12}
            ry={7}
            fill="#9333EA"
            opacity={optical.bloomOpacity * 0.8}
          />
        )}

        {/* Murky brown MnO2 sediment when H2SO4 is skipped */}
        {optical.hasMno2Precipitate && (
          <g data-testid={`${testId}-mno2`}>
            <ellipse cx="50" cy="100" rx="34" ry="5.5" fill="#451A03" opacity="0.88" />
            <circle cx="32" cy="94" r="3" fill="#78350F" />
            <circle cx="48" cy="91" r="4" fill="#451A03" />
            <circle cx="66" cy="95" r="3.4" fill="#78350F" />
            <circle cx="40" cy="84" r="2.2" fill="#92400E" opacity="0.8" />
            <circle cx="58" cy="86" r="2.5" fill="#92400E" opacity="0.8" />
          </g>
        )}

        {/* Pale greenish Cl2 micro-bubbles when wrong acid HCl is used */}
        {optical.hasCl2Bubbles && (
          <g data-testid={`${testId}-cl2`}>
            {[0, 1, 2, 3].map((i) => {
              const bp = (phase * 0.45 + i * 0.25) % 1;
              return (
                <circle
                  key={i}
                  cx={32 + i * 11 + Math.sin(phase * 2 + i) * 3}
                  cy={98 - bp * 32}
                  r="2.2"
                  fill="#A3E635"
                  opacity={0.75 * (1 - bp * 0.4)}
                />
              );
            })}
          </g>
        )}
      </g>

      {/* Glass specular glare */}
      <path d={cavityPath} fill={`url(#rf-gl-${uid})`} pointerEvents="none" />

      {/* Flask label */}
      <rect x="23" y="81" width="54" height="15" rx="4" fill="rgba(255,255,255,0.82)" pointerEvents="none" />
      <text
        x="50"
        y="91"
        textAnchor="middle"
        fontSize="7.4"
        fontWeight="800"
        fill="#0F172A"
        direction="ltr"
        pointerEvents="none"
      >
        {labelText}
      </text>

      {/* Live optical status caption beneath flask */}
      <text
        x="50"
        y="122"
        textAnchor="middle"
        fontSize="7.2"
        fontWeight="800"
        fill="#334155"
        direction={isAr ? 'rtl' : 'ltr'}
        pointerEvents="none"
      >
        {optical.label[lang]}
      </text>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. CompactHotplateSVG                                                      */
/* -------------------------------------------------------------------------- */

export interface CompactHotplateSVGProps {
  x: number;
  y: number;
  heating: boolean;
  tempC: number;
  lang: Language;
  highlight?: boolean;
  testId?: string;
}

export const CompactHotplateSVG: React.FC<CompactHotplateSVGProps> = ({
  x,
  y,
  heating,
  tempC,
  lang,
  highlight = false,
  testId = 'compact-hotplate-svg',
}) => {
  const isAr = lang === 'ar';
  return (
    <g transform={`translate(${x}, ${y})`} data-testid={testId}>
      <rect x="0" y="12" width="110" height="30" rx="6" fill="#E2E8F0" stroke={highlight ? '#F59E0B' : '#475569'} strokeWidth={highlight ? 2.2 : 1.5} />
      <ellipse
        cx="55"
        cy="12"
        rx="46"
        ry="7.5"
        fill={heating ? '#FCA5A5' : '#CBD5E1'}
        stroke={heating ? '#DC2626' : '#64748B'}
        strokeWidth="1.6"
      />
      {heating && (
        <ellipse cx="55" cy="12" rx="34" ry="4.8" fill="none" stroke="#EF4444" strokeWidth="2" opacity="0.85" />
      )}
      <rect x="14" y="21" width="46" height="14" rx="3" fill="#0F172A" />
      <text
        x="37"
        y="31"
        textAnchor="middle"
        fontSize="8.5"
        fontWeight="900"
        fill={heating ? '#FBBF24' : '#94A3B8'}
        direction="ltr"
      >
        {heating ? `${Math.round(tempC)} °C` : 'OFF'}
      </text>
      <circle cx="80" cy="28" r="6" fill={heating ? '#DC2626' : '#64748B'} stroke="#0F172A" strokeWidth="1" />
      <text
        x="55"
        y="53"
        textAnchor="middle"
        fontSize="7.4"
        fontWeight="800"
        fill={heating ? '#B91C1C' : '#475569'}
        direction={isAr ? 'rtl' : 'ltr'}
      >
        {isAr ? (heating ? 'تسخين نشط' : 'سخّان') : heating ? 'Heating' : 'Hotplate'}
      </text>
    </g>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. RedoxRealityBridgeCard (Scene 4 ONLY, locked until submit in Exam Mode) */
/* -------------------------------------------------------------------------- */

export interface RedoxRealityBridgeCardProps {
  lang: Language;
  mode: LabRunMode;
  submitted: boolean;
}

export const RedoxRealityBridgeCard: React.FC<RedoxRealityBridgeCardProps> = ({
  lang,
  mode,
  submitted,
}) => {
  const isAr = lang === 'ar';
  const isLocked = mode === 'realistic' && !submitted;
  const [img1Ok, setImg1Ok] = useState(true);
  const [img2Ok, setImg2Ok] = useState(true);
  const [activeSpot, setActiveSpot] = useState<0 | 1 | 2>(0);

  const spots = [
    {
      title: {
        ar: 'نقطة التكافؤ الوردية مقابل راسب MnO₂',
        en: 'Pale Pink Endpoint vs Brown MnO₂',
      },
      body: {
        ar: 'في وسط حامضي قوي (H₂SO₄) يُختزل MnO₄⁻ إلى Mn²⁺ عديم اللون فتظهر وردية باهتة ثابتة عند التكافؤ. غياب الحمض يُرسب MnO₂ البني ويعيق الرؤية، بينما HCl يُؤكسَد إلى Cl₂ فيضخم الحجم (+8.5%).',
        en: 'In strong H₂SO₄, MnO₄⁻ reduces cleanly to colorless Mn²⁺ so one excess drop gives faint persistent pink. Without acid, brown MnO₂ precipitates; with HCl, Cl⁻ oxidizes to Cl₂ (+8.5% error).',
      },
    },
    {
      title: {
        ar: 'حافة التقعّر العليا مقابل السفلى',
        en: 'Top vs Bottom Meniscus Reading',
      },
      body: {
        ar: 'لمحاليل KMnO₄ البنفسجية المعتمة يصعب رؤية قاع التقعّر، لذلك تُقرأ الحافة العليا للسائل على مستوى العين (0°). أما المحاليل الشفافة مثل Na₂S₂O₃ فيُقرأ قاع المنحنى المقعر.',
        en: 'For opaque dark-purple KMnO₄, the bottom curve is invisible—align eye level (0°) to the top edge. For clear titrants like Na₂S₂O₃, read the bottom of the concave meniscus.',
      },
    },
    {
      title: {
        ar: 'تأخير كاشف النشاء حتى الأصفر القشّي',
        en: 'Delaying Starch Until Pale Straw Yellow',
      },
      body: {
        ar: 'في المعايرة اليودية يجب إضافة النشاء 1% فقط بعد تحوّل المحلول من البني الداكن إلى الأصفر القشّي الباهت؛ الإضافة المبكرة تكوّن معقداً عكوساً بطيئاً يسبب خطأً موجباً (+4.5%).',
        en: 'In iodometry, add 1% starch only after the brown solution fades to pale straw yellow. Premature addition traps iodine inside an irreversible starch complex (+4.5% overshoot).',
      },
    },
  ];

  return (
    <section
      data-testid="redox-reality-bridge"
      className="relative rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3 overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
          <h3 className="text-sm font-extrabold text-slate-900">
            {isAr ? 'جسر الواقع المخبري (Reality Bridge)' : 'Laboratory Reality Bridge'}
          </h3>
        </div>
        {isLocked && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 px-2.5 py-0.5 text-[11px] font-extrabold">
            <Lock className="w-3 h-3" aria-hidden="true" />
            <span>{isAr ? 'يُفتح بعد التسليم' : 'Locked until submit'}</span>
          </span>
        )}
      </div>

      <div className={isLocked ? 'blur-sm pointer-events-none select-none opacity-60 space-y-3' : 'space-y-3'}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Card 1: KMnO4 Pink vs Overshot Violet vs Brown MnO2 */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
            {img1Ok ? (
              <img
                src="/images/atlas/kmno4-pink-vs-mno2-brown.webp"
                alt={isAr ? 'مقارنة نقطة نهاية البرمنغنات مع راسب أكسيد المنغنيز' : 'Permanganate pink endpoint vs overshot violet vs brown MnO2'}
                className="w-full h-36 object-cover"
                onError={() => setImg1Ok(false)}
              />
            ) : (
              <svg viewBox="0 0 260 110" className="w-full h-32 bg-slate-100" aria-hidden="true">
                <g transform="translate(18, 12)">
                  <path d="M22,6 L34,6 L34,26 L52,72 Q54,78 46,80 L10,80 Q2,78 4,72 L22,26 Z" fill="#FBCFE8" stroke="#475569" strokeWidth="1.5" />
                  <text x="28" y="92" textAnchor="middle" fontSize="8" fontWeight="800" fill="#065F46">{isAr ? 'وردي باهت ✓' : 'Faint Pink ✓'}</text>
                </g>
                <g transform="translate(102, 12)">
                  <path d="M22,6 L34,6 L34,26 L52,72 Q54,78 46,80 L10,80 Q2,78 4,72 L22,26 Z" fill="#6B21A8" stroke="#475569" strokeWidth="1.5" />
                  <text x="28" y="92" textAnchor="middle" fontSize="8" fontWeight="800" fill="#7E22CE">{isAr ? 'تجاوز بنفسجي' : 'Overshot'}</text>
                </g>
                <g transform="translate(186, 12)">
                  <path d="M22,6 L34,6 L34,26 L52,72 Q54,78 46,80 L10,80 Q2,78 4,72 L22,26 Z" fill="#78350F" stroke="#475569" strokeWidth="1.5" />
                  <ellipse cx="28" cy="74" rx="18" ry="4" fill="#451A03" />
                  <text x="28" y="92" textAnchor="middle" fontSize="8" fontWeight="800" fill="#9A3412" direction="ltr">MnO₂ ppt</text>
                </g>
              </svg>
            )}
          </div>

          {/* Card 2: Iodometry Brown -> Straw -> Indigo -> Colorless */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
            {img2Ok ? (
              <img
                src="/images/atlas/iodometry-straw-blue-clear.webp"
                alt={isAr ? 'تدرج ألوان المعايرة اليودية' : 'Iodometry straw yellow, starch indigo, and colorless endpoint'}
                className="w-full h-36 object-cover"
                onError={() => setImg2Ok(false)}
              />
            ) : (
              <svg viewBox="0 0 260 110" className="w-full h-32 bg-slate-100" aria-hidden="true">
                {[
                  { x: 12, fill: '#7C2D12', label: isAr ? 'بني I₂' : 'Brown I₂' },
                  { x: 74, fill: '#FEF08A', label: isAr ? 'قشّي' : 'Straw' },
                  { x: 136, fill: '#1E1B4B', label: isAr ? 'نيلي' : 'Indigo' },
                  { x: 198, fill: '#F8FAFC', label: isAr ? 'شفاف ✓' : 'Clear ✓' },
                ].map((c) => (
                  <g key={c.x} transform={`translate(${c.x}, 14)`}>
                    <rect x="6" y="8" width="38" height="62" rx="8" fill={c.fill} stroke="#475569" strokeWidth="1.5" />
                    <text x="25" y="86" textAnchor="middle" fontSize="8" fontWeight="800" fill="#0F172A">
                      {c.label}
                    </text>
                  </g>
                ))}
              </svg>
            )}
          </div>
        </div>

        {/* Interactive Hotspot Selector */}
        <div className="flex flex-wrap gap-1.5">
          {spots.map((s, idx) => (
            <button
              key={s.title.en}
              type="button"
              onClick={() => setActiveSpot(idx as 0 | 1 | 2)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border cursor-pointer ${
                activeSpot === idx
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {idx + 1}. {s.title[lang]}
            </button>
          ))}
        </div>
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-950 font-semibold leading-relaxed">
          {isAr
            ? spots[activeSpot].body.ar
                .split(
                  /(H₂SO₄|MnO₄⁻|Mn²⁺|MnO₂|HCl|Cl₂|KMnO₄|Na₂S₂O₃|I₂|±1\.5%|\+8\.5%|\+4\.5%|0°|1%)/g
                )
                .map((part, idx) =>
                  /^(H₂SO₄|MnO₄⁻|Mn²⁺|MnO₂|HCl|Cl₂|KMnO₄|Na₂S₂O₃|I₂|±1\.5%|\+8\.5%|\+4\.5%|0°|1%)$/.test(
                    part
                  ) ? (
                    <span
                      key={idx}
                      dir="ltr"
                      className="inline-block [unicode-bidi:isolate]"
                    >
                      {part}
                    </span>
                  ) : (
                    <React.Fragment key={idx}>{part}</React.Fragment>
                  )
                )
            : spots[activeSpot].body.en}
        </div>
      </div>
    </section>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. RedoxPostLabAutopsy                                                     */
/* -------------------------------------------------------------------------- */

export const RedoxPostLabAutopsy: React.FC<{
  result: RedoxEvaluationResult;
  lang: Language;
}> = ({ result, lang }) => {
  const isAr = lang === 'ar';
  return (
    <section
      data-testid="redox-post-lab-autopsy"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {result.passed ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden="true" />
          ) : (
            <XCircle className="w-5 h-5 text-rose-600 shrink-0" aria-hidden="true" />
          )}
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              {result.passed
                ? isAr
                  ? 'اجتياز ضبط الجودة (±1.5%)'
                  : 'QC Passed (±1.5%)'
                : isAr
                  ? 'تقرير الأخطاء التحليلية'
                  : 'Analytical QC Autopsy'}
            </h3>
          </div>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 text-white px-3 py-1 font-lab-mono text-sm font-black" dir="ltr">
          <Award className="w-4 h-4 text-amber-400" aria-hidden="true" />
          <span>{result.score}/100</span>
        </div>
      </div>

      {/* Summary metric row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
        {[
          {
            label: '[KMnO₄]',
            trueVal: `${result.trueKmno4M.toFixed(4)} M`,
            studentVal: result.studentKmno4M !== null ? `${result.studentKmno4M.toFixed(4)} M` : '—',
            err: result.errKmno4Pct,
          },
          {
            label: '[Fe²⁺]',
            trueVal: `${result.trueFe2M.toFixed(4)} M`,
            studentVal: result.studentFe2M !== null ? `${result.studentFe2M.toFixed(4)} M` : '—',
            err: result.errFe2Pct,
          },
          {
            label: '[I₂]',
            trueVal: `${result.trueI2M.toFixed(4)} M`,
            studentVal: result.studentI2M !== null ? `${result.studentI2M.toFixed(4)} M` : '—',
            err: result.errI2Pct,
          },
        ].map((row) => {
          const ok = row.err !== null && Math.abs(row.err) <= REDOX_QC_TOLERANCE_PCT;
          return (
            <div
              key={row.label}
              className={`rounded-xl border px-3 py-2 ${
                ok ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50'
              }`}
            >
              <div className="flex items-center justify-between font-extrabold text-slate-900">
                <span dir="ltr" className="inline-block [unicode-bidi:isolate]">{row.label}</span>
                <span dir="ltr" className={`font-lab-mono text-[11px] ${ok ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {row.err !== null ? `${row.err > 0 ? '+' : ''}${row.err.toFixed(2)}%` : '—'}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-slate-600 font-lab-mono" dir="ltr">
                <span>{row.studentVal}</span>
                <span>({row.trueVal})</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Findings list */}
      {result.findings.length > 0 && (
        <ul className="space-y-1.5">
          {result.findings.map((f) => (
            <li
              key={f.id}
              className={`rounded-xl border px-3 py-2 text-xs ${
                f.severity === 'critical'
                  ? 'border-rose-200 bg-rose-50 text-rose-950'
                  : f.severity === 'major'
                    ? 'border-amber-200 bg-amber-50 text-amber-950'
                    : 'border-slate-200 bg-slate-50 text-slate-800'
              }`}
            >
              <div className="font-extrabold flex items-center justify-between gap-2">
                <span>{f.title[lang]}</span>
                <span dir="ltr" className="font-lab-mono text-[10.5px]">-{f.penaltyPct}%</span>
              </div>
              <p className="mt-0.5 text-[11px] opacity-90">{f.detail[lang]}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

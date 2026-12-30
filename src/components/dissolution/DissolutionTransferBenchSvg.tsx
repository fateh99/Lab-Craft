import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  DISSOLUTION_MAX_VOLUME_ML,
  DISSOLUTION_TARGET_VOLUME_ML,
  isBathTempInSpec,
  isMediaVolumeInSpec,
} from '../../engine/dissolutionEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';

interface DissolutionTransferBenchSvgProps {
  mediaVolumeMl: number;
  bathTempC: number;
  degasProgress: number;
  degassed: boolean;
  isExamMode: boolean;
  onTransferStep: (dtSec: number) => void;
}

interface Point {
  x: number;
  y: number;
}

const FLASK_REST: Point = { x: 48, y: 152 };

function clientToSvg(svg: SVGSVGElement, clientX: number, clientY: number): Point {
  const ctm = svg.getScreenCTM();
  if (!ctm) return { x: 180, y: 112 };
  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const transformed = pt.matrixTransform(ctm.inverse());
  return { x: transformed.x, y: transformed.y };
}

function isOverVesselRim(p: Point): boolean {
  return p.x >= 104 && p.x <= 290 && p.y >= 6 && p.y <= 130;
}

/**
 * Tactile Step 5 transfer bench: drag the degassed 1000 mL buffer flask over the USP
 * thermostated dissolution vessel rim and hold to tilt & pour up to 900 mL.
 */
export function DissolutionTransferBenchSvg({
  mediaVolumeMl,
  bathTempC,
  degasProgress,
  degassed,
  isExamMode,
  onTransferStep,
}: DissolutionTransferBenchSvgProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const svgRef = useRef<SVGSVGElement>(null);
  const volRef = useRef(mediaVolumeMl);
  volRef.current = mediaVolumeMl;

  const [dragging, setDragging] = useState(false);
  const [flaskPos, setFlaskPos] = useState<Point>(FLASK_REST);
  const [pouring, setPouring] = useState(false);

  const dragRef = useRef<{
    pointerId: number;
    el: Element | null;
    offsetX: number;
    offsetY: number;
    isTouch: boolean;
  } | null>(null);
  const pourTimerRef = useRef<number | null>(null);

  const stopPour = useCallback(() => {
    if (pourTimerRef.current !== null) {
      window.clearInterval(pourTimerRef.current);
      pourTimerRef.current = null;
    }
    setPouring(false);
    labAudio.stopPourLoop();
  }, []);

  useEffect(() => () => stopPour(), [stopPour]);

  const fillRatio = Math.max(0, Math.min(1, mediaVolumeMl / DISSOLUTION_MAX_VOLUME_ML));
  const liquidTopY = 178 - fillRatio * 124; // 1000 mL -> y=54, 900 mL -> y=66.4
  const tempReady = isBathTempInSpec(bathTempC);
  const volReady = isMediaVolumeInSpec(mediaVolumeMl);
  const flaskRemainingRatio = Math.max(0.08, 1 - fillRatio * 0.9);
  const bubbleOpacity = degassed ? 0 : Math.max(0.08, (1 - degasProgress / 100) * 0.8);
  const tilted = dragging && isOverVesselRim(flaskPos);

  const handleDown = (e: React.PointerEvent<SVGGElement>) => {
    if (dragRef.current || !svgRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    const p = clientToSvg(svgRef.current, e.clientX, e.clientY);
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      el: e.currentTarget,
      offsetX: p.x - flaskPos.x,
      offsetY: p.y - flaskPos.y,
      isTouch: e.pointerType === 'touch',
    };
    setDragging(true);
  };

  const handleMove = (e: React.PointerEvent<SVGGElement>) => {
    const meta = dragRef.current;
    if (!meta || meta.pointerId !== e.pointerId || !svgRef.current) return;
    const p = clientToSvg(svgRef.current, e.clientX, e.clientY);
    const next: Point = {
      x: Math.max(24, Math.min(310, p.x - meta.offsetX)),
      y: Math.max(22, Math.min(184, p.y - meta.offsetY + (meta.isTouch ? -30 : 0))),
    };
    setFlaskPos(next);

    if (isOverVesselRim(next) && volRef.current < DISSOLUTION_TARGET_VOLUME_ML) {
      if (!pourTimerRef.current) {
        setPouring(true);
        labAudio.startPourLoop(fillRatio);
        onTransferStep(0.08);
        pourTimerRef.current = window.setInterval(() => {
          if (volRef.current >= DISSOLUTION_TARGET_VOLUME_ML) {
            stopPour();
            labAudio.playThermalBeep();
            return;
          }
          onTransferStep(0.065);
        }, 65);
      }
    } else if (pourTimerRef.current) {
      stopPour();
    }
  };

  const handleUp = (e: React.PointerEvent<SVGGElement>) => {
    const meta = dragRef.current;
    if (!meta || meta.pointerId !== e.pointerId) return;
    if (meta.el) safeReleasePointerCapture(meta.el, e.pointerId);
    dragRef.current = null;
    stopPour();
    setDragging(false);
    setFlaskPos(FLASK_REST);
  };

  return (
    <div dir="ltr" className="w-full h-full flex items-center justify-center select-none">
      <svg
        ref={svgRef}
        direction="ltr"
        style={{ direction: 'ltr', touchAction: 'none' }}
        viewBox="0 10 356 212"
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full max-h-[250px] overflow-visible"
        role="img"
        aria-label="Drag degassed phosphate buffer flask to pour 900 mL into USP dissolution bath"
      >
        <defs>
          <clipPath id="transferVesselClip">
            <path d="M 164 48 L 272 48 L 272 146 A 54 38 0 0 1 164 146 Z" />
          </clipPath>
          <linearGradient id="transferBathGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F0F9FF" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#7DD3FC" stopOpacity="0.82" />
          </linearGradient>
          <linearGradient id="transferMediaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#0284C7" stopOpacity="0.68" />
          </linearGradient>
        </defs>

        {/* Bench shelf under flask */}
        <rect x="10" y="196" width="76" height="8" rx="4" fill="#CBD5E1" />
        <text x="48" y="216" textAnchor="middle" fill="#475569" fontSize="8" fontWeight="800">
          {volReady
            ? isAr
              ? '900 mL ✓'
              : '900 mL ✓'
            : isAr
              ? 'اسحب للسكب'
              : 'Drag to Pour'}
        </text>

        {/* USP Water Bath Base Platform */}
        <rect x="96" y="198" width="248" height="12" rx="6" fill="#1E293B" stroke="#0F172A" strokeWidth="1.1" />
        {/* READY / HEAT LED */}
        <circle cx="294" cy="204" r="2.6" fill={tempReady ? '#10B981' : '#F59E0B'} />
        <text
          x="301"
          y="206.6"
          fill={tempReady ? '#6EE7B7' : '#FCD34D'}
          fontSize="6"
          fontFamily="JetBrains Mono, monospace"
          fontWeight="800"
        >
          {tempReady ? 'READY' : 'HEAT'}
        </text>
        <text
          x="108"
          y="206.6"
          fill={tempReady ? '#6EE7B7' : '#FCD34D'}
          fontSize="6"
          fontFamily="JetBrains Mono, monospace"
          fontWeight="800"
        >
          {bathTempC.toFixed(1)} °C
        </text>

        {/* Acrylic Thermostated Tank */}
        <rect
          x="100"
          y="72"
          width="240"
          height="127"
          rx="14"
          fill="url(#transferBathGrad)"
          stroke="#64748B"
          strokeWidth="1.9"
        />
        {/* Bottom heater coil */}
        <path
          d="M 118 189 Q 134 183 150 189 T 182 189 T 214 189 T 246 189 T 278 189 T 310 189 T 326 189"
          fill="none"
          stroke={tempReady ? '#F97316' : '#64748B'}
          strokeWidth="3.2"
          strokeLinecap="round"
        />

        {/* Training rim target highlight while dragging */}
        {!isExamMode && dragging && !volReady && (
          <ellipse
            cx="218"
            cy="44"
            rx="56"
            ry="10"
            fill="none"
            stroke="#10B981"
            strokeWidth="2.2"
            strokeDasharray="5 3"
          />
        )}

        {/* Vessel Liquid */}
        <g clipPath="url(#transferVesselClip)">
          {mediaVolumeMl > 0 && (
            <>
              <rect x="162" y={liquidTopY} width="112" height={192 - liquidTopY} fill="url(#transferMediaGrad)" />
              <ellipse cx="218" cy={liquidTopY} rx="53" ry="4" fill="#E0F2FE" opacity="0.92" />
              {bubbleOpacity > 0.05 &&
                [
                  [188, 152], [212, 134], [240, 146], [224, 162],
                ].map(([bx, by], i) =>
                  by > liquidTopY + 4 ? (
                    <circle key={i} cx={bx} cy={by} r="2.2" fill="#FFFFFF" opacity={bubbleOpacity} />
                  ) : null
                )}
            </>
          )}
        </g>

        {/* Vessel Rim & Walls */}
        <rect x="152" y="40" width="132" height="8" rx="4" fill="#E2E8F0" stroke="#64748B" strokeWidth="1.5" />
        <path
          d="M 164 48 L 164 146 A 54 38 0 0 0 272 146 L 272 48"
          fill="none"
          stroke="#475569"
          strokeWidth="2.2"
        />

        {/* Emerald 900 mL Calibration Ring */}
        <path
          d="M 165 66.4 Q 218 70.5 271 66.4"
          fill="none"
          stroke={volReady ? '#059669' : '#10B981'}
          strokeWidth={volReady ? '2.6' : '1.7'}
          strokeDasharray={volReady ? undefined : '4 2.5'}
        />
        {[
          { ml: 1000, y: 54 },
          { ml: 900, y: 66.4 },
          { ml: 700, y: 91.2 },
          { ml: 500, y: 116 },
        ].map(({ ml, y }) => {
          const isTarget = ml === DISSOLUTION_TARGET_VOLUME_ML;
          return (
            <g key={ml}>
              <line x1={isTarget ? 255 : 262} y1={y} x2="271" y2={y} stroke={isTarget ? '#059669' : '#475569'} strokeWidth={isTarget ? 2.2 : 1.2} />
              <text
                x="278"
                y={y + 3}
                fill={isTarget ? '#059669' : '#334155'}
                fontSize={isTarget ? '9.2' : '8'}
                fontFamily="JetBrains Mono, monospace"
                fontWeight={isTarget ? '800' : '600'}
              >
                {ml} mL
              </text>
            </g>
          );
        })}

        {/* Clamped Stainless Temperature Probe */}
        <rect x="116" y="60" width="20" height="14" rx="3" fill="#475569" stroke="#1E293B" strokeWidth="1" />
        <rect x="123" y="74" width="5.5" height="84" rx="2.5" fill="#94A3B8" stroke="#334155" strokeWidth="0.7" />
        <rect x="122" y="154" width="7.5" height="9" rx="3.5" fill={tempReady ? '#10B981' : '#0EA5E9'} />

        {/* Live Animated Curved Pour Stream */}
        {pouring && mediaVolumeMl < DISSOLUTION_TARGET_VOLUME_ML && (
          <g className="pointer-events-none">
            <path
              d={`M ${flaskPos.x + 28} ${flaskPos.y + 4} Q ${flaskPos.x + 56} ${flaskPos.y + 12} ${218} ${Math.max(54, liquidTopY)}`}
              fill="none"
              stroke="#38BDF8"
              strokeWidth="6.5"
              strokeLinecap="round"
              opacity="0.88"
            />
            <path
              d={`M ${flaskPos.x + 28} ${flaskPos.y + 4} Q ${flaskPos.x + 56} ${flaskPos.y + 12} ${218} ${Math.max(54, liquidTopY)}`}
              fill="none"
              stroke="#E0F2FE"
              strokeWidth="2.1"
              strokeLinecap="round"
              opacity="0.88"
            />
          </g>
        )}

        {/* Draggable 1000 mL Degassed Buffer Flask */}
        <g
          data-testid="diss-transfer-900-btn"
          transform={`translate(${flaskPos.x}, ${flaskPos.y}) rotate(${tilted ? 52 : 0})`}
          style={{ cursor: dragging ? 'grabbing' : 'grab' }}
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
          onPointerCancel={handleUp}
          onLostPointerCapture={handleUp}
        >
          {/* Wide touch target */}
          <rect x="-28" y="-36" width="56" height="78" fill="transparent" />
          {/* Flask neck */}
          <rect x="-7" y="-30" width="14" height="22" rx="2" fill="#F8FAFC" stroke="#475569" strokeWidth="1.5" />
          <rect x="-10" y="-33" width="20" height="5" rx="2.5" fill="#0EA5E9" />
          {/* Erlenmeyer body */}
          <path
            d="M -7 -8 L -24 32 Q -26 40 -18 40 L 18 40 Q 26 40 24 32 L 7 -8 Z"
            fill="#F8FAFC"
            stroke="#475569"
            strokeWidth="1.6"
          />
          {/* Buffer liquid inside flask */}
          <path
            d={`M ${-7 - flaskRemainingRatio * 15} ${38 - flaskRemainingRatio * 40} L -21 33 Q -22 38 -17 38 L 17 38 Q 22 38 21 33 L ${7 + flaskRemainingRatio * 15} ${38 - flaskRemainingRatio * 40} Z`}
            fill="#38BDF8"
            opacity="0.62"
          />
          <text
            x="0"
            y="26"
            textAnchor="middle"
            fill="#0C4A6E"
            fontSize="7"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="800"
          >
            pH 5.8
          </text>
        </g>
      </svg>
    </div>
  );
}

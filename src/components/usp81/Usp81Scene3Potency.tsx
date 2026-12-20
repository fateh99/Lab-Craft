import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import {
  CheckCircle2,
  Maximize2,
  Minus,
  Plus,
  RotateCw,
  Ruler,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  LinearRegressionResult,
  USP81_PLATE_RADIUS_MM,
  USP81_WELL_DIAMETER_MM,
  USP81_WELL_SPECS,
  Usp81State,
  Usp81VerdictChoice,
  Usp81WellId,
  computeSemiLogRegression,
  getUsp81Profile,
  getUsp81WellSpec,
  isReadyToSubmitUsp81,
} from '../../engine/usp81Engine';
import { useI18n } from '../../i18n/I18nContext';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { labAudio } from '../../utils/audio';
import { Point2D, clientToSvgPoint } from '../../utils/kineticPointer';

export interface Usp81Scene3PotencyProps {
  state: Usp81State;
  onLogZoneMm: (wellId: Usp81WellId, mm: number) => void;
  onSelectPotency: (pct: number) => void;
  onSelectVerdict: (verdict: Usp81VerdictChoice) => void;
  onSubmitVerdict: () => void;
}

interface RulerPose {
  x: number;
  y: number;
  angleDeg: number;
}

type RulerDrag =
  | { kind: 'move'; grabOffsetX: number; grabOffsetY: number }
  | { kind: 'rotate' };

const RULER_MAX_MM = 42;

/**
 * Interactive Dark-Field Incubated Agar Well Plate + Translucent Draggable & Rotatable Millimeter Ruler.
 * - Zero auto-fill: student measures S1, S2, S3, and U zone diameters directly.
 * - Live 2x optical magnifier loupe appears ONLY while actively dragging/rotating so all 4 halos stay unobstructed at rest.
 */
function InteractiveWellPlateWithRuler({
  state,
  isAr,
  zoomed,
  ruler,
  onChangeRuler,
  onOpenZoom,
}: {
  state: Usp81State;
  isAr: boolean;
  zoomed: boolean;
  ruler: RulerPose;
  onChangeRuler: (next: RulerPose) => void;
  onOpenZoom?: () => void;
}) {
  const profile = getUsp81Profile(state.mode);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<RulerDrag | null>(null);
  const dragRef = useRef<RulerDrag | null>(null);
  dragRef.current = drag;

  const vbW = 420;
  const vbH = 380;
  const plateCx = 210;
  const plateCy = 190;
  const plateR = 162; // 3.60 SVG units per 1 mm
  const pxPerMm = plateR / USP81_PLATE_RADIUS_MM;
  const wellRadiusPx = (USP81_WELL_DIAMETER_MM / 2) * pxPerMm;
  const rulerLengthPx = RULER_MAX_MM * pxPerMm;
  const rulerHeightPx = 34;

  const safeCapture = (pointerId: number) => {
    safeSetPointerCapture(svgRef.current, pointerId);
  };

  const toSvgPt = useCallback(
    (e: React.PointerEvent<Element>): Point2D =>
      clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vbW, vbH),
    [vbW, vbH]
  );

  const handleStartMoveRuler = (e: React.PointerEvent<SVGGElement>) => {
    e.preventDefault();
    e.stopPropagation();
    safeCapture(e.pointerId);
    const pt = toSvgPt(e);
    setDrag({
      kind: 'move',
      grabOffsetX: pt.x - ruler.x,
      grabOffsetY: pt.y - ruler.y,
    });
  };

  const handleStartRotateRuler = (e: React.PointerEvent<SVGGElement>) => {
    e.preventDefault();
    e.stopPropagation();
    safeCapture(e.pointerId);
    setDrag({ kind: 'rotate' });
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const cur = dragRef.current;
    if (!cur) return;
    e.preventDefault();
    const pt = toSvgPt(e);

    if (cur.kind === 'move') {
      const nextX = Math.max(24, Math.min(vbW - 24, pt.x - cur.grabOffsetX));
      const nextY = Math.max(24, Math.min(vbH - 24, pt.y - cur.grabOffsetY));
      onChangeRuler({ ...ruler, x: nextX, y: nextY });
    } else if (cur.kind === 'rotate') {
      const angleDeg = (Math.atan2(pt.y - ruler.y, pt.x - ruler.x) * 180) / Math.PI;
      onChangeRuler({ ...ruler, angleDeg });
    }
  };

  const handlePointerUp = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    if (!dragRef.current) return;
    setDrag(null);
  };

  const wellsToRender = useMemo(() => {
    if (state.punchedWells.length === USP81_WELL_SPECS.length) {
      return state.punchedWells;
    }
    return USP81_WELL_SPECS.map((s) => ({
      id: s.id,
      xMm: s.guideXMm,
      yMm: s.guideYMm,
      filledVolUl: 100,
      filledFromVial: s.id,
    }));
  }, [state.punchedWells]);

  const rad = (ruler.angleDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);

  return (
    <div
      dir="ltr"
      className={`relative w-full h-full flex items-center justify-center rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden touch-none select-none ${
        zoomed ? 'p-1' : ''
      }`}
    >
      <div className="absolute top-2 left-2.5 z-10 pointer-events-none flex items-center gap-1.5 text-[11px] font-lab-mono font-bold text-slate-300 bg-slate-900/85 border border-slate-700/80 rounded-lg px-2 py-0.5">
        <Ruler className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
        <span>1:1 mm · Ø 90 mm · {profile.atccStrain}</span>
      </div>

      {!zoomed && onOpenZoom && (
        <button
          type="button"
          data-testid="usp81-zoom-plate-btn"
          onClick={() => {
            labAudio.playClick();
            onOpenZoom();
          }}
          aria-label={isAr ? 'تكبير الطبق والمسطرة بملء الشاشة' : 'Full-Screen Zoom Plate & Ruler'}
          className="absolute top-2 right-2.5 z-10 h-8 px-2.5 rounded-xl bg-sky-600/95 hover:bg-sky-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{isAr ? 'تكبير' : 'Zoom'}</span>
        </button>
      )}

      <svg
        ref={svgRef}
        direction="ltr"
        style={{ direction: 'ltr' }}
        viewBox={`0 0 ${vbW} ${vbH}`}
        preserveAspectRatio="xMidYMid meet"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onLostPointerCapture={() => handlePointerUp()}
        className="w-full h-full block touch-none select-none"
        role="img"
        aria-label={
          isAr
            ? 'طبق الآغار بعد الحضن مع 4 آبار وهالات التثبيط ومسطرة مليمترية شفافة قابلة للسحب والتدوير'
            : 'Incubated USP <81> agar well plate with inhibition halos and draggable rotatable millimeter ruler'
        }
      >
        <defs>
          <radialGradient id={`usp81-df-lawn-${zoomed ? 'z' : 'm'}`} cx="45%" cy="40%" r="65%">
            <stop offset="0%" stopColor={profile.agarFillTop} stopOpacity="0.93" />
            <stop offset="75%" stopColor={profile.agarFillMid} stopOpacity="0.89" />
            <stop offset="100%" stopColor={profile.agarFillEdge} stopOpacity="0.86" />
          </radialGradient>
        </defs>

        {/* Dark-Field Petri Rim & Microbial Growth Lawn */}
        <circle
          cx={plateCx}
          cy={plateCy}
          r={plateR + 5}
          fill="#0F172A"
          stroke="#475569"
          strokeWidth="2.5"
        />
        <circle
          cx={plateCx}
          cy={plateCy}
          r={plateR}
          fill={`url(#usp81-df-lawn-${zoomed ? 'z' : 'm'})`}
          stroke="#CBD5E1"
          strokeWidth="1.5"
        />

        {/* Clear Dark-Field Inhibition Halos + Punched Ø 8 mm Agar Wells */}
        {wellsToRender.map((well) => {
          const spec = getUsp81WellSpec(well.id);
          const cx = plateCx + well.xMm * pxPerMm;
          const cy = plateCy + well.yMm * pxPerMm;
          const zoneRadiusPx = (profile.trueZoneMm[well.id] / 2) * pxPerMm;
          return (
            <g key={`halo-${well.id}`}>
              {/* Exact 1:1 mm Clear Inhibition Halo */}
              <circle
                cx={cx}
                cy={cy}
                r={zoneRadiusPx}
                fill="#1E293B"
                fillOpacity="0.72"
                stroke="#0F172A"
                strokeWidth="1.4"
                strokeOpacity="0.85"
              />
              <circle
                cx={cx}
                cy={cy}
                r={Math.max(wellRadiusPx + 1, zoneRadiusPx - 1.5)}
                fill="#334155"
                fillOpacity="0.32"
              />
              {/* Ø 8 mm Cut Agar Well Center */}
              <circle
                cx={cx}
                cy={cy}
                r={wellRadiusPx}
                fill="#F8FAFC"
                stroke={spec.accentHex}
                strokeWidth="2"
              />
              <text
                x={cx}
                y={cy + 3.5}
                textAnchor="middle"
                fill="#0F172A"
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="800"
              >
                {well.id}
              </text>
            </g>
          );
        })}

        {/* ================= TRANSLUCENT DRAGGABLE & ROTATABLE MILLIMETER RULER ================= */}
        <g
          data-testid={zoomed ? 'usp81-zoom-ruler' : 'usp81-mm-ruler'}
          transform={`translate(${ruler.x}, ${ruler.y}) rotate(${ruler.angleDeg})`}
        >
          <g
            onPointerDown={handleStartMoveRuler}
            style={{ cursor: drag?.kind === 'move' ? 'grabbing' : 'grab' }}
          >
            <rect
              x="-14"
              y="-14"
              width={rulerLengthPx + 38}
              height={rulerHeightPx + 28}
              fill="transparent"
            />
            <rect
              x="-6"
              y="0"
              width={rulerLengthPx + 30}
              height={rulerHeightPx}
              rx="5"
              fill="#F8FAFC"
              fillOpacity="0.86"
              stroke="#0284C7"
              strokeWidth="1.8"
            />
            {/* Red Alignment Hairline at 0 mm */}
            <line
              x1="0"
              y1="-8"
              x2="0"
              y2={rulerHeightPx + 4}
              stroke="#E11D48"
              strokeWidth="2"
            />
            {Array.from({ length: RULER_MAX_MM + 1 }).map((_, mm) => {
              const tx = mm * pxPerMm;
              const isTen = mm % 10 === 0;
              const isFive = mm % 5 === 0;
              const tickLen = isTen ? 14 : isFive ? 10 : 6;
              return (
                <g key={mm}>
                  <line
                    x1={tx}
                    y1="0"
                    x2={tx}
                    y2={tickLen}
                    stroke={isTen ? '#0F172A' : isFive ? '#1E293B' : '#475569'}
                    strokeWidth={isTen ? '1.6' : isFive ? '1.2' : '0.85'}
                  />
                  {isTen && (
                    <text
                      x={tx}
                      y="26"
                      textAnchor="middle"
                      fill="#0F172A"
                      fontSize="10.5"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="800"
                    >
                      {mm}
                    </text>
                  )}
                </g>
              );
            })}
            <text
              x={rulerLengthPx + 18}
              y="26"
              textAnchor="end"
              fill="#0369A1"
              fontSize="9"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
            >
              mm
            </text>
          </g>

          {/* Circular Rotate Handle Knob */}
          <g
            data-testid={zoomed ? 'usp81-zoom-ruler-rotate' : 'usp81-mm-ruler-rotate'}
            transform={`translate(${rulerLengthPx + 38}, ${rulerHeightPx / 2})`}
            onPointerDown={handleStartRotateRuler}
            style={{ cursor: 'grab' }}
          >
            <circle cx="0" cy="0" r="22" fill="transparent" />
            <circle cx="0" cy="0" r="14" fill="#0284C7" stroke="#FFFFFF" strokeWidth="2.2" />
            <path
              d="M -4 -3 A 5 5 0 1 1 -4 3"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <polygon points="-6,-5 -1,-4 -4,-1" fill="#FFFFFF" />
          </g>
        </g>

        <circle
          cx={ruler.x}
          cy={ruler.y}
          r="3.2"
          fill="#E11D48"
          stroke="#FFFFFF"
          strokeWidth="1.2"
          pointerEvents="none"
        />

        {/* Live 2x Optical Magnifier Loupe ONLY while actively dragging/rotating ruler */}
        {drag !== null && (() => {
          let focusMm = 18;
          let bestPerp = 28;
          for (const well of wellsToRender) {
            const dx = plateCx + well.xMm * pxPerMm - ruler.x;
            const dy = plateCy + well.yMm * pxPerMm - ruler.y;
            const alongPx = dx * cosA + dy * sinA;
            const perpPx = Math.abs(-dx * sinA + dy * cosA);
            const farEdgeMm = (alongPx + (profile.trueZoneMm[well.id] / 2) * pxPerMm) / pxPerMm;
            if (perpPx < bestPerp && farEdgeMm >= 5 && farEdgeMm <= RULER_MAX_MM - 2) {
              bestPerp = perpPx;
              focusMm = farEdgeMm;
            }
          }
          const loupeX = Math.max(46, Math.min(vbW - 46, ruler.x + cosA * focusMm * pxPerMm));
          const loupeY = Math.max(46, Math.min(vbH - 42, ruler.y + sinA * focusMm * pxPerMm - 48));
          const centerTickMm = Math.round(focusMm);
          const loupeScalePx = pxPerMm * 2.1;

          return (
            <g
              data-testid={zoomed ? 'usp81-zoom-loupe' : 'usp81-ruler-loupe'}
              transform={`translate(${loupeX}, ${loupeY})`}
              pointerEvents="none"
            >
              <rect
                x="-42"
                y="-19"
                width="84"
                height="34"
                rx="17"
                fill="#0F172A"
                fillOpacity="0.92"
                stroke="#38BDF8"
                strokeWidth="1.8"
              />
              {Array.from({ length: 9 }).map((_, idx) => {
                const mmVal = centerTickMm - 4 + idx;
                if (mmVal < 0 || mmVal > RULER_MAX_MM) return null;
                const offsetX = (mmVal - focusMm) * loupeScalePx;
                if (Math.abs(offsetX) > 33) return null;
                const isFive = mmVal % 5 === 0;
                const isTen = mmVal % 10 === 0;
                return (
                  <g key={`lt-${mmVal}`}>
                    <line
                      x1={offsetX}
                      y1="-16"
                      x2={offsetX}
                      y2={isTen ? -2 : isFive ? -5 : -9}
                      stroke={isTen ? '#38BDF8' : '#E2E8F0'}
                      strokeWidth={isTen ? '1.8' : isFive ? '1.3' : '0.9'}
                    />
                    {isFive && (
                      <text
                        x={offsetX}
                        y="10"
                        textAnchor="middle"
                        fill="#F8FAFC"
                        fontSize="8.5"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="800"
                      >
                        {mmVal}
                      </text>
                    )}
                  </g>
                );
              })}
              <line
                x1="0"
                y1="-17"
                x2="0"
                y2="13"
                stroke="#F43F5E"
                strokeWidth="1"
                strokeDasharray="2 2"
                strokeOpacity="0.8"
              />
            </g>
          );
        })()}
      </svg>
    </div>
  );
}

/**
 * Live Interactive Semi-Log Standard Curve SVG:
 * Plots Zone Diameter D (mm) vs. log10(Concentration) for S1 (10), S2 (20), S3 (40 µg/mL),
 * draws the real-time linear regression line D = m*log10(C) + b, and projects Sample U.
 */
function SemiLogStandardCurveSvg({
  loggedMm,
  regression,
  isAr,
}: {
  loggedMm: Record<Usp81WellId, number | null>;
  regression: LinearRegressionResult;
  isAr: boolean;
}) {
  const vbW = 380;
  const vbH = 192;
  const padL = 44;
  const padR = 18;
  const padT = 18;
  const padB = 34;
  const plotW = vbW - padL - padR;
  const plotH = vbH - padT - padB;

  const xMin = 0.85; // log10(7)
  const xMax = 1.75; // log10(56)
  const yMin = 10;
  const yMax = 32;

  const mapX = (logC: number) =>
    padL + ((Math.max(xMin, Math.min(xMax, logC)) - xMin) / (xMax - xMin)) * plotW;
  const mapY = (dMm: number) =>
    padT + plotH - ((Math.max(yMin, Math.min(yMax, dMm)) - yMin) / (yMax - yMin)) * plotH;

  const stdPoints = (['S1', 'S2', 'S3'] as const)
    .map((id) => {
      const spec = getUsp81WellSpec(id);
      const val = loggedMm[id];
      return {
        id,
        logC: Math.log10(spec.concUgPerMl),
        val,
        color: spec.accentHex,
      };
    })
    .filter((p): p is { id: 'S1' | 'S2' | 'S3'; logC: number; val: number; color: string } => p.val !== null);

  const uVal = loggedMm.U;
  const uLogC =
    regression.valid && regression.calcConcUgPerMl !== null && regression.calcConcUgPerMl > 0
      ? Math.log10(regression.calcConcUgPerMl)
      : null;

  return (
    <div
      dir="ltr"
      data-testid="usp81-semilog-curve"
      className="rounded-xl bg-slate-50 border border-slate-200 p-2"
    >
      <svg
        direction="ltr"
        style={{ direction: 'ltr' }}
        viewBox={`0 0 ${vbW} ${vbH}`}
        className="w-full h-auto block"
        role="img"
        aria-label={
          isAr
            ? 'المنحنى القياسي نصف اللوغاريتمي: قطر هالة التثبيط مقابل لوغاريتم التركيز'
            : 'Semi-log standard curve: Zone Diameter (mm) versus log10(Concentration)'
        }
      >
        {/* Horizontal Gridlines (12, 16, 20, 24, 28, 32 mm) */}
        {[12, 16, 20, 24, 28, 32].map((d) => {
          const y = mapY(d);
          return (
            <g key={`gy-${d}`}>
              <line x1={padL} y1={y} x2={vbW - padR} y2={y} stroke="#E2E8F0" strokeWidth="1" />
              <text
                x={padL - 6}
                y={y + 3.5}
                textAnchor="end"
                fill="#475569"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="700"
              >
                {d}
              </text>
            </g>
          );
        })}

        {/* Vertical Reference Ticks at log10(10)=1.00, log10(20)=1.30, log10(40)=1.60 */}
        {[
          { conc: 10, logC: Math.log10(10), label: '1.00 (10)' },
          { conc: 20, logC: Math.log10(20), label: '1.30 (20)' },
          { conc: 40, logC: Math.log10(40), label: '1.60 (40)' },
        ].map((tick) => {
          const x = mapX(tick.logC);
          return (
            <g key={`gx-${tick.conc}`}>
              <line
                x1={x}
                y1={padT}
                x2={x}
                y2={padT + plotH}
                stroke="#E2E8F0"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <text
                x={x}
                y={padT + plotH + 14}
                textAnchor="middle"
                fill="#475569"
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="700"
              >
                {tick.label}
              </text>
            </g>
          );
        })}

        {/* Axes */}
        <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#334155" strokeWidth="1.6" />
        <line
          x1={padL}
          y1={padT + plotH}
          x2={vbW - padR}
          y2={padT + plotH}
          stroke="#334155"
          strokeWidth="1.6"
        />

        {/* Axis Titles */}
        <text
          x="12"
          y={padT + plotH / 2}
          textAnchor="middle"
          transform={`rotate(-90, 12, ${padT + plotH / 2})`}
          fill="#0F172A"
          fontSize="10.5"
          fontWeight="800"
        >
          D (mm)
        </text>
        <text
          x={padL + plotW / 2}
          y={vbH - 4}
          textAnchor="middle"
          fill="#0F172A"
          fontSize="10.5"
          fontFamily="JetBrains Mono, monospace"
          fontWeight="800"
        >
          log₁₀(C, µg/mL)
        </text>

        {/* Regression Best-Fit Line D = m * log10(C) + b */}
        {regression.valid && (
          <line
            x1={mapX(0.92)}
            y1={mapY(regression.slope * 0.92 + regression.intercept)}
            x2={mapX(1.68)}
            y2={mapY(regression.slope * 1.68 + regression.intercept)}
            stroke="#0284C7"
            strokeWidth="2.4"
          />
        )}

        {/* Sample U Projection Drop-Lines */}
        {regression.valid && uVal !== null && uLogC !== null && (
          <g>
            <line
              x1={padL}
              y1={mapY(uVal)}
              x2={mapX(uLogC)}
              y2={mapY(uVal)}
              stroke="#D97706"
              strokeWidth="1.6"
              strokeDasharray="4 3"
            />
            <line
              x1={mapX(uLogC)}
              y1={mapY(uVal)}
              x2={mapX(uLogC)}
              y2={padT + plotH}
              stroke="#D97706"
              strokeWidth="1.6"
              strokeDasharray="4 3"
            />
            <circle
              cx={mapX(uLogC)}
              cy={mapY(uVal)}
              r="5.5"
              fill="#F59E0B"
              stroke="#78350F"
              strokeWidth="1.8"
            />
            <text
              x={mapX(uLogC) + 8}
              y={mapY(uVal) - 6}
              fill="#B45309"
              fontSize="10.5"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
            >
              U
            </text>
          </g>
        )}

        {/* Standard Data Points S1, S2, S3 */}
        {stdPoints.map((pt) => (
          <g key={`pt-${pt.id}`}>
            <circle
              cx={mapX(pt.logC)}
              cy={mapY(pt.val)}
              r="5"
              fill={pt.color}
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
            <text
              x={mapX(pt.logC) - 8}
              y={mapY(pt.val) - 7}
              fill="#0F172A"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
            >
              {pt.id}
            </text>
          </g>
        ))}

        {/* Empty State Hint before S1–S3 logged */}
        {stdPoints.length < 3 && (
          <text
            x={padL + plotW / 2}
            y={padT + plotH / 2}
            textAnchor="middle"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
            fill="#64748B"
            fontSize="11.5"
            fontWeight="700"
          >
            {isAr
              ? 'سجّل أقطار S1 و S2 و S3 لرسم المنحنى الخطي تلقائياً'
              : 'Log S1, S2 & S3 zone diameters to plot the linear curve'}
          </text>
        )}
      </svg>

      {/* Live Regression Equation Readout */}
      {regression.valid && (
        <div
          dir="ltr"
          data-testid="usp81-regression-eq"
          className="mt-1.5 flex flex-wrap items-center justify-between gap-2 px-2 py-1 rounded-lg bg-white border border-slate-200 font-lab-mono text-[11px] font-extrabold text-slate-800"
        >
          <span>
            D = {regression.slope.toFixed(2)}·log₁₀(C){' '}
            {regression.intercept >= 0 ? '+' : '−'} {Math.abs(regression.intercept).toFixed(2)}
          </span>
          <span className={regression.rSquared >= 0.99 ? 'text-emerald-700' : 'text-amber-700'}>
            R² = {regression.rSquared.toFixed(4)}
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * Scene 3 — Millimeter Ruler Measurement, Live Semi-Log Standard Curve & USP <81> Potency Verdict.
 * - Smooth scrollable evaluation container (`flex-1 min-h-0 overflow-y-auto pb-8`) so zero buttons ever clip on mobile.
 */
export function Usp81Scene3Potency({
  state,
  onLogZoneMm,
  onSelectPotency,
  onSelectVerdict,
  onSubmitVerdict,
}: Usp81Scene3PotencyProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();
  const profile = getUsp81Profile(state.mode);

  const [ruler, setRuler] = useState<RulerPose>({ x: 112, y: 192, angleDeg: 0 });
  const [zoomOpen, setZoomOpen] = useState(false);
  const [editingWell, setEditingWell] = useState<Usp81WellId | null>(null);

  const regression = useMemo(
    () => computeSemiLogRegression(state.loggedMm, profile.labeledConcUgPerMl),
    [state.loggedMm, profile.labeledConcUgPerMl]
  );

  const readyToSubmit = isReadyToSubmitUsp81(state);

  return (
    <div
      data-testid="usp81-scene-3"
      className="flex-1 min-h-0 w-full max-w-6xl mx-auto flex flex-col lg:flex-row gap-2.5 overflow-hidden select-none"
    >
      {/* LEFT / TOP STAGE: INCUBATED AGAR WELL PLATE + MILLIMETER RULER */}
      <div
        data-tour="usp81-ruler"
        className={`shrink-0 lg:flex-1 lg:min-h-0 flex flex-col gap-1.5 ${
          isPortrait ? 'h-[38dvh] min-h-[225px] max-h-[310px]' : 'h-[40dvh] lg:h-full'
        }`}
      >
        <div className="flex-1 min-h-0">
          <InteractiveWellPlateWithRuler
            state={state}
            isAr={isAr}
            zoomed={false}
            ruler={ruler}
            onChangeRuler={setRuler}
            onOpenZoom={() => setZoomOpen(true)}
          />
        </div>
        <div className="shrink-0 flex items-center justify-between gap-2 px-1 text-[11px] sm:text-xs font-bold text-slate-600">
          <span className="truncate">
            {isAr
              ? 'اسحب المسطرة لوضع 0 مم على حافة الهالة وأدِرها عبر مركز البئر'
              : 'Drag ruler 0 mm hairline to halo edge & rotate across well center'}
          </span>
          <button
            type="button"
            onClick={() => {
              labAudio.playClick();
              setRuler({ x: 112, y: 192, angleDeg: 0 });
            }}
            className="inline-flex items-center gap-1 text-sky-700 font-extrabold hover:underline shrink-0 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isAr ? 'توسيط' : 'Center'}</span>
          </button>
        </div>
      </div>

      {/* RIGHT / BOTTOM SCROLLABLE MEASUREMENT, SEMI-LOG CURVE & USP <81> VERDICT PANEL */}
      <div className="flex-1 min-h-0 lg:w-[450px] lg:flex-none overflow-y-auto pb-8 px-0.5 space-y-2.5">
        {/* PART 1: ZONE DIAMETER LOGGING (S1, S2, S3, U) */}
        <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
              {isAr ? '1. تسجيل أقطار هالات التثبيط (مم)' : '1. Log Zone Diameters (mm)'}
            </h3>
            <span className="font-lab-mono text-[11px] font-bold text-slate-500">±1 mm</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {USP81_WELL_SPECS.map((spec) => {
              const logged = state.loggedMm[spec.id];
              const isEditing = editingWell === spec.id;
              return (
                <div
                  key={spec.id}
                  data-testid={`usp81-zone-card-${spec.id}`}
                  className="rounded-xl bg-slate-50 border border-slate-200 p-2 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="min-w-0">
                      <div className="font-lab-mono text-xs font-extrabold text-slate-900">
                        {spec.id}
                      </div>
                      <div dir="ltr" className="font-lab-mono text-[10.5px] font-semibold text-slate-500">
                        {spec.isUnknown
                          ? isAr
                            ? `مصرح ${spec.concUgPerMl}`
                            : `Lbl ${spec.concUgPerMl}`
                          : `${spec.concUgPerMl} µg/mL`}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid={`usp81-log-btn-${spec.id}`}
                      onClick={() => {
                        labAudio.playClick();
                        if (logged === null) onLogZoneMm(spec.id, 18);
                        setEditingWell(isEditing ? null : spec.id);
                      }}
                      className={`h-8 px-2.5 rounded-lg border text-xs font-lab-mono font-extrabold shrink-0 cursor-pointer transition-colors ${
                        logged !== null
                          ? 'bg-sky-50 border-sky-300 text-sky-900'
                          : 'bg-white border-slate-300 text-slate-600 hover:border-sky-400'
                      }`}
                    >
                      {logged !== null ? `${logged} mm` : isAr ? 'سجّل' : 'Log'}
                    </button>
                  </div>

                  {isEditing && (
                    <div className="flex items-center justify-between gap-1 bg-white rounded-lg border border-sky-200 p-1">
                      <button
                        type="button"
                        data-testid={`usp81-mm-minus-${spec.id}`}
                        onClick={() => {
                          labAudio.playClick();
                          onLogZoneMm(spec.id, (logged ?? 18) - 1);
                        }}
                        aria-label={`Decrease ${spec.id} by 1 mm`}
                        className="w-7 h-7 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min={8}
                        max={44}
                        step={1}
                        data-testid={`usp81-mm-input-${spec.id}`}
                        aria-label={`${spec.id} zone diameter in mm`}
                        value={logged ?? ''}
                        onChange={(e) => {
                          const v = parseInt(e.target.value, 10);
                          if (Number.isFinite(v)) onLogZoneMm(spec.id, v);
                        }}
                        className="w-12 h-7 text-center font-lab-mono text-xs font-extrabold text-slate-900 bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                      <button
                        type="button"
                        data-testid={`usp81-mm-plus-${spec.id}`}
                        onClick={() => {
                          labAudio.playClick();
                          onLogZoneMm(spec.id, (logged ?? 18) + 1);
                        }}
                        aria-label={`Increase ${spec.id} by 1 mm`}
                        className="w-7 h-7 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* PART 2: LIVE SEMI-LOG STANDARD CURVE */}
        <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2">
          <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
            {isAr
              ? '2. المنحنى القياسي نصف اللوغاريتمي (D مقابل log₁₀ C)'
              : '2. Live Semi-Log Standard Curve (D vs. log₁₀ C)'}
          </h3>
          <SemiLogStandardCurveSvg
            loggedMm={state.loggedMm}
            regression={regression}
            isAr={isAr}
          />
        </div>

        {/* PART 3: STEP-BY-STEP POTENCY FORMULA, % POTENCY CHOICE & USP <81> VERDICT */}
        <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2.5">
          <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
            {isAr
              ? '3. حساب الفعالية (%) والقرار الدوائي USP <81>'
              : '3. Potency (%) Calculation & USP <81> QC Verdict'}
          </h3>

          {/* Clear Formula Reference Card (Stock Concentration C = W/V + Semi-Log Potency) */}
          <div
            dir="ltr"
            data-testid="usp81-formula-card"
            className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 font-lab-mono text-[11px] sm:text-xs text-slate-800 space-y-1"
          >
            <div className="font-bold text-slate-700">
              C_stock = W / V = {state.weighedMg > 0 ? state.weighedMg.toFixed(1) : '40.0'} mg / 100 mL ={' '}
              {(state.stockConcUgPerMl > 0 ? state.stockConcUgPerMl : 400).toFixed(1)} µg/mL
            </div>
            <div className="font-bold">C_calc = 10 ^ ((D_U − b) / m)</div>
            <div className="font-bold">Potency (%) = (C_calc / C_labeled) × 100</div>
            {regression.valid && regression.calcConcUgPerMl !== null && (
              <div className="pt-1 border-t border-slate-200 text-sky-800 font-extrabold flex flex-wrap justify-between gap-2">
                <span>
                  C_labeled = {profile.labeledConcUgPerMl} µg/mL
                </span>
                <span>
                  C_calc = {regression.calcConcUgPerMl.toFixed(2)} µg/mL
                </span>
              </div>
            )}
          </div>

          {/* Realistic % Potency Choice Buttons */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-extrabold text-slate-600">
              {isAr
                ? 'اختر نسبة الفعالية المحسوبة (% Potency):'
                : 'Select Calculated % Potency:'}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {profile.potencyChoices.map((pct) => {
                const active = state.selectedPotencyPct === pct;
                return (
                  <button
                    key={pct}
                    type="button"
                    data-testid={`usp81-potency-${pct.toFixed(1)}`}
                    onClick={() => {
                      labAudio.playClick();
                      onSelectPotency(pct);
                    }}
                    className={`h-9 rounded-xl border font-lab-mono text-xs font-extrabold cursor-pointer transition-colors ${
                      active
                        ? 'bg-sky-600 border-sky-700 text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {pct.toFixed(1)}%
                  </button>
                );
              })}
            </div>
          </div>

          {/* USP <81> QC Verdict Buttons (PASS 90–115% vs OOS FAIL) */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-extrabold text-slate-600">
              {isAr
                ? 'حكم مطابقة الجودة الدوائية (USP <81>: 90.0%–115.0%):'
                : 'USP <81> QC Release Verdict (Spec: 90.0%–115.0%):'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="usp81-verdict-pass"
                onClick={() => {
                  labAudio.playClick();
                  onSelectVerdict('PASS');
                }}
                className={`h-11 px-3 rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  state.selectedVerdict === 'PASS'
                    ? 'bg-emerald-600 border-emerald-700 text-white shadow-xs'
                    : 'bg-white border-slate-200 text-slate-800 hover:bg-emerald-50'
                }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{isAr ? 'مطابق 90.0%–115.0% · PASS' : 'In Spec (90.0%–115.0%) · PASS'}</span>
              </button>
              <button
                type="button"
                data-testid="usp81-verdict-fail"
                onClick={() => {
                  labAudio.playClick();
                  onSelectVerdict('FAIL');
                }}
                className={`h-11 px-3 rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  state.selectedVerdict === 'FAIL'
                    ? 'bg-rose-600 border-rose-700 text-white shadow-xs'
                    : 'bg-white border-slate-200 text-slate-800 hover:bg-rose-50'
                }`}
              >
                <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{isAr ? 'خارج المواصفة · OOS FAIL' : 'Out of Spec · OOS FAIL'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* FINAL SUBMIT VERDICT BUTTON (With generous pb-8 container margin so never clipped on mobile) */}
        <button
          type="button"
          data-testid="usp81-submit-verdict-btn"
          disabled={!readyToSubmit}
          onClick={() => {
            labAudio.playClick();
            onSubmitVerdict();
          }}
          className={`w-full h-12 rounded-2xl text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-sm transition-all ${
            readyToSubmit
              ? 'bg-sky-600 hover:bg-sky-700 text-white cursor-pointer active:scale-[0.99]'
              : 'bg-slate-200 text-slate-500 cursor-not-allowed'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          <span>
            {readyToSubmit
              ? isAr
                ? 'اعتماد تقرير المعايرة الميكروبيولوجية (USP <81>)'
                : 'Submit USP <81> Potency QC Report'
              : isAr
                ? 'سجّل الأقطار الأربعة واختر الفعالية والحكم أولاً'
                : 'Log All 4 Zones, % Potency & Verdict First'}
          </span>
        </button>
      </div>

      {/* FULL-SCREEN MAGNIFIED DARK-FIELD ZONE MEASUREMENT MODAL */}
      {zoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="usp81-zoom-modal"
          className="fixed inset-0 z-[60] bg-slate-950/95 backdrop-blur-md flex flex-col p-3 sm:p-5 h-[100dvh] w-full overflow-hidden"
        >
          <div className="shrink-0 flex items-center justify-between gap-3 pb-2.5 text-white">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold truncate">
                {isAr
                  ? 'قياس هالات التثبيط المكبّر — USP <81> آبار الآغار'
                  : 'Magnified Zone Measurement — USP <81> Agar Wells'}
              </h2>
              <p className="text-[11px] text-slate-300 font-semibold truncate">
                {isAr
                  ? 'اسحب المسطرة لوضع 0 مم على حافة الهالة وأدِر المقبض الأزرق عبر مركز البئر'
                  : 'Drag ruler to set 0 mm on halo edge; drag blue knob to rotate across well center'}
              </p>
            </div>
            <button
              type="button"
              data-testid="usp81-zoom-close-btn"
              onClick={() => {
                labAudio.playClick();
                setZoomOpen(false);
              }}
              aria-label={isAr ? 'إغلاق التكبير' : 'Close Zoom'}
              className="h-10 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span>{isAr ? 'إغلاق' : 'Done'}</span>
            </button>
          </div>

          <div className="flex-1 min-h-0 w-full max-w-2xl mx-auto">
            <InteractiveWellPlateWithRuler
              state={state}
              isAr={isAr}
              zoomed={true}
              ruler={ruler}
              onChangeRuler={setRuler}
            />
          </div>
        </div>
      )}
    </div>
  );
}

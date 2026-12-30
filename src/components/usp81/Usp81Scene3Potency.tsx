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
  ParallelLine2Plus2Result,
  USP81_PLATE_RADIUS_MM,
  USP81_WELL_DIAMETER_MM,
  USP81_WELL_SPECS,
  USP81_ZONE_TOLERANCE_MM,
  Usp81State,
  Usp81VerdictChoice,
  Usp81WellId,
  computeParallelLine2Plus2,
  getUsp81Profile,
  getUsp81WellSpec,
  isReadyToSubmitUsp81,
} from '../../engine/usp81Engine';
import { useI18n } from '../../i18n/I18nContext';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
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
        <span>0.1 mm · 2+2 · {profile.atccStrain}</span>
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
            ? 'طبق الآغار بتصميم 2+2 المتوازن مع 4 هالات تثبيط ومسطرة مليمترية بدقة 0.1 مم'
            : 'Incubated balanced 2+2 agar well plate with inhibition halos and rotatable 0.1 mm ruler'
        }
      >
        <defs>
          <radialGradient id={`usp81-df-lawn-${zoomed ? 'z' : 'm'}`} cx="45%" cy="40%" r="65%">
            <stop offset="0%" stopColor={profile.agarFillTop} stopOpacity="0.93" />
            <stop offset="75%" stopColor={profile.agarFillMid} stopOpacity="0.89" />
            <stop offset="100%" stopColor={profile.agarFillEdge} stopOpacity="0.86" />
          </radialGradient>
        </defs>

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

        {wellsToRender.map((well) => {
          const spec = getUsp81WellSpec(well.id);
          const cx = plateCx + well.xMm * pxPerMm;
          const cy = plateCy + well.yMm * pxPerMm;
          const zoneRadiusPx = (profile.trueZoneMm[well.id] / 2) * pxPerMm;
          return (
            <g key={`halo-${well.id}`}>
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
                x="-46"
                y="-19"
                width="92"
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
                if (Math.abs(offsetX) > 36) return null;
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
                strokeOpacity="0.85"
              />
            </g>
          );
        })()}
      </svg>
    </div>
  );
}

/**
 * Live Parallel-Line 2+2 Response Plot (Ph. Eur. 2.7.2):
 * Plots Reference Standard line (S1 -> S2) and Test Sample line (U1 -> U2) vs. log10(Dose)
 * so learners immediately visualize slope (W) and parallelism (P ≈ 0).
 */
function ParallelLine2Plus2CurveSvg({
  loggedMm,
  parallelLine,
  isExamMode,
  isAr,
}: {
  loggedMm: Record<Usp81WellId, number | null>;
  parallelLine: ParallelLine2Plus2Result;
  isExamMode: boolean;
  isAr: boolean;
}) {
  const vbW = 380;
  const vbH = 184;
  const padL = 44;
  const padR = 24;
  const padT = 18;
  const padB = 34;
  const plotW = vbW - padL - padR;
  const plotH = vbH - padT - padB;

  const xLow = 1.0; // log10(10)
  const xHigh = Math.log10(20); // ~1.3010
  const xMin = 0.9;
  const xMax = 1.4;
  const yMin = 10;
  const yMax = 24;

  const mapX = (logC: number) =>
    padL + ((Math.max(xMin, Math.min(xMax, logC)) - xMin) / (xMax - xMin)) * plotW;
  const mapY = (dMm: number) =>
    padT + plotH - ((Math.max(yMin, Math.min(yMax, dMm)) - yMin) / (yMax - yMin)) * plotH;

  const s1 = loggedMm.S1;
  const s2 = loggedMm.S2;
  const u1 = loggedMm.U1;
  const u2 = loggedMm.U2;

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
            ? 'منحنى الخطوط المتوازية 2+2: القياسي (S1–S2) مقابل العينة (U1–U2)'
            : 'Parallel-line 2+2 plot: Standard (S1–S2) vs Sample (U1–U2)'
        }
      >
        {[12, 14, 16, 18, 20, 22].map((d) => {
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

        {[
          { logC: xLow, label: 'Low: 10 (log 1.00)' },
          { logC: xHigh, label: 'High: 20 (log 1.30)' },
        ].map((tick) => {
          const x = mapX(tick.logC);
          return (
            <g key={tick.label}>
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

        <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#334155" strokeWidth="1.6" />
        <line
          x1={padL}
          y1={padT + plotH}
          x2={vbW - padR}
          y2={padT + plotH}
          stroke="#334155"
          strokeWidth="1.6"
        />

        <text
          x="12"
          y={padT + plotH / 2}
          textAnchor="middle"
          transform={`rotate(-90, 12, ${padT + plotH / 2})`}
          fill="#0F172A"
          fontSize="10"
          fontWeight="800"
        >
          D (mm)
        </text>
        <text
          x={padL + plotW / 2}
          y={vbH - 4}
          textAnchor="middle"
          fill="#0F172A"
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
          fontWeight="800"
        >
          log₁₀(Dose, µg/mL) · R = 2
        </text>

        {/* Reference Standard Line (S1 -> S2) */}
        {s1 !== null && s2 !== null && (
          <line
            x1={mapX(xLow)}
            y1={mapY(s1)}
            x2={mapX(xHigh)}
            y2={mapY(s2)}
            stroke="#0284C7"
            strokeWidth="2.6"
          />
        )}

        {/* Test Sample Line (U1 -> U2) */}
        {u1 !== null && u2 !== null && (
          <line
            x1={mapX(xLow)}
            y1={mapY(u1)}
            x2={mapX(xHigh)}
            y2={mapY(u2)}
            stroke="#D97706"
            strokeWidth="2.4"
            strokeDasharray="6 3"
          />
        )}

        {/* Standard Points */}
        {s1 !== null && (
          <g>
            <circle cx={mapX(xLow)} cy={mapY(s1)} r="5" fill="#0284C7" stroke="#FFFFFF" strokeWidth="1.6" />
            <text x={mapX(xLow) - 10} y={mapY(s1) - 8} fill="#0369A1" fontSize="9.5" fontFamily="JetBrains Mono, monospace" fontWeight="800">
              S1
            </text>
          </g>
        )}
        {s2 !== null && (
          <g>
            <circle cx={mapX(xHigh)} cy={mapY(s2)} r="5" fill="#0D9488" stroke="#FFFFFF" strokeWidth="1.6" />
            <text x={mapX(xHigh) + 7} y={mapY(s2) - 6} fill="#0F766E" fontSize="9.5" fontFamily="JetBrains Mono, monospace" fontWeight="800">
              S2
            </text>
          </g>
        )}

        {/* Sample Points */}
        {u1 !== null && (
          <g>
            <circle cx={mapX(xLow)} cy={mapY(u1)} r="5" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="1.6" />
            <text x={mapX(xLow) - 10} y={mapY(u1) + 14} fill="#B45309" fontSize="9.5" fontFamily="JetBrains Mono, monospace" fontWeight="800">
              U1
            </text>
          </g>
        )}
        {u2 !== null && (
          <g>
            <circle cx={mapX(xHigh)} cy={mapY(u2)} r="5" fill="#D97706" stroke="#FFFFFF" strokeWidth="1.6" />
            <text x={mapX(xHigh) + 7} y={mapY(u2) + 12} fill="#B45309" fontSize="9.5" fontFamily="JetBrains Mono, monospace" fontWeight="800">
              U2
            </text>
          </g>
        )}

        {/* Legend */}
        <g transform={`translate(${padL + 6}, ${padT + 4})`}>
          <line x1="0" y1="5" x2="14" y2="5" stroke="#0284C7" strokeWidth="2.5" />
          <text x="18" y="8" fill="#0369A1" fontSize="8.8" fontFamily="JetBrains Mono, monospace" fontWeight="800">
            S1–S2
          </text>
          <line x1="56" y1="5" x2="70" y2="5" stroke="#D97706" strokeWidth="2.2" strokeDasharray="4 2" />
          <text x="74" y="8" fill="#B45309" fontSize="8.8" fontFamily="JetBrains Mono, monospace" fontWeight="800">
            U1–U2
          </text>
        </g>

        {(s1 === null || s2 === null || u1 === null || u2 === null) && (
          <text
            x={padL + plotW / 2}
            y={padT + plotH / 2 + 12}
            textAnchor="middle"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
            fill="#64748B"
            fontSize="11"
            fontWeight="700"
          >
            {isAr
              ? 'سجّل أقطار S1 و S2 و U1 و U2 لرسم الخطين المتوازيين'
              : 'Log S1, S2, U1 & U2 diameters to plot parallel lines'}
          </text>
        )}
      </svg>

      {parallelLine.valid && !isExamMode && (
        <div
          dir="ltr"
          data-testid="usp81-regression-eq"
          className="mt-1.5 flex flex-wrap items-center justify-between gap-2 px-2 py-1 rounded-lg bg-white border border-slate-200 font-lab-mono text-[10.5px] font-extrabold text-slate-800"
        >
          <span>V = {parallelLine.V.toFixed(1)}</span>
          <span>W = {parallelLine.W.toFixed(1)}</span>
          <span className={parallelLine.parallelismOk ? 'text-emerald-700' : 'text-amber-700'}>
            P = {parallelLine.P.toFixed(1)} mm
          </span>
          <span>M = {parallelLine.M.toFixed(5)}</span>
        </div>
      )}
    </div>
  );
}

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
  const diagnostics = useLabDiagnosticsOptional();
  const isExamMode = diagnostics?.mode === 'realistic';
  const profile = getUsp81Profile(state.mode);

  const [ruler, setRuler] = useState<RulerPose>({ x: 112, y: 192, angleDeg: 0 });
  const [zoomOpen, setZoomOpen] = useState(false);
  const [editingWell, setEditingWell] = useState<Usp81WellId | null>(null);

  const parallelLine = useMemo(
    () =>
      computeParallelLine2Plus2(
        state.loggedMm,
        profile.doseRatioR,
        profile.labeledHighConcUgPerMl
      ),
    [state.loggedMm, profile.doseRatioR, profile.labeledHighConcUgPerMl]
  );

  const readyToSubmit = isReadyToSubmitUsp81(state);

  return (
    <div
      data-testid="usp81-scene-3"
      className="flex-1 min-h-0 w-full max-w-6xl mx-auto flex flex-col lg:flex-row gap-2.5 overflow-hidden select-none"
    >
      {/* LEFT / TOP STAGE: INCUBATED 2+2 PLATE + MILLIMETER RULER */}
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

      {/* RIGHT / BOTTOM SCROLLABLE MEASUREMENT, 2+2 PLOT & VERDICT PANEL */}
      <div className="flex-1 min-h-0 lg:w-[450px] lg:flex-none overflow-y-auto pb-8 px-0.5 space-y-2.5">
        {/* PART 1: 0.1 mm ZONE DIAMETER LOGGING (S1, S2, U1, U2) */}
        <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
              {isAr ? '1. تسجيل أقطار هالات التثبيط (0.1 مم)' : '1. Log Zone Diameters (0.1 mm)'}
            </h3>
            <span dir="ltr" className="font-lab-mono text-[11px] font-bold text-slate-500">
              ±{USP81_ZONE_TOLERANCE_MM} mm
            </span>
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
                            : `Nom. ${spec.concUgPerMl}`
                          : `${spec.concUgPerMl} µg/mL`}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid={`usp81-log-btn-${spec.id}`}
                      onClick={() => {
                        labAudio.playClick();
                        if (logged === null) onLogZoneMm(spec.id, 18.0);
                        setEditingWell(isEditing ? null : spec.id);
                      }}
                      className={`h-8 px-2.5 rounded-lg border text-xs font-lab-mono font-extrabold shrink-0 cursor-pointer transition-colors ${
                        logged !== null
                          ? 'bg-sky-50 border-sky-300 text-sky-900'
                          : 'bg-white border-slate-300 text-slate-600 hover:border-sky-400'
                      }`}
                    >
                      {logged !== null ? `${logged.toFixed(1)} mm` : isAr ? 'سجّل' : 'Log'}
                    </button>
                  </div>

                  {isEditing && (
                    <div className="flex items-center justify-between gap-1 bg-white rounded-lg border border-sky-200 p-1">
                      <button
                        type="button"
                        data-testid={`usp81-mm-minus-${spec.id}`}
                        onClick={() => {
                          labAudio.playClick();
                          onLogZoneMm(spec.id, (logged ?? 18.0) - 0.1);
                        }}
                        aria-label={`Decrease ${spec.id} by 0.1 mm`}
                        className="w-7 h-7 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min={8}
                        max={44}
                        step={0.1}
                        data-testid={`usp81-mm-input-${spec.id}`}
                        aria-label={`${spec.id} zone diameter in mm`}
                        value={logged ?? ''}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (Number.isFinite(v)) onLogZoneMm(spec.id, v);
                        }}
                        className="w-14 h-7 text-center font-lab-mono text-xs font-extrabold text-slate-900 bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                      <button
                        type="button"
                        data-testid={`usp81-mm-plus-${spec.id}`}
                        onClick={() => {
                          labAudio.playClick();
                          onLogZoneMm(spec.id, (logged ?? 18.0) + 0.1);
                        }}
                        aria-label={`Increase ${spec.id} by 0.1 mm`}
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

        {/* PART 2: LIVE PARALLEL-LINE 2+2 PLOT */}
        <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2">
          <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
            {isAr
              ? '2. منحنى الخطوط المتوازية 2+2 (D مقابل log₁₀ C)'
              : '2. Live 2+2 Parallel-Line Plot (D vs. log₁₀ C)'}
          </h3>
          <ParallelLine2Plus2CurveSvg
            loggedMm={state.loggedMm}
            parallelLine={parallelLine}
            isExamMode={isExamMode}
            isAr={isAr}
          />
        </div>

        {/* PART 3: Ph. Eur. 2.7.2 2+2 FORMULA, % POTENCY CHOICE & VERDICT */}
        <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2.5">
          <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
            {isAr
              ? '3. حساب الفعالية (%) والقرار الدوائي'
              : '3. Potency (%) Calculation & QC Verdict'}
          </h3>

          {/* Formula Reference Card strictly hidden in Exam Mode (no formula/answer spoilers!) */}
          {!isExamMode && (
            <div
              dir="ltr"
              data-testid="usp81-formula-card"
              className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 font-lab-mono text-[10.5px] sm:text-xs text-slate-800 space-y-1"
            >
              <div className="font-bold text-slate-700">
                C_stock = (W × P_RS) / V = ({state.weighedMg > 0 ? state.weighedMg.toFixed(1) : profile.targetWeightMg.toFixed(1)} × {profile.certifiedPotencyUgPerMg}) / 100 ={' '}
                {(state.stockConcUgPerMl > 0 ? state.stockConcUgPerMl : 400).toFixed(1)} µg/mL
              </div>
              <div className="font-bold">V = (U1 + U2) − (S1 + S2) · W = (U2 − U1) + (S2 − S1)</div>
              <div className="font-bold">M = (V / W) × log₁₀(R) · %P = 10^M × 100%</div>
              {parallelLine.valid && parallelLine.potencyPct !== null && (
                <div className="pt-1 border-t border-slate-200 text-sky-800 font-extrabold flex flex-wrap justify-between gap-2">
                  <span>I = log₁₀(2) ≈ 0.3010</span>
                  <span>%P = {parallelLine.potencyPct.toFixed(1)}%</span>
                </div>
              )}
            </div>
          )}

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

          {/* QC Verdict Buttons */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-extrabold text-slate-600">
              {isAr
                ? isExamMode
                  ? 'حكم مطابقة الجودة الدوائية:'
                  : 'حكم مطابقة الجودة الدوائية (مثال دوائي: 90.0%–115.0%):'
                : isExamMode
                  ? 'QC Batch Release Verdict:'
                  : 'QC Batch Release Verdict (Typical spec: 90.0%–115.0%):'}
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
                <span>{isAr ? 'مطابق · PASS' : 'In Spec · PASS'}</span>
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
                ? 'اعتماد تقرير المعايرة الميكروبيولوجية'
                : 'Submit Microbial Potency QC Report'
              : isAr
                ? 'سجّل الأقطار الأربعة واختر الفعالية والحكم أولاً'
                : 'Log All 4 Zones, % Potency & Verdict First'}
          </span>
        </button>
      </div>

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
                  ? 'قياس هالات التثبيط المكبّر — تصميم 2+2 (0.1 مم)'
                  : 'Magnified Zone Measurement — 2+2 Agar Wells (0.1 mm)'}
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

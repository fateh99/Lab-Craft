import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Grid3X3,
  Maximize2,
  RotateCcw,
  ScanLine,
  X,
  ZoomIn,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import {
  getSvgPoint,
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';

export interface MagnifiedColonyItem {
  id: string;
  /** Normalized dish coordinate (-0.95 .. 0.95) */
  x: number;
  /** Normalized dish coordinate (-0.95 .. 0.95) */
  y: number;
  /** Base SVG dot radius */
  r: number;
  fill: string;
  stroke: string;
  /** Optional cell/index label for accessibility */
  label?: string;
}

export interface MagnifiedBubbleShadow {
  id: string;
  x: number;
  y: number;
  radius: number;
}

export interface MagnifiedColonyCounterModalProps {
  open: boolean;
  mode: 'pour-plate' | 'membrane';
  title: string;
  subtitle?: string;
  unitLabel: string;
  colonies: MagnifiedColonyItem[];
  markedIds: string[];
  liveCount: number;
  bubbles?: MagnifiedBubbleShadow[];
  testIdPrefix: string;
  onToggleColony: (colonyId: string) => void;
  onClearMarks: () => void;
  onOpticalScan?: () => void;
  onConfirm: () => void;
  onClose: () => void;
}

type ZoomLevel = 1 | 1.5 | 2;

const ZOOM_LEVELS: readonly ZoomLevel[] = [1, 1.5, 2];
const BASE_SPAN = 220; // Base SVG viewBox spans -110 .. 110

/**
 * Full-Screen Dark-Field Magnified Quebec Colony Counter Modal.
 * Shared across Food Homogenization / Serial Dilution (ISO 6887 / ISO 4833-1)
 * and Pharmaceutical Water Membrane Filtration (USP <1231>).
 *
 * Features:
 * - Full-screen dark-field illuminated optical stage (`100dvh`, zero background bleed)
 * - Huge responsive circular plate (`min(86vw, 460px, 52dvh)` on mobile; up to `520px` desktop)
 * - 1× / 1.5× / 2× optical magnification with 1-finger pan and smart tap-vs-drag hit testing
 * - Toggleable Quebec Wolffhügel quadrant grid (or 3.1 mm membrane grid)
 * - Crisp mechanical tally click audio & glowing pen marks on counted colonies
 * - Generous safe-area bottom dock with unmistakable Confirm Count CTA
 */
export function MagnifiedColonyCounterModal({
  open,
  mode,
  title,
  subtitle,
  unitLabel,
  colonies,
  markedIds,
  liveCount,
  bubbles = [],
  testIdPrefix,
  onToggleColony,
  onClearMarks,
  onOpticalScan,
  onConfirm,
  onClose,
}: MagnifiedColonyCounterModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const [zoom, setZoom] = useState<ZoomLevel>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [showGrid, setShowGrid] = useState(true);
  const [lastMarkedId, setLastMarkedId] = useState<string | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startPanX: number;
    startPanY: number;
    moved: boolean;
  } | null>(null);

  const markedSet = useMemo(() => new Set(markedIds), [markedIds]);

  // Reset optical zoom & pan whenever modal opens
  useEffect(() => {
    if (open) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setLastMarkedId(null);
    }
  }, [open]);

  // Escape key dismissal
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const span = BASE_SPAN / zoom;
  const maxPan = Math.max(0, (BASE_SPAN - span) / 2);
  const clampedPanX = Math.max(-maxPan, Math.min(maxPan, pan.x));
  const clampedPanY = Math.max(-maxPan, Math.min(maxPan, pan.y));

  const vbX = clampedPanX - span / 2;
  const vbY = clampedPanY - span / 2;

  const handleSetZoom = (nextZoom: ZoomLevel) => {
    labAudio.playClick();
    setZoom(nextZoom);
    if (nextZoom === 1) {
      setPan({ x: 0, y: 0 });
    } else {
      const nextSpan = BASE_SPAN / nextZoom;
      const nextMax = Math.max(0, (BASE_SPAN - nextSpan) / 2);
      setPan((prev) => ({
        x: Math.max(-nextMax, Math.min(nextMax, prev.x)),
        y: Math.max(-nextMax, Math.min(nextMax, prev.y)),
      }));
    }
  };

  const clientToSvgCoord = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return null;
    return getSvgPoint(svg, clientX, clientY, {
      viewBox: { x: vbX, y: vbY, width: span, height: span },
    });
  };

  const tryToggleNearestColony = (clientX: number, clientY: number) => {
    const pt = clientToSvgCoord(clientX, clientY);
    if (!pt || colonies.length === 0) return;

    const scaleRadius = mode === 'membrane' ? 88 : 86;
    // Generous touch-friendly hit radius in SVG units (scales down cleanly as you zoom in)
    const maxHitDist = Math.max(8, 15 / zoom);
    let bestId: string | null = null;
    let bestDistSq = maxHitDist * maxHitDist;

    for (const col of colonies) {
      const cx = col.x * scaleRadius;
      const cy = col.y * scaleRadius;
      const dx = pt.x - cx;
      const dy = pt.y - cy;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestId = col.id;
      }
    }

    if (bestId) {
      const alreadyMarked = markedSet.has(bestId);
      labAudio.playBalanceBeep(!alreadyMarked);
      setLastMarkedId(alreadyMarked ? null : bestId);
      onToggleColony(bestId);
    }
  };

  const handleStagePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.preventDefault();
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPanX: clampedPanX,
      startPanY: clampedPanY,
      moved: false,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dxPx = e.clientX - drag.startClientX;
    const dyPx = e.clientY - drag.startClientY;
    if (Math.hypot(dxPx, dyPx) > 8) {
      drag.moved = true;
    }

    if (zoom > 1 && drag.moved && svgRef.current) {
      const startPt = getSvgPoint(svgRef.current, drag.startClientX, drag.startClientY, {
        viewBox: { x: vbX, y: vbY, width: span, height: span },
      });
      const currPt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
        viewBox: { x: vbX, y: vbY, width: span, height: span },
      });
      const dxSvg = currPt.x - startPt.x;
      const dySvg = currPt.y - startPt.y;
      setPan({
        x: Math.max(-maxPan, Math.min(maxPan, drag.startPanX - dxSvg)),
        y: Math.max(-maxPan, Math.min(maxPan, drag.startPanY - dySvg)),
      });
    }
  };

  const clearDragState = (pointerId?: number) => {
    if (pointerId !== undefined) {
      safeReleasePointerCapture(svgRef.current, pointerId);
    }
    dragStateRef.current = null;
  };

  const handleStagePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragStateRef.current;
    safeReleasePointerCapture(svgRef.current, e.pointerId);
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragStateRef.current = null;

    // Clean tap (not a pan gesture) -> hit-test nearest colony!
    if (!drag.moved) {
      tryToggleNearestColony(e.clientX, e.clientY);
    }
  };

  const scaleRadius = mode === 'membrane' ? 88 : 86;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid={`${testIdPrefix}-modal`}
      className="fixed inset-0 z-50 h-[100dvh] w-full bg-slate-950/96 backdrop-blur-md text-slate-100 flex flex-col overflow-hidden select-none"
    >
      {/* Top Dark-Field Instrument Header */}
      <header className="shrink-0 px-3 sm:px-6 py-2.5 border-b border-slate-800 bg-slate-950/90 flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <ZoomIn className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
            <h2 className="text-xs sm:text-sm font-extrabold text-white truncate leading-normal py-0.5">
              {title}
            </h2>
          </div>
          {subtitle && (
            <p className="text-[11px] font-semibold text-slate-400 truncate mt-0.5">
              {subtitle}
            </p>
          )}
        </div>

        {/* Live Digital LED Tally Counter */}
        <div className="shrink-0 flex items-center gap-2.5">
          <div
            className="rounded-xl bg-slate-900 border border-slate-700 px-3 py-1 text-center min-w-[84px]"
            aria-live="polite"
          >
            <div
              dir="ltr"
              data-testid={`${testIdPrefix}-live-count`}
              className="font-lab-mono text-lg sm:text-2xl font-extrabold text-emerald-400 tabular-nums leading-none"
            >
              {liveCount}
            </div>
            <div
              dir="ltr"
              className="font-lab-mono text-[9px] font-bold text-slate-400 uppercase tracking-wide mt-0.5"
            >
              {unitLabel}
            </div>
          </div>

          <button
            type="button"
            data-testid={`${testIdPrefix}-close-btn`}
            onClick={() => {
              labAudio.playClick();
              onClose();
            }}
            aria-label={isAr ? 'إغلاق العدّاد المكبّر' : 'Close Magnified Counter'}
            className="w-10 h-10 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 inline-flex items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Center Dark-Field Optical Plate Stage */}
      <div className="flex-1 min-h-0 relative flex flex-col items-center justify-center px-3 py-2 overflow-hidden">
        {/* Subtle Optical Guidance Line */}
        <p className="shrink-0 text-[11px] sm:text-xs font-semibold text-slate-300 text-center mb-2 max-w-md">
          {zoom > 1
            ? isAr
              ? 'اضغط على كل مستعمرة لوسمها بالعدّاد · اسحب بإصبع واحد لتحريك العدسة المكبّرة'
              : 'Tap each colony to mark & tally · Drag with one finger to pan the magnified dish'
            : isAr
              ? 'اضغط مباشرة على المستعمرات لعدّها بنقرة صوتية، أو استخدم التكبير (1.5× / 2×) للمناطق الكثيفة'
              : 'Tap individual colonies to mark & count with audio click, or zoom (1.5× / 2×) for dense regions'}
        </p>

        {/* Huge Centered Circular Quebec Optical Dish */}
        <div className="relative w-[min(88vw,450px,52dvh)] sm:w-[min(76vw,500px,60dvh)] aspect-square rounded-full bg-slate-900 p-2 sm:p-2.5 border-2 border-slate-700 shadow-[0_0_48px_rgba(6,182,212,0.18)] flex items-center justify-center">
          {/* Dark-field annular light ring */}
          <div className="w-full h-full rounded-full overflow-hidden border-2 border-cyan-400/35 bg-[#0A0F1C] relative">
            <svg
              ref={svgRef}
              data-testid={`${testIdPrefix}-plate-svg`}
              viewBox={`${vbX} ${vbY} ${span} ${span}`}
              direction="ltr"
              style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onPointerCancel={(e) => clearDragState(e.pointerId)}
              onLostPointerCapture={() => clearDragState()}
              className={`w-full h-full select-none touch-none ${
                zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
              }`}
              role="img"
              aria-label={title}
            >
              <defs>
                <radialGradient id={`${testIdPrefix}-darkfield-bg`} cx="50%" cy="50%" r="54%">
                  <stop offset="0%" stopColor="#131C31" />
                  <stop offset="78%" stopColor="#0F172A" />
                  <stop offset="100%" stopColor="#1E293B" />
                </radialGradient>
                <radialGradient id={`${testIdPrefix}-membrane-bg`} cx="50%" cy="50%" r="56%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="82%" stopColor="#F8FAFC" />
                  <stop offset="100%" stopColor="#E2E8F0" />
                </radialGradient>
              </defs>

              {mode === 'membrane' ? (
                <>
                  {/* Gridded 0.45 µm Membrane Illuminated Stage */}
                  <circle cx="0" cy="0" r="102" fill="#FEF3C7" stroke="#64748B" strokeWidth="3" />
                  <circle
                    cx="0"
                    cy="0"
                    r="95"
                    fill={`url(#${testIdPrefix}-membrane-bg)`}
                    stroke="#38BDF8"
                    strokeWidth="2"
                  />

                  {showGrid && (
                    <g opacity="0.58">
                      {[-72, -48, -24, 0, 24, 48, 72].map((pos) => (
                        <React.Fragment key={pos}>
                          <line x1={pos} y1="-93" x2={pos} y2="93" stroke="#94A3B8" strokeWidth="0.75" />
                          <line x1="-93" y1={pos} x2="93" y2={pos} stroke="#94A3B8" strokeWidth="0.75" />
                        </React.Fragment>
                      ))}
                      {['A', 'B', 'C', 'D', 'E', 'F'].map((col, idx) => (
                        <text
                          key={col}
                          x={-60 + idx * 24}
                          y="-62"
                          textAnchor="middle"
                          fontSize="6.5"
                          fontWeight="800"
                          fill="#64748B"
                        >
                          {col}
                        </text>
                      ))}
                    </g>
                  )}

                  {/* Unsmoothed trapped bubble shadows */}
                  {bubbles.map((bub) => (
                    <circle
                      key={bub.id}
                      cx={bub.x * 88}
                      cy={bub.y * 88}
                      r={bub.radius * 1.15}
                      fill="#BAE6FD"
                      opacity="0.34"
                      stroke="#0284C7"
                      strokeWidth="0.8"
                      strokeDasharray="3 2"
                    />
                  ))}
                </>
              ) : (
                <>
                  {/* Dark-Field Quebec Optical Pour-Plate Stage */}
                  <circle
                    cx="0"
                    cy="0"
                    r="102"
                    fill={`url(#${testIdPrefix}-darkfield-bg)`}
                    stroke="#334155"
                    strokeWidth="3"
                  />
                  {/* Subtle glowing amber-agar rim refraction */}
                  <circle
                    cx="0"
                    cy="0"
                    r="95"
                    fill="#FDE68A"
                    fillOpacity="0.09"
                    stroke="#38BDF8"
                    strokeOpacity="0.45"
                    strokeWidth="1.6"
                  />

                  {/* Wolffhügel / Quebec Dark-Field Grid Overlay */}
                  {showGrid && (
                    <g stroke="#94A3B8" strokeOpacity="0.28" strokeWidth="0.65">
                      <line x1="-94" y1="0" x2="94" y2="0" strokeOpacity="0.42" strokeWidth="0.9" />
                      <line x1="0" y1="-94" x2="0" y2="94" strokeOpacity="0.42" strokeWidth="0.9" />
                      {[-60, -30, 30, 60].map((pos) => (
                        <React.Fragment key={pos}>
                          <line x1={pos} y1="-90" x2={pos} y2="90" strokeDasharray="2 2" />
                          <line x1="-90" y1={pos} x2="90" y2={pos} strokeDasharray="2 2" />
                        </React.Fragment>
                      ))}
                      <circle cx="0" cy="0" r="46" fill="none" />
                      <circle cx="0" cy="0" r="76" fill="none" strokeDasharray="3 3" />
                    </g>
                  )}
                </>
              )}

              {/* Rendered Colonies + Glowing Pen Tally Marks */}
              {colonies.map((col) => {
                const cx = col.x * scaleRadius;
                const cy = col.y * scaleRadius;
                const marked = markedSet.has(col.id);
                const isLatest = lastMarkedId === col.id && marked;
                const visualR = mode === 'membrane' ? Math.max(3.6, col.r * 0.85) : Math.max(2.3, col.r * 1.15);

                return (
                  <g
                    key={col.id}
                    data-testid={`${testIdPrefix}-colony-${col.id}`}
                    data-marked={marked ? '1' : '0'}
                  >
                    {marked && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={visualR + (isLatest ? 4.4 : 3.1)}
                        fill={mode === 'membrane' ? '#0EA5E9' : '#10B981'}
                        opacity={isLatest ? 0.36 : 0.24}
                      />
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={visualR}
                      fill={
                        marked
                          ? mode === 'membrane'
                            ? '#0284C7'
                            : '#34D399'
                          : col.fill
                      }
                      stroke={
                        marked
                          ? '#FFFFFF'
                          : col.stroke
                      }
                      strokeWidth={marked ? 1.15 : 0.75}
                    />
                    {/* Crisp optical pen dot + crosshair on counted colony */}
                    {marked && (
                      <g stroke="#FFFFFF" strokeWidth="0.95" strokeLinecap="round">
                        <line x1={cx - 1.9} y1={cy} x2={cx + 1.9} y2={cy} />
                        <line x1={cx} y1={cy - 1.9} x2={cx} y2={cy + 1.9} />
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Zero-colony sterile clarity notice */}
              {colonies.length === 0 && (
                <text
                  x="0"
                  y="4"
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="800"
                  fill={mode === 'membrane' ? '#475569' : '#CBD5E1'}
                >
                  {isAr ? 'لا توجد مستعمرات ظاهرة (0 CFU)' : 'No Visible Colonies (0 CFU)'}
                </text>
              )}
            </svg>

            {/* Quick Recenter chip when zoomed */}
            {zoom > 1 && (
              <button
                type="button"
                onClick={() => handleSetZoom(1)}
                className="absolute bottom-3 left-1/2 -translate-x-1/2 h-7 px-2.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-cyan-400/50 text-cyan-300 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer shadow-md whitespace-nowrap"
              >
                <Maximize2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{isAr ? 'إعادة التوسيط (1×)' : 'Reset View (1×)'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Tactile Instrument Dock (Always 100% Visible with Safe-Area Clearance) */}
      <footer className="shrink-0 border-t border-slate-800 bg-slate-900/95 px-3 sm:px-6 pt-2.5 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="max-w-xl mx-auto flex flex-col gap-2">
          {/* Optical Controls Strip */}
          <div className="flex items-center justify-between gap-1.5 flex-wrap">
            {/* Optical Magnification Segmented Control */}
            <div
              role="group"
              aria-label={isAr ? 'مستوى التكبير البصري' : 'Optical Magnification'}
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800"
            >
              {ZOOM_LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  data-testid={`${testIdPrefix}-zoom-${lvl}`}
                  onClick={() => handleSetZoom(lvl)}
                  className={`h-8 px-2.5 rounded-lg font-lab-mono text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                    zoom === lvl
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  {lvl}×
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              {/* Grid Toggle */}
              <button
                type="button"
                data-testid={`${testIdPrefix}-grid-toggle`}
                onClick={() => {
                  labAudio.playClick();
                  setShowGrid((v) => !v);
                }}
                aria-pressed={showGrid}
                className={`h-10 px-2.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  showGrid
                    ? 'bg-slate-800 border-cyan-500/60 text-cyan-300'
                    : 'bg-slate-950 border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Grid3X3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isAr ? 'الشبكة' : 'Grid'}</span>
              </button>

              {/* Optical Auto-Scan (Food Plate Count 30–300 dense plates) */}
              {onOpticalScan && (
                <button
                  type="button"
                  data-testid={`${testIdPrefix}-optical-scan-btn`}
                  onClick={() => {
                    onOpticalScan();
                  }}
                  className="h-10 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 border border-sky-400/50 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <ScanLine className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isAr ? 'مسح ضوئي' : 'Optical Scan'}</span>
                </button>
              )}

              {/* Clear Marks */}
              <button
                type="button"
                data-testid={`${testIdPrefix}-clear-btn`}
                disabled={liveCount === 0}
                onClick={() => {
                  labAudio.playClick();
                  setLastMarkedId(null);
                  onClearMarks();
                }}
                className="h-10 px-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 disabled:opacity-40 border border-slate-700 text-slate-200 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isAr ? 'تصفير' : 'Clear'}</span>
              </button>
            </div>
          </div>

          {/* Confirm Count Primary CTA */}
          <button
            type="button"
            data-testid={`${testIdPrefix}-confirm-btn`}
            onClick={() => {
              labAudio.playSterileChime();
              onConfirm();
            }}
            className="w-full h-12 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.99] text-slate-950 text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer whitespace-nowrap"
          >
            <CheckCircle2 className="w-4.5 h-4.5 shrink-0" aria-hidden="true" />
            <span className="inline-flex items-center gap-1.5">
              <span>{isAr ? 'تأكيد العدد' : 'Confirm Count'}</span>
              <span dir="ltr" className="font-lab-mono [unicode-bidi:isolate]">
                ({liveCount} {unitLabel})
              </span>
            </span>
          </button>
        </div>
      </footer>
    </div>
  );
}

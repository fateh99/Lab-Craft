import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { ArrowLeft, ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import {
  SURFACE_INDUSTRIES,
  SurfaceHygieneState,
} from '../../engine/surfaceHygieneEngine';
import { useI18n } from '../../i18n/I18nContext';
import {
  Point2D,
  clientToSvgPoint,
  isPointInRect,
} from '../../utils/kineticPointer';

export interface SurfaceHygieneScene1Props {
  state: SurfaceHygieneState;
  onPlaceTemplate: () => void;
  onUncapSwab: () => void;
  onSwabStroke: (dx: number, dy: number) => void;
  onOutsideTemplateViolation: () => void;
  onAdvanceToScene2: () => void;
}

interface StrokeSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  phase: 'horizontal' | 'vertical' | 'diagonal';
}

function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return isMobile;
}

/**
 * Scene 1 — 100% Zero-Button Tactile 10×10 cm (100 cm²) Template Placement
 * & ISO 18593 3-Pass Cross-Hatch Surface Swabbing (Horizontal -> Vertical -> Diagonal).
 */
export function SurfaceHygieneScene1Swab({
  state,
  onPlaceTemplate,
  onUncapSwab,
  onSwabStroke,
  onOutsideTemplateViolation,
  onAdvanceToScene2,
}: SurfaceHygieneScene1Props) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const isMobile = useIsMobileViewport();
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;

  const industry = SURFACE_INDUSTRIES[state.industryId];
  const svgRef = useRef<SVGSVGElement | null>(null);

  const vw = isMobile ? 420 : 880;
  const vh = isMobile ? 560 : 500;

  // Layout geometry tailored cleanly for Desktop (880×500) and Mobile Portrait (420×560)
  // Mobile Top Zone (~58% = y: 50..326): Brushed Stainless-Steel Production Surface
  // Mobile Bottom Zone (~42% = y: 342..546): Spacious Thumb-Friendly Swabbing Kit Tray
  const steelRect = isMobile
    ? { x: 20, y: 52, width: 380, height: 274 }
    : { x: 34, y: 56, width: 516, height: 392 };

  const targetFrameRect = isMobile
    ? { x: 112, y: 92, width: 196, height: 196 }
    : { x: 178, y: 122, width: 228, height: 228 };

  const innerSwabRect = {
    x: targetFrameRect.x + 16,
    y: targetFrameRect.y + 16,
    width: targetFrameRect.width - 32,
    height: targetFrameRect.height - 32,
  };

  const trayRect = isMobile
    ? { x: 18, y: 344, width: 384, height: 202 }
    : { x: 576, y: 56, width: 272, height: 392 };

  // Home positions inside the Tools & Swabbing Kit Tray
  const templateHome = isMobile ? { x: 124, y: 446 } : { x: 712, y: 172 };
  const swabHome = isMobile ? { x: 306, y: 446 } : { x: 712, y: 350 };

  const [dragTool, setDragTool] = useState<'template' | 'swab' | null>(null);
  const [dragPos, setDragPos] = useState<Point2D | null>(null);
  const [trails, setTrails] = useState<StrokeSegment[]>([]);
  const [outsideFlash, setOutsideFlash] = useState(false);
  const [swabSpinDeg, setSwabSpinDeg] = useState(0);

  const lastSwabPtRef = useRef<Point2D | null>(null);
  const lastOutsideWarnMsRef = useRef(0);
  const uncappedStartPtRef = useRef<Point2D | null>(null);

  const toSvg = useCallback(
    (e: React.PointerEvent) =>
      clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vw, vh),
    [vw, vh]
  );

  // Trigger brief red outline flash if swab exits 10×10 cm frame
  const triggerOutsideWarning = useCallback(() => {
    const now = Date.now();
    if (now - lastOutsideWarnMsRef.current < 1350) return;
    lastOutsideWarnMsRef.current = now;
    setOutsideFlash(true);
    onOutsideTemplateViolation();
    window.setTimeout(() => setOutsideFlash(false), 700);
  }, [onOutsideTemplateViolation]);

  const handleTemplatePointerDown = (e: React.PointerEvent<SVGGElement>) => {
    if (state.templatePlaced) return;
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = toSvg(e);
    setDragTool('template');
    setDragPos(pt);
  };

  const handleSwabPointerDown = (e: React.PointerEvent<SVGGElement>) => {
    if (state.swabPassPhase === 'done') return;
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = toSvg(e);
    setDragTool('swab');
    setDragPos(pt);
    lastSwabPtRef.current = pt;
    uncappedStartPtRef.current = pt;
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragTool) return;
    const pt = toSvg(e);
    setDragPos(pt);

    if (dragTool === 'template') {
      const targetCenter = {
        x: targetFrameRect.x + targetFrameRect.width / 2,
        y: targetFrameRect.y + targetFrameRect.height / 2,
      };
      const dist = Math.hypot(pt.x - targetCenter.x, pt.y - targetCenter.y);
      if (dist < 62) {
        onPlaceTemplate();
        setDragTool(null);
        setDragPos(null);
      }
      return;
    }

    if (dragTool === 'swab') {
      // Uncap swab when pulled out of sleeve by > 24 SVG units
      if (!state.swabUncapped && uncappedStartPtRef.current) {
        const pullDist = Math.hypot(
          pt.x - uncappedStartPtRef.current.x,
          pt.y - uncappedStartPtRef.current.y
        );
        if (pullDist >= 24) {
          onUncapSwab();
          if (!state.templatePlaced) {
            // Template wasn't placed yet -> release drag after SOP warning
            setDragTool(null);
            setDragPos(null);
            lastSwabPtRef.current = null;
            return;
          }
        }
      }

      if (state.templatePlaced && state.swabUncapped && state.swabPassPhase !== 'done') {
        const onSteel = isPointInRect(pt, steelRect);
        const insideFrame = isPointInRect(pt, innerSwabRect);
        if (insideFrame) {
          if (lastSwabPtRef.current && isPointInRect(lastSwabPtRef.current, innerSwabRect)) {
            const dx = pt.x - lastSwabPtRef.current.x;
            const dy = pt.y - lastSwabPtRef.current.y;
            const len = Math.hypot(dx, dy);
            if (len >= 3) {
              const phase = state.swabPassPhase;
              onSwabStroke(dx, dy);
              setSwabSpinDeg((prev) => (prev + len * 1.35) % 360);
              setTrails((prev) => [
                ...prev.slice(-115),
                {
                  x1: lastSwabPtRef.current!.x,
                  y1: lastSwabPtRef.current!.y,
                  x2: pt.x,
                  y2: pt.y,
                  phase,
                },
              ]);
              lastSwabPtRef.current = pt;
            }
          } else {
            lastSwabPtRef.current = pt;
          }
        } else if (onSteel) {
          // User dragged swab tip onto stainless steel OUTSIDE the 10×10 cm frame!
          triggerOutsideWarning();
          lastSwabPtRef.current = null;
        } else {
          lastSwabPtRef.current = null;
        }
      }
    }
  };

  const cancelPointer = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    setDragTool(null);
    setDragPos(null);
    lastSwabPtRef.current = null;
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    safeReleasePointerCapture(svgRef.current, e.pointerId);
    if (dragTool === 'template' && dragPos) {
      const targetCenter = {
        x: targetFrameRect.x + targetFrameRect.width / 2,
        y: targetFrameRect.y + targetFrameRect.height / 2,
      };
      if (Math.hypot(dragPos.x - targetCenter.x, dragPos.y - targetCenter.y) < 92) {
        onPlaceTemplate();
      }
    }
    setDragTool(null);
    setDragPos(null);
    lastSwabPtRef.current = null;
    uncappedStartPtRef.current = null;
  };

  // Current guidance text for the header banner
  const getInstruction = (): string => {
    if (!state.templatePlaced) {
      return isAr
        ? '١. اسحب إطار التحديد المعقّم (10×10 سم) وثبّته على سطح الفولاذ'
        : '1. Drag the sterile 10×10 cm template flat onto the steel surface';
    }
    if (!state.swabUncapped) {
      return isAr
        ? '٢. اسحب المسحة المعقّمة للخارج من غلافها ثم امسح داخل الإطار'
        : '2. Pull the sterile swab out of its sleeve and place inside the frame';
    }
    if (state.swabPassPhase === 'horizontal') {
      return isAr
        ? '٣-أ. امسح بزاوية 30° بحركات أفقية متتالية (يميناً ويساراً) داخل المربع'
        : '3A. Scrub horizontally (left ↔ right) at 30° inside the 100 cm² zone';
    }
    if (state.swabPassPhase === 'vertical') {
      return isAr
        ? '٣-ب. الآن امسح بحركات عمودية متعامدة (أعلى ↔ أسفل) داخل الإطار'
        : '3B. Now scrub vertically (up ↕ down) perpendicular to Pass 1';
    }
    if (state.swabPassPhase === 'diagonal') {
      return isAr
        ? '٣-ج. أكمِل المسح بحركات قُطرية مائلة (↗↙) مع تدوير رأس المسحة'
        : '3C. Complete Pass 3 with diagonal strokes (↗↙) rotating the swab tip';
    }
    return isAr
      ? 'اكتمل المسح المتقاطع وفق ISO 18593 بنسبة 100% — انتقل إلى التحليل'
      : 'ISO 18593 3-pass cross-hatch swabbing complete (100%) — proceed to assay';
  };

  const templateCenter =
    dragTool === 'template' && dragPos
      ? dragPos
      : state.templatePlaced
      ? {
          x: targetFrameRect.x + targetFrameRect.width / 2,
          y: targetFrameRect.y + targetFrameRect.height / 2,
        }
      : templateHome;

  const swabCenter =
    dragTool === 'swab' && dragPos ? dragPos : swabHome;

  const passBadgeColor = (done: boolean, active: boolean) =>
    done
      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
      : active
      ? 'bg-sky-100 text-sky-900 border-sky-400 ring-1 ring-sky-300'
      : 'bg-slate-100 text-slate-500 border-slate-200';

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-50 overflow-hidden">
      {/* Compact Top Instruction Strip */}
      <div className="shrink-0 px-3 sm:px-4 py-1.5 sm:py-2 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="shrink-0 px-2 py-0.5 rounded-md bg-sky-100 text-sky-900 text-xs font-extrabold">
            {isAr ? 'المرحلة ١' : 'Scene 1'}
          </span>
          <p className="text-xs sm:text-sm font-bold text-slate-800 truncate">
            {getInstruction()}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${passBadgeColor(
              state.horizontalProgress >= 1,
              state.templatePlaced && state.swabPassPhase === 'horizontal'
            )}`}
          >
            {isAr ? 'أفقي ↔' : 'Horiz ↔'} {Math.round(state.horizontalProgress * 100)}%
          </span>
          <span
            className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${passBadgeColor(
              state.verticalProgress >= 1,
              state.swabPassPhase === 'vertical'
            )}`}
          >
            {isAr ? 'عمودي ↕' : 'Vert ↕'} {Math.round(state.verticalProgress * 100)}%
          </span>
          <span
            className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${passBadgeColor(
              state.diagonalProgress >= 1,
              state.swabPassPhase === 'diagonal'
            )}`}
          >
            {isAr ? 'قطري ↗' : 'Diag ↗'} {Math.round(state.diagonalProgress * 100)}%
          </span>
        </div>
      </div>

      {/* Main Tactile Interactive SVG Stage */}
      <div className="relative flex-1 min-h-0 w-full flex items-center justify-center p-1 sm:p-2 overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vw} ${vh}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={cancelPointer}
          onLostPointerCapture={() => cancelPointer()}
          data-testid="surface-scene1-svg"
          className="w-full h-full max-w-[960px] select-none touch-none"
        >
          <defs>
            {/* Brushed Stainless-Steel 316L / 304 Surface Gradient */}
            <linearGradient id="shSteelGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#d8e1ea" />
              <stop offset="32%" stopColor="#eef3f8" />
              <stop offset="56%" stopColor="#c7d3df" />
              <stop offset="78%" stopColor="#e6edf4" />
              <stop offset="100%" stopColor="#b9c7d6" />
            </linearGradient>

            <linearGradient id="shSteelSheen" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.42" />
              <stop offset="38%" stopColor="#ffffff" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#334155" stopOpacity="0.12" />
            </linearGradient>

            {/* Horizontal Brushed Steel Grain Pattern */}
            <pattern id="shBrushedGrain" width="40" height="6" patternUnits="userSpaceOnUse">
              <line x1="0" y1="1.5" x2="40" y2="1.5" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="0.7" />
              <line x1="0" y1="4.5" x2="40" y2="4.5" stroke="#64748b" strokeOpacity="0.14" strokeWidth="0.6" />
            </pattern>

            {/* Translucent Amber Luciferin-Luciferase Bulb Gradient */}
            <linearGradient id="shAmberBulb" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#f59e0b" />
              <stop offset="42%" stopColor="#fde68a" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>

            {/* Glass Specular Gradient for Swab Sleeve */}
            <linearGradient id="shTubeGlass" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.82" />
              <stop offset="30%" stopColor="#ffffff" stopOpacity="0.95" />
              <stop offset="72%" stopColor="#bae6fd" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.78" />
            </linearGradient>

            <filter id="shSoftShadow" x="-15%" y="-15%" width="130%" height="135%">
              <feDropShadow dx="0" dy="3" stdDeviation="3.5" floodColor="#0f172a" floodOpacity="0.16" />
            </filter>
          </defs>

          {/* Subtle Cleanroom Bench Backdrop */}
          <rect x="0" y="0" width={vw} height={vh} rx="14" fill="#f1f5f9" />

          {/* Header Bar Inside SVG Canvas (Centered for flawless RTL/LTR parity) */}
          <text
            x={steelRect.x + steelRect.width / 2}
            y={steelRect.y - 14}
            fill="#0f172a"
            fontSize={isMobile ? 14 : 15}
            fontWeight="800"
            textAnchor="middle"
          >
            {isAr
              ? `منطقة أخذ العينة — \u2066${industry.alloyGrade}\u2069 (\u206610×10 cm\u2069)`
              : `${industry.alloyGrade} — Production Line Sampling Zone`}
          </text>

          {/* ================= TOP / LEFT ZONE: BRUSHED STAINLESS-STEEL SURFACE ================= */}
          <g data-tour="sh-template" filter="url(#shSoftShadow)">
            <rect
              x={steelRect.x}
              y={steelRect.y}
              width={steelRect.width}
              height={steelRect.height}
              rx="16"
              fill="url(#shSteelGrad)"
              stroke={outsideFlash ? '#dc2626' : '#94a3b8'}
              strokeWidth={outsideFlash ? 3.5 : 2}
            />
            <rect
              x={steelRect.x}
              y={steelRect.y}
              width={steelRect.width}
              height={steelRect.height}
              rx="16"
              fill="url(#shBrushedGrain)"
            />
            <rect
              x={steelRect.x}
              y={steelRect.y}
              width={steelRect.width}
              height={steelRect.height}
              rx="16"
              fill="url(#shSteelSheen)"
            />

            {/* Subtle Welded Sanitary Seam across stainless equipment */}
            <line
              x1={steelRect.x + 12}
              y1={steelRect.y + steelRect.height * 0.22}
              x2={steelRect.x + steelRect.width - 12}
              y2={steelRect.y + steelRect.height * 0.22}
              stroke="#64748b"
              strokeOpacity="0.32"
              strokeWidth="2"
              strokeDasharray="6 3"
            />
            <line
              x1={steelRect.x + 12}
              y1={steelRect.y + steelRect.height * 0.22 + 2}
              x2={steelRect.x + steelRect.width - 12}
              y2={steelRect.y + steelRect.height * 0.22 + 2}
              stroke="#ffffff"
              strokeOpacity="0.55"
              strokeWidth="1.2"
            />

            {/* Corner Cleanroom Flange Bolts */}
            {[
              [steelRect.x + 18, steelRect.y + 18],
              [steelRect.x + steelRect.width - 18, steelRect.y + 18],
              [steelRect.x + 18, steelRect.y + steelRect.height - 18],
              [steelRect.x + steelRect.width - 18, steelRect.y + steelRect.height - 18],
            ].map(([bx, by], idx) => (
              <g key={idx}>
                <circle cx={bx} cy={by} r="6" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.2" />
                <circle cx={bx - 1.2} cy={by - 1.2} r="2.2" fill="#f8fafc" />
              </g>
            ))}

            {/* Engraved Alloy & CIP Status Tag on Stainless Plate */}
            <g transform={`translate(${steelRect.x + 14}, ${steelRect.y + steelRect.height - 28})`}>
              <rect x="0" y="0" width={isMobile ? 132 : 162} height="20" rx="5" fill="#0f172a" fillOpacity="0.78" />
              <text
                x={isMobile ? 66 : 81}
                y="14"
                textAnchor="middle"
                fill="#e2e8f0"
                fontSize="11"
                fontWeight="700"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="isolate"
              >
                {isAr ? `${industry.alloyGrade} · فحص CIP` : `${industry.alloyGrade} · CIP VERIFY`}
              </text>
            </g>

            {/* Target Ghost Guide before Template Placement */}
            {!state.templatePlaced && (
              <g>
                <rect
                  x={targetFrameRect.x}
                  y={targetFrameRect.y}
                  width={targetFrameRect.width}
                  height={targetFrameRect.height}
                  rx="8"
                  fill="#0284c7"
                  fillOpacity="0.08"
                  stroke="#0284c7"
                  strokeWidth="2.5"
                  strokeDasharray="8 6"
                />
                <text
                  x={targetFrameRect.x + targetFrameRect.width / 2}
                  y={targetFrameRect.y + targetFrameRect.height / 2 - 6}
                  textAnchor="middle"
                  fill="#0369a1"
                  fontSize={isMobile ? 15 : 16}
                  fontWeight="800"
                  direction="ltr"
                >
                  10 × 10 cm (100 cm²)
                </text>
                <text
                  x={targetFrameRect.x + targetFrameRect.width / 2}
                  y={targetFrameRect.y + targetFrameRect.height / 2 + 16}
                  textAnchor="middle"
                  fill="#0369a1"
                  fontSize="12"
                  fontWeight="700"
                >
                  {isAr ? 'اسحب إطار التحديد هنا' : 'Drop sterile template here'}
                </text>
              </g>
            )}

            {/* Seated 10×10 cm Sterile Delimiting Template + Directional Guides + Swab Trails */}
            {state.templatePlaced && (
              <g data-testid="seated-template">
                {/* Outer Polypropylene Template Frame */}
                <path
                  d={`M ${targetFrameRect.x} ${targetFrameRect.y} H ${
                    targetFrameRect.x + targetFrameRect.width
                  } V ${targetFrameRect.y + targetFrameRect.height} H ${
                    targetFrameRect.x
                  } Z M ${innerSwabRect.x} ${innerSwabRect.y} V ${
                    innerSwabRect.y + innerSwabRect.height
                  } H ${innerSwabRect.x + innerSwabRect.width} V ${innerSwabRect.y} Z`}
                  fillRule="evenodd"
                  fill="#f8fafc"
                  stroke={outsideFlash ? '#dc2626' : '#0284c7'}
                  strokeWidth="2.2"
                />

                {/* Top & Left Millimeter Ruler Ticks on Frame */}
                {[0, 1, 2, 3, 4, 5].map((t) => {
                  const tx = innerSwabRect.x + (t / 5) * innerSwabRect.width;
                  const ty = innerSwabRect.y + (t / 5) * innerSwabRect.height;
                  return (
                    <g key={t}>
                      <line
                        x1={tx}
                        y1={targetFrameRect.y + 10}
                        x2={tx}
                        y2={innerSwabRect.y}
                        stroke="#0369a1"
                        strokeWidth="1.3"
                      />
                      <line
                        x1={targetFrameRect.x + 10}
                        y1={ty}
                        x2={innerSwabRect.x}
                        y2={ty}
                        stroke="#0369a1"
                        strokeWidth="1.3"
                      />
                    </g>
                  );
                })}

                {/* Frame Label (100 cm²) */}
                <text
                  x={targetFrameRect.x + targetFrameRect.width / 2}
                  y={targetFrameRect.y + 12}
                  textAnchor="middle"
                  fill="#0f172a"
                  fontSize="11"
                  fontWeight="800"
                  direction="ltr"
                >
                  10 × 10 cm · 100 cm² · ISO 18593
                </text>

                {/* Subtle Directional Guide Arrows for Active Pass */}
                {state.swabPassPhase === 'horizontal' && (
                  <g opacity="0.52">
                    {[0.25, 0.5, 0.75].map((ratio, idx) => {
                      const y = innerSwabRect.y + innerSwabRect.height * ratio;
                      return (
                        <line
                          key={idx}
                          x1={innerSwabRect.x + 14}
                          y1={y}
                          x2={innerSwabRect.x + innerSwabRect.width - 14}
                          y2={y}
                          stroke="#0284c7"
                          strokeWidth="2.2"
                          strokeDasharray="6 5"
                        />
                      );
                    })}
                    <text
                      x={innerSwabRect.x + innerSwabRect.width / 2}
                      y={innerSwabRect.y + innerSwabRect.height - 10}
                      textAnchor="middle"
                      fill="#0369a1"
                      fontSize="12"
                      fontWeight="800"
                    >
                      {isAr ? 'المسار ١: أفقي ↔' : 'Pass 1: Horizontal ↔'}
                    </text>
                  </g>
                )}

                {state.swabPassPhase === 'vertical' && (
                  <g opacity="0.52">
                    {[0.25, 0.5, 0.75].map((ratio, idx) => {
                      const x = innerSwabRect.x + innerSwabRect.width * ratio;
                      return (
                        <line
                          key={idx}
                          x1={x}
                          y1={innerSwabRect.y + 14}
                          x2={x}
                          y2={innerSwabRect.y + innerSwabRect.height - 14}
                          stroke="#059669"
                          strokeWidth="2.2"
                          strokeDasharray="6 5"
                        />
                      );
                    })}
                    <text
                      x={innerSwabRect.x + innerSwabRect.width / 2}
                      y={innerSwabRect.y + innerSwabRect.height - 10}
                      textAnchor="middle"
                      fill="#047857"
                      fontSize="12"
                      fontWeight="800"
                    >
                      {isAr ? 'المسار ٢: عمودي ↕' : 'Pass 2: Vertical ↕'}
                    </text>
                  </g>
                )}

                {state.swabPassPhase === 'diagonal' && (
                  <g opacity="0.52">
                    <line
                      x1={innerSwabRect.x + 16}
                      y1={innerSwabRect.y + innerSwabRect.height - 16}
                      x2={innerSwabRect.x + innerSwabRect.width - 16}
                      y2={innerSwabRect.y + 16}
                      stroke="#d97706"
                      strokeWidth="2.4"
                      strokeDasharray="6 5"
                    />
                    <line
                      x1={innerSwabRect.x + 16}
                      y1={innerSwabRect.y + innerSwabRect.height * 0.58}
                      x2={innerSwabRect.x + innerSwabRect.width * 0.58}
                      y2={innerSwabRect.y + 16}
                      stroke="#d97706"
                      strokeWidth="2"
                      strokeDasharray="6 5"
                    />
                    <line
                      x1={innerSwabRect.x + innerSwabRect.width * 0.42}
                      y1={innerSwabRect.y + innerSwabRect.height - 16}
                      x2={innerSwabRect.x + innerSwabRect.width - 16}
                      y2={innerSwabRect.y + innerSwabRect.height * 0.42}
                      stroke="#d97706"
                      strokeWidth="2"
                      strokeDasharray="6 5"
                    />
                    <text
                      x={innerSwabRect.x + innerSwabRect.width / 2}
                      y={innerSwabRect.y + innerSwabRect.height - 10}
                      textAnchor="middle"
                      fill="#b45309"
                      fontSize="12"
                      fontWeight="800"
                    >
                      {isAr ? 'المسار ٣: قطري ↗↙ (تدوير)' : 'Pass 3: Diagonal ↗↙ (Rotate)'}
                    </text>
                  </g>
                )}

                {/* Live Wet Swabbing Trails Inside the 10×10 cm Aperture */}
                {trails.map((seg, idx) => (
                  <line
                    key={idx}
                    x1={seg.x1}
                    y1={seg.y1}
                    x2={seg.x2}
                    y2={seg.y2}
                    stroke={
                      seg.phase === 'horizontal'
                        ? '#0284c7'
                        : seg.phase === 'vertical'
                        ? '#059669'
                        : '#d97706'
                    }
                    strokeOpacity="0.45"
                    strokeWidth="7"
                    strokeLinecap="round"
                  />
                ))}

                {/* 100% Swab Coverage Badge inside Frame */}
                {state.swabPassPhase === 'done' && (
                  <g>
                    <rect
                      x={innerSwabRect.x + 14}
                      y={innerSwabRect.y + innerSwabRect.height / 2 - 22}
                      width={innerSwabRect.width - 28}
                      height="44"
                      rx="10"
                      fill="#ecfdf5"
                      stroke="#10b981"
                      strokeWidth="2"
                    />
                    <text
                      x={innerSwabRect.x + innerSwabRect.width / 2}
                      y={innerSwabRect.y + innerSwabRect.height / 2 + 5}
                      textAnchor="middle"
                      fill="#047857"
                      fontSize="14"
                      fontWeight="800"
                    >
                      {isAr ? 'اكتمل المسح ١٠٠٪ ✓' : '100% Swabbed ✓'}
                    </text>
                  </g>
                )}
              </g>
            )}

            {/* Overall Coverage Bar on Steel Bench Top-Right */}
            <g
              transform={`translate(${steelRect.x + steelRect.width - (isMobile ? 128 : 152)}, ${
                steelRect.y + 12
              })`}
            >
              <rect
                x="0"
                y="0"
                width={isMobile ? 114 : 138}
                height="24"
                rx="8"
                fill="#ffffff"
                fillOpacity="0.92"
                stroke="#cbd5e1"
              />
              <rect
                x="4"
                y="16"
                width={(isMobile ? 106 : 130) * (state.swabCoveragePct / 100)}
                height="4"
                rx="2"
                fill={state.swabCoveragePct >= 100 ? '#10b981' : '#0284c7'}
              />
              <text
                x={isMobile ? 57 : 69}
                y="12"
                textAnchor="middle"
                fill="#0f172a"
                fontSize="11"
                fontWeight="800"
                direction="ltr"
              >
                ISO 18593 · {state.swabCoveragePct}%
              </text>
            </g>
          </g>

          {/* ================= BOTTOM / RIGHT ZONE: TOOLS & SWABBING KIT TRAY ================= */}
          <g data-tour="sh-swab">
            <rect
              x={trayRect.x}
              y={trayRect.y}
              width={trayRect.width}
              height={trayRect.height}
              rx="16"
              fill="#ffffff"
              stroke="#cbd5e1"
              strokeWidth="1.8"
            />
            <text
              x={trayRect.x + trayRect.width / 2}
              y={trayRect.y + 24}
              textAnchor="middle"
              fill="#0f172a"
              fontSize={isMobile ? 14 : 15}
              fontWeight="800"
            >
              {isAr ? 'صينية عدة المسح المعقّمة' : 'Sterile Swabbing Kit Tray'}
            </text>

            {/* Slot 1: 10×10 cm Sterile Delimiting Template */}
            <rect
              x={templateHome.x - 78}
              y={templateHome.y - 68}
              width="156"
              height="136"
              rx="12"
              fill="#f8fafc"
              stroke={state.templatePlaced ? '#bbf7d0' : '#bae6fd'}
              strokeWidth="1.6"
              strokeDasharray={state.templatePlaced ? 'none' : '5 4'}
            />
            <text
              x={templateHome.x}
              y={templateHome.y + 58}
              textAnchor="middle"
              fill="#334155"
              fontSize="12"
              fontWeight="700"
            >
              {state.templatePlaced
                ? isAr
                  ? 'مُثبّت على السطح ✓'
                  : 'Seated on Surface ✓'
                : isAr
                ? 'إطار التحديد \u206610×10 cm\u2069'
                : '10×10 cm Template'}
            </text>

            {/* Draggable Template Icon when not yet seated */}
            {!state.templatePlaced && (
              <g
                transform={`translate(${templateCenter.x}, ${
                  dragTool === 'template' && dragPos ? templateCenter.y : templateCenter.y - 12
                })`}
                onPointerDown={handleTemplatePointerDown}
                data-testid="draggable-template"
                className="cursor-grab active:cursor-grabbing"
                filter="url(#shSoftShadow)"
              >
                <rect
                  x="-42"
                  y="-42"
                  width="84"
                  height="84"
                  rx="8"
                  fill="#ffffff"
                  stroke="#0284c7"
                  strokeWidth="3"
                />
                <rect
                  x="-29"
                  y="-29"
                  width="58"
                  height="58"
                  rx="3"
                  fill="#e0f2fe"
                  fillOpacity="0.45"
                  stroke="#0369a1"
                  strokeWidth="1.5"
                />
                <text
                  x="0"
                  y="-2"
                  textAnchor="middle"
                  fill="#0369a1"
                  fontSize="12.5"
                  fontWeight="800"
                  direction="ltr"
                >
                  10×10 cm
                </text>
                <text
                  x="0"
                  y="14"
                  textAnchor="middle"
                  fill="#0284c7"
                  fontSize="11"
                  fontWeight="700"
                  direction="ltr"
                >
                  100 cm²
                </text>
              </g>
            )}

            {/* Slot 2: Sterile ATP Snap-Valve / ISO 18593 Swab */}
            <rect
              x={swabHome.x - 78}
              y={swabHome.y - 68}
              width="156"
              height="136"
              rx="12"
              fill="#f8fafc"
              stroke={state.swabPassPhase === 'done' ? '#bbf7d0' : '#fde68a'}
              strokeWidth="1.6"
              strokeDasharray={state.swabPassPhase === 'done' ? 'none' : '5 4'}
            />

            {/* Empty Sterile Sleeve resting in tray once swab is uncapped */}
            <g transform={`translate(${swabHome.x - 24}, ${swabHome.y - 16})`}>
              <rect
                x="-10"
                y="-38"
                width="20"
                height="76"
                rx="10"
                fill="url(#shTubeGlass)"
                stroke="#0284c7"
                strokeWidth="1.5"
              />
              <rect x="-12" y="-40" width="24" height="8" rx="3" fill="#0ea5e9" />
              <line x1="-4" y1="-28" x2="-4" y2="30" stroke="#ffffff" strokeWidth="2" strokeOpacity="0.7" />
            </g>

            <text
              x={swabHome.x}
              y={swabHome.y + 58}
              textAnchor="middle"
              fill="#334155"
              fontSize="12"
              fontWeight="700"
            >
              {state.method === 'atp'
                ? isAr
                  ? 'مسحة ATP بصمام الكسر'
                  : 'ATP Snap-Valve Swab'
                : isAr
                ? 'مسحة ISO 18593 المعقّمة'
                : 'ISO 18593 Sterile Swab'}
            </text>

            {/* Draggable High-Detail Layered Swab */}
            <g
              transform={`translate(${swabCenter.x}, ${
                dragTool === 'swab' && dragPos ? swabCenter.y : swabCenter.y - 12
              }) ${
                dragTool === 'swab' && state.swabUncapped ? 'rotate(-30)' : 'rotate(0)'
              }`}
              onPointerDown={handleSwabPointerDown}
              data-testid="draggable-swab"
              className={
                state.swabPassPhase === 'done'
                  ? 'opacity-70'
                  : 'cursor-grab active:cursor-grabbing'
              }
              filter="url(#shSoftShadow)"
            >
              {/* Invisible generous hit-target for effortless mobile thumb grab */}
              <rect x="-34" y="-56" width="68" height="112" fill="transparent" />

              {/* Top Handle / Amber Luciferin-Luciferase Snap-Valve Bulb (ATP) or Sterile Cap (Culture) */}
              {state.method === 'atp' ? (
                <g>
                  <rect
                    x="-11"
                    y="-52"
                    width="22"
                    height="28"
                    rx="9"
                    fill="url(#shAmberBulb)"
                    stroke="#b45309"
                    strokeWidth="1.4"
                  />
                  {/* Snap-Valve neck */}
                  <rect x="-6" y="-26" width="12" height="10" rx="2" fill="#0284c7" />
                  <line x1="-4" y1="-46" x2="-4" y2="-30" stroke="#ffffff" strokeWidth="2" strokeOpacity="0.65" />
                </g>
              ) : (
                <g>
                  <rect
                    x="-10"
                    y="-50"
                    width="20"
                    height="26"
                    rx="6"
                    fill="#0284c7"
                    stroke="#0369a1"
                    strokeWidth="1.4"
                  />
                  <line x1="-5" y1="-44" x2="-5" y2="-28" stroke="#7dd3fc" strokeWidth="2" />
                </g>
              )}

              {/* Swab Shaft */}
              <rect
                x="-2.5"
                y="-18"
                width="5"
                height="50"
                rx="2"
                fill="#f8fafc"
                stroke="#94a3b8"
                strokeWidth="1"
              />

              {/* Flocked Swab Tip (shows subtle rotational texture during diagonal pass) */}
              <ellipse
                cx="0"
                cy="38"
                rx="7.5"
                ry="12"
                fill={state.swabCoveragePct >= 100 ? '#fef3c7' : '#ffffff'}
                stroke="#64748b"
                strokeWidth="1.3"
              />
              <line
                x1={Math.cos((swabSpinDeg * Math.PI) / 180) * -4}
                y1="32"
                x2={Math.cos((swabSpinDeg * Math.PI) / 180) * 4}
                y2="44"
                stroke="#94a3b8"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            </g>
          </g>
        </svg>
      </div>

      {/* Bottom Navigation Bar (Only appears once 100% 3-pass swabbing is complete — NAVIGATION category) */}
      {state.swabPassPhase === 'done' && (
        <div className="shrink-0 px-3 sm:px-4 py-2.5 bg-emerald-50 border-t border-emerald-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-emerald-900 text-xs sm:text-sm font-bold min-w-0">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="truncate">
              {state.method === 'atp'
                ? isAr
                  ? 'المسحة جاهزة لتفعيل صمام ATP وقياس RLU'
                  : 'Swab ready for ATP Snap-Valve activation & RLU luminometry'
                : isAr
                ? 'المسحة جاهزة للتفريغ في مرق التعادل (10 mL) والزرع'
                : 'Swab ready for 10 mL neutralizer elution & spread plating'}
            </span>
          </div>
          <button
            type="button"
            onClick={onAdvanceToScene2}
            data-testid="sh-advance-scene2-btn"
            className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-extrabold shadow-sm transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {state.method === 'atp'
                ? isAr
                  ? 'المرحلة ٢: قياس ATP'
                  : 'Scene 2: ATP Assay'
                : isAr
                ? 'المرحلة ٢: التعادل والزرع'
                : 'Scene 2: Neutralize & Culture'}
            </span>
            <ForwardIcon className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

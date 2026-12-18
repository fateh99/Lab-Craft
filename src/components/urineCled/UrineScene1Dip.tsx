import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { URINE_ORDERS, UrineCultureState } from '../../engine/urineCledEngine';
import { useI18n } from '../../i18n/I18nContext';
import {
  Point2D,
  advanceAlternatingRock,
  clientToSvgPoint,
  createRockTracker,
} from '../../utils/kineticPointer';

export interface UrineScene1DipProps {
  state: UrineCultureState;
  onSwirlCup: (deltaPct: number) => void;
  onUncapCup: () => void;
  onDipLoop: (angleDeg: number, depthPct: number) => void;
  onAdvanceToScene2: () => void;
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
 * Scene 1 — 100% Zero-Button Tactile Urine Mixing & Vertical 90° Meniscus Dip.
 * Enforces:
 * - Swirl/invert closed cup before uncapping (resuspends settled bacteria)
 * - Swipe screw cap off
 * - Lower sterile calibrated loop vertically (90°) just beneath the liquid meniscus
 *   (deep shaft plunge or steep tilt triggers Volume Overestimation SOP warning).
 */
export function UrineScene1Dip({
  state,
  onSwirlCup,
  onUncapCup,
  onDipLoop,
  onAdvanceToScene2,
}: UrineScene1DipProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const isMobile = useIsMobileViewport();
  const order = URINE_ORDERS[state.orderId];
  const svgRef = useRef<SVGSVGElement | null>(null);

  const vw = isMobile ? 420 : 880;
  const vh = isMobile ? 560 : 500;

  // Top Zone (~58%): Urine Specimen Cup + Live Vertical 90° Angle & Depth Gauge
  const cupPos = isMobile ? { x: 148, y: 196 } : { x: 318, y: 188 };
  const gaugePos = isMobile ? { x: 320, y: 186 } : { x: 632, y: 184 };
  // Liquid meniscus surface Y in SVG space
  const meniscusY = cupPos.y - 16;

  // Bottom Zone (~42%): Color-Coded Sterile Calibrated Loop Tray
  const loopHome = isMobile ? { x: 210, y: 432 } : { x: 440, y: 404 };

  const [dragTool, setDragTool] = useState<'cup' | 'cap' | 'loop' | null>(null);
  const [dragPos, setDragPos] = useState<Point2D | null>(null);
  const [capStartPos, setCapStartPos] = useState<Point2D | null>(null);
  const [cupTiltDeg, setCupTiltDeg] = useState(0);
  const [sloshPx, setSloshPx] = useState(0);
  const [liveAngleDeg, setLiveAngleDeg] = useState(90);
  const [liveDepthPct, setLiveDepthPct] = useState(0);

  const rockRef = useRef(createRockTracker());
  const lastWarningMsRef = useRef(0);
  const enteredFromAboveRef = useRef(false);

  const toSvg = useCallback(
    (e: React.PointerEvent) =>
      clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vw, vh),
    [vw, vh]
  );

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragTool) return;
    const pt = toSvg(e);
    setDragPos(pt);

    if (dragTool === 'cup') {
      if (!state.capOpen && !state.mixed) {
        const res = advanceAlternatingRock(rockRef.current, pt.x, cupPos.x, 18);
        rockRef.current = res.next;
        setCupTiltDeg(res.next.tiltDeg * 1.6);
        setSloshPx(res.next.sloshOffsetPx);
        if (res.rockTriggered) {
          onSwirlCup(22);
        }
      }
      return;
    }

    if (dragTool === 'cap') {
      if (!state.capOpen && capStartPos) {
        const dx = pt.x - capStartPos.x;
        const dy = pt.y - capStartPos.y;
        if (dy < -24 || Math.abs(dx) > 36) {
          onUncapCup();
          setDragTool(null);
          setDragPos(null);
          setCapStartPos(null);
        }
      }
      return;
    }

    if (dragTool === 'loop') {
      // Loop eyelet is at the bottom tip of the vertical loop handle (y + 44)
      const tipPt = { x: pt.x, y: pt.y + 44 };
      const dxMouth = tipPt.x - cupPos.x;

      // Require loop tip to pass above the open cup rim/meniscus before dipping
      // so dragging straight up from the bottom tray never triggers a false deep-plunge error
      if (tipPt.y <= meniscusY + 4 && Math.abs(dxMouth) < 88) {
        enteredFromAboveRef.current = true;
      }

      const inCupCorridor =
        enteredFromAboveRef.current &&
        Math.abs(dxMouth) < 62 &&
        tipPt.y > cupPos.y - 76 &&
        tipPt.y < cupPos.y + 82;

      if (inCupCorridor) {
        // Angle relative to vertical 90° derived from horizontal centering over cup mouth
        const angle = Math.max(52, Math.min(128, Math.round(90 - dxMouth * 0.48)));
        const depth = Math.max(0, Math.min(100, Math.round(((tipPt.y - meniscusY) / 68) * 100)));
        setLiveAngleDeg(angle);
        setLiveDepthPct(depth);

        const now = Date.now();
        if (state.capOpen && !state.loopDipped && depth >= 12) {
          if (depth >= 14 && depth <= 52 && Math.abs(90 - angle) <= 14) {
            onDipLoop(angle, depth);
          } else if ((depth > 62 || Math.abs(90 - angle) > 16) && now - lastWarningMsRef.current > 850) {
            lastWarningMsRef.current = now;
            onDipLoop(angle, depth);
          }
        }
      } else {
        setLiveAngleDeg(90);
        setLiveDepthPct(0);
      }
    }
  };

  const handlePointerUp = () => {
    setDragTool(null);
    setDragPos(null);
    setCapStartPos(null);
    setCupTiltDeg(0);
    setSloshPx(0);
    enteredFromAboveRef.current = false;
    if (!state.loopDipped) {
      setLiveAngleDeg(90);
      setLiveDepthPct(0);
    }
  };

  const getInstruction = (): string => {
    if (!state.mixed && !state.capOpen) {
      return isAr
        ? `١. أمسك كوب عينة البول المغلق وحرّكه يميناً ويساراً بلطف لإعادة تعليق الجراثيم (${state.mixPct}%)`
        : `1. Grab & swirl the closed urine specimen cup gently to resuspend settled bacteria (${state.mixPct}%)`;
    }
    if (!state.capOpen) {
      return isAr
        ? '٢. اسحب الغطاء اللولبي للأعلى لفتح كوب عينة البول المعقّم'
        : '2. Swipe the screw cap upward to open the sterile urine specimen cup';
    }
    if (!state.loopDipped) {
      return isAr
        ? `٣. أمسك اللوب المعايَر (${order.loopVolumeUl} µL) وأدخله عمودياً (90°) تحت سطح البول مباشرةً لالتقاط الغشاء المعايَر`
        : `3. Lower the ${order.loopVolumeUl} µL calibrated loop vertically (90°) just beneath the urine meniscus`;
    }
    return isAr
      ? `تم التقاط الغشاء المعايَر (${order.loopVolumeUl} µL) بنجاح ✓ — انتقل الآن للتخطيط الكمي على CLED Agar`
      : `Calibrated ${order.loopVolumeUl} µL film captured ✓ — proceed to Quantitative CLED Streaking`;
  };

  const renderLoopPos = dragTool === 'loop' && dragPos ? dragPos : loopHome;
  const displayAngleDeg = state.loopDipped ? 90 : liveAngleDeg;
  const displayDepthPct = state.loopDipped ? 32 : liveDepthPct;
  const loopTiltVisual = dragTool === 'loop' ? (90 - displayAngleDeg) * 0.7 : 0;
  const angleGood = Math.abs(90 - displayAngleDeg) <= 13;
  const depthGood = state.loopDipped || (displayDepthPct >= 10 && displayDepthPct <= 50);
  const depthTooDeep = !state.loopDipped && displayDepthPct > 60;

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-50 overflow-hidden">
      {/* Compact Instruction Bar */}
      <div className="shrink-0 px-3 sm:px-4 py-1.5 sm:py-2 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="shrink-0 px-2 py-0.5 rounded-md bg-teal-100 text-teal-900 text-xs font-extrabold">
            {isAr ? 'المرحلة ١ · المزج والغمس العمودي' : 'Scene 1 · Mix & 90° Vertical Dip'}
          </span>
          <p className="text-xs sm:text-sm font-bold text-slate-800 leading-snug">
            {getInstruction()}
          </p>
        </div>
        <span
          className="shrink-0 hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-800 text-xs font-mono font-bold"
          dir="ltr"
        >
          {order.loopVolumeUl} µL (×{order.multiplier.toLocaleString('en-US')})
        </span>
      </div>

      {/* Main Tactile SVG Stage */}
      <div className="relative flex-1 min-h-0 w-full flex items-center justify-center bg-[#f1f5f9] p-0.5 sm:p-2 overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vw} ${vh}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          data-testid="urine-scene1-svg"
          className="w-full h-full max-w-[960px] select-none touch-none"
        >
          <defs>
            <linearGradient id="urineLiquidGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" stopOpacity="0.88" />
              <stop offset="55%" stopColor="#facc15" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#ca8a04" stopOpacity="0.86" />
            </linearGradient>
            <linearGradient id="cupPlasticGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.7" />
              <stop offset="30%" stopColor="#f8fafc" stopOpacity="0.32" />
              <stop offset="85%" stopColor="#e2e8f0" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#cbd5e1" stopOpacity="0.65" />
            </linearGradient>
            <filter id="urineShadow1" x="-15%" y="-15%" width="130%" height="135%">
              <feDropShadow dx="0" dy="3" stdDeviation="3.5" floodColor="#0f172a" floodOpacity="0.16" />
            </filter>
          </defs>

          <rect x="0" y="0" width={vw} height={vh} rx="14" fill="#f1f5f9" />

          {/* ================= TOP ZONE (~58%): URINE CUP + VERTICAL 90° DEPTH GAUGE ================= */}
          <g data-tour="urine-cup-stage">
            <rect
              x={isMobile ? 12 : 24}
              y={isMobile ? 12 : 14}
              width={isMobile ? 396 : 832}
              height={isMobile ? 310 : 304}
              rx="16"
              fill="#ffffff"
              stroke="#cbd5e1"
              strokeWidth="1.6"
            />
            <text
              x={isMobile ? 210 : 440}
              y={isMobile ? 36 : 38}
              textAnchor="middle"
              fill="#0f172a"
              fontSize={isMobile ? 14 : 15.5}
              fontWeight="800"
            >
              {isAr
                ? 'عينة البول غير المثفّلة ومقياس زاوية وعمق الغمس (90° Vertical)'
                : 'Uncentrifuged Urine Specimen & 90° Vertical Dip Angle/Depth Guide'}
            </text>

            {/* Vertical 90° Center Dashed Alignment Axis above Open Cup */}
            {state.capOpen && !state.loopDipped && (
              <g opacity="0.65">
                <line
                  x1={cupPos.x}
                  y1={cupPos.y - 122}
                  x2={cupPos.x}
                  y2={meniscusY + 24}
                  stroke={angleGood ? '#0d9488' : '#e11d48'}
                  strokeWidth="2"
                  strokeDasharray="5 4"
                />
                {/* Shallow Meniscus Target Band */}
                <rect
                  x={cupPos.x - 36}
                  y={meniscusY + 4}
                  width="72"
                  height="26"
                  rx="6"
                  fill="#14b8a6"
                  fillOpacity="0.18"
                  stroke="#0d9488"
                  strokeWidth="1.4"
                  strokeDasharray="4 3"
                />
                <text
                  x={cupPos.x}
                  y={cupPos.y - 126}
                  textAnchor="middle"
                  fill="#0f766e"
                  fontSize="12.5"
                  fontWeight="900"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="embed"
                >
                  {isAr ? 'عمودي 90°' : '90° Vertical'}
                </text>
              </g>
            )}

            {/* Sterile Screw-Cap Urine Specimen Cup */}
            <g
              transform={`translate(${cupPos.x}, ${cupPos.y}) rotate(${cupTiltDeg})`}
              onPointerDown={(e) => {
                if (!state.capOpen && !state.mixed) {
                  e.stopPropagation();
                  try {
                    svgRef.current?.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                  setDragTool('cup');
                  setDragPos(toSvg(e));
                }
              }}
              data-testid="urine-specimen-cup"
              className={!state.capOpen && !state.mixed ? 'cursor-grab active:cursor-grabbing' : ''}
              filter="url(#urineShadow1)"
            >
              {/* Cup Outer Translucent Body */}
              <path
                d="M -52 -56 L 52 -56 L 44 68 Q 42 78 30 78 L -30 78 Q -42 78 -44 68 Z"
                fill="url(#cupPlasticGrad)"
                stroke="#64748b"
                strokeWidth="2.2"
              />
              {/* Translucent Straw-Yellow Urine Volume */}
              <path
                d={`M ${-48 + sloshPx * 0.25} ${-16 + sloshPx * 0.3} L ${48 + sloshPx * 0.25} ${
                  -16 - sloshPx * 0.3
                } L 42 66 Q 40 74 28 74 L -28 74 Q -40 74 -42 66 Z`}
                fill="url(#urineLiquidGrad)"
              />
              {/* Liquid Meniscus Surface */}
              <ellipse
                cx="0"
                cy="-16"
                rx="47"
                ry="7"
                fill="#fef9c3"
                fillOpacity="0.72"
                stroke="#eab308"
                strokeWidth="1.2"
              />
              {/* Subtle Bacterial Sediment (sits near bottom at 0% mix, disperses uniformly at 100%) */}
              {[
                { x: -24, y: 66 },
                { x: -10, y: 69 },
                { x: 4, y: 67 },
                { x: 18, y: 68 },
                { x: -16, y: 63 },
                { x: 12, y: 64 },
                { x: -4, y: 65 },
                { x: 24, y: 65 },
              ].map((dot, idx) => {
                const lift = (state.mixPct / 100) * (18 + (idx % 4) * 14);
                const driftX = (state.mixPct / 100) * ((idx % 2 === 0 ? 1 : -1) * 6);
                return (
                  <circle
                    key={idx}
                    cx={dot.x + driftX}
                    cy={dot.y - lift}
                    r="2.4"
                    fill="#92400e"
                    fillOpacity={state.mixed ? '0.35' : '0.68'}
                  />
                );
              })}

              {/* Graduated Markings */}
              <g stroke="#475569" strokeWidth="1.2" opacity="0.65">
                <line x1="-42" y1="42" x2="-30" y2="42" />
                <line x1="-44" y1="16" x2="-30" y2="16" />
                <line x1="-46" y1="-10" x2="-30" y2="-10" />
              </g>
              <g fill="#334155" fontSize="9.5" fontWeight="700" fontFamily="monospace" direction="ltr">
                <text x="-26" y="45">20 mL</text>
                <text x="-26" y="19">40 mL</text>
                <text x="-26" y="-7">60 mL</text>
              </g>

              {/* Plastic Specular Highlight */}
              <path
                d="M -38 -44 L -33 62"
                stroke="#ffffff"
                strokeWidth="5"
                strokeOpacity="0.62"
                strokeLinecap="round"
              />

              {/* Screw Cap (Swipe upward/sideways to uncap) */}
              {!state.capOpen ? (
                <g
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    try {
                      svgRef.current?.setPointerCapture(e.pointerId);
                    } catch {
                      // ignore
                    }
                    const p = toSvg(e);
                    setDragTool('cap');
                    setCapStartPos(p);
                    setDragPos(p);
                  }}
                  data-testid="urine-cup-cap"
                  className="cursor-grab active:cursor-grabbing"
                >
                  <rect x="-58" y="-82" width="116" height="32" fill="transparent" />
                  <rect
                    x="-56"
                    y="-76"
                    width="112"
                    height="24"
                    rx="6"
                    fill="#f8fafc"
                    stroke={state.mixed ? '#0284c7' : '#94a3b8'}
                    strokeWidth={state.mixed ? '2.4' : '1.8'}
                  />
                  {/* Cap Knurling Ridges */}
                  {[-42, -30, -18, -6, 6, 18, 30, 42].map((rx) => (
                    <line key={rx} x1={rx} y1="-73" x2={rx} y2="-55" stroke="#cbd5e1" strokeWidth="1.5" />
                  ))}
                  <text
                    x="0"
                    y="-84"
                    textAnchor="middle"
                    fill={state.mixed ? '#0284c7' : '#64748b'}
                    fontSize="12"
                    fontWeight="800"
                  >
                    {state.mixed
                      ? isAr
                        ? 'اسحب الغطاء للأعلى ↑'
                        : 'Swipe Cap Up ↑'
                      : isAr
                      ? 'حرّك الكوب للمزج أولاً ↔'
                      : 'Swirl Cup First ↔'}
                  </text>
                </g>
              ) : (
                /* Open Cup Rim Ellipse */
                <ellipse
                  cx="0"
                  cy="-56"
                  rx="52"
                  ry="8"
                  fill="#e2e8f0"
                  fillOpacity="0.45"
                  stroke="#64748b"
                  strokeWidth="2"
                />
              )}

              {/* Cup Footer Labels */}
              <text x="0" y="98" textAnchor="middle" fill="#0f172a" fontSize="14" fontWeight="900">
                {isAr ? 'كوب عينة البول' : 'Urine Specimen Cup'}
              </text>
              <text
                x="0"
                y="114"
                textAnchor="middle"
                fill={state.mixed ? '#047857' : '#b45309'}
                fontSize="12"
                fontWeight="800"
              >
                {state.mixed
                  ? isAr
                    ? 'ممزوجة ومتجانسة 100% ✓'
                    : 'Homogenized 100% ✓'
                  : isAr
                  ? `المزج: ${state.mixPct}%`
                  : `Mix Progress: ${state.mixPct}%`}
              </text>
            </g>

            {/* Live Vertical Angle & Meniscus Depth Gauge Card */}
            <g transform={`translate(${gaugePos.x}, ${gaugePos.y})`} filter="url(#urineShadow1)">
              <rect
                x={isMobile ? -76 : -118}
                y="-96"
                width={isMobile ? 152 : 236}
                height="196"
                rx="14"
                fill="#0f172a"
                stroke="#334155"
                strokeWidth="1.6"
              />
              <text
                x="0"
                y="-70"
                textAnchor="middle"
                fill="#38bdf8"
                fontSize={isMobile ? 12 : 13.5}
                fontWeight="800"
              >
                {isAr ? 'مقياس الغمس العمودي' : 'Vertical Dip Gauge'}
              </text>

              {/* Angle Readout */}
              <text
                x="0"
                y="-34"
                textAnchor="middle"
                fill={angleGood ? '#34d399' : '#fb7185'}
                fontSize={isMobile ? 22 : 26}
                fontWeight="900"
                fontFamily="monospace"
                direction="ltr"
              >
                {displayAngleDeg}°
              </text>
              <text
                x="0"
                y="-14"
                textAnchor="middle"
                fill={angleGood ? '#a7f3d0' : '#fda4af'}
                fontSize={isMobile ? 11.5 : 12.5}
                fontWeight="700"
              >
                {angleGood
                  ? isAr
                    ? 'زاوية عمودية مثالية (90°)'
                    : 'True 90° Vertical ✓'
                  : isAr
                  ? 'مائل! عدّل لزاوية 90°'
                  : 'Tilted! Align to 90°'}
              </text>

              {/* Depth Progress Bar */}
              <rect
                x={isMobile ? -56 : -88}
                y="8"
                width={isMobile ? 112 : 176}
                height="14"
                rx="7"
                fill="#1e293b"
              />
              {/* Safe meniscus band highlight (12..50%) */}
              <rect
                x={(isMobile ? -56 : -88) + (isMobile ? 112 : 176) * 0.12}
                y="8"
                width={(isMobile ? 112 : 176) * 0.38}
                height="14"
                rx="4"
                fill="#10b981"
                fillOpacity="0.32"
              />
              {/* Live Depth Fill */}
              <rect
                x={isMobile ? -56 : -88}
                y="8"
                width={((isMobile ? 112 : 176) * Math.min(100, displayDepthPct)) / 100}
                height="14"
                rx="7"
                fill={depthTooDeep ? '#f43f5e' : depthGood ? '#10b981' : '#38bdf8'}
              />
              <text
                x="0"
                y="40"
                textAnchor="middle"
                fill={depthTooDeep ? '#fda4af' : '#e2e8f0'}
                fontSize={isMobile ? 11.5 : 12.5}
                fontWeight="700"
              >
                {state.loopDipped
                  ? isAr
                    ? 'غشاء معايَر مكتمل ✓'
                    : 'Calibrated Film Ready ✓'
                  : depthTooDeep
                  ? isAr
                    ? 'عميق جداً! (خطأ ساق اللوب)'
                    : 'Too Deep! (Shaft Error)'
                  : isAr
                  ? 'عمق السطح (Meniscus)'
                  : 'Shallow Meniscus Target'}
              </text>

              {/* Loop Factor Reminder */}
              <rect
                x={isMobile ? -62 : -94}
                y="54"
                width={isMobile ? 124 : 188}
                height="30"
                rx="8"
                fill="#1e293b"
                stroke={order.loopStrokeHex}
                strokeWidth="1.2"
              />
              <text
                x="0"
                y="74"
                textAnchor="middle"
                fill={order.loopColorHex}
                fontSize={isMobile ? 12.5 : 13.5}
                fontWeight="900"
                fontFamily="monospace"
                direction="ltr"
              >
                {order.loopVolumeUl} µL · ×{order.multiplier.toLocaleString('en-US')}
              </text>
            </g>
          </g>

          {/* ================= BOTTOM ZONE (~42%): CALIBRATED DISPOSABLE LOOP TRAY ================= */}
          <g>
            <rect
              x={isMobile ? 12 : 24}
              y={isMobile ? 334 : 330}
              width={isMobile ? 396 : 832}
              height={isMobile ? 214 : 158}
              rx="16"
              fill="#ffffff"
              stroke="#cbd5e1"
              strokeWidth="1.6"
            />
            <text
              x={isMobile ? 210 : 440}
              y={isMobile ? 358 : 354}
              textAnchor="middle"
              fill="#0f172a"
              fontSize={isMobile ? 14 : 15}
              fontWeight="800"
            >
              {isAr
                ? `صينية اللوب البلاستيكي المعقّم المعايَر (${order.loopVolumeUl} µL)`
                : `Sterile Disposable Calibrated Loop Tray (${order.loopVolumeUl} µL)`}
            </text>

            {/* Draggable Color-Coded Calibrated Loop */}
            <g
              transform={`translate(${renderLoopPos.x}, ${renderLoopPos.y}) rotate(${loopTiltVisual})`}
              onPointerDown={(e) => {
                if (state.loopDipped) return;
                e.stopPropagation();
                try {
                  svgRef.current?.setPointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
                setDragTool('loop');
                setDragPos(toSvg(e));
              }}
              data-testid="urine-calibrated-loop"
              className={state.loopDipped ? 'opacity-90' : 'cursor-grab active:cursor-grabbing'}
              filter="url(#urineShadow1)"
            >
              {/* Generous Invisible Hit Target */}
              <rect x="-42" y="-56" width="84" height="120" fill="transparent" />
              {/* Molded Plastic Handle (vertical so user dips straight down at 90°) */}
              <rect
                x="-8"
                y="-44"
                width="16"
                height="48"
                rx="7"
                fill={order.loopColorHex}
                stroke={order.loopStrokeHex}
                strokeWidth="1.8"
              />
              {/* Ribbed Thumb Grip */}
              {[-34, -26, -18, -10].map((gy) => (
                <line key={gy} x1="-6" y1={gy} x2="6" y2={gy} stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1.5" />
              ))}
              {/* Tapered Calibrated Stem */}
              <line
                x1="0"
                y1="4"
                x2="0"
                y2="34"
                stroke={order.loopStrokeHex}
                strokeWidth="3.4"
                strokeLinecap="round"
              />
              {/* Calibrated Ring Eyelet */}
              <circle
                cx="0"
                cy="42"
                r={order.loopVolumeUl === 10 ? 9.5 : 7.2}
                fill={state.loopDipped ? '#fde047' : 'none'}
                fillOpacity={state.loopDipped ? '0.82' : '0'}
                stroke={order.loopStrokeHex}
                strokeWidth="3"
              />
              {/* Glistening Film Specular Highlight inside Eyelet when Dipped */}
              {state.loopDipped && (
                <circle cx="-2.2" cy="40" r="2.2" fill="#ffffff" fillOpacity="0.88" />
              )}

              {/* Loop Label (hidden while actively dragging so tip stays crystal clear) */}
              {dragTool !== 'loop' && (
                <>
                  <text
                    x="0"
                    y="62"
                    textAnchor="middle"
                    fill="#0f172a"
                    fontSize="14"
                    fontWeight="900"
                    direction="ltr"
                  >
                    {order.loopVolumeUl} µL (×{order.multiplier.toLocaleString('en-US')})
                  </text>
                  <text
                    x="0"
                    y="77"
                    textAnchor="middle"
                    fill={state.loopDipped ? '#047857' : '#0369a1'}
                    fontSize="11.5"
                    fontWeight="800"
                  >
                    {state.loopDipped
                      ? isAr
                        ? 'غشاء بول معايَر جاهز ✓'
                        : 'Calibrated Film Loaded ✓'
                      : isAr
                      ? 'اسحب عمودياً داخل الكوب'
                      : 'Drag Vertically into Cup'}
                  </text>
                </>
              )}
            </g>
          </g>
        </svg>
      </div>

      {/* Bottom Navigation Banner once Calibrated Film is Captured */}
      {state.loopDipped && (
        <div className="shrink-0 px-3 sm:px-4 py-2.5 bg-emerald-50 border-t border-emerald-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-emerald-900 text-xs sm:text-sm font-bold min-w-0">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="truncate">
              {isAr
                ? `تم غمس لوب ${order.loopVolumeUl} µL بزاوية 90° بنجاح — انتقل للتخطيط الكمي على وسط CLED Agar`
                : `${order.loopVolumeUl} µL calibrated film captured at 90° — advance to CLED Agar Quantitative Streaking`}
            </span>
          </div>
          <button
            type="button"
            onClick={onAdvanceToScene2}
            data-testid="urine-advance-scene2-btn"
            className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer"
          >
            <span>{isAr ? 'التخطيط على CLED' : 'Streak CLED Agar'}</span>
            {isAr ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
          </button>
        </div>
      )}
    </div>
  );
}

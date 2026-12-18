import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { URINE_ORDERS, UrineCultureState } from '../../engine/urineCledEngine';
import { useI18n } from '../../i18n/I18nContext';
import { Point2D, clientToSvgPoint } from '../../utils/kineticPointer';

export interface UrineScene2CledStreakProps {
  state: UrineCultureState;
  onAdvanceCenterLine: (deltaPct: number) => void;
  onAdvanceCrossStreak: (deltaPct: number) => void;
  onRotatePlate: (deg: number) => void;
  onAdvanceFinalPass: (deltaPct: number) => void;
  onCompleteIncubation: () => void;
  onAdvanceToScene3: () => void;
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
 * Scene 2 — 100% Zero-Button Tactile Quantitative Urine Streaking on CLED Agar (NOT 4-Quadrant!).
 * Authentic 3-phase quantitative spread:
 *   1. Central vertical diameter line (top -> bottom)
 *   2. Tight horizontal cross-streaks back-and-forth across the center line (0% -> 65%)
 *   3. Physically drag plate rim to rotate 90°, then light final cross-pass (65% -> 100%)
 *   4. Drag streaked CLED plate into 35–37 °C Aerobic Incubator (18–24 h accelerated).
 */
export function UrineScene2CledStreak({
  state,
  onAdvanceCenterLine,
  onAdvanceCrossStreak,
  onRotatePlate,
  onAdvanceFinalPass,
  onCompleteIncubation,
  onAdvanceToScene3,
}: UrineScene2CledStreakProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const isMobile = useIsMobileViewport();
  const order = URINE_ORDERS[state.orderId];
  const svgRef = useRef<SVGSVGElement | null>(null);

  const vw = isMobile ? 420 : 880;
  const vh = isMobile ? 560 : 500;

  // Top Zone (~58%): Translucent Blue-Green CLED Agar Plate + 35–37 °C Aerobic Incubator
  const platePos = isMobile ? { x: 146, y: 176 } : { x: 294, y: 174 };
  const plateRadius = isMobile ? 76 : 94;
  const incubatorRect = isMobile
    ? { x: 274, y: 98, width: 120, height: 176 }
    : { x: 586, y: 82, width: 226, height: 206 };

  // Bottom Zone (~42%): Loaded Calibrated Loop & Live Quantitative Streak Steps
  const loopHome = isMobile ? { x: 120, y: 446 } : { x: 256, y: 424 };

  const [dragTool, setDragTool] = useState<'loop' | 'rotate' | 'plate' | null>(null);
  const [dragPos, setDragPos] = useState<Point2D | null>(null);
  const [centerTrace, setCenterTrace] = useState<Point2D[]>([]);
  const [crossTrace, setCrossTrace] = useState<Point2D[]>([]);
  const [finalTrace, setFinalTrace] = useState<Point2D[]>([]);
  const [isIncubating, setIsIncubating] = useState(false);
  const [incubatingPct, setIncubatingPct] = useState(0);

  const lastPtRef = useRef<Point2D | null>(null);
  const rotateStartAngleRef = useRef<number | null>(null);
  const rotateBaseDegRef = useRef(0);
  const lastViolationMsRef = useRef(0);
  const wrongCrossDistRef = useRef(0);

  const toSvg = useCallback(
    (e: React.PointerEvent) =>
      clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vw, vh),
    [vw, vh]
  );

  // Clean 2-effect accelerated 18–24 h incubation timer (no parent callback inside state updater)
  useEffect(() => {
    if (!isIncubating) return;
    const timer = window.setInterval(() => {
      setIncubatingPct((prev) => Math.min(100, prev + 10));
    }, 150);
    return () => window.clearInterval(timer);
  }, [isIncubating]);

  useEffect(() => {
    if (isIncubating && incubatingPct >= 100) {
      setIsIncubating(false);
      onCompleteIncubation();
    }
  }, [isIncubating, incubatingPct, onCompleteIncubation]);

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragTool) return;
    const pt = toSvg(e);
    setDragPos(pt);

    if (dragTool === 'rotate') {
      const curAngle = (Math.atan2(pt.y - platePos.y, pt.x - platePos.x) * 180) / Math.PI;
      if (rotateStartAngleRef.current === null) {
        rotateStartAngleRef.current = curAngle;
        rotateBaseDegRef.current = state.plateRotationDeg;
        return;
      }
      let delta = curAngle - rotateStartAngleRef.current;
      while (delta > 180) delta -= 360;
      while (delta < -180) delta += 360;
      // Accept either clockwise or counter-clockwise rim drag toward 90°
      const nextDeg = Math.min(90, Math.max(0, rotateBaseDegRef.current + Math.abs(delta)));
      onRotatePlate(nextDeg);
      if (nextDeg >= 85) {
        setDragTool(null);
        setDragPos(null);
        rotateStartAngleRef.current = null;
      }
      return;
    }

    if (dragTool === 'plate') {
      const incCenter = {
        x: incubatorRect.x + incubatorRect.width / 2,
        y: incubatorRect.y + incubatorRect.height / 2,
      };
      if (Math.hypot(pt.x - incCenter.x, pt.y - incCenter.y) < 82) {
        setDragTool(null);
        setDragPos(null);
        setIncubatingPct(10);
        setIsIncubating(true);
      }
      return;
    }

    if (dragTool === 'loop') {
      // Loop tip sits to the left-top of the handle grip
      const tipPt = { x: pt.x - 38, y: pt.y - 6 };
      const tipInside = Math.hypot(tipPt.x - platePos.x, tipPt.y - platePos.y) < plateRadius - 6;
      const ptrInside = Math.hypot(pt.x - platePos.x, pt.y - platePos.y) < plateRadius - 6;
      const activePt = tipInside ? tipPt : ptrInside ? pt : null;

      if (!activePt) {
        lastPtRef.current = null;
        return;
      }

      const localPt = { x: activePt.x - platePos.x, y: activePt.y - platePos.y };
      const prev = lastPtRef.current;
      if (!prev) {
        lastPtRef.current = localPt;
        return;
      }

      const dx = localPt.x - prev.x;
      const dy = localPt.y - prev.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 6) return;

      lastPtRef.current = localPt;
      const now = Date.now();

      // Step 1: Central Vertical Line down diameter (|x| <= 30, vertical travel |dy| >= |dx|*0.5)
      if (!state.centerLineDone) {
        if (Math.abs(localPt.x) <= 30 && Math.abs(dy) >= Math.abs(dx) * 0.5) {
          wrongCrossDistRef.current = 0;
          setCenterTrace((old) => (old.length > 60 ? old : [...old, localPt]));
          onAdvanceCenterLine(Math.max(4, Math.round(Math.abs(dy) * 0.85)));
        } else if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 2.2) {
          wrongCrossDistRef.current += Math.abs(dx);
          if (wrongCrossDistRef.current >= 56 && now - lastViolationMsRef.current > 1200) {
            wrongCrossDistRef.current = 0;
            lastViolationMsRef.current = now;
            onAdvanceCrossStreak(0); // logs SKIPPED_CENTER_LINE warning cleanly
          }
        }
        return;
      }

      // Step 2: Dense Horizontal Cross-Streak across the center line (0% -> 65%)
      if (!state.crossStreakDone) {
        if (Math.abs(dx) >= 4) {
          setCrossTrace((old) => (old.length > 140 ? old : [...old, localPt]));
          onAdvanceCrossStreak(Math.max(2, Math.round(dist * 0.16)));
        }
        return;
      }

      // Step 3a: Remind user if they try streaking again BEFORE rotating plate 90°
      if (!state.plateRotated90) {
        if (dist > 14 && now - lastViolationMsRef.current > 1200) {
          lastViolationMsRef.current = now;
          onAdvanceFinalPass(0); // logs SKIPPED_ROTATION_90 warning
        }
        return;
      }

      // Step 3b: Final light cross-pass after 90° rotation (65% -> 100%)
      if (!state.streakingComplete) {
        setFinalTrace((old) => (old.length > 110 ? old : [...old, localPt]));
        onAdvanceFinalPass(Math.max(3, Math.round(dist * 0.34)));
      }
    }
  };

  const handlePointerUp = () => {
    setDragTool(null);
    setDragPos(null);
    lastPtRef.current = null;
    rotateStartAngleRef.current = null;
    wrongCrossDistRef.current = 0;
  };

  const totalSpreadPct = !state.centerLineDone
    ? Math.round(state.centerLinePct * 0.2)
    : !state.crossStreakDone
    ? Math.max(20, state.crossStreakPct)
    : !state.plateRotated90
    ? 65
    : Math.min(100, 65 + Math.round(state.finalPassPct * 0.35));

  const getInstruction = (): string => {
    if (!state.centerLineDone) {
      return isAr
        ? `١. الخط المركزي: اسحب اللوب بخط عمودي واحد من الأعلى للأسفل عبر قطر طبق CLED (${state.centerLinePct}%)`
        : `1. Center Line: Drag the loaded loop straight down the center diameter of CLED Agar (${state.centerLinePct}%)`;
    }
    if (!state.crossStreakDone) {
      return isAr
        ? `٢. التخطيط المتعامد الكثيف: امسح ذهاباً وإياباً أفقياً عبر الخط المركزي (${state.crossStreakPct}% / 65%)`
        : `2. Dense Cross-Streak: Swipe tight horizontal zigzags back-and-forth across the center line (${state.crossStreakPct}% / 65%)`;
    }
    if (!state.plateRotated90) {
      return isAr
        ? `٣. أمسك حافة طبق CLED وأدِره بيدك بزاوية 90° قبل التمريرة النهائية (${state.plateRotationDeg}° / 90°)`
        : `3. Grab the CLED plate rim and physically rotate it 90° before the final pass (${state.plateRotationDeg}° / 90°)`;
    }
    if (!state.streakingComplete) {
      return isAr
        ? `٤. التمريرة النهائية الخفيفة بعد التدوير 90° لفصل المستعمرات للعدّ (${totalSpreadPct}%)`
        : `4. Light final cross-pass after 90° rotation for clean colony separation (${totalSpreadPct}%)`;
    }
    if (!state.cledIncubated && !isIncubating) {
      return isAr
        ? '٥. اسحب طبق CLED المخطّط إلى حاضنة 35–37 °C الهوائية (18–24 ساعة)'
        : '5. Drag the streaked CLED Agar plate into the 35–37 °C Aerobic Incubator (18–24 h)';
    }
    if (isIncubating) {
      return isAr
        ? `جارٍ تحضين طبق CLED عند 35–37 °C (18–24 ساعة)... ${incubatingPct}%`
        : `Incubating CLED Agar at 35–37 °C (18–24 h)... ${incubatingPct}%`;
    }
    return isAr
      ? 'اكتمل التحضين (24 ساعة) ✓ — انتقل للعدّ المكبّر وحساب CFU/mL والتقرير السريري'
      : 'Incubation complete (24 h) ✓ — advance to Magnified Counting, CFU/mL Math & Clinical Report';
  };

  const renderLoopPos = dragTool === 'loop' && dragPos ? dragPos : loopHome;
  const renderPlatePos = dragTool === 'plate' && dragPos ? dragPos : platePos;

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-50 overflow-hidden">
      {/* Compact Header Bar */}
      <div className="shrink-0 px-3 sm:px-4 py-1.5 sm:py-2 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="shrink-0 px-2 py-0.5 rounded-md bg-teal-100 text-teal-900 text-xs font-extrabold">
            {isAr ? 'المرحلة ٢ · التخطيط الكمي على CLED' : 'Scene 2 · CLED Quantitative Streak'}
          </span>
          <p className="text-xs sm:text-sm font-bold text-slate-800 leading-snug">
            {getInstruction()}
          </p>
        </div>
      </div>

      {/* Main Tactile SVG Workspace */}
      <div className="relative flex-1 min-h-0 w-full flex items-center justify-center bg-[#f1f5f9] p-0.5 sm:p-2 overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vw} ${vh}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          data-testid="urine-scene2-svg"
          className="w-full h-full max-w-[960px] select-none touch-none"
        >
          <defs>
            <radialGradient id="cledBlueGreenAgar" cx="42%" cy="36%" r="64%">
              <stop offset="0%" stopColor="#99f6e4" />
              <stop offset="55%" stopColor="#2dd4bf" />
              <stop offset="100%" stopColor="#0f766e" />
            </radialGradient>
            <filter id="urineShadow2" x="-15%" y="-15%" width="130%" height="135%">
              <feDropShadow dx="0" dy="3" stdDeviation="3.5" floodColor="#0f172a" floodOpacity="0.16" />
            </filter>
          </defs>

          <rect x="0" y="0" width={vw} height={vh} rx="14" fill="#f1f5f9" />

          {/* ================= TOP ZONE (~58%): CLED AGAR PLATE + 35–37 °C INCUBATOR ================= */}
          <g data-tour="urine-cled-plate">
            <rect
              x={isMobile ? 12 : 24}
              y={isMobile ? 12 : 14}
              width={isMobile ? 396 : 832}
              height={isMobile ? 310 : 308}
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
                ? 'التخطيط الكمي للبول على وسط \u2066CLED Agar\u2069 (وليس رباعي الأرباع!)'
                : 'Quantitative Urine Spread on CLED Agar (Center Line → Cross → 90° Rotate)'}
            </text>

            {/* Translucent Blue-Green CLED Agar Plate */}
            <g
              transform={`translate(${renderPlatePos.x}, ${renderPlatePos.y})`}
              onPointerDown={(e) => {
                if (state.streakingComplete && !state.cledIncubated && !isIncubating) {
                  e.stopPropagation();
                  try {
                    svgRef.current?.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                  setDragTool('plate');
                  setDragPos(toSvg(e));
                } else if (state.crossStreakDone && !state.plateRotated90) {
                  e.stopPropagation();
                  try {
                    svgRef.current?.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                  const p = toSvg(e);
                  rotateStartAngleRef.current =
                    (Math.atan2(p.y - platePos.y, p.x - platePos.x) * 180) / Math.PI;
                  rotateBaseDegRef.current = state.plateRotationDeg;
                  setDragTool('rotate');
                  setDragPos(p);
                }
              }}
              data-testid="cled-agar-plate"
              className={
                (state.crossStreakDone && !state.plateRotated90) ||
                (state.streakingComplete && !state.cledIncubated)
                  ? 'cursor-grab active:cursor-grabbing'
                  : ''
              }
              filter="url(#urineShadow2)"
            >
              {/* Outer Dish Rim */}
              <circle
                cx="0"
                cy="0"
                r={plateRadius + 7}
                fill="#e2e8f0"
                stroke={
                  state.crossStreakDone && !state.plateRotated90
                    ? '#f59e0b'
                    : state.streakingComplete
                    ? '#10b981'
                    : '#64748b'
                }
                strokeWidth={state.crossStreakDone && !state.plateRotated90 ? '3.4' : '2.4'}
              />

              {/* Rotating Agar Surface + Painted Streak Marks */}
              <g transform={`rotate(${state.plateRotationDeg})`}>
                {/* Blue-Green CLED Agar Disc */}
                <circle cx="0" cy="0" r={plateRadius} fill="url(#cledBlueGreenAgar)" />

                {/* Rim Orientation Notch so 90° Rotation is Visually Unmistakable */}
                <rect x="-5" y={-plateRadius - 4} width="10" height="10" rx="2" fill="#0f172a" />

                {/* Step 1 Guide: Vertical Diameter Line */}
                {!state.centerLineDone && (
                  <g opacity="0.82">
                    <line
                      x1="0"
                      y1={-plateRadius + 14}
                      x2="0"
                      y2={plateRadius - 14}
                      stroke="#ffffff"
                      strokeWidth="3"
                      strokeDasharray="6 5"
                      strokeLinecap="round"
                    />
                    <path
                      d={`M -7 ${plateRadius - 22} L 0 ${plateRadius - 12} L 7 ${plateRadius - 22}`}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                  </g>
                )}

                {/* Step 2 Guide: Dense Horizontal Cross-Streak Lines */}
                {state.centerLineDone && !state.crossStreakDone && (
                  <g opacity="0.52" stroke="#ffffff" strokeWidth="1.6" strokeDasharray="4 4">
                    {[-54, -36, -18, 0, 18, 36, 54].map((gy) => (
                      <line
                        key={gy}
                        x1={-plateRadius + 24}
                        y1={gy}
                        x2={plateRadius - 24}
                        y2={gy}
                      />
                    ))}
                  </g>
                )}

                {/* Painted Central Vertical Line */}
                {centerTrace.length > 1 && (
                  <polyline
                    points={centerTrace.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill="none"
                    stroke="#fef08a"
                    strokeOpacity="0.88"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {state.centerLineDone && centerTrace.length <= 1 && (
                  <line
                    x1="0"
                    y1={-plateRadius + 16}
                    x2="0"
                    y2={plateRadius - 16}
                    stroke="#fef08a"
                    strokeOpacity="0.82"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                )}

                {/* Painted Dense Horizontal Cross-Streak */}
                {crossTrace.length > 1 && (
                  <polyline
                    points={crossTrace.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill="none"
                    stroke="#ffffff"
                    strokeOpacity="0.72"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
              </g>

              {/* Step 3b Final Pass Trace (drawn in unrotated screen frame after plate turned 90°) */}
              {state.plateRotated90 && !state.streakingComplete && (
                <g opacity="0.48" stroke="#fef08a" strokeWidth="1.6" strokeDasharray="4 4">
                  {[-42, -14, 14, 42].map((gy) => (
                    <line key={gy} x1={-plateRadius + 24} y1={gy} x2={plateRadius - 24} y2={gy} />
                  ))}
                </g>
              )}
              {finalTrace.length > 1 && (
                <polyline
                  points={finalTrace.map((p) => `${p.x},${p.y}`).join(' ')}
                  fill="none"
                  stroke="#ecfeff"
                  strokeOpacity="0.82"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Tactile 90° Rim Rotation Grip Ring */}
              {state.crossStreakDone && !state.plateRotated90 && (
                <g data-testid="cled-rotate-handle">
                  <path
                    d={`M ${plateRadius + 15} -16 A ${plateRadius + 16} ${plateRadius + 16} 0 0 1 16 ${
                      plateRadius + 15
                    }`}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                  />
                  <circle cx={plateRadius + 14} cy="-16" r="9" fill="#f59e0b" stroke="#ffffff" strokeWidth="2" />
                  <text
                    x={plateRadius + 14}
                    y="-12"
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="11"
                    fontWeight="900"
                  >
                    ↻
                  </text>
                </g>
              )}

              {/* Glass Specular Reflection */}
              <path
                d={`M ${-plateRadius * 0.68} ${-plateRadius * 0.34} A ${plateRadius * 0.8} ${
                  plateRadius * 0.8
                } 0 0 1 ${plateRadius * 0.38} ${-plateRadius * 0.68}`}
                fill="none"
                stroke="#ffffff"
                strokeWidth="3.2"
                strokeOpacity="0.58"
                strokeLinecap="round"
              />

              {/* Plate Labels */}
              <text
                x="0"
                y={plateRadius + 20}
                textAnchor="middle"
                fill="#0f172a"
                fontSize="14"
                fontWeight="900"
                direction="ltr"
              >
                CLED Agar
              </text>
              <text
                x="0"
                y={plateRadius + 36}
                textAnchor="middle"
                fill={
                  state.crossStreakDone && !state.plateRotated90
                    ? '#b45309'
                    : state.streakingComplete
                    ? '#047857'
                    : '#0f766e'
                }
                fontSize="12"
                fontWeight="800"
              >
                {state.cledIncubated
                  ? isAr
                    ? 'تم التحضين 24 ساعة ✓'
                    : 'Incubated 24 h ✓'
                  : state.streakingComplete
                  ? isAr
                    ? 'اسحب الطبق إلى الحاضنة →'
                    : 'Drag Plate to Incubator →'
                  : state.crossStreakDone && !state.plateRotated90
                  ? isAr
                    ? `أدِر حافة الطبق 90° (${state.plateRotationDeg}°)`
                    : `Rotate Rim 90° (${state.plateRotationDeg}°)`
                  : isAr
                  ? `التغطية الكمية: ${totalSpreadPct}%`
                  : `Spread: ${totalSpreadPct}%`}
              </text>
            </g>

            {/* 35–37 °C Aerobic Incubator */}
            <g data-testid="cled-incubator" filter="url(#urineShadow2)">
              <rect
                x={incubatorRect.x}
                y={incubatorRect.y}
                width={incubatorRect.width}
                height={incubatorRect.height}
                rx="14"
                fill="#e2e8f0"
                stroke={state.streakingComplete && !state.cledIncubated ? '#0d9488' : '#64748b'}
                strokeWidth={state.streakingComplete && !state.cledIncubated ? 2.6 : 1.7}
                strokeDasharray={state.streakingComplete && !state.cledIncubated ? '6 4' : 'none'}
              />
              <rect
                x={incubatorRect.x + 10}
                y={incubatorRect.y + 10}
                width={incubatorRect.width - 20}
                height="28"
                rx="6"
                fill="#0f172a"
              />
              <text
                x={incubatorRect.x + incubatorRect.width / 2}
                y={incubatorRect.y + 29}
                textAnchor="middle"
                fill="#2dd4bf"
                fontSize={isMobile ? 12.5 : 14}
                fontWeight="900"
                fontFamily="monospace"
                direction="ltr"
              >
                35–37 °C
              </text>
              <rect
                x={incubatorRect.x + 12}
                y={incubatorRect.y + 46}
                width={incubatorRect.width - 24}
                height={incubatorRect.height - 62}
                rx="8"
                fill={isIncubating ? '#ccfbf1' : '#cbd5e1'}
                stroke="#475569"
              />
              <text
                x={incubatorRect.x + incubatorRect.width / 2}
                y={incubatorRect.y + incubatorRect.height / 2 + 16}
                textAnchor="middle"
                fill="#0f172a"
                fontSize={isMobile ? 12.5 : 14.5}
                fontWeight="900"
                direction="ltr"
              >
                {isIncubating
                  ? `${incubatingPct}%`
                  : state.cledIncubated
                  ? '18–24 h ✓'
                  : '18–24 h'}
              </text>
              <text
                x={incubatorRect.x + incubatorRect.width / 2}
                y={incubatorRect.y + incubatorRect.height + 19}
                textAnchor="middle"
                fill="#334155"
                fontSize="12.5"
                fontWeight="800"
              >
                {isAr ? 'حاضنة هوائية 35–37 °C' : '35–37 °C Incubator'}
              </text>
            </g>
          </g>

          {/* ================= BOTTOM ZONE (~42%): LOADED CALIBRATED LOOP & STEP TRACKER ================= */}
          <g>
            <rect
              x={isMobile ? 12 : 24}
              y={isMobile ? 334 : 332}
              width={isMobile ? 396 : 832}
              height={isMobile ? 214 : 156}
              rx="16"
              fill="#ffffff"
              stroke="#cbd5e1"
              strokeWidth="1.6"
            />
            <text
              x={isMobile ? 210 : 440}
              y={isMobile ? 356 : 354}
              textAnchor="middle"
              fill="#0f172a"
              fontSize={isMobile ? 13.5 : 14.5}
              fontWeight="800"
            >
              {isAr
                ? 'اللوب المحمّل ومراحل التخطيط الكمي القياسي'
                : 'Loaded Calibrated Loop & Quantitative Streak Phases'}
            </text>

            {/* 3-Step Quantitative Streak Tracker Card (Right side of Bottom Zone) */}
            <g transform={isMobile ? 'translate(222, 376)' : 'translate(470, 372)'}>
              {[
                {
                  done: state.centerLineDone,
                  active: !state.centerLineDone,
                  label: isAr ? '١. خط مركزي عمودي' : '1. Vertical Center Line',
                },
                {
                  done: state.crossStreakDone,
                  active: state.centerLineDone && !state.crossStreakDone,
                  label: isAr ? '٢. تعامد كثيف (65%)' : '2. Dense Cross-Streak (65%)',
                },
                {
                  done: state.streakingComplete,
                  active: state.crossStreakDone && !state.streakingComplete,
                  label: isAr ? '٣. تدوير 90° + تمريرة' : '3. Rotate 90° + Final Pass',
                },
              ].map((step, idx) => (
                <g key={idx} transform={`translate(0, ${idx * (isMobile ? 42 : 34)})`}>
                  <rect
                    x="0"
                    y="0"
                    width={isMobile ? 172 : 356}
                    height={isMobile ? 34 : 28}
                    rx="8"
                    fill={step.done ? '#ecfdf5' : step.active ? '#f0fdfa' : '#f8fafc'}
                    stroke={step.done ? '#10b981' : step.active ? '#0d9488' : '#cbd5e1'}
                    strokeWidth="1.4"
                  />
                  <text
                    x={isMobile ? 86 : 178}
                    y={isMobile ? 21 : 18}
                    textAnchor="middle"
                    fill={step.done ? '#065f46' : step.active ? '#0f766e' : '#64748b'}
                    fontSize={isMobile ? 11.5 : 12.5}
                    fontWeight="800"
                  >
                    {step.done ? '✓ ' : ''}
                    {step.label}
                  </text>
                </g>
              ))}
            </g>

            {/* Draggable Loaded Calibrated Loop */}
            <g
              transform={`translate(${renderLoopPos.x}, ${renderLoopPos.y})`}
              onPointerDown={(e) => {
                if (state.streakingComplete) return;
                e.stopPropagation();
                try {
                  svgRef.current?.setPointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
                setDragTool('loop');
                setDragPos(toSvg(e));
              }}
              data-testid="cled-streak-loop"
              className={state.streakingComplete ? 'opacity-45' : 'cursor-grab active:cursor-grabbing'}
              filter="url(#urineShadow2)"
            >
              <rect x="-56" y="-28" width="112" height="62" fill="transparent" />
              {/* Handle */}
              <rect
                x="6"
                y="-8"
                width="48"
                height="16"
                rx="8"
                fill={order.loopColorHex}
                stroke={order.loopStrokeHex}
                strokeWidth="1.6"
              />
              {/* Stem */}
              <line
                x1="-32"
                y1="-4"
                x2="6"
                y2="0"
                stroke={order.loopStrokeHex}
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              {/* Calibrated Eyelet with Glistening Film */}
              <circle
                cx="-38"
                cy="-5"
                r={order.loopVolumeUl === 10 ? 8.5 : 6.8}
                fill={state.streakingComplete ? 'none' : '#fde047'}
                fillOpacity="0.78"
                stroke={order.loopStrokeHex}
                strokeWidth="2.8"
              />
              {dragTool !== 'loop' && (
                <>
                  <text
                    x="0"
                    y="32"
                    textAnchor="middle"
                    fill="#0f172a"
                    fontSize="13.5"
                    fontWeight="900"
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="embed"
                  >
                    {isAr ? `عروة ${order.loopVolumeUl} µL` : `${order.loopVolumeUl} µL Loop`}
                  </text>
                  <text
                    x="0"
                    y="48"
                    textAnchor="middle"
                    fill={state.streakingComplete ? '#047857' : '#0f766e'}
                    fontSize="11.5"
                    fontWeight="800"
                  >
                    {state.streakingComplete
                      ? isAr
                        ? 'اكتمل التخطيط ✓'
                        : 'Spread Complete ✓'
                      : isAr
                      ? 'اسحب فوق طبق CLED'
                      : 'Drag onto CLED'}
                  </text>
                </>
              )}
            </g>
          </g>
        </svg>
      </div>

      {/* Bottom Navigation Banner once 18–24 h Incubation Completes */}
      {state.cledIncubated && (
        <div className="shrink-0 px-3 sm:px-4 py-2.5 bg-emerald-50 border-t border-emerald-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-emerald-900 text-xs sm:text-sm font-bold min-w-0">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="truncate">
              {isAr
                ? 'اكتمل التحضين (18–24 ساعة @ 35–37 °C) — افتح العدسة المكبّرة للعدّ وحساب CFU/mL'
                : '18–24 h Incubation Complete — proceed to Magnified Colony Counter & CFU/mL Report'}
            </span>
          </div>
          <button
            type="button"
            onClick={onAdvanceToScene3}
            data-testid="urine-advance-scene3-btn"
            className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer"
          >
            <span>{isAr ? 'العدّ والتقرير السريري' : 'Count & Clinical Report'}</span>
            {isAr ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
          </button>
        </div>
      )}
    </div>
  );
}

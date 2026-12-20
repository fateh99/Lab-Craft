import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Flame,
  Microscope,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  SALMONELLA_MATRICES,
  SALMONELLA_PROFILES,
  SalmonellaState,
  SalmonellaVerdictChoice,
  XldMorphologyChoice,
  generateXldColonies,
} from '../../engine/salmonellaIsoEngine';
import { useI18n } from '../../i18n/I18nContext';
import { Point2D, clientToSvgPoint } from '../../utils/kineticPointer';

export interface SalmonellaScene3XldVerdictProps {
  state: SalmonellaState;
  onToggleBurner: () => void;
  onFlameLoop: () => void;
  onCoolLoop: () => void;
  onDipLoop: (source: 'rvs' | 'mkttn') => void;
  onStreakXld: (deltaPct: number) => void;
  onIncubateXld: () => void;
  onMarkInspected: () => void;
  onRunConfirmation: () => void;
  onSelectMorphology: (choice: XldMorphologyChoice) => void;
  onSelectVerdict: (choice: SalmonellaVerdictChoice) => void;
  onSubmitVerdict: () => void;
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
 * Scene 3 — 100% Zero-Button Tactile XLD Agar 4-Quadrant Streaking,
 * Full-Screen Magnified Colony Lens (1× / 2×), Biochemical Confirmation Strip (TSI/Urea/LDC),
 * and Scrollable ISO 6579-1 Zero-Tolerance Verdict Panel.
 */
export function SalmonellaScene3XldVerdict({
  state,
  onToggleBurner,
  onFlameLoop,
  onCoolLoop,
  onDipLoop,
  onStreakXld,
  onIncubateXld,
  onMarkInspected,
  onRunConfirmation,
  onSelectMorphology,
  onSelectVerdict,
  onSubmitVerdict,
}: SalmonellaScene3XldVerdictProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const isMobile = useIsMobileViewport();

  const matrix = SALMONELLA_MATRICES[state.matrixId];
  const profile = SALMONELLA_PROFILES[state.profileId];
  const svgRef = useRef<SVGSVGElement | null>(null);

  const vw = isMobile ? 420 : 880;
  const vh = isMobile ? 560 : 500;

  // Coordinates: Top Zone (~58%) = Coral-Red XLD Agar Plate + 37 °C Incubator
  // Bottom Zone (~42%) = Bunsen Burner + Enriched RVS & MKTTn Tubes + Inoculating Loop
  const platePos = isMobile ? { x: 148, y: 184 } : { x: 294, y: 186 };
  const plateRadius = isMobile ? 76 : 92;
  const incubatorRect = isMobile
    ? { x: 274, y: 98, width: 120, height: 176 }
    : { x: 586, y: 84, width: 226, height: 204 };

  const burnerPos = isMobile ? { x: 64, y: 456 } : { x: 165, y: 428 };
  const loopHome = isMobile ? { x: 172, y: 454 } : { x: 342, y: 426 };
  const rvsPos = isMobile ? { x: 278, y: 444 } : { x: 556, y: 422 };
  const mkttnPos = isMobile ? { x: 354, y: 444 } : { x: 682, y: 422 };

  const [dragTool, setDragTool] = useState<'loop' | 'plate' | null>(null);
  const [dragPos, setDragPos] = useState<Point2D | null>(null);
  const [streakTrace, setStreakTrace] = useState<Point2D[]>([]);
  const [isIncubating, setIsIncubating] = useState(false);
  const [incubatingPct, setIncubatingPct] = useState(0);

  // Full-Screen Magnified Colony Lens + Confirmation Strip state
  const [lensOpen, setLensOpen] = useState(false);
  const [zoom2x, setZoom2x] = useState(false);
  const [showVerdictPanel, setShowVerdictPanel] = useState(false);

  const lastStreakPtRef = useRef<Point2D | null>(null);
  const lastFlameMsRef = useRef(0);
  const lastDipMsRef = useRef(0);

  const colonies = useMemo(() => generateXldColonies(state.profileId), [state.profileId]);

  const toSvg = useCallback(
    (e: React.PointerEvent) =>
      clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vw, vh),
    [vw, vh]
  );

  // Auto-cool red-hot loop after 1.1s so tactile flow feels crisp & natural
  useEffect(() => {
    if (state.loopStatus !== 'red-hot') return;
    const timer = window.setTimeout(() => {
      onCoolLoop();
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [state.loopStatus, onCoolLoop]);

  // Accelerated 24 h ± 3 h XLD incubation timer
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
      onIncubateXld();
    }
  }, [isIncubating, incubatingPct, onIncubateXld]);

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragTool) return;
    const pt = toSvg(e);
    setDragPos(pt);

    const now = Date.now();

    if (dragTool === 'loop') {
      // Tip of the inoculating loop extends to the left of the handle
      const tipPt = { x: pt.x - 42, y: pt.y - 6 };

      // 1. Flame tip in blue Bunsen inner cone (accept either tip or pointer over flame cone)
      const flameZone = { x: burnerPos.x, y: burnerPos.y - 56 };
      const distFlame = Math.min(
        Math.hypot(tipPt.x - flameZone.x, tipPt.y - flameZone.y),
        Math.hypot(pt.x - flameZone.x, pt.y - flameZone.y)
      );
      if (distFlame < 56) {
        if (state.loopStatus !== 'red-hot' && now - lastFlameMsRef.current > 450) {
          lastFlameMsRef.current = now;
          onFlameLoop();
        }
        return;
      }

      // 2. Dip cooled sterile loop into RVS or MKTTn
      const distRvs = Math.min(
        Math.hypot(tipPt.x - rvsPos.x, tipPt.y - (rvsPos.y - 8)),
        Math.hypot(pt.x - rvsPos.x, pt.y - (rvsPos.y - 8))
      );
      if (distRvs < 46) {
        if (state.loopStatus !== 'loaded' && now - lastDipMsRef.current > 650) {
          lastDipMsRef.current = now;
          onDipLoop('rvs');
        }
        return;
      }
      const distMkttn = Math.min(
        Math.hypot(tipPt.x - mkttnPos.x, tipPt.y - (mkttnPos.y - 8)),
        Math.hypot(pt.x - mkttnPos.x, pt.y - (mkttnPos.y - 8))
      );
      if (distMkttn < 46) {
        if (state.loopStatus !== 'loaded' && now - lastDipMsRef.current > 650) {
          lastDipMsRef.current = now;
          onDipLoop('mkttn');
        }
        return;
      }

      // 3. Multi-Quadrant Zigzag Streak across Coral-Red XLD Agar
      if (state.loopStatus === 'loaded' && !state.xldStreaked) {
        const tipInside = Math.hypot(tipPt.x - platePos.x, tipPt.y - platePos.y) < plateRadius - 6;
        const ptrInside = Math.hypot(pt.x - platePos.x, pt.y - platePos.y) < plateRadius - 6;
        const activePt = tipInside ? tipPt : ptrInside ? pt : null;
        if (activePt) {
          const prev = lastStreakPtRef.current;
          if (prev) {
            const stepDist = Math.hypot(activePt.x - prev.x, activePt.y - prev.y);
            if (stepDist >= 7) {
              lastStreakPtRef.current = activePt;
              setStreakTrace((old) => (old.length > 90 ? old : [...old, activePt]));
              onStreakXld(Math.max(2, Math.round(stepDist * 0.28)));
            }
          } else {
            lastStreakPtRef.current = activePt;
            setStreakTrace((old) => (old.length > 90 ? old : [...old, activePt]));
          }
        } else {
          lastStreakPtRef.current = null;
        }
      }
      return;
    }

    if (dragTool === 'plate') {
      const incCenter = {
        x: incubatorRect.x + incubatorRect.width / 2,
        y: incubatorRect.y + incubatorRect.height / 2,
      };
      if (Math.hypot(pt.x - incCenter.x, pt.y - incCenter.y) < 76) {
        setDragTool(null);
        setDragPos(null);
        setIncubatingPct(10);
        setIsIncubating(true);
      }
    }
  };

  const handlePointerUp = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    setDragTool(null);
    setDragPos(null);
    lastStreakPtRef.current = null;
  };

  const getInstruction = (): string => {
    if (!state.burnerLit && state.loopStatus === 'cold') {
      return isAr
        ? '١. انقر صمام موقد بنزن لإشعال اللهب الأزرق ثم عقّم العروة فيه'
        : '1. Tap the Bunsen valve to ignite the blue flame, then flame the loop';
    }
    if (state.loopStatus === 'cold') {
      return isAr
        ? '٢. اسحب طرف العروة داخل مخروط اللهب الأزرق حتى الاحمرار'
        : '2. Drag the inoculating loop tip into the blue flame cone until red-hot';
    }
    if (state.loopStatus === 'red-hot') {
      return isAr
        ? 'انتظر ثانية حتى تبرد العروة هوائياً قبل غمسها في المرق...'
        : 'Cooling red-hot loop briefly in air before dipping...';
    }
    if (state.loopStatus === 'cooled-sterile') {
      return isAr
        ? '٣. اغمس العروة المعقّمة داخل أنبوب RVS الأزرق أو MKTTn المخصّب'
        : '3. Dip the cooled sterile loop into enriched RVS or MKTTn broth';
    }
    if (!state.xldStreaked) {
      return isAr
        ? `٤. خطّط سطح آغار XLD المرجاني بحركة متعرجة رباعية الأرباع (${state.xldStreakPct}%)`
        : `4. Swipe a multi-quadrant zigzag isolation streak across XLD Agar (${state.xldStreakPct}%)`;
    }
    if (!state.xldIncubated && !isIncubating) {
      return isAr
        ? '٥. اسحب طبق XLD المخطّط إلى حاضنة 37 °C لمدة 24 ساعة'
        : '5. Drag the streaked XLD Agar plate into the 37 °C Incubator (24 h ± 3 h)';
    }
    if (isIncubating) {
      return isAr
        ? `جارٍ تحضين طبق XLD عند 37 °C (24 ساعة)... ${incubatingPct}%`
        : `Incubating XLD Agar at 37 °C (24 h ± 3 h)... ${incubatingPct}%`;
    }
    return isAr
      ? '٦. انقر على طبق XLD المحضون لفتح العدسة المكبّرة وشريط التأكيد وإصدار القرار'
      : '6. Tap the incubated XLD plate to open the Magnified Lens & Confirmation Strip';
  };

  const renderLoopPos = dragTool === 'loop' && dragPos ? dragPos : loopHome;
  const renderPlatePos = dragTool === 'plate' && dragPos ? dragPos : platePos;

  const openMagnifiedLens = () => {
    onMarkInspected();
    setLensOpen(true);
  };

  const canSubmit =
    state.selectedMorphology !== null &&
    state.selectedVerdict !== null &&
    !state.submitted;

  // Color of the XLD agar disc shifts yellowish when E. coli acidifies the entire medium
  const xldIsAcidifiedYellow =
    state.xldIncubated && state.profileId === 'coliform-ecoli';

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-50 overflow-hidden relative">
      {/* Compact Header Bar */}
      <div className="shrink-0 px-3 sm:px-4 py-1.5 sm:py-2 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="shrink-0 px-2 py-0.5 rounded-md bg-rose-100 text-rose-900 text-xs font-extrabold">
            {isAr ? 'المرحلة ٣ · XLD والقرار' : 'Scene 3 · XLD & Verdict'}
          </span>
          <p className="text-xs sm:text-sm font-bold text-slate-800 leading-snug">
            {showVerdictPanel
              ? isAr
                ? 'سجّل شكل مستعمرات XLD وأصدِر قرار السلامة الغذائية (ISO 6579-1)'
                : 'Record XLD Colony Morphology & issue the Zero-Tolerance ISO 6579-1 Verdict'
              : getInstruction()}
          </p>
        </div>

        {/* Toggle between XLD Bench and Scrollable Verdict Form once plate is incubated */}
        {state.xldIncubated && (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={openMagnifiedLens}
              data-testid="open-xld-lens-btn"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
            >
              <Microscope className="w-3.5 h-3.5 text-rose-400" />
              <span>{isAr ? 'العدسة والتأكيد' : 'Lens & Confirm'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowVerdictPanel((v) => !v)}
              data-testid="toggle-verdict-panel-btn"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold cursor-pointer"
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>
                {showVerdictPanel
                  ? isAr
                    ? 'عرض الطاولة'
                    : 'Show Bench'
                  : isAr
                  ? 'نموذج القرار'
                  : 'Verdict Form'}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* ================= VIEW A: INTERACTIVE TACTILE XLD STREAKING BENCH ================= */}
      {!showVerdictPanel && (
        <div className="relative flex-1 min-h-0 w-full flex items-center justify-center bg-[#f1f5f9] p-0.5 sm:p-2 overflow-hidden">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${vw} ${vh}`}
            preserveAspectRatio="xMidYMid meet"
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onLostPointerCapture={() => handlePointerUp()}
            data-testid="salmonella-scene3-svg"
            className="w-full h-full max-w-[960px] select-none touch-none"
          >
            <defs>
              <radialGradient id="xldCoralAgar" cx="42%" cy="38%" r="62%">
                <stop offset="0%" stopColor={xldIsAcidifiedYellow ? '#fef08a' : '#fca5a5'} />
                <stop offset="55%" stopColor={xldIsAcidifiedYellow ? '#facc15' : '#ef4444'} />
                <stop offset="100%" stopColor={xldIsAcidifiedYellow ? '#eab308' : '#b91c1c'} />
              </radialGradient>
              <linearGradient id="salFlameOuter" x1="0%" y1="100%" x2="0%" y2="0%">
                <stop offset="0%" stopColor="#2563eb" stopOpacity="0.92" />
                <stop offset="65%" stopColor="#38bdf8" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#bae6fd" stopOpacity="0.15" />
              </linearGradient>
              <filter id="salShadow3" x="-15%" y="-15%" width="130%" height="135%">
                <feDropShadow dx="0" dy="3" stdDeviation="3.5" floodColor="#0f172a" floodOpacity="0.16" />
              </filter>
            </defs>

            <rect x="0" y="0" width={vw} height={vh} rx="14" fill="#f1f5f9" />

            {/* ================= TOP ZONE (~58%): XLD AGAR PLATE + 37 °C INCUBATOR ================= */}
            <g data-tour="sal-xld">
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
                  ? 'التخطيط على وسط \u2066XLD Agar\u2069 المرجاني والحضن عند \u206637 °C\u2069'
                  : 'Coral-Red XLD Agar 4-Quadrant Isolation & 37 °C Incubation'}
              </text>

              {/* Coral-Red XLD Agar Plate */}
              <g
                transform={`translate(${renderPlatePos.x}, ${renderPlatePos.y})`}
                onPointerDown={(e) => {
                  if (state.xldStreaked && !state.xldIncubated && !isIncubating) {
                    e.stopPropagation();
                    safeSetPointerCapture(svgRef.current, e.pointerId);
                    setDragTool('plate');
                    setDragPos(toSvg(e));
                  } else if (state.xldIncubated) {
                    e.stopPropagation();
                    openMagnifiedLens();
                  }
                }}
                data-testid="xld-agar-plate"
                className={
                  state.xldStreaked && !state.xldIncubated
                    ? 'cursor-grab active:cursor-grabbing'
                    : state.xldIncubated
                    ? 'cursor-pointer'
                    : ''
                }
                filter="url(#salShadow3)"
              >
                {/* Outer Glass Dish Rim */}
                <circle
                  cx="0"
                  cy="0"
                  r={plateRadius + 6}
                  fill="#e2e8f0"
                  stroke={state.xldIncubated ? '#10b981' : '#94a3b8'}
                  strokeWidth="2.4"
                />
                {/* Translucent Coral-Red XLD Agar */}
                <circle cx="0" cy="0" r={plateRadius} fill="url(#xldCoralAgar)" />

                {/* Subtle 4-Quadrant Cross Guides during Streaking */}
                {!state.xldIncubated && (
                  <g opacity="0.28" stroke="#ffffff" strokeDasharray="4 4" strokeWidth="1.2">
                    <line x1={-plateRadius + 8} y1="0" x2={plateRadius - 8} y2="0" />
                    <line x1="0" y1={-plateRadius + 8} x2="0" y2={plateRadius - 8} />
                  </g>
                )}

                {/* Visible Zigzag Streak Trace */}
                {streakTrace.length > 1 && !state.xldIncubated && (
                  <polyline
                    points={streakTrace
                      .map((p) => `${p.x - platePos.x},${p.y - platePos.y}`)
                      .join(' ')}
                    fill="none"
                    stroke="#ffffff"
                    strokeOpacity="0.65"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Grown Colonies after 37 °C Incubation */}
                {state.xldIncubated &&
                  colonies.map((c) => {
                    const cx = c.nx * (plateRadius - 10);
                    const cy = c.ny * (plateRadius - 10);
                    const r = Math.max(2.6, c.radiusPx * 0.78);
                    return (
                      <g key={c.id}>
                        {c.kind === 'coliform' && (
                          <circle cx={cx} cy={cy} r={r * 1.9} fill="#fef08a" fillOpacity="0.45" />
                        )}
                        <circle
                          cx={cx}
                          cy={cy}
                          r={r}
                          fill={
                            c.kind === 'salmonella'
                              ? '#fb7185'
                              : c.kind === 'coliform'
                              ? '#facc15'
                              : '#fda4af'
                          }
                          stroke={c.kind === 'coliform' ? '#ca8a04' : '#be123c'}
                          strokeWidth="0.9"
                        />
                        {(c.kind === 'salmonella' || c.kind === 'proteus') && (
                          <circle
                            cx={cx}
                            cy={cy}
                            r={c.kind === 'salmonella' ? r * 0.56 : r * 0.36}
                            fill={c.kind === 'salmonella' ? '#09090b' : '#3f3f46'}
                          />
                        )}
                      </g>
                    );
                  })}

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

                <text
                  x="0"
                  y={plateRadius + 24}
                  textAnchor="middle"
                  fill="#0f172a"
                  fontSize="13.5"
                  fontWeight="900"
                  direction="ltr"
                >
                  XLD Agar
                </text>
                <text
                  x="0"
                  y={plateRadius + 40}
                  textAnchor="middle"
                  fill={state.xldIncubated ? '#047857' : '#be123c'}
                  fontSize="11.5"
                  fontWeight="800"
                >
                  {state.xldIncubated
                    ? isAr
                      ? 'انقر لفتح العدسة المكبّرة 🔍'
                      : 'Tap for Magnified Lens 🔍'
                    : state.xldStreaked
                    ? isAr
                      ? 'اسحب الطبق إلى حاضنة 37 °C →'
                      : 'Drag plate to 37 °C Incubator →'
                    : isAr
                    ? `التخطيط: ${state.xldStreakPct}%`
                    : `Streak: ${state.xldStreakPct}%`}
                </text>
              </g>

              {/* 37 °C XLD Incubator */}
              <g data-testid="xld-incubator" filter="url(#salShadow3)">
                <rect
                  x={incubatorRect.x}
                  y={incubatorRect.y}
                  width={incubatorRect.width}
                  height={incubatorRect.height}
                  rx="14"
                  fill="#e2e8f0"
                  stroke={state.xldStreaked && !state.xldIncubated ? '#0284c7' : '#64748b'}
                  strokeWidth={state.xldStreaked && !state.xldIncubated ? 2.5 : 1.7}
                  strokeDasharray={state.xldStreaked && !state.xldIncubated ? '6 4' : 'none'}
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
                  fill="#34d399"
                  fontSize={isMobile ? 12.5 : 14}
                  fontWeight="900"
                  fontFamily="monospace"
                  direction="ltr"
                >
                  37.0 °C
                </text>
                <rect
                  x={incubatorRect.x + 12}
                  y={incubatorRect.y + 46}
                  width={incubatorRect.width - 24}
                  height={incubatorRect.height - 62}
                  rx="8"
                  fill={isIncubating ? '#fee2e2' : '#cbd5e1'}
                  stroke="#475569"
                />
                <text
                  x={incubatorRect.x + incubatorRect.width / 2}
                  y={incubatorRect.y + incubatorRect.height / 2 + 16}
                  textAnchor="middle"
                  fill="#0f172a"
                  fontSize={isMobile ? 12 : 14}
                  fontWeight="800"
                  direction="ltr"
                >
                  {isIncubating
                    ? `${incubatingPct}%`
                    : state.xldIncubated
                    ? '24 h ✓'
                    : '24 h ± 3 h'}
                </text>
                <text
                  x={incubatorRect.x + incubatorRect.width / 2}
                  y={incubatorRect.y + incubatorRect.height + 18}
                  textAnchor="middle"
                  fill="#334155"
                  fontSize="12"
                  fontWeight="800"
                >
                  {isAr ? 'حاضنة \u206637 °C\u2069' : '37 °C Incubator'}
                </text>
              </g>
            </g>

            {/* ================= BOTTOM ZONE (~42%): BUNSEN BURNER + RVS/MKTTn + LOOP ================= */}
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
                  ? 'موقد بنزن والأنابيب المخصّبة والعروة المعدنية'
                  : 'Bunsen Burner, Enriched RVS/MKTTn Tubes & Inoculating Loop'}
              </text>

              {/* Bunsen Burner with clickable physical gas valve (HARDWARE_SWITCH) */}
              <g
                transform={`translate(${burnerPos.x}, ${burnerPos.y})`}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleBurner();
                }}
                data-testid="xld-bunsen-burner"
                className="cursor-pointer"
                filter="url(#salShadow3)"
              >
                <rect x="-34" y="-86" width="68" height="122" fill="transparent" />
                {/* Blue Flame when lit */}
                {state.burnerLit && (
                  <g>
                    <path
                      d="M 0 -92 Q 16 -64 8 -40 L -8 -40 Q -16 -64 0 -92 Z"
                      fill="url(#salFlameOuter)"
                    />
                    <path
                      d="M 0 -72 Q 7 -54 4 -40 L -4 -40 Q -7 -54 0 -72 Z"
                      fill="#e0f2fe"
                    />
                  </g>
                )}
                {/* Burner Chimney */}
                <rect x="-7" y="-42" width="14" height="54" rx="2" fill="#94a3b8" stroke="#475569" strokeWidth="1.4" />
                {/* Brass Gas Valve */}
                <circle cx="14" cy="4" r="7" fill={state.burnerLit ? '#10b981' : '#f59e0b'} stroke="#78350f" strokeWidth="1.3" />
                {/* Weighted Base */}
                <path d="M -26 24 L -12 10 L 12 10 L 26 24 Z" fill="#475569" stroke="#1e293b" strokeWidth="1.4" />
                <text x="0" y="42" textAnchor="middle" fill="#0f172a" fontSize="11.5" fontWeight="800">
                  {state.burnerLit
                    ? isAr
                      ? 'اللهب مشتعل 🔥'
                      : 'Flame ON 🔥'
                    : isAr
                    ? 'اضغط لإشعال بنزن'
                    : 'Tap to Ignite'}
                </text>
              </g>

              {/* Enriched RVS Tube (Cobalt-Blue) */}
              <g transform={`translate(${rvsPos.x}, ${rvsPos.y})`} data-testid="xld-rvs-source" filter="url(#salShadow3)">
                <rect x="-13" y="-38" width="26" height="72" rx="12" fill="#e2e8f0" stroke="#1d4ed8" strokeWidth="1.7" />
                <rect x="-11" y="-4" width="22" height="36" rx="9" fill="#2563eb" />
                <ellipse cx="0" cy="-4" rx="10.5" ry="2.6" fill="#93c5fd" />
                <text x="0" y="48" textAnchor="middle" fill="#1e3a8a" fontSize="11.5" fontWeight="900" direction="ltr">
                  RVS
                </text>
                <text x="0" y="62" textAnchor="middle" fill="#2563eb" fontSize="10.5" fontWeight="800" direction="ltr">
                  41.5 °C
                </text>
              </g>

              {/* Enriched MKTTn Tube (Green-Yellow) */}
              <g transform={`translate(${mkttnPos.x}, ${mkttnPos.y})`} data-testid="xld-mkttn-source" filter="url(#salShadow3)">
                <rect x="-13" y="-38" width="26" height="72" rx="12" fill="#e2e8f0" stroke="#65a30d" strokeWidth="1.7" />
                <rect x="-11" y="-4" width="22" height="36" rx="9" fill="#a3e635" />
                <ellipse cx="0" cy="-4" rx="10.5" ry="2.6" fill="#ecfccb" />
                <text x="0" y="48" textAnchor="middle" fill="#365314" fontSize="11.5" fontWeight="900" direction="ltr">
                  MKTTn
                </text>
                <text x="0" y="62" textAnchor="middle" fill="#4d7c0f" fontSize="10.5" fontWeight="800" direction="ltr">
                  37.0 °C
                </text>
              </g>

              {/* Draggable Inoculating Loop */}
              <g
                transform={`translate(${renderLoopPos.x}, ${renderLoopPos.y})`}
                onPointerDown={(e) => {
                  if (state.xldStreaked) return;
                  e.stopPropagation();
                  safeSetPointerCapture(svgRef.current, e.pointerId);
                  setDragTool('loop');
                  setDragPos(toSvg(e));
                }}
                data-testid="xld-inoculating-loop"
                className={state.xldStreaked ? 'opacity-45' : 'cursor-grab active:cursor-grabbing'}
                filter="url(#salShadow3)"
              >
                <rect x="-56" y="-26" width="112" height="58" fill="transparent" />
                {/* Insulated Handle */}
                <rect x="6" y="-7" width="46" height="14" rx="7" fill="#0f172a" stroke="#334155" strokeWidth="1.2" />
                <rect x="12" y="-4" width="12" height="8" rx="3" fill="#0284c7" />
                {/* Nichrome Wire */}
                <line
                  x1="-36"
                  y1="-4"
                  x2="6"
                  y2="0"
                  stroke={
                    state.loopStatus === 'red-hot'
                      ? '#ef4444'
                      : state.loopStatus === 'cooled-sterile'
                      ? '#38bdf8'
                      : '#64748b'
                  }
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
                {/* Loop Ring */}
                <circle
                  cx="-42"
                  cy="-5"
                  r="7"
                  fill={
                    state.loopStatus === 'loaded'
                      ? state.loopSource === 'rvs'
                        ? '#3b82f6'
                        : '#84cc16'
                      : 'none'
                  }
                  fillOpacity={state.loopStatus === 'loaded' ? '0.65' : '0'}
                  stroke={
                    state.loopStatus === 'red-hot'
                      ? '#f97316'
                      : state.loopStatus === 'cooled-sterile'
                      ? '#0284c7'
                      : '#475569'
                  }
                  strokeWidth="2.6"
                />
                <text x="0" y="34" textAnchor="middle" fill="#0f172a" fontSize="11.5" fontWeight="800">
                  {state.loopStatus === 'red-hot'
                    ? isAr
                      ? 'عروة حمراء 🔥'
                      : 'Red-Hot 🔥'
                    : state.loopStatus === 'cooled-sterile'
                    ? isAr
                      ? 'معقّمة وجاهزة ✓'
                      : 'Sterile & Cool ✓'
                    : state.loopStatus === 'loaded'
                    ? isAr
                      ? `ملقّحة (${state.loopSource.toUpperCase()})`
                      : `Loaded (${state.loopSource.toUpperCase()})`
                    : isAr
                    ? 'العروة المعدنية'
                    : 'Inoculating Loop'}
                </text>
              </g>
            </g>
          </svg>
        </div>
      )}

      {/* ================= VIEW B: SCROLLABLE ISO 6579-1 VERDICT PANEL ================= */}
      {showVerdictPanel && state.xldIncubated && (
        <div
          className="flex-1 min-h-0 overflow-y-auto pb-8 px-3 sm:px-6 py-4"
          data-testid="salmonella-verdict-panel"
        >
          <div className="max-w-3xl mx-auto space-y-4">
            {/* Inspection & Confirmation Summary Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-extrabold text-rose-700">
                  ISO 6579-1 · {matrix.badge[lang]} (25 g)
                </div>
                <h2 className="text-base sm:text-lg font-black text-slate-900">
                  {isAr
                    ? 'قراءة طبق XLD والتأكيد الكيميائي الحيوي وإصدار القرار'
                    : 'XLD Morphology, Biochemical Confirmation & Zero-Tolerance Verdict'}
                </h2>
              </div>
              <button
                type="button"
                onClick={openMagnifiedLens}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
              >
                <Search className="w-4 h-4 text-rose-400" />
                <span>
                  {isAr ? 'فتح عدسة XLD المكبّرة (1×/2×)' : 'Inspect XLD Lens (1×/2×)'}
                </span>
              </button>
            </div>

            {/* Confirmation Strip Status Banner */}
            {state.confirmationRun ? (
              <div className="bg-slate-900 text-white rounded-2xl p-4 space-y-3 border border-slate-700">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-sky-300">
                    {isAr
                      ? 'نتائج شريط التأكيد الكيميائي الحيوي (TSI + Urea + LDC)'
                      : 'Biochemical Confirmation Strip Results (TSI + Urea + LDC)'}
                  </span>
                  <span className="text-[11px] font-mono text-emerald-400" dir="ltr">
                    ISO 6579-1 §9.5
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="bg-slate-800 rounded-xl p-2.5 border border-slate-700">
                    <div className="font-mono font-black text-amber-300" dir="ltr">
                      TSI: {profile.confirmation.tsi.code}
                    </div>
                    <div className="text-slate-300 mt-1">{profile.confirmation.tsi.label[lang]}</div>
                  </div>
                  <div className="bg-slate-800 rounded-xl p-2.5 border border-slate-700">
                    <div
                      className="font-mono font-black"
                      style={{ color: profile.confirmation.urea.positive ? '#f472b6' : '#fde047' }}
                      dir="ltr"
                    >
                      Urea: {profile.confirmation.urea.positive ? '+ (Magenta)' : '− (Yellow)'}
                    </div>
                    <div className="text-slate-300 mt-1">{profile.confirmation.urea.label[lang]}</div>
                  </div>
                  <div className="bg-slate-800 rounded-xl p-2.5 border border-slate-700">
                    <div
                      className="font-mono font-black"
                      style={{ color: profile.confirmation.ldc.positive ? '#c084fc' : '#fde047' }}
                      dir="ltr"
                    >
                      LDC: {profile.confirmation.ldc.positive ? '+ (Purple)' : '− (Yellow)'}
                    </div>
                    <div className="text-slate-300 mt-1">{profile.confirmation.ldc.label[lang]}</div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-amber-900 text-xs sm:text-sm font-bold">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    {isAr
                      ? 'تنبيه ISO 6579-1: إذا لاحظت مستعمرات حمراء أو مشتبه بها بمركز أسود على XLD، افتح العدسة المكبّرة واختبر مستعمرة على شريط التأكيد (TSI + Urea + LDC) لاستبعاد Proteus!'
                      : 'ISO 6579-1 Tip: If red/suspicious black-centered colonies appear on XLD, open the Magnified Lens and test a colony on the TSI + Urea + LDC strip to rule out Proteus!'}
                  </span>
                </div>
              </div>
            )}

            {/* Step 1: XLD Colony Morphology Selection */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-sm">
              <h3 className="text-sm font-extrabold text-slate-900">
                {isAr
                  ? '١. سجّل شكل المستعمرات المرصودة على وسط XLD Agar:'
                  : '1. Record Observed Colony Morphology on XLD Agar:'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  {
                    id: 'red-black' as const,
                    swatch: 'bg-rose-500 ring-2 ring-slate-950',
                    title: isAr ? 'حمراء / مشتبهة بمركز أسود' : 'Red with Black Center',
                    sub: isAr ? 'نزع اللايسين + ترسيب H₂S' : 'Alkaline red + jet-black H₂S',
                  },
                  {
                    id: 'yellow-colonies' as const,
                    swatch: 'bg-yellow-400 ring-2 ring-amber-500',
                    title: isAr ? 'مستعمرات صفراء بهالة صفراء' : 'Yellow Colonies',
                    sub: isAr ? 'تخمير حمضي للقولونيات (بدون H₂S)' : 'Coliform acid zone (no H₂S)',
                  },
                  {
                    id: 'no-typical' as const,
                    swatch: 'bg-slate-300 ring-2 ring-slate-400',
                    title: isAr ? 'لا توجد مستعمرات نموذجية' : 'No Typical Colonies',
                    sub: isAr ? 'غياب السالمونيلا النموذجية' : 'No typical Salmonella growth',
                  },
                ].map((opt) => {
                  const active = state.selectedMorphology === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSelectMorphology(opt.id)}
                      data-testid={`morph-${opt.id}`}
                      className={`p-3 rounded-xl border-2 text-start transition-all cursor-pointer flex items-start gap-2.5 ${
                        active
                          ? 'bg-sky-50 border-sky-600 ring-2 ring-sky-200'
                          : 'bg-white border-slate-200 hover:border-sky-300'
                      }`}
                    >
                      <span className={`w-4 h-4 rounded-full shrink-0 mt-0.5 ${opt.swatch}`} />
                      <div>
                        <div className="text-xs sm:text-sm font-extrabold text-slate-900">
                          {opt.title}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{opt.sub}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Official ISO 6579-1 Zero-Tolerance Verdict */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-sm">
              <h3 className="text-sm font-extrabold text-slate-900">
                {isAr
                  ? '٢. قرار السلامة الغذائية الرسمي (معيار الغياب الصفري في 25 g):'
                  : '2. Official Zero-Tolerance Food Safety Verdict (ISO 6579-1):'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onSelectVerdict('absent-pass')}
                  data-testid="verdict-absent-pass"
                  className={`p-4 rounded-xl border-2 text-start transition-all cursor-pointer flex items-start gap-3 ${
                    state.selectedVerdict === 'absent-pass'
                      ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-200'
                      : 'bg-white border-slate-200 hover:border-emerald-300'
                  }`}
                >
                  <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-black text-emerald-950">
                      {isAr
                        ? 'السالمونيلا غائبة في 25 غرام — مطابق'
                        : 'Absent in 25 g (PASS)'}
                    </div>
                    <div className="text-xs text-slate-600 mt-1">
                      {isAr
                        ? 'الإفراج عن الدُفعة الغذائية (غياب السالمونيلا أو استبعاد Proteus بالتأكيد)'
                        : 'Release food lot (no Salmonella detected or Proteus mimic ruled out)'}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectVerdict('detected-fail')}
                  data-testid="verdict-detected-fail"
                  className={`p-4 rounded-xl border-2 text-start transition-all cursor-pointer flex items-start gap-3 ${
                    state.selectedVerdict === 'detected-fail'
                      ? 'bg-rose-50 border-rose-600 ring-2 ring-rose-200'
                      : 'bg-white border-slate-200 hover:border-rose-300'
                  }`}
                >
                  <ShieldAlert className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-black text-rose-950">
                      {isAr
                        ? 'تأكيد وجود السالمونيلا في 25 غرام — مرفوض'
                        : 'Detected in 25 g (FAIL / RECALL)'}
                    </div>
                    <div className="text-xs text-slate-600 mt-1">
                      {isAr
                        ? 'إيقاف وسحب فوري للدُفعة وفق معيار ISO 6579-1 (مستعمرات XLD + تأكيد TSI/Urea/LDC)'
                        : 'Mandatory lot rejection & recall per ISO 6579-1 zero-tolerance policy'}
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* Submit Scientific Verdict CTA */}
            <div className="flex justify-end">
              <button
                type="button"
                disabled={!canSubmit}
                onClick={onSubmitVerdict}
                data-testid="salmonella-submit-verdict-btn"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white text-sm sm:text-base font-extrabold shadow-md cursor-pointer transition-colors"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>
                  {isAr
                    ? 'اعتماد تقرير ISO 6579-1 وإظهار التحليل'
                    : 'Submit ISO 6579-1 Verdict & Debrief'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Ready Banner on Bench View once Plate is Incubated */}
      {!showVerdictPanel && state.xldIncubated && (
        <div className="shrink-0 px-3 sm:px-4 py-2.5 bg-emerald-50 border-t border-emerald-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-emerald-900 text-xs sm:text-sm font-bold min-w-0">
            <Flame className="w-5 h-5 text-rose-600 shrink-0" />
            <span className="truncate">
              {isAr
                ? 'اكتمل تحضين طبق XLD (24 ساعة @ 37 °C) — افتح العدسة المكبّرة لفحص المستعمرات'
                : 'XLD Agar incubated (24 h @ 37 °C) — tap plate or open Magnified Lens'}
            </span>
          </div>
          <button
            type="button"
            onClick={openMagnifiedLens}
            data-testid="salmonella-bottom-inspect-btn"
            className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer"
          >
            <Microscope className="w-4 h-4" />
            <span>{isAr ? 'فحص المستعمرات (1×/2×)' : 'Inspect Colonies (1×/2×)'}</span>
          </button>
        </div>
      )}

      {/* ================= FULL-SCREEN MAGNIFIED XLD COLONY LENS & CONFIRMATION STRIP ================= */}
      {lensOpen && state.xldIncubated && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4"
          data-testid="xld-magnified-lens-modal"
        >
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl max-h-[94dvh] flex flex-col overflow-hidden shadow-2xl text-white">
            {/* Header */}
            <div className="shrink-0 px-4 py-3 bg-slate-800 border-b border-slate-700 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Microscope className="w-5 h-5 text-rose-400 shrink-0" />
                <h3 className="text-sm sm:text-base font-extrabold truncate">
                  {isAr
                    ? 'عدسة فحص مستعمرات XLD المكبّرة وشريط التأكيد'
                    : 'Magnified XLD Colony Lens & Confirmation Strip'}
                </h3>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setZoom2x((z) => !z)}
                  data-testid="xld-zoom-toggle-btn"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold cursor-pointer"
                >
                  {zoom2x ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
                  <span dir={isAr ? 'rtl' : 'ltr'}>
                    {isAr ? (zoom2x ? 'تكبير 2×' : 'عرض 1×') : zoom2x ? '2× Zoom' : '1× View'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setLensOpen(false)}
                  className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 cursor-pointer"
                  aria-label={isAr ? 'إغلاق' : 'Close'}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body: Illuminated XLD Plate + Confirmation Strip */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
              <p className="text-xs text-slate-300 text-center">
                {isAr
                  ? 'افحص لون المستعمرات والوسط بدقة (1× / 2×). انقر على أي مستعمرة معزولة لنقلها إلى شريط التأكيد الكيميائي الحيوي (TSI + Urea + LDC) أدناه.'
                  : 'Examine colony color & center precipitate (1× / 2×). Tap any isolated colony to transfer it onto the TSI + Urea + LDC Confirmation Strip below.'}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                {/* Magnified XLD Agar SVG */}
                <div className="w-full max-w-[270px] mx-auto aspect-square">
                  <svg
                    viewBox={zoom2x ? '-75 -10 120 120' : '-120 -120 240 240'}
                    className="w-full h-full select-none rounded-full border-2 border-slate-700 bg-slate-950"
                  >
                    <defs>
                      <radialGradient id="lensXldBg" cx="40%" cy="35%" r="68%">
                        <stop offset="0%" stopColor={xldIsAcidifiedYellow ? '#fef08a' : '#fca5a5'} />
                        <stop offset="55%" stopColor={xldIsAcidifiedYellow ? '#facc15' : '#ef4444'} />
                        <stop offset="100%" stopColor={xldIsAcidifiedYellow ? '#ca8a04' : '#991b1b'} />
                      </radialGradient>
                    </defs>
                    <circle cx="0" cy="0" r="110" fill="url(#lensXldBg)" />
                    {colonies.map((c) => {
                      const cx = c.nx * 96;
                      const cy = c.ny * 96;
                      return (
                        <g
                          key={c.id}
                          onClick={onRunConfirmation}
                          data-testid={c.quadrant === 4 ? 'xld-tappable-colony' : undefined}
                          className="cursor-pointer"
                        >
                          <circle cx={cx} cy={cy} r={c.radiusPx + 6} fill="transparent" />
                          {c.kind === 'coliform' && (
                            <circle cx={cx} cy={cy} r={c.radiusPx * 2.1} fill="#fef08a" fillOpacity="0.48" />
                          )}
                          <circle
                            cx={cx}
                            cy={cy}
                            r={c.radiusPx * 1.15}
                            fill={
                              c.kind === 'salmonella'
                                ? '#fb7185'
                                : c.kind === 'coliform'
                                ? '#facc15'
                                : '#fde047'
                            }
                            fillOpacity={c.kind === 'proteus' ? '0.88' : '0.94'}
                            stroke={
                              c.kind === 'salmonella'
                                ? '#e11d48'
                                : c.kind === 'coliform'
                                ? '#ca8a04'
                                : '#f43f5e'
                            }
                            strokeWidth="1.2"
                          />
                          {/* Shiny Jet-Black H2S Center for Salmonella / Faint Dark Center for Proteus */}
                          {c.kind === 'salmonella' && (
                            <>
                              <circle cx={cx} cy={cy} r={c.radiusPx * 0.62} fill="#09090b" />
                              <circle cx={cx - 1.5} cy={cy - 1.5} r={c.radiusPx * 0.18} fill="#ffffff" fillOpacity="0.65" />
                            </>
                          )}
                          {c.kind === 'proteus' && (
                            <circle cx={cx} cy={cy} r={c.radiusPx * 0.38} fill="#27272a" fillOpacity="0.82" />
                          )}
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {/* Mini Biochemical Confirmation Strip (TSI + Urea + LDC) */}
                <div className="bg-slate-800/90 border border-slate-700 rounded-2xl p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-sky-300">
                      {isAr ? 'شريط التأكيد (TSI · Urea · LDC)' : 'Confirmation Strip (TSI · Urea · LDC)'}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                        state.confirmationRun
                          ? 'bg-emerald-900/70 text-emerald-300'
                          : 'bg-slate-700 text-slate-300'
                      }`}
                    >
                      {state.confirmationRun
                        ? isAr
                          ? 'مقروء ✓'
                          : 'Confirmed ✓'
                        : isAr
                        ? 'انقر مستعمرة للفحص'
                        : 'Tap colony to test'}
                    </span>
                  </div>

                  {/* 3 Visual Biochemical Mini-Tubes */}
                  <svg viewBox="0 0 260 116" className="w-full h-28 select-none">
                    {/* 1. TSI Slant/Butt Tube */}
                    <g transform="translate(46, 52)">
                      <rect x="-15" y="-38" width="30" height="72" rx="12" fill="#1e293b" stroke="#64748b" strokeWidth="1.6" />
                      {state.confirmationRun ? (
                        <>
                          {/* Slant */}
                          <path d="M -13 -16 L 13 -2 L 13 10 L -13 10 Z" fill={profile.confirmation.tsi.slantColor} />
                          {/* Butt */}
                          <rect x="-13" y="8" width="26" height="24" rx="8" fill={profile.confirmation.tsi.buttColor} />
                          {/* H2S Black FeS Band */}
                          {profile.confirmation.tsi.hasBlackH2S && (
                            <rect x="-13" y="8" width="26" height="16" rx="4" fill="#09090b" fillOpacity="0.88" />
                          )}
                        </>
                      ) : (
                        <rect x="-13" y="-6" width="26" height="38" rx="8" fill="#ea580c" fillOpacity="0.45" />
                      )}
                      <text x="0" y="52" textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="800" direction="ltr">
                        {state.confirmationRun ? profile.confirmation.tsi.code : 'TSI'}
                      </text>
                    </g>

                    {/* 2. Urea Broth Tube */}
                    <g transform="translate(130, 52)">
                      <rect x="-15" y="-38" width="30" height="72" rx="12" fill="#1e293b" stroke="#64748b" strokeWidth="1.6" />
                      <rect
                        x="-13"
                        y="-4"
                        width="26"
                        height="36"
                        rx="9"
                        fill={state.confirmationRun ? profile.confirmation.urea.color : '#fde68a'}
                        fillOpacity={state.confirmationRun ? '0.92' : '0.45'}
                      />
                      <text x="0" y="52" textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="800" direction="ltr">
                        {state.confirmationRun
                          ? `Urea ${profile.confirmation.urea.positive ? '+' : '−'}`
                          : 'Urea'}
                      </text>
                    </g>

                    {/* 3. LDC (Lysine Decarboxylase) Tube */}
                    <g transform="translate(214, 52)">
                      <rect x="-15" y="-38" width="30" height="72" rx="12" fill="#1e293b" stroke="#64748b" strokeWidth="1.6" />
                      <rect
                        x="-13"
                        y="-4"
                        width="26"
                        height="36"
                        rx="9"
                        fill={state.confirmationRun ? profile.confirmation.ldc.color : '#a855f7'}
                        fillOpacity={state.confirmationRun ? '0.92' : '0.35'}
                      />
                      <text x="0" y="52" textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="800" direction="ltr">
                        {state.confirmationRun
                          ? `LDC ${profile.confirmation.ldc.positive ? '+' : '−'}`
                          : 'LDC'}
                      </text>
                    </g>
                  </svg>

                  {state.confirmationRun ? (
                    <div className="space-y-1 text-[11px] text-slate-200 bg-slate-900/70 rounded-xl p-2.5 border border-slate-700">
                      <div>
                        <strong className="text-amber-300" dir="ltr">TSI:</strong>{' '}
                        {profile.confirmation.tsi.label[lang]}
                      </div>
                      <div>
                        <strong
                          style={{
                            color: profile.confirmation.urea.positive ? '#f472b6' : '#fde047',
                          }}
                          dir="ltr"
                        >
                          Urea:
                        </strong>{' '}
                        {profile.confirmation.urea.label[lang]}
                      </div>
                      <div>
                        <strong
                          style={{
                            color: profile.confirmation.ldc.positive ? '#c084fc' : '#fde047',
                          }}
                          dir="ltr"
                        >
                          LDC:
                        </strong>{' '}
                        {profile.confirmation.ldc.label[lang]}
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400 text-center">
                      {isAr
                        ? 'انقر على إحدى المستعمرات على الطبق لنقلها إلى شريط التأكيد (TSI + Urea + LDC).'
                        : 'Tap a colony on the magnified XLD plate to inoculate the TSI + Urea + LDC strip.'}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="shrink-0 px-4 py-3 bg-slate-800 border-t border-slate-700 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setLensOpen(false)}
                className="px-3.5 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-extrabold cursor-pointer"
              >
                {isAr ? 'العودة للطاولة' : 'Back to Bench'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLensOpen(false);
                  setShowVerdictPanel(true);
                }}
                data-testid="lens-proceed-verdict-btn"
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-extrabold cursor-pointer"
              >
                {isAr ? 'إصدار قرار ISO 6579-1 ✓' : 'Proceed to ISO 6579-1 Verdict ✓'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

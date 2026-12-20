import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import {
  BPW_VOLUME_ML,
  SALMONELLA_MATRICES,
  SalmonellaState,
  TARGET_SAMPLE_WEIGHT_G,
} from '../../engine/salmonellaIsoEngine';
import { useI18n } from '../../i18n/I18nContext';
import {
  Point2D,
  advanceAlternatingRock,
  clientToSvgPoint,
  createRockTracker,
} from '../../utils/kineticPointer';

export interface SalmonellaScene1PreEnrichmentProps {
  state: SalmonellaState;
  onPlaceBagOnBalance: () => void;
  onTareBalance: () => void;
  onDispenseScoop: (grams: number) => void;
  onHomogenizeBag: (deltaPct: number) => void;
  onIncubateBpw: () => void;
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
 * Scene 1 — 100% Zero-Button Tactile Pre-Enrichment (ISO 6579-1):
 * 1. Drag 225 mL BPW Blending Bag onto Digital Analytical Balance (0.1 g)
 * 2. Tap physical TARE key on Balance (0.0 g)
 * 3. Drag Sterile Scoop from Sample Jar over the Bag & tilt/tap to dispense 25.0 g (1:10 ratio)
 * 4. Grab Blending Bag & rub/rock side-to-side (or inside Paddle Homogenizer) to 100% homogenization
 * 5. Drag homogenized Bag into 37 °C Incubator (18 h ± 2 h accelerated)
 */
export function SalmonellaScene1PreEnrichment({
  state,
  onPlaceBagOnBalance,
  onTareBalance,
  onDispenseScoop,
  onHomogenizeBag,
  onIncubateBpw,
  onAdvanceToScene2,
}: SalmonellaScene1PreEnrichmentProps) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const isMobile = useIsMobileViewport();
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;

  const matrix = SALMONELLA_MATRICES[state.matrixId];
  const svgRef = useRef<SVGSVGElement | null>(null);

  const vw = isMobile ? 420 : 880;
  const vh = isMobile ? 560 : 500;

  // Responsive coordinates: Mobile Portrait (420×560, Top ~58%, Bottom ~42%) vs Desktop (880×500)
  const balancePos = isMobile ? { x: 106, y: 242 } : { x: 174, y: 244 };
  const bagOnPanPos = isMobile ? { x: 106, y: 158 } : { x: 174, y: 154 };
  const homogenizerRect = isMobile
    ? { x: 194, y: 92, width: 100, height: 184 }
    : { x: 356, y: 88, width: 172, height: 196 };
  const incubatorRect = isMobile
    ? { x: 304, y: 92, width: 96, height: 184 }
    : { x: 604, y: 88, width: 224, height: 196 };

  // Bottom tray home positions
  const bagHome = isMobile ? { x: 102, y: 448 } : { x: 204, y: 424 };
  const jarPos = isMobile ? { x: 230, y: 454 } : { x: 468, y: 428 };
  const scoopHome = isMobile ? { x: 344, y: 452 } : { x: 642, y: 424 };

  const [dragTool, setDragTool] = useState<'bag' | 'scoop' | null>(null);
  const [dragPos, setDragPos] = useState<Point2D | null>(null);
  const [bagTiltDeg, setBagTiltDeg] = useState(0);
  const [scoopTilted, setScoopTilted] = useState(false);
  const [pourFlash, setPourFlash] = useState(false);
  const [incubatingPct, setIncubatingPct] = useState(0);
  const [isIncubating, setIsIncubating] = useState(false);

  const rockRef = useRef(createRockTracker());
  const lastScoopPourMsRef = useRef(0);
  const scoopOverBagRef = useRef(false);

  const toSvg = useCallback(
    (e: React.PointerEvent) =>
      clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vw, vh),
    [vw, vh]
  );

  // Accelerated 18 h ± 2 h BPW pre-enrichment timer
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
      onIncubateBpw();
    }
  }, [isIncubating, incubatingPct, onIncubateBpw]);

  const triggerPourFlash = useCallback(() => {
    setPourFlash(true);
    window.setTimeout(() => setPourFlash(false), 320);
  }, []);

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragTool) return;
    const pt = toSvg(e);
    setDragPos(pt);

    if (dragTool === 'bag') {
      // Phase A: Drop BPW bag onto Balance Pan
      if (!state.bagOnBalance) {
        if (Math.hypot(pt.x - bagOnPanPos.x, pt.y - bagOnPanPos.y) < 62) {
          onPlaceBagOnBalance();
          setDragTool(null);
          setDragPos(null);
        }
        return;
      }

      // Phase B: Homogenize (rub/rock side-to-side on bench or inside Paddle Homogenizer)
      if (state.weightConfirmed && !state.homogenized) {
        const anchorX =
          pt.x > homogenizerRect.x - 20 && pt.x < homogenizerRect.x + homogenizerRect.width + 20
            ? homogenizerRect.x + homogenizerRect.width / 2
            : bagOnPanPos.x;
        const res = advanceAlternatingRock(rockRef.current, pt.x, anchorX, 18);
        rockRef.current = res.next;
        setBagTiltDeg(res.next.tiltDeg * 1.35);
        if (res.rockTriggered) {
          onHomogenizeBag(22);
        }
        return;
      }

      // Phase C: Drag homogenized BPW bag into 37 °C Incubator
      if (state.homogenized && !state.bpwIncubated && !isIncubating) {
        const incCenter = {
          x: incubatorRect.x + incubatorRect.width / 2,
          y: incubatorRect.y + incubatorRect.height / 2,
        };
        if (Math.hypot(pt.x - incCenter.x, pt.y - incCenter.y) < 76) {
          setDragTool(null);
          setDragPos(null);
          setBagTiltDeg(0);
          setIncubatingPct(10);
          setIsIncubating(true);
        }
      }
      return;
    }

    if (dragTool === 'scoop') {
      const mouthPt = { x: bagOnPanPos.x, y: bagOnPanPos.y - 46 };
      const dist = Math.hypot(pt.x - mouthPt.x, pt.y - mouthPt.y);
      const overMouth = dist < 58;
      setScoopTilted(overMouth);

      if (overMouth && !state.weightConfirmed) {
        const now = Date.now();
        // Dispense 5.0 g when entering mouth zone or every 480 ms of tilting motion over the bag
        if (!scoopOverBagRef.current || now - lastScoopPourMsRef.current > 480) {
          scoopOverBagRef.current = true;
          lastScoopPourMsRef.current = now;
          onDispenseScoop(5.0);
          if (state.balanceTared) {
            triggerPourFlash();
          }
        }
      } else if (!overMouth) {
        scoopOverBagRef.current = false;
      }
    }
  };

  const handlePointerUp = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    setDragTool(null);
    setDragPos(null);
    setBagTiltDeg(0);
    setScoopTilted(false);
    scoopOverBagRef.current = false;
  };

  const getInstruction = (): string => {
    if (!state.bagOnBalance) {
      return isAr
        ? '١. اسحب كيس التجانس (225 mL BPW) وضعه فوق كفّة الميزان التحليلي'
        : '1. Drag the 225 mL BPW Blending Bag onto the analytical balance pan';
    }
    if (!state.balanceTared) {
      return isAr
        ? '٢. اضغط على مفتاح TARE على الميزان لتصفير الوزن إلى 0.0 g'
        : '2. Tap the physical TARE key on the balance to zero to 0.0 g';
    }
    if (!state.weightConfirmed) {
      return isAr
        ? `٣. اسحب الملعقة المعقّمة فوق فوهة الكيس وأمِلها لوزن 25.0 g (${state.sampleWeightGrams.toFixed(1)} / 25.0 g)`
        : `3. Drag & tilt the Sterile Scoop over the bag mouth to weigh 25.0 g (${state.sampleWeightGrams.toFixed(1)} / 25.0 g)`;
    }
    if (!state.homogenized) {
      return isAr
        ? `٤. أمسِك كيس BPW واسحبه داخل المجانس المجدافي أو حرّكه يميناً ويساراً للتجانس (${state.homogenizePct}%)`
        : `4. Grab the BPW bag and rock it side-to-side (or in Paddle Homogenizer) to 100% (${state.homogenizePct}%)`;
    }
    if (!state.bpwIncubated && !isIncubating) {
      return isAr
        ? '٥. اسحب كيس BPW المتجانس داخل حاضنة 37 °C للإثراء الأولي (18 ساعة)'
        : '5. Drag the homogenized BPW bag into the 37 °C Incubator (18 h ± 2 h)';
    }
    if (isIncubating) {
      return isAr
        ? `جارٍ الإثراء الأولي غير الانتقائي عند 37 °C (18 h)... ${incubatingPct}%`
        : `Pre-enriching in BPW at 37 °C (18 h ± 2 h)... ${incubatingPct}%`;
    }
    return isAr
      ? 'اكتمل الإثراء الأولي في BPW (18 h @ 37 °C) ✓ — انتقل للإثراء الانتقائي المزدوج'
      : 'BPW Pre-Enrichment complete (18 h @ 37 °C) ✓ — proceed to Dual Selective Enrichment';
  };

  const renderBagPos: Point2D =
    dragTool === 'bag' && dragPos
      ? dragPos
      : state.bpwIncubated
      ? {
          x: incubatorRect.x + incubatorRect.width / 2,
          y: incubatorRect.y + incubatorRect.height / 2 + 12,
        }
      : state.homogenized
      ? {
          x: homogenizerRect.x + homogenizerRect.width / 2,
          y: homogenizerRect.y + homogenizerRect.height / 2 + 6,
        }
      : state.bagOnBalance
      ? bagOnPanPos
      : bagHome;

  const renderScoopPos = dragTool === 'scoop' && dragPos ? dragPos : scoopHome;

  const balanceReadout = !state.bagOnBalance
    ? '0.0 g'
    : !state.balanceTared
    ? '232.4 g'
    : `${state.sampleWeightGrams.toFixed(1)} g`;

  const bagInTray = !state.bagOnBalance && dragTool !== 'bag';
  const paddlesMoving =
    dragTool === 'bag' && state.weightConfirmed && !state.homogenized;

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-50 overflow-hidden">
      {/* Compact Instruction Header */}
      <div className="shrink-0 px-3 sm:px-4 py-1.5 sm:py-2 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="shrink-0 px-2 py-0.5 rounded-md bg-sky-100 text-sky-900 text-xs font-extrabold">
            {isAr ? 'المرحلة ١ · BPW' : 'Scene 1 · BPW'}
          </span>
          <p className="text-xs sm:text-sm font-bold text-slate-800 leading-snug">
            {getInstruction()}
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] font-bold shrink-0">
          <span
            className={`px-2 py-0.5 rounded-md border ${
              state.weightConfirmed
                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}
            dir="ltr"
          >
            {state.sampleWeightGrams.toFixed(1)} / {TARGET_SAMPLE_WEIGHT_G.toFixed(0)} g
          </span>
          <span
            className={`px-2 py-0.5 rounded-md border ${
              state.homogenized
                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}
          >
            {isAr ? 'التجانس' : 'Blend'} {state.homogenizePct}%
          </span>
          <span
            className={`px-2 py-0.5 rounded-md border ${
              state.bpwIncubated
                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                : 'bg-slate-100 text-slate-500 border-slate-200'
            }`}
            dir="ltr"
          >
            37 °C {state.bpwIncubated ? '✓' : '○'}
          </span>
        </div>
      </div>

      {/* Main Tactile Interactive SVG Stage */}
      <div className="relative flex-1 min-h-0 w-full flex items-center justify-center bg-[#f1f5f9] p-0.5 sm:p-2 overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vw} ${vh}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onLostPointerCapture={() => handlePointerUp()}
          data-testid="salmonella-scene1-svg"
          className="w-full h-full max-w-[960px] select-none touch-none"
        >
          <defs>
            <linearGradient id="salBpwLiquid" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={state.homogenized ? '#fde68a' : '#fef3c7'} stopOpacity="0.82" />
              <stop offset="100%" stopColor={state.homogenized ? '#d97706' : '#f59e0b'} stopOpacity="0.65" />
            </linearGradient>
            <linearGradient id="salBagPoly" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.88" />
              <stop offset="35%" stopColor="#f8fafc" stopOpacity="0.6" />
              <stop offset="85%" stopColor="#e2e8f0" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#cbd5e1" stopOpacity="0.88" />
            </linearGradient>
            <linearGradient id="salSteel" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#e2e8f0" />
              <stop offset="50%" stopColor="#cbd5e1" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>
            <filter id="salShadow" x="-15%" y="-15%" width="130%" height="135%">
              <feDropShadow dx="0" dy="3" stdDeviation="3.5" floodColor="#0f172a" floodOpacity="0.16" />
            </filter>
          </defs>

          <rect x="0" y="0" width={vw} height={vh} rx="14" fill="#f1f5f9" />

          {/* ================= TOP ZONE (~58%): BALANCE + PADDLE HOMOGENIZER + 37 °C INCUBATOR ================= */}
          <g data-tour="sal-bpw">
            <rect
              x={isMobile ? 12 : 24}
              y={isMobile ? 12 : 16}
              width={isMobile ? 396 : 832}
              height={isMobile ? 308 : 306}
              rx="16"
              fill="#ffffff"
              stroke="#cbd5e1"
              strokeWidth="1.6"
            />
            <text
              x={isMobile ? 210 : 440}
              y={isMobile ? 36 : 42}
              textAnchor="middle"
              fill="#0f172a"
              fontSize={isMobile ? 14 : 15.5}
              fontWeight="800"
            >
              {isAr
                ? `الإثراء الأولي (\u206625 g + 225 mL BPW\u2069 · نسبة \u20661:10\u2069)`
                : `Non-Selective Pre-Enrichment (25 g + 225 mL BPW · 1:10 Ratio)`}
            </text>

            {/* 1. Analytical Balance (0.1 g) */}
            <g transform={`translate(${balancePos.x}, ${balancePos.y})`} filter="url(#salShadow)">
              {/* Weighing Pan */}
              <rect
                x={isMobile ? -44 : -56}
                y="-38"
                width={isMobile ? 88 : 112}
                height="9"
                rx="4"
                fill="url(#salSteel)"
                stroke="#475569"
                strokeWidth="1.4"
              />
              <rect x="-12" y="-29" width="24" height="10" fill="#64748b" />
              {/* Balance Drop Target Ring when waiting for bag */}
              {!state.bagOnBalance && (
                <rect
                  x={isMobile ? -42 : -52}
                  y="-118"
                  width={isMobile ? 84 : 104}
                  height="74"
                  rx="10"
                  fill="#e0f2fe"
                  fillOpacity="0.45"
                  stroke="#0284c7"
                  strokeWidth="2"
                  strokeDasharray="6 4"
                />
              )}
              {/* Balance Housing */}
              <path
                d={
                  isMobile
                    ? 'M -58 -19 L 58 -19 L 66 36 L -66 36 Z'
                    : 'M -76 -19 L 76 -19 L 86 42 L -86 42 Z'
                }
                fill="#f8fafc"
                stroke="#64748b"
                strokeWidth="1.8"
              />
              {/* Digital LCD Screen */}
              <rect
                x={isMobile ? -48 : -64}
                y="-10"
                width={isMobile ? 60 : 82}
                height="28"
                rx="5"
                fill="#0f172a"
              />
              <text
                x={isMobile ? -18 : -23}
                y="9"
                textAnchor="middle"
                fill={state.weightConfirmed ? '#34d399' : '#38bdf8'}
                fontSize={isMobile ? 13 : 15}
                fontWeight="900"
                fontFamily="monospace"
                direction="ltr"
              >
                {balanceReadout}
              </text>
              {/* Physical TARE Hardware Switch Button */}
              <g
                onClick={(e) => {
                  e.stopPropagation();
                  onTareBalance();
                }}
                data-testid="salmonella-tare-btn"
                className="cursor-pointer"
              >
                <rect
                  x={isMobile ? 16 : 24}
                  y="-10"
                  width={isMobile ? 38 : 48}
                  height="28"
                  rx="6"
                  fill={state.bagOnBalance && !state.balanceTared ? '#0284c7' : '#cbd5e1'}
                  stroke={state.bagOnBalance && !state.balanceTared ? '#0369a1' : '#64748b'}
                  strokeWidth="1.5"
                />
                <text
                  x={isMobile ? 35 : 48}
                  y="8"
                  textAnchor="middle"
                  fill={state.bagOnBalance && !state.balanceTared ? '#ffffff' : '#334155'}
                  fontSize="11"
                  fontWeight="900"
                  direction={isAr ? 'rtl' : 'ltr'}
                >
                  {isAr ? 'تصفير' : 'TARE'}
                </text>
              </g>
              <text
                x="0"
                y={isMobile ? 54 : 60}
                textAnchor="middle"
                fill="#334155"
                fontSize="12"
                fontWeight="800"
              >
                {isAr ? 'ميزان تحليلي (\u20660.1 g\u2069)' : 'Balance (0.1 g)'}
              </text>
            </g>

            {/* 2. Paddle Homogenizer */}
            <g data-testid="salmonella-homogenizer" filter="url(#salShadow)">
              <rect
                x={homogenizerRect.x}
                y={homogenizerRect.y}
                width={homogenizerRect.width}
                height={homogenizerRect.height}
                rx="14"
                fill="#f8fafc"
                stroke={
                  state.weightConfirmed && !state.homogenized ? '#0284c7' : '#64748b'
                }
                strokeWidth={state.weightConfirmed && !state.homogenized ? 2.4 : 1.7}
                strokeDasharray={
                  state.weightConfirmed && !state.homogenized ? '6 4' : 'none'
                }
              />
              {/* Top control bezel */}
              <rect
                x={homogenizerRect.x + 8}
                y={homogenizerRect.y + 8}
                width={homogenizerRect.width - 16}
                height="28"
                rx="6"
                fill="#0f172a"
              />
              <text
                x={homogenizerRect.x + homogenizerRect.width / 2}
                y={homogenizerRect.y + 26}
                textAnchor="middle"
                fill={state.homogenized ? '#34d399' : '#fbbf24'}
                fontSize={isMobile ? 11 : 13}
                fontWeight="900"
                fontFamily="monospace"
                direction="ltr"
              >
                {state.homogenized
                  ? '100% READY'
                  : `BLEND ${state.homogenizePct}%`}
              </text>
              {/* Paddle Chamber Window */}
              <rect
                x={homogenizerRect.x + 10}
                y={homogenizerRect.y + 44}
                width={homogenizerRect.width - 20}
                height={homogenizerRect.height - 62}
                rx="10"
                fill="#e2e8f0"
                stroke="#94a3b8"
                strokeWidth="1.4"
              />
              {/* Twin Reciprocating Stainless Paddles */}
              <rect
                x={homogenizerRect.x + 16}
                y={homogenizerRect.y + 62 + (paddlesMoving ? -5 : 0)}
                width={homogenizerRect.width / 2 - 20}
                height={homogenizerRect.height - 96}
                rx="5"
                fill="url(#salSteel)"
                stroke="#64748b"
              />
              <rect
                x={homogenizerRect.x + homogenizerRect.width / 2 + 4}
                y={homogenizerRect.y + 62 + (paddlesMoving ? 5 : 0)}
                width={homogenizerRect.width / 2 - 20}
                height={homogenizerRect.height - 96}
                rx="5"
                fill="url(#salSteel)"
                stroke="#64748b"
              />
              <text
                x={homogenizerRect.x + homogenizerRect.width / 2}
                y={homogenizerRect.y + homogenizerRect.height + 18}
                textAnchor="middle"
                fill="#334155"
                fontSize="12"
                fontWeight="800"
              >
                {isAr ? 'المجانس المجدافي' : 'Paddle Homogenizer'}
              </text>
            </g>

            {/* 3. 37 °C Pre-Enrichment Incubator */}
            <g data-testid="salmonella-scene1-incubator" filter="url(#salShadow)">
              <rect
                x={incubatorRect.x}
                y={incubatorRect.y}
                width={incubatorRect.width}
                height={incubatorRect.height}
                rx="14"
                fill="#e2e8f0"
                stroke={
                  state.homogenized && !state.bpwIncubated ? '#059669' : '#64748b'
                }
                strokeWidth={state.homogenized && !state.bpwIncubated ? 2.5 : 1.7}
                strokeDasharray={
                  state.homogenized && !state.bpwIncubated ? '6 4' : 'none'
                }
              />
              <rect
                x={incubatorRect.x + 8}
                y={incubatorRect.y + 8}
                width={incubatorRect.width - 16}
                height="28"
                rx="6"
                fill="#0f172a"
              />
              <text
                x={incubatorRect.x + incubatorRect.width / 2}
                y={incubatorRect.y + 26}
                textAnchor="middle"
                fill="#34d399"
                fontSize={isMobile ? 12 : 14}
                fontWeight="900"
                fontFamily="monospace"
                direction="ltr"
              >
                37.0 °C
              </text>
              <rect
                x={incubatorRect.x + 10}
                y={incubatorRect.y + 44}
                width={incubatorRect.width - 20}
                height={incubatorRect.height - 62}
                rx="10"
                fill={isIncubating ? '#fef3c7' : '#cbd5e1'}
                stroke="#475569"
                strokeWidth="1.4"
              />
              <text
                x={incubatorRect.x + incubatorRect.width / 2}
                y={incubatorRect.y + incubatorRect.height - 28}
                textAnchor="middle"
                fill="#0f172a"
                fontSize={isMobile ? 11 : 13}
                fontWeight="800"
                direction="ltr"
              >
                {isIncubating
                  ? `${incubatingPct}%`
                  : state.bpwIncubated
                  ? '18 h ✓'
                  : '18 h ± 2 h'}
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

          {/* ================= BOTTOM ZONE (~42%): TOOLS & SAMPLE TRAY ================= */}
          <g>
            <rect
              x={isMobile ? 12 : 24}
              y={isMobile ? 334 : 334}
              width={isMobile ? 396 : 832}
              height={isMobile ? 214 : 154}
              rx="16"
              fill="#ffffff"
              stroke="#cbd5e1"
              strokeWidth="1.6"
            />
            <text
              x={isMobile ? 210 : 440}
              y={isMobile ? 358 : 358}
              textAnchor="middle"
              fill="#0f172a"
              fontSize={isMobile ? 14 : 15}
              fontWeight="800"
            >
              {isAr
                ? `صينية العينة والأدوات المعقّمة (${matrix.badge.ar})`
                : `Sterile Sample & Pre-Enrichment Tray (${matrix.badge.en})`}
            </text>

            {/* Ghost slot for BPW Bag in Tray */}
            <rect
              x={bagHome.x - 42}
              y={bagHome.y - 54}
              width="84"
              height="108"
              rx="10"
              fill="#f8fafc"
              stroke="#cbd5e1"
              strokeDasharray="4 4"
            />
            {!bagInTray && (
              <text
                x={bagHome.x}
                y={bagHome.y + 4}
                textAnchor="middle"
                fill="#94a3b8"
                fontSize="11"
                fontWeight="700"
                direction="ltr"
              >
                225 mL BPW ✓
              </text>
            )}

            {/* Food Matrix Sample Jar */}
            <g transform={`translate(${jarPos.x}, ${jarPos.y})`} filter="url(#salShadow)">
              <rect
                x="-36"
                y="-34"
                width="72"
                height="72"
                rx="12"
                fill="#f8fafc"
                stroke="#64748b"
                strokeWidth="1.8"
              />
              {/* Sample Contents */}
              <rect
                x="-32"
                y="-6"
                width="64"
                height="40"
                rx="8"
                fill={matrix.sampleColor}
              />
              {/* Sample Texture Granules */}
              {[-18, -6, 8, 18, -12, 4, 14].map((gx, i) => (
                <circle
                  key={gx}
                  cx={gx}
                  cy={6 + (i % 3) * 8}
                  r={3.2}
                  fill={matrix.sampleGranuleColor}
                  opacity="0.72"
                />
              ))}
              {/* Jar Rim */}
              <rect x="-32" y="-42" width="64" height="10" rx="4" fill="#cbd5e1" stroke="#475569" />
              <line x1="-22" y1="-26" x2="-22" y2="28" stroke="#ffffff" strokeWidth="3" strokeOpacity="0.75" />
              <text x="0" y="54" textAnchor="middle" fill="#0f172a" fontSize="12" fontWeight="800">
                {isAr ? matrix.badge.ar : matrix.badge.en}
              </text>
            </g>
          </g>

          {/* ================= DRAGGABLE 225 mL BPW BLENDING BAG ================= */}
          <g
            transform={`translate(${renderBagPos.x}, ${renderBagPos.y}) rotate(${bagTiltDeg})`}
            onPointerDown={(e) => {
              if (state.bpwIncubated || isIncubating) return;
              // Allow dragging if not yet on balance, OR once 25 g is weighed (for homogenizing & incubating)
              if (state.bagOnBalance && !state.weightConfirmed) return;
              e.stopPropagation();
              safeSetPointerCapture(svgRef.current, e.pointerId);
              rockRef.current = createRockTracker();
              setDragTool('bag');
              setDragPos(toSvg(e));
            }}
            data-testid="salmonella-bpw-bag"
            className={
              !state.bagOnBalance || (state.weightConfirmed && !state.bpwIncubated)
                ? 'cursor-grab active:cursor-grabbing'
                : ''
            }
            filter="url(#salShadow)"
          >
            <rect x="-42" y="-56" width="84" height="114" fill="transparent" />
            {/* Sterile Bag Outer Poly Body */}
            <path
              d="M -32 -46 L 32 -46 L 35 42 Q 35 48 28 48 L -28 48 Q -35 48 -35 42 Z"
              fill="url(#salBagPoly)"
              stroke={state.homogenized ? '#059669' : '#0284c7'}
              strokeWidth="1.9"
            />
            {/* Top Wire Seal Collar */}
            <rect x="-34" y="-50" width="68" height="8" rx="3" fill="#0284c7" />
            {/* 225 mL Golden-Clear BPW Liquid */}
            <path
              d="M -31 -4 L 31 -4 L 33 41 Q 33 46 27 46 L -27 46 Q -33 46 -33 41 Z"
              fill="url(#salBpwLiquid)"
            />
            {/* Meniscus */}
            <ellipse cx="0" cy="-4" rx="31" ry="4.5" fill="#fde68a" fillOpacity="0.9" />
            {/* Added Food Sample Particles inside BPW */}
            {state.sampleWeightGrams > 0 && (
              <g>
                {Array.from({ length: Math.min(10, Math.ceil(state.sampleWeightGrams / 2.5)) }).map(
                  (_, idx) => (
                    <circle
                      key={idx}
                      cx={-18 + (idx % 5) * 9}
                      cy={state.homogenized ? 8 + Math.floor(idx / 5) * 16 : 24 + (idx % 2) * 10}
                      r={state.homogenized ? 2.4 : 4.2}
                      fill={matrix.sampleGranuleColor}
                      opacity={state.homogenized ? 0.55 : 0.9}
                    />
                  )
                )}
              </g>
            )}
            {/* Falling granules flash during scoop pour */}
            {pourFlash && (
              <g>
                <circle cx="-4" cy="-32" r="3" fill={matrix.sampleGranuleColor} />
                <circle cx="3" cy="-22" r="3.2" fill={matrix.sampleGranuleColor} />
                <circle cx="-1" cy="-12" r="2.8" fill={matrix.sampleGranuleColor} />
              </g>
            )}
            {/* Specular highlight */}
            <line x1="-22" y1="-34" x2="-22" y2="36" stroke="#ffffff" strokeWidth="3" strokeOpacity="0.72" />
            <text
              x="0"
              y="22"
              textAnchor="middle"
              fill="#78350f"
              fontSize="12"
              fontWeight="900"
              direction="ltr"
            >
              {BPW_VOLUME_ML} mL BPW
            </text>
            {bagInTray && (
              <text x="0" y="64" textAnchor="middle" fill="#0369a1" fontSize="12" fontWeight="800">
                {isAr ? 'كيس BPW المعقّم' : '225 mL BPW Bag'}
              </text>
            )}
          </g>

          {/* ================= DRAGGABLE STERILE SAMPLE SCOOP ================= */}
          {!state.weightConfirmed && (
            <g
              transform={`translate(${renderScoopPos.x}, ${renderScoopPos.y}) rotate(${
                scoopTilted ? -38 : 0
              })`}
              onPointerDown={(e) => {
                e.stopPropagation();
                safeSetPointerCapture(svgRef.current, e.pointerId);
                setDragTool('scoop');
                setDragPos(toSvg(e));
              }}
              data-testid="salmonella-sample-scoop"
              className="cursor-grab active:cursor-grabbing"
              filter="url(#salShadow)"
            >
              <rect x="-38" y="-36" width="76" height="82" fill="transparent" />
              {/* Scoop Handle */}
              <rect
                x="-4"
                y="-4"
                width="38"
                height="10"
                rx="5"
                fill="#0284c7"
                stroke="#0369a1"
                strokeWidth="1.2"
              />
              {/* Scoop Cup */}
              <path
                d="M -28 -8 L -4 -8 L -4 12 Q -16 18 -28 8 Z"
                fill="#f8fafc"
                stroke="#475569"
                strokeWidth="1.6"
              />
              {/* Sample mound inside scoop */}
              <ellipse cx="-16" cy="-6" rx="10" ry="6" fill={matrix.sampleColor} stroke={matrix.sampleGranuleColor} strokeWidth="1" />
              <text x="2" y="34" textAnchor="middle" fill="#0f172a" fontSize="12" fontWeight="800">
                {isAr ? 'ملعقة العينة (+5g)' : 'Sterile Scoop (+5g)'}
              </text>
            </g>
          )}
        </svg>
      </div>

      {/* Bottom Advance Bar when 18 h BPW Pre-Enrichment finishes */}
      {state.bpwIncubated && (
        <div className="shrink-0 px-3 sm:px-4 py-2.5 bg-emerald-50 border-t border-emerald-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-emerald-900 text-xs sm:text-sm font-bold min-w-0">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="truncate">
              {isAr
                ? 'تم إنعاش الخلايا في BPW (25g + 225mL عند 37 °C لمدة 18 ساعة) ✓'
                : 'BPW Pre-Enrichment complete (25 g + 225 mL @ 37 °C, 18 h) ✓'}
            </span>
          </div>
          <button
            type="button"
            onClick={onAdvanceToScene2}
            data-testid="salmonella-advance-scene2-btn"
            className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-extrabold shadow-sm transition-colors cursor-pointer"
          >
            <span>{isAr ? 'المرحلة ٢: RVS و MKTTn' : 'Scene 2: RVS & MKTTn'}</span>
            <ForwardIcon className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

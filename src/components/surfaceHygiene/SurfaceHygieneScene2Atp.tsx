import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { ArrowLeft, ArrowRight, CheckCircle2, Zap } from 'lucide-react';
import {
  SURFACE_INDUSTRIES,
  SurfaceHygieneState,
  classifyAtpVerdict,
} from '../../engine/surfaceHygieneEngine';
import { useI18n } from '../../i18n/I18nContext';
import {
  Point2D,
  advanceAlternatingRock,
  clientToSvgPoint,
  createRockTracker,
} from '../../utils/kineticPointer';

export interface SurfaceHygieneScene2AtpProps {
  state: SurfaceHygieneState;
  onReinsertSwab: () => void;
  onSnapValve: () => void;
  onSqueezeBulb: (deltaPct: number) => void;
  onShakeTube: (deltaPct: number) => void;
  onSetLidOpen: (open: boolean) => void;
  onInsertInLuminometer: () => void;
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
 * Scene 2A — 100% Tactile Zero-Button ATP Bioluminescence Assay:
 * 1. Drag used swab back into translucent reaction tube
 * 2. Swipe/bend amber Luciferin–Luciferase Snap-Valve bulb sideways to snap open
 * 3. Press-and-hold amber bulb to squeeze reagent down onto swab tip
 * 4. Grab tube and shake side-to-side (5 s kinetic shake)
 * 5. Swipe open Handheld ATP Luminometer lid -> drag tube into chamber -> swipe lid shut -> 15 s RLU readout
 */
export function SurfaceHygieneScene2Atp({
  state,
  onReinsertSwab,
  onSnapValve,
  onSqueezeBulb,
  onShakeTube,
  onSetLidOpen,
  onInsertInLuminometer,
  onAdvanceToScene3,
}: SurfaceHygieneScene2AtpProps) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const isMobile = useIsMobileViewport();
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;

  const industry = SURFACE_INDUSTRIES[state.industryId];
  const svgRef = useRef<SVGSVGElement | null>(null);

  const vw = isMobile ? 420 : 880;
  const vh = isMobile ? 560 : 500;

  // Top Zone (~58% mobile): Handheld ATP Luminometer Station
  // Bottom Zone (~42% mobile): ATP Snap-Valve Activation & Shake Tray
  const lumCenter = isMobile ? { x: 210, y: 188 } : { x: 616, y: 256 };
  const tubeHome = isMobile ? { x: 155, y: 454 } : { x: 204, y: 268 };
  const swabTrayHome = isMobile ? { x: 300, y: 454 } : { x: 342, y: 268 };

  const [dragMode, setDragMode] = useState<
    'swab-reinsert' | 'snap-bulb' | 'squeeze-bulb' | 'shake-or-move-tube' | 'lid-swipe' | null
  >(null);
  const [dragPos, setDragPos] = useState<Point2D | null>(null);
  const [bulbBendDeg, setBulbBendDeg] = useState(0);
  const [tubeTiltDeg, setTubeTiltDeg] = useState(0);

  const startPtRef = useRef<Point2D | null>(null);
  const rockRef = useRef(createRockTracker());
  const squeezeTimerRef = useRef<number | null>(null);

  const toSvg = useCallback(
    (e: React.PointerEvent) =>
      clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vw, vh),
    [vw, vh]
  );

  // Continuous hold-to-squeeze reagent loop
  useEffect(() => {
    if (dragMode !== 'squeeze-bulb' || state.atpReagentDispensed) {
      if (squeezeTimerRef.current) {
        window.clearInterval(squeezeTimerRef.current);
        squeezeTimerRef.current = null;
      }
      return;
    }
    squeezeTimerRef.current = window.setInterval(() => {
      onSqueezeBulb(9);
    }, 95);
    return () => {
      if (squeezeTimerRef.current) {
        window.clearInterval(squeezeTimerRef.current);
        squeezeTimerRef.current = null;
      }
    };
  }, [dragMode, state.atpReagentDispensed, onSqueezeBulb]);

  const handleSwabReinsertDown = (e: React.PointerEvent<SVGGElement>) => {
    if (state.atpSwabReinserted) return;
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = toSvg(e);
    setDragMode('swab-reinsert');
    setDragPos(pt);
  };

  const handleBulbPointerDown = (e: React.PointerEvent<SVGGElement>) => {
    if (!state.atpSwabReinserted || state.atpReagentDispensed) return;
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = toSvg(e);
    startPtRef.current = pt;
    if (!state.atpValveSnapped) {
      setDragMode('snap-bulb');
      setDragPos(pt);
    } else {
      setDragMode('squeeze-bulb');
      onSqueezeBulb(12);
    }
  };

  const handleTubePointerDown = (e: React.PointerEvent<SVGGElement>) => {
    if (!state.atpSwabReinserted || state.luminometerTubeInserted) return;
    // Allow tube grab for shaking (after dispense) or dragging into luminometer
    if (!state.atpReagentDispensed) return;
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = toSvg(e);
    startPtRef.current = pt;
    rockRef.current = createRockTracker();
    setDragMode('shake-or-move-tube');
    setDragPos(pt);
  };

  const handleLidPointerDown = (e: React.PointerEvent<SVGGElement>) => {
    if (state.luminometerMeasuring || state.luminometerReadingDone) return;
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    startPtRef.current = toSvg(e);
    setDragMode('lid-swipe');
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragMode) return;
    const pt = toSvg(e);
    setDragPos(pt);

    if (dragMode === 'swab-reinsert') {
      const distToTube = Math.hypot(pt.x - tubeHome.x, pt.y - (tubeHome.y - 36));
      if (distToTube < 56) {
        onReinsertSwab();
        setDragMode(null);
        setDragPos(null);
      }
      return;
    }

    if (dragMode === 'snap-bulb' && startPtRef.current) {
      const dx = pt.x - startPtRef.current.x;
      const clampedDeg = Math.max(-38, Math.min(38, dx * 0.85));
      setBulbBendDeg(clampedDeg);
      if (Math.abs(dx) >= 24) {
        onSnapValve();
        setBulbBendDeg(0);
        setDragMode('squeeze-bulb');
      }
      return;
    }

    if (dragMode === 'shake-or-move-tube') {
      // Check if user dragged tube toward luminometer chamber opening
      const chamberTarget = { x: lumCenter.x - 2, y: lumCenter.y - 98 };
      const distToChamber = Math.hypot(pt.x - chamberTarget.x, pt.y - chamberTarget.y);
      if (distToChamber < 64) {
        onInsertInLuminometer();
        setDragMode(null);
        setDragPos(null);
        setTubeTiltDeg(0);
        return;
      }

      // Otherwise track side-to-side kinetic shaking to mix ATP + Luciferin
      if (!state.atpMixed) {
        const res = advanceAlternatingRock(rockRef.current, pt.x, tubeHome.x, 20);
        rockRef.current = res.next;
        setTubeTiltDeg(res.next.tiltDeg * 1.4);
        if (res.rockTriggered) {
          onShakeTube(22);
        }
      }
      return;
    }

    if (dragMode === 'lid-swipe' && startPtRef.current) {
      const dx = pt.x - startPtRef.current.x;
      const dy = pt.y - startPtRef.current.y;
      if (!state.luminometerLidOpen && (dy < -18 || dx < -18)) {
        onSetLidOpen(true);
        setDragMode(null);
      } else if (state.luminometerLidOpen && (dy > 18 || dx > 18)) {
        onSetLidOpen(false);
        setDragMode(null);
      }
    }
  };

  const cancelPointer = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    setDragMode(null);
    setDragPos(null);
    setBulbBendDeg(0);
    setTubeTiltDeg(0);
    startPtRef.current = null;
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    safeReleasePointerCapture(svgRef.current, e.pointerId);
    if (dragMode === 'lid-swipe' && startPtRef.current) {
      // Also support clean gentle flip tap-pull on lid hinge for mobile ergonomics
      onSetLidOpen(!state.luminometerLidOpen);
    }
    setDragMode(null);
    setDragPos(null);
    setBulbBendDeg(0);
    setTubeTiltDeg(0);
    startPtRef.current = null;
  };

  const getInstruction = (): string => {
    if (!state.atpSwabReinserted) {
      return isAr
        ? '١. اسحب المسحة المستعملة وأعدها داخل أنبوب التفاعل الشفاف'
        : '1. Drag the swab back down into the translucent ATP reaction tube';
    }
    if (!state.atpValveSnapped) {
      return isAr
        ? '٢. اثنِ صمام الكاشف العنبري (Snap-Valve) جانبياً حتى ينكسر ويفتح'
        : '2. Swipe/bend the amber Snap-Valve bulb sideways to snap it open';
    }
    if (!state.atpReagentDispensed) {
      return isAr
        ? '٣. اضغط باستمرار على البصلة العنبرية لعصر كاشف Luciferin–Luciferase'
        : '3. Press & hold the amber bulb to squeeze Luciferin–Luciferase onto the tip';
    }
    if (!state.atpMixed) {
      return isAr
        ? '٤. أمسِك الأنبوب ورجّه يميناً ويساراً (5 ثوانٍ) لتفاعل ATP والكاشف'
        : '4. Grab the ATP tube and shake side-to-side (5 s) to mix the reaction';
    }
    if (!state.luminometerLidOpen && !state.luminometerTubeInserted) {
      return isAr
        ? '٥. اسحب غطاء جهاز ATP Luminometer للأعلى لفتح حجرة القياس'
        : '5. Swipe open the Handheld ATP Luminometer chamber lid';
    }
    if (!state.luminometerTubeInserted) {
      return isAr
        ? '٦. اسحب أنبوب المسحة المُفعَّل وأدخله عمودياً داخل حجرة الجهاز'
        : '6. Drag the activated ATP swab tube vertically into the test chamber';
    }
    if (state.luminometerLidOpen) {
      return isAr
        ? '٧. اسحب غطاء الجهاز للأسفل لإغلاقه وبدء عداد القياس (15 ثانية)'
        : '7. Swipe the chamber lid shut to begin the 15-second bioluminescence read';
    }
    if (state.luminometerMeasuring) {
      return isAr
        ? `جارٍ قياس الانبعاث الضوئي (RLU)... متبقي ${state.luminometerCountdownSec} ثانية`
        : `Measuring bioluminescence (RLU)... ${state.luminometerCountdownSec}s remaining`;
    }
    return isAr
      ? `اكتملت القراءة: ${state.measuredRlu} RLU — انتقل إلى التقييم وقرار خط الإنتاج`
      : `Measurement complete: ${state.measuredRlu} RLU — proceed to CAPA verdict`;
  };

  const rluVerdictPreview =
    state.measuredRlu !== null
      ? classifyAtpVerdict(state.industryId, state.measuredRlu)
      : null;

  const tubeRenderPos =
    dragMode === 'shake-or-move-tube' && dragPos
      ? dragPos
      : state.luminometerTubeInserted
      ? { x: lumCenter.x - 2, y: lumCenter.y - 68 }
      : tubeHome;

  const swabRenderPos =
    dragMode === 'swab-reinsert' && dragPos ? dragPos : swabTrayHome;

  // Reagent liquid levels inside bulb vs bottom chamber
  const bulbFillFrac = Math.max(0, 1 - state.atpBulbSqueezePct / 100);
  const bottomFillFrac = state.atpBulbSqueezePct / 100;

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-50 overflow-hidden">
      {/* Compact Instruction Header */}
      <div className="shrink-0 px-3 sm:px-4 py-1.5 sm:py-2 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="shrink-0 px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-xs font-extrabold">
            {isAr ? 'المرحلة ٢ · ATP' : 'Scene 2 · ATP'}
          </span>
          <p className="text-xs sm:text-sm font-bold text-slate-800 truncate">
            {getInstruction()}
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] font-bold shrink-0">
          <span
            className={`px-2 py-0.5 rounded-md border ${
              state.atpValveSnapped
                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                : 'bg-slate-100 text-slate-500 border-slate-200'
            }`}
          >
            {isAr ? 'الصمام' : 'Valve'} {state.atpValveSnapped ? '✓' : '○'}
          </span>
          <span
            className={`px-2 py-0.5 rounded-md border ${
              state.atpMixed
                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                : 'bg-slate-100 text-slate-500 border-slate-200'
            }`}
          >
            {isAr ? 'الرجّ' : 'Shake'} {state.atpShakePct}%
          </span>
          <span
            className={`px-2 py-0.5 rounded-md border ${
              state.luminometerReadingDone
                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                : 'bg-slate-100 text-slate-500 border-slate-200'
            }`}
            dir="ltr"
          >
            RLU: {state.measuredRlu ?? '--'}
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
          data-testid="surface-scene2-atp-svg"
          className="w-full h-full max-w-[960px] select-none touch-none"
        >
          <defs>
            <linearGradient id="atpChassis" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="55%" stopColor="#f1f5f9" />
              <stop offset="100%" stopColor="#dbeafe" />
            </linearGradient>
            <linearGradient id="atpLcd" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#0f3d47" />
              <stop offset="100%" stopColor="#08242b" />
            </linearGradient>
            <linearGradient id="atpAmber" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#f59e0b" />
              <stop offset="45%" stopColor="#fde68a" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
            <linearGradient id="atpTubeGlass" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.82" />
              <stop offset="30%" stopColor="#ffffff" stopOpacity="0.95" />
              <stop offset="72%" stopColor="#bae6fd" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.78" />
            </linearGradient>
            <radialGradient id="atpBiolumGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#34d399" stopOpacity="0.85" />
              <stop offset="60%" stopColor="#10b981" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
            </radialGradient>
            <filter id="atpShadow" x="-15%" y="-15%" width="130%" height="135%">
              <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#0f172a" floodOpacity="0.16" />
            </filter>
          </defs>

          <rect x="0" y="0" width={vw} height={vh} rx="14" fill="#f1f5f9" />

          {/* ================= TOP / RIGHT ZONE: HANDHELD ATP LUMINOMETER ================= */}
          <g data-tour="sh-assay">
            <rect
              x={isMobile ? 16 : 434}
              y={isMobile ? 16 : 24}
              width={isMobile ? 388 : 422}
              height={isMobile ? 306 : 452}
              rx="16"
              fill="#ffffff"
              stroke="#cbd5e1"
              strokeWidth="1.6"
            />
            <text
              x={isMobile ? 210 : 645}
              y={isMobile ? 40 : 52}
              textAnchor="middle"
              fill="#0f172a"
              fontSize={isMobile ? 14 : 16}
              fontWeight="800"
            >
              {isAr ? 'جهاز قياس ATP المحمول (Luminometer)' : 'Handheld ATP Luminometer'}
            </text>

            {/* Bioluminescence Reaction Formula Strip */}
            <g transform={`translate(${isMobile ? 28 : 456}, ${isMobile ? 290 : 426})`}>
              <rect
                x="0"
                y="0"
                width={isMobile ? 364 : 378}
                height="24"
                rx="7"
                fill="#ecfeff"
                stroke="#a5f3fc"
              />
              <text
                x={isMobile ? 182 : 189}
                y="16"
                textAnchor="middle"
                fill="#0e7490"
                fontSize="11.5"
                fontWeight="800"
                direction="ltr"
              >
                ATP + Luciferin + O₂ —(Luciferase)→ Light (RLU)
              </text>
            </g>

            {/* Handheld Luminometer Device Body */}
            <g transform={`translate(${lumCenter.x}, ${lumCenter.y})`} filter="url(#atpShadow)">
              {/* Vertical Light-Tight Sample Chamber Collar at Top */}
              <rect
                x="-26"
                y="-116"
                width="52"
                height="30"
                rx="6"
                fill="#0f172a"
                stroke="#0284c7"
                strokeWidth="2"
              />
              <ellipse
                cx="0"
                cy="-112"
                rx="18"
                ry="5"
                fill={state.luminometerLidOpen ? '#1e293b' : '#334155'}
              />

              {/* Drop Target Pulse Ring when tube is ready & lid is open */}
              {state.atpMixed && state.luminometerLidOpen && !state.luminometerTubeInserted && (
                <circle
                  cx="0"
                  cy="-112"
                  r="26"
                  fill="#0284c7"
                  fillOpacity="0.14"
                  stroke="#0284c7"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                />
              )}

              {/* Seated ATP Tube inside Chamber (visible when lid open or subtle collar when closed) */}
              {state.luminometerTubeInserted && (
                <g transform="translate(0, -118)">
                  <rect
                    x="-9"
                    y="-12"
                    width="18"
                    height="24"
                    rx="6"
                    fill="#f59e0b"
                    stroke="#b45309"
                    strokeWidth="1.2"
                  />
                </g>
              )}

              {/* Hinged Flip-Top Chamber Lid (Interactive Swipe Target) */}
              <g
                transform={
                  state.luminometerLidOpen
                    ? 'translate(-24, -118) rotate(-112)'
                    : 'translate(-24, -118) rotate(0)'
                }
                onPointerDown={handleLidPointerDown}
                data-testid="atp-luminometer-lid"
                className="cursor-pointer"
              >
                <rect x="-8" y="-18" width="66" height="30" fill="transparent" />
                <rect
                  x="-2"
                  y="-12"
                  width="52"
                  height="13"
                  rx="5"
                  fill="#0284c7"
                  stroke="#0369a1"
                  strokeWidth="1.5"
                />
                <rect x="14" y="-8" width="20" height="4" rx="2" fill="#bae6fd" />
                <circle cx="2" cy="-5" r="3" fill="#e2e8f0" />
              </g>

              {/* Lid Gesture Hint Callout */}
              {state.atpMixed && !state.luminometerMeasuring && !state.luminometerReadingDone && (
                <g transform="translate(52, -122)">
                  <rect
                    x="0"
                    y="-12"
                    width={isMobile ? 98 : 114}
                    height="22"
                    rx="6"
                    fill="#e0f2fe"
                    stroke="#38bdf8"
                  />
                  <text
                    x={isMobile ? 49 : 57}
                    y="3"
                    textAnchor="middle"
                    fill="#0369a1"
                    fontSize="11"
                    fontWeight="800"
                  >
                    {!state.luminometerLidOpen
                      ? isAr
                        ? 'اسحب لفتح الغطاء'
                        : 'Swipe lid open ↑'
                      : state.luminometerTubeInserted
                      ? isAr
                        ? 'أغلق الغطاء ↓'
                        : 'Swipe lid shut ↓'
                      : isAr
                      ? 'أدخل الأنبوب هنا'
                      : 'Insert tube here'}
                  </text>
                </g>
              )}

              {/* Ergonomic Matte White & Teal Instrument Shell */}
              <path
                d="M -64 -86 C -76 -86 -82 -74 -80 -54 L -70 72 C -68 92 -52 104 -32 104 L 32 104 C 52 104 68 92 70 72 L 80 -54 C 82 -74 76 -86 64 -86 Z"
                fill="url(#atpChassis)"
                stroke="#0f766e"
                strokeWidth="2.6"
              />
              {/* Side Teal Rubberized Grip Accents */}
              <path
                d="M -76 -38 L -69 48 C -64 46 -60 40 -60 32 L -66 -32 C -67 -37 -71 -39 -76 -38 Z"
                fill="#0d9488"
              />
              <path
                d="M 76 -38 L 69 48 C 64 46 60 40 60 32 L 66 -32 C 67 -37 71 -39 76 -38 Z"
                fill="#0d9488"
              />

              {/* Bioluminescence Photomultiplier Glow Pulse during 15s read */}
              {state.luminometerMeasuring && (
                <circle cx="0" cy="-24" r="56" fill="url(#atpBiolumGlow)" />
              )}

              {/* Backlit Digital RLU LCD Screen */}
              <rect
                x="-56"
                y="-64"
                width="112"
                height="74"
                rx="10"
                fill="url(#atpLcd)"
                stroke="#334155"
                strokeWidth="2.4"
              />
              <rect
                x="-51"
                y="-59"
                width="102"
                height="10"
                rx="4"
                fill="#38bdf8"
                fillOpacity="0.15"
              />

              {/* LCD Top Status Row */}
              <text
                x="-46"
                y="-51"
                fill="#67e8f9"
                fontSize="9.5"
                fontWeight="700"
                direction="ltr"
              >
                {industry.alloyGrade} · ATP
              </text>
              <text
                x="46"
                y="-51"
                textAnchor="end"
                fill="#a7f3d0"
                fontSize="9.5"
                fontWeight="700"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="embed"
              >
                {state.luminometerMeasuring
                  ? isAr
                    ? `${state.luminometerCountdownSec} ث`
                    : `${state.luminometerCountdownSec}s`
                  : state.luminometerReadingDone
                  ? isAr
                    ? 'جاهز'
                    : 'READY'
                  : state.luminometerLidOpen
                  ? isAr
                    ? 'مفتوح'
                    : 'OPEN'
                  : isAr
                    ? 'خامل'
                    : 'IDLE'}
              </text>

              {/* Main Digital RLU Readout */}
              {state.luminometerMeasuring ? (
                <g>
                  <text
                    x="0"
                    y="-16"
                    textAnchor="middle"
                    fill="#34d399"
                    fontSize="26"
                    fontWeight="900"
                    fontFamily="monospace"
                    direction="ltr"
                  >
                    {String(state.luminometerCountdownSec).padStart(2, '0')}s
                  </text>
                  <text
                    x="0"
                    y="2"
                    textAnchor="middle"
                    fill="#99f6e4"
                    fontSize="10"
                    fontWeight="700"
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="embed"
                  >
                    {isAr ? 'عدّ الفوتونات...' : 'COUNTING PHOTONS...'}
                  </text>
                </g>
              ) : state.luminometerReadingDone && state.measuredRlu !== null ? (
                <g>
                  <text
                    x="0"
                    y="-14"
                    textAnchor="middle"
                    fill={
                      rluVerdictPreview === 'pass'
                        ? '#4ade80'
                        : rluVerdictPreview === 'caution'
                        ? '#fbbf24'
                        : '#fb7185'
                    }
                    fontSize="30"
                    fontWeight="900"
                    fontFamily="monospace"
                    direction="ltr"
                    data-testid="atp-lcd-rlu"
                  >
                    {state.measuredRlu}
                  </text>
                  <text
                    x="0"
                    y="3"
                    textAnchor="middle"
                    fill="#ccfbf1"
                    fontSize="11.5"
                    fontWeight="800"
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="embed"
                  >
                    {isAr ? `RLU · ${industry.badge.ar}` : `RLU · ${industry.badge.en.toUpperCase()}`}
                  </text>
                </g>
              ) : (
                <g>
                  <text
                    x="0"
                    y="-16"
                    textAnchor="middle"
                    fill="#38bdf8"
                    fontSize="24"
                    fontWeight="900"
                    fontFamily="monospace"
                    direction="ltr"
                  >
                    ---
                  </text>
                  <text
                    x="0"
                    y="2"
                    textAnchor="middle"
                    fill="#7dd3fc"
                    fontSize="10.5"
                    fontWeight="700"
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="embed"
                  >
                    {isAr ? 'RLU (قياس 15 ث)' : 'RLU (15s ASSAY)'}
                  </text>
                </g>
              )}

              {/* Tactile Instrument Decorative Indicator Ring */}
              <circle
                cx="0"
                cy="48"
                r="22"
                fill="#f8fafc"
                stroke="#0d9488"
                strokeWidth="2.5"
              />
              <circle
                cx="0"
                cy="48"
                r="13"
                fill={
                  state.luminometerReadingDone
                    ? '#10b981'
                    : state.luminometerMeasuring
                    ? '#f59e0b'
                    : '#0284c7'
                }
              />
              <text
                x="0"
                y="52"
                textAnchor="middle"
                fill="#ffffff"
                fontSize="9.5"
                fontWeight="900"
                direction="ltr"
              >
                ATP
              </text>
              <text
                x="0"
                y="88"
                textAnchor="middle"
                fill="#475569"
                fontSize="10"
                fontWeight="800"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="embed"
              >
                {isAr ? 'جودة التلألؤ الحيوي' : 'BIOLUMINESCENCE QC'}
              </text>
            </g>
          </g>

          {/* ================= BOTTOM / LEFT ZONE: SNAP-VALVE ACTIVATION BENCH ================= */}
          <g>
            <rect
              x={isMobile ? 16 : 24}
              y={isMobile ? 336 : 24}
              width={isMobile ? 388 : 390}
              height={isMobile ? 212 : 452}
              rx="16"
              fill="#ffffff"
              stroke="#cbd5e1"
              strokeWidth="1.6"
            />
            <text
              x={isMobile ? 210 : 219}
              y={isMobile ? 360 : 52}
              textAnchor="middle"
              fill="#0f172a"
              fontSize={isMobile ? 14 : 16}
              fontWeight="800"
            >
              {isAr ? 'تفعيل صمام الكاشف والرجّ (5 ثوانٍ)' : 'Snap-Valve Activation & 5 s Shake'}
            </text>

            {/* Shake Progress Ring around Tube Home */}
            {state.atpReagentDispensed && !state.luminometerTubeInserted && (
              <g transform={`translate(${tubeHome.x}, ${tubeHome.y})`}>
                <circle
                  cx="0"
                  cy="0"
                  r="64"
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="6"
                />
                <circle
                  cx="0"
                  cy="0"
                  r="64"
                  fill="none"
                  stroke={state.atpMixed ? '#10b981' : '#f59e0b'}
                  strokeWidth="6"
                  strokeDasharray={`${(state.atpShakePct / 100) * 402} 402`}
                  strokeLinecap="round"
                  transform="rotate(-90)"
                />
                <text
                  x="0"
                  y="78"
                  textAnchor="middle"
                  fill={state.atpMixed ? '#047857' : '#b45309'}
                  fontSize="12"
                  fontWeight="800"
                >
                  {state.atpMixed
                    ? isAr
                      ? 'جاهز للجهاز 100% ✓'
                      : 'Mixed 100% — Drag to Luminometer'
                    : isAr
                    ? `رجّ الأنبوب يميناً ويساراً (${state.atpShakePct}%)`
                    : `Shake tube left ↔ right (${state.atpShakePct}%)`}
                </text>
              </g>
            )}

            {/* Translucent ATP Reaction Tube (when not yet inserted into luminometer) */}
            {!state.luminometerTubeInserted && (
              <g
                transform={`translate(${tubeRenderPos.x}, ${tubeRenderPos.y}) rotate(${tubeTiltDeg})`}
                onPointerDown={handleTubePointerDown}
                data-testid="atp-reaction-tube"
                className={
                  state.atpReagentDispensed ? 'cursor-grab active:cursor-grabbing' : ''
                }
                filter="url(#atpShadow)"
              >
                {/* Invisible generous hit area for shaking / dragging */}
                <rect x="-36" y="-82" width="72" height="150" fill="transparent" />

                {/* Clear Reaction Tube Cylinder */}
                <rect
                  x="-17"
                  y="-34"
                  width="34"
                  height="98"
                  rx="15"
                  fill="url(#atpTubeGlass)"
                  stroke="#0284c7"
                  strokeWidth="1.8"
                />

                {/* Golden Luciferin–Luciferase Liquid Pooling at Bottom after Squeeze */}
                {bottomFillFrac > 0 && (
                  <rect
                    x="-15"
                    y={62 - bottomFillFrac * 40}
                    width="30"
                    height={bottomFillFrac * 40}
                    rx="11"
                    fill={state.atpMixed ? '#34d399' : '#fbbf24'}
                    fillOpacity="0.72"
                  />
                )}

                {/* Swab Inside Tube once reinserted */}
                {state.atpSwabReinserted && (
                  <g>
                    <rect x="-2.5" y="-32" width="5" height="72" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.9" />
                    <ellipse
                      cx="0"
                      cy="45"
                      rx="8"
                      ry="12"
                      fill={state.atpMixed ? '#a7f3d0' : '#fef3c7'}
                      stroke="#64748b"
                      strokeWidth="1.2"
                    />
                  </g>
                )}

                {/* Specular Glass Highlight */}
                <line
                  x1="-9"
                  y1="-24"
                  x2="-9"
                  y2="52"
                  stroke="#ffffff"
                  strokeWidth="3"
                  strokeOpacity="0.78"
                  strokeLinecap="round"
                />

                {/* Top Snap-Valve Assembly (Appears once swab is reinserted) */}
                {state.atpSwabReinserted && (
                  <g
                    transform={`translate(0, -34) rotate(${bulbBendDeg})`}
                    onPointerDown={handleBulbPointerDown}
                    data-testid="atp-snap-bulb"
                    className={
                      state.atpReagentDispensed ? '' : 'cursor-pointer'
                    }
                  >
                    {/* Generous touch target around bulb */}
                    <rect x="-30" y="-56" width="60" height="62" fill="transparent" />
                    {/* Collar */}
                    <rect x="-18" y="-8" width="36" height="12" rx="4" fill="#0284c7" />
                    {/* Snap-Valve Neck */}
                    <rect
                      x="-9"
                      y="-18"
                      width="18"
                      height="11"
                      rx="3"
                      fill={state.atpValveSnapped ? '#38bdf8' : '#0369a1'}
                    />
                    {/* Amber Luciferin-Luciferase Bulb */}
                    <rect
                      x="-15"
                      y="-50"
                      width="30"
                      height="34"
                      rx="11"
                      fill="#fef3c7"
                      stroke="#d97706"
                      strokeWidth="1.8"
                    />
                    {bulbFillFrac > 0.04 && (
                      <rect
                        x="-13"
                        y={-18 - bulbFillFrac * 28}
                        width="26"
                        height={bulbFillFrac * 28}
                        rx="8"
                        fill="url(#atpAmber)"
                      />
                    )}
                    {/* Break Crack Visual once Snapped */}
                    {state.atpValveSnapped && (
                      <path
                        d="M -6 -13 L 0 -17 L 6 -12"
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="2"
                      />
                    )}
                    {/* Action Hint Badge next to bulb */}
                    {!state.atpReagentDispensed && (
                      <g transform="translate(26, -34)">
                        <rect
                          x="0"
                          y="-12"
                          width={isMobile ? 112 : 122}
                          height="24"
                          rx="7"
                          fill="#fef3c7"
                          stroke="#f59e0b"
                        />
                        <text
                          x={isMobile ? 56 : 61}
                          y="4"
                          textAnchor="middle"
                          fill="#92400e"
                          fontSize="11"
                          fontWeight="800"
                        >
                          {!state.atpValveSnapped
                            ? isAr
                              ? 'اثنِ الصمام جانبياً ↔'
                              : 'Bend bulb sideways ↔'
                            : isAr
                            ? `اضغط للعصر (${state.atpBulbSqueezePct}%)`
                            : `Hold to squeeze (${state.atpBulbSqueezePct}%)`}
                        </text>
                      </g>
                    )}
                  </g>
                )}

                {/* Tube Drop Target Ring when swab still needs reinsertion */}
                {!state.atpSwabReinserted && (
                  <g>
                    <circle
                      cx="0"
                      cy="-38"
                      r="22"
                      fill="#0284c7"
                      fillOpacity="0.14"
                      stroke="#0284c7"
                      strokeWidth="2"
                      strokeDasharray="5 4"
                    />
                    <text
                      x="0"
                      y="82"
                      textAnchor="middle"
                      fill="#334155"
                      fontSize="12"
                      fontWeight="700"
                    >
                      {isAr ? 'أنبوب تفاعل ATP' : 'ATP Reaction Tube'}
                    </text>
                  </g>
                )}
              </g>
            )}

            {/* Used Swab Waiting to be Reinserted */}
            {!state.atpSwabReinserted && (
              <g
                transform={`translate(${swabRenderPos.x}, ${swabRenderPos.y})`}
                onPointerDown={handleSwabReinsertDown}
                data-testid="atp-used-swab"
                className="cursor-grab active:cursor-grabbing"
                filter="url(#atpShadow)"
              >
                <rect x="-32" y="-58" width="64" height="118" fill="transparent" />
                <rect x="-12" y="-52" width="24" height="30" rx="10" fill="url(#atpAmber)" stroke="#b45309" strokeWidth="1.5" />
                <rect x="-7" y="-24" width="14" height="10" rx="2" fill="#0284c7" />
                <rect x="-2.5" y="-15" width="5" height="48" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1" />
                <ellipse cx="0" cy="40" rx="8" ry="12" fill="#fef3c7" stroke="#64748b" strokeWidth="1.3" />
                <text
                  x="0"
                  y="74"
                  textAnchor="middle"
                  fill="#0369a1"
                  fontSize="12"
                  fontWeight="800"
                >
                  {isAr ? 'اسحب للأنبوب ↙' : 'Drag into tube ↙'}
                </text>
              </g>
            )}

            {/* Status Summary Card inside Bottom Tray once Tube is in Luminometer */}
            {state.luminometerTubeInserted && (
              <g transform={`translate(${isMobile ? 42 : 44}, ${isMobile ? 392 : 206})`}>
                <rect
                  x="0"
                  y="0"
                  width={isMobile ? 336 : 348}
                  height={isMobile ? 124 : 140}
                  rx="12"
                  fill="#f8fafc"
                  stroke="#cbd5e1"
                />
                <text
                  x={isMobile ? 168 : 174}
                  y="32"
                  textAnchor="middle"
                  fill="#0f172a"
                  fontSize="14"
                  fontWeight="800"
                >
                  {isAr
                    ? `حدود ${industry.badge.ar} لقياس ATP`
                    : `${industry.badge.en} ATP Reference Limits`}
                </text>
                <text
                  x={isMobile ? 168 : 174}
                  y="62"
                  textAnchor="middle"
                  fill="#047857"
                  fontSize="13"
                  fontWeight="800"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="embed"
                >
                  {isAr
                    ? `مقبول ≤ ${industry.atpLimits.passMax} RLU`
                    : `PASS ≤ ${industry.atpLimits.passMax} RLU`}
                </text>
                <text
                  x={isMobile ? 168 : 174}
                  y="84"
                  textAnchor="middle"
                  fill="#b45309"
                  fontSize="13"
                  fontWeight="800"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="embed"
                >
                  {isAr
                    ? `تحذير ${industry.atpLimits.passMax + 1}–${industry.atpLimits.cautionMax} RLU`
                    : `CAUTION ${industry.atpLimits.passMax + 1}–${industry.atpLimits.cautionMax} RLU`}
                </text>
                <text
                  x={isMobile ? 168 : 174}
                  y="106"
                  textAnchor="middle"
                  fill="#be123c"
                  fontSize="13"
                  fontWeight="800"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="embed"
                >
                  {isAr
                    ? `مرفوض > ${industry.atpLimits.cautionMax} RLU`
                    : `FAIL > ${industry.atpLimits.cautionMax} RLU`}
                </text>
              </g>
            )}
          </g>
        </svg>
      </div>

      {/* Bottom Navigation Bar when 15 s RLU reading is complete */}
      {state.luminometerReadingDone && state.measuredRlu !== null && (
        <div className="shrink-0 px-3 sm:px-4 py-2.5 bg-emerald-50 border-t border-emerald-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-emerald-900 text-xs sm:text-sm font-bold min-w-0">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="truncate">
              {isAr
                ? `قراءة الجهاز المسجّلة: ${state.measuredRlu} RLU — جاهز لإصدار قرار خط الإنتاج`
                : `Recorded Luminometer Readout: ${state.measuredRlu} RLU — ready for QC decision`}
            </span>
          </div>
          <button
            type="button"
            onClick={onAdvanceToScene3}
            data-testid="sh-advance-scene3-btn"
            className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-extrabold shadow-sm transition-colors cursor-pointer"
          >
            <Zap className="w-4 h-4" />
            <span>{isAr ? 'المرحلة ٣: التقييم و CAPA' : 'Scene 3: Limits & CAPA'}</span>
            <ForwardIcon className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

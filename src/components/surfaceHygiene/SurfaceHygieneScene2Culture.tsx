import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { ArrowLeft, ArrowRight, CheckCircle2, Microscope, RotateCcw, X } from 'lucide-react';
import {
  SURFACE_INDUSTRIES,
  SURFACE_SCENARIOS,
  SurfaceHygieneState,
  generatePlateColonies,
} from '../../engine/surfaceHygieneEngine';
import { useI18n } from '../../i18n/I18nContext';
import {
  Point2D,
  advanceAlternatingRock,
  advanceCircularSwirl,
  clientToSvgPoint,
  createRockTracker,
  createSwirlTracker,
} from '../../utils/kineticPointer';

export interface SurfaceHygieneScene2CultureProps {
  state: SurfaceHygieneState;
  onInsertSwabInNeutralizer: () => void;
  onShakeNeutralizer: (deltaPct: number) => void;
  onAttachTip: () => void;
  onAspirateBroth: () => void;
  onDispenseOnPlate: () => void;
  onEjectTip: () => void;
  onSpreadPlate: (deltaPct: number) => void;
  onIncubatePlate: () => void;
  onToggleColony: (colonyId: string) => void;
  onConfirmColonyCount: (count: number) => void;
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
 * Scene 2B — 100% Zero-Button Tactile ISO 18593 Microbiological Culture Workflow:
 * 1. Drag used swab into 10 mL Neutralizing Diluent Tube (D/E / Letheen) & break tip
 * 2. Shake/vortex tube side-to-side (0% -> 100%) to elute cells & neutralize sanitizers
 * 3. Drag Micropipette to Tip Rack -> Neutralizer Tube (1.0 mL) -> TSA/PCA Plate -> Eject Bin
 * 4. Sweep Sterile L-Spreader in circular motion on agar plate (0% -> 100%)
 * 5. Drag spread plate into 30 °C Incubator (48–72 h accelerated)
 * 6. Tap incubated plate to inspect & tally colonies on Magnified Dark-Field Colony Counter
 */
export function SurfaceHygieneScene2Culture({
  state,
  onInsertSwabInNeutralizer,
  onShakeNeutralizer,
  onAttachTip,
  onAspirateBroth,
  onDispenseOnPlate,
  onEjectTip,
  onSpreadPlate,
  onIncubatePlate,
  onToggleColony,
  onConfirmColonyCount,
  onAdvanceToScene3,
}: SurfaceHygieneScene2CultureProps) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const isMobile = useIsMobileViewport();
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;

  const industry = SURFACE_INDUSTRIES[state.industryId];
  const scenario = SURFACE_SCENARIOS[state.scenarioId];
  const svgRef = useRef<SVGSVGElement | null>(null);

  const vw = isMobile ? 420 : 880;
  const vh = isMobile ? 560 : 500;

  // Coordinates tailored for Desktop (880×500) and Mobile Portrait (420×560)
  // Mobile Top Zone (~58% = y: 14..324): Neutralizer Tube, TSA/PCA Agar Plate & 30 °C Incubator
  // Mobile Bottom Zone (~42% = y: 336..548): Swab, Micropipette, Tip Rack, Eject Bin & L-Spreader
  const tubePos = isMobile ? { x: 86, y: 186 } : { x: 144, y: 202 };
  const platePos = isMobile ? { x: 226, y: 196 } : { x: 422, y: 198 };
  const plateRadius = isMobile ? 56 : 72;
  const incubatorRect = isMobile
    ? { x: 304, y: 122, width: 98, height: 146 }
    : { x: 642, y: 88, width: 198, height: 198 };

  const swabHome = isMobile ? { x: 58, y: 444 } : { x: 112, y: 422 };
  const tipRackPos = isMobile ? { x: 132, y: 446 } : { x: 256, y: 426 };
  const pipetteHome = isMobile ? { x: 216, y: 444 } : { x: 422, y: 422 };
  const ejectBinPos = isMobile ? { x: 294, y: 452 } : { x: 582, y: 430 };
  const spreaderHome = isMobile ? { x: 364, y: 446 } : { x: 742, y: 426 };

  const [dragTool, setDragTool] = useState<
    'swab' | 'tube' | 'pipette' | 'spreader' | 'plate' | null
  >(null);
  const [dragPos, setDragPos] = useState<Point2D | null>(null);
  const [tubeTiltDeg, setTubeTiltDeg] = useState(0);
  const [incubatingProgress, setIncubatingProgress] = useState(0);
  const [isIncubatingAnim, setIsIncubatingAnim] = useState(false);
  const [counterOpen, setCounterOpen] = useState(false);

  const rockRef = useRef(createRockTracker());
  const swirlRef = useRef(createSwirlTracker());

  const colonies = useMemo(
    () =>
      generatePlateColonies(
        scenario.plateColonies,
        state.industryId === 'pharma' ? 2 : 7
      ),
    [scenario.plateColonies, state.industryId]
  );

  const toSvg = useCallback(
    (e: React.PointerEvent) =>
      clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vw, vh),
    [vw, vh]
  );

  // Accelerated 48–72 h incubation progress animation
  useEffect(() => {
    if (!isIncubatingAnim) return;
    const timer = window.setInterval(() => {
      setIncubatingProgress((prev) => {
        if (prev >= 100) {
          window.clearInterval(timer);
          setIsIncubatingAnim(false);
          onIncubatePlate();
          return 100;
        }
        return prev + 10;
      });
    }, 150);
    return () => window.clearInterval(timer);
  }, [isIncubatingAnim, onIncubatePlate]);

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragTool) return;
    const pt = toSvg(e);
    setDragPos(pt);

    if (dragTool === 'swab') {
      if (Math.hypot(pt.x - tubePos.x, pt.y - (tubePos.y - 36)) < 54) {
        onInsertSwabInNeutralizer();
        setDragTool(null);
        setDragPos(null);
      }
      return;
    }

    if (dragTool === 'tube') {
      const res = advanceAlternatingRock(rockRef.current, pt.x, tubePos.x, 18);
      rockRef.current = res.next;
      setTubeTiltDeg(res.next.tiltDeg * 1.45);
      if (res.rockTriggered) {
        onShakeNeutralizer(22);
      }
      return;
    }

    if (dragTool === 'pipette') {
      // Tip tip position is slightly below the grabbed body
      const tipPt = { x: pt.x, y: pt.y + 42 };
      if (!state.cultureTipAttached && !state.culturePlateInoculated) {
        if (Math.hypot(tipPt.x - tipRackPos.x, tipPt.y - tipRackPos.y) < 48) {
          onAttachTip();
        }
      } else if (
        state.cultureTipAttached &&
        state.culturePipetteVolumeMl < 1 &&
        !state.culturePlateInoculated
      ) {
        if (Math.hypot(tipPt.x - tubePos.x, tipPt.y - (tubePos.y - 16)) < 48) {
          onAspirateBroth();
        }
      } else if (
        state.cultureTipAttached &&
        state.culturePipetteVolumeMl >= 1 &&
        !state.culturePlateInoculated
      ) {
        if (Math.hypot(tipPt.x - platePos.x, tipPt.y - platePos.y) < plateRadius) {
          onDispenseOnPlate();
        }
      } else if (state.cultureTipAttached && state.culturePlateInoculated) {
        if (Math.hypot(tipPt.x - ejectBinPos.x, tipPt.y - ejectBinPos.y) < 52) {
          onEjectTip();
          setDragTool(null);
          setDragPos(null);
        }
      }
      return;
    }

    if (dragTool === 'spreader') {
      const prevProg = swirlRef.current.progress;
      swirlRef.current = advanceCircularSwirl(
        swirlRef.current,
        pt,
        platePos.x,
        platePos.y,
        plateRadius + 16,
        Math.PI * 3.0
      );
      const deltaPct = Math.round((swirlRef.current.progress - prevProg) * 100);
      if (deltaPct > 0) {
        onSpreadPlate(deltaPct);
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
        setIncubatingProgress(10);
        setIsIncubatingAnim(true);
      }
    }
  };

  const handlePointerUp = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    setDragTool(null);
    setDragPos(null);
    setTubeTiltDeg(0);
  };

  const getInstruction = (): string => {
    if (!state.swabInNeutralizer) {
      return isAr
        ? '١. اسحب المسحة إلى أنبوب مرق التعادل (10 mL D/E) لكسر طرفها'
        : '1. Drag the swab into the 10 mL Neutralizing Broth tube to release tip';
    }
    if (!state.neutralizerMixed) {
      return isAr
        ? '٢. أمسِك أنبوب التعادل ورجّه يميناً ويساراً لفصل الميكروبات ومعادلة المطهر'
        : '2. Grab & shake the neutralizer tube side-to-side to elute & neutralize';
    }
    if (!state.culturePlateInoculated && !state.cultureTipAttached) {
      return isAr
        ? '٣. اسحب الماصة إلى حامل الأقماع المعقّمة لتركيب قمع جديد'
        : '3. Drag the 1.0 mL micropipette to the Sterile Tip Rack to attach a tip';
    }
    if (!state.culturePlateInoculated && state.culturePipetteVolumeMl < 1) {
      return isAr
        ? '٤. اسحب الماصة إلى أنبوب مرق التعادل لسحب 1.0 mL'
        : '4. Move the micropipette into the neutralized 10 mL tube to aspirate 1.0 mL';
    }
    if (!state.culturePlateInoculated) {
      return isAr
        ? `٥. اسحب الماصة فوق طبق آغار ${industry.agarMedium} لتفريغ 1.0 mL`
        : `5. Move the micropipette over the ${industry.agarMedium} agar plate to dispense 1.0 mL`;
    }
    if (state.cultureTipAttached) {
      return isAr
        ? '٦. اسحب الماصة فوق سلة الأقماع للتخلص من القمع المستعمل'
        : '6. Move the micropipette over the Eject Bin to discard the used tip';
    }
    if (!state.culturePlateSpread) {
      return isAr
        ? '٧. أمسِك الناشر المعقّم (L-Spreader) وحرّكه دائرياً على سطح الآغار'
        : '7. Grab the Sterile L-Spreader and sweep in circles until 100% spread';
    }
    if (!state.culturePlateIncubated && !isIncubatingAnim) {
      return isAr
        ? `٨. اسحب طبق ${industry.agarMedium} داخل حاضنة 30 °C (48–72 ساعة)`
        : `8. Drag the spread ${industry.agarMedium} plate into the 30 °C Incubator (48–72 h)`;
    }
    if (isIncubatingAnim) {
      return isAr
        ? `جارٍ التحضين عند 30 °C (48–72 ساعة)... ${incubatingProgress}%`
        : `Incubating at 30 °C (48–72 h)... ${incubatingProgress}%`;
    }
    if (state.cultureCountRecorded === null) {
      return isAr
        ? '٩. انقر على الطبق المحضون لفتح عدّاد المستعمرات بالحقل المظلم وعدّ N'
        : '9. Tap the incubated plate to open the Dark-Field Colony Counter & count N';
    }
    return isAr
      ? `تم تسجيل العدّ (N = ${state.cultureCountRecorded} مستعمرة) — انتقل لحساب CFU/100 cm²`
      : `Recorded count (N = ${state.cultureCountRecorded} CFU) — proceed to ISO 18593 math`;
  };

  const renderSwabPos = dragTool === 'swab' && dragPos ? dragPos : swabHome;
  const renderPipettePos = dragTool === 'pipette' && dragPos ? dragPos : pipetteHome;
  const renderSpreaderPos = dragTool === 'spreader' && dragPos ? dragPos : spreaderHome;
  const renderPlatePos = dragTool === 'plate' && dragPos ? dragPos : platePos;

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-50 overflow-hidden relative">
      {/* Compact Instruction Header */}
      <div className="shrink-0 px-3 sm:px-4 py-1.5 sm:py-2 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="shrink-0 px-2 py-0.5 rounded-md bg-teal-100 text-teal-900 text-xs font-extrabold">
            {isAr ? 'المرحلة ٢ · الزرع' : 'Scene 2 · Culture'}
          </span>
          <p className="text-xs sm:text-sm font-bold text-slate-800 truncate">
            {getInstruction()}
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] font-bold shrink-0">
          <span
            className={`px-2 py-0.5 rounded-md border ${
              state.neutralizerMixed
                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                : 'bg-slate-100 text-slate-500 border-slate-200'
            }`}
          >
            D/E {state.neutralizerShakePct}%
          </span>
          <span
            className={`px-2 py-0.5 rounded-md border ${
              state.culturePlateSpread
                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                : 'bg-slate-100 text-slate-500 border-slate-200'
            }`}
          >
            {isAr ? 'النشر' : 'Spread'} {state.cultureSpreadPct}%
          </span>
          <span
            className={`px-2 py-0.5 rounded-md border ${
              state.cultureCountRecorded !== null
                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                : 'bg-slate-100 text-slate-500 border-slate-200'
            }`}
            dir="ltr"
          >
            N = {state.cultureCountRecorded ?? '--'}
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
          onPointerCancel={handlePointerUp}
          onLostPointerCapture={() => handlePointerUp()}
          data-testid="surface-scene2-culture-svg"
          className="w-full h-full max-w-[960px] select-none touch-none"
        >
          <defs>
            <linearGradient id="cultTubeGlass" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.82" />
              <stop offset="30%" stopColor="#ffffff" stopOpacity="0.95" />
              <stop offset="72%" stopColor="#bae6fd" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.78" />
            </linearGradient>
            <radialGradient id="cultAgar" cx="42%" cy="38%" r="60%">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="65%" stopColor="#fde68a" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.82" />
            </radialGradient>
            <filter id="cultShadow" x="-15%" y="-15%" width="130%" height="135%">
              <feDropShadow dx="0" dy="3" stdDeviation="3.5" floodColor="#0f172a" floodOpacity="0.16" />
            </filter>
          </defs>

          <rect x="0" y="0" width={vw} height={vh} rx="14" fill="#f1f5f9" />

          {/* ================= TOP ZONE: NEUTRALIZER + AGAR PLATE + 30°C INCUBATOR ================= */}
          <g data-tour="sh-assay">
            <rect
              x={isMobile ? 14 : 24}
              y={isMobile ? 14 : 14}
              width={isMobile ? 392 : 832}
              height={isMobile ? 310 : 308}
              rx="16"
              fill="#ffffff"
              stroke="#cbd5e1"
              strokeWidth="1.6"
            />
            <text
              x={isMobile ? 210 : 440}
              y={isMobile ? 38 : 38}
              textAnchor="middle"
              fill="#0f172a"
              fontSize={isMobile ? 14 : 15}
              fontWeight="800"
            >
              {isAr
                ? `التعادل (\u206610 mL\u2069) والنشر على \u2066${industry.agarMedium}\u2069 والحضن`
                : `10 mL Neutralization, ${industry.agarMedium} Spread Plate & 30 °C Incubator`}
            </text>

            {/* 1. 10 mL D/E or Letheen Neutralizing Diluent Tube */}
            <g
              transform={`translate(${tubePos.x}, ${tubePos.y}) rotate(${tubeTiltDeg})`}
              onPointerDown={(e) => {
                if (!state.swabInNeutralizer || state.neutralizerMixed) return;
                e.stopPropagation();
                safeSetPointerCapture(svgRef.current, e.pointerId);
                rockRef.current = createRockTracker();
                setDragTool('tube');
                setDragPos(toSvg(e));
              }}
              data-testid="culture-neutralizer-tube"
              className={
                state.swabInNeutralizer && !state.neutralizerMixed
                  ? 'cursor-grab active:cursor-grabbing'
                  : ''
              }
              filter="url(#cultShadow)"
            >
              <rect x="-34" y="-74" width="68" height="156" fill="transparent" />
              {/* Cap (off while waiting for swab or pipetting) */}
              {state.swabInNeutralizer && !state.neutralizerMixed && (
                <rect x="-19" y="-66" width="38" height="14" rx="4" fill="#7c3aed" />
              )}
              {/* Tube body */}
              <rect
                x="-18"
                y="-52"
                width="36"
                height="112"
                rx="16"
                fill="url(#cultTubeGlass)"
                stroke="#0284c7"
                strokeWidth="1.8"
              />
              {/* 10 mL Neutralizing Broth Liquid (D/E violet tint for Pharma, Letheen amber-teal for Food) */}
              <rect
                x="-16"
                y="-8"
                width="32"
                height="66"
                rx="12"
                fill={state.industryId === 'pharma' ? '#a855f7' : '#0ea5e9'}
                fillOpacity={state.neutralizerMixed ? '0.52' : '0.38'}
              />
              {/* Meniscus */}
              <ellipse
                cx="0"
                cy="-8"
                rx="15"
                ry="3.5"
                fill={state.industryId === 'pharma' ? '#c084fc' : '#38bdf8'}
              />
              {/* Broken Swab Tip inside Broth */}
              {state.swabInNeutralizer && (
                <g>
                  <line x1="-2" y1="6" x2="4" y2="42" stroke="#f8fafc" strokeWidth="3.5" strokeLinecap="round" />
                  <ellipse cx="4" cy="44" rx="7" ry="10" fill="#fef3c7" stroke="#64748b" strokeWidth="1" />
                </g>
              )}
              {/* Graduation marks */}
              <line x1="6" y1="-8" x2="15" y2="-8" stroke="#334155" strokeWidth="1.2" />
              <line x1="9" y1="16" x2="15" y2="16" stroke="#334155" strokeWidth="1" />
              <line x1="9" y1="36" x2="15" y2="36" stroke="#334155" strokeWidth="1" />
              {/* Glass highlight */}
              <line x1="-10" y1="-42" x2="-10" y2="48" stroke="#ffffff" strokeWidth="2.8" strokeOpacity="0.8" />

              {/* Label below tube */}
              <text
                x="0"
                y="82"
                textAnchor="middle"
                fill="#0f172a"
                fontSize="12"
                fontWeight="800"
                direction="ltr"
              >
                {state.industryId === 'pharma' ? 'D/E · 10 mL' : 'Letheen · 10 mL'}
              </text>
              <text
                x="0"
                y="98"
                textAnchor="middle"
                fill={state.neutralizerMixed ? '#047857' : '#0369a1'}
                fontSize="11"
                fontWeight="700"
              >
                {!state.swabInNeutralizer
                  ? isAr
                    ? 'أدخل المسحة هنا'
                    : 'Drop swab here'
                  : !state.neutralizerMixed
                  ? isAr
                    ? `رجّ الأنبوب (${state.neutralizerShakePct}%)`
                    : `Shake tube (${state.neutralizerShakePct}%)`
                  : isAr
                  ? 'متعادل وجاهز ✓'
                  : 'Neutralized ✓'}
              </text>
            </g>

            {/* 2. TSA / PCA Agar Plate Stage */}
            <g
              transform={`translate(${renderPlatePos.x}, ${renderPlatePos.y})`}
              onPointerDown={(e) => {
                if (state.culturePlateSpread && !state.culturePlateIncubated && !isIncubatingAnim) {
                  e.stopPropagation();
                  safeSetPointerCapture(svgRef.current, e.pointerId);
                  setDragTool('plate');
                  setDragPos(toSvg(e));
                } else if (state.culturePlateIncubated) {
                  e.stopPropagation();
                  setCounterOpen(true);
                }
              }}
              data-testid="culture-agar-plate"
              className={
                state.culturePlateSpread && !state.culturePlateIncubated
                  ? 'cursor-grab active:cursor-grabbing'
                  : state.culturePlateIncubated
                  ? 'cursor-pointer'
                  : ''
              }
              filter="url(#cultShadow)"
            >
              {/* Outer Petri Rim */}
              <circle
                cx="0"
                cy="0"
                r={plateRadius + 5}
                fill="#e2e8f0"
                stroke={state.culturePlateIncubated ? '#10b981' : '#94a3b8'}
                strokeWidth="2.2"
              />
              {/* Nutrient Agar Disc */}
              <circle cx="0" cy="0" r={plateRadius} fill="url(#cultAgar)" />
              {/* 1.0 mL Sample Puddle when dispensed before spreading */}
              {state.culturePlateInoculated && !state.culturePlateSpread && (
                <circle
                  cx="0"
                  cy="0"
                  r={12 + (state.cultureSpreadPct / 100) * (plateRadius - 18)}
                  fill="#38bdf8"
                  fillOpacity={0.34 - (state.cultureSpreadPct / 100) * 0.16}
                  stroke="#0284c7"
                  strokeOpacity="0.45"
                  strokeWidth="1.5"
                />
              )}
              {/* Grown Colonies after 30 °C Incubation */}
              {state.culturePlateIncubated &&
                colonies.map((c) => (
                  <circle
                    key={c.id}
                    cx={c.nx * (plateRadius - 8)}
                    cy={c.ny * (plateRadius - 8)}
                    r={Math.max(2.1, c.radiusPx * 0.72)}
                    fill={c.shade}
                    stroke="#b45309"
                    strokeOpacity="0.55"
                    strokeWidth="0.7"
                  />
                ))}
              {/* Subtle Glass Specular Arc */}
              <path
                d={`M ${-plateRadius * 0.68} ${-plateRadius * 0.35} A ${plateRadius * 0.8} ${
                  plateRadius * 0.8
                } 0 0 1 ${plateRadius * 0.4} ${-plateRadius * 0.68}`}
                fill="none"
                stroke="#ffffff"
                strokeWidth="3"
                strokeOpacity="0.6"
                strokeLinecap="round"
              />
              <text
                x="0"
                y={plateRadius + 24}
                textAnchor="middle"
                fill="#0f172a"
                fontSize="13"
                fontWeight="800"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="embed"
              >
                {isAr ? `آغار ${industry.agarMedium} (1.0 mL)` : `${industry.agarMedium} Agar (1.0 mL)`}
              </text>
              <text
                x="0"
                y={plateRadius + 40}
                textAnchor="middle"
                fill={state.culturePlateIncubated ? '#047857' : '#0369a1'}
                fontSize="11.5"
                fontWeight="700"
              >
                {state.culturePlateIncubated
                  ? isAr
                    ? 'انقر لفتح عدّاد المستعمرات 🔍'
                    : 'Tap to open Colony Counter 🔍'
                  : state.culturePlateSpread
                  ? isAr
                    ? 'اسحب الطبق إلى الحاضنة →'
                    : 'Drag plate to Incubator →'
                  : state.culturePlateInoculated
                  ? isAr
                    ? `النشر: ${state.cultureSpreadPct}%`
                    : `Spreading: ${state.cultureSpreadPct}%`
                  : isAr
                  ? 'بانتظار 1.0 mL'
                  : 'Awaiting 1.0 mL'}
              </text>
            </g>

            {/* 3. 30 °C Incubator (48–72 h) */}
            <g data-testid="culture-incubator" filter="url(#cultShadow)">
              <rect
                x={incubatorRect.x}
                y={incubatorRect.y}
                width={incubatorRect.width}
                height={incubatorRect.height}
                rx="14"
                fill="#e2e8f0"
                stroke={
                  state.culturePlateSpread && !state.culturePlateIncubated
                    ? '#0284c7'
                    : '#64748b'
                }
                strokeWidth={state.culturePlateSpread && !state.culturePlateIncubated ? 2.5 : 1.8}
                strokeDasharray={
                  state.culturePlateSpread && !state.culturePlateIncubated ? '6 4' : 'none'
                }
              />
              {/* Top Digital Temp Display */}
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
                fontSize={isMobile ? 12 : 14}
                fontWeight="900"
                fontFamily="monospace"
                direction="ltr"
              >
                30.0 °C
              </text>
              {/* Incubator Window */}
              <rect
                x={incubatorRect.x + 12}
                y={incubatorRect.y + 48}
                width={incubatorRect.width - 24}
                height={incubatorRect.height - 64}
                rx="8"
                fill={isIncubatingAnim ? '#fef3c7' : '#cbd5e1'}
                stroke="#475569"
                strokeWidth="1.4"
              />
              <text
                x={incubatorRect.x + incubatorRect.width / 2}
                y={incubatorRect.y + incubatorRect.height / 2 + 16}
                textAnchor="middle"
                fill="#0f172a"
                fontSize={isMobile ? 11 : 13}
                fontWeight="800"
                direction="ltr"
              >
                {isIncubatingAnim
                  ? `${incubatingProgress}%`
                  : state.culturePlateIncubated
                  ? '48–72 h ✓'
                  : '48–72 h'}
              </text>
              <text
                x={incubatorRect.x + incubatorRect.width / 2}
                y={incubatorRect.y + incubatorRect.height + 18}
                textAnchor="middle"
                fill="#334155"
                fontSize="12"
                fontWeight="700"
              >
                {isAr ? 'حاضنة \u206630 °C\u2069' : '30 °C Incubator'}
              </text>
            </g>
          </g>

          {/* ================= BOTTOM ZONE: TOOLS TRAY ================= */}
          <g>
            <rect
              x={isMobile ? 14 : 24}
              y={isMobile ? 338 : 332}
              width={isMobile ? 392 : 832}
              height={isMobile ? 208 : 156}
              rx="16"
              fill="#ffffff"
              stroke="#cbd5e1"
              strokeWidth="1.6"
            />
            <text
              x={isMobile ? 210 : 440}
              y={isMobile ? 360 : 354}
              textAnchor="middle"
              fill="#0f172a"
              fontSize={isMobile ? 13.5 : 14}
              fontWeight="800"
            >
              {isAr ? 'صينية الأدوات المعقّمة (\u2066ISO 18593\u2069)' : 'Sterile Culture Tools Tray'}
            </text>

            {/* Used Swab (before insertion into neutralizer) */}
            {!state.swabInNeutralizer && (
              <g
                transform={`translate(${renderSwabPos.x}, ${renderSwabPos.y})`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  safeSetPointerCapture(svgRef.current, e.pointerId);
                  setDragTool('swab');
                  setDragPos(toSvg(e));
                }}
                data-testid="culture-used-swab"
                className="cursor-grab active:cursor-grabbing"
                filter="url(#cultShadow)"
              >
                <rect x="-28" y="-50" width="56" height="106" fill="transparent" />
                <rect x="-9" y="-44" width="18" height="22" rx="5" fill="#0284c7" />
                <rect x="-2.2" y="-22" width="4.4" height="44" fill="#f8fafc" stroke="#94a3b8" />
                <ellipse cx="0" cy="28" rx="7" ry="11" fill="#fef3c7" stroke="#64748b" />
                <text x="0" y="54" textAnchor="middle" fill="#0369a1" fontSize="11" fontWeight="800">
                  {isAr ? 'المسحة' : 'Swab'}
                </text>
              </g>
            )}

            {/* Sterile Tip Rack */}
            <g transform={`translate(${tipRackPos.x}, ${tipRackPos.y})`} data-testid="culture-tip-rack">
              <rect x="-32" y="-28" width="64" height="54" rx="8" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.5" />
              {[-18, -6, 6, 18].map((tx) => (
                <g key={tx}>
                  <circle cx={tx} cy="-10" r="4" fill="#38bdf8" stroke="#0369a1" strokeWidth="1" />
                  <circle cx={tx} cy="8" r="4" fill="#38bdf8" stroke="#0369a1" strokeWidth="1" />
                </g>
              ))}
              <text x="0" y="42" textAnchor="middle" fill="#334155" fontSize="11" fontWeight="700">
                {isAr ? 'أقماع معقّمة' : 'Sterile Tips'}
              </text>
            </g>

            {/* Eject Waste Bin */}
            <g transform={`translate(${ejectBinPos.x}, ${ejectBinPos.y})`} data-testid="culture-eject-bin">
              <path d="M -24 -26 L 24 -26 L 19 24 L -19 24 Z" fill="#fee2e2" stroke="#dc2626" strokeWidth="1.6" />
              <rect x="-27" y="-32" width="54" height="8" rx="3" fill="#ef4444" />
              <text x="0" y="4" textAnchor="middle" fill="#991b1b" fontSize="10" fontWeight="800" direction={isAr ? 'rtl' : 'ltr'}>
                {isAr ? 'طرد' : 'EJECT'}
              </text>
              <text x="0" y="38" textAnchor="middle" fill="#334155" fontSize="11" fontWeight="700">
                {isAr ? 'سلة الأقماع' : 'Eject Bin'}
              </text>
            </g>

            {/* Draggable 1.0 mL Micropipette */}
            <g
              transform={`translate(${renderPipettePos.x}, ${renderPipettePos.y})`}
              onPointerDown={(e) => {
                if (state.culturePlateInoculated && !state.cultureTipAttached) return;
                e.stopPropagation();
                safeSetPointerCapture(svgRef.current, e.pointerId);
                setDragTool('pipette');
                setDragPos(toSvg(e));
              }}
              data-testid="culture-pipette"
              className="cursor-grab active:cursor-grabbing"
              filter="url(#cultShadow)"
            >
              <rect x="-28" y="-56" width="56" height="118" fill="transparent" />
              {/* Plunger */}
              <rect x="-7" y="-50" width="14" height="10" rx="3" fill="#0284c7" />
              <rect x="-4" y="-40" width="8" height="10" fill="#94a3b8" />
              {/* Body */}
              <rect x="-11" y="-30" width="22" height="44" rx="6" fill="#ffffff" stroke="#0f172a" strokeWidth="1.6" />
              <rect x="-8" y="-18" width="16" height="16" rx="2" fill="#0f172a" />
              <text x="0" y="-7" textAnchor="middle" fill="#38bdf8" fontSize="7.5" fontWeight="900" direction="ltr">
                1.0mL
              </text>
              {/* Cone */}
              <polygon points="-6,14 6,14 3,28 -3,28" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
              {/* Mounted Sterile Tip */}
              {state.cultureTipAttached && (
                <g>
                  <polygon
                    points="-4,28 4,28 1.5,50 -1.5,50"
                    fill={state.culturePipetteVolumeMl >= 1 ? '#38bdf8' : '#e0f2fe'}
                    stroke="#0284c7"
                    strokeWidth="1.2"
                  />
                </g>
              )}
              <text x="0" y={isMobile ? 64 : 58} textAnchor="middle" fill="#334155" fontSize="11" fontWeight="700">
                {isAr ? 'ماصة 1.0 mL' : '1.0 mL Pipette'}
              </text>
            </g>

            {/* Draggable Sterile L-Spreader */}
            <g
              transform={`translate(${renderSpreaderPos.x}, ${renderSpreaderPos.y})`}
              onPointerDown={(e) => {
                if (state.culturePlateSpread) return;
                e.stopPropagation();
                safeSetPointerCapture(svgRef.current, e.pointerId);
                swirlRef.current = createSwirlTracker();
                setDragTool('spreader');
                setDragPos(toSvg(e));
              }}
              data-testid="culture-spreader"
              className={
                state.culturePlateSpread
                  ? 'opacity-50'
                  : 'cursor-grab active:cursor-grabbing'
              }
              filter="url(#cultShadow)"
            >
              <rect x="-28" y="-48" width="56" height="96" fill="transparent" />
              <path
                d="M 0 -38 L 0 18 L 22 18"
                fill="none"
                stroke="#0d9488"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 0 -38 L 0 18 L 22 18"
                fill="none"
                stroke="#99f6e4"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <text x="0" y="42" textAnchor="middle" fill="#334155" fontSize="11" fontWeight="700">
                {isAr ? 'ناشر L معقّم' : 'L-Spreader'}
              </text>
            </g>
          </g>
        </svg>
      </div>

      {/* Magnified Dark-Field Colony Counter Modal (Opens when tapping the incubated plate) */}
      {counterOpen && state.culturePlateIncubated && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          data-testid="darkfield-counter-modal"
        >
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl text-white">
            {/* Modal Header */}
            <div className="shrink-0 px-4 py-3 bg-slate-800 border-b border-slate-700 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Microscope className="w-5 h-5 text-emerald-400 shrink-0" />
                <h3 className="text-sm sm:text-base font-extrabold truncate">
                  {isAr
                    ? `عدّاد المستعمرات بالحقل المظلم (${industry.agarMedium})`
                    : `Dark-Field Colony Counter (${industry.agarMedium})`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCounterOpen(false)}
                className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 cursor-pointer"
                aria-label={isAr ? 'إغلاق' : 'Close'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Illuminated Dark-Field Magnified Plate */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 flex flex-col items-center gap-3">
              <p className="text-xs text-slate-300 text-center">
                {isAr
                  ? 'انقر على كل مستعمرة مضيئة لتعليمها بالحلقة الخضراء، أو ثبّت العدد الظاهر مباشرةً بعد الفحص البصري.'
                  : 'Tap each illuminated colony to mark it with a tally ring, or confirm your visual count below.'}
              </p>

              <div className="w-full max-w-[300px] aspect-square">
                <svg viewBox="-120 -120 240 240" className="w-full h-full select-none">
                  {/* Dark-Field Ring Light */}
                  <circle cx="0" cy="0" r="112" fill="#020617" stroke="#38bdf8" strokeWidth="3" />
                  {/* Fine Quebec Counting Grid */}
                  {[-60, -30, 0, 30, 60].map((v) => (
                    <g key={v} opacity="0.22">
                      <line x1={v} y1="-102" x2={v} y2="102" stroke="#38bdf8" strokeWidth="0.8" />
                      <line x1="-102" y1={v} x2="102" y2={v} stroke="#38bdf8" strokeWidth="0.8" />
                    </g>
                  ))}
                  {/* Tappable Illuminated Colonies */}
                  {colonies.map((c) => {
                    const cx = c.nx * 92;
                    const cy = c.ny * 92;
                    const marked = state.cultureColoniesTappedIds.includes(c.id);
                    return (
                      <g
                        key={c.id}
                        onClick={() => onToggleColony(c.id)}
                        className="cursor-pointer"
                      >
                        <circle cx={cx} cy={cy} r="10" fill="transparent" />
                        <circle
                          cx={cx}
                          cy={cy}
                          r={c.radiusPx * 1.15}
                          fill={c.shade}
                          stroke="#fbbf24"
                          strokeOpacity="0.6"
                          strokeWidth="0.8"
                        />
                        {marked && (
                          <circle
                            cx={cx}
                            cy={cy}
                            r={c.radiusPx + 4.5}
                            fill="none"
                            stroke="#4ade80"
                            strokeWidth="2"
                          />
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Tally Readout + Visual Count Recorder */}
              <div className="w-full bg-slate-800/90 border border-slate-700 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] text-slate-400 font-bold">
                    {isAr ? 'العدد المُسجّل (N على طبق 1.0 mL)' : 'Recorded Plate Count (N on 1.0 mL)'}
                  </div>
                  <div className="text-xl font-black text-emerald-400 font-mono" dir="ltr">
                    N = {state.cultureCountRecorded ?? state.cultureColoniesTappedIds.length} CFU
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onConfirmColonyCount(colonies.length)}
                    data-testid="counter-confirm-exact-btn"
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
                  >
                    {isAr
                      ? `تثبيت العدّ البصري (${colonies.length} مستعمرة)`
                      : `Confirm Visual Count (${colonies.length} CFU)`}
                  </button>
                  <button
                    type="button"
                    onClick={() => onConfirmColonyCount(0)}
                    className="p-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-200 cursor-pointer"
                    title={isAr ? 'إعادة التصفير' : 'Reset tally'}
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="shrink-0 px-4 py-3 bg-slate-800 border-t border-slate-700 flex justify-end">
              <button
                type="button"
                disabled={state.cultureCountRecorded === null}
                onClick={() => setCounterOpen(false)}
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-xs sm:text-sm font-extrabold cursor-pointer"
              >
                {isAr ? 'حفظ العدّ وإغلاق العدّاد ✓' : 'Save Count & Close ✓'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Navigation Bar once Colony Count is recorded */}
      {state.culturePlateIncubated && state.cultureCountRecorded !== null && (
        <div className="shrink-0 px-3 sm:px-4 py-2.5 bg-emerald-50 border-t border-emerald-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-emerald-900 text-xs sm:text-sm font-bold min-w-0">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="truncate">
              {isAr
                ? `تم عدّ ${state.cultureCountRecorded} مستعمرة على طبق 1.0 mL — انتقل إلى حساب ISO 18593`
                : `Counted ${state.cultureCountRecorded} CFU on 1.0 mL plate — proceed to ISO 18593 math`}
            </span>
          </div>
          <button
            type="button"
            onClick={onAdvanceToScene3}
            data-testid="sh-advance-scene3-btn"
            className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-extrabold shadow-sm transition-colors cursor-pointer"
          >
            <span>{isAr ? 'المرحلة ٣: الحساب و CAPA' : 'Scene 3: Math & CAPA'}</span>
            <ForwardIcon className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

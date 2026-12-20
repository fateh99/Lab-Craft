import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { SalmonellaState } from '../../engine/salmonellaIsoEngine';
import { useI18n } from '../../i18n/I18nContext';
import {
  Point2D,
  advanceAlternatingRock,
  clientToSvgPoint,
  createRockTracker,
} from '../../utils/kineticPointer';

export interface SalmonellaScene2SelectiveProps {
  state: SalmonellaState;
  onSetPipetteVolume: (vol: 0.1 | 1.0) => void;
  onAttachTip: () => void;
  onAspirateBpw: () => void;
  onDispenseTube: (target: 'rvs' | 'mkttn') => void;
  onEjectTip: () => void;
  onSwirlMkttn: (deltaPct: number) => void;
  onPlaceTubeInIncubator: (tube: 'rvs' | 'mkttn', chamberTempC: 41.5 | 37) => void;
  onCompleteSelectiveIncubation: () => void;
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
 * Scene 2 — 100% Zero-Button Tactile Dual Selective Enrichment (ISO 6579-1):
 * 1. Set Variable Micropipette dial to 0.1 mL (100 µL), attach sterile tip, aspirate BPW,
 *    dispense into cobalt-blue RVS tube (1.0 mL triggers ISO 6579-1 SOP warning!), eject tip
 * 2. Set dial to 1.0 mL (1000 µL), attach fresh sterile tip, aspirate BPW,
 *    dispense into greenish-yellow MKTTn tube, swirl tube to suspend white CaCO3 sediment, eject tip
 * 3. Split-Temperature Dual Incubator:
 *    - Drag RVS -> Left 41.5 °C chamber (37 °C triggers mismatch alert!)
 *    - Drag MKTTn -> Right 37.0 °C chamber (41.5 °C triggers mismatch alert!)
 */
export function SalmonellaScene2Selective({
  state,
  onSetPipetteVolume,
  onAttachTip,
  onAspirateBpw,
  onDispenseTube,
  onEjectTip,
  onSwirlMkttn,
  onPlaceTubeInIncubator,
  onCompleteSelectiveIncubation,
  onAdvanceToScene3,
}: SalmonellaScene2SelectiveProps) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const isMobile = useIsMobileViewport();
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const vw = isMobile ? 420 : 880;
  const vh = isMobile ? 560 : 500;

  // Top Zone (~58%): BPW Pre-Enrichment, Cobalt-Blue RVS Tube, Green-Yellow MKTTn Tube & Dual-Temp Incubator
  const bpwPos = isMobile ? { x: 56, y: 198 } : { x: 102, y: 196 };
  const rvsHome = isMobile ? { x: 132, y: 192 } : { x: 234, y: 194 };
  const mkttnHome = isMobile ? { x: 198, y: 192 } : { x: 356, y: 194 };

  // Dual-Chamber Incubator (Left = 41.5 °C, Right = 37.0 °C)
  const inc415Rect = isMobile
    ? { x: 238, y: 92, width: 80, height: 176 }
    : { x: 470, y: 82, width: 178, height: 196 };
  const inc37Rect = isMobile
    ? { x: 322, y: 92, width: 80, height: 176 }
    : { x: 658, y: 82, width: 178, height: 196 };

  // Bottom Zone (~42%): Tip Box, Variable Micropipette (with volume dial), Eject Bin
  const tipRackPos = isMobile ? { x: 86, y: 452 } : { x: 204, y: 422 };
  const pipetteHome = isMobile ? { x: 210, y: 446 } : { x: 440, y: 422 };
  const ejectBinPos = isMobile ? { x: 334, y: 456 } : { x: 676, y: 428 };

  const [dragTool, setDragTool] = useState<'pipette' | 'rvs' | 'mkttn' | null>(null);
  const [dragPos, setDragPos] = useState<Point2D | null>(null);
  const [mkttnTiltDeg, setMkttnTiltDeg] = useState(0);
  const [incubatingPct, setIncubatingPct] = useState(0);
  const [isIncubating, setIsIncubating] = useState(false);

  const rockRef = useRef(createRockTracker());
  const lastActionMsRef = useRef(0);

  const toSvg = useCallback(
    (e: React.PointerEvent) =>
      clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vw, vh),
    [vw, vh]
  );

  // Trigger accelerated 24 h ± 3 h dual incubation once both tubes are loaded
  useEffect(() => {
    if (
      state.rvsInIncubator &&
      state.mkttnInIncubator &&
      !state.selectiveIncubated &&
      !isIncubating
    ) {
      setIncubatingPct(10);
      setIsIncubating(true);
    }
  }, [
    state.rvsInIncubator,
    state.mkttnInIncubator,
    state.selectiveIncubated,
    isIncubating,
  ]);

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
      onCompleteSelectiveIncubation();
    }
  }, [isIncubating, incubatingPct, onCompleteSelectiveIncubation]);

  const inRect = (pt: Point2D, r: { x: number; y: number; width: number; height: number }) =>
    pt.x >= r.x - 10 &&
    pt.x <= r.x + r.width + 10 &&
    pt.y >= r.y - 10 &&
    pt.y <= r.y + r.height + 10;

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragTool) return;
    const pt = toSvg(e);
    setDragPos(pt);

    const now = Date.now();

    if (dragTool === 'pipette') {
      const tipPt = { x: pt.x, y: pt.y + 44 };

      // 1. Attach tip from Sterile Tip Rack
      if (!state.tipAttached) {
        if (Math.hypot(tipPt.x - tipRackPos.x, tipPt.y - tipRackPos.y) < 48) {
          onAttachTip();
        }
        return;
      }

      // 2. Eject tip into Eject Bin (any time a tip is attached and hovering bin)
      if (
        (state.tipContaminated || state.pipetteLoadedMl === 0) &&
        Math.hypot(tipPt.x - ejectBinPos.x, tipPt.y - ejectBinPos.y) < 52
      ) {
        if (state.tipContaminated) {
          onEjectTip();
          setDragTool(null);
          setDragPos(null);
        }
        return;
      }

      // 3. Aspirate from BPW Pre-Enrichment
      if (state.pipetteLoadedMl === 0) {
        if (Math.hypot(tipPt.x - bpwPos.x, tipPt.y - (bpwPos.y - 12)) < 46) {
          if (now - lastActionMsRef.current > 500) {
            lastActionMsRef.current = now;
            onAspirateBpw();
          }
        }
        return;
      }

      // 4. Dispense into RVS (Blue) or MKTTn (Green-Yellow)
      if (state.pipetteLoadedMl > 0) {
        if (
          !state.rvsInoculated &&
          Math.hypot(tipPt.x - rvsHome.x, tipPt.y - (rvsHome.y - 26)) < 42
        ) {
          if (now - lastActionMsRef.current > 700) {
            lastActionMsRef.current = now;
            onDispenseTube('rvs');
          }
          return;
        }
        if (
          !state.mkttnInoculated &&
          Math.hypot(tipPt.x - mkttnHome.x, tipPt.y - (mkttnHome.y - 26)) < 42
        ) {
          if (now - lastActionMsRef.current > 700) {
            lastActionMsRef.current = now;
            onDispenseTube('mkttn');
          }
        }
      }
      return;
    }

    if (dragTool === 'rvs') {
      if (inRect(pt, inc415Rect)) {
        onPlaceTubeInIncubator('rvs', 41.5);
        setDragTool(null);
        setDragPos(null);
      } else if (inRect(pt, inc37Rect)) {
        if (now - lastActionMsRef.current > 900) {
          lastActionMsRef.current = now;
          onPlaceTubeInIncubator('rvs', 37);
          setDragTool(null);
          setDragPos(null);
        }
      }
      return;
    }

    if (dragTool === 'mkttn') {
      // Phase A: Swirl MKTTn gently to suspend white CaCO3 sediment
      if (state.mkttnInoculated && !state.mkttnSwirled) {
        const res = advanceAlternatingRock(rockRef.current, pt.x, mkttnHome.x, 16);
        rockRef.current = res.next;
        setMkttnTiltDeg(res.next.tiltDeg * 1.4);
        if (res.rockTriggered) {
          onSwirlMkttn(25);
        }
        return;
      }

      // Phase B: Drag swirled MKTTn to 37 °C compartment (or test mistake physics on 41.5 °C)
      if (state.mkttnSwirled) {
        if (inRect(pt, inc37Rect)) {
          onPlaceTubeInIncubator('mkttn', 37);
          setDragTool(null);
          setDragPos(null);
        } else if (inRect(pt, inc415Rect)) {
          if (now - lastActionMsRef.current > 900) {
            lastActionMsRef.current = now;
            onPlaceTubeInIncubator('mkttn', 41.5);
            setDragTool(null);
            setDragPos(null);
          }
        }
      }
    }
  };

  const handlePointerUp = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    setDragTool(null);
    setDragPos(null);
    setMkttnTiltDeg(0);
  };

  const getInstruction = (): string => {
    if (!state.rvsInoculated) {
      if (state.pipetteVolumeMl !== 0.1) {
        return isAr
          ? '١. اضبط حلقة الماصة على 0.1 mL (100 µL) لوسط RVS أولاً'
          : '1. Set the pipette volume dial to 0.1 mL (100 µL) for RVS broth';
      }
      if (!state.tipAttached) {
        return isAr
          ? '١. اسحب الماصة (0.1 mL) إلى صندوق الأقماع لتركيب قمع معقّم'
          : '1. Drag the pipette (0.1 mL) to the Tip Rack to attach a sterile tip';
      }
      if (state.pipetteLoadedMl === 0) {
        return isAr
          ? '٢. اسحب 0.1 mL من مرق BPW المخصّب ثم فرّغها في أنبوب RVS الأزرق'
          : '2. Aspirate 0.1 mL from BPW and dispense into the cobalt-blue RVS tube';
      }
      return isAr
        ? '٢. فرّغ 0.1 mL داخل أنبوب RVS الأزرق (القاعدة: 0.1 mL فقط!)'
        : '2. Dispense 0.1 mL into the cobalt-blue RVS tube (strict 0.1 mL rule!)';
    }
    if (state.tipContaminated) {
      return isAr
        ? '٣. اسحب الماصة فوق سلة الأقماع للتخلص من القمع المستعمل قبل الأنبوب التالي'
        : '3. Move the pipette over the Eject Bin to discard the used tip';
    }
    if (!state.mkttnInoculated) {
      if (state.pipetteVolumeMl !== 1.0) {
        return isAr
          ? '٤. اضبط حلقة الماصة على 1.0 mL (1000 µL) لوسط MKTTn'
          : '4. Switch the pipette volume dial to 1.0 mL (1000 µL) for MKTTn';
      }
      if (!state.tipAttached) {
        return isAr
          ? '٤. ركّب قمعاً معقّماً جديداً على الماصة (1.0 mL)'
          : '4. Attach a fresh sterile tip on the 1.0 mL micropipette';
      }
      if (state.pipetteLoadedMl === 0) {
        return isAr
          ? '٥. اسحب 1.0 mL من مرق BPW ثم فرّغها في أنبوب MKTTn الأخضر المصفرّ'
          : '5. Aspirate 1.0 mL from BPW and dispense into the greenish-yellow MKTTn tube';
      }
      return isAr
        ? '٥. فرّغ 1.0 mL داخل أنبوب MKTTn (المحتوي على راسب CaCO₃)'
        : '5. Dispense 1.0 mL into the MKTTn tube (with white CaCO₃ sediment)';
    }
    if (!state.mkttnSwirled) {
      return isAr
        ? `٦. أمسِك أنبوب MKTTn وحرّكه بلطف لتعليق راسب كربونات الكالسيوم CaCO₃ (${state.mkttnSwirlPct}%)`
        : `6. Grab & swirl the MKTTn tube gently to suspend the white CaCO₃ sediment (${state.mkttnSwirlPct}%)`;
    }
    if (!state.rvsInIncubator || !state.mkttnInIncubator) {
      return isAr
        ? '٧. اسحب RVS إلى حجرة 41.5 °C (يسار) و MKTTn إلى حجرة 37 °C (يمين)'
        : '7. Drag RVS into 41.5 °C Left chamber & MKTTn into 37 °C Right chamber';
    }
    if (isIncubating) {
      return isAr
        ? `جارٍ الإثراء الانتقائي المزدوج (24 h ± 3 h)... ${incubatingPct}%`
        : `Running dual selective incubation (24 h ± 3 h)... ${incubatingPct}%`;
    }
    return isAr
      ? 'اكتمل الإثراء الانتقائي (RVS @ 41.5 °C و MKTTn @ 37 °C) ✓ — انتقل للتخطيط على XLD'
      : 'Dual selective enrichment complete (RVS @ 41.5 °C & MKTTn @ 37 °C) ✓ — streak XLD';
  };

  const renderPipettePos = dragTool === 'pipette' && dragPos ? dragPos : pipetteHome;
  const renderRvsPos: Point2D =
    dragTool === 'rvs' && dragPos
      ? dragPos
      : state.rvsInIncubator
      ? { x: inc415Rect.x + inc415Rect.width / 2, y: inc415Rect.y + inc415Rect.height / 2 + 12 }
      : rvsHome;
  const renderMkttnPos: Point2D =
    dragTool === 'mkttn' && dragPos
      ? dragPos
      : state.mkttnInIncubator
      ? { x: inc37Rect.x + inc37Rect.width / 2, y: inc37Rect.y + inc37Rect.height / 2 + 12 }
      : mkttnHome;

  const sedimentOpacity = Math.max(0.18, 1 - (state.mkttnSwirlPct / 100) * 0.78);

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-50 overflow-hidden">
      {/* Compact Instruction Header */}
      <div className="shrink-0 px-3 sm:px-4 py-1.5 sm:py-2 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="shrink-0 px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 text-xs font-extrabold">
            {isAr ? 'المرحلة ٢ · انتقائي' : 'Scene 2 · Selective'}
          </span>
          <p className="text-xs sm:text-sm font-bold text-slate-800 leading-snug">
            {getInstruction()}
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] font-bold shrink-0">
          <span
            className={`px-2 py-0.5 rounded-md border ${
              state.rvsInIncubator
                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                : state.rvsInoculated
                ? 'bg-blue-100 text-blue-800 border-blue-300'
                : 'bg-slate-100 text-slate-500 border-slate-200'
            }`}
            dir="ltr"
          >
            RVS 0.1 mL {state.rvsInIncubator ? '@41.5°C ✓' : state.rvsInoculated ? '✓' : '○'}
          </span>
          <span
            className={`px-2 py-0.5 rounded-md border ${
              state.mkttnInIncubator
                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                : state.mkttnSwirled
                ? 'bg-lime-100 text-lime-800 border-lime-300'
                : 'bg-slate-100 text-slate-500 border-slate-200'
            }`}
            dir="ltr"
          >
            MKTTn 1.0 mL {state.mkttnInIncubator ? '@37°C ✓' : state.mkttnSwirled ? '✓' : '○'}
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
          data-testid="salmonella-scene2-svg"
          className="w-full h-full max-w-[960px] select-none touch-none"
        >
          <defs>
            <linearGradient id="salTubeGlass" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#e2e8f0" stopOpacity="0.82" />
              <stop offset="28%" stopColor="#ffffff" stopOpacity="0.95" />
              <stop offset="76%" stopColor="#cbd5e1" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.72" />
            </linearGradient>
            <linearGradient id="salRvsCobalt" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0.96" />
            </linearGradient>
            <linearGradient id="salMkttnBroth" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#d9f99d" stopOpacity="0.92" />
              <stop offset="75%" stopColor="#a3e635" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#84cc16" stopOpacity="0.94" />
            </linearGradient>
            <filter id="salShadow2" x="-15%" y="-15%" width="130%" height="135%">
              <feDropShadow dx="0" dy="3" stdDeviation="3.5" floodColor="#0f172a" floodOpacity="0.16" />
            </filter>
          </defs>

          <rect x="0" y="0" width={vw} height={vh} rx="14" fill="#f1f5f9" />

          {/* ================= TOP ZONE (~58%): BPW + RVS + MKTTn + DUAL INCUBATOR ================= */}
          <g data-tour="sal-selective">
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
              fontSize={isMobile ? 13.5 : 15}
              fontWeight="800"
            >
              {isAr
                ? `الإثراء الانتقائي المزدوج (\u2066RVS 41.5 °C\u2069 و \u2066MKTTn 37 °C\u2069)`
                : `Dual Selective Enrichment (RVS 0.1 mL @ 41.5 °C & MKTTn 1.0 mL @ 37 °C)`}
            </text>

            {/* 1. Incubated BPW Pre-Enrichment Flask */}
            <g transform={`translate(${bpwPos.x}, ${bpwPos.y})`} data-testid="selective-bpw-source" filter="url(#salShadow2)">
              <path
                d="M -12 -52 L 12 -52 L 12 -28 L 28 38 Q 29 46 21 46 L -21 46 Q -29 46 -28 38 L -12 -28 Z"
                fill="url(#salTubeGlass)"
                stroke="#d97706"
                strokeWidth="1.8"
              />
              <path
                d="M -18 4 L 18 4 L 26 37 Q 27 44 20 44 L -20 44 Q -27 44 -26 37 Z"
                fill="#f59e0b"
                fillOpacity="0.6"
              />
              <ellipse cx="0" cy="4" rx="18" ry="3.5" fill="#fde68a" />
              <line x1="-13" y1="-16" x2="-20" y2="34" stroke="#ffffff" strokeWidth="2.4" strokeOpacity="0.78" />
              <text x="0" y="66" textAnchor="middle" fill="#0f172a" fontSize="12" fontWeight="900" direction="ltr">
                BPW (18h)
              </text>
              <text x="0" y="82" textAnchor="middle" fill="#b45309" fontSize="11" fontWeight="700">
                {isAr ? 'مصدر اللقاح' : 'Source'}
              </text>
            </g>

            {/* 2. Dual-Chamber Incubator: Left 41.5 °C | Right 37.0 °C */}
            <g data-testid="selective-dual-incubator" filter="url(#salShadow2)">
              {/* Left Chamber: 41.5 °C */}
              <rect
                x={inc415Rect.x}
                y={inc415Rect.y}
                width={inc415Rect.width}
                height={inc415Rect.height}
                rx="12"
                fill="#eff6ff"
                stroke={state.rvsInoculated && !state.rvsInIncubator ? '#2563eb' : '#64748b'}
                strokeWidth={state.rvsInoculated && !state.rvsInIncubator ? 2.5 : 1.7}
                strokeDasharray={state.rvsInoculated && !state.rvsInIncubator ? '6 4' : 'none'}
              />
              <rect
                x={inc415Rect.x + 6}
                y={inc415Rect.y + 8}
                width={inc415Rect.width - 12}
                height="28"
                rx="6"
                fill="#0f172a"
              />
              <text
                x={inc415Rect.x + inc415Rect.width / 2}
                y={inc415Rect.y + 27}
                textAnchor="middle"
                fill="#60a5fa"
                fontSize={isMobile ? 12 : 14}
                fontWeight="900"
                fontFamily="monospace"
                direction="ltr"
              >
                41.5 °C
              </text>
              <rect
                x={inc415Rect.x + 8}
                y={inc415Rect.y + 42}
                width={inc415Rect.width - 16}
                height={inc415Rect.height - 54}
                rx="8"
                fill={isIncubating ? '#dbeafe' : '#e2e8f0'}
                stroke="#94a3b8"
              />
              <text
                x={inc415Rect.x + inc415Rect.width / 2}
                y={inc415Rect.y + inc415Rect.height + 16}
                textAnchor="middle"
                fill="#1d4ed8"
                fontSize="11.5"
                fontWeight="800"
                direction="ltr"
              >
                {isIncubating ? `${incubatingPct}%` : '41.5 °C · 24 h'}
              </text>

              {/* Right Chamber: 37.0 °C */}
              <rect
                x={inc37Rect.x}
                y={inc37Rect.y}
                width={inc37Rect.width}
                height={inc37Rect.height}
                rx="12"
                fill="#f0fdf4"
                stroke={state.mkttnSwirled && !state.mkttnInIncubator ? '#16a34a' : '#64748b'}
                strokeWidth={state.mkttnSwirled && !state.mkttnInIncubator ? 2.5 : 1.7}
                strokeDasharray={state.mkttnSwirled && !state.mkttnInIncubator ? '6 4' : 'none'}
              />
              <rect
                x={inc37Rect.x + 6}
                y={inc37Rect.y + 8}
                width={inc37Rect.width - 12}
                height="28"
                rx="6"
                fill="#0f172a"
              />
              <text
                x={inc37Rect.x + inc37Rect.width / 2}
                y={inc37Rect.y + 27}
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
                x={inc37Rect.x + 8}
                y={inc37Rect.y + 42}
                width={inc37Rect.width - 16}
                height={inc37Rect.height - 54}
                rx="8"
                fill={isIncubating ? '#dcfce7' : '#e2e8f0'}
                stroke="#94a3b8"
              />
              <text
                x={inc37Rect.x + inc37Rect.width / 2}
                y={inc37Rect.y + inc37Rect.height + 16}
                textAnchor="middle"
                fill="#15803d"
                fontSize="11.5"
                fontWeight="800"
                direction="ltr"
              >
                {isIncubating ? `${incubatingPct}%` : '37.0 °C · 24 h'}
              </text>
            </g>

            {/* 3. Draggable Cobalt-Blue RVS Broth Tube (10 mL) */}
            <g
              transform={`translate(${renderRvsPos.x}, ${renderRvsPos.y})`}
              onPointerDown={(e) => {
                if (!state.rvsInoculated || state.rvsInIncubator) return;
                e.stopPropagation();
                safeSetPointerCapture(svgRef.current, e.pointerId);
                setDragTool('rvs');
                setDragPos(toSvg(e));
              }}
              data-testid="selective-rvs-tube"
              className={
                state.rvsInoculated && !state.rvsInIncubator
                  ? 'cursor-grab active:cursor-grabbing'
                  : ''
              }
              filter="url(#salShadow2)"
            >
              <rect x="-26" y="-66" width="52" height="140" fill="transparent" />
              {/* Cap (on once inoculated) */}
              {state.rvsInoculated && (
                <rect x="-16" y="-60" width="32" height="12" rx="4" fill="#1e40af" />
              )}
              <rect
                x="-15"
                y="-48"
                width="30"
                height="98"
                rx="14"
                fill="url(#salTubeGlass)"
                stroke="#1d4ed8"
                strokeWidth="1.8"
              />
              {/* Vivid Cobalt-Blue RVS Broth */}
              <rect
                x="-13"
                y="-6"
                width="26"
                height="54"
                rx="11"
                fill="url(#salRvsCobalt)"
              />
              <ellipse cx="0" cy="-6" rx="12.5" ry="3" fill="#93c5fd" />
              <line x1="-8" y1="-38" x2="-8" y2="40" stroke="#ffffff" strokeWidth="2.4" strokeOpacity="0.82" />
              {!state.rvsInIncubator && (
                <>
                  <text x="0" y="68" textAnchor="middle" fill="#1e3a8a" fontSize="13" fontWeight="900" direction="ltr">
                    RVS
                  </text>
                  <text x="0" y="84" textAnchor="middle" fill="#2563eb" fontSize="11" fontWeight="800" direction="ltr">
                    {state.rvsInoculated ? '0.1 mL ✓' : '0.1 mL'}
                  </text>
                </>
              )}
            </g>

            {/* 4. Draggable Greenish-Yellow MKTTn Broth Tube with CaCO3 Sediment (10 mL) */}
            <g
              transform={`translate(${renderMkttnPos.x}, ${renderMkttnPos.y}) rotate(${mkttnTiltDeg})`}
              onPointerDown={(e) => {
                if (!state.mkttnInoculated || state.mkttnInIncubator) return;
                e.stopPropagation();
                safeSetPointerCapture(svgRef.current, e.pointerId);
                rockRef.current = createRockTracker();
                setDragTool('mkttn');
                setDragPos(toSvg(e));
              }}
              data-testid="selective-mkttn-tube"
              className={
                state.mkttnInoculated && !state.mkttnInIncubator
                  ? 'cursor-grab active:cursor-grabbing'
                  : ''
              }
              filter="url(#salShadow2)"
            >
              <rect x="-26" y="-66" width="52" height="140" fill="transparent" />
              {state.mkttnInoculated && (
                <rect x="-16" y="-60" width="32" height="12" rx="4" fill="#3f6212" />
              )}
              <rect
                x="-15"
                y="-48"
                width="30"
                height="98"
                rx="14"
                fill="url(#salTubeGlass)"
                stroke="#65a30d"
                strokeWidth="1.8"
              />
              {/* Greenish-Yellow MKTTn Broth */}
              <rect
                x="-13"
                y="-6"
                width="26"
                height="54"
                rx="11"
                fill="url(#salMkttnBroth)"
              />
              {/* Suspended CaCO3 chalk cloudiness when swirled */}
              {state.mkttnSwirlPct > 0 && (
                <rect
                  x="-13"
                  y="-4"
                  width="26"
                  height="52"
                  rx="11"
                  fill="#ffffff"
                  fillOpacity={(state.mkttnSwirlPct / 100) * 0.34}
                />
              )}
              {/* White CaCO3 Chalk Sediment at Base */}
              <path
                d="M -12 36 Q 0 32 12 36 L 12 40 Q 12 48 0 48 Q -12 48 -12 40 Z"
                fill="#ffffff"
                fillOpacity={sedimentOpacity}
              />
              <ellipse cx="0" cy="-6" rx="12.5" ry="3" fill="#ecfccb" />
              <line x1="-8" y1="-38" x2="-8" y2="40" stroke="#ffffff" strokeWidth="2.4" strokeOpacity="0.8" />
              {!state.mkttnInIncubator && (
                <>
                  <text x="0" y="68" textAnchor="middle" fill="#365314" fontSize="13" fontWeight="900" direction="ltr">
                    MKTTn
                  </text>
                  <text
                    x="0"
                    y="84"
                    textAnchor="middle"
                    fill="#4d7c0f"
                    fontSize="11"
                    fontWeight="800"
                    direction={isAr && state.mkttnInoculated && !state.mkttnSwirled ? 'rtl' : 'ltr'}
                    unicodeBidi="embed"
                  >
                    {state.mkttnSwirled
                      ? 'CaCO₃ ✓'
                      : state.mkttnInoculated
                      ? isAr
                        ? `رجّ ${state.mkttnSwirlPct}%`
                        : `Swirl ${state.mkttnSwirlPct}%`
                      : '1.0 mL'}
                  </text>
                </>
              )}
            </g>
          </g>

          {/* ================= BOTTOM ZONE (~42%): PIPETTE DIAL, TIP BOX & EJECT BIN ================= */}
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
                ? 'صينية الماصة المتغيّرة (\u20660.1 / 1.0 mL\u2069) والأقماع المعقّمة'
                : 'Variable Micropipette (100 µL / 1000 µL), Sterile Tips & Eject Bin'}
            </text>

            {/* Sterile Tip Rack */}
            <g transform={`translate(${tipRackPos.x}, ${tipRackPos.y})`} data-testid="selective-tip-rack">
              <rect
                x="-36"
                y="-30"
                width="72"
                height="58"
                rx="9"
                fill="#e0f2fe"
                stroke="#0284c7"
                strokeWidth="1.6"
              />
              {[-21, -7, 7, 21].map((tx) => (
                <g key={tx}>
                  <circle cx={tx} cy="-12" r="4.5" fill="#38bdf8" stroke="#0369a1" strokeWidth="1" />
                  <circle cx={tx} cy="8" r="4.5" fill="#38bdf8" stroke="#0369a1" strokeWidth="1" />
                </g>
              ))}
              <text x="0" y="44" textAnchor="middle" fill="#334155" fontSize="11.5" fontWeight="800">
                {isAr ? 'أقماع معقّمة' : 'Sterile Tips'}
              </text>
            </g>

            {/* Tactile Volume-Dial Collar Switch (Physical Hardware Ring for 0.1 mL vs 1.0 mL) */}
            <g
              transform={`translate(${pipetteHome.x + (isMobile ? 0 : 88)}, ${
                isMobile ? 382 : 422
              })`}
              data-testid="selective-volume-dial"
            >
              <rect
                x="-64"
                y="-15"
                width="128"
                height="30"
                rx="8"
                fill="#f1f5f9"
                stroke="#94a3b8"
                strokeWidth="1.4"
              />
              <g
                onClick={(e) => {
                  e.stopPropagation();
                  onSetPipetteVolume(0.1);
                }}
                data-testid="dial-01ml-btn"
                className="cursor-pointer"
              >
                <rect
                  x="-61"
                  y="-12"
                  width="60"
                  height="24"
                  rx="6"
                  fill={state.pipetteVolumeMl === 0.1 ? '#2563eb' : 'transparent'}
                />
                <text
                  x="-31"
                  y="4"
                  textAnchor="middle"
                  fill={state.pipetteVolumeMl === 0.1 ? '#ffffff' : '#475569'}
                  fontSize="11"
                  fontWeight="900"
                  direction="ltr"
                >
                  0.1 mL
                </text>
              </g>
              <g
                onClick={(e) => {
                  e.stopPropagation();
                  onSetPipetteVolume(1.0);
                }}
                data-testid="dial-10ml-btn"
                className="cursor-pointer"
              >
                <rect
                  x="1"
                  y="-12"
                  width="60"
                  height="24"
                  rx="6"
                  fill={state.pipetteVolumeMl === 1.0 ? '#65a30d' : 'transparent'}
                />
                <text
                  x="31"
                  y="4"
                  textAnchor="middle"
                  fill={state.pipetteVolumeMl === 1.0 ? '#ffffff' : '#475569'}
                  fontSize="11"
                  fontWeight="900"
                  direction="ltr"
                >
                  1.0 mL
                </text>
              </g>
            </g>

            {/* Eject Waste Bin */}
            <g transform={`translate(${ejectBinPos.x}, ${ejectBinPos.y})`} data-testid="selective-eject-bin">
              <path
                d="M -26 -26 L 26 -26 L 21 24 L -21 24 Z"
                fill="#fee2e2"
                stroke="#dc2626"
                strokeWidth="1.6"
              />
              <rect x="-29" y="-32" width="58" height="8" rx="3" fill="#ef4444" />
              <text
                x="0"
                y="4"
                textAnchor="middle"
                fill="#991b1b"
                fontSize="10.5"
                fontWeight="900"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="embed"
              >
                {isAr ? 'طرد' : 'EJECT'}
              </text>
              <text x="0" y="40" textAnchor="middle" fill="#334155" fontSize="11.5" fontWeight="800">
                {isAr ? 'سلة الأقماع' : 'Eject Bin'}
              </text>
            </g>

            {/* Draggable Variable Micropipette */}
            <g
              transform={`translate(${renderPipettePos.x}, ${
                isMobile && dragTool !== 'pipette' ? renderPipettePos.y + 18 : renderPipettePos.y
              })`}
              onPointerDown={(e) => {
                if (state.rvsInoculated && state.mkttnInoculated && !state.tipAttached) return;
                e.stopPropagation();
                safeSetPointerCapture(svgRef.current, e.pointerId);
                setDragTool('pipette');
                setDragPos(toSvg(e));
              }}
              data-testid="selective-pipette"
              className="cursor-grab active:cursor-grabbing"
              filter="url(#salShadow2)"
            >
              <rect x="-28" y="-56" width="56" height="118" fill="transparent" />
              {/* Plunger */}
              <rect
                x="-8"
                y="-50"
                width="16"
                height="10"
                rx="3"
                fill={state.pipetteVolumeMl === 0.1 ? '#2563eb' : '#65a30d'}
              />
              <rect x="-4" y="-40" width="8" height="10" fill="#94a3b8" />
              {/* Pipette Body */}
              <rect x="-12" y="-30" width="24" height="44" rx="6" fill="#ffffff" stroke="#0f172a" strokeWidth="1.7" />
              <rect x="-9" y="-19" width="18" height="18" rx="3" fill="#0f172a" />
              <text
                x="0"
                y="-7"
                textAnchor="middle"
                fill={state.pipetteVolumeMl === 0.1 ? '#60a5fa' : '#a3e635'}
                fontSize="8"
                fontWeight="900"
                direction="ltr"
              >
                {state.pipetteVolumeMl === 0.1 ? '100µL' : '1.0mL'}
              </text>
              {/* Cone */}
              <polygon points="-6,14 6,14 3,28 -3,28" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
              {/* Mounted Sterile Tip */}
              {state.tipAttached && (
                <polygon
                  points="-4.5,28 4.5,28 1.6,52 -1.6,52"
                  fill={state.pipetteLoadedMl > 0 ? '#f59e0b' : '#e0f2fe'}
                  stroke="#0284c7"
                  strokeWidth="1.2"
                />
              )}
              <text
                x="0"
                y={isMobile ? 64 : 58}
                textAnchor="middle"
                fill="#0f172a"
                fontSize="11.5"
                fontWeight="800"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="embed"
              >
                {isAr
                  ? `ماصة ${state.pipetteVolumeMl.toFixed(1)} mL`
                  : `${state.pipetteVolumeMl.toFixed(1)} mL Pipette`}
              </text>
            </g>
          </g>
        </svg>
      </div>

      {/* Advance to Scene 3 once Dual Selective Incubation completes */}
      {state.selectiveIncubated && (
        <div className="shrink-0 px-3 sm:px-4 py-2.5 bg-emerald-50 border-t border-emerald-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-emerald-900 text-xs sm:text-sm font-bold min-w-0">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="truncate">
              {isAr
                ? 'اكتمل الإثراء الانتقائي المزدوج (RVS @ 41.5 °C و MKTTn @ 37 °C) ✓'
                : 'Dual Selective Enrichment complete (RVS @ 41.5 °C & MKTTn @ 37 °C) ✓'}
            </span>
          </div>
          <button
            type="button"
            onClick={onAdvanceToScene3}
            data-testid="salmonella-advance-scene3-btn"
            className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-extrabold shadow-sm transition-colors cursor-pointer"
          >
            <span>{isAr ? 'المرحلة ٣: XLD والتأكيد' : 'Scene 3: XLD & Verdict'}</span>
            <ForwardIcon className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

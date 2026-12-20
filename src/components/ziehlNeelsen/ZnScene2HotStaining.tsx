import React, { useEffect, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { Language } from '../../types/lab';
import {
  ZN_DECOLOR_MAX_SEC,
  ZN_DECOLOR_MIN_SEC,
  ZN_SPECIMENS,
  ZN_STEAM_MAX_C,
  ZN_STEAM_MIN_C,
  ZnState,
} from '../../engine/ziehlNeelsenEngine';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';
import { clientToSvgPoint } from '../../utils/kineticPointer';
import { ZnSlideVisual } from './ZnSlideVisual';

interface ZnScene2HotStainingProps {
  lang: Language;
  state: ZnState;
  onApplyCarbol: (deltaPct: number) => void;
  onTickSteam: (dtMs: number, flameUnderSlide: boolean, isSweeping: boolean) => void;
  onApplyWater: (deltaPct: number) => void;
  onApplyAcidAlcohol: (deltaSec: number) => void;
  onApplyMethyleneBlue: (deltaPct: number) => void;
  onAdvanceToScene3: () => void;
}

type Scene2Tool = 'carbol' | 'torch' | 'water' | 'acid' | 'methylene' | null;

export const ZnScene2HotStaining: React.FC<ZnScene2HotStainingProps> = ({
  lang,
  state,
  onApplyCarbol,
  onTickSteam,
  onApplyWater,
  onApplyAcidAlcohol,
  onApplyMethyleneBlue,
  onAdvanceToScene3,
}) => {
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();
  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : 840;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : 420;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState<Scene2Tool>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);

  const dragPosRef = useRef<{ x: number; y: number } | null>(null);
  const draggingRef = useRef<Scene2Tool>(null);
  const sweepTravelRef = useRef<number>(0);
  const lastMovePtRef = useRef<{ x: number; y: number } | null>(null);
  const wrongStageCooldownRef = useRef<number>(0);

  const specimen = ZN_SPECIMENS[state.specimenId];
  const scene2Complete = state.stainStage === 'complete';

  const layout = isPortrait
    ? {
        sink: { x: 24, y: 112, w: 372, h: 186 },
        slide: { x: 210, y: 204, w: 236, h: 72 },
        trayTop: 312,
        gauge: { x: 28, y: 50, w: 364, h: 52 },
        tools: {
          carbol: { x: 84, y: 386 },
          torch: { x: 210, y: 386 },
          water: { x: 336, y: 386 },
          acid: { x: 138, y: 492 },
          methylene: { x: 282, y: 492 },
        },
      }
    : {
        sink: { x: 46, y: 54, w: 486, h: 196 },
        slide: { x: 289, y: 150, w: 242, h: 74 },
        trayTop: 266,
        gauge: { x: 554, y: 54, w: 256, h: 196 },
        tools: {
          carbol: { x: 108, y: 344 },
          torch: { x: 264, y: 344 },
          water: { x: 420, y: 344 },
          acid: { x: 576, y: 344 },
          methylene: { x: 732, y: 344 },
        },
      };

  const isOverSlidePourZone = (pt: { x: number; y: number } | null): boolean => {
    if (!pt) return false;
    return (
      Math.abs(pt.x - layout.slide.x) < layout.slide.w * 0.58 &&
      pt.y >= layout.slide.y - 105 &&
      pt.y <= layout.slide.y + 62
    );
  };

  const isUnderSlideHeatZone = (pt: { x: number; y: number } | null): boolean => {
    if (!pt) return false;
    return (
      Math.abs(pt.x - layout.slide.x) < layout.slide.w * 0.62 &&
      pt.y >= layout.slide.y - 25 &&
      pt.y <= layout.slide.y + 92
    );
  };

  // Continuous physics loop (100ms) for pouring streams, steam heating/sweeping, and ambient cooling
  useEffect(() => {
    const interval = window.setInterval(() => {
      const tool = draggingRef.current;
      const pt = dragPosRef.current;
      const now = Date.now();

      if (tool === 'torch') {
        const under = isUnderSlideHeatZone(pt);
        const isSweeping = sweepTravelRef.current >= 7;
        sweepTravelRef.current = 0;
        onTickSteam(100, under, isSweeping);
        return;
      }

      // Cool down slide gently whenever torch is not actively held
      if (state.slideTempC > 24.5) {
        onTickSteam(100, false, false);
      }

      if (!tool || !pt) return;
      const overSlide = isOverSlidePourZone(pt);
      if (!overSlide) return;

      if (tool === 'carbol') {
        if (state.stainStage === 'flood_cf') {
          onApplyCarbol(10);
        } else if (now - wrongStageCooldownRef.current > 1800) {
          wrongStageCooldownRef.current = now;
          onApplyCarbol(10);
        }
      } else if (tool === 'water') {
        const waterValid =
          state.stainStage === 'rinse_1' ||
          state.stainStage === 'rinse_2' ||
          state.stainStage === 'rinse_3' ||
          (state.stainStage === 'decolorize' && state.decolorSec >= 4);
        if (waterValid) {
          onApplyWater(14);
        } else if (now - wrongStageCooldownRef.current > 1800) {
          wrongStageCooldownRef.current = now;
          onApplyWater(14);
        }
      } else if (tool === 'acid') {
        if (state.stainStage === 'decolorize') {
          // 1.1s accelerated per 100ms (~2s real pour hits 22s optimal window)
          onApplyAcidAlcohol(1.1);
        } else if (now - wrongStageCooldownRef.current > 1800) {
          wrongStageCooldownRef.current = now;
          onApplyAcidAlcohol(1.1);
        }
      } else if (tool === 'methylene') {
        if (state.stainStage === 'counterstain') {
          onApplyMethyleneBlue(11);
        } else if (now - wrongStageCooldownRef.current > 1800) {
          wrongStageCooldownRef.current = now;
          onApplyMethyleneBlue(11);
        }
      }
    }, 100);

    return () => window.clearInterval(interval);
  }, [
    state.stainStage,
    state.slideTempC,
    state.decolorSec,
    onApplyCarbol,
    onTickSteam,
    onApplyWater,
    onApplyAcidAlcohol,
    onApplyMethyleneBlue,
  ]);

  const toSvg = (e: React.PointerEvent<SVGSVGElement | SVGGElement>) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    return clientToSvgPoint(svg, e.clientX, e.clientY, e.pointerType, vbW, vbH);
  };

  const startDrag = (tool: Scene2Tool, e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = toSvg(e);
    draggingRef.current = tool;
    dragPosRef.current = pt;
    lastMovePtRef.current = pt;
    sweepTravelRef.current = 0;
    setDragging(tool);
    setDragPos(pt);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return;
    const pt = toSvg(e);
    const prev = lastMovePtRef.current ?? pt;
    const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
    sweepTravelRef.current += dist;
    lastMovePtRef.current = pt;
    dragPosRef.current = pt;
    setDragPos(pt);
  };

  const handlePointerUp = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    if (!draggingRef.current) return;
    draggingRef.current = null;
    dragPosRef.current = null;
    lastMovePtRef.current = null;
    sweepTravelRef.current = 0;
    setDragging(null);
    setDragPos(null);
  };

  const activePour =
    dragging !== null && dragging !== 'torch' && isOverSlidePourZone(dragPos);
  const activeHeat = dragging === 'torch' && isUnderSlideHeatZone(dragPos);

  const pourColor =
    dragging === 'carbol'
      ? '#be185d'
      : dragging === 'water'
      ? '#38bdf8'
      : dragging === 'acid'
      ? '#94a3b8'
      : dragging === 'methylene'
      ? '#1d4ed8'
      : 'transparent';

  // Temperature meter percentage (20°C..100°C)
  const tempPct = Math.max(0, Math.min(100, ((state.slideTempC - 20) / 80) * 100));
  const tempTone =
    state.slideTempC >= 80
      ? '#dc2626'
      : state.slideTempC >= ZN_STEAM_MIN_C && state.slideTempC <= 76
      ? '#059669'
      : '#0284c7';

  // Clear stage prompt
  const stageInstruction = (() => {
    switch (state.stainStage) {
      case 'flood_cf':
        return state.stainBoiledDry
          ? isAr
            ? 'جفّت الصبغة بالغليان! أعد سحب كاربول فوكسين لغمر الشريحة بالكامل'
            : 'Stain boiled dry! Re-flood the slide with Carbol Fuchsin (1%)'
          : isAr
          ? `اسحب زجاجة كاربول فوكسين فوق الشريحة لغمر المسحة (${Math.round(state.cfFloodPct)}%)`
          : `Drag Carbol Fuchsin (1%) over the slide to flood the smear (${Math.round(state.cfFloodPct)}%)`;
      case 'steam_slide':
        return isAr
          ? `حرّك اللهب اليدوي ذهاباً وإياباً أسفل الشريحة للتبخير اللطيف عند 60–70°م (${Math.round(state.steamProgressPct)}%)`
          : `Sweep the Handheld Flame gently back-and-forth under the slide at 60–70 °C (${Math.round(state.steamProgressPct)}%)`;
      case 'rinse_1':
        return isAr
          ? `اسحب زجاجة الماء المقطر فوق الشريحة لشطف فائض الصبغة (${Math.round(state.rinse1Pct)}%)`
          : `Drag Distilled Water over the slide to rinse excess stain (${Math.round(state.rinse1Pct)}%)`;
      case 'decolorize':
        return state.decolorSec >= ZN_DECOLOR_MIN_SEC
          ? isAr
            ? `وصلت للنافذة المثالية (${Math.round(state.decolorSec)} ث) — اشطف بالماء المقطر الآن!`
            : `Optimal window reached (${Math.round(state.decolorSec)} s) — rinse with Distilled Water now!`
          : isAr
          ? `اسحب حمض–كحول 3% فوق الشريحة لإزالة اللون (الهدف 15–30 ث — الحالي ${Math.round(state.decolorSec)} ث)`
          : `Drag 3% Acid-Alcohol over slide (target 15–30 s — now ${Math.round(state.decolorSec)} s)`;
      case 'rinse_2':
        return isAr
          ? `أكمل الشطف بالماء المقطر لإيقاف إزالة اللون (${Math.round(state.rinse2Pct)}%)`
          : `Finish rinsing with Distilled Water to halt decolorization (${Math.round(state.rinse2Pct)}%)`;
      case 'counterstain':
        return isAr
          ? `اسحب أزرق الميثيلين (0.3%) فوق الشريحة للتلوين المضاد (${Math.round(state.mbFloodPct)}%)`
          : `Drag 0.3% Methylene Blue over the slide for counterstaining (${Math.round(state.mbFloodPct)}%)`;
      case 'rinse_3':
        return isAr
          ? `اسحب الماء المقطر للشطف النهائي اللطيف (${Math.round(state.rinse3Pct)}%)`
          : `Drag Distilled Water for the final gentle rinse (${Math.round(state.rinse3Pct)}%)`;
      case 'complete':
        return isAr
          ? 'اكتمل تلوين تسيل–نيلسن بنجاح! انتقل الآن للفحص بالعدسة الزيتية 100×'
          : 'Ziehl-Neelsen staining complete! Proceed to 100× Oil-Immersion Microscopy';
    }
  })();

  const renderBottle = (
    tool: Exclude<Scene2Tool, null | 'torch'>,
    pos: { x: number; y: number },
    config: {
      bodyFill: string;
      bodyStroke: string;
      capFill: string;
      liquidFill: string;
      code: string;
      label: string;
      sub: string;
      recommended: boolean;
      testId: string;
    }
  ) => {
    const isDragged = dragging === tool;
    const drawX = isDragged && dragPos ? dragPos.x : pos.x;
    const drawY = isDragged && dragPos ? dragPos.y : pos.y;
    const tilt = isDragged && isOverSlidePourZone(dragPos) ? -44 : isDragged ? -16 : 0;

    return (
      <g
        key={tool}
        data-testid={config.testId}
        transform={`translate(${drawX}, ${drawY})`}
        className="cursor-grab active:cursor-grabbing"
        onPointerDown={(e) => startDrag(tool, e)}
      >
        {/* Generous touch target */}
        <rect x={-52} y={-44} width={104} height={96} fill="transparent" />

        {/* Subtle active stage halo */}
        {config.recommended && !isDragged && (
          <rect
            x={-48}
            y={-40}
            width={96}
            height={88}
            rx={14}
            fill="#0284c7"
            fillOpacity={0.08}
            stroke="#0284c7"
            strokeWidth={1.8}
            strokeDasharray="5 3"
          />
        )}

        <g transform={`rotate(${tilt})`}>
          {/* Bottle neck & nozzle */}
          {tool === 'water' ? (
            <path
              d="M -6 -32 L 6 -32 L 6 -22 L 22 -36 L 26 -32 L 8 -14 L -8 -14 Z"
              fill="#e0f2fe"
              stroke="#0284c7"
              strokeWidth={1.6}
            />
          ) : (
            <>
              <rect
                x={-8}
                y={-34}
                width={16}
                height={14}
                rx={3}
                fill={config.capFill}
                stroke="#1e293b"
                strokeWidth={1.4}
              />
              <polygon points="-4,-34 4,-34 1,-44 -1,-44" fill="#f8fafc" stroke="#475569" strokeWidth={1.2} />
            </>
          )}

          {/* Bottle body */}
          <rect
            x={-22}
            y={-20}
            width={44}
            height={46}
            rx={8}
            fill={config.bodyFill}
            stroke={config.bodyStroke}
            strokeWidth={1.8}
          />
          {/* Liquid level */}
          <rect
            x={-18}
            y={-4}
            width={36}
            height={26}
            rx={5}
            fill={config.liquidFill}
            opacity={0.88}
          />
          {/* Crisp code label */}
          <rect x={-20} y={-14} width={40} height={18} rx={3} fill="#ffffff" fillOpacity={0.96} />
          <text
            x={0}
            y={-1}
            textAnchor="middle"
            fontSize={9.5}
            fontWeight={900}
            fill="#0f172a"
            direction="ltr"
            unicodeBidi="isolate"
          >
            {config.code}
          </text>
        </g>

        {!isDragged && (
          <>
            <text
              x={0}
              y={42}
              textAnchor="middle"
              fontSize={isPortrait ? 13 : 14}
              fontWeight={800}
              fill="#0f172a"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {config.label}
            </text>
            <text
              x={0}
              y={58}
              textAnchor="middle"
              fontSize={12}
              fontWeight={600}
              fill={config.recommended ? '#0369a1' : '#64748b'}
              direction="ltr"
              unicodeBidi="isolate"
            >
              {config.sub}
            </text>
          </>
        )}
      </g>
    );
  };

  const torchPos = layout.tools.torch;
  const torchDragged = dragging === 'torch';
  const torchX = torchDragged && dragPos ? dragPos.x : torchPos.x;
  const torchY = torchDragged && dragPos ? dragPos.y : torchPos.y;
  const torchRecommended = state.stainStage === 'steam_slide';

  return (
    <div className="flex flex-col flex-1 min-h-0 gap-2">
      {/* Top guidance strip */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 shadow-xs shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              state.stainBoiledDry
                ? 'bg-rose-600 animate-ping'
                : scene2Complete
                ? 'bg-emerald-500'
                : 'bg-sky-500 animate-pulse'
            }`}
          />
          <p className="text-xs sm:text-sm font-semibold text-slate-800 truncate">
            {stageInstruction}
          </p>
        </div>
        {scene2Complete && (
          <button
            type="button"
            data-testid="zn-next-scene3"
            onClick={onAdvanceToScene3}
            className="shrink-0 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
          >
            {isAr ? 'الفحص المجهري 100× ←' : 'Next: 100× Microscopy →'}
          </button>
        )}
      </div>

      {/* Main tactile SVG workspace */}
      <div className="flex-1 min-h-0 relative rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden shadow-inner">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vbW} ${vbH}`}
          preserveAspectRatio="xMidYMid meet"
          direction="ltr"
          className="w-full h-full touch-none select-none"
          data-testid="zn-scene2-svg"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onLostPointerCapture={() => handlePointerUp()}
        >
          <defs>
            <linearGradient id="znBench2Bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
            <linearGradient id="znGlassGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
              <stop offset="100%" stopColor="#e0f2fe" stopOpacity="0.88" />
            </linearGradient>
            <radialGradient id="znCarbolGrad" cx="45%" cy="40%" r="65%">
              <stop offset="0%" stopColor="#ec4899" />
              <stop offset="65%" stopColor="#be185d" />
              <stop offset="100%" stopColor="#881337" />
            </radialGradient>
            <radialGradient id="znMethyleneGrad" cx="45%" cy="40%" r="65%">
              <stop offset="0%" stopColor="#3b82f6" />
              <stop offset="65%" stopColor="#1d4ed8" />
              <stop offset="100%" stopColor="#1e3a8a" />
            </radialGradient>
            <linearGradient id="znSinkGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f1f5f9" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
          </defs>

          <rect x={0} y={0} width={vbW} height={vbH} fill="url(#znBench2Bg)" />

          {/* Top Zone Card */}
          <rect
            x={14}
            y={10}
            width={vbW - 28}
            height={layout.trayTop - 18}
            rx={16}
            fill="#ffffff"
            stroke="#cbd5e1"
            strokeWidth={1.5}
          />
          <text
            x={vbW / 2}
            y={34}
            textAnchor="middle"
            fontSize={isPortrait ? 15 : 16}
            fontWeight={800}
            fill="#0f172a"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
          >
            {isAr ? 'جسر التلوين الساخن فوق حوض الغسيل' : 'Hot Staining Bridge & Ceramic Sink'}
          </text>

          {/* Ceramic Staining Sink Basin */}
          <rect
            x={layout.sink.x}
            y={layout.sink.y}
            width={layout.sink.w}
            height={layout.sink.h}
            rx={18}
            fill="url(#znSinkGrad)"
            stroke="#94a3b8"
            strokeWidth={2}
          />
          {/* Inner sink recess */}
          <rect
            x={layout.sink.x + 14}
            y={layout.sink.y + 14}
            width={layout.sink.w - 28}
            height={layout.sink.h - 28}
            rx={12}
            fill="#e2e8f0"
            stroke="#cbd5e1"
            strokeWidth={1.4}
          />
          {/* Sink drain strainer */}
          <circle
            cx={layout.sink.x + layout.sink.w - 48}
            cy={layout.sink.y + layout.sink.h - 40}
            r={16}
            fill="#94a3b8"
            stroke="#475569"
            strokeWidth={1.6}
          />
          <circle
            cx={layout.sink.x + layout.sink.w - 48}
            cy={layout.sink.y + layout.sink.h - 40}
            r={8}
            fill="#334155"
          />

          {/* Subtle runoff tint inside sink */}
          {(activePour || state.rinse1Pct > 0 || state.decolorSec > 0) && (
            <ellipse
              cx={layout.slide.x + 12}
              cy={layout.slide.y + 52}
              rx={78}
              ry={20}
              fill={
                dragging === 'methylene' || state.stainStage === 'rinse_3'
                  ? '#3b82f6'
                  : dragging === 'water'
                  ? '#7dd3fc'
                  : '#ec4899'
              }
              opacity={activePour ? 0.32 : 0.14}
            />
          )}

          {/* Twin stainless steel staining bridge rods */}
          <rect
            x={layout.sink.x + 8}
            y={layout.slide.y - 24}
            width={layout.sink.w - 16}
            height={6}
            rx={3}
            fill="#94a3b8"
            stroke="#475569"
            strokeWidth={1}
          />
          <rect
            x={layout.sink.x + 8}
            y={layout.slide.y + 18}
            width={layout.sink.w - 16}
            height={6}
            rx={3}
            fill="#94a3b8"
            stroke="#475569"
            strokeWidth={1}
          />

          {/* Under-slide sweep guide when steaming */}
          {state.stainStage === 'steam_slide' && (
            <g>
              <rect
                x={layout.slide.x - 104}
                y={layout.slide.y + 38}
                width={208}
                height={32}
                rx={10}
                fill="#fef3c7"
                fillOpacity={0.65}
                stroke="#f59e0b"
                strokeWidth={1.5}
                strokeDasharray="6 4"
              />
              <text
                x={layout.slide.x}
                y={layout.slide.y + 59}
                textAnchor="middle"
                fontSize={13}
                fontWeight={800}
                fill="#92400e"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="isolate"
              >
                {isAr ? 'حرّك اللهب ذهاباً وإياباً هنا' : 'Sweep Flame Back & Forth Here'}
              </text>
            </g>
          )}

          {/* Glass Slide resting on the staining bridge */}
          <ZnSlideVisual
            x={layout.slide.x}
            y={layout.slide.y}
            width={layout.slide.w}
            height={layout.slide.h}
            sampleCode={specimen.sampleCode}
            smearProgressPct={100}
            fixPasses={3}
            stainStage={state.stainStage}
            cfFloodPct={state.cfFloodPct}
            slideTempC={state.slideTempC}
            stainBoiledDry={state.stainBoiledDry}
            rinse1Pct={state.rinse1Pct}
            decolorSec={state.decolorSec}
            rinse2Pct={state.rinse2Pct}
            mbFloodPct={state.mbFloodPct}
            rinse3Pct={state.rinse3Pct}
            highlightTarget={activePour || activeHeat}
          />

          {/* Animated liquid pour stream from active bottle onto slide */}
          {activePour && dragPos && (
            <g>
              <path
                d={`M ${dragPos.x - 24} ${dragPos.y - 6} Q ${layout.slide.x + 12} ${
                  (dragPos.y + layout.slide.y) / 2
                } ${layout.slide.x + 16} ${layout.slide.y - 4}`}
                fill="none"
                stroke={pourColor}
                strokeWidth={5.5}
                strokeLinecap="round"
                opacity={0.85}
              />
              <circle
                cx={layout.slide.x + 16}
                cy={layout.slide.y - 2}
                r={7}
                fill={pourColor}
                opacity={0.55}
              />
            </g>
          )}

          {/* Live Temperature / Steam Gauge & Stage Telemetry Card */}
          <g transform={`translate(${layout.gauge.x}, ${layout.gauge.y})`}>
            <rect
              x={0}
              y={0}
              width={layout.gauge.w}
              height={layout.gauge.h}
              rx={12}
              fill="#f8fafc"
              stroke={state.stainBoiledDry ? '#ef4444' : '#cbd5e1'}
              strokeWidth={1.5}
            />

            {isPortrait ? (
              <>
                {/* Compact horizontal gauge bar for Portrait */}
                <text
                  x={10}
                  y={18}
                  textAnchor="start"
                  fontSize={12}
                  fontWeight={800}
                  fill="#0f172a"
                  direction="ltr"
                  unicodeBidi="isolate"
                >
                  {`${Math.round(state.slideTempC)} °C`}
                </text>
                <text
                  x={layout.gauge.w / 2}
                  y={18}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={800}
                  fill={state.stainStage === 'decolorize' ? '#0369a1' : '#059669'}
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {state.stainStage === 'decolorize'
                    ? isAr
                      ? `حمض-كحول: ${Math.round(state.decolorSec)} ث (${ZN_DECOLOR_MIN_SEC}–${ZN_DECOLOR_MAX_SEC} ث)`
                      : `Acid-Alc: ${Math.round(state.decolorSec)}s (${ZN_DECOLOR_MIN_SEC}–${ZN_DECOLOR_MAX_SEC}s)`
                    : isAr
                      ? `التبخير: ${Math.round(state.steamProgressPct)}% (${ZN_STEAM_MIN_C}–${ZN_STEAM_MAX_C}°C)`
                      : `Steam: ${Math.round(state.steamProgressPct)}% (${ZN_STEAM_MIN_C}–${ZN_STEAM_MAX_C}°C)`}
                </text>
                <text
                  x={layout.gauge.w - 10}
                  y={18}
                  textAnchor="end"
                  fontSize={11}
                  fontWeight={800}
                  fill={state.slideTempC >= 80 ? '#dc2626' : '#64748b'}
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {state.slideTempC >= 80
                    ? isAr
                      ? 'غليان!'
                      : 'BOIL!'
                    : isAr
                      ? 'أقصى 90°C'
                      : '90°C MAX'}
                </text>

                {/* Bar track */}
                <rect x={12} y={28} width={layout.gauge.w - 24} height={14} rx={7} fill="#e2e8f0" />
                {/* Optimal 60-70°C green band (50%..62.5% of 20..100°C) */}
                <rect
                  x={12 + (layout.gauge.w - 24) * 0.48}
                  y={28}
                  width={(layout.gauge.w - 24) * 0.18}
                  height={14}
                  fill="#bbf7d0"
                />
                {/* Boil red danger band (>=85°C) */}
                <rect
                  x={12 + (layout.gauge.w - 24) * 0.84}
                  y={28}
                  width={(layout.gauge.w - 24) * 0.16}
                  height={14}
                  rx={4}
                  fill="#fecaca"
                />
                {/* Current fill */}
                <rect
                  x={12}
                  y={30}
                  width={Math.max(8, ((layout.gauge.w - 24) * tempPct) / 100)}
                  height={10}
                  rx={5}
                  fill={tempTone}
                />
              </>
            ) : (
              <>
                {/* Rich Desktop Telemetry Gauge Card */}
                <text
                  x={layout.gauge.w / 2}
                  y={26}
                  textAnchor="middle"
                  fontSize={14}
                  fontWeight={800}
                  fill="#0f172a"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {isAr ? 'مؤشر الحرارة والتبخير' : 'Steam & Timing Monitor'}
                </text>

                {/* Live Temp Big Readout */}
                <text
                  x={layout.gauge.w / 2}
                  y={60}
                  textAnchor="middle"
                  fontSize={24}
                  fontWeight={900}
                  fill={tempTone}
                  direction="ltr"
                  unicodeBidi="isolate"
                >
                  {`${Math.round(state.slideTempC)} °C`}
                </text>

                {/* Temperature Bar */}
                <rect x={18} y={72} width={layout.gauge.w - 36} height={16} rx={8} fill="#e2e8f0" />
                <rect
                  x={18 + (layout.gauge.w - 36) * 0.48}
                  y={72}
                  width={(layout.gauge.w - 36) * 0.18}
                  height={16}
                  fill="#bbf7d0"
                />
                <rect
                  x={18 + (layout.gauge.w - 36) * 0.84}
                  y={72}
                  width={(layout.gauge.w - 36) * 0.16}
                  height={16}
                  rx={5}
                  fill="#fecaca"
                />
                <rect
                  x={18}
                  y={74}
                  width={Math.max(10, ((layout.gauge.w - 36) * tempPct) / 100)}
                  height={12}
                  rx={6}
                  fill={tempTone}
                />
                <text
                  x={layout.gauge.w / 2}
                  y={104}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={700}
                  fill="#047857"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {isAr
                    ? `التبخير المثالي: ${ZN_STEAM_MIN_C}–${ZN_STEAM_MAX_C} °C | غليان ≥ 90 °C`
                    : `Optimal Steam: ${ZN_STEAM_MIN_C}–${ZN_STEAM_MAX_C} °C | Boil ≥ 90 °C`}
                </text>

                {/* Steaming Progress (5 min accelerated) */}
                <text
                  x={layout.gauge.w / 2}
                  y={130}
                  textAnchor="middle"
                  fontSize={13}
                  fontWeight={800}
                  fill="#334155"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {isAr
                    ? `تبخير 5 دقائق: ${Math.round(state.steamProgressPct)}%`
                    : `5-Min Steaming: ${Math.round(state.steamProgressPct)}%`}
                </text>
                <rect x={18} y={138} width={layout.gauge.w - 36} height={10} rx={5} fill="#e2e8f0" />
                <rect
                  x={18}
                  y={138}
                  width={((layout.gauge.w - 36) * state.steamProgressPct) / 100}
                  height={10}
                  rx={5}
                  fill="#059669"
                />

                {/* Acid-Alcohol Timer (15–30 s optimal window) */}
                <text
                  x={layout.gauge.w / 2}
                  y={170}
                  textAnchor="middle"
                  fontSize={13}
                  fontWeight={800}
                  fill={
                    state.decolorStatus === 'over'
                      ? '#dc2626'
                      : state.decolorStatus === 'optimal'
                      ? '#059669'
                      : '#0369a1'
                  }
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {isAr
                    ? `حمض-كحول 3%: ${Math.round(state.decolorSec)} ث (15–30 ث)`
                    : `3% Acid-Alcohol: ${Math.round(state.decolorSec)} s (15–30 s)`}
                </text>
              </>
            )}
          </g>

          {/* Bottom Reagents & Tools Tray */}
          <rect
            x={14}
            y={layout.trayTop}
            width={vbW - 28}
            height={vbH - layout.trayTop - 10}
            rx={16}
            fill="#ffffff"
            stroke="#cbd5e1"
            strokeWidth={1.6}
          />
          <text
            x={vbW / 2}
            y={layout.trayTop + 22}
            textAnchor="middle"
            fontSize={14}
            fontWeight={800}
            fill="#475569"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
          >
            {isAr ? 'صينية الصبغات واللهب اليدوي' : 'Staining Reagents & Handheld Flame Tray'}
          </text>

          {/* 4 Draggable Reagent Bottles */}
          {renderBottle('carbol', layout.tools.carbol, {
            bodyFill: '#fdf2f8',
            bodyStroke: '#9d174d',
            capFill: '#be185d',
            liquidFill: '#be185d',
            code: 'CF 1%',
            label: isAr ? 'كاربول فوكسين' : 'Carbol Fuchsin',
            sub: '1% Primary',
            recommended: state.stainStage === 'flood_cf',
            testId: 'zn-bottle-carbol',
          })}

          {renderBottle('water', layout.tools.water, {
            bodyFill: '#f0f9ff',
            bodyStroke: '#0284c7',
            capFill: '#0284c7',
            liquidFill: '#7dd3fc',
            code: 'dH2O',
            label: isAr ? 'ماء مقطر' : 'Distilled Water',
            sub: isAr ? 'شطف لطيف' : 'Wash Bottle',
            recommended:
              state.stainStage === 'rinse_1' ||
              state.stainStage === 'rinse_2' ||
              state.stainStage === 'rinse_3' ||
              (state.stainStage === 'decolorize' && state.decolorSec >= ZN_DECOLOR_MIN_SEC),
            testId: 'zn-bottle-water',
          })}

          {renderBottle('acid', layout.tools.acid, {
            bodyFill: '#fefce8',
            bodyStroke: '#b45309',
            capFill: '#d97706',
            liquidFill: '#e2e8f0',
            code: '3% HCl',
            label: isAr ? 'حمض–كحول 3%' : '3% Acid-Alcohol',
            sub: '15–30 s',
            recommended: state.stainStage === 'decolorize' && state.decolorSec < ZN_DECOLOR_MIN_SEC,
            testId: 'zn-bottle-acid',
          })}

          {renderBottle('methylene', layout.tools.methylene, {
            bodyFill: '#eff6ff',
            bodyStroke: '#1e40af',
            capFill: '#1d4ed8',
            liquidFill: '#1d4ed8',
            code: 'MB 0.3%',
            label: isAr ? 'أزرق الميثيلين' : 'Methylene Blue',
            sub: '0.3% (1 min)',
            recommended: state.stainStage === 'counterstain',
            testId: 'zn-bottle-methylene',
          })}

          {/* Draggable Handheld Alcohol Flame Swab / Torch */}
          <g
            data-testid="zn-handheld-torch"
            transform={`translate(${torchX}, ${torchY})`}
            className="cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => startDrag('torch', e)}
          >
            <rect x={-52} y={-44} width={104} height={96} fill="transparent" />

            {torchRecommended && !torchDragged && (
              <rect
                x={-48}
                y={-40}
                width={96}
                height={88}
                rx={14}
                fill="#f59e0b"
                fillOpacity={0.12}
                stroke="#d97706"
                strokeWidth={1.8}
                strokeDasharray="5 3"
              />
            )}

            {/* Torch Flame */}
            <path
              d="M -10 -22 Q -13 -42 0 -54 Q 13 -42 10 -22 Z"
              fill="#f97316"
            />
            <path
              d="M -5 -22 Q -6 -34 0 -42 Q 6 -34 5 -22 Z"
              fill="#fef08a"
            />
            {/* Brass wick collar */}
            <rect
              x={-8}
              y={-24}
              width={16}
              height={10}
              rx={3}
              fill="#b45309"
              stroke="#78350f"
              strokeWidth={1.4}
            />
            {/* Lamp reservoir handle */}
            <path
              d="M -20 -14 L 20 -14 L 24 18 Q 0 26 -24 18 Z"
              fill="#d97706"
              stroke="#78350f"
              strokeWidth={1.8}
            />
            <rect x={-12} y={-6} width={24} height={12} rx={4} fill="#fef3c7" opacity={0.55} />

            {!torchDragged && (
              <>
                <text
                  x={0}
                  y={42}
                  textAnchor="middle"
                  fontSize={isPortrait ? 13 : 14}
                  fontWeight={800}
                  fill="#0f172a"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {isAr ? 'لهب التسخين اليدوي' : 'Handheld Flame'}
                </text>
                <text
                  x={0}
                  y={58}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={600}
                  fill={torchRecommended ? '#b45309' : '#64748b'}
                  direction="ltr"
                  unicodeBidi="isolate"
                >
                  60–70 °C
                </text>
              </>
            )}
          </g>
        </svg>
      </div>
    </div>
  );
};

import React, { useMemo, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { CheckCircle2, Eye, Focus, Move } from 'lucide-react';
import { Language } from '../../types/lab';
import {
  ZN_SPECIMENS,
  ZN_WHO_GRADES,
  ZnAfbResult,
  ZnState,
  ZnWhoGrade,
  computeZnBlurPx,
  generateZnOpticalField,
} from '../../engine/ziehlNeelsenEngine';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';
import { clientToSvgPoint } from '../../utils/kineticPointer';
import { ZnSlideVisual } from './ZnSlideVisual';
import { BilingualMessage } from '../../utils/bilingualToast';

interface ZnScene3MicroscopyProps {
  lang: Language;
  state: ZnState;
  onApplyOil: () => void;
  onMountSlide: () => void;
  onAdjustFocus: (nextFocus: number) => void;
  onPanField: (nextX: number, nextY: number) => void;
  onSelectVerdict: (result: ZnAfbResult | null, grade: ZnWhoGrade | null) => void;
  onSubmitVerdict: () => void;
  onToast: (msg: BilingualMessage, tone?: 'info' | 'success' | 'warning') => void;
}

type PrepDragTarget = 'oil' | 'slide' | null;

export const ZnScene3Microscopy: React.FC<ZnScene3MicroscopyProps> = ({
  lang,
  state,
  onApplyOil,
  onMountSlide,
  onAdjustFocus,
  onPanField,
  onSelectVerdict,
  onSubmitVerdict,
  onToast,
}) => {
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();
  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : 840;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : 420;

  const prepSvgRef = useRef<SVGSVGElement | null>(null);
  const [prepDrag, setPrepDrag] = useState<PrepDragTarget>(null);
  const [prepDragPos, setPrepDragPos] = useState<{ x: number; y: number } | null>(null);

  // Microscopy optical pan & fine focus wheel refs
  const panStartRef = useRef<{ clientX: number; clientY: number; panX: number; panY: number } | null>(
    null
  );
  const focusStartRef = useRef<{ clientY: number; startFocus: number } | null>(null);

  const specimen = ZN_SPECIMENS[state.specimenId];
  const opticalField = useMemo(
    () => generateZnOpticalField(state.specimenId),
    [state.specimenId]
  );

  const blurPx = computeZnBlurPx(state.focusValue, state.optimalFocus);
  const isFocused = blurPx === 0;

  // -------------------------------------------------------------------------
  // Sub-Phase 3A: Oil Drop Application & Dragging Slide onto 100x Stage
  // -------------------------------------------------------------------------
  if (!state.slideMounted) {
    const layout = isPortrait
      ? {
          stage: { x: 210, y: 158, w: 268, h: 120 },
          trayTop: 316,
          slideRest: { x: 146, y: 424, w: 204, h: 66 },
          oilRest: { x: 332, y: 424 },
        }
      : {
          stage: { x: 420, y: 138, w: 300, h: 118 },
          trayTop: 268,
          slideRest: { x: 280, y: 344, w: 216, h: 68 },
          oilRest: { x: 604, y: 344 },
        };

    const toSvg = (e: React.PointerEvent<SVGSVGElement | SVGGElement>) => {
      const svg = prepSvgRef.current;
      if (!svg) return { x: 0, y: 0 };
      return clientToSvgPoint(svg, e.clientX, e.clientY, e.pointerType, vbW, vbH);
    };

    const startPrepDrag = (target: PrepDragTarget, e: React.PointerEvent<SVGGElement>) => {
      e.stopPropagation();
      if (target === 'slide' && !state.oilApplied) {
        onToast(
          { ar: 'ضع قطرة واحدة من زيت الغمر على الشريحة أولاً قبل تثبيتها تحت عدسة 100×.', en: 'Apply 1 drop of Immersion Oil onto the smear first before mounting under 100×.' },
          'warning'
        );
        return;
      }
      safeSetPointerCapture(prepSvgRef.current, e.pointerId);
      const pt = toSvg(e);
      setPrepDrag(target);
      setPrepDragPos(pt);
    };

    const handlePrepMove = (e: React.PointerEvent<SVGSVGElement>) => {
      if (!prepDrag) return;
      const pt = toSvg(e);
      setPrepDragPos(pt);

      if (prepDrag === 'oil' && !state.oilApplied) {
        const dist = Math.hypot(pt.x - (layout.slideRest.x + 14), pt.y - (layout.slideRest.y - 24));
        if (dist < 64) {
          onApplyOil();
        }
      }
    };

    const handlePrepCancel = (e?: React.PointerEvent<SVGSVGElement>) => {
      if (e) {
        safeReleasePointerCapture(prepSvgRef.current, e.pointerId);
      }
      setPrepDrag(null);
      setPrepDragPos(null);
    };

    const handlePrepUp = (e: React.PointerEvent<SVGSVGElement>) => {
      if (!prepDrag) return;
      const pt = toSvg(e);
      safeReleasePointerCapture(prepSvgRef.current, e.pointerId);

      if (prepDrag === 'slide') {
        const overStage =
          Math.abs(pt.x - layout.stage.x) < layout.stage.w * 0.55 &&
          Math.abs(pt.y - layout.stage.y) < layout.stage.h * 0.72;
        if (overStage) {
          onMountSlide();
        }
      }
      setPrepDrag(null);
      setPrepDragPos(null);
    };

    const activeOilPos = prepDrag === 'oil' && prepDragPos ? prepDragPos : layout.oilRest;
    const activeSlidePos = prepDrag === 'slide' && prepDragPos ? prepDragPos : layout.slideRest;

    const prepHint = !state.oilApplied
      ? isAr
        ? 'اسحب قطّارة زيت الغمر فوق المسحة الملوّنة لوضع قطرة واحدة'
        : 'Drag the Immersion Oil Dropper over the stained smear to apply 1 drop'
      : isAr
      ? 'اسحب الشريحة المزيّتة وضعها على منضدة المجهر أسفل العدسة الزيتية 100×'
      : 'Drag the oiled slide onto the Microscope Stage under the 100× objective';

    return (
      <div className="flex flex-col flex-1 min-h-0 gap-2">
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 shadow-xs shrink-0">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-500 animate-pulse shrink-0" />
          <p className="text-xs sm:text-sm font-semibold text-slate-800 truncate">{prepHint}</p>
        </div>

        <div className="flex-1 min-h-0 relative rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden shadow-inner">
          <svg
            ref={prepSvgRef}
            viewBox={`0 0 ${vbW} ${vbH}`}
            preserveAspectRatio="xMidYMid meet"
            direction="ltr"
            className="w-full h-full touch-none select-none"
            data-testid="zn-scene3-prep-svg"
            onPointerMove={handlePrepMove}
            onPointerUp={handlePrepUp}
            onPointerCancel={handlePrepCancel}
            onLostPointerCapture={() => handlePrepCancel()}
          >
            <defs>
              <linearGradient id="znGlassGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
                <stop offset="100%" stopColor="#e0f2fe" stopOpacity="0.88" />
              </linearGradient>
              <radialGradient id="znCarbolGrad" cx="45%" cy="40%" r="65%">
                <stop offset="0%" stopColor="#ec4899" />
                <stop offset="100%" stopColor="#881337" />
              </radialGradient>
              <radialGradient id="znMethyleneGrad" cx="45%" cy="40%" r="65%">
                <stop offset="0%" stopColor="#3b82f6" />
                <stop offset="100%" stopColor="#1e3a8a" />
              </radialGradient>
            </defs>

            <rect x={0} y={0} width={vbW} height={vbH} fill="#f1f5f9" />

            {/* Top Zone: Microscope Stage */}
            <rect
              x={14}
              y={12}
              width={vbW - 28}
              height={layout.trayTop - 22}
              rx={16}
              fill="#ffffff"
              stroke="#cbd5e1"
              strokeWidth={1.5}
            />
            <text
              x={vbW / 2}
              y={38}
              textAnchor="middle"
              fontSize={16}
              fontWeight={800}
              fill="#0f172a"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {isAr ? 'منضدة المجهر الضوئي — العدسة الزيتية 100×' : 'Optical Microscope Stage — 100× Oil Objective'}
            </text>

            {/* Microscope mechanical stage */}
            <g data-testid="zn-microscope-stage" transform={`translate(${layout.stage.x}, ${layout.stage.y})`}>
              {/* Stage deck */}
              <rect
                x={-layout.stage.w / 2}
                y={-layout.stage.h / 2 + 12}
                width={layout.stage.w}
                height={layout.stage.h - 14}
                rx={12}
                fill="#1e293b"
                stroke={state.oilApplied ? '#0284c7' : '#475569'}
                strokeWidth={state.oilApplied ? 2.6 : 1.8}
              />
              {/* Bright condenser light aperture */}
              <circle cx={0} cy={12} r={24} fill="#fef9c3" stroke="#94a3b8" strokeWidth={2} />
              <circle cx={0} cy={12} r={14} fill="#ffffff" opacity={0.9} />

              {/* Slide target outline on stage */}
              <rect
                x={-110}
                y={-22}
                width={220}
                height={68}
                rx={6}
                fill="none"
                stroke={state.oilApplied ? '#38bdf8' : '#64748b'}
                strokeWidth={2}
                strokeDasharray="7 5"
              />

              {/* Stage clips */}
              <path d="M -92 -28 L -78 -28 L -78 -8 L -86 -4" fill="none" stroke="#cbd5e1" strokeWidth={3.5} strokeLinecap="round" />
              <path d="M 92 -28 L 78 -28 L 78 -8 L 86 -4" fill="none" stroke="#cbd5e1" strokeWidth={3.5} strokeLinecap="round" />

              {/* 100x Silver Oil-Immersion Objective Lens poised above */}
              <g transform="translate(0, -68)">
                <rect x={-22} y={-20} width={44} height={38} rx={5} fill="#cbd5e1" stroke="#475569" strokeWidth={1.6} />
                {/* White/black 100x ring bands */}
                <rect x={-22} y={4} width={44} height={6} fill="#ffffff" />
                <rect x={-22} y={10} width={44} height={5} fill="#0f172a" />
                <polygon points="-14,18 14,18 9,28 -9,28" fill="#94a3b8" stroke="#334155" strokeWidth={1.3} />
                <text
                  x={0}
                  y={-2}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={900}
                  fill="#0f172a"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {isAr ? '100× زيت' : '100× OIL'}
                </text>
              </g>

              <text
                x={0}
                y={layout.stage.h / 2 + 24}
                textAnchor="middle"
                fontSize={14}
                fontWeight={800}
                fill={state.oilApplied ? '#0369a1' : '#64748b'}
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="isolate"
              >
                {state.oilApplied
                  ? isAr
                    ? 'أفلت الشريحة هنا للفحص'
                    : 'Drop Oiled Slide Here'
                  : isAr
                  ? 'ضع زيت الغمر على الشريحة أولاً'
                  : 'Apply Immersion Oil First'}
              </text>
            </g>

            {/* Bottom Tray */}
            <rect
              x={14}
              y={layout.trayTop}
              width={vbW - 28}
              height={vbH - layout.trayTop - 12}
              rx={16}
              fill="#ffffff"
              stroke="#cbd5e1"
              strokeWidth={1.6}
            />
            <text
              x={vbW / 2}
              y={layout.trayTop + 24}
              textAnchor="middle"
              fontSize={14}
              fontWeight={800}
              fill="#475569"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {isAr ? 'الشريحة الملوّنة وزيت الغمر' : 'Stained Slide & Immersion Oil Tray'}
            </text>

            {/* Draggable Stained Slide */}
            <g
              data-testid="zn-stained-slide"
              className={state.oilApplied ? 'cursor-grab active:cursor-grabbing' : ''}
              onPointerDown={(e) => startPrepDrag('slide', e)}
            >
              <ZnSlideVisual
                x={activeSlidePos.x}
                y={activeSlidePos.y}
                width={layout.slideRest.w}
                height={layout.slideRest.h}
                sampleCode={specimen.sampleCode}
                smearProgressPct={100}
                fixPasses={3}
                stainStage="complete"
                oilApplied={state.oilApplied}
                highlightTarget={prepDrag === 'oil' && !state.oilApplied}
              />
              {prepDrag !== 'slide' && (
                <text
                  x={layout.slideRest.x}
                  y={layout.slideRest.y + layout.slideRest.h / 2 + 24}
                  textAnchor="middle"
                  fontSize={14}
                  fontWeight={800}
                  fill="#0f172a"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {state.oilApplied
                    ? isAr
                      ? 'اسحب الشريحة إلى المنضدة'
                      : 'Drag Slide to Stage'
                    : isAr
                    ? 'الشريحة الملوّنة'
                    : 'Stained Slide'}
                </text>
              )}
            </g>

            {/* Draggable Immersion Oil Dropper Bottle */}
            <g
              data-testid="zn-oil-dropper"
              transform={`translate(${activeOilPos.x}, ${activeOilPos.y})`}
              className="cursor-grab active:cursor-grabbing"
              onPointerDown={(e) => startPrepDrag('oil', e)}
            >
              <rect x={-52} y={-48} width={104} height={106} fill="transparent" />
              {!state.oilApplied && prepDrag !== 'oil' && (
                <rect
                  x={-48}
                  y={-46}
                  width={96}
                  height={98}
                  rx={14}
                  fill="#eab308"
                  fillOpacity={0.12}
                  stroke="#ca8a04"
                  strokeWidth={1.8}
                  strokeDasharray="5 3"
                />
              )}
              <g transform={prepDrag === 'oil' ? 'rotate(-36)' : undefined}>
                {/* Dropper bulb */}
                <rect x={-8} y={-40} width={16} height={16} rx={7} fill="#334155" />
                <rect x={-12} y={-26} width={24} height={9} rx={3} fill="#475569" />
                {/* Amber oil bottle */}
                <rect
                  x={-22}
                  y={-18}
                  width={44}
                  height={48}
                  rx={8}
                  fill="#fefce8"
                  stroke="#ca8a04"
                  strokeWidth={1.8}
                />
                <rect x={-18} y={-2} width={36} height={28} rx={5} fill="#fde047" opacity={0.85} />
                <rect x={-18} y={-12} width={36} height={18} rx={3} fill="#ffffff" />
                <text
                  x={0}
                  y={1}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={900}
                  fill="#854d0e"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {isAr ? 'زيت' : 'OIL'}
                </text>
              </g>
              {prepDrag !== 'oil' && (
                <>
                  <text
                    x={0}
                    y={48}
                    textAnchor="middle"
                    fontSize={14}
                    fontWeight={800}
                    fill="#0f172a"
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="isolate"
                  >
                    {isAr ? 'زيت الغمر' : 'Immersion Oil'}
                  </text>
                  <text
                    x={0}
                    y={64}
                    textAnchor="middle"
                    fontSize={12}
                    fontWeight={600}
                    fill={state.oilApplied ? '#059669' : '#a16207'}
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="isolate"
                  >
                    {state.oilApplied
                      ? isAr
                        ? 'تم وضع القطرة ✓'
                        : '1 Drop Applied ✓'
                      : isAr
                      ? 'اسحبه فوق الشريحة'
                      : 'Drag over slide'}
                  </text>
                </>
              )}
            </g>
          </svg>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Sub-Phase 3B: Interactive 100x Oil-Immersion Optical Field + Fine Focus + WHO Verdict
  // -------------------------------------------------------------------------
  const handleFieldPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    panStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      panX: state.panX,
      panY: state.panY,
    };
  };

  const handleFieldPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!panStartRef.current) return;
    const dx = e.clientX - panStartRef.current.clientX;
    const dy = e.clientY - panStartRef.current.clientY;
    onPanField(panStartRef.current.panX + dx * 0.9, panStartRef.current.panY + dy * 0.9);
  };

  const handleFieldPointerUp = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(e.currentTarget, e.pointerId);
    }
    panStartRef.current = null;
  };

  const handleFocusPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    focusStartRef.current = {
      clientY: e.clientY,
      startFocus: state.focusValue,
    };
  };

  const handleFocusPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!focusStartRef.current) return;
    const dy = focusStartRef.current.clientY - e.clientY; // drag UP increases focus
    onAdjustFocus(focusStartRef.current.startFocus + dy * 0.45);
  };

  const handleFocusPointerUp = (e?: React.PointerEvent<HTMLDivElement>) => {
    if (e) {
      safeReleasePointerCapture(e.currentTarget, e.pointerId);
    }
    focusStartRef.current = null;
  };

  const canSubmit = state.selectedResult !== null && state.selectedGrade !== null;

  return (
    <div className="flex flex-col lg:grid lg:grid-cols-[1.15fr_0.85fr] flex-1 min-h-0 gap-3 overflow-hidden">
      {/* Optical 100x Field + Tactile Fine Focus Wheel */}
      <div className="flex flex-col rounded-2xl border border-slate-200 bg-slate-900 p-2.5 sm:p-3 shadow-sm shrink-0 lg:shrink lg:min-h-0">
        {/* Top Optical Header Bar */}
        <div className="flex items-center justify-between gap-2 mb-2 text-white">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/40 text-sky-200 text-xs font-extrabold tracking-wide">
              100× OIL
            </span>
            <span className="text-xs font-semibold text-slate-200 truncate">
              {isFocused
                ? isAr
                  ? 'تركيز حاد — اسحب الحقل للمسح'
                  : 'Crisp Focus — Drag to Pan Fields'
                : isAr
                ? 'اسحب عجلة الضابط الدقيق للتوضيح'
                : 'Drag Fine Focus Wheel vertically'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-xs font-bold text-emerald-300 shrink-0">
            <Eye className="w-3.5 h-3.5" />
            <span>{state.visitedFields.length}/5</span>
          </div>
        </div>

        {/* Circular Optical Viewport + Right Vertical Fine Focus Wheel */}
        <div className="flex items-center justify-center gap-3 flex-1 min-h-0">
          {/* Pannable 100x Circular Eyepiece */}
          <div className="relative aspect-square w-[235px] sm:w-[300px] lg:w-full lg:max-w-[380px] max-h-[260px] sm:max-h-[340px] lg:max-h-[380px] rounded-full overflow-hidden border-4 border-slate-700 shadow-2xl bg-slate-950">
            <svg
              viewBox="-150 -150 300 300"
              direction="ltr"
              className="w-full h-full touch-none select-none cursor-grab active:cursor-grabbing"
              data-testid="zn-optical-field"
              onPointerDown={handleFieldPointerDown}
              onPointerMove={handleFieldPointerMove}
              onPointerUp={handleFieldPointerUp}
              onPointerCancel={handleFieldPointerUp}
              onLostPointerCapture={() => handleFieldPointerUp()}
            >
              <defs>
                <radialGradient id="znCondenserGlow" cx="50%" cy="50%" r="55%">
                  <stop offset="0%" stopColor="#f0f9ff" />
                  <stop offset="72%" stopColor="#dbeafe" />
                  <stop offset="100%" stopColor="#93c5fd" />
                </radialGradient>
                <filter id="znOpticalBlur" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation={blurPx} />
                </filter>
                <clipPath id="znOcularClip">
                  <circle cx={0} cy={0} r={146} />
                </clipPath>
              </defs>

              {/* Illuminated condenser background */}
              <circle cx={0} cy={0} r={148} fill="url(#znCondenserGlow)" />

              {/* Pannable & Focusable Specimen Layer */}
              <g clipPath="url(#znOcularClip)">
                <g
                  transform={`translate(${state.panX}, ${state.panY})`}
                  filter={blurPx > 0 ? 'url(#znOpticalBlur)' : undefined}
                >
                  {/* Blue Background Cells (Epithelial, Leukocytes, Non-Acid-Fast Flora) */}
                  {opticalField.backgroundCells.map((cell) => {
                    if (cell.kind === 'epithelial') {
                      return (
                        <g
                          key={cell.id}
                          transform={`translate(${cell.x}, ${cell.y}) rotate(${cell.angleDeg})`}
                          opacity={cell.opacity}
                        >
                          <path
                            d={`M ${-cell.r} 0 Q ${-cell.r * 0.6} ${-cell.r * 0.85} ${cell.r * 0.25} ${
                              -cell.r * 0.72
                            } Q ${cell.r * 0.95} ${-cell.r * 0.2} ${cell.r * 0.7} ${cell.r * 0.68} Q ${
                              -cell.r * 0.15
                            } ${cell.r * 0.9} ${-cell.r} 0 Z`}
                            fill="#60a5fa"
                            stroke="#2563eb"
                            strokeWidth={1}
                          />
                          <ellipse cx={-2} cy={1} rx={cell.r * 0.24} ry={cell.r * 0.19} fill="#1e3a8a" />
                        </g>
                      );
                    }
                    if (cell.kind === 'leukocyte') {
                      return (
                        <g
                          key={cell.id}
                          transform={`translate(${cell.x}, ${cell.y}) rotate(${cell.angleDeg})`}
                          opacity={cell.opacity}
                        >
                          <circle cx={0} cy={0} r={cell.r} fill="#93c5fd" stroke="#3b82f6" strokeWidth={0.9} />
                          {/* Multi-lobed neutrophil nucleus */}
                          <circle cx={-3} cy={-2} r={cell.r * 0.34} fill="#1d4ed8" />
                          <circle cx={3} cy={-1} r={cell.r * 0.32} fill="#1e40af" />
                          <circle cx={0} cy={3.5} r={cell.r * 0.3} fill="#1e3a8a" />
                        </g>
                      );
                    }
                    if (cell.kind === 'nonAfbRod') {
                      return (
                        <rect
                          key={cell.id}
                          x={cell.x - 4}
                          y={cell.y - 1.3}
                          width={8}
                          height={2.6}
                          rx={1.3}
                          fill="#1d4ed8"
                          opacity={cell.opacity}
                          transform={`rotate(${cell.angleDeg}, ${cell.x}, ${cell.y})`}
                        />
                      );
                    }
                    return (
                      <circle
                        key={cell.id}
                        cx={cell.x}
                        cy={cell.y}
                        r={cell.r * 0.75}
                        fill="#1e40af"
                        opacity={cell.opacity}
                      />
                    );
                  })}

                  {/* Acid-Fast Bacilli (AFB): Slender, Slightly Curved, Beaded Bright Magenta-Red Rods */}
                  {opticalField.bacilli.map((rod) => {
                    const half = rod.length / 2;
                    return (
                      <g
                        key={rod.id}
                        transform={`translate(${rod.x}, ${rod.y}) rotate(${rod.angleDeg})`}
                        opacity={rod.opacity}
                      >
                        {/* Subtle magenta glow for crisp clinical readability */}
                        <path
                          d={`M ${-half} 0 Q 0 ${rod.curvature} ${half} 0`}
                          fill="none"
                          stroke="#f43f5e"
                          strokeWidth={3.6}
                          strokeLinecap="round"
                          opacity={0.28}
                        />
                        {/* Slender slightly curved AFB rod body */}
                        <path
                          d={`M ${-half} 0 Q 0 ${rod.curvature} ${half} 0`}
                          fill="none"
                          stroke="#be185d"
                          strokeWidth={2.1}
                          strokeLinecap="round"
                        />
                        {/* Characteristic beaded internal granules */}
                        {Array.from({ length: rod.beads }).map((_, bi) => {
                          const t = (bi + 0.5) / rod.beads;
                          const bx = -half + t * rod.length;
                          const by = 2 * (1 - t) * t * rod.curvature;
                          return (
                            <circle
                              key={bi}
                              cx={bx}
                              cy={by}
                              r={1.15}
                              fill="#881337"
                            />
                          );
                        })}
                      </g>
                    );
                  })}
                </g>
              </g>

              {/* Subtle ocular reticle ticks */}
              <line x1={-14} y1={0} x2={-5} y2={0} stroke="#0f172a" strokeWidth={0.7} opacity={0.25} />
              <line x1={5} y1={0} x2={14} y2={0} stroke="#0f172a" strokeWidth={0.7} opacity={0.25} />
              <line x1={0} y1={-14} x2={0} y2={-5} stroke="#0f172a" strokeWidth={0.7} opacity={0.25} />
              <line x1={0} y1={5} x2={0} y2={14} stroke="#0f172a" strokeWidth={0.7} opacity={0.25} />

              {/* Eyepiece vignette ring */}
              <circle
                cx={0}
                cy={0}
                r={146}
                fill="none"
                stroke="#0f172a"
                strokeWidth={8}
                opacity={0.45}
              />
            </svg>

            {/* Pan cue chip */}
            <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-900/75 text-white text-[11px] font-bold">
              <Move className="w-3 h-3 text-sky-300" />
              <span>{isAr ? 'اسحب لتغيير الحقل' : 'Drag to Pan'}</span>
            </div>
          </div>

          {/* Vertical Tactile Fine Focus Wheel */}
          <div className="flex flex-col items-center gap-1.5 shrink-0">
            <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1">
              <Focus className="w-3.5 h-3.5 text-sky-400" />
              {isAr ? 'الضابط الدقيق' : 'Fine Focus'}
            </span>

            <div
              data-testid="zn-fine-focus-wheel"
              onPointerDown={handleFocusPointerDown}
              onPointerMove={handleFocusPointerMove}
              onPointerUp={handleFocusPointerUp}
              onPointerCancel={handleFocusPointerUp}
              onLostPointerCapture={() => handleFocusPointerUp()}
              className="relative w-14 h-[196px] sm:h-[240px] rounded-2xl bg-slate-800 border-2 border-slate-600 shadow-inner touch-none select-none cursor-ns-resize flex flex-col items-center justify-between py-2 overflow-hidden"
            >
              {/* Optimal Focus Green Zone Band */}
              <div
                className="absolute inset-x-1 bg-emerald-500/25 border-y border-emerald-400/60 pointer-events-none"
                style={{
                  bottom: `${Math.max(0, state.optimalFocus - 7)}%`,
                  height: '14%',
                }}
              />

              {/* Knurled Wheel Ridges moving visually with focusValue */}
              <div className="absolute inset-x-2 inset-y-2 flex flex-col justify-between pointer-events-none opacity-45">
                {Array.from({ length: 13 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-0.5 w-full rounded-full bg-slate-300"
                    style={{
                      transform: `translateY(${((state.focusValue % 10) - 5) * 0.8}px)`,
                    }}
                  />
                ))}
              </div>

              {/* Active Thumb Indicator Knob */}
              <div
                className={`absolute inset-x-1.5 h-7 rounded-lg border-2 shadow-md transition-colors pointer-events-none flex items-center justify-center text-[11px] font-black ${
                  isFocused
                    ? 'bg-emerald-500 border-emerald-200 text-white'
                    : 'bg-sky-500 border-sky-200 text-white'
                }`}
                style={{
                  bottom: `calc(${state.focusValue}% - 14px)`,
                }}
              >
                {state.focusValue}
              </div>
            </div>

            <span
              className={`text-[11px] font-extrabold px-2 py-0.5 rounded-md ${
                isFocused
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              }`}
            >
              {isFocused ? (isAr ? 'واضح ✓' : 'Sharp ✓') : isAr ? 'ضبابي' : 'Blurred'}
            </span>
          </div>
        </div>
      </div>

      {/* Scrollable Clinical Verdict & WHO / IUATLD Smear Grading Panel */}
      <div className="flex-1 min-h-0 overflow-y-auto pb-8 rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-xs space-y-3.5">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
              {isAr ? 'تقرير الفحص وتصنيف WHO / IUATLD' : 'AFB Microscopy & WHO / IUATLD Report'}
            </h3>
            <p className="text-xs text-slate-500">
              {isAr
                ? `العينة ${specimen.sampleCode} — سجّل النتيجة والدرجة الكمية`
                : `Sample ${specimen.sampleCode} — Record AFB status & smear grade`}
            </p>
          </div>
        </div>

        {/* Step 1: AFB Positive vs Negative */}
        <div className="space-y-1.5">
          <p className="text-xs font-extrabold text-slate-700">
            {isAr ? '1. نتيجة العصيات المقاومة للحمض (AFB):' : '1. Acid-Fast Bacilli (AFB) Finding:'}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="zn-result-positive"
              onClick={() =>
                onSelectVerdict(
                  'positive',
                  state.selectedGrade === 'negative' ? null : state.selectedGrade
                )
              }
              className={`p-2.5 rounded-xl border-2 text-start transition cursor-pointer ${
                state.selectedResult === 'positive'
                  ? 'border-rose-600 bg-rose-50 text-rose-900 shadow-xs'
                  : 'border-slate-200 bg-slate-50 hover:border-slate-300 text-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs sm:text-sm font-extrabold">
                  {isAr ? 'إيجابي (AFB+)' : 'AFB Positive'}
                </span>
                <span className="w-3 h-3 rounded-full bg-rose-600 shrink-0" />
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {isAr ? 'عصيات قرمزية على خلفية زرقاء' : 'Magenta rods on blue background'}
              </p>
            </button>

            <button
              type="button"
              data-testid="zn-result-negative"
              onClick={() => onSelectVerdict('negative', 'negative')}
              className={`p-2.5 rounded-xl border-2 text-start transition cursor-pointer ${
                state.selectedResult === 'negative'
                  ? 'border-sky-600 bg-sky-50 text-sky-900 shadow-xs'
                  : 'border-slate-200 bg-slate-50 hover:border-slate-300 text-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs sm:text-sm font-extrabold">
                  {isAr ? 'سلبي (AFB−)' : 'AFB Negative'}
                </span>
                <span className="w-3 h-3 rounded-full bg-blue-600 shrink-0" />
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {isAr ? 'خلايا وفلورا زرقاء فقط' : 'Blue cells & flora only (0 AFB)'}
              </p>
            </button>
          </div>
        </div>

        {/* Step 2: WHO / IUATLD Smear Grading Scale */}
        <div className="space-y-1.5">
          <p className="text-xs font-extrabold text-slate-700">
            {isAr ? '2. درجة الكثافة (WHO / IUATLD Smear Grade):' : '2. WHO / IUATLD Smear Grade:'}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {ZN_WHO_GRADES.map((g) => {
              const selected = state.selectedGrade === g.grade;
              return (
                <button
                  key={g.grade}
                  type="button"
                  data-testid={`zn-grade-${g.grade}`}
                  onClick={() => onSelectVerdict(g.afbResult, g.grade)}
                  className={`p-2.5 rounded-xl border-2 text-start transition cursor-pointer ${
                    selected
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-950 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-slate-300 text-slate-800'
                  }`}
                >
                  <div className="text-xs sm:text-sm font-extrabold">{g.label[lang]}</div>
                  <div className="text-[11px] font-semibold text-slate-500 mt-0.5">
                    {g.criterion[lang]}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Submit Clinical Report */}
        <button
          type="button"
          data-testid="zn-submit-verdict"
          disabled={!canSubmit}
          onClick={onSubmitVerdict}
          className={`w-full py-3 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition ${
            canSubmit
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm cursor-pointer'
              : 'bg-slate-200 text-slate-400 cursor-not-allowed'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>
            {isAr ? 'اعتماد التقرير المخبري (WHO / CLSI M48)' : 'Submit WHO / CLSI M48 Report'}
          </span>
        </button>
      </div>
    </div>
  );
};

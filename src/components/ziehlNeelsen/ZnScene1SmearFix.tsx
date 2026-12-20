import React, { useEffect, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { Flame } from 'lucide-react';
import { Language } from '../../types/lab';
import { ZN_SPECIMENS, ZnState } from '../../engine/ziehlNeelsenEngine';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';
import { clientToSvgPoint } from '../../utils/kineticPointer';
import { ZnSlideVisual } from './ZnSlideVisual';
import { BilingualMessage } from '../../utils/bilingualToast';

interface ZnScene1SmearFixProps {
  lang: Language;
  state: ZnState;
  onToggleBurner: () => void;
  onDipLoop: () => void;
  onRubSmear: (deltaPct: number) => void;
  onHeatFixPass: () => void;
  onFlameDwell: (dtMs: number, stationaryInFlame: boolean) => void;
  onAdvanceToScene2: () => void;
  onToast: (msg: BilingualMessage, tone?: 'info' | 'success' | 'warning') => void;
}

type DragTarget = 'loop' | 'slide' | null;

export const ZnScene1SmearFix: React.FC<ZnScene1SmearFixProps> = ({
  lang,
  state,
  onToggleBurner,
  onDipLoop,
  onRubSmear,
  onHeatFixPass,
  onFlameDwell,
  onAdvanceToScene2,
  onToast,
}) => {
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();
  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : 840;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : 420;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState<DragTarget>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [scorchFlash, setScorchFlash] = useState(false);

  const lastPtRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const lastFlameSideRef = useRef<'left' | 'right' | null>(null);
  const insideFlameRef = useRef<boolean>(false);
  const lastFlameWarnRef = useRef<number>(0);

  // Coordinates adapted for Portrait (420x560) vs Desktop Landscape (840x420)
  const layout = isPortrait
    ? {
        slideRest: { x: 210, y: 120 },
        slideW: 230,
        slideH: 72,
        burnerPos: { x: 318, y: 264 },
        flameZone: { x: 318, y: 176, rx: 46, ry: 44 },
        vialPos: { x: 112, y: 422 },
        loopRest: { x: 292, y: 442 },
        trayTop: 316,
      }
    : {
        slideRest: { x: 320, y: 162 },
        slideW: 224,
        slideH: 70,
        burnerPos: { x: 640, y: 216 },
        flameZone: { x: 640, y: 126, rx: 52, ry: 46 },
        vialPos: { x: 260, y: 326 },
        loopRest: { x: 560, y: 336 },
        trayTop: 260,
      };

  const specimen = ZN_SPECIMENS[state.specimenId];
  const scene1Complete = state.smearDone && state.fixPasses >= 3;

  // Periodic dwell check while holding slide motionless in Bunsen flame
  useEffect(() => {
    if (dragging !== 'slide' || !state.burnerOn || state.fixPasses >= 3) return;
    const timer = window.setInterval(() => {
      if (!insideFlameRef.current || !lastPtRef.current) return;
      const idleMs = Date.now() - lastPtRef.current.t;
      if (idleMs >= 160) {
        onFlameDwell(180, true);
      }
    }, 180);
    return () => window.clearInterval(timer);
  }, [dragging, state.burnerOn, state.fixPasses, onFlameDwell]);

  // Brief visual scorch flash whenever scorchCount increments
  const prevScorchRef = useRef(state.scorchCount);
  useEffect(() => {
    if (state.scorchCount > prevScorchRef.current) {
      prevScorchRef.current = state.scorchCount;
      setScorchFlash(true);
      const t = window.setTimeout(() => setScorchFlash(false), 600);
      return () => window.clearTimeout(t);
    }
  }, [state.scorchCount]);

  const toSvg = (e: React.PointerEvent<SVGSVGElement | SVGGElement>) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    return clientToSvgPoint(svg, e.clientX, e.clientY, e.pointerType, vbW, vbH);
  };

  const handleStartDrag = (target: DragTarget, e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    if (target === 'slide' && !state.smearDone) {
      onToast(
        { ar: 'افرد مسحة العينة بالحلقة العقيمة على الشريحة أولاً قبل التثبيت باللهب.', en: 'Spread the oval smear with the sterile loop first before heat-fixing.' },
        'warning'
      );
      return;
    }
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = toSvg(e);
    setDragging(target);
    setDragPos(pt);
    lastPtRef.current = { x: pt.x, y: pt.y, t: Date.now() };
    insideFlameRef.current = false;
    lastFlameSideRef.current = null;
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    const pt = toSvg(e);
    setDragPos(pt);
    const now = Date.now();
    const prev = lastPtRef.current ?? { x: pt.x, y: pt.y, t: now };
    const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);

    if (dragging === 'loop') {
      // Loop tip is offset toward upper-left of handle
      const tipX = pt.x - 42;
      const tipY = pt.y - 14;

      // Check dip into specimen vial opening
      const distVial = Math.hypot(tipX - layout.vialPos.x, tipY - (layout.vialPos.y - 42));
      if (distVial < 46 && !state.loopDipped && !state.smearDone) {
        onDipLoop();
      }

      // Check rubbing over glass slide oval smear zone
      const smearZoneX = layout.slideRest.x + 18;
      const smearZoneY = layout.slideRest.y;
      const overSlide =
        Math.abs(tipX - smearZoneX) < layout.slideW * 0.34 &&
        Math.abs(tipY - smearZoneY) < layout.slideH * 0.65;

      if (overSlide && dist > 1.5 && !state.smearDone) {
        if (!state.loopDipped) {
          if (now - lastFlameWarnRef.current > 1800) {
            lastFlameWarnRef.current = now;
            onToast(
              { ar: 'اغمس الحلقة العقيمة في عبوة العينة أولاً لالتقاط البلغم.', en: 'Dip the sterile loop into the specimen vial first to collect sample.' },
              'warning'
            );
          }
        } else {
          // Smooth oval rubbing accumulates smear progress
          onRubSmear(Math.min(18, dist * 0.55));
        }
      }
    } else if (dragging === 'slide' && state.smearDone && state.fixPasses < 3) {
      const fz = layout.flameZone;
      const dx = pt.x - fz.x;
      const dy = pt.y - fz.y;
      const inFlame = Math.abs(dx) <= fz.rx && Math.abs(dy) <= fz.ry;
      insideFlameRef.current = inFlame;

      if (inFlame) {
        if (!state.burnerOn) {
          if (now - lastFlameWarnRef.current > 1800) {
            lastFlameWarnRef.current = now;
            onToast(
              { ar: 'اضغط على صمام موقد بنزن لإشعال اللهب قبل تمرير الشريحة.', en: 'Tap the Bunsen burner valve to ignite the flame before passing the slide.' },
              'warning'
            );
          }
        } else {
          // Track clean crossing across flame centerline (left -> right or right -> left)
          const currentSide: 'left' | 'right' = dx < 0 ? 'left' : 'right';
          if (lastFlameSideRef.current && lastFlameSideRef.current !== currentSide && dist > 3) {
            onHeatFixPass();
            lastFlameSideRef.current = currentSide;
          } else if (!lastFlameSideRef.current) {
            lastFlameSideRef.current = currentSide;
          }

          if (dist > 3) {
            onFlameDwell(0, false);
          }
        }
      } else {
        onFlameDwell(0, false);
        // Reset side memory once slide exits flame corridor cleanly
        if (Math.abs(dx) > fz.rx + 18 || Math.abs(dy) > fz.ry + 18) {
          lastFlameSideRef.current = null;
        }
      }
    }

    if (dist > 1.5) {
      lastPtRef.current = { x: pt.x, y: pt.y, t: now };
    }
  };

  const handlePointerUp = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    if (!dragging) return;
    setDragging(null);
    setDragPos(null);
    insideFlameRef.current = false;
    lastFlameSideRef.current = null;
    onFlameDwell(0, false);
  };

  const activeLoopPos = dragging === 'loop' && dragPos ? dragPos : layout.loopRest;
  const activeSlidePos = dragging === 'slide' && dragPos ? dragPos : layout.slideRest;

  // Dynamic guidance text
  const instructionText = !state.loopDipped
    ? isAr
      ? 'اسحب الحلقة العقيمة واغمسها في عبوة العينة لالتقاط المسحة'
      : 'Drag the sterile loop into the specimen vial to collect sputum'
    : !state.smearDone
    ? isAr
      ? `افرد المسحة بحركة بيضاوية على الشريحة (${Math.round(state.smearProgressPct)}%)`
      : `Rub the loop in an oval motion on the slide (${Math.round(state.smearProgressPct)}%)`
    : !state.burnerOn
    ? isAr
      ? 'اضغط على صمام موقد بنزن لإشعال اللهب للتثبيت الحراري'
      : 'Tap the Bunsen burner valve to ignite the flame for heat fixation'
    : state.fixPasses < 3
    ? isAr
      ? `اسحب الشريحة بالملقط ومررها عبر اللهب 3 مرات (${state.fixPasses}/3)`
      : `Drag the slide with forceps smoothly through the flame 3 times (${state.fixPasses}/3)`
    : isAr
    ? 'اكتمل تحضير المسحة وتثبيتها باللهب — انتقل للتلوين الساخن'
    : 'Smear preparation & heat fixation complete — proceed to Hot Staining';

  return (
    <div className="flex flex-col flex-1 min-h-0 gap-2">
      {/* Compact guidance banner */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 shadow-xs shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              scene1Complete ? 'bg-emerald-500' : 'bg-sky-500 animate-pulse'
            }`}
          />
          <p className="text-xs sm:text-sm font-semibold text-slate-800 truncate">
            {instructionText}
          </p>
        </div>
        {scene1Complete && (
          <button
            type="button"
            data-testid="zn-next-scene2"
            onClick={onAdvanceToScene2}
            className="shrink-0 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
          >
            {isAr ? 'الانتقال للتلوين الساخن ←' : 'Next: Hot Staining →'}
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
          data-testid="zn-scene1-svg"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onLostPointerCapture={() => handlePointerUp()}
        >
          <defs>
            <linearGradient id="znBenchBg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
            <linearGradient id="znGlassGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
              <stop offset="100%" stopColor="#e0f2fe" stopOpacity="0.88" />
            </linearGradient>
            <linearGradient id="znFlameOuter" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#2563eb" />
              <stop offset="55%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#fde047" stopOpacity="0.85" />
            </linearGradient>
            <linearGradient id="znFlameInner" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#1d4ed8" />
              <stop offset="100%" stopColor="#bae6fd" />
            </linearGradient>
            <linearGradient id="znTrayGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#f1f5f9" />
            </linearGradient>
          </defs>

          {/* Bench backdrop */}
          <rect x={0} y={0} width={vbW} height={vbH} fill="url(#znBenchBg)" />

          {/* Top Zone surface card */}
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

          {/* Top Zone header */}
          <text
            x={vbW / 2}
            y={36}
            textAnchor="middle"
            fontSize={isPortrait ? 15 : 16}
            fontWeight={800}
            fill="#0f172a"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
          >
            {isAr ? 'منصة الشريحة والتثبيت الحراري' : 'Slide Smear & Flame Fixation Zone'}
          </text>

          {/* Status badges inside Top Zone */}
          <g transform={`translate(${isPortrait ? 114 : 326}, ${isPortrait ? 204 : 68})`}>
            <rect
              x={-84}
              y={-15}
              width={168}
              height={30}
              rx={8}
              fill={state.smearDone ? '#ecfdf5' : '#f0f9ff'}
              stroke={state.smearDone ? '#10b981' : '#38bdf8'}
              strokeWidth={1.4}
            />
            <text
              x={0}
              y={5}
              textAnchor="middle"
              fontSize={13}
              fontWeight={800}
              fill={state.smearDone ? '#065f46' : '#0369a1'}
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {isAr
                ? `المسحة: ${Math.round(state.smearProgressPct)}%`
                : `Smear: ${Math.round(state.smearProgressPct)}%`}
            </text>
          </g>

          <g transform={`translate(${isPortrait ? 114 : 514}, ${isPortrait ? 244 : 68})`}>
            <rect
              x={-84}
              y={-15}
              width={168}
              height={30}
              rx={8}
              fill={state.fixPasses >= 3 ? '#ecfdf5' : '#fff7ed'}
              stroke={state.fixPasses >= 3 ? '#10b981' : '#fb923c'}
              strokeWidth={1.4}
            />
            <text
              x={0}
              y={5}
              textAnchor="middle"
              fontSize={13}
              fontWeight={800}
              fill={state.fixPasses >= 3 ? '#065f46' : '#c2410c'}
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {isAr ? `التثبيت باللهب: ${state.fixPasses}/3` : `Heat Fix: ${state.fixPasses}/3`}
            </text>
          </g>

          {/* Slide mat outline */}
          <rect
            x={layout.slideRest.x - layout.slideW / 2 - 12}
            y={layout.slideRest.y - layout.slideH / 2 - 10}
            width={layout.slideW + 24}
            height={layout.slideH + 20}
            rx={10}
            fill="#f8fafc"
            stroke="#cbd5e1"
            strokeWidth={1.4}
            strokeDasharray="6 4"
          />

          {/* Bottom Tools & Reagents Tray */}
          <rect
            x={14}
            y={layout.trayTop}
            width={vbW - 28}
            height={vbH - layout.trayTop - 12}
            rx={16}
            fill="url(#znTrayGrad)"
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
            {isAr ? 'صينية الأدوات والعينة السريرية' : 'Clinical Sample & Tools Tray'}
          </text>

          {/* Bunsen Burner with physical clickable gas valve */}
          <g
            data-tour="zn-burner"
            data-testid="zn-burner-toggle"
            transform={`translate(${layout.burnerPos.x}, ${layout.burnerPos.y})`}
            className="cursor-pointer"
            onPointerDown={(e) => {
              e.stopPropagation();
              onToggleBurner();
            }}
          >
            {/* Flame target corridor highlight when slide is ready for fixation */}
            {state.smearDone && state.burnerOn && state.fixPasses < 3 && (
              <ellipse
                cx={0}
                cy={-88}
                rx={42}
                ry={34}
                fill="#fef08a"
                fillOpacity={0.22}
                stroke="#f59e0b"
                strokeWidth={1.6}
                strokeDasharray="5 4"
              />
            )}

            {/* Animated Bunsen Flame */}
            {state.burnerOn && (
              <g>
                <path
                  d="M -16 -56 Q -22 -96 0 -122 Q 22 -96 16 -56 Z"
                  fill="url(#znFlameOuter)"
                />
                <path
                  d="M -8 -56 Q -10 -78 0 -92 Q 10 -78 8 -56 Z"
                  fill="url(#znFlameInner)"
                />
              </g>
            )}

            {/* Chimney barrel */}
            <rect
              x={-11}
              y={-58}
              width={22}
              height={54}
              rx={3}
              fill="#64748b"
              stroke="#334155"
              strokeWidth={1.6}
            />
            <rect x={-5} y={-55} width={4} height={48} fill="#cbd5e1" opacity={0.6} />

            {/* Collar & base */}
            <rect
              x={-16}
              y={-12}
              width={32}
              height={12}
              rx={4}
              fill="#475569"
              stroke="#1e293b"
              strokeWidth={1.5}
            />
            <path
              d="M -38 14 L -24 0 L 24 0 L 38 14 Z"
              fill="#334155"
              stroke="#0f172a"
              strokeWidth={1.6}
            />

            {/* Physical Valve Switch Knob */}
            <rect
              x={-48}
              y={-8}
              width={26}
              height={14}
              rx={7}
              fill={state.burnerOn ? '#0284c7' : '#ef4444'}
              stroke="#0f172a"
              strokeWidth={1.4}
            />
            <circle
              cx={state.burnerOn ? -28 : -41}
              cy={-1}
              r={4.5}
              fill="#ffffff"
            />

            {/* Label */}
            <text
              x={0}
              y={32}
              textAnchor="middle"
              fontSize={14}
              fontWeight={800}
              fill={state.burnerOn ? '#0369a1' : '#334155'}
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {state.burnerOn
                ? isAr
                  ? 'موقد بنزن (مُشتعل)'
                  : 'Burner (ON)'
                : isAr
                ? 'اضغط لإشعال اللهب'
                : 'Tap Burner Valve'}
            </text>
          </g>

          {/* Sputum Specimen Vial */}
          <g
            data-tour="zn-vial"
            data-testid="zn-specimen-vial"
            transform={`translate(${layout.vialPos.x}, ${layout.vialPos.y})`}
          >
            {/* Soft shadow */}
            <ellipse cx={0} cy={40} rx={36} ry={8} fill="#0f172a" opacity={0.12} />
            {/* Open cap resting beside vial */}
            <rect
              x={38}
              y={22}
              width={28}
              height={16}
              rx={4}
              fill="#dc2626"
              stroke="#7f1d1d"
              strokeWidth={1.4}
            />
            {/* Container body */}
            <path
              d="M -30 -32 L 30 -32 L 26 36 Q 0 42 -26 36 Z"
              fill="#ffffff"
              fillOpacity={0.92}
              stroke="#64748b"
              strokeWidth={2}
            />
            {/* Sputum mucoid sample inside */}
            <path
              d="M -25 2 Q 0 -6 25 2 L 23 33 Q 0 39 -23 33 Z"
              fill="#fef3c7"
              stroke="#d97706"
              strokeWidth={1.2}
            />
            <ellipse cx={-6} cy={14} rx={10} ry={4} fill="#fde68a" opacity={0.8} />
            {/* Rim */}
            <ellipse
              cx={0}
              cy={-32}
              rx={30}
              ry={7}
              fill="#e2e8f0"
              stroke="#475569"
              strokeWidth={1.8}
            />
            {/* Sample code sticker */}
            <rect
              x={-22}
              y={-18}
              width={44}
              height={20}
              rx={4}
              fill="#ffffff"
              stroke="#94a3b8"
              strokeWidth={1}
            />
            <text
              x={0}
              y={-4}
              textAnchor="middle"
              fontSize={12}
              fontWeight={800}
              fill="#0f172a"
              direction="ltr"
              unicodeBidi="isolate"
            >
              {specimen.sampleCode}
            </text>
            {/* Primary label */}
            <text
              x={0}
              y={60}
              textAnchor="middle"
              fontSize={14}
              fontWeight={800}
              fill="#0f172a"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {isAr ? 'عينة البلغم' : 'Sputum Vial'}
            </text>
            <text
              x={0}
              y={76}
              textAnchor="middle"
              fontSize={12}
              fontWeight={600}
              fill="#64748b"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {isAr ? 'اغمس الحلقة هنا' : 'Dip loop here'}
            </text>
          </g>

          {/* Draggable Glass Slide (grabbed with forceps once smearDone) */}
          <g
            data-tour="zn-slide"
            data-testid="zn-glass-slide"
            className={state.smearDone && state.fixPasses < 3 ? 'cursor-grab active:cursor-grabbing' : ''}
            onPointerDown={(e) => {
              if (state.smearDone && state.fixPasses < 3) {
                handleStartDrag('slide', e);
              }
            }}
          >
            <ZnSlideVisual
              x={activeSlidePos.x}
              y={activeSlidePos.y}
              width={layout.slideW}
              height={layout.slideH}
              sampleCode={specimen.sampleCode}
              smearProgressPct={state.smearProgressPct}
              fixPasses={state.fixPasses}
              showForceps={dragging === 'slide' || (state.smearDone && state.fixPasses < 3)}
              highlightTarget={
                (dragging === 'loop' && state.loopDipped && !state.smearDone) ||
                (state.smearDone && state.burnerOn && state.fixPasses < 3)
              }
              scorchFlash={scorchFlash}
            />
            {dragging !== 'slide' && (
              <text
                x={layout.slideRest.x}
                y={layout.slideRest.y + layout.slideH / 2 + 24}
                textAnchor="middle"
                fontSize={14}
                fontWeight={800}
                fill="#0f172a"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="isolate"
              >
                {state.smearDone && state.fixPasses < 3
                  ? isAr
                    ? 'اسحب الشريحة بالملقط فوق اللهب'
                    : 'Drag slide with forceps through flame'
                  : isAr
                  ? 'شريحة زجاجية (2 × 1 سم)'
                  : 'Glass Slide (2 × 1 cm Smear)'}
              </text>
            )}
          </g>

          {/* Draggable Sterile Applicator Loop */}
          <g
            data-testid="zn-applicator-loop"
            transform={`translate(${activeLoopPos.x}, ${activeLoopPos.y})`}
            className="cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => handleStartDrag('loop', e)}
          >
            {/* Large invisible thumb hit target */}
            <rect x={-72} y={-40} width={144} height={82} fill="transparent" />

            {/* Handle & nichrome wire */}
            <g transform="rotate(-18)">
              <rect
                x={-8}
                y={-7}
                width={74}
                height={14}
                rx={7}
                fill="#0284c7"
                stroke="#0369a1"
                strokeWidth={1.6}
              />
              <rect x={4} y={-4} width={44} height={4} rx={2} fill="#7dd3fc" opacity={0.7} />
              <line
                x1={-8}
                y1={0}
                x2={-42}
                y2={0}
                stroke="#475569"
                strokeWidth={2.6}
                strokeLinecap="round"
              />
              <circle
                cx={-48}
                cy={0}
                r={7}
                fill={state.loopDipped && !state.smearDone ? '#fde68a' : 'none'}
                fillOpacity={0.9}
                stroke="#334155"
                strokeWidth={2.4}
              />
            </g>

            {dragging !== 'loop' && (
              <>
                <text
                  x={0}
                  y={42}
                  textAnchor="middle"
                  fontSize={14}
                  fontWeight={800}
                  fill="#0f172a"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {isAr ? 'حلقة تطبيق عقيمة' : 'Sterile Loop'}
                </text>
                <text
                  x={0}
                  y={60}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={600}
                  fill={state.loopDipped ? '#047857' : '#64748b'}
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {state.smearDone
                    ? isAr
                      ? 'تم الفرد ✓'
                      : 'Smear Done ✓'
                    : state.loopDipped
                    ? isAr
                      ? 'محمّلة بالعينة — افردها'
                      : 'Loaded — rub on slide'
                    : isAr
                    ? 'اسحبها لعينة البلغم'
                    : 'Drag to sputum vial'}
                </text>
              </>
            )}
          </g>
        </svg>

        {/* Subtle non-procedural thermal legend chip when burner is lit */}
        {state.burnerOn && (
          <div className="pointer-events-none absolute top-2.5 end-2.5 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50/95 border border-amber-200 text-amber-800 text-xs font-bold shadow-xs">
            <Flame className="w-3.5 h-3.5 text-amber-600" />
            <span>{isAr ? 'لهب بنزن نشط' : 'Flame Active'}</span>
          </div>
        )}
      </div>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { Flame, Thermometer } from 'lucide-react';
import { Language } from '../../types/lab';
import {
  SM_PLATES_META,
  SM_PLATE_LIST,
  SmPlateId,
  SmSampleSourceId,
  SmState,
  areAllSmPlatesInoculated,
  countInoculatedSmPlates,
} from '../../engine/selectiveMediaEngine';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';
import { clientToSvgPoint } from '../../utils/kineticPointer';
import { SmPlateVisual } from './SmPlateVisual';
import { BilingualMessage } from '../../utils/bilingualToast';

interface SmScene1StreakingProps {
  lang: Language;
  state: SmState;
  onToggleBurner: () => void;
  onSelectSampleSource: (src: SmSampleSourceId) => void;
  onSelectActivePlate: (plate: SmPlateId) => void;
  onHeatLoop: (deltaPct: number) => void;
  onCoolLoop: (deltaTempC: number) => void;
  onPickSample: () => void;
  onStreakPlate: (plateId: SmPlateId, deltaPct: number) => void;
  onIncubatePlates: () => void;
  onAdvanceToScene2: () => void;
  onToast: (msg: BilingualMessage, tone?: 'info' | 'success' | 'warning') => void;
}

type DragItem = 'loop' | 'stack' | null;

export const SmScene1Streaking: React.FC<SmScene1StreakingProps> = ({
  lang,
  state,
  onToggleBurner,
  onSelectSampleSource,
  onSelectActivePlate,
  onHeatLoop,
  onCoolLoop,
  onPickSample,
  onStreakPlate,
  onIncubatePlates,
  onAdvanceToScene2,
  onToast,
}) => {
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();
  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : 840;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : 420;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState<DragItem>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);

  const draggingRef = useRef<DragItem>(null);
  const dragPosRef = useRef<{ x: number; y: number } | null>(null);
  const lastMovePtRef = useRef<{ x: number; y: number } | null>(null);
  const warnCooldownRef = useRef<number>(0);

  const allInoculated = areAllSmPlatesInoculated(state);
  const inoculatedCount = countInoculatedSmPlates(state);

  const layout = isPortrait
    ? {
        trayTop: 318,
        plate: { x: 162, y: 176, r: 84 },
        incubator: { x: 332, y: 176, w: 122, h: 158 },
        burner: { x: 92, y: 454 },
        flameTip: { x: 92, y: 382 },
        sample: { x: 214, y: 446 },
        loopRest: { x: 336, y: 454 },
      }
    : {
        trayTop: 266,
        plate: { x: 290, y: 150, r: 82 },
        incubator: { x: 644, y: 146, w: 224, h: 174 },
        burner: { x: 156, y: 344 },
        flameTip: { x: 156, y: 274 },
        sample: { x: 420, y: 342 },
        loopRest: { x: 682, y: 346 },
      };

  const isLoopTipInFlame = (pt: { x: number; y: number } | null): boolean => {
    if (!pt) return false;
    const tipX = pt.x - 44;
    const tipY = pt.y - 12;
    return (
      Math.hypot(tipX - layout.flameTip.x, tipY - layout.flameTip.y) < 52
    );
  };

  // Continuous heating (when tip held in blue flame) & air cooling loop
  useEffect(() => {
    const timer = window.setInterval(() => {
      const tool = draggingRef.current;
      const pt = dragPosRef.current;
      if (tool === 'loop' && isLoopTipInFlame(pt)) {
        if (state.burnerOn) {
          onHeatLoop(24);
        }
        return;
      }
      // Air cooling whenever loop is hot/heating and NOT inside flame
      if (state.loopState === 'hot' || state.loopState === 'heating') {
        onCoolLoop(135);
      }
    }, 120);
    return () => window.clearInterval(timer);
  }, [state.burnerOn, state.loopState, onHeatLoop, onCoolLoop]);

  const toSvg = (e: React.PointerEvent<SVGSVGElement | SVGGElement>) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    return clientToSvgPoint(svg, e.clientX, e.clientY, e.pointerType, vbW, vbH);
  };

  const startDrag = (item: DragItem, e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    if (item === 'stack' && (!allInoculated || state.incubated)) return;
    svgRef.current?.setPointerCapture(e.pointerId);
    const pt = toSvg(e);
    draggingRef.current = item;
    dragPosRef.current = pt;
    lastMovePtRef.current = pt;
    setDragging(item);
    setDragPos(pt);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return;
    const pt = toSvg(e);
    const prev = lastMovePtRef.current ?? pt;
    const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
    dragPosRef.current = pt;
    lastMovePtRef.current = pt;
    setDragPos(pt);

    const now = Date.now();

    if (draggingRef.current === 'loop') {
      const tipX = pt.x - 44;
      const tipY = pt.y - 12;

      // Burner off reminder if hovering flame zone
      if (isLoopTipInFlame(pt) && !state.burnerOn && now - warnCooldownRef.current > 1800) {
        warnCooldownRef.current = now;
        onToast(
          { ar: 'اضغط على صمام موقد بنزن لإشعال اللهب أولاً!', en: 'Tap the Bunsen burner valve to ignite the flame first!' },
          'warning'
        );
      }

      // Check sample pickup from TSB tube or Master Plate
      const sampleDist = Math.hypot(tipX - layout.sample.x, tipY - (layout.sample.y - 18));
      if (sampleDist < 46 && state.loopState !== 'loaded') {
        if (now - warnCooldownRef.current > 700) {
          warnCooldownRef.current = now;
          onPickSample();
        }
      }

      // Check zigzag streaking across active Petri dish
      const plateDist = Math.hypot(tipX - layout.plate.x, tipY - layout.plate.y);
      if (plateDist < layout.plate.r * 0.92 && dist > 2 && !state.plates[state.activePlate].inoculated) {
        if (state.loopState === 'loaded') {
          onStreakPlate(state.activePlate, Math.min(18, dist * 0.52));
        } else if (now - warnCooldownRef.current > 1200) {
          warnCooldownRef.current = now;
          onStreakPlate(state.activePlate, 0);
        }
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return;
    const pt = toSvg(e);
    if (svgRef.current?.hasPointerCapture(e.pointerId)) {
      svgRef.current.releasePointerCapture(e.pointerId);
    }

    if (draggingRef.current === 'stack' && allInoculated && !state.incubated) {
      const overInc =
        Math.abs(pt.x - layout.incubator.x) < layout.incubator.w * 0.65 &&
        Math.abs(pt.y - layout.incubator.y) < layout.incubator.h * 0.65;
      if (overInc) {
        onIncubatePlates();
      }
    }

    draggingRef.current = null;
    dragPosRef.current = null;
    lastMovePtRef.current = null;
    setDragging(null);
    setDragPos(null);
  };

  const activeLoopPos = dragging === 'loop' && dragPos ? dragPos : layout.loopRest;
  const activePlatePos =
    dragging === 'stack' && dragPos ? dragPos : { x: layout.plate.x, y: layout.plate.y };

  // Dynamic loop wire color
  const loopWireColor =
    state.loopState === 'hot' || state.loopTempC > 350
      ? '#f97316'
      : state.loopState === 'heating'
      ? '#fb923c'
      : state.loopState === 'cooled'
      ? '#0284c7'
      : state.loopState === 'loaded'
      ? '#10b981'
      : '#475569';

  const guidanceText = (() => {
    if (state.incubated) {
      return isAr
        ? 'اكتمل حضن الأطباق الثلاثة (35–37°م) — انتقل للفحص الضوئي على صندوق الإضاءة الخلفية'
        : 'All 3 plates incubated (35–37 °C) — proceed to Backlit Transilluminator Inspection';
    }
    if (allInoculated) {
      return isAr
        ? 'اسحب حزمة الأطباق الثلاثة وضعها داخل الحاضنة (35–37°م لمدة 18–24 ساعة)'
        : 'Drag the 3 inoculated plates into the 35–37 °C Incubator (18–24 h)';
    }
    if (!state.burnerOn) {
      return isAr
        ? 'اضغط على صمام موقد بنزن لإشعال اللهب وتعقيم عروة التلقيح'
        : 'Tap the Bunsen burner valve to ignite the flame for loop sterilization';
    }
    if (state.loopState === 'unsterile' || state.loopState === 'heating') {
      return isAr
        ? `اسحب عروة التلقيح إلى اللهب الأزرق حتى الاحمرار (${Math.round(state.loopHeatPct)}%)`
        : `Hold the inoculating loop in the blue flame until red-hot (${Math.round(state.loopHeatPct)}%)`;
    }
    if (state.loopState === 'hot') {
      return isAr
        ? `العروة ساخنة (${state.loopTempC}°م) — أبعدها عن اللهب ثانيةً لتبرد قبل لمس العينة`
        : `Loop red-hot (${state.loopTempC} °C) — pause outside flame briefly to cool`;
    }
    if (state.loopState === 'cooled') {
      return isAr
        ? `العروة معقّمة وباردة ✓ — اغمسها في ${state.sampleSource === 'tsb' ? 'أنبوب TSB' : 'الطبق الأم'} لالتقاط اللقاح`
        : `Sterile loop cooled ✓ — dip into ${state.sampleSource === 'tsb' ? 'TSB tube' : 'Master Plate'} to collect sample`;
    }
    const curPlate = SM_PLATES_META[state.activePlate];
    return isAr
      ? `خطّط ذهاباً وإياباً على ${curPlate.shortCode} (${Math.round(state.plates[state.activePlate].streakPct)}%) — (${inoculatedCount}/3 أطباق)`
      : `Zigzag-streak across ${curPlate.shortCode} (${Math.round(state.plates[state.activePlate].streakPct)}%) — (${inoculatedCount}/3 plates)`;
  })();

  return (
    <div className="flex flex-col flex-1 min-h-0 gap-2">
      {/* Compact guidance & plate selector bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 shadow-xs shrink-0">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              state.incubated
                ? 'bg-emerald-500'
                : allInoculated
                ? 'bg-amber-500 animate-pulse'
                : 'bg-sky-500 animate-pulse'
            }`}
          />
          <p className="text-xs sm:text-sm font-semibold text-slate-800 truncate">
            {guidanceText}
          </p>
        </div>

        {/* Quick Plate Switcher Tabs (navigation/selection) */}
        {!state.incubated ? (
          <div className="flex items-center gap-1 shrink-0">
            {SM_PLATE_LIST.map((pid) => {
              const done = state.plates[pid].inoculated;
              const active = state.activePlate === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  data-testid={`sm-tab-${pid}`}
                  onClick={() => onSelectActivePlate(pid)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                    active
                      ? 'bg-sky-600 text-white shadow-xs'
                      : done
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {SM_PLATES_META[pid].shortCode} {done ? '✓' : ''}
                </button>
              );
            })}
          </div>
        ) : (
          <button
            type="button"
            data-testid="sm-next-scene2"
            onClick={onAdvanceToScene2}
            className="shrink-0 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
          >
            {isAr ? 'صندوق الإضاءة الخلفية ←' : 'Next: Backlit Inspection →'}
          </button>
        )}
      </div>

      {/* Main Tactile SVG Bench */}
      <div className="flex-1 min-h-0 relative rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden shadow-inner">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vbW} ${vbH}`}
          preserveAspectRatio="xMidYMid meet"
          direction="ltr"
          className="w-full h-full touch-none select-none"
          data-testid="sm-scene1-svg"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <defs>
            <linearGradient id="smBenchBg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
            <linearGradient id="smFlameOut" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#2563eb" />
              <stop offset="60%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#fde047" stopOpacity="0.85" />
            </linearGradient>
          </defs>

          <rect x={0} y={0} width={vbW} height={vbH} fill="url(#smBenchBg)" />

          {/* Top Zone: Active Petri Dish & 35-37°C Incubator */}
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
            {isAr
              ? `منصة التخطيط والحاضنة (${inoculatedCount}/3 أطباق)`
              : `Agar Streaking Stage & Incubator (${inoculatedCount}/3 Plates)`}
          </text>

          {/* 35-37°C Incubator Chamber */}
          <g
            data-testid="sm-incubator"
            transform={`translate(${layout.incubator.x}, ${layout.incubator.y})`}
          >
            <rect
              x={-layout.incubator.w / 2}
              y={-layout.incubator.h / 2}
              width={layout.incubator.w}
              height={layout.incubator.h}
              rx={14}
              fill={state.incubated ? '#ecfdf5' : allInoculated ? '#fffbeb' : '#f8fafc'}
              stroke={state.incubated ? '#10b981' : allInoculated ? '#f59e0b' : '#94a3b8'}
              strokeWidth={allInoculated && !state.incubated ? 2.6 : 1.8}
              strokeDasharray={allInoculated && !state.incubated ? '6 4' : undefined}
            />
            {/* Incubator digital display header */}
            <rect
              x={-layout.incubator.w / 2 + 10}
              y={-layout.incubator.h / 2 + 10}
              width={layout.incubator.w - 20}
              height={26}
              rx={6}
              fill="#0f172a"
            />
            <text
              x={0}
              y={-layout.incubator.h / 2 + 27}
              textAnchor="middle"
              fontSize={12}
              fontWeight={900}
              fill={state.incubated ? '#34d399' : '#38bdf8'}
              direction="ltr"
              unicodeBidi="isolate"
            >
              {state.incubated ? '37.0 °C · 24h ✓' : '35–37 °C · 18–24h'}
            </text>

            {/* Glass incubator door window */}
            <rect
              x={-layout.incubator.w / 2 + 12}
              y={-layout.incubator.h / 2 + 44}
              width={layout.incubator.w - 24}
              height={layout.incubator.h - 76}
              rx={8}
              fill="#e2e8f0"
              fillOpacity={0.55}
              stroke="#94a3b8"
              strokeWidth={1.4}
            />

            {/* Show miniature stacked plates inside once incubated */}
            {state.incubated ? (
              <g>
                <ellipse cx={0} cy={-8} rx={36} ry={10} fill="#b9486b" stroke="#832342" strokeWidth={1.4} />
                <ellipse cx={0} cy={8} rx={36} ry={10} fill="#e05375" stroke="#ab2d4d" strokeWidth={1.4} />
                <ellipse cx={0} cy={24} rx={36} ry={10} fill="#9f1c24" stroke="#6d0e15" strokeWidth={1.4} />
              </g>
            ) : (
              <text
                x={0}
                y={14}
                textAnchor="middle"
                fontSize={12}
                fontWeight={800}
                fill={allInoculated ? '#b45309' : '#64748b'}
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="isolate"
              >
                {allInoculated
                  ? isAr
                    ? 'أفلت الأطباق هنا'
                    : 'Drop 3 Plates Here'
                  : isAr
                  ? 'الحاضنة الهوائية'
                  : 'Incubator Chamber'}
              </text>
            )}

            <text
              x={0}
              y={layout.incubator.h / 2 - 10}
              textAnchor="middle"
              fontSize={12}
              fontWeight={800}
              fill="#334155"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {state.incubated
                ? isAr
                  ? 'اكتمل الحضن ✓'
                  : 'Incubated ✓'
                : isAr
                ? 'حاضنة 37°م'
                : '37 °C Incubator'}
            </text>
          </g>

          {/* Active Agar Plate (becomes draggable 3-plate stack once all 3 are inoculated) */}
          {!state.incubated && (
            <g
              data-tour="sm-plate"
              data-testid="sm-active-plate"
              className={allInoculated ? 'cursor-grab active:cursor-grabbing' : ''}
              onPointerDown={(e) => {
                if (allInoculated) startDrag('stack', e);
              }}
            >
              {/* Show subtle stacked rims underneath when ready to carry all 3 plates */}
              {allInoculated && (
                <>
                  <circle
                    cx={activePlatePos.x + 6}
                    cy={activePlatePos.y + 8}
                    r={layout.plate.r}
                    fill="#e05375"
                    stroke="#94a3b8"
                    strokeWidth={1.6}
                    opacity={0.75}
                  />
                  <circle
                    cx={activePlatePos.x + 3}
                    cy={activePlatePos.y + 4}
                    r={layout.plate.r}
                    fill="#b9486b"
                    stroke="#94a3b8"
                    strokeWidth={1.6}
                    opacity={0.85}
                  />
                </>
              )}

              <SmPlateVisual
                x={activePlatePos.x}
                y={activePlatePos.y}
                radius={layout.plate.r}
                plateId={state.activePlate}
                organismId={state.organismId}
                streakPct={state.plates[state.activePlate].streakPct}
                incubated={false}
                highlight={
                  (dragging === 'loop' && state.loopState === 'loaded') || allInoculated
                }
                label={
                  dragging === 'stack'
                    ? undefined
                    : allInoculated
                    ? isAr
                      ? 'اسحب الأطباق الـ 3 للحاضنة'
                      : 'Drag 3 Plates to Incubator'
                    : isAr
                    ? SM_PLATES_META[state.activePlate].name.ar
                    : SM_PLATES_META[state.activePlate].name.en
                }
                subLabel={
                  dragging === 'stack'
                    ? undefined
                    : allInoculated
                    ? isAr
                      ? 'MAC · MSA · Blood جاهزة'
                      : 'MAC · MSA · Blood Ready'
                    : isAr
                    ? `التخطيط: ${Math.round(state.plates[state.activePlate].streakPct)}%`
                    : `Streak: ${Math.round(state.plates[state.activePlate].streakPct)}%`
                }
                isAr={isAr}
              />
            </g>
          )}

          {/* Bottom Tools & Sample Source Tray */}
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
            {isAr ? 'صينية الموقد والعينة المجهولة والعروة' : 'Burner, Unknown Sample Source & Loop Tray'}
          </text>

          {/* Bunsen Burner (Physical Gas Valve Toggle) */}
          <g
            data-tour="sm-burner"
            data-testid="sm-burner-toggle"
            transform={`translate(${layout.burner.x}, ${layout.burner.y})`}
            className="cursor-pointer"
            onPointerDown={(e) => {
              e.stopPropagation();
              onToggleBurner();
            }}
          >
            <rect x={-52} y={-90} width={104} height={140} fill="transparent" />
            {state.burnerOn && (
              <g>
                <path d="M -14 -44 Q -18 -78 0 -100 Q 18 -78 14 -44 Z" fill="url(#smFlameOut)" />
                <path d="M -7 -44 Q -8 -62 0 -74 Q 8 -62 7 -44 Z" fill="#1d4ed8" />
              </g>
            )}
            <rect x={-9} y={-46} width={18} height={44} rx={3} fill="#64748b" stroke="#334155" strokeWidth={1.5} />
            <path d="M -32 10 L -18 -2 L 18 -2 L 32 10 Z" fill="#334155" stroke="#0f172a" strokeWidth={1.5} />
            {/* Gas valve toggle knob */}
            <rect
              x={-42}
              y={-8}
              width={24}
              height={13}
              rx={6.5}
              fill={state.burnerOn ? '#0284c7' : '#ef4444'}
              stroke="#0f172a"
              strokeWidth={1.3}
            />
            <circle cx={state.burnerOn ? -24 : -35} cy={-1.5} r={4} fill="#ffffff" />

            <text
              x={0}
              y={30}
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
                ? 'اضغط للإشعال'
                : 'Tap Burner'}
            </text>
            <text
              x={0}
              y={47}
              textAnchor="middle"
              fontSize={12}
              fontWeight={600}
              fill="#64748b"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {isAr ? 'تعقيم العروة' : 'Flame loop'}
            </text>
          </g>

          {/* Unknown Isolate Source (TSB Broth Tube OR Master Agar Plate — tappable source switch) */}
          <g
            data-tour="sm-sample"
            data-testid="sm-sample-source"
            transform={`translate(${layout.sample.x}, ${layout.sample.y})`}
            className="cursor-pointer"
            onPointerDown={(e) => {
              e.stopPropagation();
              onSelectSampleSource(state.sampleSource === 'tsb' ? 'master' : 'tsb');
            }}
          >
            <rect x={-56} y={-52} width={112} height={116} fill="transparent" />

            {state.sampleSource === 'tsb' ? (
              <g>
                {/* TSB Broth Test Tube in stand */}
                <rect x={-16} y={-44} width={32} height={58} rx={14} fill="#ffffff" stroke="#475569" strokeWidth={2} />
                <path d="M -13 -14 L 13 -14 L 13 6 Q 0 14 -13 6 Z" fill="#fef08a" stroke="#ca8a04" strokeWidth={1.2} />
                <ellipse cx={0} cy={-14} rx={13} ry={3.5} fill="#fde047" />
                <rect x={-26} y={6} width={52} height={12} rx={4} fill="#cbd5e1" stroke="#64748b" strokeWidth={1.4} />
                <text
                  x={0}
                  y={-22}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={900}
                  fill="#0f172a"
                  direction="ltr"
                  unicodeBidi="isolate"
                >
                  TSB
                </text>
              </g>
            ) : (
              <g>
                {/* Master Agar Plate with isolated colonies */}
                <circle cx={0} cy={-12} r={32} fill="#f8fafc" stroke="#64748b" strokeWidth={2} />
                <circle cx={0} cy={-12} r={27} fill="#fef3c7" stroke="#d97706" strokeWidth={1.2} />
                <circle cx={-10} cy={-18} r={3.5} fill="#ffffff" stroke="#94a3b8" strokeWidth={0.9} />
                <circle cx={6} cy={-16} r={3.8} fill="#ffffff" stroke="#94a3b8" strokeWidth={0.9} />
                <circle cx={-4} cy={-4} r={3.6} fill="#ffffff" stroke="#94a3b8" strokeWidth={0.9} />
                <circle cx={11} cy={-6} r={3.2} fill="#ffffff" stroke="#94a3b8" strokeWidth={0.9} />
              </g>
            )}

            <text
              x={0}
              y={38}
              textAnchor="middle"
              fontSize={14}
              fontWeight={800}
              fill="#0f172a"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {state.sampleSource === 'tsb'
                ? isAr
                  ? 'مرق TSB المجهول'
                  : 'Unknown TSB Tube'
                : isAr
                ? 'الطبق الأم المجهول'
                : 'Master Isolate Plate'}
            </text>
            <text
              x={0}
              y={55}
              textAnchor="middle"
              fontSize={12}
              fontWeight={700}
              fill="#0369a1"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {isAr ? 'اضغط للتبديل TSB / طبق' : 'Tap to switch TSB / Plate'}
            </text>
          </g>

          {/* Draggable Inoculating Loop */}
          <g
            data-testid="sm-inoculating-loop"
            transform={`translate(${activeLoopPos.x}, ${activeLoopPos.y})`}
            className="cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => startDrag('loop', e)}
          >
            <rect x={-64} y={-44} width={128} height={96} fill="transparent" />

            <g transform="rotate(-16)">
              {/* Insulated handle */}
              <rect
                x={-8}
                y={-7}
                width={66}
                height={14}
                rx={7}
                fill="#0284c7"
                stroke="#0369a1"
                strokeWidth={1.6}
              />
              <rect x={4} y={-4} width={38} height={4} rx={2} fill="#7dd3fc" opacity={0.7} />
              {/* Nichrome wire */}
              <line
                x1={-8}
                y1={0}
                x2={-42}
                y2={0}
                stroke={loopWireColor}
                strokeWidth={2.8}
                strokeLinecap="round"
              />
              {/* Red-hot thermal aura */}
              {(state.loopState === 'hot' || state.loopTempC > 300) && (
                <circle cx={-48} cy={0} r={14} fill="#f97316" opacity={0.32} />
              )}
              <circle
                cx={-48}
                cy={0}
                r={7}
                fill={state.loopState === 'loaded' ? '#fef08a' : 'none'}
                fillOpacity={0.92}
                stroke={loopWireColor}
                strokeWidth={2.5}
              />
            </g>

            {dragging !== 'loop' && (
              <>
                <text
                  x={0}
                  y={36}
                  textAnchor="middle"
                  fontSize={14}
                  fontWeight={800}
                  fill="#0f172a"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {isAr ? 'عروة التلقيح' : 'Inoculating Loop'}
                </text>
                <text
                  x={0}
                  y={53}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={700}
                  fill={
                    state.loopState === 'loaded'
                      ? '#059669'
                      : state.loopState === 'cooled'
                      ? '#0284c7'
                      : state.loopState === 'hot'
                      ? '#ea580c'
                      : '#64748b'
                  }
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {state.loopState === 'loaded'
                    ? isAr
                      ? 'محمّلة باللقاح ✓'
                      : 'Loaded — Streak ✓'
                    : state.loopState === 'cooled'
                    ? isAr
                      ? 'معقّمة وباردة ✓'
                      : 'Sterile & Cool ✓'
                    : state.loopState === 'hot'
                    ? isAr
                      ? `ساخنة ${state.loopTempC}°م`
                      : `Red-Hot ${state.loopTempC}°C`
                    : isAr
                    ? 'عقّمها باللهب أولاً'
                    : 'Flame first'}
                </text>
              </>
            )}
          </g>
        </svg>

        {/* Subtle status corner chip */}
        {state.burnerOn && (
          <div className="pointer-events-none absolute top-2.5 end-2.5 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50/95 border border-amber-200 text-amber-800 text-xs font-bold shadow-xs">
            <Flame className="w-3.5 h-3.5 text-amber-600" />
            <span>{isAr ? 'اللهب نشط' : 'Flame ON'}</span>
          </div>
        )}
        {state.incubated && (
          <div className="pointer-events-none absolute top-2.5 end-2.5 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50/95 border border-emerald-200 text-emerald-800 text-xs font-bold shadow-xs">
            <Thermometer className="w-3.5 h-3.5 text-emerald-600" />
            <span>37 °C · 24h ✓</span>
          </div>
        )}
      </div>
    </div>
  );
};

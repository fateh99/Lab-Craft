import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, RotateCw } from 'lucide-react';
import { KirbyBauerState } from '../../engine/kirbyBauerEngine';
import { useI18n } from '../../i18n/I18nContext';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { labAudio } from '../../utils/audio';
import {
  Point2D,
  Rect2D,
  RubTrackerState,
  advanceRubProgress,
  clientToSvgPoint,
  createRubTracker,
  isPointInCircle,
  isPointInRect,
} from '../../utils/kineticPointer';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';
import { BilingualMessage } from '../../utils/bilingualToast';

export interface KirbyScene1InoculationProps {
  state: KirbyBauerState;
  onDipSwab: () => void;
  onAdvanceWallSqueeze: (pct: number) => void;
  onAdvanceLawnStreak: (passPct: number) => void;
  onCompleteRotation60: () => void;
  onProceedToScene2: () => void;
  onWarn: (msg: BilingualMessage) => void;
}

type ActiveDrag =
  | { kind: 'swab'; pos: Point2D }
  | { kind: 'rim'; startAngleDeg: number; liveDeltaDeg: number };

const DESKTOP_VB = { width: 820, height: 410 } as const;

/**
 * Scene 1 — 0.5 McFarland Inoculation & 3-Pass 60° Lawn Streaking.
 * - Zero procedural action buttons (strict tactilePolicy.ts compliance).
 * - Unified Pointer Events with -24px touch Y-offset and touch-none.
 * - Portrait (420x560) & Landscape (820x410) responsive SVG bench.
 */
export function KirbyScene1Inoculation({
  state,
  onDipSwab,
  onAdvanceWallSqueeze,
  onAdvanceLawnStreak,
  onCompleteRotation60,
  onProceedToScene2,
  onWarn,
}: KirbyScene1InoculationProps) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;
  const isPortrait = useIsPortraitBench();

  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_VB.width;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_VB.height;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<ActiveDrag | null>(null);
  const dragRef = useRef<ActiveDrag | null>(null);
  dragRef.current = drag;

  const squeezeTrackerRef = useRef<RubTrackerState>(createRubTracker());
  const passTrackersRef = useRef<[RubTrackerState, RubTrackerState, RubTrackerState]>([
    createRubTracker(),
    createRubTracker(),
    createRubTracker(),
  ]);
  const lastRubTickRef = useRef(0);

  // Responsive layout coordinates (Top Hero MHA Plate ~58%, Bottom Tools Tray ~42%)
  const layout = useMemo(() => {
    if (isPortrait) {
      return {
        plate: { cx: 210, cy: 168, r: 100, rimHitR: 122 },
        tray: { x: 14, y: 326, width: 392, height: 224 },
        tube: { cx: 118, cy: 430, width: 44, height: 118 },
        tubeBrothZone: { x: 86, y: 434, width: 64, height: 58 } as Rect2D,
        tubeWallZone: { x: 84, y: 374, width: 68, height: 58 } as Rect2D,
        swabHome: { x: 304, y: 446 },
      };
    }
    return {
      plate: { cx: 274, cy: 205, r: 132, rimHitR: 158 },
      tray: { x: 470, y: 20, width: 332, height: 370 },
      tube: { cx: 562, cy: 206, width: 52, height: 186 },
      tubeBrothZone: { x: 526, y: 214, width: 72, height: 88 } as Rect2D,
      tubeWallZone: { x: 524, y: 122, width: 76, height: 92 } as Rect2D,
      swabHome: { x: 716, y: 214 },
    };
  }, [isPortrait]);

  const safeCapture = (pointerId: number) => {
    try {
      svgRef.current?.setPointerCapture(pointerId);
    } catch {
      // Ignore synthetic/canceled pointers
    }
  };

  const toSvgPt = useCallback(
    (e: React.PointerEvent<Element>): Point2D =>
      clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vbW, vbH),
    [vbW, vbH]
  );

  const handleStartSwab = (e: React.PointerEvent<SVGGElement>) => {
    e.preventDefault();
    e.stopPropagation();
    safeCapture(e.pointerId);
    labAudio.playClick();
    setDrag({ kind: 'swab', pos: toSvgPt(e) });
  };

  const handleStartRimRotate = (e: React.PointerEvent<SVGGElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!state.awaitingRotation) return;
    safeCapture(e.pointerId);
    const pt = toSvgPt(e);
    const startAngleDeg =
      (Math.atan2(pt.y - layout.plate.cy, pt.x - layout.plate.cx) * 180) / Math.PI;
    labAudio.playClick();
    setDrag({ kind: 'rim', startAngleDeg, liveDeltaDeg: 0 });
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const cur = dragRef.current;
    if (!cur) return;
    e.preventDefault();
    const pt = toSvgPt(e);

    if (cur.kind === 'rim') {
      const currentDeg =
        (Math.atan2(pt.y - layout.plate.cy, pt.x - layout.plate.cx) * 180) / Math.PI;
      let delta = currentDeg - cur.startAngleDeg;
      while (delta > 180) delta -= 360;
      while (delta < -180) delta += 360;
      const clampedDelta = Math.max(-70, Math.min(70, delta));

      if (Math.abs(clampedDelta) >= 48) {
        labAudio.playPipetteSnap();
        onCompleteRotation60();
        setDrag(null);
        return;
      }
      setDrag({ ...cur, liveDeltaDeg: clampedDelta });
      return;
    }

    // Swab manipulation
    if (cur.kind === 'swab') {
      // Tip of swab is at (pt.x, pt.y)
      const inBroth = isPointInRect(pt, layout.tubeBrothZone);
      const inWall = isPointInRect(pt, layout.tubeWallZone);
      const inAgar = isPointInCircle(pt, layout.plate.cx, layout.plate.cy, layout.plate.r - 6);

      if (inBroth && !state.swabDipped) {
        labAudio.playGlassClink();
        onDipSwab();
      }

      if (inWall && state.swabDipped && !state.swabSqueezed) {
        const prev = squeezeTrackerRef.current;
        const next = advanceRubProgress(prev, pt, true, 95);
        squeezeTrackerRef.current = next;
        if (next.progress > prev.progress) {
          const pct = Math.min(100, Math.round(next.progress * 100));
          onAdvanceWallSqueeze(pct);
          const now = Date.now();
          if (now - lastRubTickRef.current > 240) {
            lastRubTickRef.current = now;
            labAudio.playClick();
          }
        }
      } else {
        squeezeTrackerRef.current = advanceRubProgress(
          squeezeTrackerRef.current,
          pt,
          false,
          95
        );
      }

      if (inAgar) {
        if (!state.swabDipped) {
          const now = Date.now();
          if (now - lastRubTickRef.current > 1200) {
            lastRubTickRef.current = now;
            labAudio.playFailureTone();
            onWarn(
              { ar: 'اغمس المسحة في أنبوب 0.5 McFarland أولاً ثم اعصرها على الجدار الداخلي.', en: 'Dip the sterile swab into the 0.5 McFarland tube first, then press against the inner wall.' }
            );
          }
        } else if (state.awaitingRotation) {
          const now = Date.now();
          if (now - lastRubTickRef.current > 1200) {
            lastRubTickRef.current = now;
            labAudio.playClick();
            onWarn(
              { ar: 'أدِر حافة طبق MHA بزاوية 60° قبل التخطيط التالي لتغطية السطح بالكامل!', en: 'Grab and rotate the MHA plate rim by 60° before starting the next pass!' }
            );
          }
        } else if (state.lawnCoveragePct < 100) {
          const passIdx = state.streakPass - 1;
          const prev = passTrackersRef.current[passIdx];
          const next = advanceRubProgress(prev, pt, true, 220);
          passTrackersRef.current[passIdx] = next;
          if (next.progress > prev.progress) {
            const pct = Math.min(100, Math.round(next.progress * 100));
            onAdvanceLawnStreak(pct);
            const now = Date.now();
            if (now - lastRubTickRef.current > 260) {
              lastRubTickRef.current = now;
              labAudio.playClick();
            }
          }
        }
      }

      setDrag({ kind: 'swab', pos: pt });
    }
  };

  const handleFinishDrag = (e?: React.PointerEvent<SVGSVGElement>) => {
    const cur = dragRef.current;
    if (!cur) return;
    if (e && svgRef.current?.hasPointerCapture(e.pointerId)) {
      svgRef.current.releasePointerCapture(e.pointerId);
    }
    setDrag(null);
  };

  const holdingSwab = drag?.kind === 'swab';
  const swabPos = drag?.kind === 'swab' ? drag.pos : layout.swabHome;
  const displayedPlateDeg =
    state.plateAngleDeg + (drag?.kind === 'rim' ? drag.liveDeltaDeg : 0);

  // Build crisp parallel lawn-streak zigzag paths for each 60° pass
  const renderPassStreaks = (passIndex: 0 | 1 | 2, angleDeg: number) => {
    const pct = state.passProgress[passIndex];
    if (pct <= 0) return null;
    const totalLines = 9;
    const visibleLines = Math.max(1, Math.ceil((pct / 100) * totalLines));
    const r = layout.plate.r - 12;

    return (
      <g
        key={passIndex}
        transform={`rotate(${angleDeg}, ${layout.plate.cx}, ${layout.plate.cy})`}
        opacity={0.28 + (pct / 100) * 0.24}
      >
        {Array.from({ length: visibleLines }).map((_, idx) => {
          const norm = -0.82 + (idx / (totalLines - 1)) * 1.64;
          const yOff = norm * r;
          const halfChord = Math.sqrt(Math.max(0, r * r - yOff * yOff)) * 0.92;
          return (
            <line
              key={idx}
              x1={layout.plate.cx - halfChord}
              y1={layout.plate.cy + yOff}
              x2={layout.plate.cx + halfChord}
              y2={layout.plate.cy + yOff}
              stroke={state.excessMoistureWarning ? '#38BDF8' : '#FEF9C3'}
              strokeWidth={isPortrait ? '9' : '11'}
              strokeLinecap="round"
            />
          );
        })}
      </g>
    );
  };

  const showBrothHint = holdingSwab && !state.swabDipped;
  const showWallHint = holdingSwab && state.swabDipped && !state.swabSqueezed;
  const showAgarHint =
    holdingSwab && state.swabDipped && !state.awaitingRotation && state.lawnCoveragePct < 100;

  return (
    <div
      data-testid="kirby-scene-1"
      data-tour="kirby-stage"
      className="flex-1 min-h-0 w-full max-w-5xl mx-auto flex flex-col items-center justify-between gap-1.5 overflow-hidden select-none touch-none"
    >
      {/* FULL-CANVAS TACTILE SVG WORKBENCH */}
      <div
        dir="ltr"
        className="flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden touch-none"
      >
        <svg
          ref={svgRef}
          direction="ltr"
          style={{ direction: 'ltr' }}
          viewBox={`0 0 ${vbW} ${vbH}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleFinishDrag}
          onPointerCancel={handleFinishDrag}
          className="w-full h-full block touch-none select-none"
          role="img"
          aria-label={
            isAr
              ? 'طاولة زرع السجادة البكتيرية: طبق مولر هنتون آغار، أنبوب 0.5 ماكفارلاند، ومسحة قطنية معقمة قابلة للسحب'
              : 'Bacterial lawn inoculation bench: Mueller-Hinton Agar plate, 0.5 McFarland tube, and draggable sterile swab'
          }
        >
          <defs>
            <radialGradient id="kb-mha-agar-grad" cx="42%" cy="36%" r="68%">
              <stop offset="0%" stopColor="#FDF6DF" />
              <stop offset="68%" stopColor="#F3E5B8" />
              <stop offset="100%" stopColor="#E6D298" />
            </radialGradient>
            <linearGradient id="kb-broth-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.96" />
            </linearGradient>
            <clipPath id="kb-agar-clip">
              <circle cx={layout.plate.cx} cy={layout.plate.cy} r={layout.plate.r - 5} />
            </clipPath>
          </defs>

          {/* Clean Outer Bench Surface */}
          <rect
            x="4"
            y="4"
            width={vbW - 8}
            height={vbH - 8}
            rx="22"
            fill="#FFFFFF"
            stroke="#E2E8F0"
            strokeWidth="1.5"
          />

          {/* ==================== TOP / LEFT ZONE: HERO MHA PETRI DISH ==================== */}
          {/* Top Plate Title & Live Pass/Coverage Telemetry */}
          <text
            x={layout.plate.cx}
            y={isPortrait ? 22 : 30}
            textAnchor="middle"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
            fill="#0F172A"
            fontSize={isPortrait ? '15.5' : '17'}
            fontWeight="800"
          >
            {isAr ? 'آغار مولر هنتون — 90 مم' : 'Mueller-Hinton Agar (Ø 90 mm)'}
          </text>
          <text
            x={layout.plate.cx}
            y={isPortrait ? 40 : 49}
            textAnchor="middle"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
            fill={state.awaitingRotation ? '#0284C7' : '#475569'}
            fontSize={isPortrait ? '12.5' : '13.5'}
            fontWeight="700"
          >
            {state.lawnCoveragePct >= 100
              ? isAr
                ? 'السجادة البكتيرية مكتملة 100%'
                : 'Confluent Bacterial Lawn: 100% Complete'
              : state.awaitingRotation
                ? isAr
                  ? 'اسحب وأدِر الحافة 60° للممر التالي'
                  : 'Grab & Rotate Outer Rim 60° for Next Pass'
                : isAr
                  ? `الممر ${state.streakPass} من 3 · التغطية ${state.lawnCoveragePct}%`
                  : `Pass ${state.streakPass}/3 · Lawn Coverage ${state.lawnCoveragePct}%`}
          </text>

          {/* Subtle Outer Rotatable Rim Track (Interactive when awaitingRotation) */}
          <g
            data-testid="kirby-plate-rim-handle"
            onPointerDown={handleStartRimRotate}
            style={{ cursor: state.awaitingRotation ? 'grab' : 'default' }}
          >
            {/* Outer transparent hit ring */}
            <circle
              cx={layout.plate.cx}
              cy={layout.plate.cy}
              r={layout.plate.rimHitR}
              fill="transparent"
            />

            {/* Visual Rotatable Collar Ring */}
            <circle
              cx={layout.plate.cx}
              cy={layout.plate.cy}
              r={layout.plate.r + 12}
              fill="none"
              stroke={state.awaitingRotation ? '#0284C7' : '#E2E8F0'}
              strokeWidth={state.awaitingRotation ? '5' : '2'}
              strokeDasharray={state.awaitingRotation ? '10 6' : undefined}
            />

            {/* Rotated Plate Assembly */}
            <g
              transform={`rotate(${displayedPlateDeg}, ${layout.plate.cx}, ${layout.plate.cy})`}
              style={{
                transition: drag?.kind === 'rim' ? 'none' : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              {/* Tactile Rotation Grip Tabs at 0°, 120°, 240° */}
              {[0, 120, 240].map((deg) => (
                <g
                  key={deg}
                  transform={`rotate(${deg}, ${layout.plate.cx}, ${layout.plate.cy})`}
                >
                  <rect
                    x={layout.plate.cx + layout.plate.r + 3}
                    y={layout.plate.cy - 10}
                    width="15"
                    height="20"
                    rx="7"
                    fill={state.awaitingRotation ? '#0284C7' : '#CBD5E1'}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                </g>
              ))}

              {/* Glass Petri Dish Outer Wall */}
              <circle
                cx={layout.plate.cx}
                cy={layout.plate.cy}
                r={layout.plate.r + 3}
                fill="#F8FAFC"
                stroke="#94A3B8"
                strokeWidth="2.5"
              />
              {/* Translucent Mueller-Hinton Agar Surface */}
              <circle
                cx={layout.plate.cx}
                cy={layout.plate.cy}
                r={layout.plate.r - 3}
                fill="url(#kb-mha-agar-grad)"
                stroke="#D4BC7E"
                strokeWidth="1.5"
              />

              {/* Orientation Notch Marker on Plate Rim so Rotation is Visually Unmistakable */}
              <polygon
                points={`${layout.plate.cx},${layout.plate.cy - layout.plate.r + 2} ${layout.plate.cx - 6},${layout.plate.cy - layout.plate.r + 13} ${layout.plate.cx + 6},${layout.plate.cy - layout.plate.r + 13}`}
                fill="#0284C7"
                opacity="0.85"
              />

              {/* Painted Translucent Bacterial Lawn Passes (0°, 60°, 120°) */}
              <g clipPath="url(#kb-agar-clip)">
                {renderPassStreaks(0, 0)}
                {renderPassStreaks(1, -60)}
                {renderPassStreaks(2, -120)}
                {/* Subtle excess moisture droplets if user skipped squeezing */}
                {state.excessMoistureWarning && (
                  <g fill="#38BDF8" fillOpacity="0.45">
                    <circle cx={layout.plate.cx - 34} cy={layout.plate.cy - 22} r="6" />
                    <circle cx={layout.plate.cx + 28} cy={layout.plate.cy + 18} r="7" />
                    <circle cx={layout.plate.cx - 12} cy={layout.plate.cy + 36} r="5" />
                  </g>
                )}
              </g>
            </g>

            {/* Subtle Glowing Drop-Zone Ring ONLY when holding dipped swab */}
            {showAgarHint && (
              <circle
                cx={layout.plate.cx}
                cy={layout.plate.cy}
                r={layout.plate.r - 10}
                fill="none"
                stroke="#0EA5E9"
                strokeWidth="3"
                strokeDasharray="8 6"
                pointerEvents="none"
              />
            )}

            {/* Rotation Degree Cue Chip directly on rim handle when awaiting 60° turn */}
            {state.awaitingRotation && (
              <g pointerEvents="none">
                <rect
                  x={layout.plate.cx - 58}
                  y={layout.plate.cy - 18}
                  width="116"
                  height="36"
                  rx="18"
                  fill="#0F172A"
                  fillOpacity="0.88"
                />
                <text
                  x={layout.plate.cx}
                  y={layout.plate.cy + 5}
                  textAnchor="middle"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                  fill="#FFFFFF"
                  fontSize="14"
                  fontWeight="800"
                >
                  {isAr ? 'أدِر الطبق 60° ↻' : 'Rotate Rim 60° ↻'}
                </text>
              </g>
            )}
          </g>

          {/* 3-Pass Progress Bar Directly Below Plate */}
          <g>
            {[0, 1, 2].map((i) => {
              const barW = isPortrait ? 92 : 98;
              const gap = 10;
              const startX = layout.plate.cx - (barW * 3 + gap * 2) / 2;
              const bx = startX + i * (barW + gap);
              const by = layout.plate.cy + layout.plate.r + (isPortrait ? 20 : 26);
              const pct = state.passProgress[i];
              const done = pct >= 100;
              return (
                <g key={i}>
                  <rect
                    x={bx}
                    y={by}
                    width={barW}
                    height="9"
                    rx="4.5"
                    fill="#E2E8F0"
                  />
                  <rect
                    x={bx}
                    y={by}
                    width={barW * (pct / 100)}
                    height="9"
                    rx="4.5"
                    fill={done ? '#10B981' : '#0284C7'}
                  />
                  <text
                    x={bx + barW / 2}
                    y={by + 23}
                    textAnchor="middle"
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="isolate"
                    fill={done ? '#047857' : '#334155'}
                    fontSize="12.5"
                    fontWeight="800"
                  >
                    {isAr
                      ? `ممر ${i + 1} (${i * 60}°)`
                      : `Pass ${i + 1} (${i * 60}°)`}
                  </text>
                </g>
              );
            })}
          </g>

          {/* ==================== BOTTOM / RIGHT ZONE: REAGENTS & TOOLS TRAY ==================== */}
          <rect
            x={layout.tray.x}
            y={layout.tray.y}
            width={layout.tray.width}
            height={layout.tray.height}
            rx="18"
            fill="#F8FAFC"
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />
          <text
            x={layout.tray.x + layout.tray.width / 2}
            y={layout.tray.y + 24}
            textAnchor="middle"
            fill="#0F172A"
            fontSize="14.5"
            fontWeight="800"
          >
            {isAr ? 'أدوات التلقيح المعقمة' : 'Sterile Inoculation Tray'}
          </text>

          {/* 1. 0.5 McFarland Bacterial Suspension Tube (E. coli) */}
          <g data-testid="kirby-mcfarland-tube">
            {/* Tube Glass Body */}
            <rect
              x={layout.tube.cx - layout.tube.width / 2}
              y={layout.tube.cy - layout.tube.height / 2}
              width={layout.tube.width}
              height={layout.tube.height}
              rx={layout.tube.width / 2}
              fill="#FFFFFF"
              stroke="#64748B"
              strokeWidth="2.2"
            />
            {/* Open Tube Rim */}
            <ellipse
              cx={layout.tube.cx}
              cy={layout.tube.cy - layout.tube.height / 2 + 4}
              rx={layout.tube.width / 2 + 2}
              ry="6"
              fill="#E2E8F0"
              stroke="#64748B"
              strokeWidth="1.6"
            />

            {/* Inner Wall Squeeze Zone Highlight (ONLY while holding dipped unsqueezed swab) */}
            {showWallHint && (
              <rect
                x={layout.tube.cx - layout.tube.width / 2 + 3}
                y={layout.tube.cy - layout.tube.height / 2 + 12}
                width={layout.tube.width - 6}
                height={layout.tube.height * 0.44}
                rx="6"
                fill="#FEF3C7"
                fillOpacity="0.85"
                stroke="#F59E0B"
                strokeWidth="2.2"
                strokeDasharray="5 3"
              />
            )}

            {/* Turbid 0.5 McFarland Bacterial Suspension at bottom half */}
            <path
              d={`M ${layout.tube.cx - layout.tube.width / 2 + 3} ${layout.tube.cy + 4}
                  L ${layout.tube.cx + layout.tube.width / 2 - 3} ${layout.tube.cy + 4}
                  L ${layout.tube.cx + layout.tube.width / 2 - 3} ${layout.tube.cy + layout.tube.height / 2 - 14}
                  Q ${layout.tube.cx} ${layout.tube.cy + layout.tube.height / 2 + 4}
                    ${layout.tube.cx - layout.tube.width / 2 + 3} ${layout.tube.cy + layout.tube.height / 2 - 14}
                  Z`}
              fill="url(#kb-broth-grad)"
              stroke={showBrothHint ? '#0284C7' : '#7DD3FC'}
              strokeWidth={showBrothHint ? '2.8' : '1.4'}
            />
            {/* Subtle Turbid Suspension Speckles */}
            <g fill="#0284C7" opacity="0.32">
              <circle cx={layout.tube.cx - 8} cy={layout.tube.cy + 24} r="2.2" />
              <circle cx={layout.tube.cx + 7} cy={layout.tube.cy + 34} r="2" />
              <circle cx={layout.tube.cx - 3} cy={layout.tube.cy + 46} r="2.4" />
              <circle cx={layout.tube.cx + 9} cy={layout.tube.cy + 18} r="1.8" />
            </g>

            {/* Primary Label */}
            <text
              x={layout.tube.cx}
              y={layout.tube.cy + layout.tube.height / 2 + 20}
              textAnchor="middle"
              fill="#0F172A"
              fontSize="14.5"
              fontWeight="800"
            >
              0.5 McFarland
            </text>
            <text
              x={layout.tube.cx}
              y={layout.tube.cy + layout.tube.height / 2 + 36}
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
              fill={state.swabSqueezed ? '#047857' : '#475569'}
              fontSize="12.5"
              fontWeight="700"
            >
              {state.swabSqueezed
                ? isAr
                  ? 'تم عصر الجدار 100% ✓'
                  : 'Wall Squeezed 100% ✓'
                : state.swabDipped
                  ? isAr
                    ? `اعصر على الجدار (${state.wallSqueezePct}%)`
                    : `Press on Wall (${state.wallSqueezePct}%)`
                  : isAr
                    ? 'عزلة الإشريكية القولونية'
                    : 'E. coli Clinical Isolate'}
            </text>
          </g>

          {/* 2. Draggable Sterile Cotton Swab (Home Card + Active Tool) */}
          <g>
            {/* Resting Slot Card */}
            <rect
              x={layout.swabHome.x - 76}
              y={layout.swabHome.y - 68}
              width="152"
              height="136"
              rx="16"
              fill="#FFFFFF"
              stroke={holdingSwab ? '#0284C7' : '#CBD5E1'}
              strokeWidth="1.6"
              strokeDasharray={holdingSwab ? '5 4' : undefined}
            />
            <text
              x={layout.swabHome.x}
              y={layout.swabHome.y + 42}
              textAnchor="middle"
              fill="#0F172A"
              fontSize="14.5"
              fontWeight="800"
            >
              {isAr ? 'مسحة قطنية معقمة' : 'Sterile Swab'}
            </text>
            <text
              x={layout.swabHome.x}
              y={layout.swabHome.y + 59}
              textAnchor="middle"
              fill="#475569"
              fontSize="12.5"
              fontWeight="700"
            >
              {isAr ? 'اسحب واغمس ثم خطط' : 'Drag, Dip & Streak'}
            </text>
          </g>

          {/* Interactive Draggable Swab Element (Rendered Last so it Floats Above Everything) */}
          <g
            data-testid="kirby-sterile-swab"
            transform={`translate(${swabPos.x}, ${swabPos.y}) rotate(${holdingSwab ? -32 : -22})`}
            onPointerDown={handleStartSwab}
            style={{
              cursor: holdingSwab ? 'grabbing' : 'grab',
            }}
          >
            {/* Generous invisible thumb hit target */}
            <rect x="-36" y="-42" width="72" height="106" fill="transparent" />
            {/* Wooden/Plastic Applicator Shaft */}
            <rect
              x="-3"
              y="-64"
              width="6"
              height="68"
              rx="3"
              fill="#D97706"
              stroke="#92400E"
              strokeWidth="1.2"
            />
            {/* Cotton Swab Tip centered at (0, 0) for exact 1:1 tip hit-testing */}
            <ellipse
              cx="0"
              cy="4"
              rx="8.5"
              ry="14"
              fill={
                state.swabSqueezed
                  ? '#FEF3C7'
                  : state.swabDipped
                    ? '#BAE6FD'
                    : '#F8FAFC'
              }
              stroke={state.swabDipped ? '#0284C7' : '#94A3B8'}
              strokeWidth="2"
            />
            {/* Excess Broth Drip Indicator if dipped and NOT yet squeezed */}
            {state.swabDipped && !state.swabSqueezed && (
              <circle cx="0" cy="20" r="4" fill="#38BDF8" opacity="0.9" />
            )}
          </g>
        </svg>
      </div>

      {/* BOTTOM NAVIGATION CTA (Appears ONLY when 100% lawn coverage is complete — NAVIGATION category) */}
      {state.lawnCoveragePct >= 100 && (
        <div className="shrink-0 w-full flex justify-center pb-1">
          <button
            type="button"
            data-testid="kirby-proceed-scene2-btn"
            onClick={() => {
              labAudio.playClick();
              onProceedToScene2();
            }}
            className="h-11 px-6 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-extrabold inline-flex items-center gap-2 shadow-md cursor-pointer transition-transform active:scale-95"
          >
            <span>
              {isAr
                ? 'الانتقال إلى وضع أقراص المضادات والحضن'
                : 'Proceed to Disc Placement & Incubation'}
            </span>
            <ForwardIcon className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Subtle Rotation Hint Helper Banner on Desktop/Mobile (purely informational, zero buttons) */}
      {state.awaitingRotation && (
        <div className="shrink-0 flex items-center gap-2 text-xs font-extrabold text-sky-800 bg-sky-50 border border-sky-200 rounded-xl px-3.5 py-1.5">
          <RotateCw className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
          <span>
            {isAr
              ? 'أمسك الحافة الزرقاء للطبق واسحبها لتدوير الطبق 60° قبل التخطيط التالي.'
              : 'Grab the highlighted blue plate rim and drag to rotate the dish 60° before your next pass.'}
          </span>
        </div>
      )}
    </div>
  );
}

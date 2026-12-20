import React, { useRef, useState } from 'react';
import { CheckCircle2, ShieldAlert, ShieldCheck, Thermometer } from 'lucide-react';
import {
  IncubatorChamberId,
  STERILITY_FTM_TEMP_RANGE,
  STERILITY_INCUBATION_DAYS,
  STERILITY_TSB_TEMP_RANGE,
  SterilityState,
  SterilityTubeId,
  SterilityTubeObservations,
  SterilityVerdictId,
  areAllSterilityTubesInspected,
  computeTurbidityIntensity,
} from '../../engine/sterilityEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import {
  Point2D,
  TubeInspectTrackerState,
  advanceTubeSwirlInspect,
  clientToSvgPoint,
  createTubeInspectTracker,
  isPointInRect,
} from '../../utils/kineticPointer';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';

import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import {
  PORTRAIT_BENCH_VB,
  ZoneTransform,
  formatSvgTransform,
  mapLocalRectToRoot,
} from '../../utils/responsiveSvgLayout';

export interface SterilityScene3IncubationProps {
  state: SterilityState;
  observations: SterilityTubeObservations;
  onAssignTubeToChamber: (tube: 'ftm' | 'tsb', chamber: IncubatorChamberId) => void;
  onInspectTube: (tube: SterilityTubeId, tiltDeg: number) => void;
  onSubmitVerdict: (verdict: SterilityVerdictId) => void;
}

const DESKTOP_VB_W = 880;
const DESKTOP_VB_H = 380;

const CHAMBER_30_35_LOCAL = { x: 48, y: 58, width: 244, height: 266 };
const CHAMBER_20_25_LOCAL = { x: 588, y: 58, width: 244, height: 266 };

const FTM_RACK_HOME_DESKTOP: Point2D = { x: 392, y: 186 };
const TSB_RACK_HOME_DESKTOP: Point2D = { x: 488, y: 186 };

const INSPECT_POSITIONS_DESKTOP: Record<SterilityTubeId, Point2D> = {
  ftm: { x: 248, y: 196 },
  tsb: { x: 440, y: 196 },
  'neg-ctrl': { x: 632, y: 196 },
};

const INSPECT_POSITIONS_PORTRAIT: Record<SterilityTubeId, Point2D> = {
  ftm: { x: 80, y: 274 },
  tsb: { x: 210, y: 274 },
  'neg-ctrl': { x: 340, y: 274 },
};

/**
 * Scene 3 — 14-Day Incubation & Turbidity Inspection (USP <71>).
 * - Phase A: Drag inoculated FTM & TSB tubes directly into the 30–35 °C and 20–25 °C Incubators.
 * - Phase B: Accelerated 14-day incubation runs with live turbidity / pellicle / sediment growth.
 * - Phase C: Touch and gently tilt/swirl each tube directly against the optical contrast card
 *   to inspect for turbidity (عكارة), then choose final QC verdict (Sterile PASS vs Non-Sterile FAIL).
 */
export function SterilityScene3Incubation({
  state,
  observations,
  onAssignTubeToChamber,
  onInspectTube,
  onSubmitVerdict,
}: SterilityScene3IncubationProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();

  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_VB_W;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_VB_H;

  const inc30Xf: ZoneTransform = isPortrait
    ? { tx: -25, ty: -28, scale: 0.77 }
    : { tx: 0, ty: 0, scale: 1 };
  const inc20Xf: ZoneTransform = isPortrait
    ? { tx: -233, ty: -28, scale: 0.77 }
    : { tx: 0, ty: 0, scale: 1 };

  const chamber30Zone = mapLocalRectToRoot(CHAMBER_30_35_LOCAL, inc30Xf);
  const chamber20Zone = mapLocalRectToRoot(CHAMBER_20_25_LOCAL, inc20Xf);

  const ftmRackHome: Point2D = isPortrait ? { x: 142, y: 382 } : FTM_RACK_HOME_DESKTOP;
  const tsbRackHome: Point2D = isPortrait ? { x: 278, y: 382 } : TSB_RACK_HOME_DESKTOP;
  const inspectPositions = isPortrait ? INSPECT_POSITIONS_PORTRAIT : INSPECT_POSITIONS_DESKTOP;
  const tubeScale = isPortrait ? 1.12 : 1;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragTube, setDragTube] = useState<{
    tube: 'ftm' | 'tsb';
    pointerId: number;
    pos: Point2D;
  } | null>(null);

  const [swirlingTube, setSwirlingTube] = useState<{
    tube: SterilityTubeId;
    pointerId: number;
    originX: number;
  } | null>(null);
  const inspectTrackersRef = useRef<Record<SterilityTubeId, TubeInspectTrackerState>>({
    ftm: createTubeInspectTracker(),
    tsb: createTubeInspectTracker(),
    'neg-ctrl': createTubeInspectTracker(),
  });
  const [swirlAgitation, setSwirlAgitation] = useState<Record<SterilityTubeId, number>>({
    ftm: 0,
    tsb: 0,
    'neg-ctrl': 0,
  });

  const bothLoaded = state.ftmChamber !== null && state.tsbChamber !== null;
  const allInspected = areAllSterilityTubesInspected(state);

  // Phase A: Dragging tubes into Incubators
  const startTubeLoadDrag = (
    tube: 'ftm' | 'tsb',
    e: React.PointerEvent<SVGGElement>
  ) => {
    if (bothLoaded) return;
    e.preventDefault();
    e.stopPropagation();
    const svg = svgRef.current;
    safeSetPointerCapture(svg, e.pointerId);
    const pt = clientToSvgPoint(svg, e.clientX, e.clientY, e.pointerType, vbW, vbH);
    setDragTube({ tube, pointerId: e.pointerId, pos: pt });
    labAudio.playClick();
  };

  // Phase C: Direct Touch & Tilt/Swirl on each tube to inspect turbidity
  const startTubeSwirl = (
    tube: SterilityTubeId,
    e: React.PointerEvent<SVGGElement>
  ) => {
    if (!state.incubationComplete) return;
    e.preventDefault();
    e.stopPropagation();
    const svg = svgRef.current;
    safeSetPointerCapture(svg, e.pointerId);
    const pt = clientToSvgPoint(svg, e.clientX, e.clientY, e.pointerType, vbW, vbH);
    setSwirlingTube({ tube, pointerId: e.pointerId, originX: pt.x });
    labAudio.playGlassClink();
    onInspectTube(tube, state.tubeTiltDeg[tube] === 0 ? 12 : state.tubeTiltDeg[tube]);
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const pt = clientToSvgPoint(
      svgRef.current,
      e.clientX,
      e.clientY,
      e.pointerType,
      vbW,
      vbH
    );

    if (dragTube && dragTube.pointerId === e.pointerId) {
      setDragTube((prev) => (prev ? { ...prev, pos: pt } : null));
      return;
    }

    if (swirlingTube && swirlingTube.pointerId === e.pointerId) {
      const prevTracker = inspectTrackersRef.current[swirlingTube.tube];
      const nextTracker = advanceTubeSwirlInspect(
        prevTracker,
        pt,
        swirlingTube.originX,
        105
      );
      inspectTrackersRef.current[swirlingTube.tube] = nextTracker;
      setSwirlAgitation((prev) => ({
        ...prev,
        [swirlingTube.tube]: nextTracker.swirlPhase,
      }));
      onInspectTube(swirlingTube.tube, nextTracker.tiltDeg);
    }
  };

  const resetDrag = (pointerId?: number) => {
    if (pointerId !== undefined) {
      safeReleasePointerCapture(svgRef.current, pointerId);
    }
    setDragTube(null);
    setSwirlingTube(null);
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    safeReleasePointerCapture(svgRef.current, e.pointerId);

    if (dragTube && dragTube.pointerId === e.pointerId) {
      const dropPt = clientToSvgPoint(
        svgRef.current,
        e.clientX,
        e.clientY,
        e.pointerType,
        vbW,
        vbH
      );
      const over30Now = isPointInRect(dropPt, chamber30Zone);
      const over20Now = isPointInRect(dropPt, chamber20Zone);
      if (over30Now) {
        labAudio.playGlassClink();
        onAssignTubeToChamber(dragTube.tube, 'chamber-30-35');
      } else if (over20Now) {
        labAudio.playGlassClink();
        onAssignTubeToChamber(dragTube.tube, 'chamber-20-25');
      }
      setDragTube(null);
    }

    if (swirlingTube && swirlingTube.pointerId === e.pointerId) {
      setSwirlingTube(null);
    }
  };

  const over30 = dragTube !== null && isPointInRect(dragTube.pos, chamber30Zone);
  const over20 = dragTube !== null && isPointInRect(dragTube.pos, chamber20Zone);

  const renderCultureTubeSvg = (
    tubeId: SterilityTubeId,
    pos: Point2D,
    tiltDeg: number,
    showTurbidity: boolean,
    agitation: number,
    label: string,
    subLabel: string,
    inspected: boolean,
    onPointerDown?: (e: React.PointerEvent<SVGGElement>) => void,
    scale = 1
  ) => {
    const obs = observations[tubeId];
    const turbidity = showTurbidity ? computeTurbidityIntensity(state.incubationDay, obs) : 0;
    const isFtm = tubeId === 'ftm';
    const isNeg = tubeId === 'neg-ctrl';
    const brothBase = isFtm ? '#FDE68A' : isNeg ? '#BAE6FD' : '#FEF3C7';
    const tiltDelta = Math.min(1, Math.abs(tiltDeg) / 22);
    const motionShift = Math.sin(tiltDeg * 0.16 + agitation * 6);
    const isTurbid = turbidity > 0.05;

    return (
      <g
        key={tubeId}
        data-testid={`sterility-s3-tube-${tubeId}`}
        data-turbidity={turbidity.toFixed(2)}
        transform={`translate(${pos.x}, ${pos.y}) rotate(${tiltDeg}) scale(${scale})`}
        onPointerDown={onPointerDown}
        className={onPointerDown ? 'cursor-grab active:cursor-grabbing' : ''}
      >
        <rect x="-50" y="-118" width="100" height="252" fill="transparent" />
        {/* Sterile Cap */}
        <rect
          x="-24"
          y="-108"
          width="48"
          height="22"
          rx="6"
          fill={isFtm ? '#D97706' : isNeg ? '#475569' : '#0284C7'}
          stroke="#0F172A"
          strokeOpacity="0.3"
          strokeWidth="1.6"
        />
        {/* Glass Tube Body */}
        <path
          d="M-24 -86 L24 -86 L24 72 Q24 94 0 94 Q-24 94 -24 72 Z"
          fill={isTurbid ? 'rgba(248,250,252,0.16)' : 'rgba(255,255,255,0.08)'}
          stroke={inspected ? '#10B981' : '#CBD5E1'}
          strokeWidth="2.6"
        />
        {/* Liquid Broth Column — crystal clear for NEG CTRL / sterile so dark contrast lines show right through */}
        <path
          d="M-21 -34 L21 -34 L21 70 Q21 90 0 90 Q-21 90 -21 70 Z"
          fill={brothBase}
          opacity={isTurbid ? Math.min(0.92, 0.48 + turbidity * 0.44) : isNeg ? 0.24 : 0.34}
        />
        {/* Crisp meniscus edge */}
        <line
          x1="-21"
          y1={-34 + motionShift * (tiltDelta * 1.6)}
          x2="21"
          y2={-34 - motionShift * (tiltDelta * 1.6)}
          stroke={isTurbid ? '#FEFCE8' : '#E2E8F0'}
          strokeWidth={isTurbid ? '2.2' : '1.4'}
          opacity={isTurbid ? '0.9' : '0.58'}
        />
        {/* FTM Pink Resazurin Oxygen Zone at Top */}
        {isFtm && (
          <rect x="-21" y="-34" width="42" height="14" fill="#F472B6" opacity={isTurbid ? 0.36 : 0.54} />
        )}
        {/* Visual Turbidity Cloudiness / Pellicle / Flocculation / Swirling Sediment */}
        {isTurbid && (
          <g data-testid={`sterility-s3-turbidity-${tubeId}`} opacity={Math.min(1, turbidity)}>
            {/* Dense milky light-scatter veil obscuring background optical reference lines */}
            <path
              d="M-21 -34 L21 -34 L21 70 Q21 90 0 90 Q-21 90 -21 70 Z"
              fill="#F8FAFC"
              opacity={0.62 * turbidity}
            />
            <ellipse
              cx={motionShift * (2.5 + tiltDelta * 2)}
              cy="18"
              rx="18"
              ry="42"
              fill="#FEFCE8"
              opacity={0.34 * turbidity}
            />
            {obs === 'turbid-pellicle' && (
              <>
                {/* Thick floating surface pellicle ring reacting to tilt */}
                <ellipse
                  cx={motionShift * (2 + tiltDelta * 3)}
                  cy="-30"
                  rx="20"
                  ry={5.5 + tiltDelta * 1.5}
                  fill="#FEF9C3"
                  stroke="#CA8A04"
                  strokeWidth="1.6"
                />
                {/* Drifting wispy haze ribbons & suspended floccules */}
                {[
                  { cx: -7, cy: -8 - agitation * 8, rx: 6.5, ry: 3.2 },
                  { cx: 7, cy: 14 - agitation * 12, rx: 7.5, ry: 3.5 },
                  { cx: -4, cy: 36 - agitation * 16, rx: 8, ry: 3.8 },
                  { cx: 6, cy: 56 - agitation * 14, rx: 6, ry: 3.0 },
                ].map((f, idx) => (
                  <ellipse
                    key={idx}
                    cx={f.cx + motionShift * (3 + tiltDelta * 3.5) * (idx % 2 === 0 ? 1 : -1)}
                    cy={Math.max(-22, f.cy)}
                    rx={f.rx}
                    ry={f.ry}
                    fill="#FFFFFF"
                    opacity={0.78 + tiltDelta * 0.14}
                  />
                ))}
              </>
            )}
            {obs === 'turbid-sediment' && (
              <>
                {/* Dense creamy-white bottom pellet button that lifts when tilted/swirled */}
                <ellipse
                  cx={motionShift * (2.5 + tiltDelta * 4)}
                  cy={81 - (agitation + tiltDelta * 0.5) * 4}
                  rx={17 + tiltDelta * 2}
                  ry={Math.max(4.5, 8.5 - agitation * 2.8)}
                  fill="#F1F5F9"
                  stroke="#CBD5E1"
                  strokeWidth="1"
                  opacity="0.96"
                />
                {/* Rising plume of flocculent particles amplifying visual delta on tilt */}
                {[
                  { cx: -8, cy: 62 - agitation * 38 - tiltDelta * 18, r: 3.6 },
                  { cx: 6, cy: 54 - agitation * 32 - tiltDelta * 16, r: 3.2 },
                  { cx: -2, cy: 34 - agitation * 24 - tiltDelta * 14, r: 2.9 },
                  { cx: 10, cy: 68 - agitation * 42 - tiltDelta * 20, r: 2.7 },
                  { cx: -10, cy: 44 - agitation * 28 - tiltDelta * 14, r: 2.6 },
                  { cx: 2, cy: 18 - agitation * 18 - tiltDelta * 10, r: 2.4 },
                  { cx: -6, cy: 72 - agitation * 36 - tiltDelta * 22, r: 3.0 },
                ].map((p, idx) => (
                  <circle
                    key={idx}
                    cx={p.cx + motionShift * (3 + tiltDelta * 4.5)}
                    cy={Math.max(-24, p.cy)}
                    r={p.r}
                    fill="#FFFFFF"
                    opacity={0.86 + tiltDelta * 0.12}
                  />
                ))}
              </>
            )}
          </g>
        )}
        {/* Submerged Membrane Half inside FTM & TSB */}
        {!isNeg && (
          <path
            d="M-10 46 Q0 38 11 49 L7 68 Q-2 62 -11 67 Z"
            fill="#FFFFFF"
            opacity={isTurbid ? '0.45' : '0.68'}
          />
        )}
        {/* Subtle Glass Specular Highlight */}
        <line
          x1="-16"
          y1="-78"
          x2="-16"
          y2="68"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinecap="round"
          opacity={isTurbid ? '0.48' : '0.32'}
        />
        {/* Tube Code Tag */}
        <rect
          x={isPortrait ? -38 : -28}
          y="102"
          width={isPortrait ? 76 : 56}
          height={isPortrait ? 36 : 28}
          rx="7"
          fill={inspected ? '#ECFDF5' : '#FFFFFF'}
          stroke={inspected ? '#10B981' : '#CBD5E1'}
          strokeWidth="1.6"
        />
        <text
          x="0"
          y={isPortrait ? 119 : 117}
          textAnchor="middle"
          direction="ltr"
          unicodeBidi="isolate"
          fill="#0F172A"
          fontSize={isPortrait ? 13 : 10.5}
          fontFamily="JetBrains Mono, monospace"
          fontWeight="800"
        >
          {label}
        </text>
        <text
          x="0"
          y={isPortrait ? 133 : 128}
          textAnchor="middle"
          fill={inspected ? '#047857' : '#334155'}
          fontSize={isPortrait ? 11 : 8}
          fontWeight="700"
        >
          {inspected ? (isAr ? 'تم الفحص ✓' : 'Checked ✓') : subLabel}
        </text>
      </g>
    );
  };

  return (
    <div
      data-testid="sterility-scene-incubation"
      className="flex-1 min-h-0 w-full max-w-5xl mx-auto flex flex-col gap-2 overflow-y-auto overscroll-contain pb-6"
    >
      {/* Top Status Strip */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-1">
        <p
          data-testid="sterility-s3-hint"
          className="text-xs font-bold text-slate-800 leading-snug"
        >
          {!bothLoaded
            ? isAr
              ? 'اسحب أنبوب FTM إلى حاضنة 30–35 °C وأنبوب TSB إلى حاضنة 20–25 °C لبدء حضن 14 يوماً'
              : 'Drag FTM into the 30–35 °C Incubator and TSB into the 20–25 °C Incubator to start 14-day incubation'
            : !state.incubationComplete
              ? isAr
                ? `جاري الحضن المعجّل لمدة 14 يوماً — اليوم ${Math.round(state.incubationDay)} / ${STERILITY_INCUBATION_DAYS}...`
                : `Running accelerated 14-day incubation — Day ${Math.round(state.incubationDay)} / ${STERILITY_INCUBATION_DAYS}...`
              : !allInspected
                ? isAr
                  ? 'المس كل أنبوب وأمِله/حرّكه برفق أمام لوحة التباين لفحص العكارة (FTM و TSB والشاهد)'
                  : 'Touch and gently tilt/swirl each tube against the contrast backdrop to inspect for turbidity'
                : isAr
                  ? 'أكملت الفحص البصري لجميع الأنابيب — اختر قرار العقامة النهائي بالأسفل'
                  : 'All tubes inspected — submit your final Sterility QC Verdict below'}
        </p>

        <div
          dir="ltr"
          data-testid="sterility-day-readout"
          className="font-lab-mono text-xs font-extrabold text-sky-700 inline-flex items-center gap-1.5 tabular-nums shrink-0"
        >
          <Thermometer className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
          <span>
            DAY {Math.round(state.incubationDay)} / {STERILITY_INCUBATION_DAYS}
          </span>
        </div>
      </div>

      {/* HERO INTERACTIVE SVG STAGE (Incubators OR Day-14 Contrast Inspection Bench) */}
      <div
        data-tour="sterility-inspection-card"
        className="w-full min-h-[340px] sm:min-h-[320px] flex-1 rounded-3xl bg-white/92 border border-slate-200/90 shadow-xs overflow-hidden relative flex items-center justify-center touch-none"
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vbW} ${vbH}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerCancel={(e) => resetDrag(e.pointerId)}
          onLostPointerCapture={() => resetDrag()}
          className="w-full h-full touch-none select-none"
          role="application"
          aria-label={
            isAr
              ? 'حاضنات 14 يوماً وفحص العكارة للأنابيب'
              : '14-Day Incubators and Turbidity Tube Inspection Bench'
          }
        >
          {!state.incubationComplete ? (
            <>
              {/* ==================== PHASE A & B: DUAL INCUBATORS + DRAGGABLE TUBES ==================== */}
              <rect x="0" y="0" width={vbW} height={vbH} fill="#F8FAFC" />
              <rect
                x="0"
                y={isPortrait ? 248 : 318}
                width={vbW}
                height={isPortrait ? 312 : 62}
                fill="#E2E8F0"
              />

              {/* Left Incubator: 30-35 °C (FTM Bacteria) */}
              <g data-testid="sterility-incubator-30-35" transform={formatSvgTransform(inc30Xf)}>
                <rect
                  x={CHAMBER_30_35_LOCAL.x}
                  y={CHAMBER_30_35_LOCAL.y}
                  width={CHAMBER_30_35_LOCAL.width}
                  height={CHAMBER_30_35_LOCAL.height}
                  rx="20"
                  fill="#1E293B"
                  stroke={over30 ? '#F59E0B' : '#475569'}
                  strokeWidth={over30 ? '3.5' : '2.4'}
                />
                <rect x="66" y="72" width="208" height="36" rx="8" fill="#0F172A" />
                <text
                  x="170"
                  y="96"
                  textAnchor="middle"
                  direction="ltr"
                  unicodeBidi="isolate"
                  fill="#FBBF24"
                  fontSize={isPortrait ? 18 : 14}
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="800"
                >
                  {isPortrait ? STERILITY_FTM_TEMP_RANGE : `${STERILITY_FTM_TEMP_RANGE} · 32.5 °C`}
                </text>
                <rect
                  x="68"
                  y="118"
                  width="204"
                  height="172"
                  rx="12"
                  fill={over30 ? 'rgba(251,191,36,0.22)' : 'rgba(254,243,199,0.12)'}
                  stroke="#64748B"
                  strokeWidth="1.8"
                />
                {state.ftmChamber === 'chamber-30-35' && (
                  <g transform="translate(136, 206) scale(0.68)">
                    {renderCultureTubeSvg(
                      'ftm',
                      { x: 0, y: 0 },
                      0,
                      state.incubationStarted,
                      0,
                      'FTM',
                      '',
                      false
                    )}
                  </g>
                )}
                {state.tsbChamber === 'chamber-30-35' && (
                  <g transform="translate(204, 206) scale(0.68)">
                    {renderCultureTubeSvg(
                      'tsb',
                      { x: 0, y: 0 },
                      0,
                      state.incubationStarted,
                      0,
                      'TSB',
                      '',
                      false
                    )}
                  </g>
                )}
                <text
                  x="170"
                  y="312"
                  textAnchor="middle"
                  fill="#F8FAFC"
                  fontSize={isPortrait ? 17 : 11}
                  fontWeight="800"
                >
                  {isAr ? 'حاضنة FTM' : 'FTM Incubator'}
                </text>
              </g>

              {/* Right Incubator: 20-25 °C (TSB Fungi) */}
              <g data-testid="sterility-incubator-20-25" transform={formatSvgTransform(inc20Xf)}>
                <rect
                  x={CHAMBER_20_25_LOCAL.x}
                  y={CHAMBER_20_25_LOCAL.y}
                  width={CHAMBER_20_25_LOCAL.width}
                  height={CHAMBER_20_25_LOCAL.height}
                  rx="20"
                  fill="#1E293B"
                  stroke={over20 ? '#38BDF8' : '#475569'}
                  strokeWidth={over20 ? '3.5' : '2.4'}
                />
                <rect x="606" y="72" width="208" height="36" rx="8" fill="#0F172A" />
                <text
                  x="710"
                  y="96"
                  textAnchor="middle"
                  direction="ltr"
                  unicodeBidi="isolate"
                  fill="#38BDF8"
                  fontSize={isPortrait ? 18 : 14}
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="800"
                >
                  {isPortrait ? STERILITY_TSB_TEMP_RANGE : `${STERILITY_TSB_TEMP_RANGE} · 22.5 °C`}
                </text>
                <rect
                  x="608"
                  y="118"
                  width="204"
                  height="172"
                  rx="12"
                  fill={over20 ? 'rgba(56,189,248,0.22)' : 'rgba(224,242,254,0.12)'}
                  stroke="#64748B"
                  strokeWidth="1.8"
                />
                {state.ftmChamber === 'chamber-20-25' && (
                  <g transform="translate(676, 206) scale(0.68)">
                    {renderCultureTubeSvg(
                      'ftm',
                      { x: 0, y: 0 },
                      0,
                      state.incubationStarted,
                      0,
                      'FTM',
                      '',
                      false
                    )}
                  </g>
                )}
                {state.tsbChamber === 'chamber-20-25' && (
                  <g transform="translate(744, 206) scale(0.68)">
                    {renderCultureTubeSvg(
                      'tsb',
                      { x: 0, y: 0 },
                      0,
                      state.incubationStarted,
                      0,
                      'TSB',
                      '',
                      false
                    )}
                  </g>
                )}
                <text
                  x="710"
                  y="312"
                  textAnchor="middle"
                  fill="#F8FAFC"
                  fontSize={isPortrait ? 17 : 11}
                  fontWeight="800"
                >
                  {isAr ? 'حاضنة TSB' : 'TSB Incubator'}
                </text>
              </g>

              {/* Center/Bottom Bench Rack OR Accelerated 14-Day Progress Gauge */}
              {!bothLoaded ? (
                <g>
                  <rect
                    x={isPortrait ? 56 : 332}
                    y={isPortrait ? 454 : 260}
                    width={isPortrait ? 308 : 216}
                    height="36"
                    rx="10"
                    fill="#CBD5E1"
                    stroke="#64748B"
                    strokeWidth="2"
                  />
                  <text
                    x={isPortrait ? 210 : 440}
                    y={isPortrait ? 548 : 362}
                    textAnchor="middle"
                    fill="#0F172A"
                    fontSize={isPortrait ? 14.5 : 11.5}
                    fontWeight="800"
                  >
                    {isAr
                      ? 'اسحب الأنبوبين إلى الحاضنتين'
                      : 'Drag both tubes into their incubators'}
                  </text>

                  {/* Draggable FTM Tube */}
                  {state.ftmChamber === null &&
                    renderCultureTubeSvg(
                      'ftm',
                      dragTube?.tube === 'ftm' ? dragTube.pos : ftmRackHome,
                      dragTube?.tube === 'ftm' ? -8 : 0,
                      false,
                      0,
                      'FTM',
                      '30–35 °C',
                      false,
                      (e) => startTubeLoadDrag('ftm', e),
                      tubeScale
                    )}

                  {/* Draggable TSB Tube */}
                  {state.tsbChamber === null &&
                    renderCultureTubeSvg(
                      'tsb',
                      dragTube?.tube === 'tsb' ? dragTube.pos : tsbRackHome,
                      dragTube?.tube === 'tsb' ? 8 : 0,
                      false,
                      0,
                      'TSB',
                      '20–25 °C',
                      false,
                      (e) => startTubeLoadDrag('tsb', e),
                      tubeScale
                    )}
                </g>
              ) : (
                <g>
                  <rect
                    x={isPortrait ? 44 : 324}
                    y={isPortrait ? 290 : 128}
                    width={isPortrait ? 332 : 232}
                    height={isPortrait ? 190 : 128}
                    rx="18"
                    fill="#0F172A"
                    stroke="#38BDF8"
                    strokeWidth="2"
                  />
                  <text
                    x={isPortrait ? 210 : 440}
                    y={isPortrait ? 334 : 158}
                    textAnchor="middle"
                    fill="#CBD5E1"
                    fontSize={isPortrait ? 15 : 11}
                    fontWeight="700"
                  >
                    {isAr ? 'الحضن المعجّل (USP <71>)' : 'USP <71> INCUBATION'}
                  </text>
                  <text
                    x={isPortrait ? 210 : 440}
                    y={isPortrait ? 392 : 196}
                    textAnchor="middle"
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="isolate"
                    fill="#38BDF8"
                    fontSize={isPortrait ? 32 : 26}
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="800"
                  >
                    {isAr
                      ? `يوم ${Math.round(state.incubationDay)} / 14`
                      : `DAY ${Math.round(state.incubationDay)} / 14`}
                  </text>
                  <rect
                    x={isPortrait ? 76 : 348}
                    y={isPortrait ? 426 : 216}
                    width={isPortrait ? 268 : 184}
                    height="14"
                    rx="7"
                    fill="#1E293B"
                  />
                  <rect
                    x={isPortrait ? 76 : 348}
                    y={isPortrait ? 426 : 216}
                    width={Math.round(
                      (state.incubationDay / STERILITY_INCUBATION_DAYS) *
                        (isPortrait ? 268 : 184)
                    )}
                    height="14"
                    rx="7"
                    fill="#10B981"
                  />
                </g>
              )}
            </>
          ) : (
            <>
              {/* ==================== PHASE C: DAY 14 BLACK/WHITE CONTRAST INSPECTION BENCH ==================== */}
              <rect x="0" y="0" width={vbW} height={vbH} fill="#F8FAFC" />
              {/* Upper light/neutral band (header & tube caps only — does NOT wash out liquid reading zone) */}
              <rect
                x={isPortrait ? 14 : 86}
                y={isPortrait ? 18 : 24}
                width={isPortrait ? 392 : 708}
                height={isPortrait ? 204 : 130}
                rx="16"
                fill="#FFFFFF"
                stroke="#CBD5E1"
                strokeWidth="1.6"
              />
              {/* Lower matte dark/black inspection band positioned directly behind the broth reading zone */}
              <rect
                data-testid="sterility-dark-contrast-band"
                x={isPortrait ? 14 : 86}
                y={isPortrait ? 222 : 154}
                width={isPortrait ? 392 : 708}
                height={isPortrait ? 232 : 178}
                rx="16"
                fill="#0B1220"
                stroke="#334155"
                strokeWidth="1.8"
              />
              {/* Crisp optical reference lines & calibration ticks behind the broth (clear tube lets lines show through; turbidity hazes them) */}
              {(isPortrait ? [258, 290, 322, 354, 376] : [184, 210, 236, 262, 282]).map((ly) => (
                <g key={ly}>
                  <line
                    x1={isPortrait ? 28 : 112}
                    y1={ly}
                    x2={isPortrait ? 392 : 768}
                    y2={ly}
                    stroke="#E2E8F0"
                    strokeWidth="1.8"
                    opacity="0.28"
                  />
                  {/* Left & right calibration ticks */}
                  <line
                    x1={isPortrait ? 22 : 98}
                    y1={ly}
                    x2={isPortrait ? 34 : 112}
                    y2={ly}
                    stroke="#38BDF8"
                    strokeWidth="2"
                    opacity="0.55"
                  />
                  <line
                    x1={isPortrait ? 386 : 768}
                    y1={ly}
                    x2={isPortrait ? 398 : 782}
                    y2={ly}
                    stroke="#38BDF8"
                    strokeWidth="2"
                    opacity="0.55"
                  />
                </g>
              ))}
              {/* Subtle vertical optical hairlines centered behind each tube */}
              {(isPortrait ? [80, 210, 340] : [248, 440, 632]).map((lx) => (
                <line
                  key={lx}
                  x1={lx}
                  y1={isPortrait ? 238 : 168}
                  x2={lx}
                  y2={isPortrait ? 384 : 292}
                  stroke="#E2E8F0"
                  strokeWidth="1.6"
                  strokeDasharray="5 5"
                  opacity="0.22"
                />
              ))}
              <text
                x={isPortrait ? 210 : 440}
                y={isPortrait ? 48 : 50}
                textAnchor="middle"
                fill="#0F172A"
                fontSize={isPortrait ? 14.5 : 12.5}
                fontWeight="800"
              >
                {isPortrait
                  ? isAr
                    ? 'لوحة التباين (اليوم 14) — أمِل كل أنبوب'
                    : 'Day 14 Contrast — Tilt & inspect tubes'
                  : isAr
                    ? 'لوحة التباين البصري (اليوم 14) — المس وأمِل كل أنبوب لفحص العكارة'
                    : 'Day 14 Optical Contrast Backdrop — Touch & gently tilt/swirl each tube'}
              </text>
              <text
                x={isPortrait ? 210 : 440}
                y={isPortrait ? 70 : 70}
                textAnchor="middle"
                fill="#475569"
                fontSize={isPortrait ? 11.5 : 10}
                fontWeight="700"
              >
                {isAr
                  ? 'الشريط الداكن خلف السائل يكشف العكارة مقارنةً بالخطوط المرجعية والشاهد الصافي'
                  : 'Matte dark reading band reveals turbidity against reference lines vs clear NEG CTRL'}
              </text>

              {/* 3 Directly Touchable & Tiltable/Swirlable Culture Tubes */}
              {renderCultureTubeSvg(
                'ftm',
                inspectPositions.ftm,
                state.tubeTiltDeg.ftm,
                true,
                swirlAgitation.ftm,
                'FTM',
                isAr ? 'جاهز للفحص' : 'Tilt',
                state.inspectedTubes.ftm,
                (e) => startTubeSwirl('ftm', e),
                tubeScale
              )}
              {renderCultureTubeSvg(
                'tsb',
                inspectPositions.tsb,
                state.tubeTiltDeg.tsb,
                true,
                swirlAgitation.tsb,
                'TSB',
                isAr ? 'جاهز للفحص' : 'Tilt',
                state.inspectedTubes.tsb,
                (e) => startTubeSwirl('tsb', e),
                tubeScale
              )}
              {renderCultureTubeSvg(
                'neg-ctrl',
                inspectPositions['neg-ctrl'],
                state.tubeTiltDeg['neg-ctrl'],
                true,
                swirlAgitation['neg-ctrl'],
                'NEG CTRL',
                isAr ? 'شاهد صافٍ' : 'Clear ref',
                state.inspectedTubes['neg-ctrl'],
                (e) => startTubeSwirl('neg-ctrl', e),
                tubeScale
              )}

              <text
                x={isPortrait ? 210 : 440}
                y={isPortrait ? 526 : 362}
                textAnchor="middle"
                fill="#0F172A"
                fontSize={isPortrait ? 14.5 : 11.5}
                fontWeight="800"
              >
                {allInspected
                  ? isAr
                    ? 'تم فحص الأنابيب الثلاثة — أصدر القرار أدناه ✓'
                    : 'All 3 tubes inspected — submit verdict below ✓'
                  : isAr
                    ? `تم فحص ${Number(state.inspectedTubes.ftm) + Number(state.inspectedTubes.tsb) + Number(state.inspectedTubes['neg-ctrl'])} / 3 أنابيب`
                    : `Inspected ${Number(state.inspectedTubes.ftm) + Number(state.inspectedTubes.tsb) + Number(state.inspectedTubes['neg-ctrl'])} / 3 tubes`}
              </text>
            </>
          )}
        </svg>
      </div>

      {/* Final Scientific Verdict Buttons (Permitted under SCIENTIFIC_VERDICT policy) */}
      {state.incubationComplete && (
        <div
          data-testid="sterility-verdict-panel"
          className="shrink-0 grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 pb-2"
        >
          <button
            type="button"
            data-testid="sterility-verdict-pass-btn"
            onClick={() => onSubmitVerdict('pass')}
            className="h-12 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-all"
          >
            <ShieldCheck className="w-4.5 h-4.5 shrink-0" aria-hidden="true" />
            <span>
              {isAr
                ? 'عقيم — مطابق (Sterile PASS)'
                : 'Sterile — PASS (No Turbidity)'}
            </span>
          </button>

          <button
            type="button"
            data-testid="sterility-verdict-fail-btn"
            onClick={() => onSubmitVerdict('fail')}
            className="h-12 px-4 rounded-2xl bg-rose-600 hover:bg-rose-700 active:scale-[0.99] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-all"
          >
            <ShieldAlert className="w-4.5 h-4.5 shrink-0" aria-hidden="true" />
            <span>
              {isAr
                ? 'ملوث — غير مطابق (Non-Sterile FAIL)'
                : 'Non-Sterile — FAIL (Turbidity Detected)'}
            </span>
          </button>
        </div>
      )}

      {state.incubationComplete && allInspected && (
        <div className="shrink-0 flex items-center justify-center gap-1.5 text-[11px] font-bold text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            {isAr
              ? 'جميع الأنابيب جاهزة لإصدار تقرير USP <71>'
              : 'All tubes inspected — ready for USP <71> audit report'}
          </span>
        </div>
      )}
    </div>
  );
}

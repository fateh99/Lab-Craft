import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Pause, Play, ShieldAlert } from 'lucide-react';
import {
  DRYNESS_THRESHOLD_ML,
  FEED_TOTAL_ML,
  THERMOMETER_TOLERANCE_MM,
  computeDistillationCurve,
  getStage1CompletedCount,
  getThermometerPlacement,
  isCondenserHosesCorrect,
  isCondenserHosesReversed,
  type DistillationLleState,
  type HosePort,
  type ReceivingFlaskSlot,
} from './distillationLleEngine';
import { labAudio } from '../../utils/audio';

interface DistillationSetupStagesProps {
  mode: 'setup' | 'distill';
  state: DistillationLleState;
  isAr: boolean;
  showCue: boolean;
  setState: React.Dispatch<React.SetStateAction<DistillationLleState>>;
  onToast: (text: string, tone: 'sky' | 'emerald' | 'amber' | 'rose') => void;
}

type DragKind =
  | null
  | 'chips'
  | 'column'
  | 'thermometer_place'
  | 'thermometer_slide'
  | 'hose_in'
  | 'hose_out';

function clientToSvg(
  svg: SVGSVGElement | null,
  clientX: number,
  clientY: number
): { x: number; y: number } {
  if (!svg) return { x: 0, y: 0 };
  const ctm = svg.getScreenCTM();
  if (!ctm) return { x: 0, y: 0 };
  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const out = pt.matrixTransform(ctm.inverse());
  return { x: out.x, y: out.y };
}

export const DistillationSetupStages: React.FC<DistillationSetupStagesProps> = ({
  mode,
  state,
  isAr,
  showCue,
  setState,
  onToast,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const ghostRef = useRef<SVGGElement | null>(null);
  const thermSlideRef = useRef<SVGGElement | null>(null);
  const activeHosePathRef = useRef<SVGPathElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const dragPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragKindRef = useRef<DragKind>(null);
  const [draggingKind, setDraggingKind] = useState<DragKind>(null);
  const [liveThermMm, setLiveThermMm] = useState<number | null>(null);
  const [draggingDial, setDraggingDial] = useState(false);

  const stage1Count = getStage1CompletedCount(state);
  const hosesOk = isCondenserHosesCorrect(state.hoseInPort, state.hoseOutPort);
  const hosesRev = isCondenserHosesReversed(state.hoseInPort, state.hoseOutPort);
  const thermPos = getThermometerPlacement(state.thermometerOffsetMm);
  const heelMl = Math.max(0, FEED_TOTAL_ML - state.distilledMl);
  const displayedThermMm = liveThermMm ?? state.thermometerOffsetMm;
  const isSetup = mode === 'setup';
  const showTrainingCues = state.mode === 'training' && showCue;

  // Flush drag visual transform via rAF (zero React re-renders during drag)
  const scheduleGhostUpdate = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const kind = dragKindRef.current;
      const { x, y } = dragPosRef.current;
      if (!kind) return;

      if (kind === 'thermometer_slide' && thermSlideRef.current) {
        const clampedOffsetMm = Math.max(-18, Math.min(18, Math.round(((105 - y) / 24) * 18)));
        const dy = -clampedOffsetMm * 1.3;
        thermSlideRef.current.setAttribute('transform', `translate(0, ${dy})`);
      } else if ((kind === 'hose_in' || kind === 'hose_out') && activeHosePathRef.current) {
        const startX = kind === 'hose_in' ? 548 : 548;
        const startY = kind === 'hose_in' ? 286 : 254;
        const cx1 = (startX + x) * 0.5;
        const cy1 = Math.max(startY, y) + 36;
        activeHosePathRef.current.setAttribute(
          'd',
          `M ${startX} ${startY} Q ${cx1} ${cy1} ${x} ${y}`
        );
      } else if (ghostRef.current) {
        ghostRef.current.setAttribute('transform', `translate(${x}, ${y})`);
      }
    });
  }, []);

  const endDrag = useCallback(
    (clientX: number, clientY: number) => {
      const kind = dragKindRef.current;
      if (!kind) return;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      const p = clientToSvg(svgRef.current, clientX, clientY);

      if (kind === 'chips') {
        if (Math.hypot(p.x - 166, p.y - 210) < 76 || Math.hypot(p.x - 166, p.y - 245) < 76) {
          labAudio.playSuccess();
          setState((prev) => ({ ...prev, boilingChipsAdded: true }));
          onToast(
            isAr
              ? 'تمت إضافة أحجار الغليان داخل دورق 100 mL لمنع الفوران المفاجئ.'
              : 'Boiling chips added to the 100 mL RBF to prevent bumping.',
            'emerald'
          );
        }
      } else if (kind === 'column') {
        if (p.x > 95 && p.x < 245 && p.y > 70 && p.y < 230) {
          labAudio.playSuccess();
          setState((prev) => ({
            ...prev,
            columnAttached: true,
            keckClipCount: Math.max(prev.keckClipCount, 1),
          }));
          onToast(
            isAr
              ? `تم تركيب ${state.columnType === 'vigreux' ? 'عمود التجزئة Vigreux' : 'رأس التقطير البسيط'} وتثبيته بمشبك Keck.`
              : `${state.columnType === 'vigreux' ? 'Vigreux column' : 'Simple head'} mounted with Keck clip.`,
            'emerald'
          );
        }
      } else if (kind === 'thermometer_place') {
        if (p.x > 105 && p.x < 240 && p.y > 10 && p.y < 155) {
          labAudio.playSuccess();
          setState((prev) => ({
            ...prev,
            thermometerAttached: true,
            keckClipCount: Math.max(prev.keckClipCount, 2),
          }));
          onToast(
            isAr
              ? 'تم إدخال الترمومتر! اسحبه عمودياً لمحاذاة البصيلة مع الحافة السفلية للذراع الجانبي.'
              : 'Thermometer seated! Drag it vertically so the bulb aligns with the side-arm lower edge.',
            'sky'
          );
        }
      } else if (kind === 'thermometer_slide') {
        const nextMm = Math.max(-18, Math.min(18, Math.round(((105 - p.y) / 24) * 18)));
        const placed = getThermometerPlacement(nextMm);
        setState((prev) => ({ ...prev, thermometerOffsetMm: nextMm }));
        if (thermSlideRef.current) {
          thermSlideRef.current.setAttribute('transform', `translate(0, ${-nextMm * 1.3})`);
        }
        if (placed === 'optimal') {
          labAudio.playSuccess();
          onToast(
            isAr
              ? 'ممتاز! بصيلة الترمومتر محاذية تماماً للذراع الجانبي.'
              : 'Perfect! Thermometer bulb aligned with side-arm lower edge.',
            'emerald'
          );
        } else if (state.mode === 'training') {
          onToast(
            placed === 'too_high'
              ? isAr
                ? 'البصيلة مرتفعة قليلاً — اخفضها لمحاذاة تيار البخار.'
                : 'Bulb is too high — lower it to the vapor path.'
              : isAr
                ? 'البصيلة منخفضة قليلاً — ارفعها لمستوى الذراع الجانبي.'
                : 'Bulb is too low — raise it to the side-arm.',
            'amber'
          );
        }
      } else if (kind === 'hose_in' || kind === 'hose_out') {
        // Condenser nipples: bottom ≈ (274, 168), top ≈ (342, 134)
        const dBottom = Math.hypot(p.x - 274, p.y - 168);
        const dTop = Math.hypot(p.x - 342, p.y - 134);
        let chosen: HosePort | null = null;
        if (dBottom < 56 && dBottom <= dTop) chosen = 'bottom';
        else if (dTop < 56) chosen = 'top';

        if (chosen) {
          labAudio.playClick();
          setState((prev) => {
            const nextIn = kind === 'hose_in' ? chosen : prev.hoseInPort === chosen ? null : prev.hoseInPort;
            const nextOut = kind === 'hose_out' ? chosen : prev.hoseOutPort === chosen ? null : prev.hoseOutPort;
            return {
              ...prev,
              hoseInPort: nextIn,
              hoseOutPort: nextOut,
              keckClipCount: Math.max(prev.keckClipCount, 3),
            };
          });
          if (state.mode === 'training') {
            if ((kind === 'hose_in' && chosen === 'top') || (kind === 'hose_out' && chosen === 'bottom')) {
              labAudio.playError();
              onToast(
                isAr
                  ? 'انتبه! التوصيل المعكوس يترك جيوب هواء في غلاف المكثف: ماء الدخول (IN) يجب أن يكون أسفل.'
                  : 'Careful! Reversed flow traps air pockets: cooling water IN belongs at the bottom.',
                'amber'
              );
            } else {
              onToast(
                isAr
                  ? 'توصيل سليم ضد التيار (IN أسفل / OUT أعلى).'
                  : 'Counter-current connection set (IN bottom / OUT top).',
                'emerald'
              );
            }
          }
        }
      }

      dragKindRef.current = null;
      setDraggingKind(null);
      setLiveThermMm(null);
    },
    [isAr, onToast, setState, state.columnType, state.mode]
  );

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const kind = dragKindRef.current;
      if (!kind) return;
      const p = clientToSvg(svgRef.current, e.clientX, e.clientY);
      dragPosRef.current = p;
      if (kind === 'thermometer_slide') {
        setLiveThermMm(Math.max(-18, Math.min(18, Math.round(((105 - p.y) / 24) * 18))));
      }
      scheduleGhostUpdate();
    };
    const onUp = (e: PointerEvent) => {
      if (!dragKindRef.current) return;
      endDrag(e.clientX, e.clientY);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [endDrag, scheduleGhostUpdate]);

  const startDrag = (kind: DragKind, e: React.PointerEvent) => {
    if (!isSetup && kind !== 'thermometer_slide') return;
    e.preventDefault();
    e.stopPropagation();
    const p = clientToSvg(svgRef.current, e.clientX, e.clientY);
    dragPosRef.current = p;
    dragKindRef.current = kind;
    setDraggingKind(kind);
    if (kind === 'thermometer_slide') {
      setLiveThermMm(state.thermometerOffsetMm);
    }
    scheduleGhostUpdate();
  };

  const updateMantleDialFromPointer = (clientX: number, clientY: number, el: SVGSVGElement) => {
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const deg = (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
    const shifted = (deg + 225 + 360) % 360;
    const clamped = Math.max(0, Math.min(270, shifted));
    const pct = Math.round((clamped / 270) * 100);
    setState((prev) => ({ ...prev, mantleTempSetting: pct }));
  };

  // Precomputed ideal curve (Training Mode comparison only)
  const idealCurve = useMemo(
    () => computeDistillationCurve(state.caseConfig.ethanolFeedPct, 'vigreux', 0, FEED_TOTAL_ML),
    [state.caseConfig.ethanolFeedPct]
  );

  // Hose target endpoints
  const inEnd =
    state.hoseInPort === 'bottom'
      ? { x: 274, y: 168 }
      : state.hoseInPort === 'top'
        ? { x: 342, y: 134 }
        : null;
  const outEnd =
    state.hoseOutPort === 'bottom'
      ? { x: 274, y: 168 }
      : state.hoseOutPort === 'top'
        ? { x: 342, y: 134 }
        : null;

  const liquidHeight = Math.max(5, Math.min(34, (heelMl / FEED_TOTAL_ML) * 34));
  const vaporOpacity = state.distilling && state.mantleTempSetting >= 25 ? 0.55 : 0;
  const mantleGlow = state.mantleTempSetting / 100;

  // Receiving flask fill ratios
  const ethFill = Math.min(28, (state.collectedEthanolMl / 30) * 28);
  const trFill = Math.min(28, (state.collectedTransitionMl / 30) * 28);
  const wFill = Math.min(28, (state.collectedWaterMl / 30) * 28);

  const thermOffsetPx = -displayedThermMm * 1.3;

  // Live T vs V SVG Chart coordinates
  const chartW = 340;
  const chartH = 190;
  const padL = 42;
  const padR = 16;
  const padT = 16;
  const padB = 34;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;
  const mapX = (v: number) => padL + (Math.max(0, Math.min(50, v)) / 50) * innerW;
  const mapY = (t: number) => padT + innerH - ((Math.max(60, Math.min(110, t)) - 60) / 50) * innerH;

  const idealPath = idealCurve
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${mapX(pt.volumeMl).toFixed(1)} ${mapY(pt.trueTempC).toFixed(1)}`)
    .join(' ');
  const samplePath = state.curveSamples
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${mapX(pt.volumeMl).toFixed(1)} ${mapY(pt.observedTempC).toFixed(1)}`)
    .join(' ');

  return (
    <div className="space-y-3">
      {/* Main Photoreal-Inspired Fume Hood Glassware Workbench */}
      <div className="rounded-2xl border border-slate-300 bg-slate-900/5 overflow-hidden shadow-sm">
        <svg
          ref={svgRef}
          viewBox="0 0 600 330"
          preserveAspectRatio="xMidYMid meet"
          className={`w-full block select-none bg-slate-100 ${draggingKind ? 'touch-none' : 'touch-pan-y'}`}
          role="img"
          aria-label={isAr ? 'خزانة سحب الأبخرة ومنظومة التقطير التجزيئي' : 'Fume hood fractional distillation apparatus'}
        >
          <defs>
            <linearGradient id="hoodBackGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e2e8f0" />
              <stop offset="68%" stopColor="#cbd5e1" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>
            <linearGradient id="benchSurfaceGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
            <linearGradient id="glassTubeGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#bae6fd" stopOpacity="0.6" />
              <stop offset="28%" stopColor="#ffffff" stopOpacity="0.88" />
              <stop offset="72%" stopColor="#e0f2fe" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#64748b" stopOpacity="0.55" />
            </linearGradient>
            <radialGradient id="mantleHeatGlow" cx="50%" cy="35%" r="60%">
              <stop offset="0%" stopColor="#fb923c" stopOpacity={0.12 + mantleGlow * 0.65} />
              <stop offset="100%" stopColor="#ea580c" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="steelRodGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="45%" stopColor="#e2e8f0" />
              <stop offset="100%" stopColor="#334155" />
            </linearGradient>
            <linearGradient id="coolingWaterGrad" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.28" />
            </linearGradient>
          </defs>

          {/* Hood Interior Tile Backdrop */}
          <rect x="0" y="0" width="600" height="270" fill="url(#hoodBackGrad)" />
          {/* Subtle tile grid */}
          {Array.from({ length: 11 }).map((_, i) => (
            <line key={`vx-${i}`} x1={i * 58} y1="0" x2={i * 58} y2="270" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1" />
          ))}
          {Array.from({ length: 6 }).map((_, i) => (
            <line key={`hy-${i}`} x1="0" y1={i * 48} x2="600" y2={i * 48} stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1" />
          ))}
          {/* Hood side frame */}
          <rect x="0" y="0" width="12" height="270" fill="#475569" />
          <rect x="588" y="0" width="12" height="270" fill="#475569" />

          {/* Header Bar inside Hood (Clean Arabic + isolated LTR unit) */}
          <rect x="20" y="10" width="268" height="28" rx="9" fill="#0f172a" fillOpacity="0.88" />
          <text x="154" y="28" fontSize="10.5" fontWeight="800" fill="#f8fafc" textAnchor="middle">
            {isAr ? (
              <>
                خزانة سحب الأبخرة · تركيب دورق{' '}
                <tspan direction="ltr">100 mL</tspan>
              </>
            ) : (
              <tspan direction="ltr">Fume Hood · 100 mL RBF Setup</tspan>
            )}
          </text>

          {/* Honest Status Pill */}
          <rect
            x="488"
            y="10"
            width="92"
            height="28"
            rx="14"
            fill={stage1Count === 5 ? '#059669' : '#0f172a'}
            fillOpacity={stage1Count === 5 ? 0.95 : 0.85}
          />
          <text x="534" y="28" fontSize="10.5" fontWeight="800" fill="#ffffff" textAnchor="middle">
            {isAr ? (
              <>
                <tspan direction="ltr">{`${stage1Count}/5`}</tspan> مكتمل
              </>
            ) : (
              <tspan direction="ltr">{`${stage1Count}/5 Done`}</tspan>
            )}
          </text>

          {/* Grounded Countertop Slate */}
          <rect x="0" y="268" width="600" height="62" fill="url(#benchSurfaceGrad)" />
          <line x1="0" y1="268" x2="600" y2="268" stroke="#64748b" strokeWidth="2" />

          {/* Retort Stand Bases & Vertical Rods */}
          <rect x="86" y="260" width="142" height="10" rx="3" fill="#1e293b" stroke="#475569" strokeWidth="1" />
          <rect x="108" y="48" width="8" height="214" rx="3" fill="url(#steelRodGrad)" />
          <rect x="380" y="260" width="110" height="10" rx="3" fill="#1e293b" stroke="#475569" strokeWidth="1" />
          <rect x="442" y="72" width="7" height="190" rx="3" fill="url(#steelRodGrad)" />

          {/* Heating Mantle Body + Heat Coils */}
          <ellipse cx="166" cy="242" rx="46" ry="18" fill="url(#mantleHeatGlow)" />
          <path
            d="M 122 232 Q 122 266 166 266 Q 210 266 210 232 Z"
            fill="#1e293b"
            stroke={state.mantleTempSetting >= 25 ? '#f97316' : '#475569'}
            strokeWidth="2.2"
          />
          <rect x="132" y="246" width="68" height="12" rx="4" fill="#0f172a" />
          <circle cx="144" cy="252" r="3" fill={state.distilling ? '#f97316' : '#38bdf8'} />
          <text x="174" y="255" fontSize="8.5" fontWeight="800" fill="#f8fafc" textAnchor="middle" direction="ltr">
            {`${Math.round(state.potTempC)}°C`}
          </text>

          {/* 100 mL Round-Bottom Flask (RBF) */}
          <g>
            {/* Neck */}
            <rect x="155" y="182" width="22" height="22" fill="url(#glassTubeGrad)" stroke="#64748b" strokeWidth="1.5" />
            {/* Bulb */}
            <circle cx="166" cy="224" r="32" fill="url(#glassTubeGrad)" stroke="#475569" strokeWidth="1.8" />
            {/* Liquid heel inside RBF */}
            <clipPath id="rbfClip">
              <circle cx="166" cy="224" r="30" />
            </clipPath>
            <g clipPath="url(#rbfClip)">
              <rect
                x="132"
                y={255 - liquidHeight}
                width="68"
                height={liquidHeight + 6}
                fill="#38bdf8"
                fillOpacity="0.62"
              />
              {/* Boiling bubbles */}
              {state.distilling && state.mantleTempSetting >= 25 && (
                <>
                  <circle cx="154" cy={246 - (state.distilledMl * 7) % 14} r="2.6" fill="#ffffff" opacity="0.85" />
                  <circle cx="169" cy={242 - (state.distilledMl * 11) % 16} r="2.1" fill="#ffffff" opacity="0.8" />
                  <circle cx="180" cy={249 - (state.distilledMl * 5) % 12} r="3" fill="#ffffff" opacity="0.7" />
                </>
              )}
              {/* Boiling chips resting at bottom */}
              {state.boilingChipsAdded && (
                <>
                  <polygon points="154,251 159,246 163,252" fill="#475569" />
                  <polygon points="164,252 169,247 173,252" fill="#334155" />
                  <polygon points="173,250 177,246 181,251" fill="#64748b" />
                </>
              )}
            </g>
            {/* Specular highlight */}
            <path d="M 145 212 Q 143 224 150 236" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.75" />
            {/* Drop cue for boiling chips */}
            {isSetup && !state.boilingChipsAdded && showTrainingCues && (
              <circle cx="166" cy="212" r="24" fill="none" stroke="#f59e0b" strokeWidth="2.5" strokeDasharray="5 4" />
            )}
          </g>

          {/* Bosshead Clamp to RBF Neck */}
          <rect x="114" y="190" width="42" height="7" rx="2" fill="#334155" />
          <rect x="106" y="186" width="12" height="15" rx="2" fill="#0f172a" />

          {/* Column Mount Zone (Vigreux or Simple) */}
          {!state.columnAttached ? (
            <g opacity="0.75">
              <rect
                x="153"
                y="114"
                width="26"
                height="66"
                rx="4"
                fill="none"
                stroke={showTrainingCues ? '#0ea5e9' : '#64748b'}
                strokeWidth="2"
                strokeDasharray="5 4"
              />
              <text x="166" y="150" fontSize="8.5" fontWeight="800" fill="#334155" textAnchor="middle">
                {isAr ? 'اسحب العمود' : 'Column'}
              </text>
            </g>
          ) : (
            <g>
              <rect x="155" y="114" width="22" height="68" fill="url(#glassTubeGrad)" stroke="#475569" strokeWidth="1.6" />
              {/* Vigreux indentations */}
              {state.columnType === 'vigreux' &&
                [126, 138, 150, 162, 174].map((vy, i) => (
                  <g key={vy}>
                    <line
                      x1={i % 2 === 0 ? 156 : 176}
                      y1={vy}
                      x2={i % 2 === 0 ? 166 : 166}
                      y2={vy + 4}
                      stroke="#64748b"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </g>
                ))}
              {/* Blue Keck clip at bottom joint */}
              <rect x="151" y="177" width="30" height="7" rx="2.5" fill="#0284c7" stroke="#0369a1" strokeWidth="1" />
              {/* Rising vapor shimmer */}
              {vaporOpacity > 0 && (
                <rect x="158" y="114" width="16" height="68" fill="#ffffff" opacity={vaporOpacity * 0.65} />
              )}
            </g>
          )}

          {/* 3-Way Distillation Adapter Head */}
          <g>
            {/* Main vertical head */}
            <rect x="155" y="76" width="22" height="40" fill="url(#glassTubeGrad)" stroke="#475569" strokeWidth="1.6" />
            {/* Side-arm going toward condenser */}
            <path d="M 176 94 L 246 122 L 240 134 L 176 110 Z" fill="url(#glassTubeGrad)" stroke="#475569" strokeWidth="1.5" />
            {/* Side-arm reference tick line (lower edge target) */}
            <line x1="142" y1="106" x2="188" y2="106" stroke="#0284c7" strokeWidth="1.2" strokeDasharray="3 2" opacity={state.mode === 'training' ? 0.85 : 0.35} />
            {/* Keck clip between column & head */}
            {state.columnAttached && (
              <rect x="151" y="111" width="30" height="7" rx="2.5" fill="#0284c7" stroke="#0369a1" strokeWidth="1" />
            )}
          </g>

          {/* Thermometer (draggable onto head, then draggable vertically!) */}
          {!state.thermometerAttached ? (
            <rect
              x="159"
              y="40"
              width="14"
              height="36"
              rx="4"
              fill="none"
              stroke={showTrainingCues ? '#0ea5e9' : '#64748b'}
              strokeWidth="1.8"
              strokeDasharray="4 3"
            />
          ) : (
            <g
              ref={thermSlideRef}
              transform={`translate(0, ${thermOffsetPx})`}
              onPointerDown={(e) => startDrag('thermometer_slide', e)}
              className="cursor-ns-resize"
              style={{ touchAction: 'none' }}
              data-testid="distill-thermometer-group"
            >
              {/* Generous invisible hitbox */}
              <rect x="144" y="24" width="44" height="100" fill="transparent" />
              {/* Black adapter cap */}
              <rect x="157" y="70" width="18" height="8" rx="2" fill="#1e293b" />
              {/* Glass stem */}
              <rect x="163" y="26" width="6" height="78" rx="3" fill="#ffffff" stroke="#475569" strokeWidth="1.2" />
              {/* Red alcohol column */}
              <rect x="165" y="42" width="2" height="62" fill="#ef4444" />
              {/* Bulb */}
              <circle
                cx="166"
                cy="106"
                r="4.5"
                fill={
                  state.mode === 'training' && thermPos === 'optimal' ? '#10b981' : '#ef4444'
                }
                stroke="#1e293b"
                strokeWidth="0.9"
              />
              {/* Clean Arabic tooltip shown ONLY while dragging in Training Mode */}
              {draggingKind === 'thermometer_slide' && state.mode === 'training' && (
                <g transform="translate(194, 86)">
                  <rect x="0" y="-12" width="108" height="24" rx="7" fill="#0f172a" fillOpacity="0.92" />
                  <text x="54" y="4" fontSize="9.5" fontWeight="800" fill="#f8fafc" textAnchor="middle">
                    {Math.abs(displayedThermMm) <= THERMOMETER_TOLERANCE_MM
                      ? isAr
                        ? 'محاذاة مثالية ✓'
                        : 'Optimal ✓'
                      : displayedThermMm > 0
                        ? isAr
                          ? 'مرتفع — اخفضه'
                          : 'Too high — lower'
                        : isAr
                          ? 'منخفض — ارفعه'
                          : 'Too low — raise'}
                  </text>
                </g>
              )}
            </g>
          )}

          {/* Liebig Jacketed Condenser */}
          <g transform="rotate(24 304 150)">
            {/* Outer water jacket */}
            <rect x="242" y="132" width="128" height="28" rx="6" fill={hosesOk ? 'url(#coolingWaterGrad)' : '#e2e8f0'} fillOpacity={hosesOk ? 0.92 : 0.42} stroke="#475569" strokeWidth="1.6" />
            {/* Reversed-flow trapped air bubble warning */}
            {hosesRev && (
              <ellipse cx="305" cy="139" rx="34" ry="5" fill="#ffffff" fillOpacity="0.82" stroke="#f59e0b" strokeWidth="1" />
            )}
            {/* Inner vapor tube */}
            <rect x="228" y="141" width="156" height="10" fill="url(#glassTubeGrad)" stroke="#475569" strokeWidth="1.3" />
            {/* Condensing droplets when distilling */}
            {state.distilling && state.mantleTempSetting >= 25 && (
              <circle cx={255 + ((state.distilledMl * 19) % 110)} cy="146" r="2.6" fill="#0284c7" />
            )}
            {/* Bottom & Top Water Nipples */}
            <rect x="260" y="160" width="9" height="14" rx="2" fill="#e0f2fe" stroke="#475569" strokeWidth="1.2" />
            <rect x="336" y="118" width="9" height="14" rx="2" fill="#e0f2fe" stroke="#475569" strokeWidth="1.2" />
          </g>
          {/* Condenser stand clamp */}
          <rect x="312" y="150" width="132" height="6" rx="2" fill="#334155" />
          <rect x="440" y="145" width="11" height="16" rx="2" fill="#0f172a" />

          {/* Vacuum / Vent Receiving Adapter + Stopper */}
          <g>
            <path d="M 380 174 L 408 188 L 408 214 L 398 214 L 398 194 L 374 182 Z" fill="url(#glassTubeGrad)" stroke="#475569" strokeWidth="1.5" />
            {/* Side vent nozzle */}
            <rect x="408" y="188" width="16" height="8" rx="2" fill="#e0f2fe" stroke="#475569" strokeWidth="1.3" />
            {/* Clickable Vent Toggle directly on adapter */}
            <g
              onClick={() => {
                labAudio.playClick();
                setState((prev) => ({
                  ...prev,
                  ventOpen: prev.ventVerified ? !prev.ventOpen : true,
                  ventVerified: true,
                }));
              }}
              className="cursor-pointer"
              data-testid="distill-vent-toggle"
            >
              <rect x="404" y="166" width="98" height="44" fill="transparent" />
              {!state.ventOpen && (
                <rect x="422" y="186" width="8" height="12" rx="2" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1" />
              )}
              <rect
                x="432"
                y="178"
                width="82"
                height="24"
                rx="7"
                fill={state.ventOpen ? (state.ventVerified ? '#059669' : '#0284c7') : '#dc2626'}
                stroke="#ffffff"
                strokeWidth="1.2"
              />
              <text x="473" y="194" fontSize="9.2" fontWeight="800" fill="#ffffff" textAnchor="middle">
                {state.ventOpen
                  ? state.ventVerified
                    ? isAr
                      ? 'تنفيس مفتوح ✓'
                      : 'Vent Open ✓'
                    : isAr
                      ? 'تحقّق التنفيس'
                      : 'Check Vent'
                  : isAr
                    ? 'مغلق ⚠'
                    : 'CLOSED ⚠'}
              </text>
            </g>
          </g>

          {/* Drip tip into active receiving flask */}
          {state.distilling && state.mantleTempSetting >= 25 && (
            <circle cx="403" cy={216 + ((state.distilledMl * 17) % 16)} r="2.6" fill="#0ea5e9" />
          )}

          {/* Receiving Erlenmeyer Flasks (tap to slide under adapter tip) */}
          {([
            { id: 'ethanol' as ReceivingFlaskSlot, fill: ethFill, color: '#38bdf8', labelAr: 'إيثانول', labelEn: 'EtOH', dx: -44 },
            { id: 'transition' as ReceivingFlaskSlot, fill: trFill, color: '#818cf8', labelAr: 'انتقالي', labelEn: 'Trans', dx: 0 },
            { id: 'water' as ReceivingFlaskSlot, fill: wFill, color: '#0ea5e9', labelAr: 'ماء', labelEn: 'H₂O', dx: 44 },
          ]).map((f) => {
            const active = state.activeReceivingFlask === f.id;
            const fx = active ? 403 : 403 + f.dx + (f.dx > 0 ? 18 : -18);
            const fy = active ? 256 : 262;
            const scale = active ? 1 : 0.78;
            return (
              <g
                key={f.id}
                transform={`translate(${fx}, ${fy}) scale(${scale})`}
                onClick={() => {
                  labAudio.playClick();
                  setState((prev) => ({ ...prev, activeReceivingFlask: f.id }));
                }}
                className="cursor-pointer"
                opacity={active ? 1 : 0.72}
              >
                <path
                  d="M -7 -36 L 7 -36 L 7 -22 L 22 4 Q 24 8 18 8 L -18 8 Q -24 8 -22 4 L -7 -22 Z"
                  fill="url(#glassTubeGrad)"
                  stroke={active ? '#0284c7' : '#475569'}
                  strokeWidth={active ? 2 : 1.3}
                />
                {f.fill > 0.5 && (
                  <path
                    d={`M -${Math.min(18, 8 + f.fill * 0.45)} ${6 - f.fill} L ${Math.min(18, 8 + f.fill * 0.45)} ${6 - f.fill} L 20 6 L -20 6 Z`}
                    fill={f.color}
                    fillOpacity="0.65"
                  />
                )}
                <text x="0" y="21" fontSize="9.2" fontWeight="800" fill="#f8fafc" textAnchor="middle">
                  {isAr ? f.labelAr : f.labelEn}
                </text>
              </g>
            );
          })}

          {/* Connected Cooling Water Hoses */}
          {inEnd && (
            <path
              d={`M 548 286 Q 450 288 ${inEnd.x} ${inEnd.y}`}
              fill="none"
              stroke="#0284c7"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          )}
          {outEnd && (
            <path
              d={`M 548 254 Q 470 218 ${outEnd.x} ${outEnd.y}`}
              fill="none"
              stroke="#ef4444"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          )}

          {/* Live dragged hose preview (zero React re-renders!) */}
          {(draggingKind === 'hose_in' || draggingKind === 'hose_out') && (
            <path
              ref={activeHosePathRef}
              fill="none"
              stroke={draggingKind === 'hose_in' ? '#0284c7' : '#ef4444'}
              strokeWidth="4.5"
              strokeDasharray="6 4"
              strokeLinecap="round"
            />
          )}

          {/* Water Manifold Valves on Right Bench Edge */}
          <g>
            <g
              onPointerDown={(e) => startDrag('hose_in', e)}
              className="cursor-grab active:cursor-grabbing"
              style={{ touchAction: 'none' }}
              data-testid="distill-hose-in-source"
            >
              <rect x="514" y="272" width="76" height="32" rx="8" fill="#0284c7" stroke="#e0f2fe" strokeWidth="1.5" />
              <text x="552" y="292" fontSize="9.5" fontWeight="900" fill="#ffffff" textAnchor="middle" direction="ltr">
                {inEnd ? 'IN ✓' : 'IN ⟵'}
              </text>
            </g>
            <g
              onPointerDown={(e) => startDrag('hose_out', e)}
              className="cursor-grab active:cursor-grabbing"
              style={{ touchAction: 'none' }}
              data-testid="distill-hose-out-source"
            >
              <rect x="514" y="236" width="76" height="32" rx="8" fill="#dc2626" stroke="#fee2e2" strokeWidth="1.5" />
              <text x="552" y="256" fontSize="9.5" fontWeight="900" fill="#ffffff" textAnchor="middle" direction="ltr">
                {outEnd ? 'OUT ✓' : 'OUT ⟵'}
              </text>
            </g>
          </g>

          {/* Left Bench Tray for Draggable Tools (Stage 1) */}
          {isSetup && (
            <g>
              {/* Boiling Chips Jar */}
              <g
                transform="translate(46, 276)"
                onPointerDown={(e) => {
                  if (!state.boilingChipsAdded) startDrag('chips', e);
                }}
                className={state.boilingChipsAdded ? 'opacity-45' : 'cursor-grab active:cursor-grabbing'}
                style={{ touchAction: 'none' }}
                data-testid="distill-chips-jar"
              >
                <rect x="-26" y="-8" width="52" height="44" rx="8" fill={state.boilingChipsAdded ? '#064e3b' : '#1e293b'} stroke={state.boilingChipsAdded ? '#34d399' : '#94a3b8'} strokeWidth="1.5" />
                <polygon points="-8,14 -3,8 3,15" fill="#cbd5e1" />
                <polygon points="3,16 9,9 14,17" fill="#94a3b8" />
                <text x="0" y="30" fontSize="8.6" fontWeight="800" fill="#f8fafc" textAnchor="middle">
                  {state.boilingChipsAdded ? (isAr ? '✓ أُضيفت' : '✓ Added') : isAr ? 'أحجار غليان' : 'Chips'}
                </text>
              </g>

              {/* Draggable Column */}
              <g
                transform="translate(114, 276)"
                onPointerDown={(e) => {
                  if (!state.columnAttached) startDrag('column', e);
                }}
                className={state.columnAttached ? 'opacity-45' : 'cursor-grab active:cursor-grabbing'}
                style={{ touchAction: 'none' }}
                data-testid="distill-column-source"
              >
                <rect x="-32" y="-8" width="64" height="44" rx="8" fill={state.columnAttached ? '#064e3b' : '#1e293b'} stroke={state.columnAttached ? '#34d399' : '#38bdf8'} strokeWidth="1.5" />
                <rect x="-6" y="-2" width="12" height="20" rx="2" fill="#e0f2fe" stroke="#475569" strokeWidth="1" />
                <text x="0" y="30" fontSize="8.4" fontWeight="800" fill="#f8fafc" textAnchor="middle">
                  {state.columnAttached
                    ? isAr ? '✓ مُركّب' : '✓ Set'
                    : state.columnType === 'vigreux'
                      ? 'Vigreux'
                      : isAr ? 'بسيط' : 'Simple'}
                </text>
              </g>

              {/* Draggable Thermometer */}
              <g
                transform="translate(186, 276)"
                onPointerDown={(e) => {
                  if (!state.thermometerAttached) startDrag('thermometer_place', e);
                }}
                className={state.thermometerAttached ? 'opacity-45' : 'cursor-grab active:cursor-grabbing'}
                style={{ touchAction: 'none' }}
                data-testid="distill-therm-source"
              >
                <rect x="-32" y="-8" width="64" height="44" rx="8" fill={state.thermometerAttached ? '#064e3b' : '#1e293b'} stroke={state.thermometerAttached ? '#34d399' : '#f87171'} strokeWidth="1.5" />
                <rect x="-2.5" y="-2" width="5" height="17" rx="2" fill="#ffffff" stroke="#475569" strokeWidth="0.8" />
                <circle cx="0" cy="17" r="3" fill="#ef4444" />
                <text x="0" y="30" fontSize="8.6" fontWeight="800" fill="#f8fafc" textAnchor="middle">
                  {state.thermometerAttached ? (isAr ? '✓ مُثبّت' : '✓ Set') : isAr ? 'ترمومتر' : 'Therm.'}
                </text>
              </g>
            </g>
          )}

          {/* Dragged Ghost Tool (no drop-shadow filter for silky 60fps!) */}
          {(draggingKind === 'chips' || draggingKind === 'column' || draggingKind === 'thermometer_place') && (
            <g ref={ghostRef} pointerEvents="none">
              {draggingKind === 'chips' && (
                <g>
                  <polygon points="-10,6 -4,-4 4,8" fill="#475569" stroke="#f8fafc" strokeWidth="1" />
                  <polygon points="2,8 8,-2 13,8" fill="#64748b" stroke="#f8fafc" strokeWidth="1" />
                </g>
              )}
              {draggingKind === 'column' && (
                <rect x="-11" y="-30" width="22" height="60" rx="4" fill="#bae6fd" fillOpacity="0.88" stroke="#0284c7" strokeWidth="2" />
              )}
              {draggingKind === 'thermometer_place' && (
                <g>
                  <rect x="-3" y="-26" width="6" height="44" rx="3" fill="#ffffff" stroke="#dc2626" strokeWidth="1.5" />
                  <circle cx="0" cy="19" r="5" fill="#ef4444" />
                </g>
              )}
            </g>
          )}
        </svg>

        {/* Compact Stage 1 Mode Switch Bar */}
        {isSetup && (
          <div className="bg-slate-50 border-t border-slate-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <p className="font-bold text-slate-600">
              {isAr
                ? 'اسحب الأحجار والعمود والترمومتر وخراطيم IN/OUT مباشرة إلى الزجاجيات.'
                : 'Drag boiling chips, column, thermometer, and IN/OUT hoses directly onto glassware.'}
            </p>
            {state.mode === 'training' && (
              <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 p-0.5">
                {(['vigreux', 'simple'] as const).map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setState((prev) => ({ ...prev, columnType: col }))}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition ${
                      state.columnType === col ? 'bg-slate-900 text-white' : 'text-slate-700'
                    }`}
                  >
                    {col === 'vigreux' ? (isAr ? 'عمود Vigreux' : 'Vigreux') : isAr ? 'بسيط' : 'Simple'}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Stage 2 Controls: Rotary Dial + Live T vs V Curve */}
      {!isSetup && (
        <div className="grid grid-cols-1 md:grid-cols-[248px_1fr] gap-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 flex flex-col items-center gap-2.5 shadow-xs">
            <div className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-orange-500" />
              {isAr ? 'قرص تسخين الوشاح الحراري' : 'Heating Mantle Dial'}
            </div>

            <svg
              viewBox="0 0 116 116"
              className="w-28 h-28 cursor-pointer select-none"
              style={{ touchAction: 'none' }}
              onPointerDown={(e) => {
                setDraggingDial(true);
                e.currentTarget.setPointerCapture?.(e.pointerId);
                updateMantleDialFromPointer(e.clientX, e.clientY, e.currentTarget);
              }}
              onPointerMove={(e) => {
                if (draggingDial) updateMantleDialFromPointer(e.clientX, e.clientY, e.currentTarget);
              }}
              onPointerUp={(e) => {
                setDraggingDial(false);
                e.currentTarget.releasePointerCapture?.(e.pointerId);
              }}
            >
              <circle cx="58" cy="58" r="49" fill="#0f172a" stroke="#334155" strokeWidth="4" />
              <circle
                cx="58"
                cy="58"
                r="38"
                fill="#1e293b"
                stroke={state.mantleTempSetting >= 25 ? '#f97316' : '#38bdf8'}
                strokeWidth="3"
              />
              <line
                x1="58"
                y1="58"
                x2="58"
                y2="25"
                stroke="#fb923c"
                strokeWidth="4.5"
                strokeLinecap="round"
                transform={`rotate(${-135 + state.mantleTempSetting * 2.7} 58 58)`}
              />
              <text x="58" y="63" fontSize="14" fontWeight="900" fill="#f8fafc" textAnchor="middle" direction="ltr">
                {`${state.mantleTempSetting}%`}
              </text>
            </svg>

            <div className="flex gap-1.5 w-full">
              <button
                type="button"
                onClick={() =>
                  setState((prev) => ({
                    ...prev,
                    distilling: !prev.distilling,
                    mantleTempSetting: prev.distilling ? prev.mantleTempSetting : Math.max(prev.mantleTempSetting, 62),
                  }))
                }
                className={`flex-1 py-2 rounded-xl text-xs font-extrabold text-white cursor-pointer flex items-center justify-center gap-1 ${
                  state.distilling ? 'bg-amber-600 hover:bg-amber-500' : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                {state.distilling ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {state.distilling ? (isAr ? 'إيقاف مؤقت' : 'Pause') : isAr ? 'بدء التسخين' : 'Heat'}
              </button>
              <button
                type="button"
                onClick={() => setState((prev) => ({ ...prev, speedMultiplier: prev.speedMultiplier === 1 ? 5 : 1 }))}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-lab-mono font-extrabold text-slate-900 cursor-pointer"
                dir="ltr"
              >
                {`${state.speedMultiplier}×`}
              </button>
            </div>

            {heelMl < DRYNESS_THRESHOLD_ML && (
              <div className="w-full rounded-xl bg-rose-50 border border-rose-300 px-2.5 py-1.5 text-[11px] font-extrabold text-rose-900 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 shrink-0 text-rose-600" />
                <span>
                  {isAr ? 'تحذير جفاف الدورق! أوقف التسخين فوراً.' : 'Dryness hazard! Stop heating.'}
                </span>
              </div>
            )}
          </div>

          {/* Crisp Numbered T vs V Curve */}
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2 shadow-xs">
            <div className="flex items-center justify-between flex-wrap gap-2 text-xs font-extrabold">
              <span className="text-slate-900">
                {isAr ? 'منحنى التقطير الحي' : 'Live Distillation Curve'}{' '}
                <span dir="ltr" className="font-lab-mono text-sky-700 [unicode-bidi:isolate]">
                  T (°C) vs V (mL)
                </span>
              </span>
              <span
                dir="ltr"
                className={`font-lab-mono [unicode-bidi:isolate] ${
                  heelMl < DRYNESS_THRESHOLD_ML ? 'text-rose-600' : 'text-slate-600'
                }`}
              >
                {`Heel: ${heelMl.toFixed(1)} mL · Vapor: ${state.observedVaporTempC.toFixed(1)} °C`}
              </span>
            </div>

            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-auto block">
              {/* Plot frame */}
              <rect x={padL} y={padT} width={innerW} height={innerH} rx="6" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
              {/* Y-axis ticks & grid */}
              {[60, 70, 80, 90, 100, 110].map((t) => (
                <g key={t}>
                  <line x1={padL} y1={mapY(t)} x2={chartW - padR} y2={mapY(t)} stroke="#e2e8f0" strokeWidth="1" />
                  <text x={padL - 6} y={mapY(t) + 3.5} fontSize="9.5" fontWeight="700" fill="#475569" textAnchor="end" direction="ltr">
                    {`${t}°`}
                  </text>
                </g>
              ))}
              {/* X-axis ticks */}
              {[0, 10, 20, 30, 40, 50].map((v) => (
                <g key={v}>
                  <line x1={mapX(v)} y1={padT} x2={mapX(v)} y2={padT + innerH} stroke="#e2e8f0" strokeWidth="1" />
                  <text x={mapX(v)} y={chartH - 12} fontSize="9.5" fontWeight="700" fill="#475569" textAnchor="middle" direction="ltr">
                    {`${v}`}
                  </text>
                </g>
              ))}
              <text x={padL + innerW / 2} y={chartH - 1} fontSize="9" fontWeight="800" fill="#64748b" textAnchor="middle" direction="ltr">
                Volume (mL)
              </text>

              {/* Dryness limit dashed marker */}
              <line x1={mapX(45)} y1={padT} x2={mapX(45)} y2={padT + innerH} stroke="#ef4444" strokeWidth="1.2" strokeDasharray="4 3" />

              {/* Ideal Vigreux Curve (Training Mode ONLY — hidden in Exam!) */}
              {state.mode === 'training' && (
                <path d={idealPath} fill="none" stroke="#94a3b8" strokeWidth="1.6" strokeDasharray="5 4" />
              )}

              {/* Observed learner curve */}
              {samplePath && (
                <path d={samplePath} fill="none" stroke="#0284c7" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
              )}

              {/* Active point cursor */}
              {state.distilledMl > 0 && (
                <circle
                  cx={mapX(state.distilledMl)}
                  cy={mapY(state.observedVaporTempC)}
                  r="4.5"
                  fill="#0ea5e9"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
              )}
            </svg>
          </div>
        </div>
      )}
    </div>
  );
};

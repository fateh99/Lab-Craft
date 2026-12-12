import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  FlaskConical,
  Moon,
} from 'lucide-react';
import {
  ELISA_DARK_INCUBATION_MINUTES,
  ELISA_WELL_IDS,
  ElisaWellId,
  SandwichElisaState,
  getWellReactionIntensity,
  isStopDispensedAll,
  isTmbDispensedAll,
} from '../../engine/sandwichElisaEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import {
  Point2D,
  clientToSvgPoint,
  isPointInRect,
} from '../../utils/kineticPointer';

import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';

export interface SandwichElisaScene2Props {
  state: SandwichElisaState;
  darkIncubating: boolean;
  onSelectColorReagent: (reagent: 'tmb' | 'stop') => void;
  onDispenseColorWell: (wellId: ElisaWellId) => void;
  onStartDarkIncubation: () => void;
  onProceedToReader: () => void;
}

const DESKTOP_VB_W = 880;
const DESKTOP_VB_H = 420;

const TMB_HOME_DESKTOP: Point2D = { x: 118, y: 214 };
const STOP_HOME_DESKTOP: Point2D = { x: 762, y: 214 };
const TMB_HOME_PORTRAIT: Point2D = { x: 114, y: 422 };
const STOP_HOME_PORTRAIT: Point2D = { x: 306, y: 422 };

const WELL_ZONES_DESKTOP: Record<
  ElisaWellId,
  { rect: { x: number; y: number; width: number; height: number }; code: string; ar: string; en: string }
> = {
  blank: { rect: { x: 224, y: 108, width: 100, height: 186 }, code: 'Blank', ar: 'شاهد صفري', en: 'Blank' },
  nc: { rect: { x: 336, y: 108, width: 100, height: 186 }, code: 'NC', ar: 'شاهد سالب', en: 'Neg. Ctrl' },
  pc: { rect: { x: 448, y: 108, width: 100, height: 186 }, code: 'PC', ar: 'شاهد موجب', en: 'Pos. Ctrl' },
  sample: { rect: { x: 560, y: 108, width: 100, height: 186 }, code: 'S', ar: 'عينة المريض', en: 'Patient (S)' },
};

const WELL_ZONES_PORTRAIT: Record<
  ElisaWellId,
  { rect: { x: number; y: number; width: number; height: number }; code: string; ar: string; en: string }
> = {
  blank: { rect: { x: 18, y: 44, width: 94, height: 204 }, code: 'Blank', ar: 'صفري', en: 'Blank' },
  nc: { rect: { x: 115, y: 44, width: 94, height: 204 }, code: 'NC', ar: 'سالب', en: 'Neg' },
  pc: { rect: { x: 212, y: 44, width: 94, height: 204 }, code: 'PC', ar: 'موجب', en: 'Pos' },
  sample: { rect: { x: 309, y: 44, width: 94, height: 204 }, code: 'S', ar: 'المريض', en: 'Patient' },
};

export function computeElisaWellColor(
  state: SandwichElisaState,
  wellId: ElisaWellId
): { bg: string; labelAr: string; labelEn: string } {
  const well = state.wells[wellId];
  if (!well.tmbAdded) {
    return { bg: '#F8FAFC', labelAr: 'بانتظار TMB', labelEn: 'Wait TMB' };
  }
  const intensity = getWellReactionIntensity(state, wellId);

  if (well.stopAdded) {
    const r = Math.round(254 - intensity * (254 - 234));
    const g = Math.round(252 - intensity * (252 - 179));
    const b = Math.round(232 - intensity * (232 - 8));
    return {
      bg: `rgb(${r}, ${g}, ${b})`,
      labelAr: intensity > 0.25 ? 'أصفر ✓' : 'شفاف ✓',
      labelEn: intensity > 0.25 ? 'Yellow ✓' : 'Clear ✓',
    };
  }

  if (state.darkIncubationProgress > 0) {
    const r = Math.round(239 - intensity * (239 - 29));
    const g = Math.round(246 - intensity * (246 - 78));
    const b = Math.round(255 - intensity * (255 - 216));
    return {
      bg: `rgb(${r}, ${g}, ${b})`,
      labelAr: intensity > 0.25 ? 'أزرق TMB' : 'شفاف TMB',
      labelEn: intensity > 0.25 ? 'Blue TMB' : 'Clear TMB',
    };
  }

  return { bg: '#E0F2FE', labelAr: 'TMB ✓', labelEn: 'TMB ✓' };
}

/**
 * Scene 2 — Tactile TMB Substrate & 1M H2SO4 Stop Solution Colorimetry Bench.
 * Drag the TMB Dropper over each of the 4 wells, activate the Dark Chamber Timer,
 * then drag the 1M H2SO4 Stop Dropper over each well for instant Blue -> Yellow shift.
 */
export function SandwichElisaScene2({
  state,
  darkIncubating,
  onSelectColorReagent,
  onDispenseColorWell,
  onStartDarkIncubation,
  onProceedToReader,
}: SandwichElisaScene2Props) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;
  const isPortrait = useIsPortraitBench();

  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_VB_W;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_VB_H;
  const tmbHome = isPortrait ? TMB_HOME_PORTRAIT : TMB_HOME_DESKTOP;
  const stopHome = isPortrait ? STOP_HOME_PORTRAIT : STOP_HOME_DESKTOP;
  const wellZones = isPortrait ? WELL_ZONES_PORTRAIT : WELL_ZONES_DESKTOP;
  const bottleScale = isPortrait ? 1.08 : 1;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<{
    tool: 'tmb' | 'stop';
    pointerId: number;
    pos: Point2D;
  } | null>(null);

  const tmbAll = isTmbDispensedAll(state);
  const stopAll = isStopDispensedAll(state);

  const startBottleDrag = (
    tool: 'tmb' | 'stop',
    e: React.PointerEvent<SVGGElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (tool === 'tmb' && tmbAll) return;
    if (tool === 'stop' && (!state.darkIncubationComplete || stopAll)) return;
    if (state.colorReagentSelected !== tool) {
      onSelectColorReagent(tool);
    }
    svgRef.current?.setPointerCapture?.(e.pointerId);
    const pt = clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vbW, vbH);
    setDrag({ tool, pointerId: e.pointerId, pos: pt });
    labAudio.playClick();
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drag || drag.pointerId !== e.pointerId) return;
    const pt = clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vbW, vbH);
    setDrag((prev) => (prev ? { ...prev, pos: pt } : null));

    for (const wId of ELISA_WELL_IDS) {
      if (isPointInRect(pt, wellZones[wId].rect)) {
        const well = state.wells[wId];
        if (drag.tool === 'tmb' && !well.tmbAdded) {
          onDispenseColorWell(wId);
        } else if (drag.tool === 'stop' && state.darkIncubationComplete && !well.stopAdded) {
          onDispenseColorWell(wId);
        }
        break;
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drag || drag.pointerId !== e.pointerId) return;
    try {
      svgRef.current?.releasePointerCapture?.(e.pointerId);
    } catch {
      // ignore
    }
    setDrag(null);
  };

  const tmbPos = drag?.tool === 'tmb' ? drag.pos : tmbHome;
  const stopPos = drag?.tool === 'stop' ? drag.pos : stopHome;

  const promptText = !tmbAll
    ? isAr
      ? '1. اسحب قطّارة ركيزة TMB ومرّرها فوق الآبار الأربعة (Blank, NC, PC, S) لتوزيع 100 µL'
      : '1. Drag the TMB Dropper over all 4 wells (Blank, NC, PC, S) to dispense 100 µL'
    : !state.darkIncubationComplete
      ? darkIncubating
        ? isAr
          ? `جاري الحضن المظلم (${Math.round(state.darkIncubationProgress * ELISA_DARK_INCUBATION_MINUTES)} / ${ELISA_DARK_INCUBATION_MINUTES} د) — راقب تطوّر اللون الأزرق...`
          : `Dark incubation active (${Math.round(state.darkIncubationProgress * ELISA_DARK_INCUBATION_MINUTES)} / ${ELISA_DARK_INCUBATION_MINUTES} min) — watch blue color develop...`
        : isAr
          ? '2. شغّل مفتاح غرفة الحضن المظلم (15 دقيقة) لرؤية تحوّل TMB إلى الأزرق'
          : '2. Activate the Dark Chamber Switch (15 min) to develop the blue TMB chromophore'
      : !stopAll
        ? isAr
          ? '3. اسحب قطّارة محلول الإيقاف 1M H₂SO₄ فوق الآبار الأربعة للتحوّل الفوري أزرق ← أصفر!'
          : '3. Drag the 1M H₂SO₄ Stop Dropper over all 4 wells for instant Blue → Bright Yellow!'
        : isAr
          ? 'ثبت اللون الأصفر في الآبار! انتقل الآن إلى قارئ الإليزا عند 450 nm'
          : 'Yellow chromophore stabilized! Proceed to the 450 nm Microplate Reader';

  return (
    <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 px-3 sm:px-6 pb-2.5 pt-1 overflow-hidden">
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 max-w-5xl w-full mx-auto">
        <p data-testid="elisa-s2-prompt" className="text-xs font-bold text-slate-800 leading-snug">
          {promptText}
        </p>
        <span dir="ltr" className="font-lab-mono text-xs font-extrabold text-sky-700 tabular-nums shrink-0">
          {Math.round(state.darkIncubationProgress * ELISA_DARK_INCUBATION_MINUTES)} / {ELISA_DARK_INCUBATION_MINUTES} min
        </span>
      </div>

      {/* SINGLE-HERO TACTILE SVG COLORIMETRY STAGE */}
      <div
        data-tour="elisa-color-stage"
        className={`flex-1 min-h-0 w-full max-w-5xl mx-auto rounded-3xl border shadow-xs overflow-hidden relative flex items-center justify-center touch-none transition-colors duration-500 ${
          darkIncubating ? 'bg-slate-950 border-slate-700' : 'bg-white/92 border-slate-200/90'
        }`}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vbW} ${vbH}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full touch-none select-none"
          role="application"
          aria-label={isAr ? 'منضدة التفاعل اللوني TMB ومحلول الإيقاف' : 'TMB Chromogenic & Stop Solution Bench'}
        >
          <rect x="0" y="0" width={vbW} height={vbH} fill={darkIncubating ? '#0F172A' : '#F8FAFC'} />
          <rect
            x="0"
            y={isPortrait ? 286 : 346}
            width={vbW}
            height={isPortrait ? 274 : 74}
            fill={darkIncubating ? '#1E293B' : '#E2E8F0'}
          />

          {/* 4-WELL COLORIMETRIC STRIP */}
          <rect
            x={isPortrait ? 12 : 212}
            y={isPortrait ? 24 : 84}
            width={isPortrait ? 396 : 460}
            height={isPortrait ? 240 : 226}
            rx="24"
            fill={darkIncubating ? '#1E293B' : '#F1F5F9'}
            stroke={darkIncubating ? '#475569' : '#CBD5E1'}
            strokeWidth="2.4"
          />
          {ELISA_WELL_IDS.map((wId) => {
            const w = wellZones[wId];
            const well = state.wells[wId];
            const visual = computeElisaWellColor(state, wId);
            const cx = w.rect.x + w.rect.width / 2;
            const liqH = well.stopAdded ? 92 : well.tmbAdded ? 72 : 0;
            return (
              <g key={wId} data-testid={`elisa-s2-well-${wId}`}>
                <rect
                  x={w.rect.x + 4}
                  y={w.rect.y + 4}
                  width={w.rect.width - 8}
                  height={isPortrait ? 196 : 174}
                  rx="16"
                  fill={darkIncubating ? '#0F172A' : '#FFFFFF'}
                  stroke={darkIncubating ? '#334155' : '#CBD5E1'}
                  strokeWidth="2.2"
                />
                <text
                  x={cx}
                  y={w.rect.y + (isPortrait ? 32 : 30)}
                  textAnchor="middle"
                  direction="ltr"
                  unicodeBidi="isolate"
                  fill={darkIncubating ? '#F8FAFC' : '#0F172A'}
                  fontSize={isPortrait ? 15.5 : 12}
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="800"
                >
                  {w.code}
                </text>
                {/* Clear Colorimetric Well */}
                <rect
                  x={cx - 30}
                  y={w.rect.y + (isPortrait ? 46 : 42)}
                  width="60"
                  height="110"
                  rx="14"
                  fill="#FFFFFF"
                  stroke="#94A3B8"
                  strokeWidth="2.2"
                />
                {liqH > 0 && (
                  <rect
                    data-testid={`elisa-s2-liquid-${wId}`}
                    x={cx - 28}
                    y={w.rect.y + (isPortrait ? 154 : 148) - liqH}
                    width="56"
                    height={liqH}
                    rx="11"
                    fill={visual.bg}
                  />
                )}
                <text
                  x={cx}
                  y={w.rect.y + (isPortrait ? 182 : 168)}
                  textAnchor="middle"
                  fill={darkIncubating ? '#E2E8F0' : '#334155'}
                  fontSize={isPortrait ? 12.5 : 9}
                  fontWeight="700"
                >
                  {isAr ? visual.labelAr : visual.labelEn}
                </text>
              </g>
            );
          })}

          {/* DRAGGABLE TMB SUBSTRATE DROPPER BOTTLE */}
          <g
            data-testid="elisa-tmb-dropper-tool"
            transform={`translate(${tmbPos.x}, ${tmbPos.y}) rotate(${drag?.tool === 'tmb' ? 142 : 0}) scale(${bottleScale})`}
            onPointerDown={(e) => startBottleDrag('tmb', e)}
            className={tmbAll ? 'opacity-45 cursor-default' : 'cursor-grab active:cursor-grabbing'}
          >
            <rect x="-56" y="-92" width="112" height="184" fill="transparent" />
            <path d="M -8 -78 L 8 -78 L 4 -94 L -4 -94 Z" fill="#0284C7" />
            <rect x="-14" y="-78" width="28" height="16" rx="4" fill="#1E3A8A" />
            <rect x="-32" y="-62" width="64" height="114" rx="14" fill="#1E293B" stroke="#38BDF8" strokeWidth="2.4" />
            <rect x="-27" y="-22" width="54" height="48" rx="6" fill="#0F172A" />
            <text
              x="0"
              y="0"
              textAnchor="middle"
              direction="ltr"
              unicodeBidi="isolate"
              fill="#38BDF8"
              fontSize={isPortrait ? 14.5 : 11.5}
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
            >
              TMB
            </text>
            <text
              x="0"
              y="18"
              textAnchor="middle"
              direction="ltr"
              unicodeBidi="isolate"
              fill="#CBD5E1"
              fontSize={isPortrait ? 11.5 : 8.5}
              fontFamily="JetBrains Mono, monospace"
              fontWeight="700"
            >
              100 µL
            </text>
            {drag?.tool !== 'tmb' && (
              <text
                x="0"
                y="80"
                textAnchor="middle"
                fill={darkIncubating ? '#7DD3FC' : '#0F172A'}
                fontSize={isPortrait ? 14 : 11}
                fontWeight="800"
              >
                {tmbAll ? (isAr ? 'تم TMB ✓' : 'TMB Done ✓') : isAr ? 'قطّارة TMB' : 'TMB Dropper'}
              </text>
            )}
          </g>

          {/* DRAGGABLE 1M H2SO4 STOP SOLUTION DROPPER BOTTLE */}
          <g
            data-testid="elisa-stop-dropper-tool"
            transform={`translate(${stopPos.x}, ${stopPos.y}) rotate(${drag?.tool === 'stop' ? -142 : 0}) scale(${bottleScale})`}
            onPointerDown={(e) => startBottleDrag('stop', e)}
            className={
              !state.darkIncubationComplete || stopAll
                ? 'opacity-45 cursor-default'
                : 'cursor-grab active:cursor-grabbing'
            }
          >
            <rect x="-56" y="-92" width="112" height="184" fill="transparent" />
            <path d="M -8 -78 L 8 -78 L 4 -94 L -4 -94 Z" fill="#D97706" />
            <rect x="-14" y="-78" width="28" height="16" rx="4" fill="#B45309" />
            <rect x="-32" y="-62" width="64" height="114" rx="14" fill="#FFFFFF" stroke="#D97706" strokeWidth="2.4" />
            <rect x="-28" y="-16" width="56" height="64" rx="10" fill="#FEF3C7" />
            <text
              x="0"
              y="6"
              textAnchor="middle"
              direction="ltr"
              unicodeBidi="isolate"
              fill="#B45309"
              fontSize={isPortrait ? 13.5 : 10.5}
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
            >
              H₂SO₄
            </text>
            <text
              x="0"
              y="24"
              textAnchor="middle"
              direction="ltr"
              unicodeBidi="isolate"
              fill="#78350F"
              fontSize={isPortrait ? 11.5 : 8.5}
              fontFamily="JetBrains Mono, monospace"
              fontWeight="700"
            >
              50 µL
            </text>
            {drag?.tool !== 'stop' && (
              <text
                x="0"
                y="80"
                textAnchor="middle"
                fill={darkIncubating ? '#FCD34D' : '#0F172A'}
                fontSize={isPortrait ? 14 : 11}
                fontWeight="800"
              >
                {stopAll ? (isAr ? 'تم الإيقاف ✓' : 'Stopped ✓') : isAr ? 'قطّارة الإيقاف' : 'Stop Dropper'}
              </text>
            )}
          </g>
        </svg>
      </div>

      {/* Hardware Dark Chamber Switch + Navigation Footer ONLY */}
      <div className="shrink-0 max-w-5xl w-full mx-auto flex items-center justify-between gap-2 pb-0.5">
        <button
          type="button"
          data-testid="elisa-dark-incubate-btn"
          onClick={onStartDarkIncubation}
          disabled={!tmbAll || darkIncubating || state.darkIncubationComplete}
          className={`h-11 px-4 rounded-xl border text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all whitespace-nowrap ${
            state.darkIncubationComplete
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700 cursor-default'
              : !tmbAll || darkIncubating
                ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-900 text-white shadow-sm'
          }`}
        >
          <Moon className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {state.darkIncubationComplete
              ? isAr
                ? 'اكتمل الحضن المظلم ✓'
                : 'Dark Incubated ✓'
              : darkIncubating
                ? isAr
                  ? 'جاري الحضن...'
                  : 'Incubating...'
                : isAr
                  ? 'تشغيل الحضن المظلم (15 د)'
                  : 'Start Dark Incubator (15m)'}
          </span>
        </button>

        <button
          type="button"
          data-testid="elisa-to-scene3-btn"
          onClick={onProceedToReader}
          disabled={!stopAll}
          className={`h-11 px-4 rounded-xl border text-xs font-extrabold inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            !stopAll
              ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
              : 'bg-sky-600 hover:bg-sky-700 border-sky-700 text-white shadow-sm'
          }`}
        >
          <FlaskConical className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{isAr ? 'التالي: قارئ 450 nm' : 'Next: 450 nm Reader'}</span>
          <ForwardIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

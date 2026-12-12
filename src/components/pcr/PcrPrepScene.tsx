import React, { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import {
  PcrGelState,
  PcrReagentId,
  PcrTubeId,
  isPcrPrepComplete,
} from '../../engine/pcrGelEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import {
  Point2D,
  clientToSvgPoint,
  isPointInRect,
} from '../../utils/kineticPointer';

import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';

interface PcrPrepSceneProps {
  state: PcrGelState;
  onAttachTip: () => void;
  onEjectTip: () => void;
  onAspirate: (reagent: PcrReagentId) => void;
  onDispense: (tube: PcrTubeId) => void;
  onProceedToCycler: () => void;
}

const DESKTOP_VB_W = 880;
const DESKTOP_VB_H = 420;

const PIPETTE_HOME_DESKTOP: Point2D = { x: 112, y: 176 };
const PIPETTE_HOME_PORTRAIT: Point2D = { x: 348, y: 326 };

const TIP_BOX_DESKTOP = { x: 48, y: 266, width: 132, height: 118 };
const TIP_BOX_PORTRAIT = { x: 14, y: 266, width: 126, height: 128 };

const WASTE_BIN_DESKTOP = { x: 196, y: 266, width: 122, height: 118 };
const WASTE_BIN_PORTRAIT = { x: 148, y: 266, width: 134, height: 128 };

const REAGENT_ZONES_DESKTOP: Record<
  PcrReagentId,
  { rect: { x: number; y: number; width: number; height: number }; cap: string; liquid: string }
> = {
  master_mix: { rect: { x: 348, y: 266, width: 146, height: 118 }, cap: '#0284C7', liquid: '#7DD3FC' },
  primers: { rect: { x: 516, y: 266, width: 146, height: 118 }, cap: '#7C3AED', liquid: '#C4B5FD' },
};

const REAGENT_ZONES_PORTRAIT: Record<
  PcrReagentId,
  { rect: { x: number; y: number; width: number; height: number }; cap: string; liquid: string }
> = {
  master_mix: { rect: { x: 16, y: 416, width: 186, height: 128 }, cap: '#0284C7', liquid: '#7DD3FC' },
  primers: { rect: { x: 218, y: 416, width: 186, height: 128 }, cap: '#7C3AED', liquid: '#C4B5FD' },
};

const TUBE_ZONES_DESKTOP: Record<
  PcrTubeId,
  { rect: { x: number; y: number; width: number; height: number }; accent: string }
> = {
  sample: { rect: { x: 332, y: 74, width: 168, height: 146 }, accent: '#0284C7' },
  neg_control: { rect: { x: 536, y: 74, width: 168, height: 146 }, accent: '#475569' },
};

const TUBE_ZONES_PORTRAIT: Record<
  PcrTubeId,
  { rect: { x: number; y: number; width: number; height: number }; accent: string }
> = {
  sample: { rect: { x: 24, y: 52, width: 178, height: 172 }, accent: '#0284C7' },
  neg_control: { rect: { x: 218, y: 52, width: 178, height: 172 }, accent: '#475569' },
};

/**
 * Scene 1 — Tactile Cold-Block PCR Preparation Bench (10 µL Micropipette).
 * Zero procedural action buttons: physically drag the 10 µL Micropipette to
 * Tip Box -> Master Mix / Primers -> Sample / Negative Control PCR Tubes -> Waste Bin.
 */
export function PcrPrepScene({
  state,
  onAttachTip,
  onEjectTip,
  onAspirate,
  onDispense,
  onProceedToCycler,
}: PcrPrepSceneProps) {
  const { t, lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;
  const isPortrait = useIsPortraitBench();

  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_VB_W;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_VB_H;
  const pipetteHome = isPortrait ? PIPETTE_HOME_PORTRAIT : PIPETTE_HOME_DESKTOP;
  const tipBoxZone = isPortrait ? TIP_BOX_PORTRAIT : TIP_BOX_DESKTOP;
  const wasteBinZone = isPortrait ? WASTE_BIN_PORTRAIT : WASTE_BIN_DESKTOP;
  const reagentZones = isPortrait ? REAGENT_ZONES_PORTRAIT : REAGENT_ZONES_DESKTOP;
  const tubeZones = isPortrait ? TUBE_ZONES_PORTRAIT : TUBE_ZONES_DESKTOP;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<{ pointerId: number; pos: Point2D } | null>(null);

  const prepComplete = isPcrPrepComplete(state);
  const tipUsedOnTube = state.tipTouchedSampleTube || state.tipTouchedNegTube;

  const reagentName =
    state.pipetteLoadedReagent === 'master_mix'
      ? t('pcrGel.masterMixLabel')
      : state.pipetteLoadedReagent === 'primers'
        ? t('pcrGel.primersLabel')
        : '';

  const pipetteStatusText = prepComplete
    ? t('pcrGel.prepReadyHint')
    : !state.pipetteTipAttached
      ? t('pcrGel.pipetteNoTip')
      : state.pipetteLoadedReagent
        ? t('pcrGel.pipetteLoaded', { reagent: reagentName })
        : tipUsedOnTube
          ? t('pcrGel.pipetteUsedTip')
          : t('pcrGel.pipetteTipReady');

  const tipLiquidColor =
    state.pipetteLoadedReagent === 'master_mix'
      ? '#0EA5E9'
      : state.pipetteLoadedReagent === 'primers'
        ? '#8B5CF6'
        : null;

  const handlePipetteDown = (e: React.PointerEvent<SVGGElement>) => {
    e.preventDefault();
    e.stopPropagation();
    svgRef.current?.setPointerCapture?.(e.pointerId);
    const pt = clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vbW, vbH);
    setDrag({ pointerId: e.pointerId, pos: pt });
    labAudio.playClick();
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drag || drag.pointerId !== e.pointerId) return;
    const pt = clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vbW, vbH);
    setDrag({ pointerId: e.pointerId, pos: pt });
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drag || drag.pointerId !== e.pointerId) return;
    try {
      svgRef.current?.releasePointerCapture?.(e.pointerId);
    } catch {
      // ignore
    }

    const tipPt: Point2D = { x: drag.pos.x, y: drag.pos.y + 52 };

    if (isPointInRect(tipPt, tipBoxZone) || isPointInRect(drag.pos, tipBoxZone)) {
      if (!state.pipetteTipAttached) {
        labAudio.playPipetteSnap();
        onAttachTip();
      }
    } else if (isPointInRect(tipPt, wasteBinZone) || isPointInRect(drag.pos, wasteBinZone)) {
      if (state.pipetteTipAttached) {
        labAudio.playTipEject();
        onEjectTip();
      }
    } else if (
      isPointInRect(tipPt, reagentZones.master_mix.rect) ||
      isPointInRect(drag.pos, reagentZones.master_mix.rect)
    ) {
      if (state.pipetteTipAttached) {
        labAudio.playLiquidDrop();
        onAspirate('master_mix');
      }
    } else if (
      isPointInRect(tipPt, reagentZones.primers.rect) ||
      isPointInRect(drag.pos, reagentZones.primers.rect)
    ) {
      if (state.pipetteTipAttached) {
        labAudio.playLiquidDrop();
        onAspirate('primers');
      }
    } else if (
      isPointInRect(tipPt, tubeZones.sample.rect) ||
      isPointInRect(drag.pos, tubeZones.sample.rect)
    ) {
      if (state.pipetteTipAttached && state.pipetteLoadedReagent) {
        labAudio.playLiquidDrop();
        onDispense('sample');
      }
    } else if (
      isPointInRect(tipPt, tubeZones.neg_control.rect) ||
      isPointInRect(drag.pos, tubeZones.neg_control.rect)
    ) {
      if (state.pipetteTipAttached && state.pipetteLoadedReagent) {
        labAudio.playLiquidDrop();
        onDispense('neg_control');
      }
    }

    setDrag(null);
  };

  const pipettePos = drag ? drag.pos : pipetteHome;

  return (
    <div
      data-testid="pcr-scene-prep"
      className="flex-1 min-h-0 w-full max-w-5xl mx-auto px-2.5 sm:px-6 py-1.5 sm:py-2.5 flex flex-col justify-between gap-2 overflow-hidden"
    >
      {/* Compact Live Status Ribbon */}
      <div
        data-testid="pcr-pipette-hud"
        className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-1"
      >
        <p data-testid="pcr-pipette-status" className="text-xs font-bold text-slate-800 leading-snug">
          {pipetteStatusText}
        </p>
        <span
          dir="ltr"
          data-testid="pcr-tip-counter"
          className="font-lab-mono text-xs font-extrabold text-sky-700 tabular-nums shrink-0"
        >
          10 µL · TIPS USED: {state.tipsEjectedCount}
        </span>
      </div>

      {/* SINGLE-HERO TACTILE SVG COLD-BLOCK PCR BENCH */}
      <div
        data-tour="pcr-pipette-dock"
        className="flex-1 min-h-0 w-full rounded-3xl bg-white/92 border border-slate-200/90 shadow-xs overflow-hidden relative flex items-center justify-center touch-none"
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
          aria-label={isAr ? 'منضدة تحضير تفاعل PCR على الثلج' : 'Cold-Block PCR Preparation Bench'}
        >
          <rect x="0" y="0" width={vbW} height={vbH} fill="#F8FAFC" />
          <rect
            x="0"
            y={isPortrait ? 250 : 356}
            width={vbW}
            height={isPortrait ? 310 : 64}
            fill="#E2E8F0"
          />

          {/* COLD ICE BLOCK HOLDING PCR TUBES */}
          <g data-testid="pcr-ice-bucket">
            <rect
              x={isPortrait ? 14 : 306}
              y={isPortrait ? 12 : 46}
              width={isPortrait ? 392 : 426}
              height={isPortrait ? 216 : 190}
              rx="24"
              fill="#E0F2FE"
              stroke="#7DD3FC"
              strokeWidth="2.4"
            />
            <text
              x={isPortrait ? 210 : 519}
              y={isPortrait ? 36 : 68}
              textAnchor="middle"
              fill="#0369A1"
              fontSize={isPortrait ? 15 : 11.5}
              fontWeight="800"
            >
              {isAr ? 'حامل ثلجي معقّم 4 °C — أنابيب PCR' : '4 °C Sterile Cold Block — PCR Tubes'}
            </text>

            {(['sample', 'neg_control'] as PcrTubeId[]).map((tId) => {
              const tz = tubeZones[tId];
              const tube = state.tubes[tId];
              const cx = tz.rect.x + tz.rect.width / 2;
              const fillPct = (tube.hasMasterMix ? 50 : 0) + (tube.hasPrimers ? 50 : 0);
              const cardH = isPortrait ? 158 : 138;
              return (
                <g key={tId} data-testid={`pcr-tube-${tId}`}>
                  <rect
                    x={tz.rect.x + 6}
                    y={tz.rect.y + 6}
                    width={tz.rect.width - 12}
                    height={cardH}
                    rx="16"
                    fill="#FFFFFF"
                    stroke={fillPct === 100 ? '#10B981' : tz.accent}
                    strokeWidth="2.4"
                  />
                  {/* Conical 0.2 mL PCR Microtube */}
                  <path
                    d={`M ${cx - 24} ${tz.rect.y + (isPortrait ? 42 : 34)} L ${cx + 24} ${tz.rect.y + (isPortrait ? 42 : 34)} L ${cx + 13} ${tz.rect.y + (isPortrait ? 110 : 96)} L ${cx - 13} ${tz.rect.y + (isPortrait ? 110 : 96)} Z`}
                    fill="#F8FAFC"
                    stroke="#64748B"
                    strokeWidth="2.2"
                  />
                  {fillPct > 0 && (
                    <path
                      d={
                        fillPct >= 100
                          ? `M ${cx - 19} ${tz.rect.y + (isPortrait ? 66 : 56)} L ${cx + 19} ${tz.rect.y + (isPortrait ? 66 : 56)} L ${cx + 12} ${tz.rect.y + (isPortrait ? 108 : 94)} L ${cx - 12} ${tz.rect.y + (isPortrait ? 108 : 94)} Z`
                          : `M ${cx - 16} ${tz.rect.y + (isPortrait ? 84 : 72)} L ${cx + 16} ${tz.rect.y + (isPortrait ? 84 : 72)} L ${cx + 12} ${tz.rect.y + (isPortrait ? 108 : 94)} L ${cx - 12} ${tz.rect.y + (isPortrait ? 108 : 94)} Z`
                      }
                      fill={tube.hasPrimers && tube.hasMasterMix ? '#6366F1' : tube.hasMasterMix ? '#38BDF8' : '#A78BFA'}
                      opacity="0.85"
                    />
                  )}
                  <text
                    x={cx}
                    y={tz.rect.y + (isPortrait ? 30 : 24)}
                    textAnchor="middle"
                    fill="#0F172A"
                    fontSize={isPortrait ? 15 : 11}
                    fontWeight="800"
                  >
                    {tId === 'sample' ? t('pcrGel.sampleTubeLabel') : t('pcrGel.negTubeLabel')}
                  </text>
                  <text
                    x={cx}
                    y={tz.rect.y + (isPortrait ? 134 : 116)}
                    textAnchor="middle"
                    direction="ltr"
                    unicodeBidi="isolate"
                    fill="#0F172A"
                    fontSize={isPortrait ? 13 : 9.5}
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    MM:{tube.hasMasterMix ? '✓' : '—'} · PR:{tube.hasPrimers ? '✓' : '—'}
                  </text>
                  <text
                    x={cx}
                    y={tz.rect.y + (isPortrait ? 156 : 132)}
                    textAnchor="middle"
                    fill={fillPct === 100 ? '#047857' : '#334155'}
                    fontSize={isPortrait ? 12.5 : 9}
                    fontWeight="700"
                  >
                    {tId === 'sample' ? t('pcrGel.sampleTubeSub') : t('pcrGel.negTubeSub')}
                  </text>
                </g>
              );
            })}
          </g>

          {/* STERILE TIP BOX */}
          <g data-testid="pcr-tip-box">
            <rect
              x={tipBoxZone.x}
              y={tipBoxZone.y}
              width={tipBoxZone.width}
              height={tipBoxZone.height}
              rx="16"
              fill={!state.pipetteTipAttached ? '#E0F2FE' : '#FFFFFF'}
              stroke={!state.pipetteTipAttached ? '#0284C7' : '#CBD5E1'}
              strokeWidth="2.4"
            />
            {[0, 1, 2, 3].map((i) => (
              <circle
                key={i}
                cx={tipBoxZone.x + 26 + i * 25}
                cy={tipBoxZone.y + 42}
                r="7"
                fill="#0284C7"
                opacity="0.82"
              />
            ))}
            {[0, 1, 2, 3].map((i) => (
              <circle
                key={`b-${i}`}
                cx={tipBoxZone.x + 26 + i * 25}
                cy={tipBoxZone.y + 68}
                r="7"
                fill="#38BDF8"
                opacity="0.72"
              />
            ))}
            <text
              x={tipBoxZone.x + tipBoxZone.width / 2}
              y={tipBoxZone.y + (isPortrait ? 108 : 100)}
              textAnchor="middle"
              fill="#0369A1"
              fontSize={isPortrait ? 14 : 11}
              fontWeight="800"
            >
              {t('pcrGel.tipBoxLabel')}
            </text>
          </g>

          {/* TIP WASTE BIN */}
          <g data-testid="pcr-waste-bin">
            <rect
              x={wasteBinZone.x}
              y={wasteBinZone.y}
              width={wasteBinZone.width}
              height={wasteBinZone.height}
              rx="16"
              fill={tipUsedOnTube ? '#FEF3C7' : '#FFFFFF'}
              stroke={tipUsedOnTube ? '#D97706' : '#CBD5E1'}
              strokeWidth="2.4"
            />
            <path
              d={`M ${wasteBinZone.x + 32} ${wasteBinZone.y + 30} L ${wasteBinZone.x + wasteBinZone.width - 32} ${wasteBinZone.y + 30} L ${wasteBinZone.x + wasteBinZone.width - 40} ${wasteBinZone.y + 78} L ${wasteBinZone.x + 40} ${wasteBinZone.y + 78} Z`}
              fill="#F59E0B"
              opacity="0.25"
              stroke="#B45309"
              strokeWidth="2.2"
            />
            <text
              x={wasteBinZone.x + wasteBinZone.width / 2}
              y={wasteBinZone.y + (isPortrait ? 108 : 100)}
              textAnchor="middle"
              fill="#92400E"
              fontSize={isPortrait ? 12.5 : 11}
              fontWeight="800"
            >
              {t('pcrGel.wasteBinLabel')}
            </text>
          </g>

          {/* MASTER MIX & PRIMERS REAGENT VIALS */}
          {(['master_mix', 'primers'] as PcrReagentId[]).map((rId) => {
            const rz = reagentZones[rId];
            const cx = rz.rect.x + rz.rect.width / 2;
            const loaded = state.pipetteLoadedReagent === rId;
            return (
              <g key={rId} data-testid={`pcr-reagent-${rId}`}>
                <rect
                  x={rz.rect.x}
                  y={rz.rect.y}
                  width={rz.rect.width}
                  height={rz.rect.height}
                  rx="16"
                  fill={loaded ? '#EFF6FF' : '#FFFFFF'}
                  stroke={loaded ? rz.cap : '#CBD5E1'}
                  strokeWidth="2.4"
                />
                <rect x={cx - 15} y={rz.rect.y + 12} width="30" height="11" rx="3" fill={rz.cap} />
                <rect x={cx - 18} y={rz.rect.y + 23} width="36" height="48" rx="7" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.8" />
                <rect x={cx - 16} y={rz.rect.y + 40} width="32" height="29" rx="5" fill={rz.liquid} />
                <text
                  x={cx}
                  y={rz.rect.y + (isPortrait ? 96 : 88)}
                  textAnchor="middle"
                  fill="#0F172A"
                  fontSize={isPortrait ? 15 : 11}
                  fontWeight="800"
                >
                  {rId === 'master_mix' ? t('pcrGel.masterMixLabel') : t('pcrGel.primersLabel')}
                </text>
                <text
                  x={cx}
                  y={rz.rect.y + (isPortrait ? 116 : 104)}
                  textAnchor="middle"
                  fill="#334155"
                  fontSize={isPortrait ? 12.5 : 9}
                  fontWeight="700"
                >
                  {rId === 'master_mix' ? t('pcrGel.masterMixSub') : t('pcrGel.primersSub')}
                </text>
              </g>
            );
          })}

          {/* DRAGGABLE 10 µL MICROPIPETTE */}
          <g
            data-testid="pcr-pipette-tool"
            transform={`translate(${pipettePos.x}, ${pipettePos.y}) rotate(${drag ? -8 : 0})`}
            onPointerDown={handlePipetteDown}
            className="cursor-grab active:cursor-grabbing"
          >
            <rect x="-52" y="-92" width="104" height="184" fill="transparent" />
            <rect x="-8" y="-82" width="16" height="16" rx="4" fill="#0284C7" />
            <rect x="-16" y="-66" width="32" height="72" rx="10" fill="#0F172A" stroke="#334155" strokeWidth="2" />
            <rect x="-12" y="-45" width="24" height="26" rx="4" fill="#1E293B" />
            <text
              x="0"
              y="-28"
              textAnchor="middle"
              direction="ltr"
              unicodeBidi="isolate"
              fill="#38BDF8"
              fontSize={isPortrait ? 10 : 8.5}
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
            >
              10µL
            </text>
            <path d="M -8 6 L 8 6 L 5 36 L -5 36 Z" fill="#CBD5E1" stroke="#64748B" strokeWidth="1.4" />
            {state.pipetteTipAttached && (
              <g>
                <path
                  d="M -6 36 L 6 36 L 2 66 L -2 66 Z"
                  fill={tipUsedOnTube ? '#FEF3C7' : '#E0F2FE'}
                  stroke={tipUsedOnTube ? '#D97706' : '#0284C7'}
                  strokeWidth="1.6"
                />
                {tipLiquidColor && (
                  <path d="M -4 48 L 4 48 L 2 64 L -2 64 Z" fill={tipLiquidColor} opacity="0.92" />
                )}
              </g>
            )}
            {!drag && (
              <text
                x="0"
                y={isPortrait ? 70 : 84}
                textAnchor="middle"
                fill="#0F172A"
                fontSize={isPortrait ? 13.5 : 11}
                fontWeight="800"
              >
                {isAr ? 'الماصة 10 µL' : '10 µL Pipette'}
              </text>
            )}
          </g>
        </svg>
      </div>

      {/* Navigation Footer */}
      <div className="shrink-0 flex items-center justify-between gap-2 pb-0.5">
        <span className="text-[11px] font-bold text-slate-500 truncate">
          {isAr
            ? 'اسحب الماصة مباشرة: صندوق الأطراف ← الكاشف ← الأنبوب ← سلة الطرد'
            : 'Drag pipette directly: Tip Box → Reagent → PCR Tube → Waste Bin'}
        </span>
        <button
          type="button"
          data-testid="pcr-goto-cycler"
          disabled={!prepComplete}
          onClick={() => {
            labAudio.playClick();
            onProceedToCycler();
          }}
          className={`h-11 px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 shrink-0 cursor-pointer transition-all whitespace-nowrap ${
            prepComplete
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
              : 'bg-slate-200 text-slate-400 cursor-not-allowed'
          }`}
        >
          <span>{t('pcrGel.stageCycler')}</span>
          <ForwardIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

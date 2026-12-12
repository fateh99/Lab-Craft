import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Power,
  Sparkles,
} from 'lucide-react';
import {
  ElectrodeColor,
  GEL_LADDER_BANDS_BP,
  GelBandSpec,
  GelSourceId,
  GelWellId,
  PcrGelEvaluation,
  PcrGelState,
  TankTerminalId,
  areAllGelWellsLoaded,
  bpToGelYNorm,
  getElectrodePolarity,
} from '../../engine/pcrGelEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import {
  Point2D,
  clientToSvgPoint,
  isPointInCircle,
  isPointInRect,
} from '../../utils/kineticPointer';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';

interface UvGelSnapshotSvgProps {
  evaluation: PcrGelEvaluation;
  compact?: boolean;
  ladderLabel: string;
  sampleLabel: string;
  negLabel: string;
}

/**
 * Reusable UV Transilluminator Agarose Gel Renderer used in Scene 3 UV Darkroom,
 * LabPad Data Tab, and StudioResultModal visualSlot.
 */
export function UvGelSnapshotSvg({
  evaluation,
  compact = false,
  ladderLabel,
  sampleLabel,
  negLabel,
}: UvGelSnapshotSvgProps) {
  const renderLaneBands = (
    bands: GelBandSpec[],
    laneX: number,
    laneW: number,
    color: string
  ) =>
    bands.map((band, idx) => {
      const y = 34 + band.yNorm * 138;
      return (
        <g key={`${band.bp}-${idx}`}>
          <rect
            x={laneX}
            y={y - (band.fuzzy ? 4 : 2.8)}
            width={laneW}
            height={band.fuzzy ? 8 : 5.5}
            rx={band.fuzzy ? 4 : 2.5}
            fill={color}
            opacity={band.intensity * 0.35}
          />
          <rect
            x={laneX + 2}
            y={y - 1.8}
            width={laneW - 4}
            height={3.6}
            rx={1.8}
            fill={color}
            opacity={Math.min(1, band.intensity + 0.08)}
          />
        </g>
      );
    });

  return (
    <div
      dir="ltr"
      data-testid={compact ? 'pcr-uv-snapshot-compact' : 'pcr-uv-gel-svg'}
      className="w-full rounded-2xl bg-[#090D16] border border-violet-500/45 p-2 sm:p-3 shadow-[inset_0_0_32px_rgba(124,58,237,0.3)]"
    >
      <svg
        direction="ltr"
        style={{ direction: 'ltr' }}
        viewBox="0 0 288 192"
        className={`w-full ${compact ? 'h-36 sm:h-40' : 'h-44 sm:h-52'}`}
        role="img"
        aria-label="UV Transilluminator Agarose Gel"
      >
        <defs>
          <linearGradient id="uvSlabGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1E1B4B" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#0F172A" stopOpacity="0.96" />
          </linearGradient>
        </defs>
        <rect
          x="58"
          y="16"
          width="216"
          height="164"
          rx="10"
          fill="url(#uvSlabGrad)"
          stroke="#6D28D9"
          strokeOpacity="0.55"
          strokeWidth="1.5"
        />
        <text x="97" y="12" textAnchor="middle" fill="#C4B5FD" fontSize="9.5" fontFamily="JetBrains Mono, monospace" fontWeight="700">
          {ladderLabel}
        </text>
        <text x="166" y="12" textAnchor="middle" fill="#7DD3FC" fontSize="9.5" fontFamily="JetBrains Mono, monospace" fontWeight="700">
          {sampleLabel}
        </text>
        <text x="235" y="12" textAnchor="middle" fill="#CBD5E1" fontSize="9.5" fontFamily="JetBrains Mono, monospace" fontWeight="700">
          {negLabel}
        </text>

        {[77, 146, 215].map((wx, i) => (
          <rect
            key={i}
            x={wx}
            y="24"
            width="40"
            height="7"
            rx="2"
            fill="#020617"
            stroke="#7C3AED"
            strokeOpacity="0.5"
            strokeWidth="1"
          />
        ))}

        {GEL_LADDER_BANDS_BP.map((bp) => {
          const y = 34 + bpToGelYNorm(bp) * 138;
          return (
            <g key={bp}>
              <text
                x="50"
                y={y + 3}
                textAnchor="end"
                fill={bp === 500 ? '#4ADE80' : '#94A3B8'}
                fontSize="8.5"
                fontFamily="JetBrains Mono, monospace"
                fontWeight={bp === 500 ? '800' : '600'}
              >
                {bp} bp
              </text>
              <line
                x1="54"
                y1={y}
                x2="62"
                y2={y}
                stroke={bp === 500 ? '#4ADE80' : '#475569'}
                strokeWidth="1"
              />
            </g>
          );
        })}

        {renderLaneBands(evaluation.lanes.ladder, 78, 38, '#38BDF8')}
        {renderLaneBands(evaluation.lanes.sample, 147, 38, '#4ADE80')}
        {renderLaneBands(evaluation.lanes.negControl, 216, 38, '#FB7185')}
      </svg>
    </div>
  );
}

interface PcrGelSceneProps {
  state: PcrGelState;
  evaluation: PcrGelEvaluation;
  onSelectSource: (source: GelSourceId) => void;
  onDispenseWell: (well: GelWellId) => void;
  onConnectWire: (wire: ElectrodeColor, terminal: TankTerminalId) => void;
  onRunVoltage: () => void;
  onToggleUv: () => void;
  onOpenResult: () => void;
}

const DESKTOP_VB_W = 880;
const DESKTOP_VB_H = 420;

const GEL_PIPETTE_HOME_DESKTOP: Point2D = { x: 108, y: 146 };
const GEL_PIPETTE_HOME_PORTRAIT: Point2D = { x: 140, y: 364 };

const BLACK_PLUG_HOME_DESKTOP: Point2D = { x: 760, y: 152 };
const RED_PLUG_HOME_DESKTOP: Point2D = { x: 760, y: 266 };
const BLACK_PLUG_HOME_PORTRAIT: Point2D = { x: 342, y: 412 };
const RED_PLUG_HOME_PORTRAIT: Point2D = { x: 342, y: 494 };

const TOP_TERMINAL_DESKTOP: Point2D = { x: 468, y: 74 };
const BOTTOM_TERMINAL_DESKTOP: Point2D = { x: 468, y: 348 };
const TOP_TERMINAL_PORTRAIT: Point2D = { x: 210, y: 44 };
const BOTTOM_TERMINAL_PORTRAIT: Point2D = { x: 210, y: 282 };

const SOURCE_ZONES_DESKTOP: Record<
  GelSourceId,
  { rect: { x: number; y: number; width: number; height: number }; color: string; short: string }
> = {
  ladder: { rect: { x: 42, y: 262, width: 74, height: 112 }, color: '#0284C7', short: 'LAD' },
  sample: { rect: { x: 124, y: 262, width: 74, height: 112 }, color: '#059669', short: 'SMP' },
  neg_control: { rect: { x: 206, y: 262, width: 74, height: 112 }, color: '#475569', short: 'NEG' },
};

const SOURCE_ZONES_PORTRAIT: Record<
  GelSourceId,
  { rect: { x: number; y: number; width: number; height: number }; color: string; short: string }
> = {
  ladder: { rect: { x: 14, y: 424, width: 80, height: 122 }, color: '#0284C7', short: 'LAD' },
  sample: { rect: { x: 100, y: 424, width: 80, height: 122 }, color: '#059669', short: 'SMP' },
  neg_control: { rect: { x: 186, y: 424, width: 80, height: 122 }, color: '#475569', short: 'NEG' },
};

const WELL_ZONES_DESKTOP: Record<
  GelWellId,
  { rect: { x: number; y: number; width: number; height: number }; xCenter: number }
> = {
  ladder: { rect: { x: 356, y: 106, width: 68, height: 64 }, xCenter: 390 },
  sample: { rect: { x: 434, y: 106, width: 68, height: 64 }, xCenter: 468 },
  neg_control: { rect: { x: 512, y: 106, width: 68, height: 64 }, xCenter: 546 },
};

const WELL_ZONES_PORTRAIT: Record<
  GelWellId,
  { rect: { x: number; y: number; width: number; height: number }; xCenter: number }
> = {
  ladder: { rect: { x: 52, y: 78, width: 92, height: 68 }, xCenter: 98 },
  sample: { rect: { x: 164, y: 78, width: 92, height: 68 }, xCenter: 210 },
  neg_control: { rect: { x: 276, y: 78, width: 92, height: 68 }, xCenter: 322 },
};

/**
 * Scene 3 — Tactile Agarose Gel Electrophoresis & UV Transilluminator Bench.
 * Drag the Gel Micropipette to load DNA Ladder, Sample, and Neg. Control into the 3 wells,
 * and physically drag the Black (-) and Red (+) electrode plugs onto Top/Bottom terminals.
 * Only hardware switches (100 V Power Supply & UV Lamp) and Result Review remain buttons.
 */
export function PcrGelScene({
  state,
  evaluation,
  onSelectSource,
  onDispenseWell,
  onConnectWire,
  onRunVoltage,
  onToggleUv,
  onOpenResult,
}: PcrGelSceneProps) {
  const { t, lang } = useI18n();
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();
  const svgRef = useRef<SVGSVGElement | null>(null);

  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_VB_W;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_VB_H;
  const pipetteHome = isPortrait ? GEL_PIPETTE_HOME_PORTRAIT : GEL_PIPETTE_HOME_DESKTOP;
  const blackPlugHome = isPortrait ? BLACK_PLUG_HOME_PORTRAIT : BLACK_PLUG_HOME_DESKTOP;
  const redPlugHome = isPortrait ? RED_PLUG_HOME_PORTRAIT : RED_PLUG_HOME_DESKTOP;
  const topTerminalPt = isPortrait ? TOP_TERMINAL_PORTRAIT : TOP_TERMINAL_DESKTOP;
  const bottomTerminalPt = isPortrait ? BOTTOM_TERMINAL_PORTRAIT : BOTTOM_TERMINAL_DESKTOP;
  const sourceZones = isPortrait ? SOURCE_ZONES_PORTRAIT : SOURCE_ZONES_DESKTOP;
  const wellZones = isPortrait ? WELL_ZONES_PORTRAIT : WELL_ZONES_DESKTOP;

  const [drag, setDrag] = useState<{
    kind: 'pipette' | 'black-plug' | 'red-plug';
    pointerId: number;
    pos: Point2D;
  } | null>(null);

  const polarity = getElectrodePolarity(state);
  const allWellsLoaded = areAllGelWellsLoaded(state);
  const migrationDone = state.migrationProgress >= 100;
  const migrationRunning = state.voltageOn && !migrationDone;
  const canSwitchVoltage =
    allWellsLoaded && polarity !== 'disconnected' && !state.voltageOn && !migrationDone;

  const startDrag = (
    kind: 'pipette' | 'black-plug' | 'red-plug',
    e: React.PointerEvent<SVGGElement>
  ) => {
    if (state.voltageOn || migrationDone) return;
    e.preventDefault();
    e.stopPropagation();
    svgRef.current?.setPointerCapture?.(e.pointerId);
    const pt = clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vbW, vbH);
    setDrag({ kind, pointerId: e.pointerId, pos: pt });
    labAudio.playClick();
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drag || drag.pointerId !== e.pointerId) return;
    const pt = clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vbW, vbH);
    setDrag((prev) => (prev ? { ...prev, pos: pt } : null));
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drag || drag.pointerId !== e.pointerId) return;
    try {
      svgRef.current?.releasePointerCapture?.(e.pointerId);
    } catch {
      // ignore
    }

    if (drag.kind === 'pipette') {
      const tipPt: Point2D = { x: drag.pos.x, y: drag.pos.y + 46 };
      let hitSource: GelSourceId | null = null;
      for (const sId of ['ladder', 'sample', 'neg_control'] as GelSourceId[]) {
        if (isPointInRect(tipPt, sourceZones[sId].rect) || isPointInRect(drag.pos, sourceZones[sId].rect)) {
          hitSource = sId;
          break;
        }
      }
      if (hitSource) {
        labAudio.playLiquidDrop();
        onSelectSource(hitSource);
      } else if (state.gelPipetteLoaded) {
        for (const wId of ['ladder', 'sample', 'neg_control'] as GelWellId[]) {
          if (isPointInRect(tipPt, wellZones[wId].rect) || isPointInRect(drag.pos, wellZones[wId].rect)) {
            labAudio.playLiquidDrop();
            onDispenseWell(wId);
            break;
          }
        }
      }
    } else {
      const wire: ElectrodeColor = drag.kind === 'black-plug' ? 'black' : 'red';
      if (isPointInCircle(drag.pos, topTerminalPt.x, topTerminalPt.y, 52)) {
        labAudio.playPipetteSnap();
        onConnectWire(wire, 'top');
      } else if (isPointInCircle(drag.pos, bottomTerminalPt.x, bottomTerminalPt.y, 52)) {
        labAudio.playPipetteSnap();
        onConnectWire(wire, 'bottom');
      }
    }

    setDrag(null);
  };

  const uvBannerInfo = (() => {
    if (evaluation.primaryFault === 'reversed_electrodes') {
      return { tone: 'bg-rose-950/90 border-rose-500/70 text-rose-100', text: t('pcrGel.uvBannerReversed'), isPass: false };
    }
    if (evaluation.primaryFault === 'cross_contamination') {
      return { tone: 'bg-amber-950/90 border-amber-500/70 text-amber-100', text: t('pcrGel.uvBannerContaminated'), isPass: false };
    }
    if (evaluation.passed) {
      return { tone: 'bg-emerald-950/90 border-emerald-500/70 text-emerald-100', text: t('pcrGel.uvBannerPerfect'), isPass: true };
    }
    return {
      tone: 'bg-amber-950/90 border-amber-500/70 text-amber-100',
      text: evaluation.primaryFault === 'annealing_too_high' ? t('pcrGel.uvBannerAnnealingHigh') : t('pcrGel.uvBannerAnnealingLow'),
      isPass: false,
    };
  })();

  const blackPlugPos: Point2D =
    drag?.kind === 'black-plug'
      ? drag.pos
      : state.topTerminalWire === 'black'
        ? topTerminalPt
        : state.bottomTerminalWire === 'black'
          ? bottomTerminalPt
          : blackPlugHome;

  const redPlugPos: Point2D =
    drag?.kind === 'red-plug'
      ? drag.pos
      : state.topTerminalWire === 'red'
        ? topTerminalPt
        : state.bottomTerminalWire === 'red'
          ? bottomTerminalPt
          : redPlugHome;

  const pipettePos = drag?.kind === 'pipette' ? drag.pos : pipetteHome;
  const cordAnchorX = isPortrait ? 304 : 716;
  const blackCordAnchorY = isPortrait ? 412 : 152;
  const redCordAnchorY = isPortrait ? 494 : 266;

  return (
    <div
      data-testid="pcr-scene-gel"
      className="flex-1 min-h-0 w-full max-w-5xl mx-auto px-2.5 sm:px-6 py-1.5 sm:py-2.5 flex flex-col justify-between gap-2 overflow-hidden"
    >
      {/* UV Darkroom View OR Tactile Gel Electrophoresis Tank */}
      {state.uvMode ? (
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-2.5 overflow-y-auto pb-2">
          <div className="w-full max-w-xl">
            <UvGelSnapshotSvg
              evaluation={evaluation}
              ladderLabel={t('pcrGel.gelSourceLadder')}
              sampleLabel={t('pcrGel.gelSourceSample')}
              negLabel={t('pcrGel.gelSourceNeg')}
            />
          </div>
          <div
            data-testid="pcr-uv-banner"
            className={`w-full max-w-xl rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 ${uvBannerInfo.tone}`}
          >
            <div className="flex items-center gap-2 text-xs font-extrabold">
              {uvBannerInfo.isPass ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
              )}
              <span>{uvBannerInfo.text}</span>
            </div>
            <button
              type="button"
              data-testid="pcr-inspect-result-btn"
              onClick={() => {
                labAudio.playClick();
                onOpenResult();
              }}
              className="h-9 px-3.5 rounded-xl bg-white text-slate-950 hover:bg-slate-100 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ClipboardCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('pcrGel.inspectResultBtn')}</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          data-testid="pcr-gel-tank"
          data-tour="pcr-gel-tank"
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
            aria-label={isAr ? 'حوض الترحيل الكهربائي لجل الآغاروز' : 'Agarose Gel Electrophoresis Bench'}
          >
            <rect x="0" y="0" width={vbW} height={vbH} fill="#F8FAFC" />
            <rect
              x="0"
              y={isPortrait ? 316 : 366}
              width={vbW}
              height={isPortrait ? 244 : 54}
              fill="#E2E8F0"
            />

            {/* ELECTROPHORESIS TANK & AGAROSE GEL SLAB */}
            <rect
              x={isPortrait ? 16 : 314}
              y={isPortrait ? 14 : 42}
              width={isPortrait ? 388 : 308}
              height={isPortrait ? 292 : 332}
              rx="22"
              fill="#E2E8F0"
              stroke="#94A3B8"
              strokeWidth="2.4"
            />
            <rect
              x={isPortrait ? 34 : 334}
              y={isPortrait ? 68 : 96}
              width={isPortrait ? 352 : 268}
              height={isPortrait ? 188 : 224}
              rx="14"
              fill="#E0F2FE"
              stroke="#7DD3FC"
              strokeWidth="2"
            />

            {/* TOP ELECTRODE TERMINAL (Near Wells — Should be Black Cathode -) */}
            <g data-testid="gel-terminal-top">
              <circle
                cx={topTerminalPt.x}
                cy={topTerminalPt.y}
                r="22"
                fill={
                  state.topTerminalWire === 'black'
                    ? '#0F172A'
                    : state.topTerminalWire === 'red'
                      ? '#DC2626'
                      : '#FFFFFF'
                }
                stroke="#64748B"
                strokeWidth="2.4"
              />
              <text
                x={topTerminalPt.x}
                y={topTerminalPt.y + 5}
                textAnchor="middle"
                direction="ltr"
                unicodeBidi="isolate"
                fill={state.topTerminalWire ? '#FFFFFF' : '#0F172A'}
                fontSize={isPortrait ? 14 : 11}
                fontFamily="JetBrains Mono, monospace"
                fontWeight="800"
              >
                {state.topTerminalWire === 'black' ? '−' : state.topTerminalWire === 'red' ? '+' : 'TOP'}
              </text>
            </g>

            {/* BOTTOM ELECTRODE TERMINAL (Far End — Should be Red Anode +) */}
            <g data-testid="gel-terminal-bottom">
              <circle
                cx={bottomTerminalPt.x}
                cy={bottomTerminalPt.y}
                r="22"
                fill={
                  state.bottomTerminalWire === 'black'
                    ? '#0F172A'
                    : state.bottomTerminalWire === 'red'
                      ? '#DC2626'
                      : '#FFFFFF'
                }
                stroke="#64748B"
                strokeWidth="2.4"
              />
              <text
                x={bottomTerminalPt.x}
                y={bottomTerminalPt.y + 5}
                textAnchor="middle"
                direction="ltr"
                unicodeBidi="isolate"
                fill={state.bottomTerminalWire ? '#FFFFFF' : '#0F172A'}
                fontSize={isPortrait ? 14 : 11}
                fontFamily="JetBrains Mono, monospace"
                fontWeight="800"
              >
                {state.bottomTerminalWire === 'black' ? '−' : state.bottomTerminalWire === 'red' ? '+' : 'BTM'}
              </text>
            </g>

            {/* 3 AGAROSE GEL LOADING WELLS & MIGRATING DYE FRONTS */}
            {(['ladder', 'sample', 'neg_control'] as GelWellId[]).map((wId) => {
              const wz = wellZones[wId];
              const loaded = state.loadedWells[wId];
              const wellY = isPortrait ? 100 : 124;
              const dyeStart = isPortrait ? 116 : 138;
              const dyeTravel = isPortrait ? 104 : 144;
              const dyeY =
                dyeStart +
                (polarity === 'reversed'
                  ? -(state.migrationProgress / 100) * 26
                  : (state.migrationProgress / 100) * dyeTravel);
              return (
                <g key={wId} data-testid={`gel-well-${wId}`}>
                  <rect
                    x={wz.xCenter - (isPortrait ? 34 : 26)}
                    y={wellY}
                    width={isPortrait ? 68 : 52}
                    height={isPortrait ? 16 : 14}
                    rx="4"
                    fill={loaded ? '#1D4ED8' : '#0F172A'}
                    stroke="#38BDF8"
                    strokeWidth="1.8"
                  />
                  <text
                    x={wz.xCenter}
                    y={wellY - 8}
                    textAnchor="middle"
                    fill="#0F172A"
                    fontSize={isPortrait ? 14 : 9.5}
                    fontWeight="800"
                  >
                    {wId === 'ladder' ? 'LAD' : wId === 'sample' ? 'SMP' : 'NEG'}
                  </text>
                  {loaded && state.migrationProgress > 0 && (
                    <rect
                      x={wz.xCenter - (isPortrait ? 28 : 22)}
                      y={Math.max(isPortrait ? 74 : 100, Math.min(isPortrait ? 236 : 306, dyeY))}
                      width={isPortrait ? 56 : 44}
                      height="8"
                      rx="4"
                      fill="#2563EB"
                      opacity="0.82"
                    />
                  )}
                </g>
              );
            })}

            {/* Polarity Readout inside Tank */}
            <text
              x={isPortrait ? 210 : 468}
              y={isPortrait ? 244 : 308}
              textAnchor="middle"
              data-testid="gel-polarity-status"
              fill={polarity === 'correct' ? '#047857' : polarity === 'reversed' ? '#BE123C' : '#0F172A'}
              fontSize={isPortrait ? 13.5 : 10.5}
              fontWeight="800"
            >
              {polarity === 'correct'
                ? isAr
                  ? 'قطبية صحيحة: أسود (−) أعلى ← أحمر (+) أسفل'
                  : 'Polarity OK: Black (−) Top → Red (+) Bottom'
                : polarity === 'reversed'
                  ? isAr
                    ? 'قطبية معكوسة! (DNA يخرج للخلف)'
                    : 'Reversed Polarity! (DNA runs off top)'
                  : isAr
                    ? 'اسحب الأسود (−) والأحمر (+) إلى القطبين'
                    : 'Drag Black (−) & Red (+) plugs to terminals'}
            </text>

            {/* 3 DNA SOURCE TUBES */}
            {(['ladder', 'sample', 'neg_control'] as GelSourceId[]).map((sId) => {
              const sz = sourceZones[sId];
              const cx = sz.rect.x + sz.rect.width / 2;
              const selected = state.gelPipetteLoaded === sId;
              const done = state.loadedWells[sId];
              return (
                <g key={sId} data-testid={`gel-source-${sId}`}>
                  <rect
                    x={sz.rect.x}
                    y={sz.rect.y}
                    width={sz.rect.width}
                    height={sz.rect.height}
                    rx="14"
                    fill={selected ? '#EFF6FF' : '#FFFFFF'}
                    stroke={done ? '#10B981' : selected ? sz.color : '#CBD5E1'}
                    strokeWidth="2.2"
                  />
                  <rect x={cx - 13} y={sz.rect.y + 12} width="26" height="10" rx="3" fill={sz.color} />
                  <rect x={cx - 14} y={sz.rect.y + 22} width="28" height="44" rx="6" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.8" />
                  <rect x={cx - 12} y={sz.rect.y + 38} width="24" height="26" rx="4" fill={sz.color} opacity="0.58" />
                  <text
                    x={cx}
                    y={sz.rect.y + (isPortrait ? 89 : 84)}
                    textAnchor="middle"
                    direction="ltr"
                    unicodeBidi="isolate"
                    fill="#0F172A"
                    fontSize={isPortrait ? 15 : 10.5}
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="800"
                  >
                    {sz.short}
                  </text>
                  <text
                    x={cx}
                    y={sz.rect.y + (isPortrait ? 109 : 99)}
                    textAnchor="middle"
                    fill={done ? '#047857' : '#334155'}
                    fontSize={isPortrait ? 12.5 : 9}
                    fontWeight="700"
                  >
                    {done ? '✓' : isAr ? 'اسحب' : 'Load'}
                  </text>
                </g>
              );
            })}

            {/* POWER SUPPLY BOX + DRAGGABLE BLACK (-) & RED (+) CORDS */}
            <rect
              x={isPortrait ? 276 : 688}
              y={isPortrait ? 326 : 88}
              width={isPortrait ? 130 : 148}
              height={isPortrait ? 220 : 244}
              rx="18"
              fill="#0F172A"
              stroke="#334155"
              strokeWidth="2.2"
            />
            <text
              x={isPortrait ? 341 : 762}
              y={isPortrait ? 356 : 116}
              textAnchor="middle"
              data-testid="gel-voltage-readout"
              direction="ltr"
              unicodeBidi="isolate"
              fill="#38BDF8"
              fontSize={isPortrait ? 14 : 12}
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
            >
              {state.voltageOn ? '100 V ON' : '100 V'}
            </text>

            {/* Black (-) Cord & Draggable Banana Plug */}
            <path
              d={`M ${cordAnchorX} ${blackCordAnchorY} C ${cordAnchorX - 50} ${blackCordAnchorY}, ${blackPlugPos.x + 48} ${blackPlugPos.y}, ${blackPlugPos.x} ${blackPlugPos.y}`}
              fill="none"
              stroke="#0F172A"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <g
              data-testid="gel-wire-black"
              transform={`translate(${blackPlugPos.x}, ${blackPlugPos.y})`}
              onPointerDown={(e) => startDrag('black-plug', e)}
              className="cursor-grab active:cursor-grabbing"
            >
              <circle r={isPortrait ? 28 : 22} fill="transparent" />
              <circle r={isPortrait ? 19 : 15} fill="#0F172A" stroke="#94A3B8" strokeWidth="2.6" />
              <text y="6" textAnchor="middle" fill="#FFFFFF" fontSize={isPortrait ? 18 : 14} fontWeight="800">−</text>
            </g>

            {/* Red (+) Cord & Draggable Banana Plug */}
            <path
              d={`M ${cordAnchorX} ${redCordAnchorY} C ${cordAnchorX - 50} ${redCordAnchorY}, ${redPlugPos.x + 48} ${redPlugPos.y}, ${redPlugPos.x} ${redPlugPos.y}`}
              fill="none"
              stroke="#DC2626"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <g
              data-testid="gel-wire-red"
              transform={`translate(${redPlugPos.x}, ${redPlugPos.y})`}
              onPointerDown={(e) => startDrag('red-plug', e)}
              className="cursor-grab active:cursor-grabbing"
            >
              <circle r={isPortrait ? 28 : 22} fill="transparent" />
              <circle r={isPortrait ? 19 : 15} fill="#DC2626" stroke="#FCA5A5" strokeWidth="2.6" />
              <text y="6" textAnchor="middle" fill="#FFFFFF" fontSize={isPortrait ? 18 : 14} fontWeight="800">+</text>
            </g>

            {/* Portrait Pipette Dock Pad */}
            {isPortrait && (
              <g>
                <rect x="14" y="326" width="252" height="88" rx="16" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
                <text x="140" y="404" textAnchor="middle" fill="#0F172A" fontSize="14" fontWeight="800">
                  {isAr ? 'اسحب ماصة الجل لتحميل الآبار' : 'Drag Gel Pipette to load wells'}
                </text>
              </g>
            )}

            {/* DRAGGABLE GEL MICROPIPETTE */}
            <g
              data-testid="gel-pipette-tool"
              transform={`translate(${pipettePos.x}, ${pipettePos.y}) rotate(${
                drag?.kind === 'pipette' ? -8 : isPortrait ? -88 : 0
              })`}
              onPointerDown={(e) => startDrag('pipette', e)}
              className={allWellsLoaded ? 'opacity-45 cursor-default' : 'cursor-grab active:cursor-grabbing'}
            >
              <rect x="-48" y="-84" width="96" height="168" fill="transparent" />
              <rect x="-7" y="-70" width="14" height="14" rx="4" fill="#0284C7" />
              <rect x="-13" y="-56" width="26" height="62" rx="9" fill="#0F172A" stroke="#334155" strokeWidth="2" />
              <path d="M -7 6 L 7 6 L 4 32 L -4 32 Z" fill="#CBD5E1" />
              <path
                d="M -5 32 L 5 32 L 2 56 L -2 56 Z"
                fill={state.gelPipetteLoaded ? sourceZones[state.gelPipetteLoaded].color : '#E0F2FE'}
                stroke="#0284C7"
                strokeWidth="1.4"
              />
              {!isPortrait && drag?.kind !== 'pipette' && (
                <text x="0" y="74" textAnchor="middle" fill="#0F172A" fontSize="10.5" fontWeight="800">
                  {isAr ? 'ماصة الجل' : 'Gel Pipette'}
                </text>
              )}
            </g>
          </svg>
        </div>
      )}

      {/* Hardware Switches Bar (100 V Power Supply & UV Transilluminator Lamp ONLY) */}
      <div className="shrink-0 flex items-center justify-between gap-2 pb-0.5">
        <button
          type="button"
          data-testid="gel-power-btn"
          disabled={!canSwitchVoltage}
          onClick={() => {
            labAudio.playClick();
            onRunVoltage();
          }}
          className={`flex-1 h-11 px-4 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-all whitespace-nowrap ${
            migrationDone
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-700 cursor-default'
              : migrationRunning
                ? 'bg-sky-600 text-white'
                : canSwitchVoltage
                  ? 'bg-sky-600 hover:bg-sky-700 text-white shadow-sm'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
          }`}
        >
          <Power className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {migrationRunning
              ? t('pcrGel.powerRunning', { pct: Math.round(state.migrationProgress) })
              : migrationDone
                ? t('pcrGel.powerDone')
                : t('pcrGel.powerSwitchOn')}
          </span>
        </button>

        <button
          type="button"
          data-testid="gel-uv-btn"
          disabled={!migrationDone}
          onClick={() => {
            labAudio.playUvSwitch(!state.uvMode);
            onToggleUv();
          }}
          className={`flex-1 h-11 px-4 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-all whitespace-nowrap ${
            !migrationDone
              ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
              : state.uvMode
                ? 'bg-violet-600 hover:bg-violet-700 text-white shadow-sm'
                : 'bg-slate-900 hover:bg-slate-800 text-violet-300 shadow-sm'
          }`}
        >
          <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{state.uvMode ? t('pcrGel.uvViewActive') : t('pcrGel.uvSwitchLabel')}</span>
        </button>
      </div>
    </div>
  );
}

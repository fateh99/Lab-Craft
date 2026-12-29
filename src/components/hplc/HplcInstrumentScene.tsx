import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  FileBarChart2,
  Info,
  Play,
} from 'lucide-react';
import {
  FirstPersonHplcState,
  HplcColumnId,
  HplcEvaluationResult,
} from '../../engine/hplcBenchEngine';
import {
  ChromatogramPoint,
  HPLC_COLUMNS,
  getHplcColumnSpec,
} from '../../engine/hplcEngine';
import { useI18n } from '../../i18n/I18nContext';
import { useViewportLayout } from '../../hooks/useViewportLayout';
import { labAudio } from '../../utils/audio';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { ChemText, renderChemBidi } from '../common/ChemText';
import { ChromatogramCanvas } from './ChromatogramCanvas';

interface HplcInstrumentSceneProps {
  bench: FirstPersonHplcState;
  liveSeries: ChromatogramPoint[];
  chromProgress: number;
  runStatus: 'idle' | 'running' | 'complete' | 'alarm_overpressure';
  livePressureBar: number;
  evaluation: HplcEvaluationResult | null;
  isExamMode?: boolean;
  onSelectColumn: (columnId: HplcColumnId) => void;
  onLoadVial: () => void;
  onPressRun: () => void;
  onOpenReport: () => void;
}

const FLOW_STAGES = [
  { id: 'autosampler', label: 'Autosampler A1', end: 0.22 },
  { id: 'tubing', label: 'Tubing', end: 0.48 },
  { id: 'column', label: 'Column', end: 0.78 },
  { id: 'detector', label: 'UV 254 nm', end: 1.0 },
] as const;

function resolveFlowStageIndex(progress: number): number {
  if (progress <= 0) return -1;
  if (progress < 0.22) return 0;
  if (progress < 0.48) return 1;
  if (progress < 0.78) return 2;
  return 3;
}

/**
 * Scene 3 — HPLC Instrument & Live Chromatogram Studio.
 * Centered sleek analytical HPLC stack with column selector, live pressure limit,
 * 4-stage animated sample path, interactive Autosampler Slot A1, and ChromatogramCanvas.
 */
export function HplcInstrumentScene({
  bench,
  liveSeries,
  chromProgress,
  runStatus,
  livePressureBar,
  evaluation,
  isExamMode = false,
  onSelectColumn,
  onLoadVial,
  onPressRun,
  onOpenReport,
}: HplcInstrumentSceneProps) {
  const { t, lang } = useI18n();
  const { isShortLandscape } = useViewportLayout();
  const isAr = lang === 'ar';
  const columnSpec = getHplcColumnSpec(bench.selectedColumn);
  const isOverLimit = livePressureBar > columnSpec.maxPressureBar;
  const isMismatch = columnSpec.compatibility === 'mismatch';
  const activeStageIndex = resolveFlowStageIndex(chromProgress);
  const blockedAtColumn =
    runStatus === 'alarm_overpressure' ||
    (runStatus === 'running' &&
      Boolean(evaluation?.overpressureTriggered) &&
      chromProgress >= 0.56);

  const [vialDrag, setVialDrag] = useState<{
    x: number;
    y: number;
    overSlot: boolean;
  } | null>(null);

  const slotRef = useRef<HTMLDivElement>(null);
  const vialDragRef = useRef<{
    pointerId: number;
    captureEl: Element | null;
  } | null>(null);

  const hitSlot = (x: number, y: number, pad = 28) => {
    const el = slotRef.current;
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return (
      x >= r.left - pad &&
      x <= r.right + pad &&
      y >= r.top - pad &&
      y <= r.bottom + pad
    );
  };

  const cleanupVialDrag = (target?: Element | null) => {
    const active = vialDragRef.current;
    if (!active) return;
    safeReleasePointerCapture(target ?? active.captureEl, active.pointerId);
    vialDragRef.current = null;
    setVialDrag(null);
  };

  useEffect(() => {
    return () => {
      cleanupVialDrag();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleVialPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (bench.vialLoadedInHplc) return;
    e.preventDefault();
    labAudio.playClick();
    const target = e.currentTarget;
    safeSetPointerCapture(target, e.pointerId);
    vialDragRef.current = { pointerId: e.pointerId, captureEl: target };
    setVialDrag({
      x: e.clientX,
      y: e.clientY,
      overSlot: hitSlot(e.clientX, e.clientY),
    });
  };

  const handleVialPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const active = vialDragRef.current;
    if (!active || active.pointerId !== e.pointerId) return;
    setVialDrag({
      x: e.clientX,
      y: e.clientY,
      overSlot: hitSlot(e.clientX, e.clientY),
    });
  };

  const handleVialPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const active = vialDragRef.current;
    if (!active || active.pointerId !== e.pointerId) return;
    const droppedOnSlot = hitSlot(e.clientX, e.clientY, 34);
    cleanupVialDrag(e.currentTarget);
    if (droppedOnSlot) {
      labAudio.playGlassClink();
      onLoadVial();
    }
  };

  const handleVialPointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    const active = vialDragRef.current;
    if (!active || active.pointerId !== e.pointerId) return;
    // Non-committing cancel cleanup so canceled touches never trigger accidental drops
    cleanupVialDrag(e.currentTarget);
  };

  const clampedTravelPct =
    runStatus === 'alarm_overpressure'
      ? 62
      : Math.max(0, Math.min(100, Math.round(chromProgress * 100)));

  return (
    <div
      data-testid="hplc-scene-instrument"
      className={`w-full h-full flex flex-col items-center justify-center pt-1 pb-2 relative overflow-hidden ${
        isShortLandscape ? 'px-2.5' : 'px-2.5 sm:px-6'
      }`}
    >
      <div
        className={`w-full max-w-5xl flex items-center justify-center ${
          isShortLandscape
            ? 'flex-row gap-3'
            : 'flex-col sm:flex-row gap-2.5 sm:gap-8'
        }`}
      >
        {/* START: Draggable Filled 2 mL HPLC Sample Vial */}
        <div
          className={`flex items-center shrink-0 ${
            isShortLandscape ? 'flex-col gap-1.5' : 'sm:flex-col gap-2.5'
          }`}
        >
          <div
            data-testid="hplc-vial-draggable"
            onPointerDown={handleVialPointerDown}
            onPointerMove={handleVialPointerMove}
            onPointerUp={handleVialPointerUp}
            onPointerCancel={handleVialPointerCancel}
            onLostPointerCapture={handleVialPointerCancel}
            className={`rounded-2xl border-2 flex flex-col items-center gap-1 transition-all touch-none ${
              isShortLandscape ? 'w-26 p-2' : 'w-24 sm:w-32 p-2 sm:p-3'
            } ${
              bench.vialLoadedInHplc
                ? 'bg-emerald-50/70 border-emerald-300 opacity-65'
                : vialDrag
                  ? 'opacity-40 border-sky-400'
                  : 'bg-white border-sky-400 ring-4 ring-sky-100 shadow-md cursor-grab active:cursor-grabbing hover:scale-105'
            }`}
          >
            {/* 2 mL Vial Graphic */}
            <div className="flex flex-col items-center">
              <div className="w-6 sm:w-7 h-2.5 sm:h-3 rounded-t-md bg-sky-600 border border-sky-800" />
              <div
                className={`rounded-b-lg bg-white border-2 border-slate-300 relative overflow-hidden shadow-xs ${
                  isShortLandscape ? 'w-9 h-12' : 'w-9 sm:w-10 h-11 sm:h-16'
                }`}
              >
                <div className="absolute inset-x-0 bottom-0 h-[78%] bg-gradient-to-t from-sky-300/80 to-emerald-200/60" />
                <span className="absolute inset-0 flex items-center justify-center font-lab-mono text-[8px] font-extrabold text-slate-800">
                  SMP
                </span>
              </div>
            </div>
            <span className="text-[9px] sm:text-[10px] font-extrabold text-slate-800 text-center leading-tight">
              {bench.vialLoadedInHplc
                ? 'VIAL A1 ✓'
                : renderChemBidi(t('hplcStudio.vialReadyBadge'), isAr, 'font-lab-mono')}
            </span>
          </div>

          {!bench.vialLoadedInHplc && (
            <span
              className={`font-extrabold text-sky-800 bg-sky-50 border border-sky-200 px-2.5 py-1 rounded-full text-center leading-snug ${
                isShortLandscape
                  ? 'text-[9.5px] max-w-[132px]'
                  : 'text-[10px] sm:text-[11px] max-w-[155px]'
              }`}
            >
              {renderChemBidi(t('hplcStudio.dragVialToSlotHint'), isAr, 'font-lab-mono')}
            </span>
          )}
        </div>

        {/* CENTER HERO: Modern Analytical HPLC Stack + Column Selector + Sample Path */}
        <div className="flex flex-col items-center w-full max-w-2xl min-w-0">
          <div
            className={`w-full bg-gradient-to-b from-white via-slate-50 to-slate-200 border-2 shadow-2xl transition-all ${
              isShortLandscape
                ? 'rounded-2xl p-2 space-y-1.5'
                : 'rounded-3xl p-2.5 sm:p-4 space-y-2 sm:space-y-2.5'
            } ${
              runStatus === 'alarm_overpressure'
                ? 'border-rose-500 ring-4 ring-rose-300/60'
                : isMismatch && isExamMode
                  ? 'border-amber-400 ring-2 ring-amber-200/70'
                  : 'border-slate-300'
            }`}
          >
            {/* Top Hardware Bar: Active Column + Live Bar Pressure / Max Limit */}
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                    runStatus === 'alarm_overpressure'
                      ? 'bg-rose-500 animate-pulse'
                      : isMismatch
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                  }`}
                />
                <span
                  dir="ltr"
                  data-testid="hplc-chassis-label"
                  className="font-lab-mono text-[11px] sm:text-sm font-extrabold text-slate-900 truncate"
                >
                  HPLC SYSTEM • {columnSpec.id} 254 nm
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  dir="ltr"
                  data-testid="hplc-bezel-pressure"
                  className={`font-lab-mono text-[10px] sm:text-xs font-extrabold px-2 py-0.5 rounded-lg border tabular-nums ${
                    isOverLimit || runStatus === 'alarm_overpressure'
                      ? 'bg-rose-100 border-rose-300 text-rose-700'
                      : livePressureBar > columnSpec.maxPressureBar * 0.85
                        ? 'bg-amber-100 border-amber-300 text-amber-800'
                        : 'bg-slate-900 border-slate-700 text-sky-300'
                  }`}
                >
                  {livePressureBar} / {columnSpec.maxPressureBar} bar
                </span>
                <span className="hidden sm:inline font-lab-mono text-[11px] font-bold text-slate-500">
                  1.0 mL/min
                </span>
              </div>
            </div>

            {/* Compact Column Selector Strip (C18 / C8 / PFP / HILIC / CN) */}
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar">
              <span className="text-[10px] font-extrabold text-slate-500 shrink-0 me-0.5">
                {isAr ? 'العمود:' : 'Col:'}
              </span>
              {HPLC_COLUMNS.map((col) => {
                const active = col.id === bench.selectedColumn;
                const warnCol = col.compatibility === 'mismatch';
                return (
                  <button
                    key={col.id}
                    type="button"
                    data-testid={`hplc-column-${col.id.toLowerCase()}`}
                    disabled={runStatus === 'running'}
                    onClick={() => {
                      labAudio.playClick();
                      onSelectColumn(col.id);
                    }}
                    className={`shrink-0 px-2 rounded-xl border font-extrabold inline-flex items-center gap-1 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-wait ${
                      isShortLandscape
                        ? 'py-0.5 text-[9.5px]'
                        : 'py-1 text-[10px] sm:text-[11px]'
                    } ${
                      active
                        ? warnCol
                          ? 'bg-amber-500 border-amber-600 text-white shadow-xs'
                          : 'bg-sky-600 border-sky-700 text-white shadow-xs'
                        : warnCol
                          ? 'bg-amber-50/70 border-amber-200 text-amber-900 hover:bg-amber-100'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-sky-300'
                    }`}
                  >
                    <ChemText className="font-lab-mono">{col.id}</ChemText>
                    <span
                      dir="ltr"
                      className={`hidden md:inline font-lab-mono text-[9px] ${
                        active ? 'text-white/90' : 'text-slate-400'
                      }`}
                    >
                      {col.mode}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Non-blocking Inline Guidance / Exam-Mode Violation Banner */}
            {(isMismatch || isOverLimit) && (
              <div
                data-testid={
                  isExamMode && (isMismatch || isOverLimit)
                    ? 'hplc-exam-violation-banner'
                    : 'hplc-training-column-hint'
                }
                className={`rounded-xl px-2.5 py-1.5 border text-[10px] sm:text-[11px] font-bold flex items-start gap-1.5 leading-snug ${
                  isExamMode || isOverLimit
                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                {isExamMode || isOverLimit ? (
                  <AlertTriangle
                    className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                ) : (
                  <Info
                    className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                )}
                <span className="min-w-0">
                  {isOverLimit
                    ? isAr
                      ? `مخالفة ضغط زائد: الضغط تجاوز حد عمود \u2066${columnSpec.id}\u2069 (\u2066${columnSpec.maxPressureBar} bar\u2069). رشّح العينة عبر \u20660.45 µm\u2069 لمنع انسداد الفريت.`
                      : `Over-pressure violation: pressure exceeded ${columnSpec.id} limit (${columnSpec.maxPressureBar} bar). Filter through 0.45 µm to prevent frit blockage.`
                    : isExamMode
                      ? isAr
                        ? `مخالفة اختيار عمود (وضع الامتحان): \u2066${columnSpec.id} (${columnSpec.mode})\u2069 غير متوافق مع معايرة \u2066Paracetamol\u2069 المائية؛ يُفضّل عمود \u2066RP-HPLC\u2069 (\u2066C18\u2069 أو \u2066C8\u2069).`
                        : `Column mismatch (Exam Mode): ${columnSpec.id} (${columnSpec.mode}) is unsuitable for the aqueous Paracetamol assay. Prefer RP-HPLC (C18/C8).`
                      : isAr
                        ? `توجيه تدريبي: عمود \u2066${columnSpec.id} (${columnSpec.mode})\u2069 يُستخدم لمركبات مختلفة. لمعايرة \u2066Paracetamol\u2069 المائية يُنصح بـ \u2066C18\u2069 أو \u2066C8\u2069 أو \u2066PFP\u2069.`
                        : `Training tip: ${columnSpec.id} (${columnSpec.mode}) targets different analytes. For aqueous Paracetamol assay, prefer RP-HPLC (C18/C8/PFP).`}
                </span>
              </div>
            )}

            {/* Animated 4-Stage Sample Flow Path (LTR physical fluidics order) */}
            <div
              dir="ltr"
              data-testid="hplc-flow-path"
              className={`rounded-xl bg-slate-900 border border-slate-700 ${
                isShortLandscape ? 'px-2 py-1 space-y-1' : 'px-2.5 py-2 space-y-1.5'
              }`}
            >
              <div className="relative h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-75 ${
                    blockedAtColumn
                      ? 'bg-gradient-to-r from-sky-400 via-amber-400 to-rose-500'
                      : 'bg-gradient-to-r from-sky-500 via-cyan-400 to-emerald-400'
                  }`}
                  style={{ width: `${clampedTravelPct}%` }}
                />
                {chromProgress > 0 && (
                  <span
                    className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full border border-white shadow ${
                      blockedAtColumn
                        ? 'bg-rose-500 animate-ping'
                        : 'bg-cyan-200'
                    }`}
                    style={{ left: `${Math.min(98, Math.max(2, clampedTravelPct))}%` }}
                  />
                )}
              </div>

              <div className="grid grid-cols-4 gap-1 text-center">
                {FLOW_STAGES.map((stage, idx) => {
                  const isDone =
                    runStatus === 'complete' ||
                    (activeStageIndex > idx && !blockedAtColumn);
                  const isActive =
                    activeStageIndex === idx ||
                    (blockedAtColumn && stage.id === 'column');
                  const label =
                    stage.id === 'column' ? `${columnSpec.id} Col` : stage.label;
                  return (
                    <div
                      key={stage.id}
                      data-testid={`hplc-flow-stage-${stage.id}`}
                      data-active={isActive ? 'true' : 'false'}
                      className={`px-1 py-0.5 rounded-md font-lab-mono text-[8.5px] sm:text-[10px] font-extrabold truncate transition-colors ${
                        blockedAtColumn && stage.id === 'column'
                          ? 'bg-rose-500/25 text-rose-200 border border-rose-400/50'
                          : isActive
                            ? 'bg-sky-500/25 text-sky-200 border border-sky-400/50'
                            : isDone
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              : 'text-slate-400 border border-transparent'
                      }`}
                    >
                      {label}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Integrated High-Resolution Live Chromatogram Screen */}
            <div
              onClick={() => {
                if (evaluation) onOpenReport();
              }}
              className={`relative w-full rounded-2xl overflow-hidden border-2 border-slate-800 shadow-inner bg-slate-950 ${
                isShortLandscape ? 'h-[118px]' : 'h-[142px] sm:h-[215px]'
              } ${evaluation ? 'cursor-pointer' : ''}`}
            >
              <ChromatogramCanvas
                points={liveSeries}
                progress={chromProgress}
                overpressureTriggered={runStatus === 'alarm_overpressure'}
                stdLabel={t('hplc.legendStd')}
                smpLabel={t('hplc.legendSmp')}
              />

              {runStatus === 'alarm_overpressure' && (
                <div
                  data-testid="hplc-lcd-overpressure"
                  className="absolute inset-0 bg-rose-950/85 flex flex-col items-center justify-center gap-1.5 px-4 text-center"
                >
                  <AlertTriangle className="w-7 h-7 text-rose-400" />
                  <span
                    dir="ltr"
                    className="font-lab-mono text-xs sm:text-sm font-extrabold text-rose-200"
                  >
                    OVERPRESSURE {evaluation?.peakPressureBar ?? livePressureBar} bar &gt; {columnSpec.maxPressureBar} bar · PUMP HALTED
                  </span>
                </div>
              )}
            </div>

            {/* Bottom Hardware Module: Autosampler Tray Slot A1 + Physical RUN Switch */}
            <div className="flex items-center justify-between gap-2 sm:gap-3 pt-0.5">
              <div
                ref={slotRef}
                data-testid="hplc-autosampler-slot"
                className={`flex-1 rounded-2xl border-2 border-dashed px-2.5 sm:px-3 flex items-center justify-between transition-all min-w-0 ${
                  isShortLandscape ? 'h-9' : 'h-11 sm:h-12'
                } ${
                  vialDrag?.overSlot
                    ? 'border-sky-500 bg-sky-50 ring-4 ring-sky-200'
                    : bench.vialLoadedInHplc
                      ? 'border-emerald-500 bg-emerald-50'
                      : 'border-slate-300 bg-slate-100/80'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <Activity
                    className={`w-4 h-4 shrink-0 ${
                      bench.vialLoadedInHplc
                        ? 'text-emerald-600'
                        : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span
                    dir="ltr"
                    className={`font-lab-mono text-[10px] sm:text-xs font-extrabold truncate ${
                      bench.vialLoadedInHplc
                        ? 'text-emerald-800'
                        : 'text-slate-500'
                    }`}
                  >
                    {bench.vialLoadedInHplc
                      ? 'AUTOSAMPLER · VIAL A1'
                      : 'AUTOSAMPLER SLOT A1'}
                  </span>
                </div>

                {bench.vialLoadedInHplc && (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                )}
              </div>

              {/* Hardware RUN Key */}
              <button
                type="button"
                data-testid="hplc-run-switch"
                onClick={onPressRun}
                disabled={!bench.vialLoadedInHplc || runStatus === 'running'}
                className={`tactile-btn px-4 sm:px-6 rounded-2xl font-lab-mono text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 transition-all shrink-0 ${
                  isShortLandscape ? 'h-9' : 'h-11 sm:h-12'
                } ${
                  runStatus === 'running'
                    ? 'bg-amber-400 border-amber-500 text-slate-950 cursor-wait'
                    : bench.vialLoadedInHplc
                      ? 'bg-emerald-500 hover:bg-emerald-400 border-emerald-600 text-white ring-2 ring-emerald-300 cursor-pointer'
                      : 'bg-slate-200 border-slate-300 text-slate-400 cursor-not-allowed'
                }`}
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>{runStatus === 'running' ? 'RUN...' : 'RUN'}</span>
              </button>

              {evaluation && (
                <button
                  type="button"
                  data-testid="hplc-open-report-btn"
                  onClick={onOpenReport}
                  className={`tactile-btn px-3 sm:px-4 rounded-2xl bg-sky-500 hover:bg-sky-600 border-sky-600 text-white font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    isShortLandscape ? 'h-9' : 'h-11 sm:h-12'
                  }`}
                >
                  <FileBarChart2 className="w-4 h-4" aria-hidden="true" />
                  <span className="hidden sm:inline">{t('hplcStudio.viewReportBtn')}</span>
                </button>
              )}
            </div>
          </div>

          {/* Soft Studio Contact Shadow under HPLC Stack */}
          {!isShortLandscape && (
            <div className="w-[88%] h-4 rounded-full studio-contact-shadow mt-1.5 hidden sm:block" />
          )}
        </div>
      </div>

      {/* Floating Pointer-Tracked Vial Ghost */}
      {vialDrag && (
        <div
          style={{
            left: `${vialDrag.x}px`,
            top: `${vialDrag.y}px`,
            transform: 'translate(-50%, -50%)',
          }}
          className="fixed z-50 pointer-events-none"
        >
          <div className="flex flex-col items-center scale-110 drop-shadow-xl">
            <div className="w-7 h-3 rounded-t-md bg-sky-600 border border-sky-800" />
            <div className="w-10 h-16 rounded-b-lg bg-white border-2 border-sky-500 relative overflow-hidden">
              <div className="absolute inset-x-0 bottom-0 h-[78%] bg-gradient-to-t from-sky-300 to-emerald-200" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useRef, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, FileBarChart2, Play } from 'lucide-react';
import {
  FirstPersonHplcState,
  HplcEvaluationResult,
} from '../../engine/hplcBenchEngine';
import { ChromatogramPoint } from '../../engine/hplcEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import { ChromatogramCanvas } from './ChromatogramCanvas';

interface HplcInstrumentSceneProps {
  bench: FirstPersonHplcState;
  liveSeries: ChromatogramPoint[];
  chromProgress: number;
  runStatus: 'idle' | 'running' | 'complete' | 'alarm_overpressure';
  livePressureBar: number;
  evaluation: HplcEvaluationResult | null;
  onLoadVial: () => void;
  onPressRun: () => void;
  onOpenReport: () => void;
}

/**
 * Scene 3 — HPLC Instrument & Live Chromatogram Studio.
 * Centered sleek analytical HPLC stack with interactive Autosampler Slot A1
 * and integrated high-resolution ChromatogramCanvas (254 nm).
 */
export function HplcInstrumentScene({
  bench,
  liveSeries,
  chromProgress,
  runStatus,
  livePressureBar,
  evaluation,
  onLoadVial,
  onPressRun,
  onOpenReport,
}: HplcInstrumentSceneProps) {
  const { t } = useI18n();
  const [vialDrag, setVialDrag] = useState<{
    x: number;
    y: number;
    overSlot: boolean;
  } | null>(null);

  const slotRef = useRef<HTMLDivElement>(null);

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

  const startVialDrag = (e: React.PointerEvent) => {
    if (bench.vialLoadedInHplc) return;
    e.preventDefault();
    labAudio.playClick();

    const update = (cx: number, cy: number) => {
      setVialDrag({ x: cx, y: cy, overSlot: hitSlot(cx, cy) });
    };
    update(e.clientX, e.clientY);

    const onMove = (ev: PointerEvent) => update(ev.clientX, ev.clientY);
    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);

      if (hitSlot(ev.clientX, ev.clientY, 34)) {
        labAudio.playGlassClink();
        onLoadVial();
      }
      setVialDrag(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  return (
    <div
      data-testid="hplc-scene-instrument"
      className="w-full h-full flex flex-col items-center justify-center px-3 sm:px-6 pt-1 pb-16 sm:pb-18 relative overflow-hidden"
    >
      <div className="w-full max-w-5xl flex flex-col sm:flex-row items-center justify-center gap-5 sm:gap-10">
        {/* START: Draggable Filled 2 mL HPLC Sample Vial */}
        <div className="flex sm:flex-col items-center gap-3 shrink-0">
          <div
            data-testid="hplc-vial-draggable"
            onPointerDown={startVialDrag}
            className={`w-28 sm:w-32 rounded-2xl border-2 p-3 flex flex-col items-center gap-1.5 transition-all touch-none ${
              bench.vialLoadedInHplc
                ? 'bg-emerald-50/70 border-emerald-300 opacity-65'
                : vialDrag
                  ? 'opacity-40 border-sky-400'
                  : 'bg-white border-sky-400 ring-4 ring-sky-100 shadow-md cursor-grab active:cursor-grabbing hover:scale-105'
            }`}
          >
            {/* 2 mL Vial Graphic */}
            <div className="flex flex-col items-center">
              <div className="w-7 h-3 rounded-t-md bg-sky-600 border border-sky-800" />
              <div className="w-10 h-16 sm:h-18 rounded-b-lg bg-white border-2 border-slate-300 relative overflow-hidden shadow-xs">
                <div className="absolute inset-x-0 bottom-0 h-[78%] bg-gradient-to-t from-sky-300/80 to-emerald-200/60" />
                <span className="absolute inset-0 flex items-center justify-center font-lab-mono text-[8px] font-extrabold text-slate-800">
                  SMP
                </span>
              </div>
            </div>
            <span className="font-lab-mono text-[10px] font-extrabold text-slate-800">
              {bench.vialLoadedInHplc
                ? 'VIAL A1 ✓'
                : t('hplcStudio.vialReadyBadge')}
            </span>
          </div>

          {!bench.vialLoadedInHplc && (
            <span className="text-[11px] font-extrabold text-sky-800 bg-sky-50 border border-sky-200 px-3 py-1 rounded-full text-center max-w-[155px]">
              {t('hplcStudio.dragVialToSlotHint')}
            </span>
          )}
        </div>

        {/* CENTER HERO: Modern Analytical HPLC Stack + Integrated Live Chromatogram */}
        <div className="flex flex-col items-center w-full max-w-2xl">
          <div
            className={`w-full rounded-3xl bg-gradient-to-b from-white via-slate-50 to-slate-200 border-2 p-3.5 sm:p-5 shadow-2xl space-y-3 transition-all ${
              runStatus === 'alarm_overpressure'
                ? 'border-rose-500 ring-4 ring-rose-300/60'
                : 'border-slate-300'
            }`}
          >
            {/* Top Hardware Bar: Model + Live Bar Pressure + Wavelength */}
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                <span
                  data-testid="hplc-chassis-label"
                  className="font-lab-mono text-xs sm:text-sm font-extrabold text-slate-900 truncate"
                >
                  HPLC SYSTEM • C18 254 nm
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  dir="ltr"
                  data-testid="hplc-bezel-pressure"
                  className={`font-lab-mono text-xs sm:text-sm font-extrabold px-2.5 py-0.5 rounded-lg border tabular-nums ${
                    livePressureBar > 400
                      ? 'bg-rose-100 border-rose-300 text-rose-700'
                      : 'bg-slate-900 border-slate-700 text-sky-300'
                  }`}
                >
                  {livePressureBar} bar
                </span>
                <span className="hidden sm:inline font-lab-mono text-[11px] font-bold text-slate-500">
                  1.0 mL/min
                </span>
              </div>
            </div>

            {/* Integrated High-Resolution Live Chromatogram Screen */}
            <div
              onClick={() => {
                if (evaluation) onOpenReport();
              }}
              className={`relative h-[185px] sm:h-[240px] w-full rounded-2xl overflow-hidden border-2 border-slate-800 shadow-inner bg-slate-950 ${
                evaluation ? 'cursor-pointer' : ''
              }`}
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
                  <span className="font-lab-mono text-sm font-extrabold text-rose-200">
                    OVERPRESSURE 438 bar · PUMP HALTED
                  </span>
                </div>
              )}
            </div>

            {/* Bottom Hardware Module: Autosampler Tray Slot A1 + Physical RUN Switch */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <div
                ref={slotRef}
                data-testid="hplc-autosampler-slot"
                className={`flex-1 h-12 rounded-2xl border-2 border-dashed px-3 flex items-center justify-between transition-all ${
                  vialDrag?.overSlot
                    ? 'border-sky-500 bg-sky-50 ring-4 ring-sky-200'
                    : bench.vialLoadedInHplc
                      ? 'border-emerald-500 bg-emerald-50'
                      : 'border-slate-300 bg-slate-100/80'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Activity
                    className={`w-4 h-4 ${
                      bench.vialLoadedInHplc
                        ? 'text-emerald-600'
                        : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span
                    className={`font-lab-mono text-xs font-extrabold ${
                      bench.vialLoadedInHplc
                        ? 'text-emerald-800'
                        : 'text-slate-500'
                    }`}
                  >
                    {bench.vialLoadedInHplc ? 'AUTOSAMPLER · VIAL A1' : 'AUTOSAMPLER SLOT A1'}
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
                className={`tactile-btn h-12 px-5 sm:px-6 rounded-2xl font-lab-mono text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 transition-all ${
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
                  className="tactile-btn h-12 px-4 rounded-2xl bg-sky-500 hover:bg-sky-600 border-sky-600 text-white font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <FileBarChart2 className="w-4 h-4" aria-hidden="true" />
                  <span className="hidden sm:inline">{t('hplcStudio.viewReportBtn')}</span>
                </button>
              )}
            </div>
          </div>

          {/* Soft Studio Contact Shadow under HPLC Stack */}
          <div className="w-[88%] h-5 rounded-full studio-contact-shadow mt-2" />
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

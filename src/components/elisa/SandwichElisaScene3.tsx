import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
} from 'lucide-react';
import {
  ELISA_CUTOFF_OFFSET,
  ELISA_NC_MAX_VALID_OD,
  ELISA_PC_MIN_VALID_OD,
  ELISA_WAVELENGTH_NM,
  ELISA_WELL_IDS,
  ElisaVerdictId,
  SandwichElisaState,
  computeElisaOpticalDensities,
} from '../../engine/sandwichElisaEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import { applyTouchPointerOffset } from '../../utils/kineticPointer';
import { computeElisaWellColor } from './SandwichElisaScene2';

export interface SandwichElisaScene3Props {
  state: SandwichElisaState;
  scanning: boolean;
  onInsertStrip: () => void;
  onSubmitVerdict: (verdict: ElisaVerdictId) => void;
}

/**
 * Scene 3 — Tactile 450 nm Microplate Absorbance Reader & Clinical Verdict.
 * Physically grab and drag the yellow-developed 4-well strip directly into the
 * optical reader carrier tray (unified Pointer Events, touch-none, -24px touch offset).
 */
export function SandwichElisaScene3({
  state,
  scanning,
  onInsertStrip,
  onSubmitVerdict,
}: SandwichElisaScene3Props) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const trayRef = useRef<HTMLDivElement | null>(null);
  const [stripDrag, setStripDrag] = useState<{
    pointerId: number;
    dx: number;
    dy: number;
    startX: number;
    startY: number;
    overTray: boolean;
  } | null>(null);

  const od = computeElisaOpticalDensities(state);

  const checkOverTray = (clientX: number, clientY: number, pointerType: string) => {
    const el = trayRef.current;
    if (!el) return false;
    const adj = applyTouchPointerOffset(clientX, clientY, pointerType);
    const r = el.getBoundingClientRect();
    return (
      adj.x >= r.left - 24 &&
      adj.x <= r.right + 24 &&
      adj.y >= r.top - 24 &&
      adj.y <= r.bottom + 24
    );
  };

  const handleStripPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (state.stripInsertedInReader) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    labAudio.playClick();
    setStripDrag({
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      dx: 0,
      dy: 0,
      overTray: false,
    });
  };

  const handleStripPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stripDrag || stripDrag.pointerId !== e.pointerId) return;
    const overTray = checkOverTray(e.clientX, e.clientY, e.pointerType);
    setStripDrag((prev) =>
      prev
        ? {
            ...prev,
            dx: e.clientX - prev.startX,
            dy: e.clientY - prev.startY,
            overTray,
          }
        : null
    );
  };

  const handleStripPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stripDrag || stripDrag.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const overTray = checkOverTray(e.clientX, e.clientY, e.pointerType);
    setStripDrag(null);
    if (overTray && !state.stripInsertedInReader) {
      onInsertStrip();
    }
  };

  const wellRows = [
    {
      id: 'blank' as const,
      code: 'Blank',
      label: isAr ? 'شاهد صفري' : 'Blank',
      value: od.blank,
      note: isAr ? 'مرجع' : 'Ref',
      valid: od.blank < 0.12,
    },
    {
      id: 'nc' as const,
      code: 'NC',
      label: isAr ? 'شاهد سالب' : 'Neg. Ctrl',
      value: od.nc,
      note: `< ${ELISA_NC_MAX_VALID_OD.toFixed(2)}`,
      valid: od.ncValid,
    },
    {
      id: 'pc' as const,
      code: 'PC',
      label: isAr ? 'شاهد موجب' : 'Pos. Ctrl',
      value: od.pc,
      note: `≥ ${ELISA_PC_MIN_VALID_OD.toFixed(2)}`,
      valid: od.pcValid,
    },
    {
      id: 'sample' as const,
      code: 'S',
      label: isAr ? 'عينة المريض' : 'Patient (S)',
      value: od.sample,
      note: isAr ? 'مقارنة بالعتبة' : 'vs. Cut-Off',
      valid: true,
    },
  ];

  return (
    <div className="flex-1 min-h-0 flex flex-col md:flex-row items-center justify-center gap-3 sm:gap-5 px-3 sm:px-6 pb-8 pt-1 overflow-y-auto overscroll-contain">
      {/* Left / Top: 450 nm Microplate Absorbance Reader + Draggable Strip */}
      <div
        data-tour="elisa-reader-stage"
        className="w-full max-w-lg flex flex-col items-center justify-center gap-3 shrink-0"
      >
        <div className="w-full rounded-3xl bg-white/92 border border-slate-200 shadow-sm p-3.5 sm:p-5 flex flex-col gap-3">
          {/* Reader Header */}
          <div className="rounded-2xl bg-slate-900 text-white px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold text-slate-400">
                {isAr ? 'قارئ الامتصاصية الضوئية للميكروبليت' : 'Microplate Absorbance Reader'}
              </div>
              <div
                dir="ltr"
                className="font-lab-mono text-base sm:text-lg font-extrabold text-sky-400 tabular-nums"
              >
                λ = {ELISA_WAVELENGTH_NM} nm ·{' '}
                {scanning
                  ? 'SCANNING...'
                  : state.readerScanComplete
                    ? 'READOUT READY'
                    : 'TRAY OPEN'}
              </div>
            </div>
            <ScanLine
              className={`w-5 h-5 shrink-0 ${
                scanning
                  ? 'text-amber-400 animate-pulse'
                  : state.readerScanComplete
                    ? 'text-emerald-400'
                    : 'text-sky-400'
              }`}
              aria-hidden="true"
            />
          </div>

          {/* Optical Carrier Tray Slot (Drop Target) */}
          <div
            ref={trayRef}
            data-testid="elisa-reader-tray"
            className={`rounded-2xl border-2 border-dashed p-3.5 sm:p-4 transition-all flex flex-col items-center justify-center gap-2 min-h-[104px] ${
              state.stripInsertedInReader
                ? 'border-emerald-400 bg-emerald-50/40'
                : stripDrag?.overTray
                  ? 'border-sky-500 bg-sky-50 ring-4 ring-sky-200/70'
                  : 'border-slate-300 bg-slate-50/70'
            }`}
          >
            {state.stripInsertedInReader ? (
              <>
                <div className="w-full max-w-xs grid grid-cols-4 gap-2 bg-white border border-slate-200 rounded-2xl p-2 shadow-2xs relative overflow-hidden">
                  {scanning && (
                    <div className="absolute inset-y-0 left-0 w-1.5 bg-sky-500/80 shadow-[0_0_12px_#0EA5E9] animate-pulse" />
                  )}
                  {ELISA_WELL_IDS.map((wellId) => {
                    const col = computeElisaWellColor(state, wellId);
                    return (
                      <div key={wellId} className="flex flex-col items-center gap-1">
                        <div
                          className="w-9 h-9 sm:w-11 sm:h-11 rounded-full border-2 border-slate-300 shadow-inner"
                          style={{ backgroundColor: col.bg }}
                        />
                        <span dir="ltr" className="font-lab-mono text-[10px] font-extrabold text-slate-600">
                          {wellId === 'sample' ? 'S' : wellId.toUpperCase()}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="text-[11px] font-extrabold text-emerald-700 inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {scanning
                      ? isAr
                        ? 'جاري مسح الامتصاصية عند 450 nm...'
                        : 'Scanning absorbance at 450 nm...'
                      : isAr
                        ? 'اكتملت القراءة الضوئية عند 450 nm'
                        : '450 nm Optical Scan Complete'}
                  </span>
                </div>
              </>
            ) : (
              <div className="text-center text-xs font-extrabold text-slate-500">
                {isAr
                  ? 'اسحب شريط الآبار الأصفر أدناه وأسقطه هنا داخل درج القارئ'
                  : 'Drag the yellow 4-well strip below into this Optical Reader Tray'}
              </div>
            )}
          </div>

          {/* Draggable 4-Well Yellow Strip (Direct Pointer Manipulation, Zero Insert Button) */}
          {!state.stripInsertedInReader && (
            <div className="flex flex-col items-center gap-1.5">
              <div
                data-testid="elisa-draggable-strip"
                onPointerDown={handleStripPointerDown}
                onPointerMove={handleStripPointerMove}
                onPointerUp={handleStripPointerUp}
                onPointerCancel={handleStripPointerUp}
                style={
                  stripDrag
                    ? {
                        transform: `translate(${stripDrag.dx}px, ${stripDrag.dy}px) scale(1.03)`,
                        zIndex: 40,
                      }
                    : undefined
                }
                className="w-full max-w-xs grid grid-cols-4 gap-2 bg-white border-2 border-sky-400 rounded-2xl p-2.5 shadow-md cursor-grab active:cursor-grabbing touch-none select-none"
              >
                {ELISA_WELL_IDS.map((wellId) => {
                  const col = computeElisaWellColor(state, wellId);
                  return (
                    <div key={wellId} className="flex flex-col items-center gap-1 pointer-events-none">
                      <div
                        className="w-9 h-9 sm:w-11 sm:h-11 rounded-full border-2 border-slate-300 shadow-inner"
                        style={{ backgroundColor: col.bg }}
                      />
                      <span dir="ltr" className="font-lab-mono text-[10px] font-extrabold text-slate-700">
                        {wellId === 'sample' ? 'S' : wellId.toUpperCase()}
                      </span>
                    </div>
                  );
                })}
              </div>
              <span className="text-[11px] font-bold text-sky-700">
                {isAr ? 'امسك الشريط واسحبه إلى الدرج ↑' : 'Grab & slide strip into tray ↑'}
              </span>
            </div>
          )}

          {/* Live OD 450 nm Readouts Grid */}
          <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
            {wellRows.map((row) => (
              <div
                key={row.id}
                data-testid={`elisa-od-${row.id}`}
                className={`rounded-xl border p-2 text-center ${
                  state.readerScanComplete
                    ? row.id === 'sample'
                      ? 'bg-sky-50 border-sky-300'
                      : row.valid
                        ? 'bg-white border-slate-200'
                        : 'bg-rose-50 border-rose-300'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div dir="ltr" className="font-lab-mono text-[10px] font-extrabold text-slate-500">
                  {row.code}
                </div>
                <div
                  dir="ltr"
                  className="font-lab-mono text-sm sm:text-base font-extrabold text-slate-900 tabular-nums mt-0.5"
                >
                  {state.readerScanComplete ? row.value.toFixed(3) : '---'}
                </div>
                <div className="text-[9.5px] font-bold text-slate-500 mt-0.5 truncate">
                  {row.note}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right / Bottom: Cut-Off Diagnostic Card + Clinical Verdict Panel */}
      <div className="w-full max-w-md rounded-3xl bg-white/92 border border-slate-200 shadow-sm p-4 sm:p-5 flex flex-col gap-3 shrink-0">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900">
            {isAr ? 'حساب العتبة والتفسير السريري' : 'Cut-Off Calculation & Clinical Verdict'}
          </h3>
          <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
            {isAr
              ? `Cut-Off = NC + ${ELISA_CUTOFF_OFFSET.toFixed(2)} · قارن قيمة المريض (S) وتحقق من صحة الشواهد`
              : `Cut-Off = NC + ${ELISA_CUTOFF_OFFSET.toFixed(2)} · Compare Patient (S) and verify controls`}
          </p>
        </div>

        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-600">
            {isAr ? 'قيمة العتبة (Cut-Off)' : 'Assay Cut-Off'}
          </span>
          <span
            dir="ltr"
            data-testid="elisa-cutoff-value"
            className="font-lab-mono text-base font-extrabold text-slate-900 tabular-nums"
          >
            {state.readerScanComplete ? od.cutOff.toFixed(3) : '---'}
          </span>
        </div>

        {state.readerScanComplete && !od.assayValid && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5 flex items-start gap-2 text-[11px] font-bold text-rose-800">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {isAr
                ? 'تحذير: أحد الشواهد خارج الحدود الدستورية (NC ≥ 0.15 أو PC < 0.80) — الاختبار غير صالح!'
                : 'Alert: Assay controls out of specification (NC ≥ 0.15 or PC < 0.80) — run is INVALID!'}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-2 pt-1">
          <button
            type="button"
            data-testid="elisa-verdict-positive-btn"
            disabled={!state.readerScanComplete}
            onClick={() => onSubmitVerdict('positive')}
            className="h-11 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-all"
          >
            <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isAr ? 'إيجابي (POSITIVE — S ≥ Cut-Off)' : 'POSITIVE (S ≥ Cut-Off)'}</span>
          </button>

          <button
            type="button"
            data-testid="elisa-verdict-negative-btn"
            disabled={!state.readerScanComplete}
            onClick={() => onSubmitVerdict('negative')}
            className="h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-all"
          >
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isAr ? 'سلبي (NEGATIVE — S < Cut-Off)' : 'NEGATIVE (S < Cut-Off)'}</span>
          </button>

          <button
            type="button"
            data-testid="elisa-verdict-invalid-btn"
            disabled={!state.readerScanComplete}
            onClick={() => onSubmitVerdict('invalid')}
            className="h-11 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:bg-slate-200 disabled:text-slate-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-all"
          >
            <ShieldX className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isAr ? 'اختبار غير صالح (INVALID QC)' : 'INVALID (Control Failure)'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

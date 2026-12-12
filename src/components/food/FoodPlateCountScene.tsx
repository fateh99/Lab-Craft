import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import {
  DilutionLevelId,
  FoodBatchVerdict,
  FoodPlateCountState,
  buildCfuCalculationChoices,
  getEffectiveColonyCount,
} from '../../engine/foodPlateCountEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import {
  MagnifiedColonyCounterModal,
  MagnifiedColonyItem,
} from '../studio/MagnifiedColonyCounterModal';

export interface FoodPlateCountSceneProps {
  state: FoodPlateCountState;
  onSelectPlate: (dilution: DilutionLevelId) => void;
  onToggleDot: (dotId: string) => void;
  onClearDots: () => void;
  onScanCounter: () => void;
  onSelectCfuChoice: (value: number) => void;
  onSelectVerdict: (verdict: FoodBatchVerdict) => void;
  onSubmit: () => void;
}

const PLATES_ORDER: readonly DilutionLevelId[] = ['10-2', '10-3', '10-4'];

function dotFill(shade: 'ivory' | 'cream' | 'pale-amber'): string {
  if (shade === 'ivory') return '#FFFBEB';
  if (shade === 'cream') return '#FEF3C7';
  return '#FDE68A';
}

/**
 * Scene 3 — Countable Plate Selection (30–300 CFU), Full-Screen Dark-Field Quebec
 * Magnified Colony Counter Modal, CFU/g Calculation, and Specification Compliance Verdict.
 *
 * Mobile UX (`100dvh`):
 * - Clean internal vertical scrolling (`flex-1 min-h-0 overflow-y-auto pb-10`) so PASS/FAIL
 *   and Submit Verdict buttons are NEVER cut off at the bottom.
 * - Streamlined 2-part flow:
 *   Part A: Pick valid countable plate (30–300 CFU) & tap to count inside the Full-Screen
 *           Magnified Colony Counter Modal.
 *   Part B: Once confirmed, smoothly reveals & scrolls to CFU/g Calculation + PASS/FAIL + Submit.
 */
export function FoodPlateCountScene({
  state,
  onSelectPlate,
  onToggleDot,
  onClearDots,
  onScanCounter,
  onSelectCfuChoice,
  onSelectVerdict,
  onSubmit,
}: FoodPlateCountSceneProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const [counterModalOpen, setCounterModalOpen] = useState(false);
  const [confirmedPlateId, setConfirmedPlateId] = useState<DilutionLevelId | null>(null);
  const partBRef = useRef<HTMLDivElement | null>(null);

  const activePlate = state.selectedPlate
    ? state.batch.plates[state.selectedPlate]
    : null;
  const liveCount = getEffectiveColonyCount(state);
  const cfuChoices = buildCfuCalculationChoices(state);
  const countedSet = useMemo(() => new Set(state.countedDotIds), [state.countedDotIds]);

  const countConfirmed =
    state.selectedPlate !== null &&
    confirmedPlateId === state.selectedPlate &&
    liveCount > 0;

  // Reset confirmation if batch resets or user switches to a different plate
  useEffect(() => {
    if (!state.selectedPlate || confirmedPlateId !== state.selectedPlate) {
      setConfirmedPlateId(null);
    }
  }, [state.selectedPlate, state.batch.batchCode, confirmedPlateId]);

  const modalColonies: MagnifiedColonyItem[] = useMemo(() => {
    if (!activePlate) return [];
    return activePlate.dots.map((d) => ({
      id: d.id,
      x: d.x,
      y: d.y,
      r: d.r,
      fill: dotFill(d.shade),
      stroke: '#D97706',
    }));
  }, [activePlate]);

  const handlePlateCardClick = (id: DilutionLevelId) => {
    if (state.selectedPlate === id) {
      labAudio.playClick();
      setCounterModalOpen(true);
      return;
    }
    onSelectPlate(id);
    setConfirmedPlateId(null);
  };

  const handleConfirmCount = () => {
    setCounterModalOpen(false);
    if (state.selectedPlate && liveCount > 0) {
      setConfirmedPlateId(state.selectedPlate);
      window.setTimeout(() => {
        partBRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    }
  };

  const canSubmit =
    state.selectedPlate !== null &&
    liveCount > 0 &&
    state.selectedCfuOption !== null &&
    state.selectedVerdict !== null;

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
      {/* Compact Instruction Header */}
      <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-1.5 sm:py-2 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
        <span className="font-bold text-slate-800 truncate">
          {!activePlate
            ? isAr
              ? 'الجزء أ: اختر الطبق الصالح إحصائياً للعدّ (30–300 مستعمرة) من الأطباق الثلاثة.'
              : 'Part A: Select the statistically valid plate (30–300 CFU) from the 3 incubated dishes.'
            : !countConfirmed
              ? isAr
                ? 'الجزء أ: اضغط الطبق المختار لفتح عدّاد كيبيك المكبّر وتأكيد عدد المستعمرات.'
                : 'Part A: Tap the selected plate to open the Full-Screen Magnified Counter & confirm count.'
              : isAr
                ? 'الجزء ب: اختر التعداد المحسوب (CFU/g) وأصدر قرار المطابقة (≤ 1.0 × 10⁵).'
                : 'Part B: Select the calculated CFU/g load and submit your PASS / FAIL verdict.'}
        </span>
        <span
          dir="ltr"
          className="font-lab-mono text-[11px] font-extrabold text-sky-700 shrink-0 tabular-nums"
        >
          {isAr ? 'الحد: ≤ 1.0×10⁵' : 'Spec ≤ 1.0×10⁵'}
        </span>
      </div>

      {/* Scrollable 2-Part Evaluation Workspace (Zero Bottom Clipping on Mobile 100dvh) */}
      <div
        data-tour="food-stage"
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain pb-10 px-0.5"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          {/* ==================== PART A: PLATE SELECTION & MAGNIFIED COUNTER LAUNCH ==================== */}
          <div className="lg:col-span-6 flex flex-col gap-2.5">
            {/* 3 Side-by-Side Incubated Plate Selector Cards */}
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
              {PLATES_ORDER.map((id) => {
                const p = state.batch.plates[id];
                const selected = state.selectedPlate === id;
                const statusHint =
                  p.classification === 'tntc'
                    ? isAr ? 'مزدحم (>300)' : 'Crowded (>300)'
                    : p.classification === 'tftc'
                      ? isAr ? 'قليل (<30)' : 'Sparse (<30)'
                      : isAr ? 'نطاق 30–300' : '30–300 Range';

                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`food-select-plate-${id}`}
                    onClick={() => handlePlateCardClick(id)}
                    className={`tactile-btn rounded-2xl p-1.5 sm:p-2 flex flex-col items-center gap-1 cursor-pointer ${
                      selected
                        ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-200'
                        : 'bg-white border-slate-200 hover:border-sky-300'
                    }`}
                  >
                    <svg
                      viewBox="-100 -100 200 200"
                      className="w-12 h-12 sm:w-16 sm:h-16 shrink-0"
                      aria-hidden="true"
                    >
                      <circle cx="0" cy="0" r="92" fill="#FEF3C7" stroke="#94A3B8" strokeWidth="6" />
                      <circle cx="0" cy="0" r="84" fill="#FDE68A" fillOpacity="0.45" />
                      {p.dots.map((dot) => (
                        <circle
                          key={dot.id}
                          cx={dot.x * 84}
                          cy={dot.y * 84}
                          r={dot.r * 1.15}
                          fill={dotFill(dot.shade)}
                          stroke="#B45309"
                          strokeWidth="0.6"
                        />
                      ))}
                    </svg>
                    <div className="text-center leading-tight">
                      <div className="font-lab-mono text-xs font-extrabold text-slate-900">
                        {p.label}
                      </div>
                      <div className="text-[10px] font-bold text-slate-500 truncate">
                        {statusHint}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Plate Tap-to-Magnify Stage OR Compact Confirmed Summary */}
            {activePlate ? (
              countConfirmed ? (
                <div
                  data-testid="food-confirmed-count-card"
                  className="rounded-2xl bg-slate-900 border border-emerald-500/50 p-3 flex items-center justify-between gap-3 text-white"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-full bg-slate-800 border border-emerald-400/50 p-1 shrink-0">
                      <svg viewBox="-100 -100 200 200" className="w-full h-full" aria-hidden="true">
                        <circle cx="0" cy="0" r="92" fill="#0F172A" stroke="#34D399" strokeWidth="5" />
                        {activePlate.dots.map((dot) => (
                          <circle
                            key={dot.id}
                            cx={dot.x * 82}
                            cy={dot.y * 82}
                            r={dot.r * 1.1}
                            fill={countedSet.has(dot.id) ? '#34D399' : dotFill(dot.shade)}
                          />
                        ))}
                      </svg>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{isAr ? 'تم تأكيد عدّ المستعمرات' : 'Colony Count Confirmed'}</span>
                      </div>
                      <div
                        dir="ltr"
                        data-testid="food-live-colony-count"
                        className="font-lab-mono text-sm sm:text-base font-extrabold text-white tabular-nums whitespace-nowrap mt-0.5"
                      >
                        {activePlate.label} · {liveCount} CFU
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid="food-open-magnifier-btn"
                    onClick={() => {
                      labAudio.playClick();
                      setCounterModalOpen(true);
                    }}
                    className="h-10 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <Edit3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{isAr ? 'تعديل العدّ' : 'Recount'}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  data-testid="food-open-magnifier-btn"
                  onClick={() => {
                    labAudio.playClick();
                    setCounterModalOpen(true);
                  }}
                  className="group w-full rounded-2xl bg-slate-900 hover:bg-slate-900/95 border-2 border-slate-700 hover:border-cyan-400/70 p-3 sm:p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-start transition-colors cursor-pointer"
                >
                  {/* Dark-Field Magnifiable Plate Preview */}
                  <div className="relative w-36 h-36 sm:w-44 sm:h-44 shrink-0 flex items-center justify-center">
                    <svg
                      data-testid="food-magnified-plate"
                      viewBox="-105 -105 210 210"
                      className="w-full h-full select-none"
                      aria-hidden="true"
                    >
                      <circle cx="0" cy="0" r="98" fill="#1E293B" stroke="#475569" strokeWidth="4" />
                      <circle cx="0" cy="0" r="90" fill="#FEF3C7" fillOpacity="0.18" stroke="#38BDF8" strokeOpacity="0.55" strokeWidth="2" />
                      <line x1="-88" y1="0" x2="88" y2="0" stroke="#94A3B8" strokeOpacity="0.3" strokeWidth="0.8" />
                      <line x1="0" y1="-88" x2="0" y2="88" stroke="#94A3B8" strokeOpacity="0.3" strokeWidth="0.8" />
                      <circle cx="0" cy="0" r="45" fill="none" stroke="#94A3B8" strokeOpacity="0.24" strokeWidth="0.8" />
                      {activePlate.dots.map((dot) => {
                        const isCounted = countedSet.has(dot.id);
                        return (
                          <circle
                            key={dot.id}
                            cx={dot.x * 84}
                            cy={dot.y * 84}
                            r={dot.r * 1.25}
                            fill={isCounted ? '#34D399' : dotFill(dot.shade)}
                            stroke={isCounted ? '#ECFDF5' : '#D97706'}
                            strokeWidth={isCounted ? 1 : 0.6}
                          />
                        );
                      })}
                    </svg>
                  </div>

                  {/* Call-to-Magnify Panel */}
                  <div className="flex-1 min-w-0 flex flex-col items-center sm:items-start gap-2 text-center sm:text-start">
                    <div className="text-xs font-extrabold text-cyan-300">
                      {isAr ? `طبق التخفيف ${activePlate.label}` : `Dilution Plate ${activePlate.label}`}
                    </div>
                    <div
                      dir="ltr"
                      data-testid="food-live-colony-count"
                      className="font-lab-mono text-2xl sm:text-3xl font-extrabold text-emerald-400 tabular-nums leading-none"
                    >
                      {liveCount}{' '}
                      <span className="text-xs font-bold text-slate-400">CFU</span>
                    </div>
                    <p className="text-[11px] font-semibold text-slate-300 leading-snug">
                      {isAr
                        ? 'اضغط هنا لفتح عدّاد كيبيك المكبّر بملء الشاشة وعدّ المستعمرات بدقة مع التكبير حتى 2×.'
                        : 'Tap to open the Full-Screen Dark-Field Quebec Counter with 2× magnification & audio tally.'}
                    </p>
                    <span className="h-10 px-4 rounded-xl bg-cyan-500 group-hover:bg-cyan-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shadow-sm">
                      <ZoomIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{isAr ? 'تكبير وعدّ المستعمرات' : 'Magnify & Count Plate'}</span>
                    </span>
                  </div>
                </button>
              )
            ) : (
              <div className="rounded-2xl bg-slate-900 border border-slate-700 p-6 text-center text-xs font-bold text-slate-300">
                {isAr
                  ? 'اختر الطبق الصالح إحصائياً (30–300 CFU) من الأطباق الثلاثة أعلاه لفتحه في العدّاد المكبّر.'
                  : 'Select the statistically valid plate (30–300 CFU) above to open it in the magnified colony counter.'}
              </div>
            )}
          </div>

          {/* ==================== PART B: CFU/g CALCULATION & FINAL VERDICT (PASS / FAIL) ==================== */}
          <div
            ref={partBRef}
            data-tour="food-tools"
            className={`lg:col-span-6 flex flex-col gap-3 rounded-2xl border p-3 sm:p-3.5 transition-all ${
              countConfirmed
                ? 'bg-slate-50 border-emerald-300 shadow-xs'
                : 'bg-slate-50/80 border-slate-200'
            }`}
          >
            {/* Compact Formula & Spec Reference Strip */}
            <div className="rounded-xl bg-white border border-slate-200/90 px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
              <div className="min-w-0">
                <div className="font-extrabold text-slate-800 truncate">
                  {isAr ? 'معادلة الحساب المعتمدة' : 'ISO 4833-1 Formula'}
                </div>
                <div dir="ltr" className="font-lab-mono text-[10px] font-bold text-slate-500">
                  CFU/g = Count × (1 / Dilution)
                </div>
              </div>
              <div className="shrink-0 text-end">
                <div className="text-[10px] font-bold text-slate-500">
                  {isAr ? 'حد المواصفة' : 'Spec Limit'}
                </div>
                <div dir="ltr" className="font-lab-mono text-[11px] font-extrabold text-sky-700 tabular-nums">
                  ≤ 1.0 × 10⁵
                </div>
              </div>
            </div>

            {!countConfirmed && liveCount === 0 ? (
              <div className="rounded-xl bg-white border border-dashed border-slate-300 p-4 text-center space-y-1.5">
                <div className="text-xs font-extrabold text-slate-800">
                  {isAr
                    ? 'الجزء ب: حساب CFU/g وقرار المطابقة'
                    : 'Part B: CFU/g Calculation & QC Verdict'}
                </div>
                <p className="text-[11px] font-semibold text-slate-500 leading-relaxed">
                  {isAr
                    ? 'أكمل عدّ المستعمرات في عدّاد كيبيك المكبّر واضغط «تأكيد العدد» لتظهر خيارات الحساب وأزرار المطابقة.'
                    : 'Count colonies in the magnified Quebec counter and tap "Confirm Count" to reveal calculation & PASS/FAIL verdict controls.'}
                </p>
              </div>
            ) : (
              <>
                {/* Step 1: CFU/g Calculation Choices */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-extrabold text-slate-800">
                    <span>{isAr ? '1. اختر التعداد المحسوب (CFU/g):' : '1. Select Calculated CFU/g:'}</span>
                    {activePlate && (
                      <span dir="ltr" className="font-lab-mono text-[11px] text-sky-700 tabular-nums">
                        {activePlate.label} · {liveCount} CFU
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {cfuChoices.map((choice) => {
                      const picked = state.selectedCfuOption === choice.valueCfuPerG;
                      return (
                        <button
                          key={choice.formulaLabel}
                          type="button"
                          data-testid={`food-cfu-choice-${choice.valueCfuPerG}`}
                          onClick={() => onSelectCfuChoice(choice.valueCfuPerG)}
                          className={`tactile-btn min-h-[48px] rounded-xl px-2 py-2 text-center transition-colors cursor-pointer ${
                            picked
                              ? 'bg-slate-900 border-slate-950 text-white'
                              : 'bg-white border-slate-200 text-slate-800 hover:border-sky-400'
                          }`}
                        >
                          <div dir="ltr" className="font-lab-mono text-xs font-extrabold leading-tight tabular-nums">
                            {choice.scientificLabel}
                          </div>
                          <div
                            dir="ltr"
                            className={`font-lab-mono text-[10px] font-semibold tabular-nums mt-0.5 ${
                              picked ? 'text-sky-300' : 'text-slate-500'
                            }`}
                          >
                            ({choice.formulaLabel})
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 2: Final PASS / FAIL Verdict Buttons */}
                <div className="space-y-1.5">
                  <div className="text-xs font-extrabold text-slate-800">
                    {isAr
                      ? '2. القرار النهائي مقارنةً بالمواصفة (≤ 1.0 × 10⁵ CFU/g):'
                      : '2. QC Verdict vs. Specification (≤ 1.0 × 10⁵ CFU/g):'}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="food-verdict-pass"
                      onClick={() => onSelectVerdict('pass')}
                      className={`tactile-btn h-12 px-3 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                        state.selectedVerdict === 'pass'
                          ? 'bg-emerald-600 border-emerald-800 text-white'
                          : 'bg-white border-emerald-300 text-emerald-800 hover:bg-emerald-50'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{isAr ? 'مطابق / PASS' : 'PASS (≤ 10⁵)'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="food-verdict-fail"
                      onClick={() => onSelectVerdict('fail')}
                      className={`tactile-btn h-12 px-3 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                        state.selectedVerdict === 'fail'
                          ? 'bg-rose-600 border-rose-800 text-white'
                          : 'bg-white border-rose-300 text-rose-800 hover:bg-rose-50'
                      }`}
                    >
                      <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{isAr ? 'مرفوض / FAIL' : 'FAIL (OOS)'}</span>
                    </button>
                  </div>
                </div>

                {/* Primary Submit Verdict CTA */}
                <button
                  type="button"
                  data-testid="food-submit-verdict-btn"
                  disabled={!canSubmit}
                  onClick={onSubmit}
                  className={`tactile-btn w-full h-12 px-4 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 whitespace-nowrap ${
                    canSubmit
                      ? 'bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white cursor-pointer'
                      : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <ClipboardCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {isAr ? 'اعتماد التعداد وإصدار التقرير' : 'Submit Count & QC Report'}
                  </span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Full-Screen Dark-Field Magnified Quebec Colony Counter Modal */}
      {activePlate && (
        <MagnifiedColonyCounterModal
          open={counterModalOpen}
          mode="pour-plate"
          testIdPrefix="food-quebec"
          title={
            isAr
              ? `عدّاد كيبيك المكبّر — طبق ${activePlate.label}`
              : `Quebec Dark-Field Counter — Plate ${activePlate.label}`
          }
          subtitle={
            isAr
              ? 'نطاق العدّ الإحصائي الصالح: 30–300 CFU · ISO 4833-1'
              : 'Valid statistical counting range: 30–300 CFU · ISO 4833-1'
          }
          unitLabel="CFU"
          colonies={modalColonies}
          markedIds={state.countedDotIds}
          liveCount={liveCount}
          onToggleColony={onToggleDot}
          onClearMarks={onClearDots}
          onOpticalScan={onScanCounter}
          onConfirm={handleConfirmCount}
          onClose={() => setCounterModalOpen(false)}
        />
      )}
    </div>
  );
}

import React, { useEffect, useMemo, useRef } from 'react';
import {
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  ShieldAlert,
  ShieldCheck,
  Table2,
} from 'lucide-react';
import { Language } from '../../types/lab';
import {
  MPN_3_TUBE_TABLE,
  MPN_TRACKS,
  MpnState,
  MpnVerdictChoice,
  buildMpnResultChoices,
  formatMpnResultLabel,
  isMpnReadyToSubmit,
  lookupMpn3Tube,
} from '../../engine/mpnEngine';

interface MpnScene3VerdictProps {
  lang: Language;
  state: MpnState;
  onSetCodeDigit: (setIndex: 0 | 1 | 2, value: number) => void;
  onSelectResult: (value: string) => void;
  onSelectVerdict: (verdict: MpnVerdictChoice) => void;
  onSubmitVerdict: () => void;
}

export const MpnScene3Verdict: React.FC<MpnScene3VerdictProps> = ({
  lang,
  state,
  onSetCodeDigit,
  onSelectResult,
  onSelectVerdict,
  onSubmitVerdict,
}) => {
  const isAr = lang === 'ar';
  const track = MPN_TRACKS[state.trackId];

  const activeRowRef = useRef<HTMLTableRowElement | null>(null);

  const selectedCodeStr = `${state.selectedCode[0]}-${state.selectedCode[1]}-${state.selectedCode[2]}`;
  const matchedEntry = useMemo(
    () => lookupMpn3Tube(state.selectedCode[0], state.selectedCode[1], state.selectedCode[2]),
    [state.selectedCode]
  );
  const resultChoices = useMemo(() => buildMpnResultChoices(state), [state]);
  const readyToSubmit = isMpnReadyToSubmit(state);

  const falsePositiveTube = useMemo(
    () => state.tubes.find((t) => t.isFalsePositiveSuppressed) ?? null,
    [state.tubes]
  );

  // Smoothly scroll highlighted MPN table row into view whenever the 3-digit code changes
  useEffect(() => {
    if (activeRowRef.current) {
      activeRowRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedCodeStr]);

  return (
    <div
      data-testid="mpn-scene3-root"
      className="flex-1 min-h-0 overflow-y-auto pb-8 px-1 sm:px-2"
    >
      <div className="w-full max-w-5xl mx-auto py-2 space-y-4">
        {/* TOP CONFIRMED BGLB 2% TUBE SUMMARY STRIP */}
        <section className="rounded-2xl bg-white border border-slate-200 shadow-xs p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-emerald-700 tracking-wide">
                {track.standardCode} · {isAr ? 'نتائج أنابيب BGLB 2% المؤكَّدة' : 'Confirmed BGLB 2% Tube Readout'}
              </div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                {isAr
                  ? 'قراءة الرمز الثلاثي الميكروبي وحساب دليل MPN الإحصائي'
                  : '3-Digit Confirmed MPN Code & Statistical Index Analysis'}
              </h2>
            </div>
            <div className="text-xs font-extrabold text-sky-900 bg-sky-50 border border-sky-200 rounded-xl px-3 py-1.5">
              {track.qcLimitText[lang]}
            </div>
          </div>

          {/* 3 Dilution Sets Visual Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {track.sets.map((setSpec) => {
              const setTubes = state.tubes.filter((t) => t.setIndex === setSpec.index);
              return (
                <div
                  key={setSpec.index}
                  className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs font-extrabold">
                    <span className="text-slate-900">
                      {isAr ? `المجموعة ${setSpec.index + 1}` : `Set ${setSpec.index + 1}`}
                    </span>
                    <span dir="ltr" className="font-lab-mono text-sky-700">
                      {setSpec.volumeLabel}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {setTubes.map((t) => {
                      const isConf = t.isConfirmedPositive;
                      const isFalsePos = t.isFalsePositiveSuppressed;
                      return (
                        <div
                          key={t.id}
                          data-testid={`mpn-s3-summary-${t.id}`}
                          className={`rounded-lg px-2 py-2 text-center border text-[11px] font-extrabold leading-tight ${
                            isConf
                              ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                              : isFalsePos
                              ? 'bg-amber-50 border-amber-300 text-amber-900'
                              : 'bg-white border-slate-200 text-slate-500'
                          }`}
                        >
                          <div dir="ltr" className="font-lab-mono text-[10px] opacity-80">
                            R{t.repIndex + 1}
                          </div>
                          <div className="mt-0.5">
                            {isConf
                              ? isAr
                                ? 'BGLB +'
                                : 'BGLB +'
                              : isFalsePos
                              ? isAr
                                ? 'BGLB −'
                                : 'BGLB −'
                              : isAr
                              ? 'سالب'
                              : 'Neg'}
                          </div>
                          <div dir="ltr" className="text-[10px] font-bold mt-0.5">
                            {isConf
                              ? `Gas ${t.bglbGasPct}%`
                              : isFalsePos
                              ? isAr
                                ? 'مثبّط'
                                : 'Inhib.'
                              : '0%'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {falsePositiveTube && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-950 font-semibold leading-relaxed">
              {isAr
                ? `ملاحظة مخبرية: أظهر الأنبوب (${falsePositiveTube.id.toUpperCase()}) غازاً احتمالياً في LST، لكنه جاء سالباً في وسط BGLB 2% لأن أملاح الصفراء والأخضر اللامع ثبّطت البكتيريا موجبة الغرام. احسب أنابيب BGLB + الخضراء فقط!`
                : `Microbiology Note: Tube ${falsePositiveTube.id.toUpperCase()} was gas-positive in LST, but tested BGLB 2% Negative (Gram-positive gas producer inhibited by Brilliant Green & Bile Salts). Count ONLY confirmed BGLB + tubes!`}
            </div>
          )}
        </section>

        {/* TWO-COLUMN ANALYTICAL WORKSPACE */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* LEFT COLUMN (6 cols): Step 1 Code Entry + Formula + Official Table */}
          <div className="lg:col-span-6 space-y-4">
            {/* STEP 1: 3-DIGIT CONFIRMED CODE */}
            <section className="rounded-2xl bg-white border border-slate-200 shadow-xs p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-sky-600 shrink-0" />
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {isAr
                      ? '1. أدخل الرمز الثلاثي المؤكَّد (BGLB +)'
                      : '1. Enter Confirmed 3-Digit Code (BGLB +)'}
                  </h3>
                </div>
                <span
                  dir="ltr"
                  data-testid="mpn-selected-code-badge"
                  className="font-lab-mono text-base font-extrabold text-sky-800 bg-sky-50 border border-sky-200 px-3 py-1 rounded-xl"
                >
                  {selectedCodeStr}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {track.sets.map((setSpec) => {
                  const currentVal = state.selectedCode[setSpec.index];
                  return (
                    <div
                      key={setSpec.index}
                      className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 space-y-2 text-center"
                    >
                      <div className="text-xs font-extrabold text-slate-800">
                        {isAr ? `المجموعة ${setSpec.index + 1}` : `Set ${setSpec.index + 1}`}
                      </div>
                      <div dir="ltr" className="font-lab-mono text-[11px] font-bold text-slate-500">
                        {setSpec.shortLabel}
                      </div>
                      <div dir="ltr" className="grid grid-cols-2 gap-1.5">
                        {[0, 1, 2, 3].map((digit) => {
                          const active = currentVal === digit;
                          return (
                            <button
                              key={digit}
                              type="button"
                              data-testid={`mpn-code-s${setSpec.index}-${digit}`}
                              onClick={() => onSetCodeDigit(setSpec.index, digit)}
                              className={`h-9 rounded-lg font-lab-mono text-sm font-extrabold border transition cursor-pointer ${
                                active
                                  ? 'bg-sky-600 border-sky-700 text-white shadow-xs'
                                  : 'bg-white border-slate-200 text-slate-700 hover:border-sky-400'
                              }`}
                            >
                              {digit}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Dynamic Lookup & Calculation Formula Card */}
              <div className="rounded-xl bg-slate-900 text-white p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-300">
                    {isAr ? 'قراءة جدول FDA BAM / APHA للرمز:' : 'FDA BAM / APHA Table Match:'}
                  </span>
                  <span
                    dir="ltr"
                    data-testid="mpn-table-lookup-readout"
                    className="font-lab-mono text-sm font-extrabold text-emerald-400"
                  >
                    {selectedCodeStr} → {formatMpnResultLabel(matchedEntry, state.trackId)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 border-t border-slate-700/80 pt-2">
                  <span>{isAr ? 'فاصل الثقة الإحصائي 95%:' : '95% Confidence Interval:'}</span>
                  <span dir="ltr" className="font-lab-mono font-bold text-sky-300">
                    {matchedEntry.ciLow} – {matchedEntry.ciHigh} {track.unit}
                  </span>
                </div>
                <div
                  dir="ltr"
                  className="text-[11px] font-lab-mono text-slate-300 bg-slate-800/90 rounded-lg px-2.5 py-1.5"
                >
                  {state.trackId === 'water'
                    ? 'APHA 9221 (10 / 1.0 / 0.1 mL): MPN/100 mL = Table Index × (1.0 / Middle Vol mL)'
                    : 'ISO 4831 / BAM (0.1 / 0.01 / 0.001 g): MPN/g = Table Index × (0.01 / Middle Mass g)'}
                </div>
              </div>
            </section>

            {/* SCROLLABLE OFFICIAL 3-TUBE MPN REFERENCE TABLE */}
            <section className="rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 bg-slate-100 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <Table2 className="w-4 h-4 text-sky-700 shrink-0" />
                  <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                    {isAr
                      ? 'الجدول المرجعي الرسمي لـ 3 أنابيب (FDA BAM / APHA 9221)'
                      : 'Official 3-Tube MPN Reference Table (FDA BAM / APHA 9221)'}
                  </h3>
                </div>
                <span dir="ltr" className="font-lab-mono text-[11px] font-bold text-slate-500">
                  {track.unit}
                </span>
              </div>

              <div
                data-testid="mpn-reference-table"
                className="max-h-56 overflow-y-auto"
              >
                <table className="w-full text-xs border-collapse text-center">
                  <thead className="sticky top-0 bg-slate-900 text-white z-10">
                    <tr>
                      <th className="py-2 px-2 font-bold">
                        {isAr ? 'الرمز الثلاثي' : '3-Digit Code'}
                      </th>
                      <th className="py-2 px-2 font-bold">
                        {isAr ? 'دليل MPN' : 'MPN Index'}
                      </th>
                      <th className="py-2 px-2 font-bold">
                        {isAr ? 'الحد الأدنى 95%' : '95% CI Low'}
                      </th>
                      <th className="py-2 px-2 font-bold">
                        {isAr ? 'الحد الأعلى 95%' : '95% CI High'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-lab-mono tabular-nums">
                    {MPN_3_TUBE_TABLE.map((row) => {
                      const isMatch = row.code === selectedCodeStr;
                      return (
                        <tr
                          key={row.code}
                          ref={isMatch ? activeRowRef : undefined}
                          data-testid={`mpn-table-row-${row.code}`}
                          data-active={isMatch ? 'true' : 'false'}
                          onClick={() => {
                            onSetCodeDigit(0, row.digits[0]);
                            onSetCodeDigit(1, row.digits[1]);
                            onSetCodeDigit(2, row.digits[2]);
                          }}
                          className={`cursor-pointer transition-colors ${
                            isMatch
                              ? 'bg-sky-600 text-white font-extrabold'
                              : 'bg-white text-slate-800 hover:bg-sky-50'
                          }`}
                        >
                          <td dir="ltr" className="py-1.5 px-2 font-extrabold">
                            {row.code}
                          </td>
                          <td dir="ltr" className="py-1.5 px-2 font-extrabold">
                            {row.displayValue}
                          </td>
                          <td dir="ltr" className="py-1.5 px-2">
                            {row.ciLow}
                          </td>
                          <td dir="ltr" className="py-1.5 px-2">
                            {row.ciHigh}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN (6 cols): Step 2 Calculated Result + Step 3 Verdict & Submit */}
          <div className="lg:col-span-6 space-y-4">
            {/* STEP 2: SELECT CALCULATED MPN RESULT */}
            <section className="rounded-2xl bg-white border border-slate-200 shadow-xs p-4 space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900">
                {isAr
                  ? '2. اختر قيمة MPN النهائية المحسوبة للعينة'
                  : '2. Select Final Calculated MPN Value'}
              </h3>
              <p className="text-xs text-slate-600">
                {isAr
                  ? 'طابق الرمز الثلاثي المؤكَّد من أنابيب BGLB 2% مع الجدول الإحصائي الرسمي واختر القيمة الصحيحة:'
                  : 'Match your confirmed BGLB 2% 3-digit code against the official MPN table and select the resulting index:'}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {resultChoices.map((choice, idx) => {
                  const selected = state.selectedMpnResult === choice;
                  return (
                    <button
                      key={choice}
                      type="button"
                      data-testid={`mpn-result-choice-${idx}`}
                      data-value={choice}
                      onClick={() => onSelectResult(choice)}
                      className={`p-3 rounded-xl border-2 text-start transition flex items-center justify-between gap-2 cursor-pointer ${
                        selected
                          ? 'bg-sky-50 border-sky-600 text-sky-950 shadow-xs'
                          : 'bg-slate-50/70 border-slate-200 text-slate-800 hover:border-sky-300'
                      }`}
                    >
                      <span dir="ltr" className="font-lab-mono text-sm font-extrabold">
                        {choice}
                      </span>
                      {selected && (
                        <CheckCircle2 className="w-4 h-4 text-sky-600 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* STEP 3: FINAL QC COMPLIANCE VERDICT */}
            <section className="rounded-2xl bg-white border border-slate-200 shadow-xs p-4 space-y-3">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <h3 className="text-sm font-extrabold text-slate-900">
                  {isAr
                    ? `3. قرار مراقبة الجودة النهائي (${track.standardCode})`
                    : `3. Final QC Compliance Verdict (${track.standardCode})`}
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  data-testid="mpn-verdict-pass"
                  onClick={() => onSelectVerdict('pass')}
                  className={`p-3.5 rounded-xl border-2 text-start transition space-y-1 cursor-pointer ${
                    state.selectedVerdict === 'pass'
                      ? 'bg-emerald-50 border-emerald-600 text-emerald-950 shadow-xs'
                      : 'bg-white border-slate-200 text-slate-800 hover:border-emerald-300'
                  }`}
                >
                  <div className="flex items-center gap-2 font-extrabold text-sm text-emerald-800">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>{isAr ? 'مطابق للمواصفة (PASS)' : 'PASS — Compliant'}</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-snug">
                    {state.trackId === 'water'
                      ? isAr
                        ? 'دليل القولونيات أقل من 3 MPN/100 mL — المياه صالحة'
                        : 'Coliform index < 3 MPN / 100 mL — potable water compliant'
                      : isAr
                      ? 'دليل القولونيات ≤ 10 MPN/g — العينة ضمن الحدود المسموحة'
                      : 'Coliform index ≤ 10 MPN / g — within pasteurized dairy spec'}
                  </p>
                </button>

                <button
                  type="button"
                  data-testid="mpn-verdict-fail"
                  onClick={() => onSelectVerdict('fail')}
                  className={`p-3.5 rounded-xl border-2 text-start transition space-y-1 cursor-pointer ${
                    state.selectedVerdict === 'fail'
                      ? 'bg-rose-50 border-rose-600 text-rose-950 shadow-xs'
                      : 'bg-white border-slate-200 text-slate-800 hover:border-rose-300'
                  }`}
                >
                  <div className="flex items-center gap-2 font-extrabold text-sm text-rose-800">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>
                      {isAr ? 'تلوث بالقولونيات — مرفوض (FAIL)' : 'FAIL — Coliform Contamination'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-snug">
                    {state.trackId === 'water'
                      ? isAr
                        ? 'وجود قولونيات مؤكَّدة (≥ 3 MPN/100 mL) — إيقاف التشغيلة'
                        : 'Confirmed coliforms (≥ 3 MPN / 100 mL) — reject & investigate'
                      : isAr
                      ? 'تجاوز حد القولونيات (> 10 MPN/g) — فشل كفاءة البسترة'
                      : 'Exceeds coliform limit (> 10 MPN / g) — pasteurization failure'}
                  </p>
                </button>
              </div>

              <button
                type="button"
                data-testid="mpn-submit-verdict"
                disabled={!readyToSubmit}
                onClick={onSubmitVerdict}
                className={`w-full py-3 px-4 rounded-xl text-sm font-extrabold transition shadow-xs ${
                  readyToSubmit
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer active:scale-[0.99]'
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                {isAr
                  ? 'اعتماد تقرير MPN وإصدار قرار مراقبة الجودة'
                  : 'Submit Confirmed MPN Report & QC Verdict'}
              </button>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};

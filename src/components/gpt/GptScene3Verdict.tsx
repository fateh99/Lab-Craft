import React, { useMemo } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { Language } from '../../types/lab';
import {
  GPT_TRACKS,
  GptState,
  GptVerdictChoice,
  getGptRecoveryChoices,
  isGptReadyToSubmit,
} from '../../engine/gptEngine';

interface GptScene3VerdictProps {
  lang: Language;
  state: GptState;
  onSelectRecoveryPct: (pct: number) => void;
  onSelectVerdict: (verdict: GptVerdictChoice) => void;
  onSubmitVerdict: () => void;
  onBackToCounting: () => void;
}

export const GptScene3Verdict: React.FC<GptScene3VerdictProps> = ({
  lang,
  state,
  onSelectRecoveryPct,
  onSelectVerdict,
  onSubmitVerdict,
  onBackToCounting,
}) => {
  const isAr = lang === 'ar';
  const profile = GPT_TRACKS[state.trackId];
  const BackIcon = isAr ? ArrowRight : ArrowLeft;

  const testCfu = state.plates.test.confirmedCount ?? 0;
  const controlCfu = state.plates.control.confirmedCount ?? 0;
  const negSterile = state.negativeObservedSterile === true;

  const recoveryChoices = useMemo(() => getGptRecoveryChoices(state), [
    state.plates.test.confirmedCount,
    state.plates.control.confirmedCount,
    state.plates.test.trueCount,
    state.plates.control.trueCount,
  ]);

  const readyToSubmit = isGptReadyToSubmit(state);

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex-1 min-h-0 overflow-y-auto pb-8">
        <div className="max-w-4xl mx-auto space-y-3.5 pt-1">
          {/* Header with Back to Colony Counter link */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 shadow-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Calculator className="w-4.5 h-4.5 text-sky-600 shrink-0" />
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                  {isAr
                    ? 'حساب نسبة الاسترداد (% Recovery) وقرار الإفراج عن الدفعة'
                    : '% Recovery Calculation & QC Batch Disposition'}
                </h2>
                <p className="text-xs font-medium text-slate-500">
                  {profile.mediumName[lang]} · {profile.primaryStrain} ({profile.atccCode})
                </p>
              </div>
            </div>

            <button
              type="button"
              data-testid="gpt-back-to-counting"
              onClick={onBackToCounting}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition"
            >
              <BackIcon className="w-3.5 h-3.5" />
              <span>{isAr ? 'مراجعة الأطباق' : 'Review Plates'}</span>
            </button>
          </div>

          {/* Recorded Counts Summary Grid */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-white border border-slate-200 p-3 text-center">
              <div className="text-[11px] sm:text-xs font-bold text-slate-500">
                {isAr ? 'الدفعة الجديدة (Test)' : 'New Test Batch'}
              </div>
              <div
                dir="ltr"
                data-testid="gpt-summary-test-cfu"
                className="font-lab-mono text-xl sm:text-2xl font-extrabold text-sky-700 tabular-nums mt-1"
              >
                {testCfu} <span className="text-xs font-bold text-slate-500">CFU</span>
              </div>
            </div>

            <div className="rounded-xl bg-white border border-slate-200 p-3 text-center">
              <div className="text-[11px] sm:text-xs font-bold text-slate-500">
                {isAr ? 'الدفعة المرجعية (Control)' : 'Control Batch'}
              </div>
              <div
                dir="ltr"
                data-testid="gpt-summary-control-cfu"
                className="font-lab-mono text-xl sm:text-2xl font-extrabold text-teal-700 tabular-nums mt-1"
              >
                {controlCfu} <span className="text-xs font-bold text-slate-500">CFU</span>
              </div>
            </div>

            <div className="rounded-xl bg-white border border-slate-200 p-3 text-center">
              <div className="text-[11px] sm:text-xs font-bold text-slate-500">
                {isAr ? 'الشاهد السالب (Neg Ctrl)' : 'Negative Control'}
              </div>
              <div
                data-testid="gpt-summary-neg-status"
                className={`text-sm sm:text-base font-extrabold mt-1.5 ${
                  negSterile ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {negSterile
                  ? isAr
                    ? '0 CFU (معقّم)'
                    : '0 CFU (Sterile)'
                  : isAr
                  ? 'ملوّث (> 0)'
                  : 'Contaminated'}
              </div>
            </div>
          </div>

          {/* Official USP <61> / ISO 11133 Formula & Acceptance Criteria Card */}
          <div className="rounded-2xl bg-slate-900 text-slate-100 p-4 border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-sky-300">
                {isAr
                  ? 'معادلة نسبة الاسترداد الرسمية — USP <61> / ISO 11133'
                  : 'Official Recovery Formula — USP <61> / ISO 11133'}
              </span>
              <span dir="ltr" className="font-lab-mono text-[11px] text-slate-400">
                Factor of 2 (50% – 200%)
              </span>
            </div>

            <div
              dir="ltr"
              className="rounded-xl bg-slate-950/90 border border-slate-800 px-4 py-3 text-center space-y-1.5"
            >
              <div className="font-lab-mono text-sm sm:text-base font-bold text-white">
                Recovery (%) = ( CFU<sub className="text-sky-300">Test Batch</sub> ÷ CFU
                <sub className="text-teal-300">Control Batch</sub> ) × 100
              </div>
              <div className="font-lab-mono text-xs sm:text-sm font-semibold text-amber-300 tabular-nums">
                = ( {testCfu} ÷ {controlCfu || '?'} ) × 100
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <div className="rounded-lg bg-slate-800/75 px-3 py-2 border border-slate-700">
                <div className="font-extrabold text-sky-300">
                  {isAr ? '1. نسبة الاسترداد' : '1. Recovery Ratio'}
                </div>
                <div className="text-slate-300 mt-0.5">
                  {isAr ? 'ضمن 50% – 200% (معامل 2)' : 'Strictly 50% – 200% (Factor of 2)'}
                </div>
              </div>
              <div className="rounded-lg bg-slate-800/75 px-3 py-2 border border-slate-700">
                <div className="font-extrabold text-teal-300">
                  {isAr ? '2. التحقق من اللقاح' : '2. Inoculum Check'}
                </div>
                <div className="text-slate-300 mt-0.5">
                  {isAr ? 'الدفعة المرجعية ≤ 100 CFU' : 'Control Batch ≤ 100 CFU'}
                </div>
              </div>
              <div className="rounded-lg bg-slate-800/75 px-3 py-2 border border-slate-700">
                <div className="font-extrabold text-emerald-300">
                  {isAr ? '3. الشاهد السالب' : '3. Negative Control'}
                </div>
                <div className="text-slate-300 mt-0.5">
                  {isAr ? '0 CFU (خلوّ تام من التلوث)' : '0 CFU (No contamination)'}
                </div>
              </div>
            </div>
          </div>

          {/* Step A: Select Calculated % Recovery */}
          <section className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2.5">
            <h3 className="text-sm font-extrabold text-slate-900">
              {isAr
                ? '1. اختر نسبة الاسترداد المحسوبة (% Recovery):'
                : '1. Select the calculated % Recovery:'}
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {recoveryChoices.map((pct) => {
                const selected = state.selectedRecoveryPct === pct;
                return (
                  <button
                    key={pct}
                    type="button"
                    data-testid={`gpt-recovery-choice-${pct.toFixed(1)}`}
                    onClick={() => onSelectRecoveryPct(pct)}
                    className={`py-3 px-3 rounded-xl border-2 font-lab-mono text-base font-extrabold tabular-nums transition cursor-pointer ${
                      selected
                        ? 'bg-sky-600 border-sky-700 text-white shadow-sm'
                        : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-sky-400 hover:bg-sky-50/50'
                    }`}
                  >
                    <span dir="ltr">{pct.toFixed(1)}%</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step B: Final QC Batch Disposition Verdict */}
          <section className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2.5">
            <h3 className="text-sm font-extrabold text-slate-900">
              {isAr
                ? '2. قرار مراقبة الجودة النهائي لدفعة الوسط الغذائي:'
                : '2. Final Pharmaceutical QC Batch Disposition:'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                data-testid="gpt-verdict-pass"
                onClick={() => onSelectVerdict('pass')}
                className={`p-3.5 rounded-xl border-2 text-start flex items-center gap-3 transition cursor-pointer ${
                  state.selectedVerdict === 'pass'
                    ? 'bg-emerald-600 border-emerald-700 text-white shadow-sm'
                    : 'bg-emerald-50/40 border-emerald-200 text-slate-900 hover:border-emerald-400'
                }`}
              >
                <ShieldCheck
                  className={`w-6 h-6 shrink-0 ${
                    state.selectedVerdict === 'pass' ? 'text-white' : 'text-emerald-600'
                  }`}
                />
                <div>
                  <div className="text-sm font-extrabold">
                    {isAr ? 'إفراج عن الدفعة — مطابق (PASS)' : 'Batch Released (PASS)'}
                  </div>
                  <div
                    className={`text-xs mt-0.5 ${
                      state.selectedVerdict === 'pass' ? 'text-emerald-100' : 'text-slate-600'
                    }`}
                  >
                    {isAr
                      ? 'الاسترداد 50%–200% · اللقاح ≤ 100 CFU · الشاهد السالب 0 CFU'
                      : '50%–200% recovery · ≤ 100 CFU control · 0 CFU negative control'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                data-testid="gpt-verdict-fail"
                onClick={() => onSelectVerdict('fail')}
                className={`p-3.5 rounded-xl border-2 text-start flex items-center gap-3 transition cursor-pointer ${
                  state.selectedVerdict === 'fail'
                    ? 'bg-rose-600 border-rose-700 text-white shadow-sm'
                    : 'bg-rose-50/40 border-rose-200 text-slate-900 hover:border-rose-400'
                }`}
              >
                <ShieldAlert
                  className={`w-6 h-6 shrink-0 ${
                    state.selectedVerdict === 'fail' ? 'text-white' : 'text-rose-600'
                  }`}
                />
                <div>
                  <div className="text-sm font-extrabold">
                    {isAr ? 'رفض الدفعة — غير مطابق (FAIL)' : 'Batch Rejected (FAIL)'}
                  </div>
                  <div
                    className={`text-xs mt-0.5 ${
                      state.selectedVerdict === 'fail' ? 'text-rose-100' : 'text-slate-600'
                    }`}
                  >
                    {isAr
                      ? 'نسبة الاسترداد خارج 50%–200% أو وجود تلوث في الشاهد السالب'
                      : 'Recovery outside 50%–200% or contaminated Negative Control'}
                  </div>
                </div>
              </button>
            </div>
          </section>

          {/* Submit QC Evaluation CTA */}
          <div className="pt-1">
            <button
              type="button"
              data-testid="gpt-submit-verdict"
              disabled={!readyToSubmit}
              onClick={onSubmitVerdict}
              className="w-full py-3.5 px-5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 disabled:text-slate-500 text-white text-sm sm:text-base font-extrabold inline-flex items-center justify-center gap-2 shadow-sm transition cursor-pointer disabled:cursor-not-allowed"
            >
              {readyToSubmit ? (
                <CheckCircle2 className="w-5 h-5 shrink-0" />
              ) : (
                <ClipboardCheck className="w-5 h-5 shrink-0" />
              )}
              <span>
                {isAr
                  ? 'اعتماد تقرير فحص إنماء الأوساط (GPT)'
                  : 'Submit Growth Promotion QC Report'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

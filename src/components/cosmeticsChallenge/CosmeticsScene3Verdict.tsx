import React from 'react';
import {
  AlertTriangle,
  Award,
  Calculator,
  CheckCircle2,
  PackageCheck,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  BENCH_KINGDOMS,
  CHALLENGE_TIMEPOINTS,
  COSMETICS_SCENARIOS,
  CosmeticsScenarioId,
  Iso11930Verdict,
  calculateLogReduction,
  formatScientificCfu,
  isNoIncrease,
} from '../../engine/cosmeticsChallengeEngine';
import { useI18n } from '../../i18n/I18nContext';
import { KINGDOM_COLORS } from './CosmeticsLabVisuals';

interface CosmeticsScene3Props {
  scenarioId: CosmeticsScenarioId;
  selectedLogReduction: number | null;
  selectedVerdict: Iso11930Verdict | null;
  onSelectLogReduction: (val: number) => void;
  onSelectVerdict: (verdict: Iso11930Verdict) => void;
  onSubmitReport: () => void;
}

export function CosmeticsScene3Verdict({
  scenarioId,
  selectedLogReduction,
  selectedVerdict,
  onSelectLogReduction,
  onSelectVerdict,
  onSubmitReport,
}: CosmeticsScene3Props) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const scenario = COSMETICS_SCENARIOS[scenarioId];

  const chartW = 540;
  const chartH = 220;
  const padL = 48;
  const padR = 24;
  const padT = 22;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const xForIdx = (idx: number) => padL + (idx / 3) * plotW;
  const yForLog = (logVal: number) => {
    const clamped = Math.max(0.5, Math.min(6.2, logVal));
    return padT + ((6.2 - clamped) / (6.2 - 0.5)) * plotH;
  };

  const canSubmit = selectedLogReduction !== null && selectedVerdict !== null;

  return (
    <div
      data-testid="cosmetics-scene3-container"
      data-tour="cosmetics-scene3-verdict"
      className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-4 pb-10 bg-slate-50"
    >
      <div className="max-w-4xl mx-auto space-y-4">
        {/* Batch & Formula Summary Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="text-xs font-black text-teal-700 flex items-center gap-1.5">
              <Award className="w-4 h-4" />
              <span>ISO 11930:2019 · {scenario.label[lang]}</span>
            </div>
            <p className="text-xs text-slate-600 mt-1" dir="ltr">
              {scenario.preservativeSystem[lang]}
            </p>
          </div>
          <div className="px-3 py-2 rounded-xl bg-slate-900 text-sky-300 font-mono text-xs font-bold shrink-0" dir="ltr">
            Rₓ = log₁₀(N₀) − log₁₀(Nₓ) · NI ≤ +0.5 log₁₀
          </div>
        </div>

        {/* 3-Curve Log10 Survival Chart + Counts Table */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* SVG 3-Kingdom Survival Curve Chart */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-black text-slate-900">
                {isAr ? 'منحنيات البقاء الميكروبي (T0 → T28)' : '28-Day Survival Curves (T0 → T28)'}
              </h2>
              <div className="flex items-center gap-2 text-[11px] font-bold">
                {BENCH_KINGDOMS.map((k) => (
                  <span key={k.id} className="inline-flex items-center gap-1">
                    <span
                      className="w-2.5 h-2.5 rounded-full inline-block"
                      style={{ backgroundColor: KINGDOM_COLORS[k.id].main }}
                    />
                    <span className="text-slate-700">{k.shortTag}</span>
                  </span>
                ))}
              </div>
            </div>

            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              direction="ltr"
              className="w-full h-auto rounded-xl bg-slate-50 border border-slate-100"
            >
              {/* Horizontal log10 grid lines */}
              {[1, 2, 3, 4, 5, 6].map((lv) => {
                const y = yForLog(lv);
                return (
                  <g key={lv}>
                    <line x1={padL} y1={y} x2={chartW - padR} y2={y} stroke="#E2E8F0" strokeWidth="1" />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="10"
                      fontWeight="700"
                      fill="#64748B"
                      fontFamily="monospace"
                      direction="ltr"
                    >
                      10{['', '¹', '²', '³', '⁴', '⁵', '⁶'][lv]}
                    </text>
                  </g>
                );
              })}

              {/* X-Axis timepoints */}
              {CHALLENGE_TIMEPOINTS.map((tp, idx) => {
                const x = xForIdx(idx);
                return (
                  <g key={tp}>
                    <line
                      x1={x}
                      y1={padT}
                      x2={x}
                      y2={chartH - padB}
                      stroke="#E2E8F0"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={x}
                      y={chartH - 12}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="900"
                      fill="#0F172A"
                    >
                      {tp}
                    </text>
                  </g>
                );
              })}

              {/* 3 Curves */}
              {BENCH_KINGDOMS.map((k) => {
                const points = CHALLENGE_TIMEPOINTS.map((tp, idx) => {
                  const val = Math.log10(Math.max(10, scenario.counts[k.id][tp]));
                  return { tp, x: xForIdx(idx), y: yForLog(val), val };
                });
                const d = points
                  .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
                  .join(' ');
                return (
                  <g key={k.id}>
                    <path
                      d={d}
                      fill="none"
                      stroke={KINGDOM_COLORS[k.id].main}
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {points.map((p) => (
                      <g key={p.tp}>
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r="4.8"
                          fill={KINGDOM_COLORS[k.id].main}
                          stroke="#FFFFFF"
                          strokeWidth="1.8"
                        />
                        <text
                          x={p.x}
                          y={p.y - 9}
                          textAnchor="middle"
                          fontSize="9"
                          fontWeight="800"
                          fill={KINGDOM_COLORS[k.id].main}
                          fontFamily="monospace"
                        >
                          {p.val.toFixed(1)}
                        </text>
                      </g>
                    ))}
                  </g>
                );
              })}
            </svg>

            {/* Measured CFU/g & Log Reduction Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-[11px] border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                    <th className="py-1.5 px-2 text-start font-black">
                      {isAr ? 'السلالة' : 'Organism'}
                    </th>
                    <th className="py-1.5 px-1.5 text-center font-mono font-black">T0 (N₀)</th>
                    <th className="py-1.5 px-1.5 text-center font-mono font-black">T7 (R₇)</th>
                    <th className="py-1.5 px-1.5 text-center font-mono font-black">T14 (R₁₄)</th>
                    <th className="py-1.5 px-1.5 text-center font-mono font-black">T28 (R₂₈)</th>
                  </tr>
                </thead>
                <tbody>
                  {BENCH_KINGDOMS.map((k) => {
                    const c = scenario.counts[k.id];
                    const r7 = calculateLogReduction(c.T0, c.T7);
                    const r14 = calculateLogReduction(c.T0, c.T14);
                    const r28 = calculateLogReduction(c.T0, c.T28);
                    const ni28 = isNoIncrease(c.T14, c.T28);
                    return (
                      <tr key={k.id} className="border-b border-slate-100">
                        <td className="py-1.5 px-2 font-extrabold text-slate-900">
                          <span
                            className="inline-block w-2 h-2 rounded-full me-1.5"
                            style={{ backgroundColor: KINGDOM_COLORS[k.id].main }}
                          />
                          <span dir="ltr" className="inline-block">
                            {k.strain.species.split(' ')[0][0]}. {k.strain.species.split(' ')[1]}
                          </span>
                        </td>
                        <td className="py-1.5 px-1.5 text-center font-mono text-slate-700" dir="ltr">
                          {formatScientificCfu(c.T0)}
                          <div className="text-[10px] text-slate-400">
                            ({Math.log10(c.T0).toFixed(2)})
                          </div>
                        </td>
                        <td className="py-1.5 px-1.5 text-center font-mono" dir="ltr">
                          <div className="text-slate-700">{formatScientificCfu(c.T7)}</div>
                          <div className="text-[10px] font-bold text-sky-700">
                            {scenario.mathPrompt.kingdom === k.id &&
                            scenario.mathPrompt.timepoint === 'T7'
                              ? 'R₇ = ?'
                              : `R₇ = ${r7.toFixed(2)}`}
                          </div>
                        </td>
                        <td className="py-1.5 px-1.5 text-center font-mono" dir="ltr">
                          <div className="text-slate-700">{formatScientificCfu(c.T14)}</div>
                          <div className="text-[10px] font-bold text-sky-700">
                            {scenario.mathPrompt.kingdom === k.id &&
                            scenario.mathPrompt.timepoint === 'T14'
                              ? 'R₁₄ = ?'
                              : `R₁₄ = ${r14.toFixed(2)}`}
                          </div>
                        </td>
                        <td className="py-1.5 px-1.5 text-center font-mono" dir="ltr">
                          <div className="text-slate-700">{formatScientificCfu(c.T28)}</div>
                          <div
                            className={`text-[10px] font-bold ${
                              ni28 ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {scenario.mathPrompt.kingdom === k.id &&
                            scenario.mathPrompt.timepoint === 'T28'
                              ? 'R₂₈ = ?'
                              : `R₂₈ = ${r28.toFixed(2)} · ${ni28 ? 'NI' : '↑'}`}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Compact ISO 11930 Table 1 Reference Matrix */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
            <h2 className="text-sm font-black text-slate-900">
              {isAr
                ? 'مرجع الجدول ١ في ISO 11930:2019 (المعيار A مقابل B)'
                : 'ISO 11930:2019 Table 1 Reference (Criterion A vs. B)'}
            </h2>

            <div className="overflow-x-auto">
              <table className="w-full text-[11px] border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white">
                    <th className="py-1.5 px-2 text-start font-bold">
                      {isAr ? 'الكائن' : 'Group'}
                    </th>
                    <th className="py-1.5 px-1.5 text-center font-bold">T7</th>
                    <th className="py-1.5 px-1.5 text-center font-bold">T14</th>
                    <th className="py-1.5 px-1.5 text-center font-bold">T28</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="bg-emerald-50/70">
                    <td colSpan={4} className="py-1 px-2 font-black text-emerald-900">
                      {isAr ? 'المعيار A (حماية ميكروبيولوجية ذاتية كاملة)' : 'Criterion A (Standalone Protection)'}
                    </td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-1 px-2 font-bold">Bacteria</td>
                    <td className="py-1 px-1.5 text-center font-mono font-bold text-emerald-800" dir="ltr">≥ 3</td>
                    <td className="py-1 px-1.5 text-center font-mono font-bold text-emerald-800" dir="ltr">≥ 3 &amp; NI</td>
                    <td className="py-1 px-1.5 text-center font-mono font-bold text-emerald-800" dir="ltr">NI</td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-1 px-2 font-bold">Yeast</td>
                    <td className="py-1 px-1.5 text-center font-mono font-bold text-emerald-800" dir="ltr">≥ 1</td>
                    <td className="py-1 px-1.5 text-center font-mono font-bold text-emerald-800" dir="ltr">≥ 1 &amp; NI</td>
                    <td className="py-1 px-1.5 text-center font-mono font-bold text-emerald-800" dir="ltr">NI</td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="py-1 px-2 font-bold">Mold</td>
                    <td className="py-1 px-1.5 text-center font-mono text-slate-400" dir="ltr">NP</td>
                    <td className="py-1 px-1.5 text-center font-mono font-bold text-emerald-800" dir="ltr">NI</td>
                    <td className="py-1 px-1.5 text-center font-mono font-bold text-emerald-800" dir="ltr">≥ 1</td>
                  </tr>

                  <tr className="bg-amber-50/80">
                    <td colSpan={4} className="py-1 px-2 font-black text-amber-900">
                      {isAr ? 'المعيار B (مقبول مع تحليل المخاطر وعبوة Airless)' : 'Criterion B (Requires Risk Analysis + Airless Packaging)'}
                    </td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-1 px-2 font-bold">Bacteria</td>
                    <td className="py-1 px-1.5 text-center font-mono text-slate-400" dir="ltr">NP</td>
                    <td className="py-1 px-1.5 text-center font-mono font-bold text-amber-800" dir="ltr">≥ 3</td>
                    <td className="py-1 px-1.5 text-center font-mono font-bold text-amber-800" dir="ltr">NI</td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-1 px-2 font-bold">Yeast</td>
                    <td className="py-1 px-1.5 text-center font-mono text-slate-400" dir="ltr">NP</td>
                    <td className="py-1 px-1.5 text-center font-mono font-bold text-amber-800" dir="ltr">≥ 1</td>
                    <td className="py-1 px-1.5 text-center font-mono font-bold text-amber-800" dir="ltr">NI</td>
                  </tr>
                  <tr>
                    <td className="py-1 px-2 font-bold">Mold</td>
                    <td className="py-1 px-1.5 text-center font-mono text-slate-400" dir="ltr">NP</td>
                    <td className="py-1 px-1.5 text-center font-mono font-bold text-amber-800" dir="ltr">NI</td>
                    <td className="py-1 px-1.5 text-center font-mono font-bold text-amber-800" dir="ltr">NI</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-[11px] text-sky-900 leading-relaxed">
              <strong>NI (No Increase):</strong>{' '}
              {isAr
                ? 'عدم زيادة تتجاوز +0.5 لوغاريتم مقارنة بالقراءة السابقة. NP تعني أن القياس غير مطلوب.'
                : 'No increase greater than +0.5 log₁₀ vs. previous reading. NP = Not Performed / Not Required.'}
            </div>
          </div>
        </div>

        {/* Step 1: Log Reduction Scientific Calculation */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-slate-900 font-black text-sm">
            <Calculator className="w-4 h-4 text-sky-600" />
            <span>
              {isAr ? '١. حساب التخفيض اللوغاريتمي (Log Reduction)' : '1. Log Reduction Calculation'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-700 font-semibold">
            {scenario.mathPrompt.prompt[lang]}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {scenario.mathPrompt.options.map((opt) => {
              const chosen = selectedLogReduction === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => onSelectLogReduction(opt)}
                  data-testid={`cosmetics-math-opt-${opt}`}
                  className={`py-2.5 px-3 rounded-xl border-2 font-mono font-black text-sm cursor-pointer transition ${
                    chosen
                      ? 'bg-sky-600 text-white border-sky-700 shadow-xs'
                      : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-sky-300'
                  }`}
                  dir="ltr"
                >
                  {opt.toFixed(2)} log₁₀
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Final ISO 11930 Compliance Verdict */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-slate-900 font-black text-sm">
            <ShieldCheck className="w-4 h-4 text-teal-600" />
            <span>
              {isAr ? '٢. إصدار قرار مطابقة ISO 11930:2019 النهائي' : '2. Issue Final ISO 11930:2019 Compliance Verdict'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Criterion A */}
            <button
              type="button"
              onClick={() => onSelectVerdict('criterion-a')}
              data-testid="cosmetics-verdict-criterion-a"
              className={`text-start p-3.5 rounded-2xl border-2 cursor-pointer transition space-y-1.5 ${
                selectedVerdict === 'criterion-a'
                  ? 'bg-emerald-50 border-emerald-600 shadow-sm'
                  : 'bg-white border-slate-200 hover:border-emerald-300'
              }`}
            >
              <div className="flex items-center gap-2 text-emerald-700 font-black text-xs">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'مطابق — المعيار A' : 'PASS — Criterion A'}</span>
              </div>
              <p className="text-[11.5px] text-slate-600 leading-relaxed">
                {isAr
                  ? 'حماية ميكروبيولوجية ذاتية كاملة في العبوة القياسية دون قيود تغليف إضافية.'
                  : 'Full standalone microbiological protection — approved for standard jars/bottles.'}
              </p>
            </button>

            {/* Criterion B */}
            <button
              type="button"
              onClick={() => onSelectVerdict('criterion-b')}
              data-testid="cosmetics-verdict-criterion-b"
              className={`text-start p-3.5 rounded-2xl border-2 cursor-pointer transition space-y-1.5 ${
                selectedVerdict === 'criterion-b'
                  ? 'bg-amber-50 border-amber-600 shadow-sm'
                  : 'bg-white border-slate-200 hover:border-amber-300'
              }`}
            >
              <div className="flex items-center gap-2 text-amber-800 font-black text-xs">
                <PackageCheck className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'نجاح مشروط — المعيار B' : 'PASS — Criterion B (Airless)'}</span>
              </div>
              <p className="text-[11.5px] text-slate-600 leading-relaxed">
                {isAr
                  ? 'يستوفي حدود اليوم ١٤ و ٢٨؛ يتطلب تحليل مخاطر واستخدام عبوة واقية (Airless Pump).'
                  : 'Meets Day 14 & Day 28 thresholds; requires Risk Analysis & protective Airless Pump packaging.'}
              </p>
            </button>

            {/* Fail */}
            <button
              type="button"
              onClick={() => onSelectVerdict('fail')}
              data-testid="cosmetics-verdict-fail"
              className={`text-start p-3.5 rounded-2xl border-2 cursor-pointer transition space-y-1.5 ${
                selectedVerdict === 'fail'
                  ? 'bg-rose-50 border-rose-600 shadow-sm'
                  : 'bg-white border-slate-200 hover:border-rose-300'
              }`}
            >
              <div className="flex items-center gap-2 text-rose-700 font-black text-xs">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'غير مطابق — إعادة صياغة' : 'FAIL — Reformulate'}</span>
              </div>
              <p className="text-[11.5px] text-slate-600 leading-relaxed">
                {isAr
                  ? 'فشل في كلا المعيارين A و B — يجب رفض الدفعة وتعديل نظام المواد الحافظة.'
                  : 'Fails both Criterion A and B — reject batch and reformulate preservative system.'}
              </p>
            </button>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>
                {isAr
                  ? 'اختر قيمة التخفيض اللوغاريتمي والقرار النهائي لاعتماد التقرير.'
                  : 'Select both the Log Reduction value and ISO 11930 verdict to submit your QC report.'}
              </span>
            </div>
            <button
              type="button"
              disabled={!canSubmit}
              onClick={onSubmitReport}
              data-testid="cosmetics-submit-verdict-btn"
              className={`px-5 py-2.5 rounded-xl font-black text-sm transition ${
                canSubmit
                  ? 'bg-teal-600 hover:bg-teal-700 text-white shadow-sm cursor-pointer'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              {isAr ? 'اعتماد تقرير ISO 11930:2019' : 'Submit ISO 11930:2019 QC Report'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

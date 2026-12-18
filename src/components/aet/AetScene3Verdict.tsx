import React, { useMemo } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  LineChart,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { Language } from '../../types/lab';
import {
  AET_CATEGORIES,
  AET_DAYS,
  AetState,
  AetVerdictChoice,
  buildDay14ReductionOptions,
  formatCfuFromLog,
  isAetReadyToSubmit,
} from '../../engine/aetEngine';

interface AetScene3VerdictProps {
  lang: Language;
  state: AetState;
  onSelectDay14Reduction: (val: number) => void;
  onSelectVerdict: (verdict: AetVerdictChoice) => void;
  onSubmitVerdict: () => void;
}

export const AetScene3Verdict: React.FC<AetScene3VerdictProps> = ({
  lang,
  state,
  onSelectDay14Reduction,
  onSelectVerdict,
  onSubmitVerdict,
}) => {
  const isAr = lang === 'ar';
  const profile = AET_CATEGORIES[state.categoryId];

  const reductionOptions = useMemo(() => buildDay14ReductionOptions(state), [state]);
  const readyToSubmit = isAetReadyToSubmit(state);

  // SVG Survival Chart geometry (viewBox 560 x 240)
  const chart = {
    x0: 66,
    x1: 524,
    yTop: 28,
    yBot: 194,
    minLog: 0,
    maxLog: 7,
  };
  const mapX = (idx: number) =>
    chart.x0 + (idx / (AET_DAYS.length - 1)) * (chart.x1 - chart.x0);
  const mapY = (logVal: number) =>
    chart.yBot -
    ((Math.max(chart.minLog, Math.min(chart.maxLog, logVal)) - chart.minLog) /
      (chart.maxLog - chart.minLog)) *
      (chart.yBot - chart.yTop);

  const paPoints = AET_DAYS.map((d, idx) => ({
    day: d,
    x: mapX(idx),
    y: mapY(state.curves.pa[d]),
    val: state.curves.pa[d],
  }));
  const caPoints = AET_DAYS.map((d, idx) => ({
    day: d,
    x: mapX(idx),
    y: mapY(state.curves.ca[d]),
    val: state.curves.ca[d],
  }));

  // Required Day 14 bacterial ceiling line = Day 0 - bacteriaDay14MinLog
  const paDay14MaxAllowed = Number(
    (state.curves.pa[0] - profile.bacteriaDay14MinLog).toFixed(1)
  );
  const caNiCeiling = Number((state.curves.ca[0] + 0.5).toFixed(1));

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex-1 min-h-0 overflow-y-auto pb-8">
        <div className="max-w-4xl mx-auto space-y-4 pt-1">
          {/* Header Guidance Strip */}
          <div className="rounded-xl bg-white border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 shadow-xs">
            <div className="flex items-center gap-2 min-w-0">
              <LineChart className="w-4 h-4 text-sky-600 shrink-0" />
              <span className="text-xs sm:text-sm font-extrabold text-slate-900">
                {isAr
                  ? `منحنى البقاء اللوغاريتمي (Log₁₀ CFU/mL) — ${profile.title.ar}`
                  : `28-Day Log₁₀ Survival Curve — ${profile.title.en}`}
              </span>
            </div>
            <span dir="ltr" className="font-lab-mono text-xs font-bold text-sky-700">
              USP &lt;51&gt; · {profile.categoryCode}
            </span>
          </div>

          {/* Interactive SVG Log10 Survival Chart */}
          <div className="rounded-2xl bg-slate-950 text-white p-3.5 sm:p-4 border border-slate-800 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5 font-bold text-teal-300">
                  <span className="w-3 h-0.5 bg-teal-400 inline-block" />
                  <span dir="ltr">P. aeruginosa (ATCC 9027)</span>
                </span>
                <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
                  <span className="w-3 h-0.5 bg-amber-400 inline-block" />
                  <span dir="ltr">C. albicans (ATCC 10231)</span>
                </span>
              </div>
              <span dir="ltr" className="font-lab-mono text-[11px] text-slate-400">
                NI = ≤ +0.5 log₁₀
              </span>
            </div>

            <div className="w-full overflow-hidden rounded-xl bg-slate-900/90 border border-slate-800 p-1">
              <svg
                viewBox="0 0 560 240"
                direction="ltr"
                className="w-full h-auto"
                data-testid="aet-survival-chart"
                aria-label="USP 51 Log10 Survival Curve"
              >
                {/* Horizontal Grid Lines (Log 1..7) */}
                {[1, 2, 3, 4, 5, 6, 7].map((lvl) => {
                  const gy = mapY(lvl);
                  return (
                    <g key={lvl}>
                      <line
                        x1={chart.x0}
                        y1={gy}
                        x2={chart.x1}
                        y2={gy}
                        stroke="#334155"
                        strokeWidth={1}
                        strokeDasharray={lvl === 1 ? undefined : '4 4'}
                      />
                      <text
                        x={chart.x0 - 10}
                        y={gy + 4}
                        textAnchor="end"
                        fontSize={12}
                        fontWeight={700}
                        fill="#94a3b8"
                      >
                        {lvl}.0
                      </text>
                    </g>
                  );
                })}

                {/* Y-Axis Label */}
                <text
                  x={18}
                  y={114}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={800}
                  fill="#cbd5e1"
                  transform="rotate(-90 18 114)"
                >
                  Log₁₀ (CFU/mL)
                </text>

                {/* X-Axis Day Ticks */}
                {AET_DAYS.map((d, idx) => {
                  const gx = mapX(idx);
                  return (
                    <g key={d}>
                      <line
                        x1={gx}
                        y1={chart.yTop}
                        x2={gx}
                        y2={chart.yBot}
                        stroke="#1e293b"
                        strokeWidth={1}
                      />
                      <text
                        x={gx}
                        y={chart.yBot + 22}
                        textAnchor="middle"
                        fontSize={13}
                        fontWeight={800}
                        fill="#e2e8f0"
                        direction={isAr ? 'rtl' : 'ltr'}
                        unicodeBidi="embed"
                      >
                        {isAr ? `يوم ${d}` : `Day ${d}`}
                      </text>
                    </g>
                  );
                })}

                {/* Reference Dashed Ceiling for Day 14 Bacteria Threshold */}
                <line
                  x1={mapX(2) - 42}
                  y1={mapY(paDay14MaxAllowed)}
                  x2={mapX(2) + 42}
                  y2={mapY(paDay14MaxAllowed)}
                  stroke="#38bdf8"
                  strokeWidth={1.6}
                  strokeDasharray="4 3"
                />
                <text
                  x={mapX(2) + 46}
                  y={mapY(paDay14MaxAllowed) + 4}
                  fontSize={10.5}
                  fontWeight={800}
                  fill="#38bdf8"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="embed"
                >
                  {isAr ? `حد ي14 ≤ ${paDay14MaxAllowed.toFixed(1)}` : `D14 Limit ≤ ${paDay14MaxAllowed.toFixed(1)}`}
                </text>

                {/* Reference NI Ceiling for C. albicans */}
                <line
                  x1={chart.x0}
                  y1={mapY(caNiCeiling)}
                  x2={chart.x1}
                  y2={mapY(caNiCeiling)}
                  stroke="#f43f5e"
                  strokeOpacity={0.65}
                  strokeWidth={1.3}
                  strokeDasharray="5 4"
                />
                <text
                  x={chart.x1 - 4}
                  y={mapY(caNiCeiling) - 5}
                  textAnchor="end"
                  fontSize={10.5}
                  fontWeight={800}
                  fill="#fda4af"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="embed"
                >
                  {isAr ? `حد أقصى CA (${caNiCeiling.toFixed(1)})` : `CA NI Max (${caNiCeiling.toFixed(1)})`}
                </text>

                {/* C. albicans Curve (Amber) */}
                <polyline
                  points={caPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth={3}
                  strokeLinejoin="round"
                />
                {caPoints.map((p) => (
                  <g key={`ca-${p.day}`}>
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={5.5}
                      fill="#fbbf24"
                      stroke="#0f172a"
                      strokeWidth={2}
                    />
                    <text
                      x={p.x}
                      y={p.y - 10}
                      textAnchor="middle"
                      fontSize={12}
                      fontWeight={900}
                      fill="#fde68a"
                    >
                      {p.val.toFixed(1)}
                    </text>
                  </g>
                ))}

                {/* P. aeruginosa Curve (Teal) */}
                <polyline
                  points={paPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                  fill="none"
                  stroke="#2dd4bf"
                  strokeWidth={3}
                  strokeLinejoin="round"
                />
                {paPoints.map((p) => (
                  <g key={`pa-${p.day}`}>
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={5.5}
                      fill="#2dd4bf"
                      stroke="#0f172a"
                      strokeWidth={2}
                    />
                    <text
                      x={p.x}
                      y={p.y + 18}
                      textAnchor="middle"
                      fontSize={12}
                      fontWeight={900}
                      fill="#99f6e4"
                    >
                      {p.val.toFixed(1)}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            {/* Compact Tabular Readout Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-1.5 pe-2 font-bold">
                      {isAr ? 'السلالة' : 'Organism'}
                    </th>
                    {AET_DAYS.map((d) => (
                      <th
                        key={d}
                        dir="ltr"
                        className="py-1.5 px-2 font-lab-mono font-bold text-center"
                      >
                        Day {d}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-lab-mono tabular-nums">
                  <tr>
                    <td dir="ltr" className="py-2 pe-2 font-sans font-bold text-teal-300 text-start">
                      P. aeruginosa
                    </td>
                    {AET_DAYS.map((d) => (
                      <td key={d} className="py-2 px-2 text-center">
                        <div dir="ltr" className="font-extrabold text-white">
                          {state.curves.pa[d].toFixed(1)} log
                        </div>
                        <div dir="ltr" className="text-[10px] text-slate-400">
                          {formatCfuFromLog(state.curves.pa[d])}
                        </div>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td dir="ltr" className="py-2 pe-2 font-sans font-bold text-amber-300 text-start">
                      C. albicans
                    </td>
                    {AET_DAYS.map((d) => (
                      <td key={d} className="py-2 px-2 text-center">
                        <div dir="ltr" className="font-extrabold text-white">
                          {state.curves.ca[d].toFixed(1)} log
                        </div>
                        <div dir="ltr" className="text-[10px] text-slate-400">
                          {formatCfuFromLog(state.curves.ca[d])}
                        </div>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Official USP <51> Log Reduction Formula & Category Spec Card */}
          <div className="rounded-2xl bg-slate-900 text-slate-100 p-4 space-y-3 border border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-sky-300">
                {isAr
                  ? 'معادلة التناقص اللوغاريتمي الرسمية — USP <51>'
                  : 'Official Log₁₀ Reduction Formula — USP <51>'}
              </span>
              <span dir="ltr" className="font-lab-mono text-[11px] text-slate-400">
                NI = Not more than +0.5 log₁₀ higher
              </span>
            </div>

            <div
              dir="ltr"
              className="rounded-xl bg-slate-950/90 border border-slate-800 px-4 py-3 text-center space-y-1.5"
            >
              <div className="font-lab-mono text-sm sm:text-base font-bold text-white">
                Log Reduction = Log₁₀(CFU<sub className="text-sky-300">Day 0</sub>) − Log₁₀(CFU
                <sub className="text-teal-300">Day t</sub>)
              </div>
              <div className="font-lab-mono text-xs sm:text-sm font-semibold text-amber-300 tabular-nums">
                P. aeruginosa (Day 14) = {state.curves.pa[0].toFixed(1)} −{' '}
                {state.curves.pa[14].toFixed(1)}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-slate-800/80 px-3 py-2 border border-slate-700">
                <div className="font-extrabold text-teal-300">
                  {isAr ? `معيار البكتيريا (${profile.categoryCode})` : `Bacteria Spec (${profile.categoryCode})`}
                </div>
                <div className="text-slate-200 mt-0.5 leading-snug">
                  {profile.bacteriaCriteria[lang]}
                </div>
              </div>
              <div className="rounded-lg bg-slate-800/80 px-3 py-2 border border-slate-700">
                <div className="font-extrabold text-amber-300">
                  {isAr ? `معيار الخمائر والأعفان (${profile.categoryCode})` : `Yeast & Mold Spec (${profile.categoryCode})`}
                </div>
                <div className="text-slate-200 mt-0.5 leading-snug">
                  {profile.yeastCriteria[lang]}
                </div>
              </div>
            </div>
          </div>

          {/* Step 1: Select Day 14 Log Reduction */}
          <section className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2.5">
            <h3 className="text-sm font-extrabold text-slate-900">
              {isAr
                ? '1. اختر قيمة التناقص اللوغاريتمي المحسوبة لبكتيريا P. aeruginosa في اليوم 14:'
                : '1. Select the calculated Day 14 Log₁₀ Reduction for P. aeruginosa:'}
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {reductionOptions.map((val) => {
                const selected = state.selectedDay14Reduction === val;
                return (
                  <button
                    key={val}
                    type="button"
                    data-testid={`aet-log-choice-${val.toFixed(1)}`}
                    onClick={() => onSelectDay14Reduction(val)}
                    className={`py-3 px-3 rounded-xl border-2 font-lab-mono text-base font-extrabold tabular-nums transition cursor-pointer ${
                      selected
                        ? 'bg-sky-600 border-sky-700 text-white shadow-sm'
                        : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-sky-400 hover:bg-sky-50/50'
                    }`}
                  >
                    <span dir="ltr">{val.toFixed(1)} log</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 2: Final USP <51> Verdict */}
          <section className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2.5">
            <h3 className="text-sm font-extrabold text-slate-900">
              {isAr
                ? '2. أصدر قرار دستور الأدوية USP <51> لنظام الحفظ:'
                : '2. Issue the Final USP <51> Preservative Efficacy Verdict:'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                data-testid="aet-verdict-pass"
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
                    {isAr
                      ? 'مطابق — المادة الحافظة فعّالة (PASS)'
                      : 'PASS — Preservative Effective'}
                  </div>
                  <div
                    className={`text-xs mt-0.5 ${
                      state.selectedVerdict === 'pass' ? 'text-emerald-100' : 'text-slate-600'
                    }`}
                  >
                    {isAr
                      ? 'استيفاء جميع حدود التناقص البكتيري وعدم زيادة الفطريات (NI)'
                      : 'Meets all bacterial log reductions and yeast/mold NI criteria'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                data-testid="aet-verdict-fail"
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
                    {isAr
                      ? 'غير مطابق — فشل نظام الحفظ (FAIL)'
                      : 'FAIL — Preservative System Failed'}
                  </div>
                  <div
                    className={`text-xs mt-0.5 ${
                      state.selectedVerdict === 'fail' ? 'text-rose-100' : 'text-slate-600'
                    }`}
                  >
                    {isAr
                      ? 'تناقص غير كافٍ للبكتيريا أو تكاثر فطري يتجاوز +0.5 log₁₀'
                      : 'Insufficient bacterial reduction or fungal regrowth > +0.5 log₁₀'}
                  </div>
                </div>
              </button>
            </div>
          </section>

          {/* Submit Report CTA */}
          <div className="pt-1">
            <button
              type="button"
              data-testid="aet-submit-verdict"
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
                  ? 'اعتماد تقرير فعالية المواد الحافظة (USP <51>)'
                  : 'Submit USP <51> Antimicrobial Effectiveness Report'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

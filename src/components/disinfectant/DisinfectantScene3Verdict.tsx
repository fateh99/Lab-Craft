import React, { useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Microscope,
  ShieldAlert,
  X,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import {
  DISINFECTANT_AGENTS,
  DISINFECTANT_PROTOCOLS,
  DISINFECTANT_SOILS,
  DISINFECTANT_STRAINS,
  DisinfectantScenario,
  DisinfectantScene3State,
  DisinfectantVerdictId,
} from '../../engine/disinfectantEngine';
import { Language } from '../../types/lab';
import { labAudio } from '../../utils/audio';

interface DisinfectantScene3VerdictProps {
  lang: Language;
  scenario: DisinfectantScenario;
  state: DisinfectantScene3State;
  onChangeState: (updater: (prev: DisinfectantScene3State) => DisinfectantScene3State) => void;
  onSubmitVerdict: () => void;
}

type InspectPlateTarget = 'control' | 'test' | 'toxicity' | null;

export const DisinfectantScene3Verdict: React.FC<DisinfectantScene3VerdictProps> = ({
  lang,
  scenario,
  state,
  onChangeState,
  onSubmitVerdict,
}) => {
  const isAr = lang === 'ar';
  const [inspectTarget, setInspectTarget] = useState<InspectPlateTarget>(null);
  const [zoomLevel, setZoomLevel] = useState<1 | 2>(1);

  const protocol = DISINFECTANT_PROTOCOLS[scenario.protocolId];
  const soil = DISINFECTANT_SOILS[scenario.soilId];
  const agent = DISINFECTANT_AGENTS[scenario.agentId];
  const strain = DISINFECTANT_STRAINS[scenario.strainId];

  const openInspector = (target: Exclude<InspectPlateTarget, null>) => {
    labAudio.playClick();
    setZoomLevel(1);
    setInspectTarget(target);
    onChangeState((prev) => ({
      ...prev,
      inspectedControlPlate:
        target === 'control' ? true : prev.inspectedControlPlate,
      inspectedTestPlate: target === 'test' ? true : prev.inspectedTestPlate,
      inspectedNeutralizerControl:
        target === 'toxicity' ? true : prev.inspectedNeutralizerControl,
    }));
  };

  const canSubmit =
    state.selectedCalcOptionId !== null &&
    state.selectedVerdict !== null &&
    !state.submitted;

  const activePlateData =
    inspectTarget === 'control'
      ? scenario.waterControl
      : inspectTarget === 'test'
        ? scenario.treatedTest
        : null;

  return (
    <div
      data-tour="disinfectant-scene3"
      data-spotlight="disinfectant-scene3"
      className="flex flex-col flex-1 min-h-0 w-full bg-slate-50 overflow-hidden"
    >
      {/* Internally scrollable audit & calculation workspace */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-3 pb-8">
        <div className="max-w-5xl mx-auto space-y-4">
          {/* Header Strip */}
          <div className="rounded-2xl bg-white border border-slate-200 p-3.5 sm:p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-sky-700">
                {protocol.standardCode} • {strain.organismName} ({strain.atccCode})
              </div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5">
                {isAr
                  ? 'الخطوة 3: فحص أطباق الاسترداد المكبّرة، حساب Log₁₀ وإصدار القرار'
                  : 'Scene 3: Magnified Recovery Plates, Log₁₀ Reduction Math & QC Verdict'}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono font-bold">
              <span dir="ltr" className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-200">
                {agent.shortCode}
              </span>
              <span dir="ltr" className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200">
                {soil.bsaConcLabel}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
                {isAr ? (
                  <>
                    المطلوب{' '}
                    <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                      ≥ {protocol.requiredLogReduction.toFixed(1)} Log₁₀
                    </span>
                  </>
                ) : (
                  <span dir="ltr">Target ≥ {protocol.requiredLogReduction.toFixed(1)} Log₁₀</span>
                )}
              </span>
            </div>
          </div>

          {/* Side-by-Side Plate Cards + Neutralizer Toxicity Control */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {/* 1. Untreated Water Control (N0) */}
            <button
              type="button"
              onClick={() => openInspector('control')}
              className={`text-start rounded-2xl border-2 bg-white p-3.5 shadow-sm transition cursor-pointer hover:border-sky-400 ${
                state.inspectedControlPlate ? 'border-emerald-400' : 'border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-extrabold text-slate-900">
                  {isAr ? '1. شاهد الماء الصلب (N₀)' : '1. Water Control (N₀)'}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-700">
                  <ZoomIn className="w-3.5 h-3.5" />
                  {isAr ? 'تكبير 1×/2×' : '1×/2× Zoom'}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <svg viewBox="0 0 100 100" className="w-20 h-20 shrink-0">
                  <circle cx={50} cy={50} r={46} fill="#fef3c7" stroke="#94a3b8" strokeWidth={2} />
                  {scenario.waterControl.colonyDots.slice(0, 120).map((d, idx) => (
                    <circle
                      key={idx}
                      cx={50 + d.x * 38}
                      cy={50 + d.y * 38}
                      r={1.3}
                      fill={scenario.strainId === 'atcc-6538' ? '#d97706' : '#4d7c0f'}
                    />
                  ))}
                </svg>
                <div className="space-y-1 text-xs">
                  <div className="font-mono font-extrabold text-slate-900" dir="ltr">
                    {scenario.waterControl.plateCountCfu} CFU ({scenario.waterControl.dilutionLabel})
                  </div>
                  <div className="font-mono text-sky-800 font-bold" dir="ltr">
                    N₀ = {(scenario.waterControl.totalRecoveredCfu / 1e7).toFixed(1)} × 10⁷
                  </div>
                  <div className="font-mono text-slate-600" dir="ltr">
                    Log₁₀(N₀) = {scenario.waterControl.log10Value.toFixed(2)}
                  </div>
                </div>
              </div>
            </button>

            {/* 2. Neutralized Test Plate (Na) */}
            <button
              type="button"
              onClick={() => openInspector('test')}
              className={`text-start rounded-2xl border-2 bg-white p-3.5 shadow-sm transition cursor-pointer hover:border-sky-400 ${
                state.inspectedTestPlate ? 'border-emerald-400' : 'border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-extrabold text-slate-900">
                  {isAr ? '2. طبق الاختبار المعادَل (Nₐ)' : '2. Neutralized Test (Nₐ)'}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-700">
                  <ZoomIn className="w-3.5 h-3.5" />
                  {isAr ? 'تكبير 1×/2×' : '1×/2× Zoom'}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <svg viewBox="0 0 100 100" className="w-20 h-20 shrink-0">
                  <circle cx={50} cy={50} r={46} fill="#fef3c7" stroke="#94a3b8" strokeWidth={2} />
                  {scenario.treatedTest.colonyDots.map((d, idx) => (
                    <circle
                      key={idx}
                      cx={50 + d.x * 38}
                      cy={50 + d.y * 38}
                      r={d.r}
                      fill={scenario.strainId === 'atcc-6538' ? '#d97706' : '#4d7c0f'}
                    />
                  ))}
                </svg>
                <div className="space-y-1 text-xs">
                  <div className="font-mono font-extrabold text-slate-900" dir="ltr">
                    {scenario.treatedTest.plateCountCfu} CFU ({scenario.treatedTest.dilutionLabel})
                  </div>
                  <div className="font-mono text-purple-800 font-bold" dir="ltr">
                    Nₐ = {scenario.treatedTest.totalRecoveredCfu.toExponential(1)}
                  </div>
                  <div className="font-mono text-slate-600" dir="ltr">
                    Log₁₀(Nₐ) = {scenario.treatedTest.log10Value.toFixed(2)}
                  </div>
                </div>
              </div>
            </button>

            {/* 3. Neutralizer Toxicity Control (NTC) */}
            <button
              type="button"
              onClick={() => openInspector('toxicity')}
              className={`text-start rounded-2xl border-2 bg-white p-3.5 shadow-sm transition cursor-pointer hover:border-purple-400 ${
                state.inspectedNeutralizerControl ? 'border-purple-400' : 'border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-extrabold text-purple-950">
                  {isAr ? '3. شاهد سمّية المعادل (NTC)' : '3. Neutralizer Toxicity (NTC)'}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-purple-700">
                  <Microscope className="w-3.5 h-3.5" />
                  {isAr ? 'فحص الصلاحية' : 'Check Control'}
                </span>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between font-mono">
                  <span className="text-slate-600">{isAr ? 'شاهد الممدّد:' : 'Diluent Ctrl:'}</span>
                  <span dir="ltr" className="font-bold text-slate-900">{scenario.neutralizerToxicity.diluentControlCfu} CFU</span>
                </div>
                <div className="flex justify-between font-mono">
                  <span className="text-slate-600">{isAr ? 'مرق D/E:' : 'D/E Control:'}</span>
                  <span dir="ltr" className="font-bold text-slate-900">{scenario.neutralizerToxicity.neutralizerControlCfu} CFU</span>
                </div>
                <div className="pt-1 border-t border-slate-100 flex justify-between font-mono font-extrabold">
                  <span className="text-slate-700">{isAr ? 'نسبة الاسترداد (≥ 50%):' : 'Recovery (≥ 50%):'}</span>
                  <span
                    dir="ltr"
                    className={
                      scenario.neutralizerToxicity.valid ? 'text-emerald-700' : 'text-rose-700'
                    }
                  >
                    {scenario.neutralizerToxicity.recoveryPct}%
                  </span>
                </div>
              </div>
            </button>
          </div>

          {/* Official Formula & Log Kill Reference + Interactive Calculations */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Formula & Percentage Kill Reference */}
            <div className="lg:col-span-5 rounded-2xl bg-slate-900 text-slate-100 p-4 space-y-3 shadow-sm">
              <div className="flex items-center gap-2 font-extrabold text-sm text-white">
                <Calculator className="w-4 h-4 text-sky-400 shrink-0" />
                <span>
                  {isAr ? 'المعادلة القياسية وجدول القتل المئوي' : 'Official Log₁₀ Formula & % Kill Table'}
                </span>
              </div>

              <div className="rounded-xl bg-slate-800/90 border border-slate-700 p-3 font-mono text-xs sm:text-sm space-y-1" dir="ltr">
                <div className="text-sky-300 font-bold">
                  Log₁₀ R = Log₁₀(N₀) − Log₁₀(Nₐ)
                </div>
                <div className="text-slate-300 text-xs">
                  = {scenario.waterControl.log10Value.toFixed(2)} − {scenario.treatedTest.log10Value.toFixed(2)}
                </div>
              </div>

              <div dir="ltr" className="grid grid-cols-3 gap-2 text-center text-[11px] font-mono">
                <div className="rounded-lg bg-slate-800 p-2 border border-slate-700">
                  <div className="font-extrabold text-amber-300">3-Log</div>
                  <div className="text-slate-300">99.9%</div>
                </div>
                <div className="rounded-lg bg-slate-800 p-2 border border-slate-700">
                  <div className="font-extrabold text-sky-300">4-Log</div>
                  <div className="text-slate-300">99.99%</div>
                </div>
                <div className="rounded-lg bg-slate-800 p-2 border border-slate-700">
                  <div className="font-extrabold text-emerald-300">5-Log</div>
                  <div className="text-slate-300">99.999%</div>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                {isAr ? (
                  <>
                    معيار القبول لبروتوكول <span dir="ltr" className="inline-block [unicode-bidi:isolate]">{protocol.standardCode}</span>: خفض{' '}
                    <span dir="ltr" className="inline-block [unicode-bidi:isolate]">≥ {protocol.requiredLogReduction.toFixed(1)} Log₁₀</span>{' '}
                    مع اجتياز شاهد سمّية المعادل (استرداد{' '}
                    <span dir="ltr" className="inline-block [unicode-bidi:isolate]">≥ 50%</span>).
                  </>
                ) : (
                  `${protocol.standardCode} Acceptance Limit: ≥ ${protocol.requiredLogReduction.toFixed(1)} Log₁₀ reduction AND valid Neutralizer Toxicity Control (≥ 50% recovery).`
                )}
              </p>
            </div>

            {/* Right: Select Calculated Log10 R & Final Verdict */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 space-y-4 shadow-sm">
              {/* Step A: Log10 Calculation Selection */}
              <div className="space-y-2">
                <div className="text-xs sm:text-sm font-extrabold text-slate-900">
                  {isAr ? 'أولاً: اختر قيمة الخفض اللوغاريتمي المحسوبة (Log₁₀ R):' : '1. Select the Calculated Log₁₀ Reduction (Log₁₀ R):'}
                </div>
                <div className="space-y-2">
                  {scenario.calcOptions.map((opt) => {
                    const selected = state.selectedCalcOptionId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`disinfectant-calc-${opt.id}`}
                        onClick={() => {
                          labAudio.playClick();
                          onChangeState((prev) => ({
                            ...prev,
                            selectedCalcOptionId: opt.id,
                          }));
                        }}
                        className={`w-full text-start px-3.5 py-2.5 rounded-xl border-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
                          selected
                            ? 'border-sky-600 bg-sky-50 text-sky-950'
                            : 'border-slate-200 bg-white text-slate-800 hover:border-sky-300'
                        }`}
                      >
                        {opt.label[lang]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step B: Final QC Verdict */}
              <div className="space-y-2">
                <div className="text-xs sm:text-sm font-extrabold text-slate-900">
                  {isAr ? 'ثانياً: أصدر قرار ضبط الجودة النهائي (QC Disposition):' : '2. Issue Final QC Disposition Verdict:'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      {
                        id: 'pass',
                        icon: CheckCircle2,
                        ar: 'مقبول (PASS) — مطهّر فعّال',
                        en: 'PASS — Effective',
                        tone: 'emerald',
                      },
                      {
                        id: 'fail',
                        icon: XCircle,
                        ar: 'مرفوض (FAIL) — كفاءة غير كافية',
                        en: 'FAIL — Sub-Efficacy',
                        tone: 'amber',
                      },
                      {
                        id: 'invalid',
                        icon: ShieldAlert,
                        ar: 'غير صالح (INVALID) — سمّية المعادل',
                        en: 'INVALID — Neut. Toxic',
                        tone: 'rose',
                      },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = state.selectedVerdict === item.id;
                    const activeStyles =
                      item.tone === 'emerald'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
                        : item.tone === 'amber'
                          ? 'border-amber-600 bg-amber-50 text-amber-950'
                          : 'border-rose-600 bg-rose-50 text-rose-950';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`disinfectant-verdict-${item.id}`}
                        onClick={() => {
                          labAudio.playClick();
                          onChangeState((prev) => ({
                            ...prev,
                            selectedVerdict: item.id as DisinfectantVerdictId,
                          }));
                        }}
                        className={`px-3 py-2.5 rounded-xl border-2 text-xs font-extrabold flex items-center gap-2 transition cursor-pointer ${
                          active
                            ? activeStyles
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{isAr ? item.ar : item.en}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Submit Scientific Verdict Button */}
              <div className="pt-2">
                <button
                  type="button"
                  data-testid="disinfectant-submit-verdict"
                  disabled={!canSubmit}
                  onClick={onSubmitVerdict}
                  className={`w-full py-3 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition ${
                    canSubmit
                      ? 'bg-sky-600 hover:bg-sky-700 text-white shadow-md cursor-pointer'
                      : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <ClipboardCheck className="w-4 h-4" />
                  <span>
                    {isAr
                      ? 'اعتماد تقرير كفاءة المطهّر'
                      : 'Submit Disinfectant QC Verdict'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Magnified Colony Counter Modal (1x / 2x Zoom) */}
      {inspectTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
          onClick={() => setInspectTarget(null)}
        >
          <div
            dir={isAr ? 'rtl' : 'ltr'}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col"
          >
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between gap-2">
              <div className="font-extrabold text-xs sm:text-sm">
                {inspectTarget === 'control'
                  ? isAr
                    ? 'عدّاد المستعمرات المكبّر — شاهد الماء الصلب (N₀)'
                    : 'Magnified Colony Counter — Water Control (N₀)'
                  : inspectTarget === 'test'
                    ? isAr
                      ? 'عدّاد المستعمرات المكبّر — طبق الاختبار المعادَل (Nₐ)'
                      : 'Magnified Colony Counter — Neutralized Test (Nₐ)'
                    : isAr
                      ? 'تدقيق شاهد سمّية المعادل (NTC)'
                      : 'Neutralizer Toxicity Control (NTC) Audit'}
              </div>
              <div className="flex items-center gap-2">
                {activePlateData && (
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => (z === 1 ? 2 : 1))}
                    className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-mono font-extrabold"
                  >
                    {isAr ? `تكبير ${zoomLevel}×` : `${zoomLevel}× Zoom`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setInspectTarget(null)}
                  aria-label={isAr ? 'إغلاق' : 'Close'}
                  className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-3">
              {activePlateData ? (
                <>
                  <div className="w-full aspect-square max-h-72 mx-auto rounded-2xl bg-slate-900 border border-slate-700 overflow-hidden flex items-center justify-center">
                    <svg
                      viewBox={zoomLevel === 2 ? '22 22 56 56' : '0 0 100 100'}
                      className="w-full h-full max-w-[280px]"
                    >
                      <circle cx={50} cy={50} r={46} fill="#fef3c7" stroke="#94a3b8" strokeWidth={1.5} />
                      {/* Counting reticle grid */}
                      <line x1={50} y1={4} x2={50} y2={96} stroke="#94a3b8" strokeWidth={0.4} strokeDasharray="2 2" />
                      <line x1={4} y1={50} x2={96} y2={50} stroke="#94a3b8" strokeWidth={0.4} strokeDasharray="2 2" />
                      <circle cx={50} cy={50} r={24} fill="none" stroke="#94a3b8" strokeWidth={0.4} strokeDasharray="2 2" />
                      {activePlateData.colonyDots.map((d, idx) => (
                        <circle
                          key={idx}
                          cx={50 + d.x * 40}
                          cy={50 + d.y * 40}
                          r={zoomLevel === 2 ? d.r * 0.85 : d.r * 0.72}
                          fill={scenario.strainId === 'atcc-6538' ? '#d97706' : '#4d7c0f'}
                          stroke="#ffffff"
                          strokeWidth={0.3}
                        />
                      ))}
                    </svg>
                  </div>
                  <div dir={isAr ? 'rtl' : 'ltr'} className="grid grid-cols-3 gap-2 text-center text-xs font-mono">
                    <div className="rounded-xl bg-slate-100 p-2">
                      <div className="text-slate-500 text-[10px]">{isAr ? 'التخفيف' : 'Dilution'}</div>
                      <div dir="ltr" className="font-extrabold text-slate-900">{activePlateData.dilutionLabel}</div>
                    </div>
                    <div className="rounded-xl bg-slate-100 p-2">
                      <div className="text-slate-500 text-[10px]">{isAr ? 'عدّ الطبق' : 'Plate Count'}</div>
                      <div dir="ltr" className="font-extrabold text-slate-900">{activePlateData.plateCountCfu} CFU</div>
                    </div>
                    <div className="rounded-xl bg-sky-50 border border-sky-200 p-2">
                      <div className="text-sky-700 text-[10px]">{isAr ? 'قيمة Log₁₀' : 'Log₁₀ Value'}</div>
                      <div dir="ltr" className="font-extrabold text-sky-900">{activePlateData.log10Value.toFixed(2)}</div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="space-y-3 text-xs sm:text-sm text-slate-700 leading-relaxed">
                  <div className="rounded-xl bg-slate-100 p-3 space-y-1.5 font-mono text-xs">
                    <div className="flex justify-between">
                      <span>{isAr ? 'شاهد الممدّد:' : 'Diluent Control:'}</span>
                      <strong dir="ltr">{scenario.neutralizerToxicity.diluentControlCfu} CFU</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>{isAr ? 'شاهد سمّية مرق D/E (NTC):' : 'D/E Neutralizer Control:'}</span>
                      <strong dir="ltr">{scenario.neutralizerToxicity.neutralizerControlCfu} CFU</strong>
                    </div>
                    <div className="flex justify-between border-t border-slate-300 pt-1.5 text-sm">
                      <span>{isAr ? 'نسبة الاسترداد:' : 'Recovery Ratio:'}</span>
                      <strong
                        dir={isAr ? 'rtl' : 'ltr'}
                        className={
                          scenario.neutralizerToxicity.valid ? 'text-emerald-700' : 'text-rose-700'
                        }
                      >
                        {isAr ? (
                          <>
                            <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                              {scenario.neutralizerToxicity.recoveryPct}%
                            </span>{' '}
                            (المطلوب{' '}
                            <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                              ≥ 50%
                            </span>
                            )
                          </>
                        ) : (
                          `${scenario.neutralizerToxicity.recoveryPct}% (Target ≥ 50%)`
                        )}
                      </strong>
                    </div>
                  </div>
                  <p>
                    {scenario.neutralizerToxicity.valid
                      ? isAr
                        ? 'مرق التعادل D/E غير سام للسلالة المختبرة (استرداد ≥ 50%)، لذا فإن أي انخفاض في طبق الاختبار يعود فعلاً للمطهّر.'
                        : 'D/E Neutralizing Broth is non-toxic to the challenge organism (≥ 50% recovery), confirming observed log reduction is valid.'
                      : isAr
                        ? 'تحذير حرج! الاسترداد أقل من 50% يعني أن محلول المعادل نفسه يقتل البكتيريا؛ لذا يصبح الاختبار غير صالح (INVALID) مهما بدا طبق الاختبار نظيفاً!'
                        : 'Critical warning! Recovery < 50% proves the neutralizer itself kills test bacteria; the entire assay is INVALID regardless of low test plate counts!'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

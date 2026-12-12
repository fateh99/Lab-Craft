import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  NEUTRALIZER_TOTAL_VOLUME_ML,
  PLATED_ALIQUOT_VOLUME_ML,
  SURFACE_INDUSTRIES,
  SURFACE_SCENARIOS,
  SurfaceHygieneState,
  SurfaceVerdictChoice,
  buildCfuChoices,
  computeCfuPerCm2,
} from '../../engine/surfaceHygieneEngine';
import { useI18n } from '../../i18n/I18nContext';

export interface SurfaceHygieneScene3Props {
  state: SurfaceHygieneState;
  onSelectCfuChoice: (cfu: number) => void;
  onSelectVerdict: (verdict: SurfaceVerdictChoice) => void;
  onSubmitVerdict: () => void;
}

/**
 * Scene 3 — Quantitative Calculation (ISO 18593 CFU/100 cm² or ATP RLU Limit Gauge)
 * and Final Production Line Release / Caution / Hold & Re-Clean (CAPA) Decision.
 * Internally scrollable (`flex-1 min-h-0 overflow-y-auto pb-8`) on mobile & desktop.
 */
export function SurfaceHygieneScene3Verdict({
  state,
  onSelectCfuChoice,
  onSelectVerdict,
  onSubmitVerdict,
}: SurfaceHygieneScene3Props) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const industry = SURFACE_INDUSTRIES[state.industryId];
  const scenario = SURFACE_SCENARIOS[state.scenarioId];

  const countedN = state.cultureCountRecorded ?? scenario.plateColonies;
  const cfuChoices = useMemo(() => buildCfuChoices(countedN), [countedN]);
  const selectedCfuPerCm2 =
    state.selectedCfuChoice !== null ? computeCfuPerCm2(state.selectedCfuChoice) : null;

  // Visual gauge position for ATP RLU readout (piecewise scale: 0..passMax -> 0..33%, passMax..cautionMax -> 33..66%, >cautionMax -> 66..96%)
  const rluValue = state.measuredRlu ?? scenario.trueRlu;
  const rluMarkerPct = useMemo(() => {
    const { passMax, cautionMax } = industry.atpLimits;
    if (rluValue <= passMax) {
      return Math.max(4, (rluValue / Math.max(1, passMax)) * 33);
    }
    if (rluValue <= cautionMax) {
      return 33 + ((rluValue - passMax) / Math.max(1, cautionMax - passMax)) * 33;
    }
    const overFrac = Math.min(1, (rluValue - cautionMax) / Math.max(50, cautionMax * 2.5));
    return 66 + overFrac * 30;
  }, [rluValue, industry.atpLimits]);

  const canSubmit =
    state.selectedVerdict !== null &&
    (state.method === 'atp' || state.selectedCfuChoice !== null);

  return (
    <div
      className="flex-1 min-h-0 overflow-y-auto pb-8 bg-slate-50"
      data-testid="surface-scene3-scroll"
    >
      <div className="max-w-3xl mx-auto px-3 sm:px-5 py-4 space-y-4">
        {/* Scenario & Surface Context Banner */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-sky-100 text-sky-900 text-xs font-extrabold">
              {industry.badge[lang]} · <span dir="ltr">{industry.alloyGrade}</span>
            </span>
            <span className="text-xs font-mono font-bold text-slate-500" dir="ltr">
              {scenario.lotCode} · 100 cm²
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
            {scenario.title[lang]}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {scenario.stationLocation[lang]}
          </p>
        </div>

        {/* BRANCH A: ATP BIOLUMINESCENCE GAUGE & LIMITS */}
        {state.method === 'atp' ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                    {isAr
                      ? 'قراءة التوهّج الحيوي الفورية (ATP Bioluminescence)'
                      : 'Instant ATP Bioluminescence Readout'}
                  </h3>
                  <p className="text-xs text-slate-500" dir="ltr">
                    {industry.standardRef}
                  </p>
                </div>
              </div>
              <div
                className="px-4 py-2 rounded-xl bg-slate-900 text-emerald-400 font-mono font-black text-xl sm:text-2xl shadow-inner"
                dir="ltr"
                data-testid="scene3-rlu-readout"
              >
                {rluValue} RLU
              </div>
            </div>

            {/* Visual PASS / CAUTION / FAIL Industry Gauge Bar (Strictly LTR to match pin & scale) */}
            <div className="pt-5 pb-1">
              <div
                dir="ltr"
                className="relative h-5 rounded-full overflow-hidden flex border border-slate-300 shadow-inner"
              >
                <div className="w-1/3 bg-emerald-500" />
                <div className="w-1/3 bg-amber-400" />
                <div className="w-1/3 bg-rose-500" />
              </div>
              {/* Marker Pin */}
              <div className="relative h-5 -mt-6 pointer-events-none" dir="ltr">
                <div
                  className="absolute top-0 -translate-x-1/2 flex flex-col items-center"
                  style={{ left: `${rluMarkerPct}%` }}
                >
                  <div className="w-3.5 h-3.5 rounded-full bg-slate-900 border-2 border-white shadow-md" />
                </div>
              </div>

              <div
                className="grid grid-cols-3 text-center text-[11px] sm:text-xs font-extrabold mt-2 gap-1"
                dir="ltr"
              >
                <div className="text-emerald-700 bg-emerald-50 rounded-lg py-1 border border-emerald-200">
                  PASS ≤ {industry.atpLimits.passMax} RLU
                </div>
                <div className="text-amber-800 bg-amber-50 rounded-lg py-1 border border-amber-200">
                  CAUTION {industry.atpLimits.passMax + 1}–{industry.atpLimits.cautionMax} RLU
                </div>
                <div className="text-rose-700 bg-rose-50 rounded-lg py-1 border border-rose-200">
                  FAIL &gt; {industry.atpLimits.cautionMax} RLU
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 text-xs text-sky-900 leading-relaxed">
              {isAr
                ? 'ملاحظة علمية: يقيس اختبار ATP كلاً من الخلايا الميكروبية الحية وبقايا المنتج العضوية معاً خلال 15 ثانية قبل تشغيل الخط، ما يمنع انطلاق الإنتاج على أسطح غير نظيفة.'
                : 'QC Note: Rapid ATP bioluminescence detects both viable microbial cells and organic product residues within 15 seconds prior to line startup, preventing production on soiled surfaces.'}
            </div>
          </div>
        ) : (
          /* BRANCH B: ISO 18593 MICROBIOLOGICAL CULTURE EQUATIONS & CFU SELECTION */
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-teal-100 text-teal-800 flex items-center justify-center shrink-0">
                  <Calculator className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                    {isAr
                      ? 'حساب الحمل الميكروبي السطحي وفق ISO 18593'
                      : 'ISO 18593 Surface Bioburden Calculation'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {isAr
                      ? `العدّ المسجّل على طبق ${industry.agarMedium}: N = ${countedN} مستعمرة`
                      : `Recorded ${industry.agarMedium} Plate Count: N = ${countedN} CFU`}
                  </p>
                </div>
              </div>
              <span
                className="px-3 py-1 rounded-lg bg-slate-900 text-teal-300 font-mono text-sm font-black"
                dir="ltr"
              >
                N = {countedN} CFU
              </span>
            </div>

            {/* Official ISO 18593 Formula Box */}
            <div className="rounded-xl bg-slate-900 text-slate-100 p-3.5 space-y-1.5 font-mono text-xs sm:text-sm" dir="ltr">
              <div className="text-sky-300 font-bold">
                CFU / 100 cm² = CFU_plate × ({NEUTRALIZER_TOTAL_VOLUME_ML} mL / {PLATED_ALIQUOT_VOLUME_ML} mL)
              </div>
              <div className="text-emerald-300 font-bold">
                CFU / cm² = (CFU / 100 cm²) ÷ 100
              </div>
              <div className="text-slate-400 text-[11px] pt-1 border-t border-slate-700">
                {industry.badge.en}: PASS {industry.cultureLimits.passRuleDisplay} | CAUTION{' '}
                {industry.cultureLimits.cautionRuleDisplay} | FAIL{' '}
                {industry.cultureLimits.failRuleDisplay} CFU / 100 cm²
              </div>
            </div>

            {/* Select Calculated CFU / 100 cm² */}
            <div>
              <p className="text-xs sm:text-sm font-extrabold text-slate-800 mb-2">
                {isAr
                  ? '١. اختر النتيجة المحسوبة الصحيحة بوحدة (CFU / 100 cm²):'
                  : '1. Select the exact calculated surface count (CFU / 100 cm²):'}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {cfuChoices.map((val) => {
                  const active = state.selectedCfuChoice === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onSelectCfuChoice(val)}
                      data-testid={`cfu-choice-${val}`}
                      className={`p-3 rounded-xl border-2 text-center transition-all cursor-pointer ${
                        active
                          ? 'bg-sky-50 border-sky-600 text-sky-950 shadow-sm'
                          : 'bg-white border-slate-200 hover:border-sky-300 text-slate-800'
                      }`}
                    >
                      <div className="text-base sm:text-lg font-black font-mono" dir="ltr">
                        {val}
                      </div>
                      <div className="text-[11px] font-bold text-slate-500" dir="ltr">
                        CFU / 100 cm²
                      </div>
                    </button>
                  );
                })}
              </div>
              {selectedCfuPerCm2 !== null && (
                <div
                  className="mt-2 text-xs font-bold text-teal-800 bg-teal-50 border border-teal-200 rounded-lg px-3 py-1.5 inline-block"
                  dir="ltr"
                >
                  ⇒ {selectedCfuPerCm2} CFU / cm²
                </div>
              )}
            </div>
          </div>
        )}

        {/* FINAL PRODUCTION LINE QC DECISION (CAPA) */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-sky-700 shrink-0" />
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
              {isAr
                ? 'قرار مراقبة الجودة لخط الإنتاج (Line Release / CAPA)'
                : 'Final Production Line QC Decision (CAPA)'}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {/* PASS — Release Line */}
            <button
              type="button"
              onClick={() => onSelectVerdict('pass')}
              data-testid="verdict-btn-pass"
              className={`p-3.5 rounded-xl border-2 text-start transition-all cursor-pointer flex flex-col gap-1 ${
                state.selectedVerdict === 'pass'
                  ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-200'
                  : 'bg-white border-slate-200 hover:border-emerald-400'
              }`}
            >
              <div className="flex items-center gap-2 text-emerald-700 font-extrabold text-sm">
                <ShieldCheck className="w-5 h-5 shrink-0" />
                <span>{isAr ? 'إفراج عن الخط (PASS)' : 'Release Line (PASS)'}</span>
              </div>
              <p className="text-xs text-slate-600 leading-snug">
                {isAr
                  ? 'السطح مطابق للمواصفات — السماح ببدء التشغيل فوراً.'
                  : 'Surface meets limits — clear production line for startup.'}
              </p>
            </button>

            {/* CAUTION — Re-Test */}
            <button
              type="button"
              onClick={() => onSelectVerdict('caution')}
              data-testid="verdict-btn-caution"
              className={`p-3.5 rounded-xl border-2 text-start transition-all cursor-pointer flex flex-col gap-1 ${
                state.selectedVerdict === 'caution'
                  ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-200'
                  : 'bg-white border-slate-200 hover:border-amber-400'
              }`}
            >
              <div className="flex items-center gap-2 text-amber-700 font-extrabold text-sm">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <span>{isAr ? 'تحذير — إعادة فحص' : 'Caution — Re-Test'}</span>
              </div>
              <p className="text-xs text-slate-600 leading-snug">
                {isAr
                  ? 'قراءة حدّية ضمن مستوى التنبيه — تطهير موضعي وإعادة المسح.'
                  : 'Borderline alert band — spot sanitize, monitor, and re-swab.'}
              </p>
            </button>

            {/* FAIL — Hold & Re-Clean (CIP) */}
            <button
              type="button"
              onClick={() => onSelectVerdict('fail')}
              data-testid="verdict-btn-fail"
              className={`p-3.5 rounded-xl border-2 text-start transition-all cursor-pointer flex flex-col gap-1 ${
                state.selectedVerdict === 'fail'
                  ? 'bg-rose-50 border-rose-600 ring-2 ring-rose-200'
                  : 'bg-white border-slate-200 hover:border-rose-400'
              }`}
            >
              <div className="flex items-center gap-2 text-rose-700 font-extrabold text-sm">
                <ShieldAlert className="w-5 h-5 shrink-0" />
                <span>{isAr ? 'إيقاف الخط وإعادة CIP' : 'Hold & Re-Clean (FAIL)'}</span>
              </div>
              <p className="text-xs text-slate-600 leading-snug">
                {isAr
                  ? 'تلوث أو غشاء حيوي — حجز الخط وإعادة التنظيف والتعقيم بالكامل.'
                  : 'Action limit exceeded — hold line & run full CIP re-cleaning.'}
              </p>
            </button>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              disabled={!canSubmit}
              onClick={onSubmitVerdict}
              data-testid="surface-submit-verdict-btn"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 disabled:text-slate-500 text-white text-sm font-extrabold shadow-sm transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {isAr ? 'اعتماد تقرير النظافة وقرار CAPA' : 'Submit Hygiene Report & CAPA'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

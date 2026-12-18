import React, { useState } from 'react';
import {
  Award,
  Calculator,
  CheckCircle2,
  Eye,
  ShieldAlert,
  ShieldCheck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  COSMETIC_CATEGORIES,
  COSM_PLATE_META,
  COSM_PLATE_ORDER,
  CosmEnumScenarioData,
  CosmEnumVerdictId,
  CosmPlateId,
} from '../../engine/cosmeticsEnumEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import { CosmColonySvg, CosmEnumSvgDefs } from './CosmeticsEnumVisuals';

interface CosmeticsEnumScene3Props {
  scenario: CosmEnumScenarioData;
  selectedTamc: number | null;
  selectedTymc: number | null;
  selectedVerdict: CosmEnumVerdictId | null;
  onSelectTamc: (val: number) => void;
  onSelectTymc: (val: number) => void;
  onSelectVerdict: (verdict: CosmEnumVerdictId) => void;
  onSubmitReport: () => void;
}

export function CosmeticsEnumScene3Verdict({
  scenario,
  selectedTamc,
  selectedTymc,
  selectedVerdict,
  onSelectTamc,
  onSelectTymc,
  onSelectVerdict,
  onSubmitReport,
}: CosmeticsEnumScene3Props) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const category = COSMETIC_CATEGORIES[scenario.categoryId];

  const [inspectedPlate, setInspectedPlate] = useState<CosmPlateId | null>(null);
  const [zoomLevel, setZoomLevel] = useState<1 | 2>(1);
  const [markedIds, setMarkedIds] = useState<Record<string, boolean>>({});

  const toggleColony = (id: string) => {
    labAudio.playSoftPop();
    setMarkedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const canSubmit = selectedTamc !== null && selectedTymc !== null && selectedVerdict !== null;

  const markedSet = new Set(Object.keys(markedIds).filter((k) => markedIds[k]));
  const computedTotal =
    selectedTamc !== null && selectedTymc !== null ? selectedTamc + selectedTymc : null;

  return (
    <div
      data-testid="cosmetics-enum-scene3"
      data-tour="cosmetics-enum-scene3-verdict"
      className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-4 pb-10 bg-slate-50"
    >
      <div className="max-w-5xl mx-auto space-y-4">
        {/* Top Batch & ISO 17516 Limit Banner */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="text-xs font-black text-teal-700 flex items-center gap-1.5">
              <Award className="w-4 h-4 shrink-0" />
              <span dir="ltr">
                ISO 21149 · ISO 16212 · {category.code} · {scenario.batchCode}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              {isAr
                ? 'انقر على أي من الأطباق الأربعة المحضونة لفتح عدّاد المستعمرات المظلم المكبّر (1x / 2x)، ثم احسب TAMC و TYMC وأصدر قرار الإفراج وفق حدود ISO 17516.'
                : 'Tap any of the 4 incubated plates to inspect colonies in the Dark-Field Counter (1x / 2x), calculate TAMC & TYMC, and issue the ISO 17516 release verdict.'}
            </p>
          </div>
          <div
            className="px-3 py-2 rounded-xl bg-slate-900 text-teal-300 font-mono text-xs font-black shrink-0"
            dir="ltr"
          >
            ISO 17516 Limit: {category.limitFormulaLabel}
          </div>
        </div>

        {/* 4 Incubated Plate Cards (Dark-Field Previews) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {COSM_PLATE_ORDER.map((plateId) => {
            const meta = COSM_PLATE_META[plateId];
            const res = scenario.plates[plateId];
            const isTsa = meta.medium === 'tsa';
            const userMarkedCount = res.colonies.filter((c) => markedIds[c.id]).length;

            return (
              <button
                key={plateId}
                type="button"
                onClick={() => {
                  labAudio.playClick();
                  setZoomLevel(1);
                  setInspectedPlate(plateId);
                }}
                data-testid={`cosm-plate-card-${plateId}`}
                className={`text-start bg-white rounded-2xl border-2 p-3 transition cursor-pointer flex flex-col gap-2 hover:shadow-sm ${
                  res.tntc
                    ? 'border-rose-300 hover:border-rose-500'
                    : res.usedForCalculation
                      ? 'border-teal-300 hover:border-teal-500'
                      : 'border-slate-200 hover:border-sky-400'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-black text-slate-900 font-mono" dir="ltr">
                    {meta.shortLabel}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-sky-700">
                    <Eye className="w-3 h-3" />
                    <span>{isAr ? 'تكبير' : 'Zoom'}</span>
                  </span>
                </div>

                {/* Dark-field miniature dish preview */}
                <div className="w-full aspect-square max-w-[126px] mx-auto">
                  <svg viewBox="0 0 120 120" direction="ltr" className="w-full h-full">
                    <CosmEnumSvgDefs />
                    <circle cx="60" cy="60" r="55" fill="#0F172A" stroke="#475569" strokeWidth="2.5" />
                    <circle
                      cx="60"
                      cy="60"
                      r="47"
                      fill={isTsa ? '#F59E0B' : '#FACC15'}
                      fillOpacity="0.16"
                      stroke="#64748B"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                    <g transform="translate(60, 60)">
                      <CosmColonySvg
                        colonies={res.colonies}
                        dishRadius={44}
                        markedIds={markedSet}
                      />
                    </g>
                  </svg>
                </div>

                <div className="space-y-0.5 border-t border-slate-100 pt-2">
                  <div className="flex items-center justify-between text-xs font-mono font-black" dir="ltr">
                    <span className={res.tntc ? 'text-rose-700' : 'text-slate-900'}>
                      {res.tntc ? 'TNTC' : `${res.count} CFU`}
                    </span>
                    <span className="text-[10px] font-bold text-slate-500">
                      {meta.targetTempLabel}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 font-semibold" dir="ltr">
                    {meta.standardCode} · {meta.countableRange}
                  </div>
                  {res.colonies.length > 0 && !res.tntc && (
                    <div className="text-[10px] font-bold text-teal-700">
                      {isAr
                        ? `تم عدّها: ${userMarkedCount}/${res.count}`
                        : `Marked: ${userMarkedCount}/${res.count}`}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Official ISO Formula & Interactive Enumeration Decision Panel */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
          {/* Formula strip */}
          <div className="rounded-xl bg-slate-900 text-white p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 text-teal-300 text-xs font-black">
              <Calculator className="w-4 h-4 shrink-0" />
              <span>
                {isAr
                  ? 'معادلات ISO 21149 / ISO 16212 وجمع ISO 17516'
                  : 'ISO 21149 / ISO 16212 Formula & ISO 17516 Summation'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono text-slate-200" dir="ltr">
              <div>N (CFU/g) = C / (V × d) · V = 1.0 mL (d = 0.1 or 0.01)</div>
              <div>Total Aerobic Microorganisms = TAMC + TYMC</div>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              {isAr
                ? 'إذا كان الطبق 10⁻¹ مزدحماً (TNTC) اعتمد طبق 10⁻² (المضاعف × 100). وعند 0 مستعمرة في 10⁻¹ تكون النتيجة < 10 CFU/g.'
                : 'If 10⁻¹ is TNTC, calculate from the countable 10⁻² plate (× 100). If 0 colonies appear on 10⁻¹, report < 10 CFU/g.'}
            </p>
          </div>

          {/* Step 1: Select TAMC (ISO 21149) */}
          <div className="space-y-2">
            <h2 className="text-xs sm:text-sm font-black text-slate-900">
              {isAr
                ? '١. احسب واختر تعداد الجراثيم الهوائية المحبة للحرارة المتوسطة — TAMC (ISO 21149, TSA 32.5 °C):'
                : '1. Calculate & Select Total Aerobic Mesophilic Bacteria — TAMC (ISO 21149, TSA 32.5 °C):'}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {scenario.tamcOptions.map((opt) => {
                const active = selectedTamc === opt.numericValue;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      labAudio.playClick();
                      onSelectTamc(opt.numericValue);
                    }}
                    data-testid={`cosm-tamc-opt-${opt.id}`}
                    className={`py-2.5 px-3 rounded-xl border-2 font-mono text-xs sm:text-sm font-black cursor-pointer transition ${
                      active
                        ? 'bg-amber-600 text-white border-amber-700 shadow-xs'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-amber-400'
                    }`}
                    dir="ltr"
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Select TYMC (ISO 16212) */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <h2 className="text-xs sm:text-sm font-black text-slate-900">
              {isAr
                ? '٢. احسب واختر تعداد الخمائر والأعفان — TYMC (ISO 16212, SDA + Chloramphenicol 25 °C):'
                : '2. Calculate & Select Yeast & Mold Count — TYMC (ISO 16212, SDA + Chloramphenicol 25 °C):'}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {scenario.tymcOptions.map((opt) => {
                const active = selectedTymc === opt.numericValue;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      labAudio.playClick();
                      onSelectTymc(opt.numericValue);
                    }}
                    data-testid={`cosm-tymc-opt-${opt.id}`}
                    className={`py-2.5 px-3 rounded-xl border-2 font-mono text-xs sm:text-sm font-black cursor-pointer transition ${
                      active
                        ? 'bg-teal-600 text-white border-teal-700 shadow-xs'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-teal-400'
                    }`}
                    dir="ltr"
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Total Preview when both selected */}
          {computedTotal !== null && (
            <div className="rounded-xl bg-sky-50 border border-sky-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-sky-950">
                {isAr
                  ? 'مجموع الكائنات الدقيقة المحسوب لديك (TAMC + TYMC):'
                  : 'Your Calculated Total (TAMC + TYMC):'}
              </span>
              <span className="font-mono font-black text-sky-900" dir="ltr">
                {computedTotal.toLocaleString('en-US')} CFU/g vs. {category.limitFormulaLabel}
              </span>
            </div>
          )}

          {/* Step 3: ISO 17516 Batch Release Decision */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2 text-slate-900 font-black text-xs sm:text-sm">
              <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0" />
              <h2>
                {isAr
                  ? `٣. قرار الإفراج عن الدفعة وفق ISO 17516 (${category.shortTag.ar}):`
                  : `3. Official ISO 17516 Batch Release Verdict (${category.shortTag.en}):`}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  labAudio.playClick();
                  onSelectVerdict('pass');
                }}
                data-testid="cosm-verdict-pass"
                className={`text-start p-3.5 rounded-2xl border-2 cursor-pointer transition space-y-1 ${
                  selectedVerdict === 'pass'
                    ? 'bg-emerald-50 border-emerald-600 shadow-sm'
                    : 'bg-white border-slate-200 hover:border-emerald-300'
                }`}
              >
                <div className="flex items-center gap-2 text-emerald-700 font-black text-xs sm:text-sm">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {isAr
                      ? 'مطابق لحدود ISO 17516 — الإفراج عن الدفعة (PASS)'
                      : 'Compliant with ISO 17516 — Release Batch (PASS)'}
                  </span>
                </div>
                <p className="text-[11.5px] text-slate-600 leading-relaxed">
                  {isAr
                    ? `المجموع ضمن الحد (${category.limitFormulaLabel}) — مطابقة للعدّ الكمي (بشرط غياب الممرضات الأربع في 1 g).`
                    : `Total count is within ${category.limitFormulaLabel} — passes quantitative limit (pending absence of 4 specified pathogens in 1 g).`}
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  labAudio.playClick();
                  onSelectVerdict('fail');
                }}
                data-testid="cosm-verdict-fail"
                className={`text-start p-3.5 rounded-2xl border-2 cursor-pointer transition space-y-1 ${
                  selectedVerdict === 'fail'
                    ? 'bg-rose-50 border-rose-600 shadow-sm'
                    : 'bg-white border-slate-200 hover:border-rose-300'
                }`}
              >
                <div className="flex items-center gap-2 text-rose-700 font-black text-xs sm:text-sm">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>
                    {isAr
                      ? 'غير مطابق لحدود ISO 17516 — رفض الدفعة (FAIL)'
                      : 'Exceeds ISO 17516 Limit — Reject Batch (FAIL)'}
                  </span>
                </div>
                <p className="text-[11.5px] text-slate-600 leading-relaxed">
                  {isAr
                    ? `المجموع يتجاوز الحد المسموح (${category.limitFormulaLabel}) — حجز الدفعة وفتح تحقيق جودة.`
                    : `Total count breaches ${category.limitFormulaLabel} — quarantine batch and launch microbial OOS investigation.`}
                </p>
              </button>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <span className="text-xs text-slate-500 font-semibold">
                {isAr
                  ? 'أكمل اختيار TAMC و TYMC وقرار ISO 17516 لاعتماد شهادة التحليل.'
                  : 'Select TAMC, TYMC, and your ISO 17516 verdict to submit the CoA.'}
              </span>
              <button
                type="button"
                disabled={!canSubmit}
                onClick={onSubmitReport}
                data-testid="cosm-submit-verdict-btn"
                className={`px-5 py-2.5 rounded-xl font-black text-sm transition ${
                  canSubmit
                    ? 'bg-teal-600 hover:bg-teal-700 text-white shadow-sm cursor-pointer'
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                {isAr ? 'اعتماد شهادة التحليل (ISO 17516)' : 'Submit ISO 17516 QC Report'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ================= FULL-SCREEN MAGNIFIED DARK-FIELD COLONY COUNTER MODAL ================= */}
      {inspectedPlate && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          onClick={() => setInspectedPlate(null)}
        >
          <div
            data-testid="cosm-colony-counter-modal"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-slate-900 text-white rounded-2xl border border-slate-700 shadow-2xl overflow-hidden flex flex-col"
          >
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-black text-white font-mono" dir="ltr">
                  {COSM_PLATE_META[inspectedPlate].shortLabel} · {COSM_PLATE_META[inspectedPlate].standardCode}
                </h3>
                <p className="text-[11px] text-teal-300 font-mono" dir="ltr">
                  Dark-Field Counter · {COSM_PLATE_META[inspectedPlate].targetTempLabel} · Countable:{' '}
                  {COSM_PLATE_META[inspectedPlate].countableRange}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    labAudio.playClick();
                    setZoomLevel((z) => (z === 1 ? 2 : 1));
                  }}
                  data-testid="cosm-zoom-toggle"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-black text-sky-300 cursor-pointer"
                >
                  {zoomLevel === 1 ? <ZoomIn className="w-3.5 h-3.5" /> : <ZoomOut className="w-3.5 h-3.5" />}
                  <span dir="ltr">{zoomLevel}x</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInspectedPlate(null)}
                  data-testid="cosm-counter-close"
                  aria-label={isAr ? 'إغلاق' : 'Close'}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 flex flex-col items-center gap-3">
              <div className="w-full max-w-[340px] aspect-square overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 flex items-center justify-center">
                <svg
                  viewBox={zoomLevel === 2 ? '55 55 150 150' : '0 0 260 260'}
                  direction="ltr"
                  className="w-full h-full transition-all duration-200"
                >
                  <CosmEnumSvgDefs />
                  <circle cx="130" cy="130" r="118" fill="#0F172A" stroke="#64748B" strokeWidth="3" />
                  {/* Dark-field counting grid */}
                  <line x1="20" y1="130" x2="240" y2="130" stroke="#334155" strokeWidth="1" strokeDasharray="4 4" />
                  <line x1="130" y1="20" x2="130" y2="240" stroke="#334155" strokeWidth="1" strokeDasharray="4 4" />
                  <circle
                    cx="130"
                    cy="130"
                    r="104"
                    fill={inspectedPlate.startsWith('tsa') ? '#F59E0B' : '#FACC15'}
                    fillOpacity="0.14"
                    stroke="#94A3B8"
                    strokeWidth="1.2"
                  />

                  {scenario.plates[inspectedPlate].colonies.length === 0 ? (
                    <text
                      x="130"
                      y="134"
                      textAnchor="middle"
                      fontSize="14"
                      fontWeight="900"
                      fill="#34D399"
                      direction={isAr ? 'rtl' : 'ltr'}
                      unicodeBidi="embed"
                    >
                      {isAr ? '0 CFU — لا يوجد نمو' : '0 CFU — NO GROWTH'}
                    </text>
                  ) : (
                    <g transform="translate(130, 130)">
                      <CosmColonySvg
                        colonies={scenario.plates[inspectedPlate].colonies}
                        dishRadius={98}
                        markedIds={markedSet}
                        onToggleColony={toggleColony}
                        interactive={!scenario.plates[inspectedPlate].tntc}
                      />
                    </g>
                  )}
                </svg>
              </div>

              <div className="w-full flex items-center justify-between bg-slate-800/80 rounded-xl px-3.5 py-2.5 text-xs gap-2">
                <span className="text-slate-300 font-semibold">
                  {scenario.plates[inspectedPlate].tntc
                    ? isAr
                      ? 'مستعمرات مزدحمة غير قابلة للعدّ (TNTC) — استخدم التخفيف الأعلى 10⁻².'
                      : 'Too Numerous To Count (TNTC) — use the higher 10⁻² dilution plate.'
                    : scenario.plates[inspectedPlate].count === 0
                      ? isAr
                        ? 'طبق نظيف تماماً (0 CFU).'
                        : 'Completely clear agar plate (0 CFU).'
                      : isAr
                        ? 'انقر على المستعمرات لوسمها وعدّها:'
                        : 'Tap colonies to mark & count:'}
                </span>
                <span className="font-mono font-black text-emerald-400 shrink-0" dir="ltr">
                  {scenario.plates[inspectedPlate].tntc
                    ? 'TNTC'
                    : `${scenario.plates[inspectedPlate].colonies.filter((c) => markedIds[c.id]).length} / ${scenario.plates[inspectedPlate].count} CFU`}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

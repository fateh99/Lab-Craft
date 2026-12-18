import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Eye,
  Microscope,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CLEANROOM_ZONES,
  EmSamplingPointId,
  EmScenarioInstance,
  EmVerdictId,
  SAMPLING_POINT_META,
  SAMPLING_POINT_ORDER,
} from '../../engine/cleanroomEmEngine';
import { useI18n } from '../../i18n/I18nContext';
import { CleanroomSvgDefs, EmColonySvg } from './CleanroomLabVisuals';

interface CleanroomScene3Props {
  scenario: EmScenarioInstance;
  selectedBreachedPoints: EmSamplingPointId[];
  selectedAllCompliant: boolean;
  selectedVerdict: EmVerdictId | null;
  onToggleBreachedPoint: (point: EmSamplingPointId) => void;
  onSelectAllCompliant: () => void;
  onSelectVerdict: (verdict: EmVerdictId) => void;
  onSubmitReport: () => void;
}

export function CleanroomScene3Verdict({
  scenario,
  selectedBreachedPoints,
  selectedAllCompliant,
  selectedVerdict,
  onToggleBreachedPoint,
  onSelectAllCompliant,
  onSelectVerdict,
  onSubmitReport,
}: CleanroomScene3Props) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const zone = CLEANROOM_ZONES[scenario.zoneId];

  const [inspectedPoint, setInspectedPoint] = useState<EmSamplingPointId | null>(null);
  const [zoomLevel, setZoomLevel] = useState<1 | 2>(1);
  const [countedIds, setCountedIds] = useState<Record<string, boolean>>({});

  const toggleColonyCount = (colonyId: string) => {
    setCountedIds((prev) => ({ ...prev, [colonyId]: !prev[colonyId] }));
  };

  const hasPointDecision = selectedAllCompliant || selectedBreachedPoints.length > 0;
  const canSubmit = hasPointDecision && selectedVerdict !== null;

  const crrBreached = scenario.crrPercent >= zone.usp1116CrrLimitPct;

  return (
    <div
      data-testid="cleanroom-scene3-container"
      data-tour="cleanroom-scene3-verdict"
      className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-4 pb-10 bg-slate-50"
    >
      <div className="max-w-5xl mx-auto space-y-4">
        {/* Header Summary Strip */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="text-xs font-black text-teal-700 flex items-center gap-1.5">
              <Award className="w-4 h-4" />
              <span>USP &lt;1116&gt; · EU GMP Annex 1 · {zone.shortCode}</span>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              {isAr
                ? 'انقر على أي من الأطباق الأربعة المحضونة لفتح عدّاد المستعمرات المظلم المكبّر (1x / 2x) وفحص المورفولوجيا قبل إصدار قرار CAPA.'
                : 'Tap any of the 4 incubated plates to open the Magnified Dark-Field Colony Counter (1x / 2x) and inspect colony morphology before issuing CAPA.'}
            </p>
          </div>
          <div className="px-3 py-2 rounded-xl bg-slate-900 text-sky-300 font-mono text-xs font-bold shrink-0" dir="ltr">
            ΔP +{zone.differentialPressurePa} Pa · CRR Spec {zone.usp1116CrrLimitPct === 1 ? '< 1%' : '< 5%'}
          </div>
        </div>

        {/* 4 Incubated Plate Cards — Tap to Open Full-Screen Magnified Dark-Field Counter */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {SAMPLING_POINT_ORDER.map((pt) => {
            const meta = SAMPLING_POINT_META[pt];
            const count = scenario.counts[pt];
            const colonies = scenario.colonies[pt];
            const actionLimit = zone.annex1ActionLimits[pt];
            const alertLimit = zone.annex1AlertLimits[pt];
            const isAction = count > actionLimit;
            const isAlert = !isAction && scenario.zoneId === 'grade-b' && count > alertLimit;
            const userTappedCount = colonies.filter((c) => countedIds[c.id]).length;

            return (
              <button
                key={pt}
                type="button"
                onClick={() => {
                  setZoomLevel(1);
                  setInspectedPoint(pt);
                }}
                data-testid={`cleanroom-plate-card-${pt}`}
                className={`text-start bg-white rounded-2xl border-2 p-3 transition cursor-pointer flex flex-col gap-2 hover:shadow-sm ${
                  isAction
                    ? 'border-rose-300 hover:border-rose-500'
                    : isAlert
                      ? 'border-amber-300 hover:border-amber-500'
                      : 'border-slate-200 hover:border-sky-400'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-black text-slate-900 truncate" dir="ltr">
                    {meta.shortCode}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-sky-700">
                    <Eye className="w-3 h-3" />
                    <span>{isAr ? 'تكبير' : 'Zoom'}</span>
                  </span>
                </div>

                {/* Miniature Dark-Field Plate Preview */}
                <div className="w-full aspect-square max-w-[128px] mx-auto">
                  <svg viewBox="0 0 120 120" direction="ltr" className="w-full h-full">
                    <CleanroomSvgDefs />
                    <circle cx="60" cy="60" r="54" fill="url(#cr-darkfield-bg)" stroke="#475569" strokeWidth="2.5" />
                    <circle cx="60" cy="60" r="46" fill="#FDE68A" fillOpacity="0.16" stroke="#94A3B8" strokeWidth="1" strokeDasharray="3 3" />
                    {colonies.map((col) => (
                      <EmColonySvg
                        key={col.id}
                        colony={col}
                        cx={60 + col.nx * 44}
                        cy={60 + col.ny * 44}
                        scale={0.78}
                        counted={Boolean(countedIds[col.id])}
                      />
                    ))}
                  </svg>
                </div>

                <div className="space-y-0.5 border-t border-slate-100 pt-2">
                  <div className="flex items-center justify-between text-xs font-mono font-black" dir="ltr">
                    <span className="text-slate-900">
                      {count} {meta.unit}
                    </span>
                    <span
                      className={
                        isAction
                          ? 'text-rose-700'
                          : isAlert
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                      }
                    >
                      {isAction ? 'ACTION' : isAlert ? 'ALERT' : 'OK'}
                    </span>
                  </div>
                  <div className="text-[10.5px] text-slate-500 font-semibold" dir="ltr">
                    Limit: {zone.annex1LimitLabels[pt]}
                  </div>
                  {colonies.length > 0 && (
                    <div className="text-[10px] font-bold text-teal-700">
                      {isAr
                        ? `تم عدّها: ${userTappedCount}/${colonies.length}`
                        : `Marked: ${userTappedCount}/${colonies.length}`}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Monthly Trend & USP <1116> CRR Card + Annex 1 Comparison Table */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* USP <1116> Monthly CRR Card */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
            <div className="flex items-center gap-2 text-slate-900 font-black text-sm">
              <TrendingUp className="w-4 h-4 text-sky-600" />
              <h2>
                {isAr
                  ? 'معدل الاسترداد الشهري — USP <1116> CRR%'
                  : 'Monthly Trend — USP <1116> CRR%'}
              </h2>
            </div>

            <div className="p-3 rounded-xl bg-slate-900 text-white space-y-2" dir="ltr">
              <div className="text-[11px] font-mono text-sky-300">
                CRR (%) = (Positive Samples ≥ 1 CFU ÷ Total Samples) × 100
              </div>
              <div className="flex items-baseline justify-between gap-2 pt-1">
                <div className="font-mono text-xs text-slate-300">
                  ({scenario.monthlyPositiveSamples} ÷ {scenario.monthlyTotalSamples}) × 100 =
                </div>
                <div
                  className={`text-xl font-mono font-black ${
                    crrBreached ? 'text-rose-400' : 'text-emerald-400'
                  }`}
                >
                  {scenario.crrPercent.toFixed(2)}%
                </div>
              </div>
              <div className="text-[11px] font-bold text-slate-300 border-t border-slate-700 pt-1.5 flex justify-between">
                <span>USP &lt;1116&gt; {zone.isoClass} Spec:</span>
                <span className={crrBreached ? 'text-rose-300' : 'text-emerald-300'}>
                  &lt; {zone.usp1116CrrLimitPct}% ({crrBreached ? 'EXCEEDED' : 'IN CONTROL'})
                </span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-slate-800 space-y-1">
              <div className="font-black text-sky-900 flex items-center gap-1.5">
                <Microscope className="w-3.5 h-3.5" />
                <span>{isAr ? 'ملاحظة التعريف الميكروبي (Flora ID):' : 'Microbial Flora Identification:'}</span>
              </div>
              <p className="leading-relaxed">{scenario.identifiedFlora[lang]}</p>
            </div>
          </div>

          {/* Side-by-Side EU GMP Annex 1 Table */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
            <h2 className="text-sm font-black text-slate-900">
              {isAr
                ? `مقارنة القياسات مع حدود EU GMP Annex 1 (${zone.shortCode})`
                : `Measured Counts vs. EU GMP Annex 1 Limits (${zone.shortCode})`}
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white">
                    <th className="py-2 px-2.5 text-start font-bold">
                      {isAr ? 'نقطة الفحص' : 'Sampling Point'}
                    </th>
                    <th className="py-2 px-2 text-center font-bold">
                      {isAr ? 'النتيجة' : 'Measured'}
                    </th>
                    <th className="py-2 px-2 text-center font-bold">
                      {isAr ? 'حد التنبيه' : 'Alert'}
                    </th>
                    <th className="py-2 px-2 text-center font-bold">
                      {isAr ? 'حد العمل (Annex 1)' : 'Action Limit'}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {SAMPLING_POINT_ORDER.map((pt) => {
                    const meta = SAMPLING_POINT_META[pt];
                    const val = scenario.counts[pt];
                    const act = zone.annex1ActionLimits[pt];
                    const alt = zone.annex1AlertLimits[pt];
                    const isAct = val > act;
                    const isAlt = !isAct && scenario.zoneId === 'grade-b' && val > alt;
                    return (
                      <tr key={pt} className="border-b border-slate-100">
                        <td className="py-2 px-2.5 font-extrabold text-slate-900">
                          {meta.label[lang]}
                        </td>
                        <td
                          className={`py-2 px-2 text-center font-mono font-black ${
                            isAct
                              ? 'text-rose-700 bg-rose-50'
                              : isAlt
                                ? 'text-amber-700 bg-amber-50'
                                : 'text-emerald-700'
                          }`}
                          dir="ltr"
                        >
                          {val} {meta.unit}
                        </td>
                        <td className="py-2 px-2 text-center font-mono text-slate-600" dir="ltr">
                          {scenario.zoneId === 'grade-a' ? 'N/A' : `> ${alt}`}
                        </td>
                        <td className="py-2 px-2 text-center font-mono font-bold text-slate-800" dir="ltr">
                          {zone.annex1LimitLabels[pt]}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Interactive QA Decision & CAPA Section */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-4">
          {/* Step 1: Identify Breaching / Flagged Sampling Point(s) */}
          <div className="space-y-2.5">
            <h2 className="text-sm font-black text-slate-900">
              {isAr
                ? '١. حدّد نقطة (أو نقاط) العينة التي تجاوزت الحد (أو اختر جميع النقاط مطابقة):'
                : '1. Identify which Sampling Point(s) exceeded limits (or select All Points Within Limits):'}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {SAMPLING_POINT_ORDER.map((pt) => {
                const active = !selectedAllCompliant && selectedBreachedPoints.includes(pt);
                return (
                  <button
                    key={pt}
                    type="button"
                    onClick={() => onToggleBreachedPoint(pt)}
                    data-testid={`cleanroom-breach-opt-${pt}`}
                    className={`py-2.5 px-3 rounded-xl border-2 text-xs font-extrabold cursor-pointer transition ${
                      active
                        ? 'bg-rose-600 text-white border-rose-700 shadow-xs'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-rose-300'
                    }`}
                  >
                    <span dir="ltr">{SAMPLING_POINT_META[pt].shortCode}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={onSelectAllCompliant}
                data-testid="cleanroom-breach-opt-none"
                className={`col-span-2 sm:col-span-1 py-2.5 px-3 rounded-xl border-2 text-xs font-extrabold cursor-pointer transition ${
                  selectedAllCompliant
                    ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                    : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-emerald-300'
                }`}
              >
                {isAr ? 'جميع النقاط مطابقة' : 'All Points Within Limits'}
              </button>
            </div>
          </div>

          {/* Step 2: Official Cleanroom QA & CAPA Verdict */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2 text-slate-900 font-black text-sm">
              <ShieldCheck className="w-4 h-4 text-teal-600" />
              <h2>
                {isAr
                  ? '٢. أصدر قرار مراقبة الجودة والإجراء التصحيحي (QA & CAPA Verdict):'
                  : '2. Issue Official Cleanroom QA & CAPA Verdict:'}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* PASS */}
              <button
                type="button"
                onClick={() => onSelectVerdict('pass')}
                data-testid="cleanroom-verdict-pass"
                className={`text-start p-3.5 rounded-2xl border-2 cursor-pointer transition space-y-1.5 ${
                  selectedVerdict === 'pass'
                    ? 'bg-emerald-50 border-emerald-600 shadow-sm'
                    : 'bg-white border-slate-200 hover:border-emerald-300'
                }`}
              >
                <div className="flex items-center gap-2 text-emerald-700 font-black text-xs">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {isAr ? 'البيئة تحت السيطرة — استمرار الإنتاج' : 'In Control (PASS)'}
                  </span>
                </div>
                <p className="text-[11.5px] text-slate-600 leading-relaxed">
                  {isAr
                    ? 'جميع النقاط ومعدل CRR ضمن حدود EU GMP Annex 1 و USP <1116> — استمرار التعبئة.'
                    : 'All counts and monthly CRR% are within EU GMP Annex 1 & USP <1116> limits — continue production.'}
                </p>
              </button>

              {/* ALERT */}
              <button
                type="button"
                onClick={() => onSelectVerdict('alert')}
                data-testid="cleanroom-verdict-alert"
                className={`text-start p-3.5 rounded-2xl border-2 cursor-pointer transition space-y-1.5 ${
                  selectedVerdict === 'alert'
                    ? 'bg-amber-50 border-amber-600 shadow-sm'
                    : 'bg-white border-slate-200 hover:border-amber-300'
                }`}
              >
                <div className="flex items-center gap-2 text-amber-800 font-black text-xs">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    {isAr ? 'تجاوز حد التنبيه — مراقبة وتكثيف الفحص' : 'Alert Level — Trend & Monitor'}
                  </span>
                </div>
                <p className="text-[11.5px] text-slate-600 leading-relaxed">
                  {isAr
                    ? 'ارتفاع مبكر فوق حد التنبيه في الدرجة B دون بلوغ حد العمل — توثيق الاتجاه وتكثيف المراقبة.'
                    : 'Early elevation above Grade B Alert Level without Action breach — document trend and intensify sampling.'}
                </p>
              </button>

              {/* ACTION LIMIT BREACHED — FAIL */}
              <button
                type="button"
                onClick={() => onSelectVerdict('action-fail')}
                data-testid="cleanroom-verdict-action-fail"
                className={`text-start p-3.5 rounded-2xl border-2 cursor-pointer transition space-y-1.5 ${
                  selectedVerdict === 'action-fail'
                    ? 'bg-rose-50 border-rose-600 shadow-sm'
                    : 'bg-white border-slate-200 hover:border-rose-300'
                }`}
              >
                <div className="flex items-center gap-2 text-rose-700 font-black text-xs">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>
                    {isAr
                      ? 'تجاوز حد العمل — إيقاف وتحقيق انحراف وتعقيم سبوريسايد'
                      : 'Action Limit Breached — Deviation, ID & CAPA (FAIL)'}
                  </span>
                </div>
                <p className="text-[11.5px] text-slate-600 leading-relaxed">
                  {isAr
                    ? 'إيقاف التعبئة، تعريف السلالة، فتح انحراف وتقييم تأثير الدفعة، وتطبيق CAPA (إعادة تأهيل أو تعقيم سبوريسايد).'
                    : 'Halt filling, perform species ID, open Deviation & batch impact review, and apply CAPA (requalification or sporicidal sanitization).'}
                </p>
              </button>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <span className="text-xs text-slate-500 font-semibold">
                {isAr
                  ? 'اختر حالة نقاط العينة والقرار الدستوري لاعتماد تقرير المراقبة البيئية.'
                  : 'Select sampling point status and your official QA & CAPA verdict to submit.'}
              </span>
              <button
                type="button"
                disabled={!canSubmit}
                onClick={onSubmitReport}
                data-testid="cleanroom-submit-verdict-btn"
                className={`px-5 py-2.5 rounded-xl font-black text-sm transition ${
                  canSubmit
                    ? 'bg-teal-600 hover:bg-teal-700 text-white shadow-sm cursor-pointer'
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                {isAr ? 'اعتماد تقرير المراقبة البيئية' : 'Submit Cleanroom EM QC Report'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ================= FULL-SCREEN MAGNIFIED DARK-FIELD COLONY COUNTER MODAL ================= */}
      {inspectedPoint && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          onClick={() => setInspectedPoint(null)}
        >
          <div
            data-testid="cleanroom-colony-counter-modal"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-slate-900 text-white rounded-2xl border border-slate-700 shadow-2xl overflow-hidden flex flex-col"
          >
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-black text-white">
                  {SAMPLING_POINT_META[inspectedPoint].label[lang]}
                </h3>
                <p className="text-[11px] text-sky-300 font-mono" dir="ltr">
                  Dark-Field Colony Counter · {SAMPLING_POINT_META[inspectedPoint].mediumLabel} · Limit:{' '}
                  {zone.annex1LimitLabels[inspectedPoint]}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => (z === 1 ? 2 : 1))}
                  data-testid="cleanroom-zoom-toggle"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-black text-sky-300 cursor-pointer"
                >
                  {zoomLevel === 1 ? <ZoomIn className="w-3.5 h-3.5" /> : <ZoomOut className="w-3.5 h-3.5" />}
                  <span dir="ltr">{zoomLevel}x</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInspectedPoint(null)}
                  data-testid="cleanroom-counter-close"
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
                  <CleanroomSvgDefs />
                  <circle cx="130" cy="130" r="118" fill="url(#cr-darkfield-bg)" stroke="#64748B" strokeWidth="3" />
                  {/* Dark-field grid lines */}
                  <line x1="20" y1="130" x2="240" y2="130" stroke="#334155" strokeWidth="1" strokeDasharray="4 4" />
                  <line x1="130" y1="20" x2="130" y2="240" stroke="#334155" strokeWidth="1" strokeDasharray="4 4" />
                  <circle cx="130" cy="130" r="102" fill="#FDE68A" fillOpacity="0.14" stroke="#94A3B8" strokeWidth="1.2" />

                  {scenario.colonies[inspectedPoint].length === 0 ? (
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
                    scenario.colonies[inspectedPoint].map((col) => (
                      <EmColonySvg
                        key={col.id}
                        colony={col}
                        cx={130 + col.nx * 96}
                        cy={130 + col.ny * 96}
                        scale={1.35}
                        counted={Boolean(countedIds[col.id])}
                        onClick={() => toggleColonyCount(col.id)}
                      />
                    ))
                  )}
                </svg>
              </div>

              <div className="w-full flex items-center justify-between bg-slate-800/80 rounded-xl px-3.5 py-2.5 text-xs">
                <span className="text-slate-300 font-semibold">
                  {scenario.colonies[inspectedPoint].length === 0
                    ? isAr
                      ? 'طبق نظيف تماماً (0 مستعمرة).'
                      : 'Completely clear agar plate (0 CFU).'
                    : isAr
                      ? 'انقر على كل مستعمرة لوسمها وعدّها:'
                      : 'Tap each visible colony to mark & count:'}
                </span>
                <span className="font-mono font-black text-emerald-400" dir="ltr">
                  {scenario.colonies[inspectedPoint].filter((c) => countedIds[c.id]).length} /{' '}
                  {scenario.counts[inspectedPoint]} CFU
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

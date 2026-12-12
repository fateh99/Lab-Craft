import React, { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, ClipboardList, ShieldCheck, X } from 'lucide-react';
import { Language } from '../../types/lab';
import { GPT_TRACKS, GptState } from '../../engine/gptEngine';

interface GptLabPadModalProps {
  open: boolean;
  lang: Language;
  state: GptState;
  onClose: () => void;
}

type LabPadTab = 'protocol' | 'criteria' | 'log';

export const GptLabPadModal: React.FC<GptLabPadModalProps> = ({
  open,
  lang,
  state,
  onClose,
}) => {
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<LabPadTab>('protocol');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const profile = GPT_TRACKS[state.trackId];

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="gpt-labpad-modal"
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88dvh] rounded-2xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 px-4 py-3 bg-slate-900 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4.5 h-4.5 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold truncate">
                {isAr
                  ? 'دليل LabPad — اختبار إنماء الأوساط (GPT · USP <61>)'
                  : 'LabPad Protocol — Growth Promotion Test (USP <61>)'}
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                USP &lt;61&gt; · USP &lt;71&gt; · ISO 11133
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="gpt-labpad-close"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق LabPad' : 'Close LabPad'}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="shrink-0 px-4 pt-3 pb-2 border-b border-slate-200 bg-slate-50 flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              {
                id: 'protocol' as const,
                icon: ShieldCheck,
                ar: 'السلالات والأوساط',
                en: 'Strains & Media',
              },
              {
                id: 'criteria' as const,
                icon: CheckCircle2,
                ar: 'معايير القبول (50–200%)',
                en: 'Acceptance Criteria',
              },
              {
                id: 'log' as const,
                icon: ClipboardList,
                ar: 'سجل التشغيل',
                en: 'Live Batch Log',
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition ${
                  active
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? item.ar : item.en}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
          {tab === 'protocol' && (
            <>
              <div className="rounded-xl bg-sky-50 border border-sky-200 p-3.5">
                <h3 className="font-extrabold text-sky-950 mb-1">
                  {isAr ? 'الهدف من اختبار إنماء الأوساط (GPT)' : 'Purpose of Growth Promotion Testing (GPT)'}
                </h3>
                <p className="text-sky-900">
                  {isAr
                    ? 'قبل استخدام أي دفعة جديدة محضّرة أو مستوردة من الأوساط الغذائية في فحوصات الدستور الدوائي (USP <61> / <71>)، يجب إثبات قدرتها الغذائية على إنماء سلالات ATCC المرجعية بتركيز منخفض جداً (≤ 100 CFU) مقارنةً بدفعة مرجعية معتمدة مسبقاً.'
                    : 'Before releasing any new prepared or purchased culture media lot for compendial testing (USP <61> / <71>), QC must verify that it recovers standardized low-level ATCC challenge strains (≤ 100 CFU) comparably to a previously approved reference batch.'}
                </p>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-slate-100 text-slate-800">
                    <tr>
                      <th className="p-2.5 text-start font-extrabold border-b border-slate-200">
                        {isAr ? 'الوسط الغذائي' : 'Medium'}
                      </th>
                      <th className="p-2.5 text-start font-extrabold border-b border-slate-200">
                        {isAr ? 'سلالات ATCC الدستورية' : 'Official ATCC Strains'}
                      </th>
                      <th className="p-2.5 text-start font-extrabold border-b border-slate-200">
                        {isAr ? 'ظروف الحضن' : 'Incubation'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="p-2.5 font-extrabold text-slate-900">
                        TSA (SCDA)
                      </td>
                      <td className="p-2.5">
                        <em>S. aureus</em> ATCC 6538 · <em>B. subtilis</em> ATCC 6633 ·{' '}
                        <em>P. aeruginosa</em> ATCC 9027
                      </td>
                      <td className="p-2.5 font-lab-mono" dir="ltr">
                        30–35 °C · ≤ 3 d
                      </td>
                    </tr>
                    <tr>
                      <td className="p-2.5 font-extrabold text-slate-900">
                        SDA
                      </td>
                      <td className="p-2.5">
                        <em>C. albicans</em> ATCC 10231 · <em>A. brasiliensis</em> ATCC 16404
                      </td>
                      <td className="p-2.5 font-lab-mono" dir="ltr">
                        20–25 °C · ≤ 5 d
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </>
          )}

          {tab === 'criteria' && (
            <div className="space-y-3">
              <div className="rounded-xl bg-slate-900 text-white p-3.5 text-center" dir="ltr">
                <div className="font-lab-mono text-sm font-extrabold">
                  Recovery (%) = (CFU_Test / CFU_Control) × 100
                </div>
              </div>

              <ul className="space-y-2.5">
                <li className="rounded-xl bg-white border border-slate-200 p-3">
                  <strong className="text-slate-900 block">
                    {isAr ? '1. شرط اللقاح المعياري (≤ 100 CFU / 0.1 mL)' : '1. Standardized Inoculum Rule (≤ 100 CFU / 0.1 mL)'}
                  </strong>
                  <span>
                    {isAr
                      ? 'يجب ألّا يتجاوز عدد المستعمرات على الدفعة المرجعية 100 CFU (عادةً 30–80 CFU) لضمان حساسية الاختبار لضعف جودة الوسط.'
                      : 'The approved control batch must yield ≤ 100 CFU (typically 30–80 CFU) so even mild nutrient loss or inhibitor buildup is detected.'}
                  </span>
                </li>
                <li className="rounded-xl bg-white border border-slate-200 p-3">
                  <strong className="text-slate-900 block">
                    {isAr ? '2. معامل الاسترداد (50% – 200% — Factor of 2)' : '2. Recovery Acceptance Range (50% – 200% / Factor of 2)'}
                  </strong>
                  <span>
                    {isAr
                      ? 'يجب أن يتراوح عدد مستعمرات الدفعة الجديدة بين 50% و 200% من الدفعة المرجعية المعتمدة وفق USP <61>.'
                      : 'Counted colonies on the new media lot must fall strictly within 50% to 200% (within a factor of 2) of the previously approved batch per USP <61>.'}
                  </span>
                </li>
                <li className="rounded-xl bg-white border border-slate-200 p-3">
                  <strong className="text-slate-900 block">
                    {isAr ? '3. الشاهد السالب (Negative Control = 0 CFU)' : '3. Negative Control Sterility Mandate (0 CFU)'}
                  </strong>
                  <span>
                    {isAr
                      ? 'يُحضن طبق غير ملقّح من نفس الدفعة؛ أي نمو (> 0 CFU) يعني تلوث الدفعة ويوجب الرفض الفوري (FAIL) حتى لو كانت نسبة الاسترداد طبيعية.'
                      : 'An uninoculated plate from the test batch is incubated alongside; any growth (> 0 CFU) indicates lot contamination and mandates immediate rejection (FAIL).'}
                  </span>
                </li>
              </ul>
            </div>
          )}

          {tab === 'log' && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2">
                  <div className="text-[11px] font-bold text-slate-500">
                    {isAr ? 'الوسط النشط' : 'Active Track'}
                  </div>
                  <div className="font-lab-mono font-extrabold text-slate-900">
                    {profile.mediumCode}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2">
                  <div className="text-[11px] font-bold text-slate-500">
                    {isAr ? 'السلالة' : 'ATCC Strain'}
                  </div>
                  <div className="font-lab-mono font-extrabold text-sky-700">
                    {profile.atccCode}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2">
                  <div className="text-[11px] font-bold text-slate-500">
                    {isAr ? 'تنبيهات SOP' : 'SOP Alerts'}
                  </div>
                  <div className="font-lab-mono font-extrabold text-amber-700">
                    {state.negInoculationViolations +
                      state.tipReuseViolations +
                      state.spreaderReuseViolations}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                {state.logs.map((entry) => (
                  <div
                    key={entry.id}
                    className={`rounded-xl px-3 py-2 border text-xs font-semibold ${
                      entry.severity === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : entry.severity === 'warning'
                        ? 'bg-amber-50 border-amber-200 text-amber-900'
                        : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    {entry.text[lang]}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

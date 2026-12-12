import React, { useEffect, useState } from 'react';
import { BookOpen, ClipboardList, FlaskConical, ShieldCheck, X } from 'lucide-react';
import { Language } from '../../types/lab';
import {
  AET_CATEGORIES,
  AET_DAYS,
  AET_OFFICIAL_STRAINS,
  AetState,
} from '../../engine/aetEngine';

interface AetLabPadModalProps {
  open: boolean;
  lang: Language;
  state: AetState;
  onClose: () => void;
}

type AetLabPadTab = 'categories' | 'strains' | 'log';

export const AetLabPadModal: React.FC<AetLabPadModalProps> = ({
  open,
  lang,
  state,
  onClose,
}) => {
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<AetLabPadTab>('categories');
  const profile = AET_CATEGORIES[state.categoryId];

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="aet-labpad-modal"
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88dvh] rounded-2xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-slate-900 text-white shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 text-sky-400 shrink-0" />
            <h2 className="text-sm sm:text-base font-extrabold truncate">
              {isAr
                ? 'مفكرة المختبر — فعالية المواد الحافظة (\u2066USP <51> AET\u2069)'
                : 'LabPad — Antimicrobial Effectiveness Testing (USP <51>)'}
            </h2>
          </div>
          <button
            type="button"
            data-testid="aet-labpad-close"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Strip */}
        <div className="flex items-center gap-1 p-2 bg-slate-100 border-b border-slate-200 shrink-0">
          {(
            [
              {
                id: 'categories',
                icon: ShieldCheck,
                ar: 'فئات \u2066USP <51>\u2069 والقبول',
                en: 'Categories 1–4 & Specs',
              },
              {
                id: 'strains',
                icon: FlaskConical,
                ar: 'السلالات الخمس والمعادلة',
                en: '5 ATCC Strains & D/E',
              },
              {
                id: 'log',
                icon: ClipboardList,
                ar: 'سجل الأيام 28',
                en: 'Live 28-Day Log',
              },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex-1 py-2 px-2.5 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  active
                    ? 'bg-white text-sky-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{isAr ? t.ar : t.en}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
          {tab === 'categories' && (
            <>
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-slate-900">
                  {isAr
                    ? 'جدول معايير القبول في دستور الأدوية \u2066USP <51>\u2069 (الفئات 1–4)'
                    : 'Official USP <51> Product Categories 1–4 Acceptance Table'}
                </h3>
                <p className="text-xs text-slate-600">
                  {isAr
                    ? 'يُعرَّف "عدم الزيادة" (NI) في \u2066USP <51>\u2069 بألا يزيد التعداد عن \u2066+0.5 log₁₀\u2069 فوق القيمة المرجعية السابقة.'
                    : 'No Increase (NI) in USP <51> is defined as not more than +0.5 log₁₀ higher than the previous measured value.'}
                </p>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-xs text-start border-collapse">
                  <thead className="bg-slate-900 text-white">
                    <tr>
                      <th className="p-2.5 font-bold">{isAr ? 'الفئة' : 'Category'}</th>
                      <th className="p-2.5 font-bold">{isAr ? 'البكتيريا' : 'Bacteria'}</th>
                      <th className="p-2.5 font-bold">{isAr ? 'الخمائر والأعفان' : 'Yeast & Mold'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    <tr className={state.categoryId === 'cat1' ? 'bg-sky-50/70' : ''}>
                      <td className="p-2.5 font-extrabold text-slate-900">
                        Cat 1 · {isAr ? 'حقن / قطرات عينية' : 'Injections / Ophthalmics'}
                      </td>
                      <td className="p-2.5 font-lab-mono">
                        D7 ≥ 1.0 log · D14 ≥ 3.0 log · D28 NI vs D14
                      </td>
                      <td className="p-2.5 font-lab-mono">NI at D7, D14, D28 vs D0</td>
                    </tr>
                    <tr>
                      <td className="p-2.5 font-extrabold text-slate-900">
                        Cat 2 · {isAr ? 'موضعي / أنفي' : 'Topical / Nasal'}
                      </td>
                      <td className="p-2.5 font-lab-mono">D14 ≥ 2.0 log · D28 NI vs D14</td>
                      <td className="p-2.5 font-lab-mono">NI at D14 & D28 vs D0</td>
                    </tr>
                    <tr className={state.categoryId === 'cat3' ? 'bg-amber-50/70' : ''}>
                      <td className="p-2.5 font-extrabold text-slate-900">
                        Cat 3 · {isAr ? 'فموي / شراب' : 'Oral Liquids / Syrups'}
                      </td>
                      <td className="p-2.5 font-lab-mono">D14 ≥ 1.0 log · D28 NI vs D14</td>
                      <td className="p-2.5 font-lab-mono">NI at D14 & D28 vs D0</td>
                    </tr>
                    <tr>
                      <td className="p-2.5 font-extrabold text-slate-900">
                        Cat 4 · {isAr ? 'مضادات الحموضة' : 'Antacids'}
                      </td>
                      <td className="p-2.5 font-lab-mono">NI at D14 & D28 vs D0</td>
                      <td className="p-2.5 font-lab-mono">NI at D14 & D28 vs D0</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5">
                <div className="text-xs font-extrabold text-slate-900">
                  {isAr ? 'المعادلة الرياضية الأساسية' : 'Core Log Reduction Math'}
                </div>
                <div dir="ltr" className="font-lab-mono text-xs text-sky-800 font-bold">
                  Log Reduction = Log₁₀(CFU Day 0) − Log₁₀(CFU Day t)
                </div>
              </div>
            </>
          )}

          {tab === 'strains' && (
            <>
              <div className="space-y-1.5">
                <h3 className="text-sm font-extrabold text-slate-900">
                  {isAr
                    ? 'سلالات التحدي الخمس المعتمدة في USP <51>'
                    : '5 Official USP <51> ATCC Challenge Microorganisms'}
                </h3>
                <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                  {AET_OFFICIAL_STRAINS.map((st) => (
                    <div
                      key={st.id}
                      className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-extrabold italic text-slate-900">{st.name}</span>{' '}
                        <span dir="ltr" className="font-lab-mono text-xs font-bold text-sky-700">
                          ({st.atcc})
                        </span>
                        <div className="text-[11px] text-slate-500">{st.role[lang]}</div>
                      </div>
                      <span dir="ltr" className="font-lab-mono text-xs font-bold text-slate-600">
                        {st.medium}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-3 space-y-1">
                  <div className="text-xs font-extrabold text-sky-900">
                    {isAr ? 'قاعدة حجم اللقاح (0.5% – 1.0%)' : 'Inoculum Volume Rule (0.5% – 1.0%)'}
                  </div>
                  <p className="text-xs text-slate-700">
                    {isAr
                      ? 'يجب ألا يتجاوز حجم اللقاح 1% من حجم المستحضر (مثلاً 0.1 mL في 20 mL = 0.5%) حتى لا نخفّف تركيز المادة الحافظة مع تحقيق تركيز 10⁵–10⁶ CFU/mL.'
                      : 'Inoculum volume must stay within 0.5%–1.0% of product volume (0.1 mL into 20 mL = 0.5%) to reach 10⁵–10⁶ CFU/mL without diluting the preservative.'}
                  </p>
                </div>

                <div className="rounded-xl bg-purple-50/70 border border-purple-200 p-3 space-y-1">
                  <div className="text-xs font-extrabold text-purple-900">
                    {isAr ? 'معادلة الحافظة (D/E Neutralizing Broth)' : 'Preservative Neutralization (D/E Broth)'}
                  </div>
                  <p className="text-xs text-slate-700">
                    {isAr
                      ? 'يحتوي مرق D/E (أو Letheen) على الليسيثين وبوليسوربات 80 لإبطال المادة الحافظة قبل الزرع، ومنع النتائج السالبة الكاذبة الناتجة عن الترحيل.'
                      : 'D/E Neutralizing Broth (or Letheen) contains lecithin & polysorbate 80 to inactivate residual preservatives before plating, preventing false-negative bacteriostasis.'}
                  </p>
                </div>
              </div>
            </>
          )}

          {tab === 'log' && (
            <div className="space-y-3">
              <div className="rounded-xl bg-slate-900 text-white p-3.5 space-y-1">
                <div className="text-xs font-bold text-sky-300">{profile.categoryCode}</div>
                <div className="text-sm font-extrabold">{profile.productName[lang]}</div>
                <div className="text-xs text-slate-300">
                  {isAr ? 'نظام الحفظ: ' : 'Preservative: '}
                  {profile.preservativeSystem[lang]}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <table className="w-full text-xs text-start border-collapse">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="p-2.5 font-bold">{isAr ? 'اليوم' : 'Timepoint'}</th>
                      <th className="p-2.5 font-bold">{isAr ? 'معادلة D/E' : 'D/E Neutralized'}</th>
                      <th className="p-2.5 font-bold font-lab-mono">P. aeruginosa</th>
                      <th className="p-2.5 font-bold font-lab-mono">C. albicans</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-lab-mono tabular-nums">
                    {AET_DAYS.map((d) => {
                      const ds = state.days[d];
                      return (
                        <tr key={d}>
                          <td dir="ltr" className="p-2.5 font-bold text-slate-900">
                            Day {d}
                          </td>
                          <td className="p-2.5 font-sans">
                            {ds.deNeutralized
                              ? isAr
                                ? 'مكتمل ✓'
                                : 'Done ✓'
                              : isAr
                              ? 'قيد الانتظار'
                              : 'Pending'}
                          </td>
                          <td dir="ltr" className="p-2.5 text-teal-700 font-bold">
                            {ds.plated ? `${state.curves.pa[d].toFixed(1)} log` : '—'}
                          </td>
                          <td dir="ltr" className="p-2.5 text-amber-700 font-bold">
                            {ds.plated ? `${state.curves.ca[d].toFixed(1)} log` : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

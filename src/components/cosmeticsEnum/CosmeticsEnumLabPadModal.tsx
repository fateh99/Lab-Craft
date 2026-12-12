import React from 'react';
import { BookOpen, FlaskConical, ShieldAlert, Thermometer, X } from 'lucide-react';
import {
  COSMETIC_CATEGORIES,
  CosmCategoryId,
  ISO_17516_LIMITS_TABLE,
} from '../../engine/cosmeticsEnumEngine';
import { useI18n } from '../../i18n/I18nContext';

export interface CosmeticsEnumLabPadModalProps {
  open: boolean;
  onClose: () => void;
  categoryId: CosmCategoryId;
}

export function CosmeticsEnumLabPadModal({
  open,
  onClose,
  categoryId,
}: CosmeticsEnumLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  if (!open) return null;

  const activeCategory = COSMETIC_CATEGORIES[categoryId];

  return (
    <div
      data-testid="cosmetics-enum-labpad-modal"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      dir={isAr ? 'rtl' : 'ltr'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88dvh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 px-4 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="w-5 h-5 text-teal-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-[11px] font-mono text-teal-300 font-bold" dir="ltr">
                ISO 21149 · ISO 16212 · ISO 17516
              </div>
              <h2 className="text-sm sm:text-base font-black truncate">
                {isAr
                  ? 'دليل LabPad — العدّ الميكروبي لمستحضرات التجميل'
                  : 'LabPad — Cosmetics Microbial Enumeration Reference'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            data-testid="cosmetics-enum-labpad-close"
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs sm:text-sm text-slate-700">
          {/* Active Category Badge */}
          <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-black text-sky-700">
                {isAr ? 'الفئة المختارة حالياً:' : 'Active Cosmetic Category:'}
              </div>
              <div className="font-extrabold text-slate-900">{activeCategory.name[lang]}</div>
            </div>
            <span
              className="px-2.5 py-1 rounded-lg bg-slate-900 text-teal-300 font-mono text-xs font-black"
              dir="ltr"
            >
              {activeCategory.limitFormulaLabel}
            </span>
          </div>

          {/* 1. ISO 21149 vs ISO 16212 */}
          <section className="rounded-xl border border-slate-200 p-3.5 space-y-2">
            <div className="flex items-center gap-2 font-black text-slate-900">
              <FlaskConical className="w-4 h-4 text-teal-600 shrink-0" />
              <span>
                {isAr
                  ? '1. التفرقة بين ISO 21149 (الجراثيم الهوائية) و ISO 16212 (الخمائر والأعفان)'
                  : '1. ISO 21149 (Aerobic Bacteria) vs. ISO 16212 (Yeast & Mold)'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-lg bg-amber-50/70 border border-amber-200 p-2.5 space-y-1">
                <div className="font-mono font-black text-amber-900" dir="ltr">
                  ISO 21149 · TAMC
                </div>
                <p className="text-xs leading-relaxed">
                  {isAr
                    ? 'وسط TSA + Neutralizers، حضانة عند 32.5 °C لمدة 72 ساعة، نطاق العدّ المثالي 30–300 CFU.'
                    : 'TSA + Neutralizers agar, incubated at 32.5 °C for 72 h, countable range 30–300 CFU.'}
                </p>
              </div>
              <div className="rounded-lg bg-teal-50/70 border border-teal-200 p-2.5 space-y-1">
                <div className="font-mono font-black text-teal-900" dir="ltr">
                  ISO 16212 · TYMC
                </div>
                <p className="text-xs leading-relaxed">
                  {isAr
                    ? 'وسط SDA + Chloramphenicol (يثبّط البكتيريا)، حضانة عند 25 °C لمدة 3–5 أيام، نطاق العدّ 15–150 CFU.'
                    : 'SDA + Chloramphenicol (inhibits bacterial overgrowth), incubated at 25 °C for 3–5 days, countable range 15–150 CFU.'}
                </p>
              </div>
            </div>
          </section>

          {/* 2. Eugon LT 100 Neutralization & 45 °C Pour-Plate Rule */}
          <section className="rounded-xl border border-slate-200 p-3.5 space-y-2">
            <div className="flex items-center gap-2 font-black text-slate-900">
              <Thermometer className="w-4 h-4 text-sky-600 shrink-0" />
              <span>
                {isAr
                  ? '2. تحييد المواد الحافظة (Eugon LT 100) وقاعدة الصب عند 45 °C'
                  : '2. Preservative Neutralization (Eugon LT 100) & 45 °C Pour-Plate Rule'}
              </span>
            </div>
            <ul className="list-disc ps-5 space-y-1.5 text-xs leading-relaxed">
              <li>
                {isAr
                  ? 'تُوزن 1.0 g من المستحضر داخل 9 mL مرق Eugon LT 100 (يحتوي Polysorbate 80 + Lecithin + كريات زجاجية معقمة) لتشتيت الكريم الدهني وتحييد المواد الحافظة ومنع النتائج السلبية الكاذبة.'
                  : 'Weigh 1.0 g of cosmetic into 9 mL Eugon LT 100 (Polysorbate 80 + Lecithin + sterile glass beads) to disperse emulsions and neutralize preservatives, preventing false-negative counts.'}
              </li>
              <li>
                {isAr
                  ? 'تُحفظ زجاجات الآغار المصهور عند 44–46 °C (45 °C مثالي). الصب فوق 48 °C يسبب صدمة حرارية تقتل الخلايا الحية؛ وتُحرّك الأطباق برفق بحركة رقم ثمانية (∞) دون تطاير الآغار على الغطاء.'
                  : 'Temper molten agar to 44–46 °C (45 °C ideal). Pouring above 48 °C causes lethal thermal shock; swirl gently in a figure-8 (∞) motion without splashing the lid.'}
              </li>
              <li>
                {isAr
                  ? 'المعادلة الرسمية: N (CFU/g) = C / (V × d) حيث V = 1.0 mL و d = 0.1 أو 0.01. عند وجود 0 مستعمرة في 10⁻¹ يُسجّل التقرير < 10 CFU/g (حد الكشف للصب المباشر).'
                  : 'Official formula: N (CFU/g) = C / (V × d) with V = 1.0 mL and d = 0.1 or 0.01. Zero colonies at 10⁻¹ is reported as < 10 CFU/g (pour-plate detection limit).'}
              </li>
            </ul>
          </section>

          {/* 3. ISO 17516 Limits Table & 4 Specified Pathogens */}
          <section className="rounded-xl border border-slate-200 p-3.5 space-y-2.5">
            <div className="flex items-center gap-2 font-black text-slate-900">
              <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
              <span>
                {isAr
                  ? '3. جدول حدود ISO 17516 والممرضات الأربع الممنوعة في 1 g'
                  : '3. ISO 17516 Acceptance Limits & 4 Specified Pathogens (Absent in 1 g)'}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-800">
                    <th className="border border-slate-200 px-2.5 py-1.5 text-start font-black">
                      {isAr ? 'فئة المستحضر' : 'Cosmetic Category'}
                    </th>
                    <th className="border border-slate-200 px-2.5 py-1.5 text-start font-black">
                      {isAr ? 'الحد الأقصى (TAMC + TYMC)' : 'Total Limit (TAMC + TYMC)'}
                    </th>
                    <th className="border border-slate-200 px-2.5 py-1.5 text-start font-black">
                      {isAr ? 'الممرضات المحددة' : 'Specified Pathogens'}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {ISO_17516_LIMITS_TABLE.map((row, idx) => (
                    <tr key={idx} className="even:bg-slate-50/70">
                      <td className="border border-slate-200 px-2.5 py-1.5 font-bold text-slate-900">
                        {row.category[lang]}
                      </td>
                      <td className="border border-slate-200 px-2.5 py-1.5 font-mono font-black text-teal-800" dir="ltr">
                        {row.totalLimit}
                      </td>
                      <td className="border border-slate-200 px-2.5 py-1.5 text-slate-700">
                        {row.specifiedPathogens[lang]}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

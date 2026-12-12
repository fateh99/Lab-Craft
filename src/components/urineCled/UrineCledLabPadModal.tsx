import React from 'react';
import { BookOpen, FlaskConical, Microscope, ShieldCheck, X } from 'lucide-react';
import { URINE_ORDERS, UrineCultureState } from '../../engine/urineCledEngine';
import { useI18n } from '../../i18n/I18nContext';

export interface UrineCledLabPadModalProps {
  open: boolean;
  onClose: () => void;
  state: UrineCultureState;
}

export function UrineCledLabPadModal({
  open,
  onClose,
  state,
}: UrineCledLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const order = URINE_ORDERS[state.orderId];

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4"
      data-testid="urine-labpad-modal"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="shrink-0 px-4 py-3 bg-slate-900 text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-5 h-5 text-teal-400 shrink-0" />
            <h2 className="text-sm sm:text-base font-extrabold truncate">
              {isAr
                ? 'مرجع LabPad · زرع البول الكمي على CLED Agar (ASM / UK SMI B 41)'
                : 'LabPad · Quantitative Urine Culture on CLED Agar (ASM / UK SMI B 41)'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs sm:text-sm text-slate-700">
          {/* Active Order Banner */}
          <div className="bg-teal-50 border border-teal-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="font-extrabold text-teal-950">{order.title[lang]}</div>
            <span className="font-mono font-black text-teal-800 text-xs" dir="ltr">
              {order.loopVolumeUl} µL · ×{order.multiplier.toLocaleString('en-US')}
            </span>
          </div>

          {/* 1. Calibrated Loops & CFU/mL Formula */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 font-extrabold text-slate-900">
              <FlaskConical className="w-4 h-4 text-sky-600" />
              <span>
                {isAr
                  ? '١. معايرة اللوب البلاستيكي ومعادلة الحساب الكمي (CFU/mL)'
                  : '1. Calibrated Loop Volumes & Quantitative CFU/mL Formula'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-sky-50 border border-sky-200">
                <div className="font-mono font-black text-sky-900" dir="ltr">
                  1 µL (0.001 mL) → CFU/mL = N × 1,000
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  {isAr
                    ? 'لعيّنات بول منتصف التبول (البالغون). عتبة كاس الكلاسيكية للإنتان: ≥ 10⁵ CFU/mL (≥ 100 مستعمرة نقية).'
                    : 'Standard for adult clean-catch midstream urine. Classic Kass UTI threshold: ≥ 10⁵ CFU/mL (≥ 100 pure colonies).'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                <div className="font-mono font-black text-amber-900" dir="ltr">
                  10 µL (0.01 mL) → CFU/mL = N × 100
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  {isAr
                    ? 'لعيّنات القثطرة البولية أو الأطفال لرفع حساسية الكشف 10×. العتبة السريرية: ≥ 10³ – 10⁴ CFU/mL.'
                    : 'Used for catheterized or pediatric specimens for 10× higher sensitivity. Significant cutoff: ≥ 10³ – 10⁴ CFU/mL.'}
                </p>
              </div>
            </div>
          </div>

          {/* 2. Vertical 90° Dip & Quantitative Cross-Streak */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 font-extrabold text-slate-900">
              <Microscope className="w-4 h-4 text-teal-600" />
              <span>
                {isAr
                  ? '٢. تقنية الغمس العمودي (90°) والتخطيط الكمي (وليس رباعي الأرباع!)'
                  : '2. Vertical 90° Meniscus Dip & Quantitative Cross-Streak'}
              </span>
            </div>
            <ul className="list-disc ps-5 space-y-1.5 text-xs sm:text-sm">
              <li>
                {isAr
                  ? 'امزج عينة البول غير المثفّلة بلطف قبل فتح الغطاء لإعادة تعليق الجراثيم المترسبة وتفادي النتائج المنخفضة كاذباً.'
                  : 'Gently swirl/invert uncentrifuged urine before uncapping to resuspend settled bacteria and avoid false-low counts.'}
              </li>
              <li>
                {isAr
                  ? 'اغمس اللوب عمودياً بزاوية 90° تحت السطح مباشرةً؛ الغمس العميق أو المائل يحمل بولاً إضافياً على الساق ويضخّم الحساب الكمي.'
                  : 'Insert the calibrated loop vertically (90°) just beneath the meniscus; plunging the shaft or tilting overestimates volume.'}
              </li>
              <li>
                {isAr
                  ? 'خطّط خطاً عمودياً واحداً في القطر المركزي، ثم خطوطاً أفقية متعامدة كثيفة عبره، ثم أدِر الطبق 90° ومرّر تمريرة نهائية خفيفة لفصل المستعمرات.'
                  : 'Draw one vertical diameter line, cross-streak densely back-and-forth across it, rotate the plate 90°, and finish with a light spread pass.'}
              </li>
            </ul>
          </div>

          {/* 3. CLED Agar Mechanism & Clinical Interpretation */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 font-extrabold text-slate-900">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>
                {isAr
                  ? '٣. آلية وسط CLED Agar ومعايير التقرير السريري (ASM / UK SMI B 41)'
                  : '3. CLED Agar Mechanism & Clinical Reporting Cutoffs'}
              </span>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5 text-xs">
              <p>
                <strong className="text-slate-900">
                  {isAr ? 'مضاد الزحف (Electrolyte-Deficient): ' : 'Anti-Swarming (Electrolyte-Deficient): '}
                </strong>
                {isAr
                  ? 'افتقار وسط CLED للشوارد يمنع زحف بكتيريا Proteus mirabilis، فتظهر كمستعمرات زرقاء رمادية منفصلة قابلة للعدّ بدقة.'
                  : 'Electrolyte deficiency completely suppresses Proteus mirabilis swarming, yielding discrete countable translucent blue-grey colonies.'}
              </p>
              <p>
                <strong className="text-slate-900">
                  {isAr ? 'تفريق اللاكتوز (Bromothymol Blue): ' : 'Lactose Differentiation (Bromothymol Blue): '}
                </strong>
                {isAr
                  ? 'المخمّرات للاكتوز (مثل E. coli و Klebsiella) تنتج حمضاً يحوّل المستعمرات والوسط المحيط إلى الأصفر الزاهي؛ غير المخمّرات (Proteus و Pseudomonas) تبقى زرقاء/خضراء.'
                  : 'Lactose fermenters (E. coli, Klebsiella) produce acid turning colonies and surrounding agar bright yellow; non-fermenters (Proteus, Pseudomonas) stay blue-green.'}
              </p>
              <p>
                <strong className="text-slate-900">
                  {isAr ? 'قاعدة التلوث المختلط (≥ 3 أشكال): ' : 'Mixed Flora Rule (≥ 3 Morphotypes): '}
                </strong>
                {isAr
                  ? 'نمو 3 أشكال مستعمرات مختلفة فأكثر يدل على تلوث بولي تناسلي — تُرفض العينة وتُطلب عينة منتصف تبول جديدة دون عمل AST.'
                  : '≥ 3 distinct colony morphotypes indicates periurethral contamination — reject specimen and request a repeat clean-catch sample without routine AST.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

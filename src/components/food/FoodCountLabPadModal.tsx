import React, { useState } from 'react';
import { BookOpen, Calculator, ClipboardList, FlaskConical, X } from 'lucide-react';
import {
  FOOD_SPEC_LIMIT_CFU_PER_G,
  FoodPlateCountState,
  areAllDilutionsComplete,
  areAllPlatesSwirled,
  formatScientificCfu,
} from '../../engine/foodPlateCountEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';

export interface FoodCountLabPadModalProps {
  open: boolean;
  state: FoodPlateCountState;
  onClose: () => void;
}

type LabPadTab = 'mission' | 'theory' | 'formula';

/**
 * Purely informational 3-tab LabPad for Food Homogenization, Serial Dilution & Plate Count
 * (ISO 6887-1 / ISO 4833-1 / USP <61>). Contains ZERO action or skip buttons.
 */
export function FoodCountLabPadModal({
  open,
  state,
  onClose,
}: FoodCountLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<LabPadTab>('mission');

  if (!open) return null;

  const tabs: { id: LabPadTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'mission',
      label: isAr ? 'المهمة والـ SOP' : 'Mission & SOP',
      icon: <ClipboardList className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'theory',
      label: isAr ? 'قاعدة ISO 6887 و 30–300' : 'ISO 6887 & 30–300 Rule',
      icon: <FlaskConical className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'formula',
      label: isAr ? 'معادلة CFU/g والسجل' : 'CFU/g Formula & Log',
      icon: <Calculator className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    },
  ];

  const milestones = [
    {
      done: state.balanceTared && !state.skippedTarePenalty,
      label: isAr
        ? 'تصفير الميزان التحليلي (TARE = 0.0 g) مع الكيس العقيم'
        : 'Tare analytical balance to 0.0 g with sterile filter bag',
    },
    {
      done: state.sampleMassG >= 25 && state.bpwVolumeMl >= 225,
      label: isAr
        ? 'توزين 25.0 g من العينة + إضافة 225 mL من BPW (تخفيف 10⁻¹)'
        : 'Weigh 25.0 g sample + dispense 225 mL BPW (1:10 primary homogenate)',
    },
    {
      done: state.homogenizationDone,
      label: isAr
        ? 'إغلاق القفل والمجانسة في المجانس المجدافي لمدة 60 ثانية'
        : 'Latch door and homogenize in Paddle Blender for 60 seconds',
    },
    {
      done: areAllDilutionsComplete(state),
      label: isAr
        ? 'إجراء التخفيفات العشرية 10⁻² و 10⁻³ و 10⁻⁴ بأطراف عقيمة جديدة والـ Vortex'
        : 'Execute 10⁻² → 10⁻⁴ serial dilutions with fresh sterile tips & vortexing',
    },
    {
      done: areAllPlatesSwirled(state) && state.incubationDone,
      label: isAr
        ? 'صب 1 mL مع وسط PCA (45 °C)، التدوير بشكل 8، ثم الحضن عند 30 °C لمدة 72 ساعة'
        : 'Pour-plate 1 mL with 45 °C PCA, figure-8 swirl, invert & incubate 72 h at 30 °C',
    },
    {
      done: state.submitted,
      label: isAr
        ? 'اختيار الطبق الصالح (30–300 CFU)، حساب CFU/g وإصدار قرار المطابقة'
        : 'Select valid 30–300 CFU plate, calculate CFU/g, and submit PASS/FAIL verdict',
    },
  ];

  return (
    <div
      data-testid="food-labpad-modal"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'مرجع LabPad — التعداد الميكروبي للأغذية' : 'LabPad — Food Plate Count Reference'}
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[86dvh] bg-white rounded-3xl border-2 border-slate-200 border-b-4 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50/90 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-100 border border-sky-200 flex items-center justify-center text-sky-700 shrink-0">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                {isAr
                  ? 'LabPad المرجعي — التعداد الميكروبي للأغذية'
                  : 'LabPad Reference — Food Aerobic Plate Count'}
              </h2>
              <p className="text-[11px] font-semibold text-slate-500 truncate">
                {isAr
                  ? 'ISO 6887-1 · ISO 4833-1 · USP <61> (مرجعي معلوماتي فقط)'
                  : 'ISO 6887-1 · ISO 4833-1 · USP <61> (Informational Reference)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="food-labpad-close"
            aria-label={isAr ? 'إغلاق LabPad' : 'Close LabPad'}
            onClick={() => {
              labAudio.playClick();
              onClose();
            }}
            className="w-9 h-9 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* 3 Informational Tabs */}
        <div className="shrink-0 px-4 sm:px-5 pt-3 pb-2 border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto">
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`food-labpad-tab-${item.id}`}
                onClick={() => {
                  labAudio.playClick();
                  setTab(item.id);
                }}
                className={`h-9 px-3 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Reference Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
          {tab === 'mission' && (
            <>
              <div className="rounded-2xl bg-sky-50/70 border border-sky-200 p-3.5">
                <div className="text-xs font-extrabold text-sky-900 mb-1">
                  {isAr ? 'موجز العينة الغذائية' : 'Food Sample QC Brief'}
                </div>
                <p className="text-xs text-slate-700">
                  {isAr
                    ? `العينة النشطة: ${state.batch.sampleName.ar} (رمز الدُفعة: ${state.batch.batchCode}). الحد الميكروبيولوجي الأقصى المسموح: ≤ 1.0 × 10⁵ CFU/g عند 30 °C لمدة 72 ساعة على وسط PCA.`
                    : `Active sample: ${state.batch.sampleName.en} (Lot ${state.batch.batchCode}). Maximum aerobic count specification: ≤ 1.0 × 10⁵ CFU/g on PCA at 30 °C for 72 h.`}
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-extrabold text-slate-900">
                  {isAr ? 'مراحل البروتوكول القياسي (ISO 6887 / ISO 4833-1)' : 'Standard Protocol Milestones (ISO 6887 / ISO 4833-1)'}
                </div>
                <ul className="space-y-1.5">
                  {milestones.map((m, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs"
                    >
                      <span
                        className={`mt-0.5 w-4 h-4 rounded-full text-[10px] font-extrabold inline-flex items-center justify-center shrink-0 ${
                          m.done
                            ? 'bg-emerald-500 text-white'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {m.done ? '✓' : idx + 1}
                      </span>
                      <span className={m.done ? 'text-slate-900 font-bold' : 'text-slate-600 font-medium'}>
                        {m.label}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}

          {tab === 'theory' && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-slate-200 p-3.5 space-y-1.5">
                <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                  {isAr ? '1. مبدأ التخفيف الابتدائي 1:10 (ISO 6887-1)' : '1. ISO 6887-1 Primary 1:10 Dilution Principle'}
                </h3>
                <p className="text-xs text-slate-600">
                  {isAr
                    ? 'يُوزن 25.0 g من العينة الغذائية الصلبة بدقة بعد تصفير الميزان (TARE)، ثم يُضاف 225 mL من ماء البيبتون المنظّم (BPW) لتكوين حجم إجمالي 250 mL بنسبة 1:10 (10⁻¹). يُجانس الكيس المفلتر داخل المجانس المجدافي 60 ثانية لتحرير البكتيريا من مصفوفة الغذاء دون إتلاف الخلايا.'
                    : 'Weigh exactly 25.0 g of solid food sample after taring the balance, then add 225 mL of Buffered Peptone Water (BPW) for a 250 mL total suspension (1:10 = 10⁻¹). Paddle blending for 60 seconds releases embedded microbes while preserving viability.'}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 p-3.5 space-y-1.5">
                <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                  {isAr ? '2. قاعدة النطاق الإحصائي الصالح للعدّ (30–300 CFU)' : '2. Statistically Valid Countable Range (30–300 CFU)'}
                </h3>
                <p className="text-xs text-slate-600">
                  {isAr
                    ? 'الأطباق التي تتجاوز 300 مستعمرة (TNTC) تعاني من تزاحم المستعمرات وتثبيط النمو مما يعطي قراءة أقل من الحقيقة، بينما الأطباق التي تقل عن 30 مستعمرة (TFTC) تعاني من تباين إحصائي عالٍ. لذلك يُعتمد حصراً الطبق الذي يحوي بين 30 و 300 مستعمرة منفصلة.'
                    : 'Plates exceeding 300 colonies (TNTC) suffer crowding and competitive inhibition, underestimating true load. Plates under 30 colonies (TFTC) exhibit high Poisson sampling error. Only plates between 30 and 300 discrete colonies are statistically valid.'}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 p-3.5 space-y-1.5">
                <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                  {isAr ? '3. انضباط تبديل الأطراف وصب آغار PCA (45 °C)' : '3. Fresh Tip Discipline & Pour-Plate Mixing (45 °C PCA)'}
                </h3>
                <p className="text-xs text-slate-600">
                  {isAr
                    ? 'إعادة استخدام نفس الطرف بين أنابيب التخفيف ينقل ملايين الخلايا العالقة بجدار الطرف (Carryover). وعند صب وسط PCA المصهور عند 45 °C يجب تدوير الطبق برفق على شكل رقم 8 لتوزيع المعلّق البكتيري بالتساوي قبل التصلب والقلب في الحاضنة.'
                    : 'Reusing a pipette tip across serial dilutions causes massive bacterial carryover. After pouring molten 45 °C Plate Count Agar, a gentle figure-8 swirl disperses cells evenly before solidification and inverted incubation at 30 °C for 72 h.'}
                </p>
              </div>
            </div>
          )}

          {tab === 'formula' && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-slate-900 text-white p-4 space-y-2">
                <div className="text-[11px] font-bold text-sky-300">
                  {isAr ? 'معادلة حساب التعداد الميكروبي (ISO 4833-1)' : 'Aerobic Plate Count Formula (ISO 4833-1)'}
                </div>
                <div dir="ltr" className="font-lab-mono text-sm sm:text-base font-extrabold text-white">
                  CFU / g = N × (1 / d) = Count × Dilution Factor
                </div>
                <p className="text-[11px] text-slate-300">
                  {isAr
                    ? 'مثال: إذا كان عدد المستعمرات على طبق التخفيف 10⁻³ هو 45 مستعمرة، فإن معامل التخفيف = 10³ = 1000، وبالتالي: 45 × 1000 = 4.5 × 10⁴ CFU/g (مطابق للمواصفة ≤ 1.0 × 10⁵ CFU/g).'
                    : 'Example: 45 colonies on a 10⁻³ plate (dilution factor = 10³ = 1,000) yields 45 × 1,000 = 4.5 × 10⁴ CFU/g (Compliant with ≤ 1.0 × 10⁵ CFU/g).'}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 overflow-hidden">
                <table className="w-full text-xs text-start">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2 px-3 font-extrabold text-start">
                        {isAr ? 'البند' : 'Parameter'}
                      </th>
                      <th className="py-2 px-3 font-extrabold text-start">
                        {isAr ? 'القيمة الحالية / المعيار' : 'Current / Spec'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-2 px-3 font-bold text-slate-700">
                        {isAr ? 'نسبة التخفيف الابتدائي' : 'Primary Homogenate Ratio'}
                      </td>
                      <td className="py-2 px-3 font-lab-mono font-bold text-slate-900">
                        25.0 g + 225 mL BPW = 10⁻¹
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-bold text-slate-700">
                        {isAr ? 'حالة التصفير (Tare)' : 'Balance Tare SOP'}
                      </td>
                      <td className="py-2 px-3 font-bold">
                        {state.skippedTarePenalty
                          ? isAr ? 'تم تجاوز التصفير (−15%)' : 'Skipped Tare (−15%)'
                          : state.balanceTared
                            ? isAr ? 'مُصفّر بدقة (0.0 g)' : 'Tared Cleanly (0.0 g)'
                            : isAr ? 'بانتظار التصفير' : 'Pending'}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-bold text-slate-700">
                        {isAr ? 'تبديل أطراف الماصة' : 'Tip Hygiene Log'}
                      </td>
                      <td className="py-2 px-3 font-bold">
                        {state.tipReuseMistakes === 0
                          ? isAr ? '0 مخالفات (نظيف)' : '0 violations (Clean)'
                          : isAr
                            ? `${state.tipReuseMistakes} إعادة استخدام طرف ملوّث`
                            : `${state.tipReuseMistakes} reused-tip carryover`}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-bold text-slate-700">
                        {isAr ? 'حد المطابقة القياسي' : 'Specification Limit'}
                      </td>
                      <td className="py-2 px-3 font-lab-mono font-bold text-sky-700">
                        ≤ {formatScientificCfu(FOOD_SPEC_LIMIT_CFU_PER_G)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

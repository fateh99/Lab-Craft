import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Droplets,
  Table2,
  X,
} from 'lucide-react';
import {
  WATER_MEMBRANE_PORE_UM,
  WATER_PW_ACTION_LIMIT_CFU_PER_ML,
  WATER_R2A_INCUBATION_DAYS,
  WATER_R2A_TEMP_RANGE,
  WATER_SAMPLE_VOLUME_ML,
  WATER_WFI_ACTION_LIMIT_CFU,
  WaterFiltrationState,
  countRemainingBubbles,
} from '../../engine/waterFiltrationEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';

export interface WaterFiltrationLabPadModalProps {
  open: boolean;
  state: WaterFiltrationState;
  onClose: () => void;
}

type WaterLabPadTab = 'mission' | 'theory' | 'data';

/**
 * Purely informational 3-tab bilingual LabPad for USP <1231> / ISO 9308-1
 * Pharmaceutical Water Membrane Filtration (PW / WFI). Zero skip/action buttons.
 */
export function WaterFiltrationLabPadModal({
  open,
  state,
  onClose,
}: WaterFiltrationLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<WaterLabPadTab>('mission');

  if (!open) return null;

  const remainingBubbles = countRemainingBubbles(state);

  const checklist = [
    {
      id: 'sanitize',
      done: state.funnelSanitized && !state.skippedSanitization,
      text: isAr
        ? 'تعقيم حافة القمع الزجاجي باللهب والتحقق من التجميع المعقّم لغشاء 0.45 µm الشبكي.'
        : 'Sanitize/flame the funnel rim and verify sterile 0.45 µm gridded membrane assembly.',
    },
    {
      id: 'filter',
      done: state.samplePoured && state.sampleFiltered,
      text: isAr
        ? `سكب ${WATER_SAMPLE_VOLUME_ML} mL من عينة مياه الحقن (WFI) وتشغيل مضخة التفريغ لترشيح كامل الحجم.`
        : `Pour ${WATER_SAMPLE_VOLUME_ML} mL WFI sample and run the vacuum pump until fully filtered.`,
    },
    {
      id: 'vacuum-off',
      done: state.funnelClampOpen && state.vacuumLockAttempts === 0,
      text: isAr
        ? 'إطفاء مضخة التفريغ قبل فتح مشبك القمع لتجنّب تمزّق أو انغلاق الغشاء.'
        : 'Switch the vacuum pump OFF before releasing the funnel clamp to avoid tearing/locking the filter.',
    },
    {
      id: 'transfer',
      done:
        state.membranePlacedOnR2A &&
        remainingBubbles === 0 &&
        state.incubationComplete,
      text: isAr
        ? `نقل الغشاء بملقط مسطّح وبحركة دحرجة ناعمة بدون فقاعات على وسط R2A وحضنه ${WATER_R2A_INCUBATION_DAYS} أيام عند ${WATER_R2A_TEMP_RANGE}.`
        : `Roll membrane smoothly (bubble-free, grid-side up) onto R2A agar with flat-tip forceps and incubate ${WATER_R2A_INCUBATION_DAYS} days at ${WATER_R2A_TEMP_RANGE}.`,
    },
    {
      id: 'count',
      done: state.submittedVerdict !== null,
      text: isAr
        ? `عدّ المستعمرات الظاهرة على شبكة الغشاء ومقارنتها بحد WFI (≤ ${WATER_WFI_ACTION_LIMIT_CFU} CFU / 100 mL) لإصدار قرار المطابقة.`
        : `Count all colonies on the gridded membrane and compare against the WFI limit (≤ ${WATER_WFI_ACTION_LIMIT_CFU} CFU / 100 mL) to issue PASS/FAIL.`,
    },
  ];

  const tabs: Array<{
    id: WaterLabPadTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'mission',
      label: isAr ? 'المهمة' : 'Mission',
      icon: ClipboardList,
    },
    {
      id: 'theory',
      label: isAr ? 'النظرية USP <1231>' : 'USP <1231> Theory',
      icon: BookOpen,
    },
    {
      id: 'data',
      label: isAr ? 'سجل العينة' : 'Sample Log',
      icon: Table2,
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="water-labpad-modal"
      onClick={onClose}
      className="fixed inset-0 z-[55] bg-slate-900/50 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88dvh] rounded-3xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0 bg-slate-50/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
              <Droplets className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                {isAr
                  ? 'LabPad — الترشيح الغشائي للمياه الدوائية (PW / WFI)'
                  : 'LabPad — Pharmaceutical Water Membrane Filtration'}
              </h2>
              <p
                dir="ltr"
                className="font-lab-mono text-[11px] font-bold text-sky-700 truncate [direction:ltr] [unicode-bidi:isolate]"
              >
                USP &lt;1231&gt; / ISO 9308-1 · {state.sampleCode}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="water-labpad-close"
            onClick={() => {
              labAudio.playClick();
              onClose();
            }}
            aria-label={isAr ? 'إغلاق LabPad' : 'Close LabPad'}
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* 3-Tab Switcher */}
        <div className="px-4 pt-3 pb-2 border-b border-slate-200 flex items-center gap-1.5 shrink-0">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`water-labpad-tab-${item.id}`}
                onClick={() => {
                  labAudio.playClick();
                  setTab(item.id);
                }}
                className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs sm:text-sm">
          {tab === 'mission' && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-sky-50 border border-sky-200 p-3.5 text-sky-950 font-semibold leading-relaxed">
                {isAr
                  ? `هدفك في مراقبة الجودة الدوائية: تقييم الحمل الميكروبي لعينة مياه الحقن (${state.sampleCode} · ${WATER_SAMPLE_VOLUME_ML} mL) عبر غشاء ${WATER_MEMBRANE_PORE_UM} µm الشبكي، نقله بدون فقاعات على وسط R2A، حضنه ${WATER_R2A_INCUBATION_DAYS} أيام عند ${WATER_R2A_TEMP_RANGE}، ثم عدّ المستعمرات ومقارنتها بحد USP <1231>.`
                  : `Pharma QC Objective: Quantify microbial bioburden in WFI sample (${state.sampleCode} · ${WATER_SAMPLE_VOLUME_ML} mL) via a ${WATER_MEMBRANE_PORE_UM} µm gridded membrane, roll bubble-free onto R2A agar, incubate ${WATER_R2A_INCUBATION_DAYS} days at ${WATER_R2A_TEMP_RANGE}, count colonies, and evaluate against USP <1231>.`}
              </div>

              <ul className="space-y-2">
                {checklist.map((item, idx) => (
                  <li
                    key={item.id}
                    className={`rounded-2xl border p-3 flex items-start gap-2.5 font-bold ${
                      item.done
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        item.done ? 'text-emerald-600' : 'text-slate-300'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="leading-relaxed">
                      {idx + 1}. {item.text}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {tab === 'theory' && (
            <div className="space-y-3.5">
              <div className="rounded-2xl border border-slate-200 overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-extrabold border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3 text-start">
                        {isAr ? 'نوع المياه الدوائية' : 'Pharmaceutical Water Grade'}
                      </th>
                      <th className="py-2 px-3 text-center">
                        {isAr ? 'حد الإجراء (USP <1231>)' : 'USP <1231> Action Limit'}
                      </th>
                      <th className="py-2 px-3 text-start">
                        {isAr ? 'الطريقة القياسية' : 'Standard Method'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                    <tr>
                      <td className="py-2.5 px-3 font-extrabold text-slate-800">
                        {isAr ? 'المياه المنقاة (PW)' : 'Purified Water (PW)'}
                      </td>
                      <td
                        dir="ltr"
                        className="py-2.5 px-3 text-center font-lab-mono font-extrabold text-sky-700"
                      >
                        ≤ {WATER_PW_ACTION_LIMIT_CFU_PER_ML} CFU / mL
                      </td>
                      <td className="py-2.5 px-3">
                        {isAr ? 'الصب الطبقي أو الترشيح الغشائي' : 'Pour Plate or Membrane Filtration'}
                      </td>
                    </tr>
                    <tr className="bg-sky-50/40">
                      <td className="py-2.5 px-3 font-extrabold text-sky-900">
                        {isAr ? 'مياه الحقن (WFI)' : 'Water for Injection (WFI)'}
                      </td>
                      <td
                        dir="ltr"
                        className="py-2.5 px-3 text-center font-lab-mono font-extrabold text-emerald-700"
                      >
                        ≤ {WATER_WFI_ACTION_LIMIT_CFU} CFU / 100 mL
                      </td>
                      <td className="py-2.5 px-3">
                        {isAr
                          ? 'ترشيح غشائي 100 mL عبر 0.45 µm'
                          : '100 mL Membrane Filtration (0.45 µm)'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="rounded-2xl bg-sky-50 border border-sky-200 p-3.5 space-y-1.5 text-sky-950">
                <div className="font-extrabold text-xs">
                  {isAr
                    ? 'لماذا نستخدم وسط R2A Agar لمدة 5 أيام عند 30–35 °C؟'
                    : 'Why R2A Agar for 5 Days at 30–35 °C?'}
                </div>
                <p className="font-semibold leading-relaxed text-xs">
                  {isAr
                    ? 'البكتيريا الموجودة في شبكات المياه عالية النقاء تكون «مجهَدة بيئياً» وتعتاد على بيئة فقيرة بالمغذيات؛ لذا فإن الأوساط الغنية (مثل TSA) قد تصدمها وتمنع نموها. وسط R2A منخفض المغذيات مع حضن ممتد (5 أيام) يحقق أعلى نسبة استرداد (Recovery) لهذه البكتيريا.'
                    : 'Microorganisms surviving in high-purity pharmaceutical water loops are oligotrophic and environmentally stressed. Nutrient-rich media (such as TSA) can shock them, whereas low-nutrient R2A agar incubated for 5 days at 30–35 °C maximizes recovery.'}
                </p>
              </div>

              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 space-y-1.5 text-amber-950">
                <div className="font-extrabold text-xs">
                  {isAr
                    ? 'قواعد الدحرجة بدون فقاعات وإطفاء التفريغ'
                    : 'Bubble-Free Rolling & Vacuum Safety Rules'}
                </div>
                <p className="font-semibold leading-relaxed text-xs">
                  {isAr
                    ? 'يجب إطفاء مضخة التفريغ تماماً قبل فتح القمع لئلا ينجذب الغشاء بقوة أو يتمزق. وعند وضع الغشاء على وسط R2A، يجب دحرجته تدريجياً من حافة إلى أخرى لمنع انحباس فقاعات هواء تحجب انتشار المغذيات نحو البكتيريا.'
                    : 'Always switch the vacuum pump OFF before opening the funnel clamp to prevent filter tearing or vacuum lock. Roll the gridded membrane gradually edge-to-edge onto R2A agar so zero air pockets block nutrient diffusion.'}
                </p>
              </div>
            </div>
          )}

          {tab === 'data' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5 text-xs font-bold">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <div className="text-slate-500 text-[11px]">
                    {isAr ? 'حجم العينة المرشّح' : 'Filtered Sample Volume'}
                  </div>
                  <div dir="ltr" className="font-lab-mono text-base font-extrabold text-slate-900 mt-0.5 tabular-nums">
                    {Math.round(state.filteredVolumeMl)} / {WATER_SAMPLE_VOLUME_ML} mL
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <div className="text-slate-500 text-[11px]">
                    {isAr ? 'سلامة مضخة التفريغ' : 'Vacuum Pump Safety'}
                  </div>
                  <div
                    className={`mt-1 font-extrabold ${
                      state.vacuumLockAttempts > 0
                        ? 'text-rose-600'
                        : state.funnelClampOpen
                          ? 'text-emerald-600'
                          : 'text-slate-600'
                    }`}
                  >
                    {state.vacuumLockAttempts > 0
                      ? isAr
                        ? `مخالفة (${state.vacuumLockAttempts} محاولة تحت التفريغ)`
                        : `Violation (${state.vacuumLockAttempts} lock attempt)`
                      : state.funnelClampOpen
                        ? isAr
                          ? 'تم الإطفاء قبل الفتح ✓'
                          : 'Switched OFF Safely ✓'
                        : isAr
                          ? 'قيد التشغيل'
                          : 'In Progress'}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <div className="text-slate-500 text-[11px]">
                    {isAr ? 'وضع الغشاء على R2A' : 'R2A Membrane Placement'}
                  </div>
                  <div
                    className={`mt-1 font-extrabold ${
                      !state.membranePlacedOnR2A
                        ? 'text-slate-600'
                        : remainingBubbles > 0
                          ? 'text-rose-600'
                          : state.hadAbruptDrop
                            ? 'text-amber-600'
                            : 'text-emerald-600'
                    }`}
                  >
                    {!state.membranePlacedOnR2A
                      ? isAr
                        ? 'قيد الانتظار'
                        : 'Pending'
                      : remainingBubbles > 0
                        ? isAr
                          ? `${remainingBubbles} فقاعات محبوسة`
                          : `${remainingBubbles} Trapped Bubbles`
                        : state.hadAbruptDrop
                          ? isAr
                            ? 'تمت إزالة الفقاعات'
                            : 'Bubbles Smoothed'
                          : isAr
                            ? 'بدون فقاعات ✓'
                            : 'Bubble-Free ✓'}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <div className="text-slate-500 text-[11px]">
                    {isAr ? 'العدّ الحي (CFU / 100 mL)' : 'Live Count (CFU / 100 mL)'}
                  </div>
                  <div dir="ltr" className="font-lab-mono text-base font-extrabold text-sky-700 mt-0.5 tabular-nums">
                    {state.scene === 'counting'
                      ? `${state.markedColonyIds.length} CFU`
                      : `Day ${Math.round(state.incubationDay)} / ${WATER_R2A_INCUBATION_DAYS}`}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

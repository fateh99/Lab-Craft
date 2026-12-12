import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  FlaskConical,
  Table2,
  X,
} from 'lucide-react';
import {
  STERILITY_FTM_TEMP_RANGE,
  STERILITY_INCUBATION_DAYS,
  STERILITY_PORE_SIZE_UM,
  STERILITY_TSB_TEMP_RANGE,
  SterilityState,
  areIncubatorTempsCorrect,
  computeTubeObservations,
} from '../../engine/sterilityEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';

export interface SterilityLabPadModalProps {
  open: boolean;
  state: SterilityState;
  onClose: () => void;
}

type SterilityLabPadTab = 'mission' | 'theory' | 'data';

/**
 * Purely informational 3-tab bilingual LabPad for USP <71> / EP 2.6.1
 * Sterility Testing — Membrane Filtration Method (zero skip/action buttons).
 */
export function SterilityLabPadModal({
  open,
  state,
  onClose,
}: SterilityLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<SterilityLabPadTab>('mission');

  if (!open) return null;

  const observations = computeTubeObservations(state);
  const tempsCorrect = areIncubatorTempsCorrect(state);

  const checklist = [
    {
      id: 'ipa',
      done: state.vialSanitized && !state.skippedDisinfectionRisk,
      text: isAr
        ? 'تعقيم سدادة الفايال الحقني بمسحة كحول 70% IPA قبل فتحها لمنع التلوث الإيجابي الكاذب.'
        : 'Sanitize the injectable vial septum with a 70% IPA swab prior to opening to prevent false-positive contamination.',
    },
    {
      id: 'filter',
      done: state.sampleFiltered,
      text: isAr
        ? `ترشيح العينة الحقنية عبر غشاء معقّم بمسامية ${STERILITY_PORE_SIZE_UM} µm بتفعيل مضخة التفريغ.`
        : `Filter the injectable sample through the sterile ${STERILITY_PORE_SIZE_UM} µm membrane using the vacuum pump.`,
    },
    {
      id: 'rinse',
      done: state.rinseFiltered && !state.skippedRinseAntimicrobialTrap,
      text: isAr
        ? 'غسل الغشاء بمحلول Fluid A المعقّم وترشيحه لإزالة بقايا المواد الحافظة المضادة للميكروبات.'
        : 'Rinse the membrane with sterile Fluid A buffer under vacuum to neutralize residual antimicrobial preservatives.',
    },
    {
      id: 'cut',
      done:
        state.membraneOnPad &&
        state.membraneSliced &&
        state.half1InFtm &&
        state.half2InTsb,
      text: isAr
        ? 'نقل الغشاء بملقط معقّم، قصه بمقص معقّم إلى نصفين متساويين، وتلقيح النصف 1 في FTM والنصف 2 في TSB.'
        : 'Transfer membrane with sterile forceps, bisect cleanly with sterile scissors, and inoculate Half 1 into FTM and Half 2 into TSB.',
    },
    {
      id: 'incubate',
      done:
        state.ftmChamber !== null &&
        state.tsbChamber !== null &&
        tempsCorrect &&
        state.incubationComplete,
      text: isAr
        ? `حضن FTM عند ${STERILITY_FTM_TEMP_RANGE} و TSB عند ${STERILITY_TSB_TEMP_RANGE} لمدة ${STERILITY_INCUBATION_DAYS} يوماً ثم فحص العكارة مقابل بطاقة التباين.`
        : `Incubate FTM at ${STERILITY_FTM_TEMP_RANGE} and TSB at ${STERILITY_TSB_TEMP_RANGE} for ${STERILITY_INCUBATION_DAYS} days, then inspect turbidity against the contrast card.`,
    },
  ];

  const tabs: Array<{
    id: SterilityLabPadTab;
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
      label: isAr ? 'النظرية USP <71>' : 'USP <71> Theory',
      icon: BookOpen,
    },
    {
      id: 'data',
      label: isAr ? 'السجل' : 'Batch Log',
      icon: Table2,
    },
  ];

  const formatChamber = (chamber: SterilityState['ftmChamber']) => {
    if (!chamber) return isAr ? 'غير موضوع' : 'Unplaced';
    return chamber === 'chamber-30-35'
      ? STERILITY_FTM_TEMP_RANGE
      : STERILITY_TSB_TEMP_RANGE;
  };

  const formatObservation = (
    tubeId: 'ftm' | 'tsb' | 'neg-ctrl'
  ): { text: string; tone: string } => {
    if (!state.incubationComplete) {
      return {
        text: isAr ? 'قيد الانتظار' : 'Pending',
        tone: 'text-slate-500',
      };
    }
    if (!state.inspectedTubes[tubeId]) {
      return {
        text: isAr ? 'لم يُفحص بعد' : 'Not inspected',
        tone: 'text-amber-600',
      };
    }
    const obs = observations[tubeId];
    if (obs === 'clear') {
      return {
        text: isAr ? 'شفاف (لا نمو)' : 'Clear (No Growth)',
        tone: 'text-emerald-600',
      };
    }
    if (obs === 'turbid-pellicle') {
      return {
        text: isAr ? 'عكارة + غشاء سطحي' : 'Turbid + Pellicle',
        tone: 'text-rose-600',
      };
    }
    return {
      text: isAr ? 'عكارة + راسب' : 'Turbid + Sediment',
      tone: 'text-rose-600',
    };
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="sterility-labpad-modal"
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
              <FlaskConical className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                {isAr
                  ? 'LabPad — اختبار العقامة بالترشيح الغشائي'
                  : 'LabPad — Membrane Filtration Sterility Test'}
              </h2>
              <p
                dir="ltr"
                className="font-lab-mono text-[11px] font-bold text-sky-700 truncate [direction:ltr] [unicode-bidi:isolate]"
              >
                USP &lt;71&gt; / EP 2.6.1 · Batch {state.batchId}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="sterility-labpad-close"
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
                data-testid={`sterility-labpad-tab-${item.id}`}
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
                  ? `هدفك في مراقبة الجودة الدوائية: فحص عقامة التشغيلة الحقنية (${state.batchId}) بالترشيح الغشائي عبر غشاء 0.45 µm، معادلة المواد الحافظة بمحلول Fluid A، قص الغشاء لنصفين في FTM و TSB، الحضن 14 يوماً، ثم إصدار القرار الدستوري.`
                  : `Pharma QC Objective: Verify sterility of parenteral batch (${state.batchId}) via 0.45 µm membrane filtration, neutralize preservatives with Fluid A, bisect membrane into FTM and TSB, incubate 14 days, and issue the compendial QC verdict.`}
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
                        {isAr ? 'الوسط الغذائي' : 'Culture Medium'}
                      </th>
                      <th className="py-2 px-3 text-center">
                        {isAr ? 'درجة الحضن' : 'Incubation Temp'}
                      </th>
                      <th className="py-2 px-3 text-start">
                        {isAr ? 'الكائنات المستهدفة' : 'Target Organisms'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                    <tr>
                      <td className="py-2.5 px-3 font-extrabold text-amber-800">
                        FTM (Fluid Thioglycollate)
                      </td>
                      <td
                        dir="ltr"
                        className="py-2.5 px-3 text-center font-lab-mono font-extrabold text-rose-700"
                      >
                        30–35 °C
                      </td>
                      <td className="py-2.5 px-3">
                        {isAr
                          ? 'البكتيريا اللاهوائية والهوائية'
                          : 'Anaerobic & aerobic bacteria'}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 font-extrabold text-sky-800">
                        TSB (Soybean-Casein Digest)
                      </td>
                      <td
                        dir="ltr"
                        className="py-2.5 px-3 text-center font-lab-mono font-extrabold text-sky-700"
                      >
                        20–25 °C
                      </td>
                      <td className="py-2.5 px-3">
                        {isAr
                          ? 'الفطريات والخمائر والبكتيريا الهوائية'
                          : 'Fungi, yeasts & aerobic bacteria'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 space-y-1.5 text-amber-950">
                <div className="font-extrabold text-xs">
                  {isAr
                    ? 'لماذا نغسل الغشاء بمحلول Fluid A؟'
                    : 'Why Rinse with Sterile Fluid A?'}
                </div>
                <p className="font-semibold leading-relaxed text-xs">
                  {isAr
                    ? 'كثير من المستحضرات الحقنية تحتوي على مواد حافظة أو مضادات حيوية قد تبقى عالقة على غشاء 0.45 µm وتمنع نمو الجراثيم الملوّثة، مما يسبب نتيجة سلبية كاذبة (False-Negative). غسيل Fluid A يزيل هذه البقايا قبل التلقيح.'
                    : 'Many parenteral products contain preservatives or antimicrobial agents that adhere to the 0.45 µm filter and inhibit viable contaminants, causing dangerous False-Negative results. Sterile Fluid A flushes away residual inhibitors.'}
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5 text-slate-800">
                <div className="font-extrabold text-xs">
                  {isAr
                    ? 'معايير القبول الدستورية (USP <71>)'
                    : 'USP <71> Acceptance Criteria'}
                </div>
                <p className="font-semibold leading-relaxed text-xs text-slate-600">
                  {isAr
                    ? 'تُقبل التشغيلة (عقيم / PASS) فقط إذا بقيت جميع أنابيب الاختبار (FTM و TSB) صافية تماماً دون أي عكارة أو غشاء سطحي طوال فترة الحضن البالغة 14 يوماً، مع بقاء الشاهد السالب صافياً.'
                    : 'A batch passes (Sterile / PASS) only if all inoculated test media (FTM and TSB) show zero macroscopic microbial growth (crystal clear) across the entire 14-day incubation period alongside a clear Negative Media Control.'}
                </p>
              </div>
            </div>
          )}

          {tab === 'data' && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-slate-200 overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-extrabold border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3 text-start">
                        {isAr ? 'الأنبوب' : 'Tube'}
                      </th>
                      <th className="py-2 px-3 text-center">
                        {isAr ? 'الحاضنة' : 'Incubator'}
                      </th>
                      <th className="py-2 px-3 text-end">
                        {isAr ? 'القراءة (اليوم 14)' : 'Day 14 Clarity'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-bold">
                    {(['ftm', 'tsb', 'neg-ctrl'] as const).map((tubeId) => {
                      const obs = formatObservation(tubeId);
                      const chamber =
                        tubeId === 'ftm'
                          ? formatChamber(state.ftmChamber)
                          : tubeId === 'tsb'
                            ? formatChamber(state.tsbChamber)
                            : 'Control';
                      return (
                        <tr key={tubeId}>
                          <td className="py-2.5 px-3 text-slate-800">
                            {tubeId === 'ftm'
                              ? 'FTM (Half 1)'
                              : tubeId === 'tsb'
                                ? 'TSB (Half 2)'
                                : isAr
                                  ? 'شاهد سالب (Control)'
                                  : 'Negative Control'}
                          </td>
                          <td
                            dir="ltr"
                            className="py-2.5 px-3 text-center font-lab-mono text-slate-600"
                          >
                            {chamber}
                          </td>
                          <td className={`py-2.5 px-3 text-end ${obs.tone}`}>
                            {obs.text}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                  <div className="text-slate-500 text-[11px]">
                    {isAr ? 'تعقيم 70% IPA' : '70% IPA Disinfection'}
                  </div>
                  <div
                    className={
                      state.skippedDisinfectionRisk
                        ? 'text-rose-600 font-extrabold mt-0.5'
                        : state.vialSanitized
                          ? 'text-emerald-600 font-extrabold mt-0.5'
                          : 'text-slate-600 mt-0.5'
                    }
                  >
                    {state.skippedDisinfectionRisk
                      ? isAr
                        ? 'تم تخطيه (خطر تلوث)'
                        : 'Skipped (Risk)'
                      : state.vialSanitized
                        ? isAr
                          ? 'مُعقّم ✓'
                          : 'Sanitized ✓'
                        : isAr
                          ? 'قيد الانتظار'
                          : 'Pending'}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                  <div className="text-slate-500 text-[11px]">
                    {isAr ? 'غسيل Fluid A' : 'Fluid A Rinse'}
                  </div>
                  <div
                    className={
                      state.skippedRinseAntimicrobialTrap
                        ? 'text-rose-600 font-extrabold mt-0.5'
                        : state.rinseFiltered
                          ? 'text-emerald-600 font-extrabold mt-0.5'
                          : 'text-slate-600 mt-0.5'
                    }
                  >
                    {state.skippedRinseAntimicrobialTrap
                      ? isAr
                        ? 'تم تخطيه (بقايا حافظة)'
                        : 'Skipped (Residue)'
                      : state.rinseFiltered
                        ? isAr
                          ? 'مكتمل ✓'
                          : 'Completed ✓'
                        : isAr
                          ? 'قيد الانتظار'
                          : 'Pending'}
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

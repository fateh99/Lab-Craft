import React from 'react';
import {
  STERILITY_FTM_TEMP_RANGE,
  STERILITY_TSB_TEMP_RANGE,
  SterilityState,
  areIncubatorTempsCorrect,
  computeTubeObservations,
} from '../../engine/sterilityEngine';
import { useI18n } from '../../i18n/I18nContext';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

export interface SterilityLabPadModalProps {
  open: boolean;
  state: SterilityState;
  onClose: () => void;
}

export function SterilityLabPadModal({
  open,
  state,
  onClose,
}: SterilityLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const observations = computeTubeObservations(state);
  const tempsCorrect = areIncubatorTempsCorrect(state);

  const completedStepIds: string[] = [];
  if (state.vialSanitized && state.sampleFiltered) {
    completedStepIds.push('sanitize-and-filter');
  }
  if (
    state.rinseFiltered &&
    state.membraneOnPad &&
    state.membraneSliced &&
    state.half1InFtm &&
    state.half2InTsb
  ) {
    completedStepIds.push('rinse-and-fill-media');
  }
  if (
    state.ftmChamber !== null &&
    state.tsbChamber !== null &&
    tempsCorrect &&
    state.incubationComplete
  ) {
    completedStepIds.push('incubate-14d-inspect');
  }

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
      return { text: isAr ? 'قيد الانتظار' : 'Pending', tone: 'text-slate-500' };
    }
    if (!state.inspectedTubes[tubeId]) {
      return { text: isAr ? 'لم يُفحص بعد' : 'Not inspected', tone: 'text-amber-600' };
    }
    const obs = observations[tubeId];
    if (obs === 'clear') {
      return { text: isAr ? 'شفاف (لا نمو)' : 'Clear (No Growth)', tone: 'text-emerald-600' };
    }
    if (obs === 'turbid-pellicle') {
      return { text: isAr ? 'عكارة + غشاء سطحي' : 'Turbid + Pellicle', tone: 'text-rose-600' };
    }
    return { text: isAr ? 'عكارة + راسب' : 'Turbid + Sediment', tone: 'text-rose-600' };
  };

  const extraMissionsSlot = (
    <div className="space-y-2.5 pt-1">
      <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 text-slate-600 font-extrabold border-b border-slate-200">
            <tr>
              <th className="py-2 px-3 text-start">{isAr ? 'الأنبوب' : 'Tube'}</th>
              <th className="py-2 px-3 text-center">{isAr ? 'الحاضنة' : 'Incubator'}</th>
              <th className="py-2 px-3 text-end">{isAr ? 'القراءة (اليوم 14)' : 'Day 14 Clarity'}</th>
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
                  <td className="py-2 px-3 text-slate-800">
                    {tubeId === 'ftm'
                      ? 'FTM (Half 1)'
                      : tubeId === 'tsb'
                        ? 'TSB (Half 2)'
                        : isAr
                          ? 'شاهد سالب (Control)'
                          : 'Negative Control'}
                  </td>
                  <td dir="ltr" className="py-2 px-3 text-center font-lab-mono text-slate-600">
                    {chamber}
                  </td>
                  <td className={`py-2 px-3 text-end ${obs.tone}`}>{obs.text}</td>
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
  );

  const extraTheorySlot = (
    <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
      <table className="w-full text-xs">
        <thead className="bg-slate-50 text-slate-600 font-extrabold border-b border-slate-200">
          <tr>
            <th className="py-2 px-3 text-start">{isAr ? 'الوسط الغذائي' : 'Culture Medium'}</th>
            <th className="py-2 px-3 text-center">{isAr ? 'درجة الحضن' : 'Incubation Temp'}</th>
            <th className="py-2 px-3 text-start">{isAr ? 'الكائنات المستهدفة' : 'Target Organisms'}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
          <tr>
            <td className="py-2 px-3 font-extrabold text-amber-800">
              FTM (Fluid Thioglycollate)
            </td>
            <td dir="ltr" className="py-2 px-3 text-center font-lab-mono font-extrabold text-rose-700">
              30–35 °C
            </td>
            <td className="py-2 px-3">
              {isAr ? 'البكتيريا اللاهوائية والهوائية' : 'Anaerobic & aerobic bacteria'}
            </td>
          </tr>
          <tr>
            <td className="py-2 px-3 font-extrabold text-sky-800">
              TSB (Soybean-Casein Digest)
            </td>
            <td dir="ltr" className="py-2 px-3 text-center font-lab-mono font-extrabold text-sky-700">
              20–25 °C
            </td>
            <td className="py-2 px-3">
              {isAr ? 'الفطريات والخمائر والبكتيريا الهوائية' : 'Fungi, yeasts & aerobic bacteria'}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );

  return (
    <UnifiedLabPadModal
      open={open}
      labId="sterility-membrane-filtration"
      onClose={onClose}
      completedStepIds={completedStepIds}
      extraMissionsSlot={extraMissionsSlot}
      extraTheorySlot={extraTheorySlot}
      testId="sterility-labpad-modal"
    />
  );
}

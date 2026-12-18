import React from 'react';
import {
  WATER_PW_ACTION_LIMIT_CFU_PER_ML,
  WATER_R2A_INCUBATION_DAYS,
  WATER_SAMPLE_VOLUME_ML,
  WATER_WFI_ACTION_LIMIT_CFU,
  WaterFiltrationState,
  countRemainingBubbles,
} from '../../engine/waterFiltrationEngine';
import { useI18n } from '../../i18n/I18nContext';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

export interface WaterFiltrationLabPadModalProps {
  open: boolean;
  state: WaterFiltrationState;
  onClose: () => void;
}

export function WaterFiltrationLabPadModal({
  open,
  state,
  onClose,
}: WaterFiltrationLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const remainingBubbles = countRemainingBubbles(state);

  const completedStepIds: string[] = [];
  if (state.funnelSanitized && state.samplePoured && state.sampleFiltered) {
    completedStepIds.push('aseptic-membrane-mount');
  }
  if (state.funnelClampOpen && state.membranePlacedOnR2A && remainingBubbles === 0 && state.incubationComplete) {
    completedStepIds.push('bubble-free-r2a-transfer');
  }
  if (state.submittedVerdict !== null) {
    completedStepIds.push('count-wfi-limit');
  }

  const extraMissionsSlot = (
    <div className="grid grid-cols-2 gap-2 text-xs font-bold pt-1">
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
        <div className="text-slate-500 text-[11px]">
          {isAr ? 'حجم العينة المرشّح' : 'Filtered Sample Volume'}
        </div>
        <div dir="ltr" className="font-lab-mono text-base font-extrabold text-slate-900 mt-0.5 tabular-nums">
          {Math.round(state.filteredVolumeMl)} / {WATER_SAMPLE_VOLUME_ML} mL
        </div>
      </div>
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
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
              ? `مخالفة (${state.vacuumLockAttempts})`
              : `Violation (${state.vacuumLockAttempts})`
            : state.funnelClampOpen
              ? isAr
                ? 'تم الإطفاء قبل الفتح ✓'
                : 'Switched OFF Safely ✓'
              : isAr
                ? 'قيد التشغيل'
                : 'In Progress'}
        </div>
      </div>
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
        <div className="text-slate-500 text-[11px]">
          {isAr ? 'وضع الغشاء على R2A' : 'R2A Membrane Placement'}
        </div>
        <div
          className={`mt-1 font-extrabold ${
            !state.membranePlacedOnR2A
              ? 'text-slate-600'
              : remainingBubbles > 0
                ? 'text-rose-600'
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
              : isAr
                ? 'بدون فقاعات ✓'
                : 'Bubble-Free ✓'}
        </div>
      </div>
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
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
  );

  const extraTheorySlot = (
    <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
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
            <td className="py-2 px-3 font-extrabold text-slate-800">
              {isAr ? 'المياه المنقاة (PW)' : 'Purified Water (PW)'}
            </td>
            <td dir="ltr" className="py-2 px-3 text-center font-lab-mono font-extrabold text-sky-700">
              ≤ {WATER_PW_ACTION_LIMIT_CFU_PER_ML} CFU / mL
            </td>
            <td className="py-2 px-3">
              {isAr ? 'الصب الطبقي أو الترشيح الغشائي' : 'Pour Plate or Membrane Filtration'}
            </td>
          </tr>
          <tr className="bg-sky-50/40">
            <td className="py-2 px-3 font-extrabold text-sky-900">
              {isAr ? 'مياه الحقن (WFI)' : 'Water for Injection (WFI)'}
            </td>
            <td dir="ltr" className="py-2 px-3 text-center font-lab-mono font-extrabold text-emerald-700">
              ≤ {WATER_WFI_ACTION_LIMIT_CFU} CFU / 100 mL
            </td>
            <td className="py-2 px-3">
              {isAr ? 'ترشيح غشائي 100 mL عبر 0.45 µm' : '100 mL Membrane Filtration (0.45 µm)'}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );

  return (
    <UnifiedLabPadModal
      open={open}
      labId="water-membrane-filtration"
      onClose={onClose}
      completedStepIds={completedStepIds}
      extraMissionsSlot={extraMissionsSlot}
      extraTheorySlot={extraTheorySlot}
      testId="water-labpad-modal"
    />
  );
}

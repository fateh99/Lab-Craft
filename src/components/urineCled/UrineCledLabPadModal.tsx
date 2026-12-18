import React from 'react';
import { URINE_ORDERS, UrineCultureState } from '../../engine/urineCledEngine';
import { useI18n } from '../../i18n/I18nContext';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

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

  const completedStepIds: string[] = [];
  if (state.mixed && state.loopDipped && state.lastDipDepthPct <= 45) {
    completedStepIds.push('vertical-loop-dip');
  }
  if (state.centerLinePct >= 100 && state.crossStreakPct >= 65 && state.cledIncubated) {
    completedStepIds.push('center-lawn-streak');
  }
  if (state.submitted) {
    completedStepIds.push('count-multiply-verdict');
  }

  const extraMissionsSlot = (
    <div className="bg-teal-50 border border-teal-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="font-extrabold text-teal-950">{order.title[lang]}</div>
      <span className="font-lab-mono font-extrabold text-teal-800" dir="ltr">
        {order.loopVolumeUl} µL · ×{order.multiplier.toLocaleString('en-US')}
      </span>
    </div>
  );

  const extraTheorySlot = (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
      <div className="p-3 rounded-xl bg-sky-50 border border-sky-200">
        <div className="font-lab-mono font-extrabold text-sky-900" dir="ltr">
          1 µL (0.001 mL) → CFU/mL = N × 1,000
        </div>
        <p className="text-slate-600 mt-1">
          {isAr
            ? 'لعيّنات بول منتصف التبول (البالغون). عتبة كاس الكلاسيكية للإنتان: ≥ 10⁵ CFU/mL (≥ 100 مستعمرة نقية).'
            : 'Standard for adult clean-catch midstream urine. Classic Kass UTI threshold: ≥ 10⁵ CFU/mL (≥ 100 pure colonies).'}
        </p>
      </div>
      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
        <div className="font-lab-mono font-extrabold text-amber-900" dir="ltr">
          10 µL (0.01 mL) → CFU/mL = N × 100
        </div>
        <p className="text-slate-600 mt-1">
          {isAr
            ? 'لعيّنات القثطرة البولية أو الأطفال لرفع حساسية الكشف 10×. العتبة السريرية: ≥ 10³ – 10⁴ CFU/mL.'
            : 'Used for catheterized or pediatric specimens for 10× higher sensitivity. Significant cutoff: ≥ 10³ – 10⁴ CFU/mL.'}
        </p>
      </div>
    </div>
  );

  return (
    <UnifiedLabPadModal
      open={open}
      labId="urine-culture-cled"
      onClose={onClose}
      completedStepIds={completedStepIds}
      extraMissionsSlot={extraMissionsSlot}
      extraTheorySlot={extraTheorySlot}
      testId="urine-labpad-modal"
    />
  );
}

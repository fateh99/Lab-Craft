import React from 'react';
import {
  FOOD_SPEC_LIMIT_CFU_PER_G,
  FoodPlateCountState,
  formatScientificCfu,
} from '../../engine/foodPlateCountEngine';
import { useI18n } from '../../i18n/I18nContext';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

export interface FoodCountLabPadModalProps {
  open: boolean;
  state: FoodPlateCountState;
  onClose: () => void;
}

export function FoodCountLabPadModal({
  open,
  state,
  onClose,
}: FoodCountLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const benchLogSlot = (
    <div className="space-y-3 pt-1">
      <div className="rounded-2xl bg-sky-50/75 border border-sky-200 p-3">
        <div className="text-[11px] font-extrabold text-sky-900 mb-0.5">
          {isAr ? 'موجز العينة الغذائية' : 'Food Sample QC Brief'}
        </div>
        <p className="text-xs text-slate-700 font-semibold">
          {isAr
            ? `العينة النشطة: ${state.batch.sampleName.ar} (رمز الدُفعة: ${state.batch.batchCode}).`
            : `Active sample: ${state.batch.sampleName.en} (Lot ${state.batch.batchCode}).`}
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
        <table className="w-full text-xs text-start">
          <tbody className="divide-y divide-slate-100">
            <tr>
              <td className="py-2 px-3 font-bold text-slate-700">
                {isAr ? 'حالة التصفير (Tare)' : 'Balance Tare SOP'}
              </td>
              <td className="py-2 px-3 font-bold">
                {state.skippedTarePenalty
                  ? isAr
                    ? 'تم تجاوز التصفير'
                    : 'Skipped Tare'
                  : state.balanceTared
                    ? isAr
                      ? 'مُصفّر بدقة (0.0 g)'
                      : 'Tared Cleanly (0.0 g)'
                    : isAr
                      ? 'بانتظار التصفير'
                      : 'Pending'}
              </td>
            </tr>
            <tr>
              <td className="py-2 px-3 font-bold text-slate-700">
                {isAr ? 'تبديل أطراف الماصة' : 'Tip Hygiene Log'}
              </td>
              <td className="py-2 px-3 font-bold">
                {state.tipReuseMistakes === 0
                  ? isAr
                    ? '0 مخالفات (نظيف)'
                    : '0 violations (Clean)'
                  : isAr
                    ? `${state.tipReuseMistakes} إعادة استخدام طرف ملوّث`
                    : `${state.tipReuseMistakes} reused-tip carryover`}
              </td>
            </tr>
            <tr>
              <td className="py-2 px-3 font-bold text-slate-700">
                {isAr ? 'حد المطابقة القياسي' : 'Specification Limit'}
              </td>
              <td dir="ltr" className="py-2 px-3 font-lab-mono font-bold text-sky-700">
                ≤ {formatScientificCfu(FOOD_SPEC_LIMIT_CFU_PER_G)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <UnifiedLabPadModal
      open={open}
      labId="food-plate-count"
      onClose={onClose}
      testId="food-labpad-modal"
      extraMissionsSlot={benchLogSlot}
    />
  );
}

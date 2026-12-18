import React from 'react';
import {
  COSMETIC_CATEGORIES,
  CosmCategoryId,
  ISO_17516_LIMITS_TABLE,
} from '../../engine/cosmeticsEnumEngine';
import { useI18n } from '../../i18n/I18nContext';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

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
  const activeCategory = COSMETIC_CATEGORIES[categoryId];

  const categoryLimitsSlot = (
    <div className="space-y-3 pt-1">
      <div className="rounded-2xl bg-sky-50 border border-sky-200 p-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[11px] font-extrabold text-sky-700">
            {isAr ? 'الفئة المختارة حالياً:' : 'Active Cosmetic Category:'}
          </div>
          <div className="text-xs font-extrabold text-slate-900">
            {activeCategory.name[lang]}
          </div>
        </div>
        <span
          className="px-2.5 py-1 rounded-lg bg-slate-900 text-teal-300 font-lab-mono text-xs font-extrabold"
          dir="ltr"
        >
          {activeCategory.limitFormulaLabel}
        </span>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 text-slate-800">
              <th className="border-b border-slate-200 px-2.5 py-2 text-start font-extrabold">
                {isAr ? 'فئة المستحضر' : 'Cosmetic Category'}
              </th>
              <th className="border-b border-slate-200 px-2.5 py-2 text-start font-extrabold">
                {isAr ? 'الحد الأقصى (TAMC + TYMC)' : 'Total Limit (TAMC + TYMC)'}
              </th>
              <th className="border-b border-slate-200 px-2.5 py-2 text-start font-extrabold">
                {isAr ? 'الممرضات المحددة' : 'Specified Pathogens'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {ISO_17516_LIMITS_TABLE.map((row, idx) => (
              <tr key={idx} className="even:bg-slate-50/70">
                <td className="px-2.5 py-2 font-bold text-slate-900">
                  {row.category[lang]}
                </td>
                <td
                  className="px-2.5 py-2 font-lab-mono font-extrabold text-teal-800"
                  dir="ltr"
                >
                  {row.totalLimit}
                </td>
                <td className="px-2.5 py-2 text-slate-700">
                  {row.specifiedPathogens[lang]}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <UnifiedLabPadModal
      open={open}
      labId="cosmetics-iso21149-enumeration"
      onClose={onClose}
      testId="cosmetics-enum-labpad-modal"
      extraTheorySlot={categoryLimitsSlot}
    />
  );
}

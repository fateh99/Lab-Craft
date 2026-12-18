import React from 'react';
import {
  ANTIBIOTIC_DISCS,
  KirbyBauerState,
  areAllDiscsSeated,
} from '../../engine/kirbyBauerEngine';
import { useI18n } from '../../i18n/I18nContext';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

export interface KirbyLabPadModalProps {
  open: boolean;
  state: KirbyBauerState;
  onClose: () => void;
}

export function KirbyLabPadModal({
  open,
  state,
  onClose,
}: KirbyLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const allSeated = areAllDiscsSeated(state);

  const completedStepIds: string[] = [];
  if (state.swabDipped && state.swabSqueezed) {
    completedStepIds.push('mcfarland-05');
  }
  if (state.lawnCoveragePct >= 100 && state.plateAngleDeg >= 120) {
    completedStepIds.push('lawn-swab-3-planes');
  }
  if (allSeated && state.incubationComplete) {
    completedStepIds.push('place-disks');
  }
  if (state.submitted) {
    completedStepIds.push('measure-zones-sir');
  }

  const extraMissionsSlot = (
    <div className="space-y-3 pt-1">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-bold">
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
          <div className="text-slate-500 text-[11px]">
            {isAr ? 'عصر المسحة' : 'Wall Squeeze'}
          </div>
          <div
            className={
              state.excessMoistureWarning
                ? 'text-rose-600 font-extrabold mt-0.5'
                : state.swabSqueezed
                  ? 'text-emerald-600 font-extrabold mt-0.5'
                  : 'text-slate-600 mt-0.5'
            }
          >
            {state.excessMoistureWarning
              ? isAr
                ? 'رطوبة زائدة'
                : 'Moisture Flag'
              : state.swabSqueezed
                ? isAr
                  ? 'مُعصورة 100% ✓'
                  : 'Squeezed 100% ✓'
                : isAr
                  ? 'قيد الانتظار'
                  : 'Pending'}
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
          <div className="text-slate-500 text-[11px]">
            {isAr ? 'تغطية الطبقة' : 'Lawn Coverage'}
          </div>
          <div dir="ltr" className="font-lab-mono font-extrabold text-slate-800 mt-0.5 tabular-nums">
            {state.lawnCoveragePct}% ({state.plateAngleDeg}°)
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 col-span-2 sm:col-span-1">
          <div className="text-slate-500 text-[11px]">
            {isAr ? 'مخالفات التباعد' : 'Spacing Violations'}
          </div>
          <div
            dir="ltr"
            className={`font-lab-mono font-extrabold mt-0.5 tabular-nums ${
              state.spacingViolations > 0 ? 'text-rose-600' : 'text-emerald-600'
            }`}
          >
            {state.spacingViolations}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 text-slate-600 font-extrabold border-b border-slate-200">
            <tr>
              <th className="py-2 px-3 text-start">
                {isAr ? 'المضاد الحيوي' : 'Antibiotic'}
              </th>
              <th className="py-2 px-2 text-center">
                {isAr ? 'التثبيت' : 'Seated'}
              </th>
              <th className="py-2 px-2 text-center">
                {isAr ? 'قطر الهالة' : 'Logged mm'}
              </th>
              <th className="py-2 px-3 text-end">
                {isAr ? 'التصنيف' : 'CLSI'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-bold">
            {ANTIBIOTIC_DISCS.map((spec) => {
              const placed = state.placedDiscs.find((d) => d.id === spec.id);
              const mm = state.loggedMm[spec.id];
              const cat = state.selectedCategory[spec.id];
              return (
                <tr key={spec.id}>
                  <td dir="ltr" className="py-2 px-3 text-slate-800 font-lab-mono">
                    {spec.code}
                  </td>
                  <td className="py-2 px-2 text-center">
                    {placed?.pressed
                      ? '✓'
                      : placed
                        ? isAr
                          ? 'موضوع'
                          : 'Placed'
                        : '—'}
                  </td>
                  <td dir="ltr" className="py-2 px-2 text-center font-lab-mono tabular-nums">
                    {mm !== null ? `${mm} mm` : '—'}
                  </td>
                  <td dir="ltr" className="py-2 px-3 text-end font-lab-mono">
                    {cat ?? '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  const extraTheorySlot = (
    <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
      <table className="w-full text-xs">
        <thead className="bg-slate-50 text-slate-700 font-extrabold border-b border-slate-200">
          <tr>
            <th className="py-2 px-3 text-start">{isAr ? 'القرص' : 'Disc'}</th>
            <th className="py-2 px-2 text-center text-rose-700">
              {isAr ? 'مقاوم (R)' : 'R (mm)'}
            </th>
            <th className="py-2 px-2 text-center text-amber-700">
              {isAr ? 'متوسط (I)' : 'I (mm)'}
            </th>
            <th className="py-2 px-2 text-center text-emerald-700">
              {isAr ? 'حساس (S)' : 'S (mm)'}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 font-bold text-slate-800">
          {ANTIBIOTIC_DISCS.map((d) => (
            <tr key={d.id}>
              <td className="py-2 px-3">
                <span dir="ltr" className="font-lab-mono font-extrabold">
                  {d.code}
                </span>
                <span className="text-[11px] text-slate-500 ms-1.5">
                  {isAr ? d.nameAr : d.nameEn}
                </span>
              </td>
              <td dir="ltr" className="py-2 px-2 text-center font-lab-mono text-rose-700 tabular-nums">
                ≤ {d.rMaxMm}
              </td>
              <td dir="ltr" className="py-2 px-2 text-center font-lab-mono text-amber-700 tabular-nums">
                {d.iMinMm}–{d.iMaxMm}
              </td>
              <td dir="ltr" className="py-2 px-2 text-center font-lab-mono text-emerald-700 tabular-nums">
                ≥ {d.sMinMm}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <UnifiedLabPadModal
      open={open}
      labId="kirby-bauer-ast"
      onClose={onClose}
      completedStepIds={completedStepIds}
      extraMissionsSlot={extraMissionsSlot}
      extraTheorySlot={extraTheorySlot}
      testId="kirby-labpad-modal"
    />
  );
}

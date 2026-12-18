import React from 'react';
import {
  ELISA_REQUIRED_WASH_CYCLES,
  SandwichElisaState,
  computeElisaOpticalDensities,
} from '../../engine/sandwichElisaEngine';
import { useI18n } from '../../i18n/I18nContext';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

export interface SandwichElisaLabPadModalProps {
  open: boolean;
  state: SandwichElisaState;
  onClose: () => void;
}

export function SandwichElisaLabPadModal({
  open,
  state,
  onClose,
}: SandwichElisaLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const od = computeElisaOpticalDensities(state);

  const liveWellLogSlot = (
    <div className="space-y-3 pt-1">
      <div className="grid grid-cols-2 gap-2.5 text-xs font-bold">
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
          <div className="text-slate-500 text-[11px]">
            {isAr ? 'نظافة أطراف الماصة' : 'Pipette Tip Hygiene'}
          </div>
          <div
            className={`mt-1 font-extrabold ${
              state.ncCrossContaminated
                ? 'text-rose-600'
                : state.tipReuseViolations > 0
                  ? 'text-amber-600'
                  : 'text-emerald-600'
            }`}
          >
            {state.ncCrossContaminated
              ? isAr
                ? 'تلوث متبادل في NC!'
                : 'NC Cross-Contaminated!'
              : state.tipReuseViolations > 0
                ? isAr
                  ? `${state.tipReuseViolations} إعادة استخدام طرف`
                  : `${state.tipReuseViolations} tip reuse(s)`
                : isAr
                  ? 'أطراف معقّمة جديدة ✓'
                  : 'Fresh Sterile Tips ✓'}
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
          <div className="text-slate-500 text-[11px]">
            {isAr ? 'دورات الغسيل (Wash Buffer)' : 'Wash Buffer Cycles'}
          </div>
          <div
            dir="ltr"
            className={`mt-1 font-lab-mono text-base font-extrabold tabular-nums ${
              state.washCycles >= ELISA_REQUIRED_WASH_CYCLES
                ? 'text-emerald-600'
                : 'text-amber-600'
            }`}
          >
            {state.washCycles} / {ELISA_REQUIRED_WASH_CYCLES}
          </div>
        </div>
      </div>

      {state.readerScanComplete && (
        <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-600 font-extrabold border-b border-slate-200">
              <tr>
                <th className="py-2 px-3 text-start">{isAr ? 'البئر' : 'Well'}</th>
                <th className="py-2 px-3 text-end" dir="ltr">
                  OD 450 nm
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-bold">
              {(
                [
                  { id: 'Blank', val: od.blank },
                  { id: 'NC', val: od.nc },
                  { id: 'PC', val: od.pc },
                  { id: 'S', val: od.sample },
                ] as const
              ).map((row) => (
                <tr key={row.id}>
                  <td className="py-2 px-3 text-slate-800">{row.id}</td>
                  <td
                    dir="ltr"
                    className="py-2 px-3 text-end font-lab-mono tabular-nums text-sky-700"
                  >
                    {row.val.toFixed(3)}
                  </td>
                </tr>
              ))}
              <tr className="bg-sky-50/60">
                <td className="py-2 px-3 font-extrabold text-sky-900">
                  {isAr ? 'العتبة (Cut-Off)' : 'Cut-Off (NC + 0.15)'}
                </td>
                <td
                  dir="ltr"
                  className="py-2 px-3 text-end font-lab-mono font-extrabold text-sky-800 tabular-nums"
                >
                  {od.cutOff.toFixed(3)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  return (
    <UnifiedLabPadModal
      open={open}
      labId="sandwich-elisa"
      onClose={onClose}
      testId="elisa-labpad-modal"
      extraMissionsSlot={liveWellLogSlot}
    />
  );
}

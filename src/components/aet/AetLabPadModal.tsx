import React from 'react';
import {
  AET_CATEGORIES,
  AET_DAYS,
  AET_OFFICIAL_STRAINS,
  AetState,
} from '../../engine/aetEngine';
import { Language } from '../../types/lab';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

interface AetLabPadModalProps {
  open: boolean;
  lang: Language;
  state: AetState;
  onClose: () => void;
}

export const AetLabPadModal: React.FC<AetLabPadModalProps> = ({
  open,
  lang,
  state,
  onClose,
}) => {
  const isAr = lang === 'ar';
  const profile = AET_CATEGORIES[state.categoryId];

  const liveLogSlot = (
    <div className="space-y-3 pt-1">
      <div className="rounded-2xl bg-slate-900 text-white p-3.5 space-y-1">
        <div className="text-[11px] font-bold text-sky-300" dir="ltr">
          {profile.categoryCode}
        </div>
        <div className="text-xs sm:text-sm font-extrabold">
          {profile.productName[lang]}
        </div>
        <div className="text-[11px] text-slate-300">
          {isAr ? 'نظام الحفظ: ' : 'Preservative: '}
          {profile.preservativeSystem[lang]}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
        <table className="w-full text-xs text-start border-collapse">
          <thead className="bg-slate-100 text-slate-700">
            <tr>
              <th className="p-2.5 font-bold">{isAr ? 'اليوم' : 'Timepoint'}</th>
              <th className="p-2.5 font-bold">
                {isAr ? 'معادلة D/E' : 'D/E Neutralized'}
              </th>
              <th className="p-2.5 font-bold font-lab-mono" dir="ltr">
                P. aeruginosa
              </th>
              <th className="p-2.5 font-bold font-lab-mono" dir="ltr">
                C. albicans
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 font-lab-mono tabular-nums">
            {AET_DAYS.map((d) => {
              const ds = state.days[d];
              return (
                <tr key={d}>
                  <td dir="ltr" className="p-2.5 font-bold text-slate-900">
                    Day {d}
                  </td>
                  <td className="p-2.5 font-sans">
                    {ds.deNeutralized
                      ? isAr
                        ? 'مكتمل ✓'
                        : 'Done ✓'
                      : isAr
                        ? 'قيد الانتظار'
                        : 'Pending'}
                  </td>
                  <td dir="ltr" className="p-2.5 text-teal-700 font-bold">
                    {ds.plated ? `${state.curves.pa[d].toFixed(1)} log` : '—'}
                  </td>
                  <td dir="ltr" className="p-2.5 text-amber-700 font-bold">
                    {ds.plated ? `${state.curves.ca[d].toFixed(1)} log` : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  const compendialTablesSlot = (
    <div className="space-y-3 pt-1">
      <div className="overflow-x-auto rounded-2xl border border-slate-200">
        <table className="w-full text-xs text-start border-collapse">
          <thead className="bg-slate-900 text-white">
            <tr>
              <th className="p-2.5 font-bold">{isAr ? 'الفئة' : 'Category'}</th>
              <th className="p-2.5 font-bold">{isAr ? 'البكتيريا' : 'Bacteria'}</th>
              <th className="p-2.5 font-bold">
                {isAr ? 'الخمائر والأعفان' : 'Yeast & Mold'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            <tr className={state.categoryId === 'cat1' ? 'bg-sky-50/70' : ''}>
              <td className="p-2.5 font-extrabold text-slate-900">
                Cat 1 · {isAr ? 'حقن / قطرات عينية' : 'Injections / Ophthalmics'}
              </td>
              <td dir="ltr" className="p-2.5 font-lab-mono">
                D7 ≥ 1.0 log · D14 ≥ 3.0 log · D28 NI vs D14
              </td>
              <td dir="ltr" className="p-2.5 font-lab-mono">
                NI at D7, D14, D28 vs D0
              </td>
            </tr>
            <tr>
              <td className="p-2.5 font-extrabold text-slate-900">
                Cat 2 · {isAr ? 'موضعي / أنفي' : 'Topical / Nasal'}
              </td>
              <td dir="ltr" className="p-2.5 font-lab-mono">
                D14 ≥ 2.0 log · D28 NI vs D14
              </td>
              <td dir="ltr" className="p-2.5 font-lab-mono">
                NI at D14 & D28 vs D0
              </td>
            </tr>
            <tr className={state.categoryId === 'cat3' ? 'bg-amber-50/70' : ''}>
              <td className="p-2.5 font-extrabold text-slate-900">
                Cat 3 · {isAr ? 'فموي / شراب' : 'Oral Liquids / Syrups'}
              </td>
              <td dir="ltr" className="p-2.5 font-lab-mono">
                D14 ≥ 1.0 log · D28 NI vs D14
              </td>
              <td dir="ltr" className="p-2.5 font-lab-mono">
                NI at D14 & D28 vs D0
              </td>
            </tr>
            <tr>
              <td className="p-2.5 font-extrabold text-slate-900">
                Cat 4 · {isAr ? 'مضادات الحموضة' : 'Antacids'}
              </td>
              <td dir="ltr" className="p-2.5 font-lab-mono">
                NI at D14 & D28 vs D0
              </td>
              <td dir="ltr" className="p-2.5 font-lab-mono">
                NI at D14 & D28 vs D0
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
        {AET_OFFICIAL_STRAINS.map((st) => (
          <div
            key={st.id}
            className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div>
              <span className="font-extrabold italic text-slate-900" dir="ltr">
                {st.name}
              </span>{' '}
              <span dir="ltr" className="font-lab-mono font-bold text-sky-700">
                ({st.atcc})
              </span>
              <div className="text-[11px] text-slate-500">{st.role[lang]}</div>
            </div>
            <span dir="ltr" className="font-lab-mono font-bold text-slate-600">
              {st.medium}
            </span>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <UnifiedLabPadModal
      open={open}
      labId="antimicrobial-effectiveness-test"
      onClose={onClose}
      testId="aet-labpad-modal"
      extraMissionsSlot={liveLogSlot}
      extraTheorySlot={compendialTablesSlot}
    />
  );
};

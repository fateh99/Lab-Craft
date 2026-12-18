import React from 'react';
import {
  IMVIC_ORGANISM_LIST,
  ImvicTsiState,
  REQUIRED_REAGENT_DROPS,
  countInoculatedTubes,
  getImvicOrganismProfile,
} from '../../engine/imvicTsiEngine';
import { useI18n } from '../../i18n/I18nContext';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

export interface ImvicTsiLabPadModalProps {
  open: boolean;
  state: ImvicTsiState;
  onClose: () => void;
}

export function ImvicTsiLabPadModal({
  open,
  state,
  onClose,
}: ImvicTsiLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const profile = getImvicOrganismProfile(state.targetOrganism);
  const inoculatedCount = countInoculatedTubes(state);

  const completedStepIds: string[] = [];
  if (inoculatedCount >= 5) {
    completedStepIds.push('inoculate-imvic-tsi');
  }
  if (
    state.incubationComplete &&
    state.kovacsDrops >= REQUIRED_REAGENT_DROPS &&
    state.mrDrops >= REQUIRED_REAGENT_DROPS &&
    state.barrittsADrops >= REQUIRED_REAGENT_DROPS &&
    state.barrittsBDrops >= REQUIRED_REAGENT_DROPS &&
    state.vpAerationPct >= 100
  ) {
    completedStepIds.push('incubate-add-reagents');
  }
  if (state.selectedOrganism !== null && state.submitted) {
    completedStepIds.push('interpret-tsi-imvic');
  }

  const techniqueFlags =
    state.asepticViolations +
    state.hotKillCount +
    state.citrateStabMistakes +
    state.reagentOrderViolations +
    state.wrongTubeViolations;

  const extraMissionsSlot = (
    <div className="space-y-2.5 pt-1 text-xs">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
          <div className="text-slate-500 font-bold">
            {isAr ? 'رمز العينة' : 'Sample Code'}
          </div>
          <div dir="ltr" className="font-lab-mono font-extrabold text-sm text-sky-700 mt-0.5">
            {profile.sampleCode}
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
          <div className="text-slate-500 font-bold">
            {isAr ? 'الأنابيب الملقّحة' : 'Tubes Inoculated'}
          </div>
          <div dir="ltr" className="font-lab-mono font-extrabold text-sm text-slate-900 mt-0.5 tabular-nums">
            {inoculatedCount} / 5
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
          <div className="text-slate-500 font-bold">
            {isAr ? 'الحضن 35–37 °C' : 'Incubation'}
          </div>
          <div className="font-extrabold text-sm text-emerald-700 mt-0.5">
            {state.incubationComplete
              ? isAr
                ? 'مكتمل ✓'
                : 'Complete ✓'
              : isAr
                ? 'بانتظار الحضن'
                : 'Pending'}
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
          <div className="text-slate-500 font-bold">
            {isAr ? 'مخالفات التقنية' : 'Technique Flags'}
          </div>
          <div dir="ltr" className="font-lab-mono font-extrabold text-sm text-rose-700 mt-0.5 tabular-nums">
            {techniqueFlags}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100 bg-white">
        <div className="px-3 py-2 flex items-center justify-between">
          <span className="font-bold text-slate-700">Kovac&apos;s → Tryptone</span>
          <span dir="ltr" className="font-lab-mono font-extrabold text-slate-900 tabular-nums">
            {state.kovacsDrops}/{REQUIRED_REAGENT_DROPS}
          </span>
        </div>
        <div className="px-3 py-2 flex items-center justify-between">
          <span className="font-bold text-slate-700">Methyl Red → MR</span>
          <span dir="ltr" className="font-lab-mono font-extrabold text-slate-900 tabular-nums">
            {state.mrDrops}/{REQUIRED_REAGENT_DROPS}
          </span>
        </div>
        <div className="px-3 py-2 flex items-center justify-between">
          <span className="font-bold text-slate-700">Barritt&apos;s A → B → VP</span>
          <span dir="ltr" className="font-lab-mono font-extrabold text-slate-900 tabular-nums">
            A:{state.barrittsADrops}/5 · B:{state.barrittsBDrops}/5 · O₂:{Math.round(state.vpAerationPct)}%
          </span>
        </div>
      </div>
    </div>
  );

  const extraTheorySlot = (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
      <table className="w-full text-xs text-start border-collapse">
        <thead className="bg-slate-900 text-white font-extrabold">
          <tr>
            <th className="p-2.5 text-start">
              {isAr ? 'الكائن المرجعي' : 'Reference Organism'}
            </th>
            <th className="p-2.5 text-center" dir="ltr">I</th>
            <th className="p-2.5 text-center" dir="ltr">M</th>
            <th className="p-2.5 text-center" dir="ltr">Vi</th>
            <th className="p-2.5 text-center" dir="ltr">C</th>
            <th className="p-2.5 text-center" dir="ltr">TSI</th>
            <th className="p-2.5 text-center" dir="ltr">Gas</th>
            <th className="p-2.5 text-center" dir="ltr">H₂S</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 bg-white">
          {IMVIC_ORGANISM_LIST.map((org) => (
            <tr key={org.id} className="hover:bg-sky-50/50">
              <td className="p-2.5">
                <div className="font-extrabold text-slate-900 italic">{org.nameEn}</div>
                <div dir="ltr" className="font-lab-mono text-[11px] text-sky-700 font-bold">
                  {org.atccStrain} · {org.standardRef}
                </div>
              </td>
              <td dir="ltr" className="p-2.5 text-center font-lab-mono font-extrabold">
                {org.imvic.I}
              </td>
              <td dir="ltr" className="p-2.5 text-center font-lab-mono font-extrabold">
                {org.imvic.M}
              </td>
              <td dir="ltr" className="p-2.5 text-center font-lab-mono font-extrabold">
                {org.imvic.Vi}
              </td>
              <td dir="ltr" className="p-2.5 text-center font-lab-mono font-extrabold">
                {org.imvic.C}
              </td>
              <td dir="ltr" className="p-2.5 text-center font-lab-mono font-extrabold text-sky-800">
                {org.tsi.slantButt}
              </td>
              <td dir="ltr" className="p-2.5 text-center font-lab-mono font-extrabold">
                {org.tsi.gas}
              </td>
              <td dir="ltr" className="p-2.5 text-center font-lab-mono font-extrabold">
                {org.tsi.h2s}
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
      labId="imvic-tsi-id"
      onClose={onClose}
      completedStepIds={completedStepIds}
      extraMissionsSlot={extraMissionsSlot}
      extraTheorySlot={extraTheorySlot}
      testId="imvic-labpad-modal"
    />
  );
}

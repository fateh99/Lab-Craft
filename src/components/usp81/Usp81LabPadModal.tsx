import React from 'react';
import {
  USP81_WELL_SPECS,
  Usp81State,
  getUsp81Profile,
} from '../../engine/usp81Engine';
import { useI18n } from '../../i18n/I18nContext';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

export interface Usp81LabPadModalProps {
  open: boolean;
  state: Usp81State;
  onClose: () => void;
}

export function Usp81LabPadModal({ open, state, onClose }: Usp81LabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const profile = getUsp81Profile(state.mode);

  const preparedDilutionsCount =
    (state.preparedStandards.S3 ? 1 : 0) +
    (state.preparedStandards.S2 ? 1 : 0) +
    (state.preparedStandards.S1 ? 1 : 0);

  const filledWellsCount = state.punchedWells.filter((w) => w.filledVolUl >= 100).length;

  const completedStepIds: string[] = [];
  if (
    state.weighedMg >= 39.5 &&
    state.weighedMg <= 40.5 &&
    preparedDilutionsCount === 3 &&
    state.punchedWells.length >= 4 &&
    filledWellsCount >= 4
  ) {
    completedStepIds.push('dose-2plus2-wells');
  }
  if (state.incubationComplete) {
    completedStepIds.push('incubate-zones');
  }
  if (state.submitted) {
    completedStepIds.push('measure-compute-potency');
  }

  const extraMissionsSlot = (
    <div className="space-y-2.5 pt-1 text-xs">
      <div className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 font-extrabold text-sky-900">
        {isAr
          ? `${profile.drugAr} · ${profile.atccStrain} · ${profile.batchCode}`
          : `${profile.drugEn} · ${profile.atccStrain} · Batch ${profile.batchCode}`}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
          <div className="text-[11px] font-bold text-slate-500">
            {isAr ? 'الوزن التحليلي / المحلول الأم' : 'Analytical Weight / Stock'}
          </div>
          <div dir="ltr" className="font-lab-mono text-sm font-extrabold text-slate-900 tabular-nums">
            {state.weighedMg.toFixed(1)} mg · {state.stockConcUgPerMl.toFixed(0)} µg/mL
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
          <div className="text-[11px] font-bold text-slate-500">
            {isAr ? 'التخفيفات القياسية المحضّرة' : 'Prepared 1:2 Standards'}
          </div>
          <div dir="ltr" className="font-lab-mono text-sm font-extrabold text-slate-900 tabular-nums">
            {preparedDilutionsCount}/3 (S3 · S2 · S1)
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
          <div className="text-[11px] font-bold text-slate-500">
            {isAr ? 'الآبار المحفورة / المعبّأة' : 'Punched / Filled Wells'}
          </div>
          <div dir="ltr" className="font-lab-mono text-sm font-extrabold text-slate-900 tabular-nums">
            {state.punchedWells.length}/4 · {filledWellsCount}/4
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
          <div className="text-[11px] font-bold text-slate-500">
            {isAr ? 'مخالفات التلوث / التباعد' : 'Carryover / Spacing Alerts'}
          </div>
          <div dir="ltr" className="font-lab-mono text-sm font-extrabold text-slate-900 tabular-nums">
            {state.dilutionCarryoverCount + state.crossContaminationCount} · {state.spacingViolations}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
        <table className="w-full text-xs font-lab-mono">
          <thead className="bg-slate-100 text-slate-700 font-extrabold">
            <tr>
              <th className="py-2 px-3 text-start">{isAr ? 'البئر' : 'Well'}</th>
              <th className="py-2 px-3 text-start">{isAr ? 'التركيز' : 'Conc.'}</th>
              <th className="py-2 px-3 text-start">{isAr ? 'القطر المسجّل' : 'Logged D'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-slate-800">
            {USP81_WELL_SPECS.map((spec) => (
              <tr key={spec.id}>
                <td className="py-2 px-3 font-extrabold">{spec.id}</td>
                <td className="py-2 px-3">
                  {spec.concUgPerMl} µg/mL {spec.isUnknown ? '(Lbl)' : ''}
                </td>
                <td className="py-2 px-3 font-bold tabular-nums">
                  {state.loggedMm[spec.id] !== null ? `${state.loggedMm[spec.id]} mm` : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const extraTheorySlot = (
    <div className="rounded-2xl border border-slate-200 overflow-x-auto bg-white">
      <table className="w-full text-xs">
        <thead className="bg-slate-100 text-slate-700 font-extrabold">
          <tr>
            <th className="py-2 px-2.5 text-start">{isAr ? 'المضاد والسلالة' : 'Drug & ATCC Strain'}</th>
            <th className="py-2 px-2.5 text-start">{isAr ? 'الوسط و pH' : 'Medium & pH'}</th>
            <th className="py-2 px-2.5 text-start">{isAr ? 'الممدّد والحضن' : 'Diluent & Incubation'}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 font-medium text-slate-700">
          <tr>
            <td className="py-2 px-2.5">
              <div className="font-extrabold text-sky-800">Gentamicin</div>
              <div className="text-[11px]">
                <em>S. epidermidis</em> <span className="font-lab-mono font-bold">ATCC 12228</span>
              </div>
            </td>
            <td className="py-2 px-2.5 font-lab-mono">Medium No. 11 (pH 8.0)</td>
            <td className="py-2 px-2.5">
              <div>Buffer No. 3 (pH 8.0)</div>
              <div className="font-lab-mono text-[11px] text-slate-500">32–35 °C · 16–18 h</div>
            </td>
          </tr>
          <tr>
            <td className="py-2 px-2.5">
              <div className="font-extrabold text-amber-800">Nystatin</div>
              <div className="text-[11px]">
                <em>S. cerevisiae</em> <span className="font-lab-mono font-bold">ATCC 2601</span>
              </div>
            </td>
            <td className="py-2 px-2.5 font-lab-mono">Medium No. 19 (pH 6.0)</td>
            <td className="py-2 px-2.5">
              <div>DMF → Buffer No. 6 (pH 6.0)</div>
              <div className="font-lab-mono text-[11px] text-slate-500">29–31 °C · 18–24 h</div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );

  return (
    <UnifiedLabPadModal
      open={open}
      labId="usp81-well-diffusion"
      onClose={onClose}
      completedStepIds={completedStepIds}
      extraMissionsSlot={extraMissionsSlot}
      extraTheorySlot={extraTheorySlot}
      testId="usp81-labpad-modal"
    />
  );
}

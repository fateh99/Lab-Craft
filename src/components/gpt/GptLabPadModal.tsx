import React from 'react';
import { Language } from '../../types/lab';
import { GPT_TRACKS, GptState } from '../../engine/gptEngine';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

interface GptLabPadModalProps {
  open: boolean;
  lang: Language;
  state: GptState;
  onClose: () => void;
}

export const GptLabPadModal: React.FC<GptLabPadModalProps> = ({
  open,
  lang,
  state,
  onClose,
}) => {
  const isAr = lang === 'ar';
  const profile = GPT_TRACKS[state.trackId];

  const completedStepIds: string[] = [];
  if (state.plates.test.spreadDone && state.plates.control.spreadDone) {
    completedStepIds.push('verify-inoculum-dose');
  }
  if (state.incubated) {
    completedStepIds.push('incubate-strains');
  }
  if (state.submitted) {
    completedStepIds.push('compute-recovery-ratio');
  }

  const sopAlerts =
    state.negInoculationViolations +
    state.tipReuseViolations +
    state.spreaderReuseViolations;

  const extraMissionsSlot = (
    <div className="space-y-2.5 pt-1">
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2">
          <div className="text-[11px] font-bold text-slate-500">
            {isAr ? 'الوسط النشط' : 'Active Track'}
          </div>
          <div dir="ltr" className="font-lab-mono font-extrabold text-slate-900">
            {profile.mediumCode}
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2">
          <div className="text-[11px] font-bold text-slate-500">
            {isAr ? 'السلالة' : 'ATCC Strain'}
          </div>
          <div dir="ltr" className="font-lab-mono font-extrabold text-sky-700">
            {profile.atccCode}
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2">
          <div className="text-[11px] font-bold text-slate-500">
            {isAr ? 'تنبيهات SOP' : 'SOP Alerts'}
          </div>
          <div dir="ltr" className="font-lab-mono font-extrabold text-amber-700 tabular-nums">
            {sopAlerts}
          </div>
        </div>
      </div>

      {state.logs.length > 0 && (
        <div className="space-y-1.5">
          {state.logs.slice(-6).map((entry) => (
            <div
              key={entry.id}
              className={`rounded-xl px-3 py-2 border text-xs font-semibold ${
                entry.severity === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : entry.severity === 'warning'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              {entry.text[lang]}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const extraTheorySlot = (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
      <table className="w-full text-xs border-collapse">
        <thead className="bg-slate-100 text-slate-800">
          <tr>
            <th className="p-2.5 text-start font-extrabold border-b border-slate-200">
              {isAr ? 'الوسط الغذائي' : 'Medium'}
            </th>
            <th className="p-2.5 text-start font-extrabold border-b border-slate-200">
              {isAr ? 'سلالات ATCC الدستورية' : 'Official ATCC Strains'}
            </th>
            <th className="p-2.5 text-start font-extrabold border-b border-slate-200">
              {isAr ? 'ظروف الحضن' : 'Incubation'}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          <tr>
            <td className="p-2.5 font-extrabold text-slate-900">TSA (SCDA)</td>
            <td className="p-2.5">
              <em>S. aureus</em> ATCC 6538 · <em>B. subtilis</em> ATCC 6633 ·{' '}
              <em>P. aeruginosa</em> ATCC 9027
            </td>
            <td className="p-2.5 font-lab-mono" dir="ltr">
              30–35 °C · ≤ 3 d
            </td>
          </tr>
          <tr>
            <td className="p-2.5 font-extrabold text-slate-900">SDA</td>
            <td className="p-2.5">
              <em>C. albicans</em> ATCC 10231 · <em>A. brasiliensis</em> ATCC 16404
            </td>
            <td className="p-2.5 font-lab-mono" dir="ltr">
              20–25 °C · ≤ 5 d
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );

  return (
    <UnifiedLabPadModal
      open={open}
      labId="growth-promotion-test"
      onClose={onClose}
      completedStepIds={completedStepIds}
      extraMissionsSlot={extraMissionsSlot}
      extraTheorySlot={extraTheorySlot}
      testId="gpt-labpad-modal"
    />
  );
};

import React from 'react';
import { MIC_TRACKS, MicMicrodilutionState } from '../../engine/micMicrodilutionEngine';
import { useI18n } from '../../i18n/I18nContext';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

export interface MicLabPadModalProps {
  open: boolean;
  onClose: () => void;
  state: MicMicrodilutionState;
}

export function MicLabPadModal({ open, onClose, state }: MicLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const track = MIC_TRACKS[state.trackId];

  const brothCount = state.wells.filter((w) => w.hasCamhb).length;
  const inocCount = state.wells.filter((w) => w.inoculated).length;

  const completedStepIds: string[] = [];
  if (brothCount >= 12 && state.wells[0]?.hasAntibiotic) {
    completedStepIds.push('load-camhb-and-drug');
  }
  if (state.serialCursor >= 10 && state.final50DiscardedToWaste) {
    completedStepIds.push('serial-dilute-and-discard');
  }
  if (inocCount >= 11 && state.plateSealed && state.plateIncubated) {
    completedStepIds.push('inoculate-and-seal');
  }
  if (state.selectedMicWellIndex !== null && state.submitted) {
    completedStepIds.push('mirror-read-mic');
  }

  const extraMissionsSlot = (
    <div className="rounded-xl bg-teal-50 border border-teal-200 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
      <span className="font-extrabold text-teal-950">{track.title[lang]}</span>
      <span dir="ltr" className="font-lab-mono font-extrabold text-teal-800 shrink-0">
        QC: {track.qcStrain}
      </span>
    </div>
  );

  const extraTheorySlot = (
    <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
      <table className="w-full text-xs">
        <thead className="bg-slate-100 text-slate-800 font-extrabold">
          <tr>
            <th className="p-2.5 text-start">{isAr ? 'الجرثوم / المضاد' : 'Organism / Agent'}</th>
            <th className="p-2.5 text-center" dir="ltr">S</th>
            <th className="p-2.5 text-center" dir="ltr">I</th>
            <th className="p-2.5 text-center" dir="ltr">R</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 font-lab-mono">
          <tr>
            <td className="p-2.5 font-sans font-bold text-slate-900">
              S. aureus / Vancomycin (24 h)
            </td>
            <td className="p-2.5 text-center text-emerald-700 font-extrabold" dir="ltr">≤ 2</td>
            <td className="p-2.5 text-center text-amber-700 font-extrabold" dir="ltr">4–8</td>
            <td className="p-2.5 text-center text-rose-700 font-extrabold" dir="ltr">≥ 16</td>
          </tr>
          <tr>
            <td className="p-2.5 font-sans font-bold text-slate-900">
              E. coli / Meropenem (16–20 h)
            </td>
            <td className="p-2.5 text-center text-emerald-700 font-extrabold" dir="ltr">≤ 1</td>
            <td className="p-2.5 text-center text-amber-700 font-extrabold" dir="ltr">2</td>
            <td className="p-2.5 text-center text-rose-700 font-extrabold" dir="ltr">≥ 4</td>
          </tr>
        </tbody>
      </table>
    </div>
  );

  return (
    <UnifiedLabPadModal
      open={open}
      labId="mic-broth-microdilution"
      onClose={onClose}
      completedStepIds={completedStepIds}
      extraMissionsSlot={extraMissionsSlot}
      extraTheorySlot={extraTheorySlot}
      testId="mic-labpad-modal"
    />
  );
}

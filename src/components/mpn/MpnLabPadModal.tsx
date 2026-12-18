import React from 'react';
import { Language } from '../../types/lab';
import { MPN_TRACKS, MpnState } from '../../engine/mpnEngine';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

interface MpnLabPadModalProps {
  open: boolean;
  lang: Language;
  state: MpnState;
  onClose: () => void;
}

export const MpnLabPadModal: React.FC<MpnLabPadModalProps> = ({
  open,
  lang,
  state,
  onClose,
}) => {
  const isAr = lang === 'ar';
  const track = MPN_TRACKS[state.trackId];

  const inoculatedCount = state.tubes.filter((t) => t.inoculated).length;
  const confirmedCount = state.tubes.filter((t) => t.bglbInoculated).length;

  const completedStepIds: string[] = [];
  if (inoculatedCount >= 9) {
    completedStepIds.push('inoculate-3x3-durham');
  }
  if (state.lstIncubated && confirmedCount > 0 && state.bglbIncubated) {
    completedStepIds.push('incubate-confirm-bglb');
  }
  if (state.bglbIncubated && state.selectedVerdict !== null && state.selectedMpnResult !== null) {
    completedStepIds.push('read-mpn-code');
  }

  const extraMissionsSlot = (
    <div className="space-y-3 pt-1">
      <div className="rounded-xl bg-slate-900 text-white p-3 space-y-1">
        <div dir="ltr" className="text-xs font-lab-mono font-bold text-sky-300">
          {track.standardCode}
        </div>
        <div className="text-sm font-extrabold">{track.sampleName[lang]}</div>
        <div className="text-xs text-slate-300">{track.qcLimitText[lang]}</div>
      </div>

      <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
        <table className="w-full text-xs text-start border-collapse">
          <thead className="bg-slate-100 text-slate-700">
            <tr>
              <th className="p-2 font-bold">{isAr ? 'الأنبوب' : 'Tube'}</th>
              <th className="p-2 font-bold">{isAr ? 'التخفيف' : 'Set'}</th>
              <th className="p-2 font-bold">{isAr ? 'LST الاحتمالي' : 'LST Presumptive'}</th>
              <th className="p-2 font-bold">{isAr ? 'BGLB 2% المؤكَّد' : 'BGLB 2% Confirmed'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 font-lab-mono tabular-nums">
            {state.tubes.map((t) => {
              const setSpec = track.sets[t.setIndex];
              return (
                <tr key={t.id}>
                  <td dir="ltr" className="p-2 font-bold text-slate-900">
                    {t.id.toUpperCase()}
                  </td>
                  <td dir="ltr" className="p-2 text-slate-600">
                    {setSpec.shortLabel}
                  </td>
                  <td dir="ltr" className="p-2">
                    {!state.lstIncubated
                      ? t.inoculated
                        ? 'Inoc.'
                        : '—'
                      : t.isPresumptivePositive
                        ? `Gas ${t.lstGasPct}% (+)`
                        : t.lstTurbid
                          ? 'Turbid / No Gas (−)'
                          : 'Clear (−)'}
                  </td>
                  <td dir="ltr" className="p-2 font-bold">
                    {!state.bglbIncubated
                      ? t.bglbInoculated
                        ? 'Inoc.'
                        : '—'
                      : t.isConfirmedPositive
                        ? `Gas ${t.bglbGasPct}% (+)`
                        : t.isFalsePositiveSuppressed
                          ? 'Inhibited (−)'
                          : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <UnifiedLabPadModal
      open={open}
      labId="mpn-coliform-detection"
      onClose={onClose}
      completedStepIds={completedStepIds}
      extraMissionsSlot={extraMissionsSlot}
      testId="mpn-labpad-modal"
    />
  );
};

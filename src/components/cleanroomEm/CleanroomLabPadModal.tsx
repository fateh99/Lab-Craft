import React from 'react';
import {
  CLEANROOM_ZONES,
  CleanroomZoneId,
  ISO_ANNEX1_REFERENCE_TABLE,
} from '../../engine/cleanroomEmEngine';
import { useI18n } from '../../i18n/I18nContext';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

interface CleanroomLabPadModalProps {
  open: boolean;
  onClose: () => void;
  zoneId: CleanroomZoneId;
}

export function CleanroomLabPadModal({
  open,
  onClose,
  zoneId,
}: CleanroomLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const activeZone = CLEANROOM_ZONES[zoneId];

  const zoneAndLimitsSlot = (
    <div className="space-y-3 pt-1">
      <div className="rounded-2xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-extrabold text-sky-900">
          {isAr ? 'المنطقة النشطة حالياً' : 'Active Cleanroom Zone'}
        </span>
        <span dir="ltr" className="font-lab-mono text-xs font-extrabold text-sky-800">
          {activeZone.shortCode} · ΔP +{activeZone.differentialPressurePa} Pa
        </span>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200">
        <table className="w-full text-[11px] sm:text-xs border-collapse">
          <thead>
            <tr className="bg-slate-900 text-white">
              <th className="py-2 px-2.5 text-start font-bold">EU GMP</th>
              <th className="py-2 px-2 text-center font-bold">ISO 14644</th>
              <th className="py-2 px-2 text-center font-bold">USP &lt;1116&gt; CRR</th>
              <th className="py-2 px-2 text-center font-bold">Active Air</th>
              <th className="py-2 px-2 text-center font-bold">Settle (4 h)</th>
              <th className="py-2 px-2 text-center font-bold">RODAC</th>
              <th className="py-2 px-2 text-center font-bold" dir="ltr">
                5-Finger Glove
              </th>
            </tr>
          </thead>
          <tbody>
            {ISO_ANNEX1_REFERENCE_TABLE.map((row) => (
              <tr key={row.grade} className="border-t border-slate-100 even:bg-slate-50/70">
                <td className="py-2 px-2.5 font-extrabold text-slate-900" dir="ltr">
                  {row.grade}
                </td>
                <td className="py-2 px-2 text-center font-lab-mono font-bold text-sky-700" dir="ltr">
                  {row.iso}
                </td>
                <td className="py-2 px-2 text-center font-lab-mono font-bold text-teal-700" dir="ltr">
                  {row.crr}
                </td>
                <td className="py-2 px-2 text-center font-lab-mono" dir="ltr">
                  {row.activeAir}
                </td>
                <td className="py-2 px-2 text-center font-lab-mono" dir="ltr">
                  {row.settle}
                </td>
                <td className="py-2 px-2 text-center font-lab-mono" dir="ltr">
                  {row.rodac}
                </td>
                <td className="py-2 px-2 text-center font-lab-mono" dir="ltr">
                  {row.glove}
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
      labId="cleanroom-em-usp1116"
      onClose={onClose}
      testId="cleanroom-labpad-modal"
      extraTheorySlot={zoneAndLimitsSlot}
    />
  );
}

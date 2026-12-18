import React from 'react';
import {
  SALMONELLA_MATRICES,
  SalmonellaState,
} from '../../engine/salmonellaIsoEngine';
import { useI18n } from '../../i18n/I18nContext';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

export interface SalmonellaLabPadModalProps {
  open: boolean;
  onClose: () => void;
  state: SalmonellaState;
}

export function SalmonellaLabPadModal({
  open,
  onClose,
  state,
}: SalmonellaLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const matrix = SALMONELLA_MATRICES[state.matrixId];

  const completedStepIds: string[] = [];
  if (state.weightConfirmed && state.bpwIncubated) {
    completedStepIds.push('pre-enrichment-bpw');
  }
  if (state.rvsInIncubator && state.mkttnInIncubator) {
    completedStepIds.push('selective-enrichment-415');
  }
  if (state.xldIncubated && state.confirmationRun && state.submitted) {
    completedStepIds.push('xld-tsi-urea-confirm');
  }

  const extraMissionsSlot = (
    <div className="space-y-2.5 pt-1">
      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
        <span className="font-bold text-slate-600">
          {isAr ? 'مصفوفة العينة' : 'Sample Matrix'}
        </span>
        <span className="font-extrabold text-slate-900">{matrix.title[lang]}</span>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        {[
          {
            label: isAr ? 'الوزن (25.0 g في BPW)' : 'Sample Weight (25.0 g)',
            val: `${state.sampleWeightGrams.toFixed(1)} g`,
            ok: state.weightConfirmed,
          },
          {
            label: isAr ? 'الإثراء الأولي BPW (37 °C)' : 'BPW Pre-Enrichment (37 °C)',
            val: state.bpwIncubated ? '18 h ✓' : `${state.homogenizePct}%`,
            ok: state.bpwIncubated,
          },
          {
            label: 'RVS (0.1 mL @ 41.5 °C)',
            val: state.rvsInIncubator ? '41.5 °C ✓' : state.rvsInoculated ? '0.1 mL ✓' : 'Pending',
            ok: state.rvsInIncubator,
          },
          {
            label: 'MKTTn (1.0 mL @ 37 °C)',
            val: state.mkttnInIncubator ? '37.0 °C ✓' : state.mkttnSwirled ? 'Swirled ✓' : 'Pending',
            ok: state.mkttnInIncubator,
          },
          {
            label: isAr ? 'تخطيط وحضن XLD' : 'XLD Streak & Incubation',
            val: state.xldIncubated ? '24 h ✓' : `${state.xldStreakPct}%`,
            ok: state.xldIncubated,
          },
          {
            label: isAr ? 'شريط التأكيد (TSI/Urea/LDC)' : 'Confirmation Strip',
            val: state.confirmationRun
              ? isAr
                ? 'مكتمل ✓'
                : 'Complete ✓'
              : isAr
                ? 'لم يُجرَ بعد'
                : 'Not run',
            ok: state.confirmationRun,
          },
        ].map((row) => (
          <div
            key={row.label}
            className={`p-2.5 rounded-xl border ${
              row.ok ? 'bg-emerald-50 border-emerald-200' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="text-[11px] text-slate-500 font-bold">{row.label}</div>
            <div className="font-extrabold text-slate-900 mt-0.5 tabular-nums" dir="ltr">
              {row.val}
            </div>
          </div>
        ))}
      </div>

      {state.violations.length > 0 && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 space-y-1">
          <div className="text-xs font-extrabold text-rose-900">
            {isAr ? 'مخالفات البروتوكول المسجّلة:' : 'Recorded SOP Violations:'}
          </div>
          {state.violations.map((v) => (
            <div key={v.code} className="text-xs text-rose-800">
              • {v.label[lang]} (−{v.points})
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const extraTheorySlot = (
    <div className="overflow-x-auto border border-slate-200 rounded-2xl bg-white">
      <table className="w-full text-xs text-start">
        <thead className="bg-slate-100 text-slate-700 font-extrabold">
          <tr>
            <th className="p-2.5">{isAr ? 'الكائن' : 'Organism'}</th>
            <th className="p-2.5">XLD Agar</th>
            <th className="p-2.5" dir="ltr">TSI</th>
            <th className="p-2.5" dir="ltr">Urea</th>
            <th className="p-2.5" dir="ltr">LDC</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          <tr className="bg-rose-50/50">
            <td className="p-2.5 font-extrabold text-rose-900" dir="ltr">
              Salmonella enterica
            </td>
            <td className="p-2.5">
              {isAr ? 'أحمر بمركز أسود لامع' : 'Red + shiny black center'}
            </td>
            <td className="p-2.5 font-lab-mono font-bold" dir="ltr">
              K/A, H₂S +
            </td>
            <td className="p-2.5 font-lab-mono font-bold text-amber-700" dir="ltr">
              − (Yellow)
            </td>
            <td className="p-2.5 font-lab-mono font-bold text-purple-700" dir="ltr">
              + (Purple)
            </td>
          </tr>
          <tr>
            <td className="p-2.5 font-extrabold text-amber-900" dir="ltr">
              E. coli (Coliform)
            </td>
            <td className="p-2.5">
              {isAr ? 'أصفر بهالة صفراء' : 'Yellow + yellow halo'}
            </td>
            <td className="p-2.5 font-lab-mono" dir="ltr">
              A/A, Gas+
            </td>
            <td className="p-2.5 font-lab-mono" dir="ltr">
              − (Yellow)
            </td>
            <td className="p-2.5 font-lab-mono" dir="ltr">
              +
            </td>
          </tr>
          <tr className="bg-pink-50/50">
            <td className="p-2.5 font-extrabold text-pink-900" dir="ltr">
              Proteus mirabilis
            </td>
            <td className="p-2.5">
              {isAr ? 'مشتبه بمركز أسود خفيف' : 'Suspicious slight black center'}
            </td>
            <td className="p-2.5 font-lab-mono" dir="ltr">
              K/A, H₂S +
            </td>
            <td className="p-2.5 font-lab-mono font-extrabold text-pink-700" dir="ltr">
              + (Magenta!)
            </td>
            <td className="p-2.5 font-lab-mono font-bold text-amber-700" dir="ltr">
              − (Yellow)
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );

  return (
    <UnifiedLabPadModal
      open={open}
      labId="salmonella-detection"
      onClose={onClose}
      completedStepIds={completedStepIds}
      extraMissionsSlot={extraMissionsSlot}
      extraTheorySlot={extraTheorySlot}
      testId="salmonella-labpad-modal"
    />
  );
}

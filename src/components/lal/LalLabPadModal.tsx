import React from 'react';
import {
  LAL_INCUBATION_TARGET_MIN,
  LAL_TARGET_TEMP_C,
  LalEndotoxinState,
  LalTubeId,
  areAllLalTubesInverted,
  areAllLalTubesPrepared,
  computeMvd,
  computePhysicalTubeClots,
} from '../../engine/lalEndotoxinEngine';
import { useI18n } from '../../i18n/I18nContext';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

export interface LalLabPadModalProps {
  open: boolean;
  state: LalEndotoxinState;
  onClose: () => void;
}

const TUBE_META: Record<
  LalTubeId,
  { code: string; ar: string; en: string }
> = {
  nc: { code: 'NC', ar: 'الشاهد السالب (LRW)', en: 'Negative Control (LRW)' },
  pc: { code: 'PC', ar: 'الشاهد الموجب (CSE 2λ)', en: 'Positive Control (CSE 2λ)' },
  s: { code: 'S', ar: 'العينة الحقنية (1:8)', en: 'Injectable Sample (1:8)' },
};

const SOURCE_LABELS: Record<'lrw' | 'cse' | 'sample', { ar: string; en: string }> = {
  lrw: { ar: 'ماء LRW', en: 'LRW' },
  cse: { ar: 'CSE 2λ', en: 'CSE 2λ' },
  sample: { ar: 'عينة حقنية', en: 'Sample' },
};

export function LalLabPadModal({ open, state, onClose }: LalLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const mvd = computeMvd(state.endotoxinLimitEuMl, state.lambdaEuMl);
  const clots = computePhysicalTubeClots(state);
  const allPrepared = areAllLalTubesPrepared(state);
  const allInverted = areAllLalTubesInverted(state);

  const completedStepIds: string[] = [];
  if (allPrepared) {
    completedStepIds.push('prepare-tubes-ppc');
  }
  if (state.incubationComplete) {
    completedStepIds.push('incubate-37c-undisturbed');
  }
  if (allInverted && state.selectedVerdict !== null) {
    completedStepIds.push('invert-180-read');
  }

  const extraMissionsSlot = (
    <div className="space-y-2.5 pt-1">
      <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-extrabold">
            <tr>
              <th className="py-2 px-3 text-start">{isAr ? 'الأنبوب' : 'Tube'}</th>
              <th className="py-2 px-2 text-center">
                {isAr ? 'المحلول (100 µL)' : 'Base (100 µL)'}
              </th>
              <th className="py-2 px-2 text-center">LAL (100 µL)</th>
              <th className="py-2 px-2 text-center">{isAr ? 'القلب' : 'Invert'}</th>
              <th className="py-2 px-3 text-end">{isAr ? 'النتيجة' : 'Clot'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-semibold">
            {(['nc', 'pc', 's'] as const).map((id) => {
              const tube = state.tubes[id];
              const meta = TUBE_META[id];
              const observed = tube.invertedRead
                ? clots[id]
                  ? '+ Clot'
                  : '− Liquid'
                : '—';
              return (
                <tr key={id}>
                  <td className="py-2 px-3 font-extrabold text-slate-900">
                    <span dir="ltr" className="font-lab-mono text-sky-700 me-1.5">
                      {meta.code}
                    </span>
                    <span className="text-[11px] text-slate-600">
                      {isAr ? meta.ar : meta.en}
                    </span>
                  </td>
                  <td className="py-2 px-2 text-center text-slate-700">
                    {tube.baseSource
                      ? isAr
                        ? SOURCE_LABELS[tube.baseSource].ar
                        : SOURCE_LABELS[tube.baseSource].en
                      : '—'}
                  </td>
                  <td dir="ltr" className="py-2 px-2 text-center font-lab-mono">
                    {tube.lalAdded ? '100 µL ✓' : '—'}
                  </td>
                  <td dir="ltr" className="py-2 px-2 text-center font-lab-mono tabular-nums">
                    {tube.inversionAngleDeg}°
                  </td>
                  <td
                    dir="ltr"
                    className={`py-2 px-3 text-end font-lab-mono font-extrabold ${
                      !tube.invertedRead
                        ? 'text-slate-400'
                        : clots[id]
                          ? 'text-rose-600'
                          : 'text-emerald-600'
                    }`}
                  >
                    {observed}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div
        dir="ltr"
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 font-lab-mono tabular-nums text-xs text-slate-700"
      >
        <span>Temp: {LAL_TARGET_TEMP_C.toFixed(1)} °C</span>
        <span>
          Incubation: {state.incubationMinutes}/{LAL_INCUBATION_TARGET_MIN} min
        </span>
        <span>Tips: {state.pipette.tipsUsedCount}</span>
        <span
          className={
            state.vibrationDisrupted
              ? 'font-extrabold text-rose-600'
              : 'font-extrabold text-emerald-700'
          }
        >
          Vibration: {state.vibrationDisrupted ? 'DISRUPTED' : 'CLEAN'}
        </span>
      </div>
    </div>
  );

  const extraTheorySlot = (
    <div
      dir="ltr"
      className="rounded-2xl bg-slate-900 text-sky-300 p-3.5 font-lab-mono space-y-2"
    >
      <div className="grid grid-cols-3 gap-2 text-center text-[11px] text-slate-200">
        <div>
          <div className="text-slate-400">Sensitivity λ</div>
          <div className="font-extrabold text-white">
            {state.lambdaEuMl.toFixed(2)} EU/mL
          </div>
        </div>
        <div>
          <div className="text-slate-400">Limit (EL)</div>
          <div className="font-extrabold text-white">
            {state.endotoxinLimitEuMl.toFixed(2)} EU/mL
          </div>
        </div>
        <div>
          <div className="text-slate-400">MVD (1:{state.appliedDilution})</div>
          <div className="font-extrabold text-emerald-300">
            {mvd.toFixed(2)}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <UnifiedLabPadModal
      open={open}
      labId="lal-gel-clot"
      onClose={onClose}
      completedStepIds={completedStepIds}
      extraMissionsSlot={extraMissionsSlot}
      extraTheorySlot={extraTheorySlot}
      testId="lal-labpad-modal"
    />
  );
}

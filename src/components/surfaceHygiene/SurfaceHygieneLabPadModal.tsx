import React from 'react';
import {
  SURFACE_INDUSTRIES,
  SURFACE_SCENARIOS,
  SurfaceHygieneState,
} from '../../engine/surfaceHygieneEngine';
import { useI18n } from '../../i18n/I18nContext';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

export interface SurfaceHygieneLabPadModalProps {
  open: boolean;
  onClose: () => void;
  state: SurfaceHygieneState;
}

export function SurfaceHygieneLabPadModal({
  open,
  onClose,
  state,
}: SurfaceHygieneLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const scenario = SURFACE_SCENARIOS[state.scenarioId];

  const completedStepIds: string[] = [];
  if (state.templatePlaced && state.swabCoveragePct >= 100) {
    completedStepIds.push('swab-100cm2-template');
  }
  if (
    state.method === 'atp'
      ? state.atpMixed && state.measuredRlu !== null
      : state.culturePlateSpread && state.cultureCountRecorded !== null
  ) {
    completedStepIds.push('rodac-press-and-plate');
  }
  if (state.submitted) {
    completedStepIds.push('calculate-cfu-per-cm2');
  }

  const extraMissionsSlot = (
    <div className="space-y-2.5 pt-1 text-xs">
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
          <div className="text-[11px] text-slate-500 font-bold">
            {isAr ? 'رمز المحطة' : 'Station Lot'}
          </div>
          <div className="font-lab-mono font-extrabold text-slate-900" dir="ltr">
            {scenario.lotCode}
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
          <div className="text-[11px] text-slate-500 font-bold">
            {isAr ? 'تغطية المسح (100 cm²)' : 'Swab Coverage (100 cm²)'}
          </div>
          <div className="font-lab-mono font-extrabold text-sky-800 tabular-nums" dir="ltr">
            {state.swabCoveragePct}%
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
        <div className="flex justify-between">
          <span className="font-bold">{isAr ? 'إطار التحديد 10×10 سم' : '10×10 cm Template'}</span>
          <span className={state.templatePlaced ? 'text-emerald-700 font-extrabold' : 'text-slate-400'}>
            {state.templatePlaced ? '✓' : '—'}
          </span>
        </div>
        {state.method === 'atp' ? (
          <>
            <div className="flex justify-between">
              <span className="font-bold">{isAr ? 'كسر صمام ATP والرجّ' : 'ATP Snap-Valve & Shake'}</span>
              <span className={state.atpMixed ? 'text-emerald-700 font-extrabold' : 'text-slate-400'}>
                {state.atpMixed ? '100% ✓' : `${state.atpShakePct}%`}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="font-bold">{isAr ? 'قراءة Luminometer' : 'Luminometer Readout'}</span>
              <span className="font-lab-mono font-extrabold text-slate-900 tabular-nums" dir="ltr">
                {state.measuredRlu !== null ? `${state.measuredRlu} RLU` : '--'}
              </span>
            </div>
          </>
        ) : (
          <>
            <div className="flex justify-between">
              <span className="font-bold">{isAr ? 'التعادل في 10 mL والزرع' : '10 mL Neutralizer & Spread'}</span>
              <span className={state.culturePlateSpread ? 'text-emerald-700 font-extrabold' : 'text-slate-400'}>
                {state.culturePlateSpread ? '100% ✓' : `${state.cultureSpreadPct}%`}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="font-bold">{isAr ? 'عدّ المستعمرات (طبق 1.0 mL)' : 'Plate Colony Count (1.0 mL)'}</span>
              <span className="font-lab-mono font-extrabold text-slate-900 tabular-nums" dir="ltr">
                {state.cultureCountRecorded !== null ? `${state.cultureCountRecorded} CFU` : '--'}
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );

  const extraTheorySlot = (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
      <table className="w-full text-xs text-start border-collapse">
        <thead className="bg-slate-100 text-slate-800">
          <tr>
            <th className="p-2.5 font-extrabold border-b border-slate-200">
              {isAr ? 'القطاع / السطح' : 'Industry / Surface'}
            </th>
            <th className="p-2.5 font-extrabold border-b border-slate-200">
              {isAr ? 'حدود ATP (RLU)' : 'ATP Limits (RLU)'}
            </th>
            <th className="p-2.5 font-extrabold border-b border-slate-200">
              {isAr ? 'حدود الزرع (CFU/100 cm²)' : 'Culture Limits (CFU/100 cm²)'}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          <tr>
            <td className="p-2.5 font-bold text-slate-900">
              {SURFACE_INDUSTRIES.pharma.badge[lang]}
              <div className="text-[11px] text-slate-500 font-lab-mono" dir="ltr">
                SS 316L · TSA
              </div>
            </td>
            <td className="p-2.5 font-lab-mono" dir="ltr">
              <div className="text-emerald-700 font-bold">PASS ≤ 10</div>
              <div className="text-amber-700 font-bold">CAUTION 11–30</div>
              <div className="text-rose-700 font-bold">FAIL &gt; 30</div>
            </td>
            <td className="p-2.5 font-lab-mono" dir="ltr">
              <div className="text-emerald-700 font-bold">PASS ≤ 25</div>
              <div className="text-amber-700 font-bold">CAUTION 26–50</div>
              <div className="text-rose-700 font-bold">FAIL &gt; 50</div>
            </td>
          </tr>
          <tr>
            <td className="p-2.5 font-bold text-slate-900">
              {SURFACE_INDUSTRIES.food.badge[lang]}
              <div className="text-[11px] text-slate-500 font-lab-mono" dir="ltr">
                SS 304 · PCA
              </div>
            </td>
            <td className="p-2.5 font-lab-mono" dir="ltr">
              <div className="text-emerald-700 font-bold">PASS ≤ 30</div>
              <div className="text-amber-700 font-bold">CAUTION 31–100</div>
              <div className="text-rose-700 font-bold">FAIL &gt; 100</div>
            </td>
            <td className="p-2.5 font-lab-mono" dir="ltr">
              <div className="text-emerald-700 font-bold">PASS &lt; 100</div>
              <div className="text-amber-700 font-bold">CAUTION 100–500</div>
              <div className="text-rose-700 font-bold">FAIL &gt; 500</div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );

  return (
    <UnifiedLabPadModal
      open={open}
      labId="surface-hygiene-swabbing"
      onClose={onClose}
      completedStepIds={completedStepIds}
      extraMissionsSlot={extraMissionsSlot}
      extraTheorySlot={extraTheorySlot}
      testId="surface-labpad-modal"
    />
  );
}

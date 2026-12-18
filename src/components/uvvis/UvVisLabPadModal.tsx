import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import {
  STANDARD_CUVETTE_IDS,
  TARGET_R_SQUARED_MIN,
  UvVisSimulationState,
  buildCuvetteSpecs,
  computeLinearRegression,
  computeUnknownConcentrationFromCurve,
  getStandardReadings,
} from '../../engine/uvVisEngine';
import { useI18n } from '../../i18n/I18nContext';
import type { LabId } from '../../types/labDiagnostics';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

export interface UvVisLabPadModalProps {
  open: boolean;
  state: UvVisSimulationState;
  onClose: () => void;
  labId?: LabId;
}

export function UvVisLabPadModal({
  open,
  state,
  onClose,
  labId = 'uv-vis-calibration-curve',
}: UvVisLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const specs = buildCuvetteSpecs(state.unknownTrueConcUgMl);
  const stdReadings = getStandardReadings(state);
  const regression = computeLinearRegression(stdReadings);
  const unknownReading = state.readings.unknown ?? null;
  const calcUnknown =
    unknownReading && regression.valid
      ? computeUnknownConcentrationFromCurve(unknownReading.absorbance, regression)
      : null;

  const isPhysics = labId === 'physics-uv-vis-optics';
  const completedStepIds: string[] = [];

  if (isPhysics) {
    if (state.wavelengthNm === 243) completedStepIds.push('scan-lambda-max');
    if (state.isBlanked) completedStepIds.push('zero-blank-optical');
    if (stdReadings.length >= 4 && unknownReading) {
      completedStepIds.push('compute-absorptivity');
    }
  } else {
    if (state.wavelengthNm === 243 && state.isBlanked) {
      completedStepIds.push('set-lambda-and-blank');
    }
    if (stdReadings.length >= 4) {
      completedStepIds.push('measure-standards-series');
    }
    if (unknownReading) {
      completedStepIds.push('measure-unknown-and-solve');
    }
  }

  const extraMissionsSlot = (
    <div className="space-y-2.5 pt-1">
      <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-extrabold">
            <tr>
              <th className="py-2 px-3 text-start">{isAr ? 'العينة' : 'Sample'}</th>
              <th className="py-2 px-2 text-center">µg/mL</th>
              <th className="py-2 px-2 text-center">λ (nm)</th>
              <th className="py-2 px-3 text-end">Abs (AU)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-lab-mono tabular-nums">
            <tr>
              <td className="py-2 px-3 font-sans font-bold text-slate-800">
                {isAr ? 'Blank المرجعي' : 'Blank Solvent'}
              </td>
              <td className="py-2 px-2 text-center">0.0</td>
              <td className="py-2 px-2 text-center">{state.blankWavelengthNm ?? '—'}</td>
              <td className="py-2 px-3 text-end font-bold text-emerald-700">
                {state.isBlanked ? '0.000' : '—'}
              </td>
            </tr>
            {STANDARD_CUVETTE_IDS.map((id) => {
              const spec = specs.find((s) => s.id === id)!;
              const r = state.readings[id];
              return (
                <tr key={id}>
                  <td className="py-2 px-3 font-sans font-bold text-slate-800">
                    {isAr ? spec.label.ar : spec.label.en}
                  </td>
                  <td className="py-2 px-2 text-center">
                    {spec.concentrationUgMl.toFixed(1)}
                  </td>
                  <td className="py-2 px-2 text-center">{r ? r.wavelengthNm : '—'}</td>
                  <td
                    className={`py-2 px-3 text-end font-bold ${
                      !r
                        ? 'text-slate-400'
                        : r.smudgeError || r.strayLightError || r.offPeakError
                          ? 'text-rose-600'
                          : 'text-sky-700'
                    }`}
                  >
                    {r ? r.absorbance.toFixed(3) : '—'}
                  </td>
                </tr>
              );
            })}
            <tr className="bg-amber-50/60">
              <td className="py-2 px-3 font-sans font-extrabold text-amber-900">
                {isAr ? 'العينة المجهولة' : 'Unknown Sample'}
              </td>
              <td className="py-2 px-2 text-center font-extrabold text-amber-800">
                {calcUnknown !== null ? calcUnknown.toFixed(2) : '?'}
              </td>
              <td className="py-2 px-2 text-center">
                {unknownReading ? unknownReading.wavelengthNm : '—'}
              </td>
              <td className="py-2 px-3 text-end font-extrabold text-amber-800">
                {unknownReading ? unknownReading.absorbance.toFixed(3) : '—'}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div
        dir="ltr"
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 font-lab-mono tabular-nums text-xs text-slate-700"
      >
        <span>Slope m = {regression.valid ? regression.slope.toFixed(4) : '—'}</span>
        <span>Intercept b = {regression.valid ? regression.intercept.toFixed(4) : '—'}</span>
        <span className="font-extrabold inline-flex items-center gap-1 text-emerald-700">
          {regression.valid && regression.rSquared >= TARGET_R_SQUARED_MIN && (
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          R² = {regression.valid ? regression.rSquared.toFixed(4) : '—'}
        </span>
      </div>
    </div>
  );

  return (
    <UnifiedLabPadModal
      open={open}
      labId={labId}
      onClose={onClose}
      completedStepIds={completedStepIds}
      extraMissionsSlot={extraMissionsSlot}
      testId="uvvis-labpad-modal"
    />
  );
}

import React from 'react';
import {
  TITRATION_ANALYTE_VOLUME_ML,
  TITRATION_TITRANT_MOLARITY,
  TitrationEvaluation,
  TitrationState,
} from '../../engine/titrationEngine';
import { useI18n } from '../../i18n/I18nContext';
import type { LabPadTabId } from '../../types/labDiagnostics';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';
import { TitrationCurveSvg } from './TitrationCurveSvg';

export type TitrationLabPadTab = 'overview' | 'mission' | 'theory' | 'data';

interface TitrationLabPadModalProps {
  open: boolean;
  activeTab: TitrationLabPadTab;
  onChangeTab: (tab: TitrationLabPadTab) => void;
  onClose: () => void;
  state: TitrationState;
  evaluation: TitrationEvaluation;
}

export function TitrationLabPadModal({
  open,
  activeTab,
  onChangeTab,
  onClose,
  state,
  evaluation,
}: TitrationLabPadModalProps) {
  const { t } = useI18n();

  const mappedTab: LabPadTabId =
    activeTab === 'overview'
      ? 'overview'
      : activeTab === 'theory'
        ? 'theory'
        : 'missions';

  const handleTabChange = (next: LabPadTabId) => {
    if (next === 'overview') onChangeTab('overview');
    else if (next === 'theory') onChangeTab('theory');
    else onChangeTab('mission');
  };

  const completedStepIds: string[] = [];
  if (state.flaskIndicator !== null && state.indicatorDrops >= 3) {
    completedStepIds.push('add-indicator');
  }
  if (state.volumeDispensedMl >= state.equivalenceVolumeMl - 0.5 && state.manualSwirlCount >= 2) {
    completedStepIds.push('titrate-to-endpoint');
  }
  if (state.endpointRecorded) {
    completedStepIds.push('read-meniscus-compute');
  }

  const indicatorLabel =
    state.flaskIndicator === 'phenolphthalein'
      ? t('titration.indPhthName')
      : state.flaskIndicator === 'bromothymol_blue'
        ? t('titration.indBtbName')
        : state.flaskIndicator === 'methyl_orange'
          ? t('titration.indMoName')
          : t('titration.noneLabel');

  const liveMolarity = (
    (TITRATION_TITRANT_MOLARITY * state.volumeDispensedMl) /
    TITRATION_ANALYTE_VOLUME_ML
  ).toFixed(4);

  const extraMissionsSlot = (
    <div className="space-y-3 pt-1">
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-white border border-slate-200 p-2.5">
          <div className="text-[10.5px] font-bold text-slate-500">
            {t('titration.dataVolumeLabel')}
          </div>
          <div
            dir="ltr"
            className="font-lab-mono text-base font-extrabold text-slate-900 tabular-nums mt-0.5"
          >
            {state.volumeDispensedMl.toFixed(2)} mL
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-2.5">
          <div className="text-[10.5px] font-bold text-slate-500">
            {t('titration.dataCalcMolarity')}
          </div>
          <div
            dir="ltr"
            className="font-lab-mono text-base font-extrabold text-sky-700 tabular-nums mt-0.5"
          >
            {liveMolarity} M
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-2.5">
          <div className="text-[10.5px] font-bold text-slate-500">
            {t('titration.dataIndicatorLabel')}
          </div>
          <div className="text-xs font-extrabold text-slate-800 mt-1 truncate">
            {indicatorLabel} ({state.indicatorDrops})
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-2.5">
          <div className="text-[10.5px] font-bold text-slate-500">
            {t('titration.dataSwirlsLabel')}
          </div>
          <div
            dir="ltr"
            className="font-lab-mono text-base font-extrabold text-slate-900 tabular-nums mt-0.5"
          >
            {state.manualSwirlCount}
          </div>
        </div>
      </div>

      {state.endpointRecorded ? (
        <TitrationCurveSvg
          evaluation={evaluation}
          equivalenceVolumeMl={state.equivalenceVolumeMl}
          userVolumeMl={state.volumeDispensedMl}
          indicator={state.flaskIndicator}
          compact
        />
      ) : (
        <div className="rounded-2xl bg-slate-100 border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-600 text-center">
          {t('titration.dataLiveHint')}
        </div>
      )}
    </div>
  );

  const extraTheorySlot = (
    <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
      <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 text-xs font-extrabold text-slate-800">
        {t('titration.indicatorTableTitle')}
      </div>
      <table className="w-full text-[11px] sm:text-xs">
        <thead className="bg-slate-50/70 text-slate-500 font-extrabold border-b border-slate-200">
          <tr>
            <th className="py-2 px-2.5 text-start">{t('titration.colIndName')}</th>
            <th className="py-2 px-2 text-center">{t('titration.colIndRange')}</th>
            <th className="py-2 px-2 text-center">{t('titration.colIndAcid')}</th>
            <th className="py-2 px-2 text-center">{t('titration.colIndEnd')}</th>
            <th className="py-2 px-2 text-center">{t('titration.colIndBase')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 font-bold text-slate-700">
          <tr>
            <td className="py-2 px-2.5">{t('titration.indPhthName')}</td>
            <td dir="ltr" className="py-2 px-2 text-center font-lab-mono tabular-nums text-[10.5px]">
              8.2–10.0
            </td>
            <td className="py-2 px-2 text-center text-slate-500">
              {t('titration.color_colorless')}
            </td>
            <td className="py-2 px-2 text-center text-pink-500">
              {t('titration.color_faint_pink')}
            </td>
            <td className="py-2 px-2 text-center text-pink-700">
              {t('titration.color_deep_magenta')}
            </td>
          </tr>
          <tr>
            <td className="py-2 px-2.5">{t('titration.indBtbName')}</td>
            <td dir="ltr" className="py-2 px-2 text-center font-lab-mono tabular-nums text-[10.5px]">
              6.0–7.6
            </td>
            <td className="py-2 px-2 text-center text-amber-500">
              {t('titration.color_yellow')}
            </td>
            <td className="py-2 px-2 text-center text-emerald-600">
              {t('titration.color_emerald_green')}
            </td>
            <td className="py-2 px-2 text-center text-blue-600">
              {t('titration.color_deep_blue')}
            </td>
          </tr>
          <tr>
            <td className="py-2 px-2.5">{t('titration.indMoName')}</td>
            <td dir="ltr" className="py-2 px-2 text-center font-lab-mono tabular-nums text-[10.5px]">
              3.1–4.4
            </td>
            <td className="py-2 px-2 text-center text-rose-600">
              {t('titration.color_red')}
            </td>
            <td className="py-2 px-2 text-center text-orange-500">
              {t('titration.color_orange_peach')}
            </td>
            <td className="py-2 px-2 text-center text-amber-500">
              {t('titration.color_yellow')}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );

  return (
    <UnifiedLabPadModal
      open={open}
      labId="acid-base-titration"
      onClose={onClose}
      activeTab={mappedTab}
      onChangeTab={handleTabChange}
      completedStepIds={completedStepIds}
      extraMissionsSlot={extraMissionsSlot}
      extraTheorySlot={extraTheorySlot}
      testId="titration-labpad-modal"
    />
  );
}

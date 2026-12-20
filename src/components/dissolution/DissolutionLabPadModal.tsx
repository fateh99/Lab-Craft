import React from 'react';
import {
  DissolutionEvaluation,
  DissolutionSceneId,
  DissolutionState,
} from '../../engine/dissolutionEngine';
import { useI18n } from '../../i18n/I18nContext';
import type { LabPadTabId } from '../../types/labDiagnostics';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';
import { DissolutionProfileChartSvg } from './DissolutionProfileScene';

export type DissolutionLabPadTab = 'overview' | 'mission' | 'theory' | 'data';

interface DissolutionLabPadModalProps {
  open: boolean;
  activeTab: DissolutionLabPadTab;
  onChangeTab: (tab: DissolutionLabPadTab) => void;
  onClose: () => void;
  state: DissolutionState;
  evaluation: DissolutionEvaluation;
  viewedProfile: boolean;
  onSelectScene: (scene: DissolutionSceneId) => void;
}

export function DissolutionLabPadModal({
  open,
  activeTab,
  onChangeTab,
  onClose,
  state,
  evaluation,
  viewedProfile,
  onSelectScene,
}: DissolutionLabPadModalProps) {
  const { t, lang } = useI18n();
  const isAr = lang === 'ar';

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
  if (state.mediaVolumeMl >= 895 && state.degassed && state.bathTempC >= 36.5) {
    completedStepIds.push('equilibrate-medium');
  }
  if (state.tabletDropped && state.runStatus === 'complete' && state.sampleWithdrawn) {
    completedStepIds.push('drop-tablet-run-paddle');
  }
  if (state.uvMeasuredAbs !== null && viewedProfile) {
    completedStepIds.push('uv-quantify-release');
  }

  const extraMissionsSlot = (
    <div className="space-y-3 pt-1">
      <div className="flex flex-wrap gap-1.5">
        {(['media', 'paddle', 'quantify', 'profile'] as const).map((scene) => (
          <button
            key={scene}
            type="button"
            onClick={() => {
              onSelectScene(scene);
              onClose();
            }}
            className="px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
          >
            {scene === 'media'
              ? t('dissolution.stageMedia')
              : scene === 'paddle'
                ? t('dissolution.stagePaddle')
                : scene === 'quantify'
                  ? t('dissolution.stageQuantify')
                  : t('dissolution.stageProfile')}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <div className="rounded-xl bg-white border border-slate-200 p-2.5 text-center">
          <div className="text-[10.5px] font-bold text-slate-500">
            {t('dissolution.dataVolLabel')}
          </div>
          <div
            dir="ltr"
            className="font-lab-mono text-sm font-extrabold text-sky-700 tabular-nums mt-0.5"
          >
            {Math.round(state.mediaVolumeMl)} mL
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-2.5 text-center">
          <div className="text-[10.5px] font-bold text-slate-500">
            {t('dissolution.dataDegasLabel')}
          </div>
          <div
            className={`text-xs font-extrabold mt-1 ${
              state.degassed ? 'text-emerald-600' : 'text-amber-600'
            }`}
          >
            {state.degassed
              ? t('dissolution.statusYes')
              : t('dissolution.statusNo')}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-2.5 text-center">
          <div className="text-[10.5px] font-bold text-slate-500">
            {t('dissolution.dataTempLabel')}
          </div>
          <div
            dir="ltr"
            className="font-lab-mono text-sm font-extrabold text-slate-900 tabular-nums mt-0.5"
          >
            {state.bathTempC.toFixed(1)} °C
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-2.5 text-center">
          <div className="text-[10.5px] font-bold text-slate-500">
            {t('dissolution.dataRpmLabel')}
          </div>
          <div
            dir="ltr"
            className="font-lab-mono text-sm font-extrabold text-slate-900 tabular-nums mt-0.5"
          >
            {state.rpm} RPM
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-2.5 text-center">
          <div className="text-[10.5px] font-bold text-slate-500">
            {t('dissolution.dataAnalyzerLabel')}
          </div>
          <div className="text-xs font-extrabold text-indigo-700 mt-1">
            {state.selectedAnalyzer === 'uv_vis'
              ? 'UV-Vis'
              : state.selectedAnalyzer === 'hplc'
                ? 'HPLC'
                : '—'}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-2.5 text-center">
          <div className="text-[10.5px] font-bold text-slate-500">
            {t('dissolution.dataAbsLabel')}
          </div>
          <div
            dir="ltr"
            className="font-lab-mono text-sm font-extrabold text-slate-900 tabular-nums mt-0.5"
          >
            {state.uvMeasuredAbs !== null
              ? `${state.uvMeasuredAbs.toFixed(3)} Abs`
              : '—'}
          </div>
        </div>
      </div>

      {state.runStatus === 'complete' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-2.5">
          <div className="text-[11px] font-extrabold text-slate-600 mb-1.5">
            {isAr ? 'منحنى التحرر الدوائي الحي' : 'Live Dissolution Release Curve'}
          </div>
          <DissolutionProfileChartSvg
            evaluation={evaluation}
            compact
            actualLabel={t('dissolution.legendActual')}
            actualApi2Label={t('dissolution.legendActualApi2')}
            targetLabel={t('dissolution.legendTarget')}
            uspQLabel={t('dissolution.legendUspQ')}
          />
        </div>
      )}
    </div>
  );

  return (
    <UnifiedLabPadModal
      open={open}
      labId="usp-dissolution-paddle"
      onClose={onClose}
      activeTab={mappedTab}
      onChangeTab={handleTabChange}
      completedStepIds={completedStepIds}
      extraMissionsSlot={extraMissionsSlot}
      testId="diss-labpad-modal"
    />
  );
}

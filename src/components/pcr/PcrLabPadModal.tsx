import React from 'react';
import {
  PCR_TARGET_AMPLICON_BP,
  PcrGelEvaluation,
  PcrGelSceneId,
  PcrGelState,
  getElectrodePolarity,
  isPcrPrepComplete,
} from '../../engine/pcrGelEngine';
import { useI18n } from '../../i18n/I18nContext';
import type { LabId, LabPadTabId } from '../../types/labDiagnostics';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';
import { UvGelSnapshotSvg } from './PcrGelScene';

export type PcrLabPadTab = 'overview' | 'mission' | 'theory' | 'data';

interface PcrLabPadModalProps {
  open: boolean;
  activeTab: PcrLabPadTab;
  onChangeTab: (tab: PcrLabPadTab) => void;
  onClose: () => void;
  state: PcrGelState;
  evaluation: PcrGelEvaluation;
  onSelectScene: (scene: PcrGelSceneId) => void;
  labId?: LabId;
}

export function PcrLabPadModal({
  open,
  activeTab,
  onChangeTab,
  onClose,
  state,
  evaluation,
  onSelectScene,
  labId = 'pcr-gel-electrophoresis',
}: PcrLabPadModalProps) {
  const { t } = useI18n();
  const polarity = getElectrodePolarity(state);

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

  const isInstrumentLab = labId === 'instrument-pcr-cycler';
  const completedStepIds: string[] = [];

  const prepReady = isPcrPrepComplete(state);
  if (isInstrumentLab) {
    if (prepReady && state.tipsEjectedCount >= 1) {
      completedStepIds.push('prep-reaction');
    }
    if (state.cyclerStatus === 'complete') {
      completedStepIds.push('configure-thermal-profile');
    }
    if (state.migrationProgress >= 100 && state.uvMode) {
      completedStepIds.push('verify-electrophoresis');
    }
  } else {
    if (prepReady) {
      completedStepIds.push('prep-tubes-ice');
    }
    if (state.cyclerStatus === 'complete') {
      completedStepIds.push('program-cycler');
    }
    if (state.migrationProgress >= 100) {
      completedStepIds.push('load-and-wire-gel');
    }
    if (state.migrationProgress >= 100 && state.uvMode) {
      completedStepIds.push('uv-band-verdict');
    }
  }

  const extraMissionsSlot = (
    <div className="space-y-3 pt-1">
      <div className="flex flex-wrap gap-1.5">
        {(['prep', 'cycler', 'gel'] as const).map((scene) => (
          <button
            key={scene}
            type="button"
            onClick={() => {
              onSelectScene(scene);
              onClose();
            }}
            className="px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
          >
            {scene === 'prep'
              ? t('pcrGel.stagePrep')
              : scene === 'cycler'
                ? t('pcrGel.stageCycler')
                : t('pcrGel.stageGel')}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="rounded-xl bg-white border border-slate-200 p-2.5 text-center">
          <div className="text-[10.5px] font-bold text-slate-500">
            {t('pcrGel.dataTipChanges')}
          </div>
          <div
            dir="ltr"
            className="font-lab-mono text-sm font-extrabold text-slate-900 tabular-nums mt-0.5"
          >
            {state.tipsEjectedCount}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-2.5 text-center">
          <div className="text-[10.5px] font-bold text-slate-500">
            {t('pcrGel.dataThermalProgram')}
          </div>
          <div
            dir="ltr"
            className="font-lab-mono text-xs sm:text-sm font-extrabold text-sky-700 tabular-nums mt-0.5"
          >
            {state.denaturationC}/{state.annealingC}/{state.extensionC}°C
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-2.5 text-center">
          <div className="text-[10.5px] font-bold text-slate-500">
            {t('pcrGel.dataPolarity')}
          </div>
          <div className="text-xs font-extrabold text-slate-800 mt-1">
            {polarity === 'correct'
              ? t('pcrGel.statusPolarityOk')
              : polarity === 'reversed'
                ? t('pcrGel.statusPolarityRev')
                : t('pcrGel.statusPolarityOff')}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-2.5 text-center">
          <div className="text-[10.5px] font-bold text-slate-500">
            {t('pcrGel.dataAmplicon')}
          </div>
          <div
            dir="ltr"
            className="font-lab-mono text-sm font-extrabold text-emerald-700 tabular-nums mt-0.5"
          >
            {PCR_TARGET_AMPLICON_BP} bp
          </div>
        </div>
      </div>

      {state.migrationProgress >= 100 && (
        <UvGelSnapshotSvg
          evaluation={evaluation}
          compact
          ladderLabel={t('pcrGel.wellLadder')}
          sampleLabel={t('pcrGel.wellSample')}
          negLabel={t('pcrGel.wellNeg')}
        />
      )}
    </div>
  );

  return (
    <UnifiedLabPadModal
      open={open}
      labId={labId}
      onClose={onClose}
      activeTab={mappedTab}
      onChangeTab={handleTabChange}
      completedStepIds={completedStepIds}
      extraMissionsSlot={extraMissionsSlot}
      testId="pcr-labpad-modal"
    />
  );
}

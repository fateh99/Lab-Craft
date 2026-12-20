import React from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  FirstPersonHplcState,
  HplcEvaluationResult,
} from '../../engine/hplcBenchEngine';
import { LabStationId } from '../../engine/lab3dEngine';
import { useI18n } from '../../i18n/I18nContext';
import type { LabId, LabPadTabId } from '../../types/labDiagnostics';
import { ChromatogramCanvas } from './ChromatogramCanvas';
import { ChromatogramPoint } from '../../engine/hplcEngine';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

export type HplcLabPadTab = 'overview' | 'mission' | 'theory' | 'data';

interface HplcLabPadModalProps {
  open: boolean;
  activeTab: HplcLabPadTab;
  onChangeTab: (tab: HplcLabPadTab) => void;
  onClose: () => void;
  bench: FirstPersonHplcState;
  hasRunHplc: boolean;
  evaluation: HplcEvaluationResult | null;
  liveSeries: ChromatogramPoint[];
  chromProgress: number;
  overpressureTriggered: boolean;
  onSelectStation: (station: Exclude<LabStationId, 'overview'>) => void;
  labId?: LabId;
}

export function HplcLabPadModal({
  open,
  activeTab,
  onChangeTab,
  onClose,
  bench,
  hasRunHplc,
  evaluation,
  liveSeries,
  chromProgress,
  overpressureTriggered,
  onSelectStation,
  labId = 'chem-hplc-paracetamol-assay',
}: HplcLabPadModalProps) {
  const { t, lang } = useI18n();
  const isAr = lang === 'ar';
  const recordedMg = bench.flaskPowderMg > 0 ? bench.flaskPowderMg : bench.foilPowderMg;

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
  if (recordedMg > 0 && bench.flaskSolventMl >= 100) {
    completedStepIds.push('weigh-and-dilute');
  }
  if (bench.vialFilteredWith045 && bench.vialVolumePct >= 100) {
    completedStepIds.push('filter-sample-vial');
  }
  if (hasRunHplc && evaluation) {
    completedStepIds.push('inject-and-calculate');
  }

  const extraMissionsSlot = (
    <div className="space-y-3 pt-1">
      <div className="flex flex-wrap gap-1.5">
        {(['weighing', 'prep', 'hplc'] as const).map((station) => (
          <button
            key={station}
            type="button"
            onClick={() => {
              onSelectStation(station);
              onClose();
            }}
            className="px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
          >
            {station === 'weighing'
              ? t('lab3d.stationWeighing')
              : station === 'prep'
                ? t('lab3d.stationPrep')
                : t('lab3d.stationHplc')}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-white border border-slate-200 p-2.5 text-center">
          <div className="text-[11px] font-bold text-slate-500">
            {t('lab3d.dataWeightLabel')}
          </div>
          <div
            dir="ltr"
            className="font-lab-mono text-sm font-extrabold text-slate-900 tabular-nums mt-0.5"
          >
            {recordedMg.toFixed(1)} mg
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-2.5 text-center">
          <div className="text-[11px] font-bold text-slate-500">
            {t('lab3d.dataSolventLabel')}
          </div>
          <div
            dir="ltr"
            className="font-lab-mono text-sm font-extrabold text-sky-700 tabular-nums mt-0.5"
          >
            {bench.flaskSolventMl} mL
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-2.5 text-center">
          <div className="text-[11px] font-bold text-slate-500">
            {t('lab3d.dataFilterLabel')}
          </div>
          <div
            className={`text-xs font-extrabold mt-1 ${
              bench.vialFilteredWith045 ? 'text-emerald-600' : 'text-amber-600'
            }`}
          >
            {bench.vialFilteredWith045
              ? t('lab3d.dataFilterYes')
              : t('lab3d.dataFilterNo')}
          </div>
        </div>
      </div>

      {evaluation ? (
        <div className="space-y-2.5">
          <div className="h-44 rounded-2xl overflow-hidden border border-slate-800">
            <ChromatogramCanvas
              points={liveSeries}
              progress={chromProgress}
              overpressureTriggered={overpressureTriggered}
              stdLabel={t('hplc.legendStd')}
              smpLabel={t('hplc.legendSmp')}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-xl bg-white border border-slate-200 p-2 text-center">
              <div className="text-[10px] font-bold text-slate-500">
                {t('hplc.metricAssay')}
              </div>
              <div
                dir="ltr"
                className={`font-lab-mono text-sm font-extrabold tabular-nums ${
                  evaluation.passed ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {evaluation.assayPercent.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-xl bg-white border border-slate-200 p-2 text-center">
              <div className="text-[10px] font-bold text-slate-500">
                {t('hplc.metricStdArea')}
              </div>
              <div dir="ltr" className="font-lab-mono text-sm font-extrabold text-sky-700 tabular-nums">
                {evaluation.stdPeakArea}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-slate-200 p-2 text-center">
              <div className="text-[10px] font-bold text-slate-500">
                {t('hplc.metricSmpArea')}
              </div>
              <div dir="ltr" className="font-lab-mono text-sm font-extrabold text-emerald-700 tabular-nums">
                {evaluation.smpPeakArea}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-slate-200 p-2 text-center">
              <div className="text-[10px] font-bold text-slate-500">
                {t('hplc.metricTailing')}
              </div>
              <div dir="ltr" className="font-lab-mono text-sm font-extrabold text-slate-800 tabular-nums">
                {evaluation.tailingFactor.toFixed(2)}
              </div>
            </div>
          </div>

          {overpressureTriggered && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 flex items-center gap-2 text-xs font-bold text-rose-800">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{t('hplcBench.overpressureBanner')}</span>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-300 p-4 text-center text-xs font-semibold text-slate-600">
          {isAr
            ? 'بانتظار الحقن في جهاز HPLC لعرض الكروماتوغرام الحي.'
            : t('lab3d.dataPendingChrom')}
        </div>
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
      testId="hplc-labpad-modal"
    />
  );
}

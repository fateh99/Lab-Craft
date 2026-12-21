import React from 'react';
import { AlertTriangle, Layers } from 'lucide-react';
import {
  FirstPersonHplcState,
  HplcColumnId,
  HplcEvaluationResult,
} from '../../engine/hplcBenchEngine';
import { LabStationId } from '../../engine/lab3dEngine';
import { useI18n } from '../../i18n/I18nContext';
import type { LabId, LabPadTabId } from '../../types/labDiagnostics';
import { ChromatogramCanvas } from './ChromatogramCanvas';
import {
  ChromatogramPoint,
  HPLC_COLUMNS,
  getHplcColumnSpec,
} from '../../engine/hplcEngine';
import { ChemText } from '../common/ChemText';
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
  selectedColumn?: HplcColumnId;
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
  selectedColumn,
  onSelectStation,
  labId = 'chem-hplc-paracetamol-assay',
}: HplcLabPadModalProps) {
  const { t, lang } = useI18n();
  const isAr = lang === 'ar';
  const recordedMg = bench.flaskPowderMg > 0 ? bench.flaskPowderMg : bench.foilPowderMg;
  const activeColId = selectedColumn ?? bench.selectedColumn ?? 'C18';
  const activeColSpec = getHplcColumnSpec(activeColId);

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
      <div className="flex flex-wrap items-center justify-between gap-1.5">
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

        <span
          dir="ltr"
          data-testid="labpad-active-column-chip"
          className={`px-2 py-1 rounded-xl border font-lab-mono text-[10px] font-extrabold whitespace-nowrap ${
            activeColSpec.compatibility === 'mismatch'
              ? 'bg-amber-50 border-amber-300 text-amber-900'
              : 'bg-slate-900 border-slate-700 text-sky-300'
          }`}
        >
          {activeColSpec.id} · max {activeColSpec.maxPressureBar} bar
        </span>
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
            ? 'بانتظار الحقن في جهاز \u2066HPLC\u2069 لعرض الكروماتوغرام الحي.'
            : t('lab3d.dataPendingChrom')}
        </div>
      )}
    </div>
  );

  const extraTheorySlot = (
    <div
      data-testid="labpad-column-reference"
      className="space-y-3 pt-1"
    >
      {/* Structured RP-HPLC vs NP-HPLC Rationale */}
      <section className="rounded-2xl border border-indigo-200 bg-indigo-50/75 p-3.5 space-y-1.5">
        <h3 className="text-xs sm:text-sm font-extrabold text-indigo-950 flex items-center gap-1.5">
          <Layers className="w-4 h-4 text-indigo-600 shrink-0" aria-hidden="true" />
          <span>
            {isAr
              ? 'لماذا يُفضّل الطور المعكوس (RP-HPLC) على الطور العادي (NP-HPLC)؟'
              : 'Why Reversed-Phase (RP-HPLC) Is Preferred Over Normal-Phase (NP-HPLC)'}
          </span>
        </h3>
        <ul className="space-y-1 text-xs font-medium text-indigo-950/90 leading-relaxed">
          <li>
            •{' '}
            {isAr ? (
              <>
                توافق مائي عالٍ: معظم الأدوية والمنتجات الصيدلانية (مثل{' '}
                <ChemText className="font-lab-mono font-bold">Paracetamol</ChemText>)
                تذوب بسهولة في الماء مع الميثانول أو الأسيتونيتريل (
                <ChemText className="font-lab-mono font-bold">H₂O/MeOH</ChemText> أو{' '}
                <ChemText className="font-lab-mono font-bold">ACN</ChemText>)، دون الحاجة لمذيبات عضوية غير قطبية مكلفة وسامة كالهكسان.
              </>
            ) : (
              <>
                Aqueous compatibility: most pharmaceutical APIs dissolve readily in{' '}
                <ChemText className="font-lab-mono font-bold">H₂O/MeOH</ChemText> or{' '}
                <ChemText className="font-lab-mono font-bold">ACN</ChemText> without toxic, volatile hexane-based solvents.
              </>
            )}
          </li>
          <li>
            •{' '}
            {isAr ? (
              <>
                ثبات وتكرارية أعلى: في{' '}
                <ChemText className="font-lab-mono font-bold">NP-HPLC</ChemText> تسبّب أقل كمية رطوبة تغيّراً كبيراً في زمن الاستبقاء{' '}
                <ChemText className="font-lab-mono font-bold">tR</ChemText>، بينما يحافظ{' '}
                <ChemText className="font-lab-mono font-bold">RP-HPLC</ChemText> على خط أساس مستقر و{' '}
                <ChemText className="font-lab-mono font-bold">%RSD ≤ 2.0%</ChemText>.
              </>
            ) : (
              <>
                Reproducibility &amp; moisture tolerance: trace water severely shifts retention in{' '}
                <ChemText className="font-lab-mono font-bold">NP-HPLC</ChemText>, whereas{' '}
                <ChemText className="font-lab-mono font-bold">RP-HPLC</ChemText> yields stable retention and{' '}
                <ChemText className="font-lab-mono font-bold">%RSD ≤ 2.0%</ChemText>.
              </>
            )}
          </li>
          <li>
            •{' '}
            {isAr ? (
              <>
                توازن أسرع والتحكم بـ <ChemText className="font-lab-mono font-bold">pH</ChemText>: يسمح الطور المائي بضبط درجة التأيّن عبر محاليل منظمة (Buffers) وتنفيذ تدرج المذيبات (Gradient) بمرونة عالية.
              </>
            ) : (
              <>
                Faster equilibration &amp; pH control: aqueous buffers directly control analyte ionization and support rapid gradient elution.
              </>
            )}
          </li>
        </ul>
      </section>

      {/* Column Selection Matrix (Composition, Purpose, When to Pick, Pressure Limit) */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-3.5 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-slate-900">
            {isAr ? 'دليل الأعمدة الكروماتوغرافية وحدود الضغط' : 'HPLC Column Guide & Pressure Limits'}
          </span>
          <span dir="ltr" className="font-lab-mono text-[10px] font-bold text-slate-500">
            {isAr ? 'العمود الحالي:' : 'Active:'} {activeColSpec.id}
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {HPLC_COLUMNS.map((col) => {
            const isSelected = col.id === activeColId;
            return (
              <div
                key={col.id}
                className={`p-3 space-y-1.5 text-xs ${
                  isSelected ? 'bg-sky-50/70' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <span
                      dir="ltr"
                      className="font-lab-mono font-extrabold text-slate-900"
                    >
                      {col.label}
                    </span>
                    <span
                      dir="ltr"
                      className={`font-lab-mono text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${
                        col.compatibility === 'optimal'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : col.compatibility === 'acceptable'
                            ? 'bg-sky-50 border-sky-200 text-sky-700'
                            : 'bg-amber-50 border-amber-200 text-amber-800'
                      }`}
                    >
                      {col.mode}
                    </span>
                  </div>
                  <span
                    dir="ltr"
                    className="font-lab-mono text-[10px] font-bold text-slate-600 tabular-nums"
                  >
                    {col.nominalPressureBar} bar nom · max {col.maxPressureBar} bar · tR ≈ {col.rtMin.toFixed(1)} min
                  </span>
                </div>

                <p className="text-[11px] text-slate-700 leading-relaxed">
                  <strong className="text-slate-900">
                    {isAr ? 'التركيب: ' : 'Composition: '}
                  </strong>
                  {col.composition[lang]}
                </p>
                <p className="text-[11px] text-slate-700 leading-relaxed">
                  <strong className="text-slate-900">
                    {isAr ? 'لماذا يُستخدم: ' : 'Why used: '}
                  </strong>
                  {col.whyUsed[lang]}
                </p>
                <p className="text-[11px] text-slate-700 leading-relaxed">
                  <strong className="text-slate-900">
                    {isAr ? 'متى تختاره: ' : 'When to pick: '}
                  </strong>
                  {col.whenToPick[lang]}
                </p>
              </div>
            );
          })}
        </div>
      </section>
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
      extraTheorySlot={extraTheorySlot}
      testId="hplc-labpad-modal"
    />
  );
}

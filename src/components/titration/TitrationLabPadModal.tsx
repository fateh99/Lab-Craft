import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Tablet,
  X,
} from 'lucide-react';
import {
  TITRATION_ANALYTE_VOLUME_ML,
  TITRATION_TITRANT_MOLARITY,
  TitrationEvaluation,
  TitrationState,
  buildTitrationLabPadChecklist,
} from '../../engine/titrationEngine';
import { useI18n } from '../../i18n/I18nContext';
import { TranslationKey } from '../../i18n/translations';
import { labAudio } from '../../utils/audio';
import { TitrationCurveSvg } from './TitrationCurveSvg';

export type TitrationLabPadTab = 'mission' | 'theory' | 'data';

interface TitrationLabPadModalProps {
  open: boolean;
  activeTab: TitrationLabPadTab;
  onChangeTab: (tab: TitrationLabPadTab) => void;
  onClose: () => void;
  state: TitrationState;
  evaluation: TitrationEvaluation;
}

const STEP_KEYS: Record<string, TranslationKey> = {
  direction: 'titration.stepDirection',
  indicator: 'titration.stepIndicator',
  bulk: 'titration.stepBulk',
  swirl: 'titration.stepSwirl',
  precision: 'titration.stepPrecision',
  record: 'titration.stepRecord',
};

export function TitrationLabPadModal({
  open,
  activeTab,
  onChangeTab,
  onClose,
  state,
  evaluation,
}: TitrationLabPadModalProps) {
  const { t, dir } = useI18n();

  const checklist = buildTitrationLabPadChecklist(state);
  const doneCount = checklist.filter((c) => c.done).length;
  const pct = Math.round((doneCount / checklist.length) * 100);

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

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={t('titration.labPadTitle')}
          data-testid="titration-labpad-modal"
          dir={dir}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
        >
          <motion.div
            initial={{ y: 20, scale: 0.97, opacity: 0 }}
            animate={{
              y: 0,
              scale: 1,
              opacity: 1,
              transition: { type: 'spring', stiffness: 360, damping: 30 },
            }}
            exit={{
              y: 16,
              scale: 0.97,
              opacity: 0,
              transition: { duration: 0.14 },
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[88dvh] rounded-[26px] border-[3px] border-slate-800 bg-slate-50 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="bg-slate-900 text-white px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-sky-500 text-white flex items-center justify-center shrink-0">
                  <Tablet className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-extrabold truncate">
                    {t('titration.labPadTitle')}
                  </h2>
                  <p className="text-[10.5px] font-semibold text-slate-300 truncate">
                    {t('titration.labPadSubtitle')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                data-testid="titration-labpad-close"
                onClick={() => {
                  labAudio.playClick();
                  onClose();
                }}
                aria-label={t('mobilePhase.closeResultAria')}
                className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Tabs */}
            <div className="px-4 py-2.5 bg-white border-b border-slate-200 grid grid-cols-3 gap-1.5 shrink-0">
              {(
                [
                  {
                    id: 'mission',
                    label: t('titration.tabMission'),
                    icon: ClipboardList,
                  },
                  {
                    id: 'theory',
                    label: t('titration.tabTheory'),
                    icon: BookOpen,
                  },
                  {
                    id: 'data',
                    label: t('titration.tabData'),
                    icon: Activity,
                  },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`titration-labpad-tab-${id}`}
                    onClick={() => {
                      labAudio.playClick();
                      onChangeTab(id);
                    }}
                    className={`h-9 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      active
                        ? 'bg-sky-500 text-white shadow-xs'
                        : 'bg-slate-50 border border-slate-200 text-slate-700 hover:border-sky-300'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Body */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-3.5">
              {activeTab === 'mission' && (
                <>
                  <div className="rounded-2xl bg-sky-50/70 border border-sky-200/80 p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs font-extrabold text-slate-800">
                      <span>{t('titration.progressLabel')}</span>
                      <span dir="ltr" className="font-lab-mono tabular-nums text-sky-700">
                        {doneCount}/{checklist.length} · {pct}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white border border-sky-200/70 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <ul className="space-y-2">
                    {checklist.map((step, idx) => (
                      <li
                        key={step.id}
                        className={`rounded-xl border px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-bold ${
                          step.done
                            ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                            : 'bg-white border-slate-200 text-slate-800'
                        }`}
                      >
                        {step.done ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : (
                          <span className="w-5 h-5 rounded-md bg-slate-100 border border-slate-200 font-lab-mono text-[10.5px] font-extrabold text-slate-600 flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                        )}
                        <span className={step.done ? 'line-through opacity-80' : ''}>
                          {t(STEP_KEYS[step.id])}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              {activeTab === 'theory' && (
                <div className="space-y-3">
                  {/* Stoichiometry Formula Card */}
                  <div className="rounded-2xl bg-white border border-slate-200 p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                        {t('titration.formulaTitle')}
                      </h3>
                      <span
                        dir="ltr"
                        className="font-lab-mono text-xs font-extrabold text-sky-700 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-lg"
                      >
                        C₁V₁ = C₂V₂
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-slate-600 leading-relaxed">
                      {t('titration.formulaBody')}
                    </p>
                  </div>

                  {/* Compendial Indicator pH Table */}
                  <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                    <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-extrabold text-slate-800">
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

                  {/* Swirl Lingering Theory */}
                  <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-3.5 space-y-1">
                    <h3 className="text-xs font-extrabold text-amber-950">
                      {t('titration.swirlTheoryTitle')}
                    </h3>
                    <p className="text-xs font-semibold text-amber-900/90 leading-relaxed">
                      {t('titration.swirlTheoryBody')}
                    </p>
                  </div>
                </div>
              )}

              {activeTab === 'data' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-2xl bg-white border border-slate-200 p-3">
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

                    <div className="rounded-2xl bg-white border border-slate-200 p-3">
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

                    <div className="rounded-2xl bg-white border border-slate-200 p-3">
                      <div className="text-[10.5px] font-bold text-slate-500">
                        {t('titration.dataIndicatorLabel')}
                      </div>
                      <div className="text-xs font-extrabold text-slate-800 mt-1 truncate">
                        {indicatorLabel} ({state.indicatorDrops})
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white border border-slate-200 p-3">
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
                    <div className="rounded-2xl bg-slate-100 border border-slate-200 px-3.5 py-3 text-xs font-semibold text-slate-600 text-center">
                      {t('titration.dataLiveHint')}
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

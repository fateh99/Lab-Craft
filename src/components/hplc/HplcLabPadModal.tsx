import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  Tablet,
  X,
} from 'lucide-react';
import {
  FirstPersonHplcState,
  HplcEvaluationResult,
} from '../../engine/hplcBenchEngine';
import {
  LabPadTheoryNoteId,
  LabStationId,
  buildHplcLabPadChecklist,
  getUnlockedTheoryNotes,
} from '../../engine/lab3dEngine';
import { useI18n } from '../../i18n/I18nContext';
import { ChromatogramCanvas } from './ChromatogramCanvas';
import { ChromatogramPoint } from '../../engine/hplcEngine';

export type HplcLabPadTab = 'mission' | 'theory' | 'data';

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
}

/**
 * Signature Labster-style Glassmorphic "LabPad" Virtual Tablet Overlay.
 * Houses all mission checklist items, scientific theory notes, and live HPLC data
 * so the 3D viewport stays 100% uncluttered.
 */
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
}: HplcLabPadModalProps) {
  const { t } = useI18n();
  const checklist = buildHplcLabPadChecklist(bench, hasRunHplc);
  const unlockedNotes = new Set<LabPadTheoryNoteId>(
    getUnlockedTheoryNotes(bench)
  );
  const recordedMg = bench.flaskPowderMg > 0 ? bench.flaskPowderMg : bench.foilPowderMg;

  const theoryCards: Array<{
    id: LabPadTheoryNoteId;
    title: string;
    body: string;
  }> = [
    {
      id: 'dosage_math',
      title: t('lab3d.theoryDosageTitle'),
      body: t('lab3d.theoryDosageBody'),
    },
    {
      id: 'solvent_why',
      title: t('hplcBench.eduSolventTitle'),
      body: t('hplcBench.eduSolventBody'),
    },
    {
      id: 'filter045_why',
      title: t('hplcBench.eduFilterTitle'),
      body: t('hplcBench.eduFilterBody'),
    },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          data-testid="hplc-labpad-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none' }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-2 sm:p-5 bg-slate-900/45 backdrop-blur-md"
        >
          {/* Virtual Tablet Chassis */}
          <motion.div
            initial={{ y: 42, scale: 0.96, opacity: 0 }}
            animate={{
              y: 0,
              scale: 1,
              opacity: 1,
              transition: { type: 'spring', stiffness: 320, damping: 28 },
            }}
            exit={{
              y: 20,
              scale: 0.97,
              opacity: 0,
              transition: { duration: 0.14, ease: 'easeIn' },
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[86dvh] rounded-3xl bg-[#FFFDF9]/95 border-[3px] border-slate-800 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Tablet Top Hardware Bar */}
            <div className="shrink-0 px-4 py-3 bg-slate-900 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-sky-500 text-white flex items-center justify-center shrink-0">
                  <Tablet className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-extrabold leading-tight truncate">
                    {t('lab3d.labPadTitle')} · {t('hplcBench.title')}
                  </h2>
                  <p className="text-[11px] text-slate-300 font-medium truncate">
                    {t('lab3d.labPadSubtitle')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                data-testid="labpad-close-btn"
                onClick={onClose}
                aria-label={t('hplcBench.closeOverlay')}
                className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 3 Bilingual Tablet Tabs: Mission / Theory / Data */}
            <div className="shrink-0 px-4 pt-3 pb-2 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
              {(
                [
                  {
                    id: 'mission' as const,
                    label: t('lab3d.tabMission'),
                    icon: ClipboardCheck,
                  },
                  {
                    id: 'theory' as const,
                    label: t('lab3d.tabTheory'),
                    icon: BookOpen,
                  },
                  {
                    id: 'data' as const,
                    label: t('lab3d.tabData'),
                    icon: Activity,
                  },
                ]
              ).map(({ id, label, icon: Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`labpad-tab-${id}`}
                    onClick={() => onChangeTab(id)}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs sm:text-sm font-extrabold transition-colors cursor-pointer ${
                      active
                        ? 'bg-sky-500 text-white shadow-xs'
                        : 'bg-white text-slate-600 border border-slate-200 hover:border-sky-300 hover:text-sky-700'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Tab Body */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-3">
              {/* TAB 1: MISSION CHECKLIST */}
              {activeTab === 'mission' && (
                <div data-testid="labpad-panel-mission" className="space-y-3">
                  <div className="rounded-2xl bg-sky-50 border border-sky-200 p-3.5">
                    <div className="flex items-center justify-between text-xs font-extrabold text-sky-900 mb-2">
                      <span>{t('lab3d.missionProgress')}</span>
                      <span className="font-lab-mono tabular-nums">
                        {checklist.completedCount}/{checklist.steps.length} ·{' '}
                        {checklist.progressPct}%
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-sky-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${checklist.progressPct}%` }}
                      />
                    </div>
                  </div>

                  <ul className="space-y-2">
                    {checklist.steps.map((step, idx) => (
                      <li
                        key={step.id}
                        className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 ${
                          step.done
                            ? 'bg-emerald-50/75 border-emerald-200 text-emerald-950'
                            : 'bg-white border-slate-200 text-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 text-xs font-lab-mono font-extrabold ${
                              step.done
                                ? 'bg-emerald-500 text-white'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {step.done ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              idx + 1
                            )}
                          </span>
                          <span
                            className={`text-xs sm:text-sm font-bold leading-snug ${
                              step.done ? 'line-through opacity-80' : ''
                            }`}
                          >
                            {t(`lab3d.${step.labelKey}`)}
                          </span>
                        </div>

                        {!step.done && (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectStation(step.station);
                              onClose();
                            }}
                            className="shrink-0 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-[11px] font-extrabold cursor-pointer"
                          >
                            {step.station === 'weighing'
                              ? t('lab3d.stationWeighing')
                              : step.station === 'prep'
                                ? t('lab3d.stationPrep')
                                : t('lab3d.stationHplc')}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* TAB 2: SCIENTIFIC THEORY NOTES */}
              {activeTab === 'theory' && (
                <div data-testid="labpad-panel-theory" className="space-y-3">
                  {theoryCards.map((card) => {
                    const isUnlocked = unlockedNotes.has(card.id);
                    return (
                      <div
                        key={card.id}
                        className={`rounded-2xl border p-4 space-y-1.5 ${
                          isUnlocked
                            ? 'bg-white border-sky-200 shadow-xs'
                            : 'bg-slate-50 border-slate-200 opacity-75'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                            {isUnlocked ? (
                              <BookOpen className="w-4 h-4 text-sky-600 shrink-0" />
                            ) : (
                              <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                            )}
                            <span>{card.title}</span>
                          </h3>
                          <span
                            className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md ${
                              isUnlocked
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {isUnlocked ? t('lab3d.theoryUnlocked') : '—'}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed font-medium">
                          {isUnlocked ? card.body : t('lab3d.theoryLockedHint')}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* TAB 3: LIVE DATA & CHROMATOGRAM */}
              {activeTab === 'data' && (
                <div data-testid="labpad-panel-data" className="space-y-3.5">
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="rounded-xl bg-white border border-slate-200 p-3 text-center">
                      <div className="text-[11px] font-bold text-slate-500">
                        {t('lab3d.dataWeightLabel')}
                      </div>
                      <div className="font-lab-mono text-sm sm:text-base font-extrabold text-slate-900 tabular-nums mt-0.5">
                        {recordedMg.toFixed(1)} mg
                      </div>
                    </div>
                    <div className="rounded-xl bg-white border border-slate-200 p-3 text-center">
                      <div className="text-[11px] font-bold text-slate-500">
                        {t('lab3d.dataSolventLabel')}
                      </div>
                      <div className="font-lab-mono text-sm sm:text-base font-extrabold text-sky-700 tabular-nums mt-0.5">
                        {bench.flaskSolventMl} mL
                      </div>
                    </div>
                    <div className="rounded-xl bg-white border border-slate-200 p-3 text-center">
                      <div className="text-[11px] font-bold text-slate-500">
                        {t('lab3d.dataFilterLabel')}
                      </div>
                      <div
                        className={`text-xs sm:text-sm font-extrabold mt-1 ${
                          bench.vialFilteredWith045
                            ? 'text-emerald-600'
                            : 'text-amber-600'
                        }`}
                      >
                        {bench.vialFilteredWith045
                          ? t('lab3d.dataFilterYes')
                          : t('lab3d.dataFilterNo')}
                      </div>
                    </div>
                  </div>

                  {evaluation ? (
                    <div className="space-y-3">
                      <div className="h-44 sm:h-48 rounded-2xl overflow-hidden border border-slate-800">
                        <ChromatogramCanvas
                          points={liveSeries}
                          progress={chromProgress}
                          overpressureTriggered={overpressureTriggered}
                          stdLabel={t('hplc.legendStd')}
                          smpLabel={t('hplc.legendSmp')}
                        />
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <div className="rounded-xl bg-white border border-slate-200 p-2.5 text-center">
                          <div className="text-[10px] font-bold text-slate-500">
                            {t('hplc.metricAssay')}
                          </div>
                          <div
                            className={`font-lab-mono text-sm font-extrabold tabular-nums ${
                              evaluation.passed
                                ? 'text-emerald-600'
                                : 'text-rose-600'
                            }`}
                          >
                            {evaluation.assayPercent.toFixed(1)}%
                          </div>
                        </div>
                        <div className="rounded-xl bg-white border border-slate-200 p-2.5 text-center">
                          <div className="text-[10px] font-bold text-slate-500">
                            {t('hplc.metricStdArea')}
                          </div>
                          <div className="font-lab-mono text-sm font-extrabold text-sky-700 tabular-nums">
                            {evaluation.stdPeakArea}
                          </div>
                        </div>
                        <div className="rounded-xl bg-white border border-slate-200 p-2.5 text-center">
                          <div className="text-[10px] font-bold text-slate-500">
                            {t('hplc.metricSmpArea')}
                          </div>
                          <div className="font-lab-mono text-sm font-extrabold text-emerald-700 tabular-nums">
                            {evaluation.smpPeakArea}
                          </div>
                        </div>
                        <div className="rounded-xl bg-white border border-slate-200 p-2.5 text-center">
                          <div className="text-[10px] font-bold text-slate-500">
                            {t('hplc.metricTailing')}
                          </div>
                          <div className="font-lab-mono text-sm font-extrabold text-slate-800 tabular-nums">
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
                    <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-300 p-6 text-center text-xs sm:text-sm font-semibold text-slate-600">
                      {t('lab3d.dataPendingChrom')}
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

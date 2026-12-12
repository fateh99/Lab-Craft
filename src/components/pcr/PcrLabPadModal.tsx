import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  Tablet,
  X,
} from 'lucide-react';
import {
  PCR_TARGET_AMPLICON_BP,
  PcrGelEvaluation,
  PcrGelSceneId,
  PcrGelState,
  PcrLabPadStep,
  PcrTheoryNoteId,
  buildPcrLabPadChecklist,
  getElectrodePolarity,
  getUnlockedPcrTheoryNotes,
} from '../../engine/pcrGelEngine';
import { useI18n } from '../../i18n/I18nContext';
import { TranslationKey } from '../../i18n/translations';
import { UvGelSnapshotSvg } from './PcrGelScene';

export type PcrLabPadTab = 'mission' | 'theory' | 'data';

interface PcrLabPadModalProps {
  open: boolean;
  activeTab: PcrLabPadTab;
  onChangeTab: (tab: PcrLabPadTab) => void;
  onClose: () => void;
  state: PcrGelState;
  evaluation: PcrGelEvaluation;
  onSelectScene: (scene: PcrGelSceneId) => void;
}

const STEP_LABEL_MAP: Record<PcrLabPadStep['id'], TranslationKey> = {
  prep_mix: 'pcrGel.stepPrepMix',
  tip_hygiene: 'pcrGel.stepTipHygiene',
  load_cycler: 'pcrGel.stepLoadCycler',
  run_pcr: 'pcrGel.stepRunPcr',
  load_gel: 'pcrGel.stepLoadGel',
  wire_and_run: 'pcrGel.stepWireAndRun',
  inspect_uv: 'pcrGel.stepInspectUv',
};

export function PcrLabPadModal({
  open,
  activeTab,
  onChangeTab,
  onClose,
  state,
  evaluation,
  onSelectScene,
}: PcrLabPadModalProps) {
  const { t } = useI18n();
  const checklist = buildPcrLabPadChecklist(state);
  const unlockedNotes = new Set<PcrTheoryNoteId>(
    getUnlockedPcrTheoryNotes(state)
  );
  const polarity = getElectrodePolarity(state);

  const theoryCards: Array<{
    id: PcrTheoryNoteId;
    title: string;
    body: string;
  }> = [
    {
      id: 'aseptic_tips',
      title: t('pcrGel.theoryTipsTitle'),
      body: t('pcrGel.theoryTipsBody'),
    },
    {
      id: 'annealing_tm',
      title: t('pcrGel.theoryAnnealingTitle'),
      body: t('pcrGel.theoryAnnealingBody'),
    },
    {
      id: 'run_to_red',
      title: t('pcrGel.theoryRunRedTitle'),
      body: t('pcrGel.theoryRunRedBody'),
    },
  ];

  const sceneLabel = (scene: PcrGelSceneId) =>
    scene === 'prep'
      ? t('pcrGel.stagePrep')
      : scene === 'cycler'
        ? t('pcrGel.stageCycler')
        : t('pcrGel.stageGel');

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          data-testid="pcr-labpad-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none' }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-2 sm:p-5 bg-slate-900/45 backdrop-blur-md"
        >
          <motion.div
            initial={{ y: 36, scale: 0.96, opacity: 0 }}
            animate={{
              y: 0,
              scale: 1,
              opacity: 1,
              transition: { type: 'spring', stiffness: 320, damping: 28 },
            }}
            exit={{
              y: 18,
              scale: 0.97,
              opacity: 0,
              transition: { duration: 0.14 },
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[86dvh] rounded-3xl bg-[#FFFDF9]/95 border-[3px] border-slate-800 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="shrink-0 px-4 py-3 bg-slate-900 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-sky-500 text-white flex items-center justify-center shrink-0">
                  <Tablet className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-extrabold leading-tight truncate">
                    {t('pcrGel.labPadTitle')}
                  </h2>
                  <p className="text-[11px] text-slate-300 font-medium truncate">
                    {t('pcrGel.labPadSubtitle')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                data-testid="pcr-labpad-close-btn"
                onClick={onClose}
                aria-label={t('hplcBench.closeOverlay')}
                className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 3 Tabs: Mission / Theory / Data */}
            <div className="shrink-0 px-4 pt-3 pb-2 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
              {(
                [
                  { id: 'mission' as const, label: t('lab3d.tabMission'), icon: ClipboardCheck },
                  { id: 'theory' as const, label: t('lab3d.tabTheory'), icon: BookOpen },
                  { id: 'data' as const, label: t('lab3d.tabData'), icon: Activity },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`pcr-labpad-tab-${id}`}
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

            {/* Body */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-3">
              {activeTab === 'mission' && (
                <div data-testid="pcr-labpad-panel-mission" className="space-y-3">
                  <div className="rounded-2xl bg-sky-50 border border-sky-200 p-3.5">
                    <div className="flex items-center justify-between text-xs font-extrabold text-sky-900 mb-2">
                      <span>{t('lab3d.missionProgress')}</span>
                      <span dir="ltr" className="font-lab-mono tabular-nums">
                        {checklist.completedCount}/{checklist.steps.length} · {checklist.progressPct}%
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
                            {step.done ? <CheckCircle2 className="w-3.5 h-3.5" /> : idx + 1}
                          </span>
                          <span
                            className={`text-xs sm:text-sm font-bold leading-snug ${
                              step.done ? 'line-through opacity-80' : ''
                            }`}
                          >
                            {t(STEP_LABEL_MAP[step.id])}
                          </span>
                        </div>

                        {!step.done && (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectScene(step.scene);
                              onClose();
                            }}
                            className="shrink-0 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-[11px] font-extrabold cursor-pointer"
                          >
                            {sceneLabel(step.scene)}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {activeTab === 'theory' && (
                <div data-testid="pcr-labpad-panel-theory" className="space-y-3">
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

              {activeTab === 'data' && (
                <div data-testid="pcr-labpad-panel-data" className="space-y-3.5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="rounded-xl bg-white border border-slate-200 p-3 text-center">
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
                    <div className="rounded-xl bg-white border border-slate-200 p-3 text-center">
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
                    <div className="rounded-xl bg-white border border-slate-200 p-3 text-center">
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
                    <div className="rounded-xl bg-white border border-slate-200 p-3 text-center">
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
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

import { Suspense, lazy, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  ClipboardList,
  Compass,
  Lightbulb,
  Lock,
  Tablet,
  X,
} from 'lucide-react';
import {
  LabChecklistStep,
  MissionDefinition,
  MissionMode,
} from '../types/lab';
import { CompendialOrganismSpec } from '../data/compendialOrganisms';
import { getLabPadContent } from '../data/labPadRegistry';
import { getMediumSpec } from '../data/missions';
import { getMissionScienceSpec } from '../data/scienceTheoryData';
import {
  buildGrowthCurveData,
  isQuizQuestionUnlocked,
} from '../engine/labPadEngine';
import { LabPadTab, useLabStore } from '../store/useLabStore';
import { useLabDiagnosticsOptional } from '../context/LabDiagnosticsContext';
import { useI18n } from '../i18n/I18nContext';
import { labAudio } from '../utils/audio';
import { playError, playSuccess } from '../utils/soundEngine';

const LiveLabChart = lazy(() => import('./science/LiveLabChart'));
const FormulaBlock = lazy(() => import('./science/FormulaBlock'));
const MoleculeViewer = lazy(() => import('./science/MoleculeViewer'));

interface LabPadDrawerProps {
  mission: MissionDefinition;
  mode: MissionMode;
  steps: LabChecklistStep[];
  hasEvaluation: boolean;
  selectedOrganism?: CompendialOrganismSpec;
  onTriggerHint: () => void;
}

export function LabPadDrawer({
  mission,
  mode,
  steps,
  hasEvaluation,
  selectedOrganism,
  onTriggerHint,
}: LabPadDrawerProps) {
  const { lang, t, loc } = useI18n();
  const isExam = mode === 'exam';
  const ctx = useLabDiagnosticsOptional();
  const [hintRevealed, setHintRevealed] = useState(false);
  const hintsUsedCount = ctx?.hintsUsedCount ?? (hintRevealed ? 1 : 0);
  const registryPad = getLabPadContent('micro-isolation-identification');

  const labPadOpen = useLabStore((s) => s.labPadOpen);
  const labPadTab = useLabStore((s) => s.labPadTab);
  const progressPct = useLabStore((s) => s.progressPct);
  const quizAnswers = useLabStore((s) => s.quizAnswers);
  const toggleLabPad = useLabStore((s) => s.toggleLabPad);
  const setLabPadOpen = useLabStore((s) => s.setLabPadOpen);
  const setLabPadTab = useLabStore((s) => s.setLabPadTab);
  const answerQuizQuestion = useLabStore((s) => s.answerQuizQuestion);

  const growthData = useMemo(() => buildGrowthCurveData(mission), [mission]);
  const scienceSpec = useMemo(() => getMissionScienceSpec(mission), [mission]);
  const targetMediumSpec = mission.expectedMedium
    ? getMediumSpec(mission.expectedMedium)
    : selectedOrganism
      ? getMediumSpec(selectedOrganism.expectedMedium)
      : null;

  const completedCount = steps.filter((s) => s.done).length;
  const quizQuestions = mission.quizQuestions ?? [];
  const unlockedQuizCount = quizQuestions.filter((q) =>
    isQuizQuestionUnlocked(q, progressPct, hasEvaluation)
  ).length;
  const unansweredUnlockedCount = quizQuestions.filter(
    (q) =>
      isQuizQuestionUnlocked(q, progressPct, hasEvaluation) &&
      quizAnswers[q.id] === undefined
  ).length;

  const normalizedTab: 'overview' | 'mission' | 'theory' =
    labPadTab === 'quiz' ? 'mission' : labPadTab;

  const tabs: Array<{ id: LabPadTab; label: string; icon: typeof ClipboardList }> =
    [
      {
        id: 'overview',
        label: lang === 'ar' ? 'لمحة تعريفية' : 'Overview',
        icon: Compass,
      },
      {
        id: 'mission',
        label: lang === 'ar' ? 'المهام المطلوبة' : 'Missions',
        icon: ClipboardList,
      },
      {
        id: 'theory',
        label: lang === 'ar' ? 'النظرية والمعايير' : 'Theory',
        icon: BookOpen,
      },
    ];

  return (
    <div className="fixed bottom-19 end-2.5 lg:bottom-4 lg:end-5 z-40 pointer-events-none flex flex-col items-end gap-2">
      {/* Collapsible Semi-Transparent LabPad Overlay */}
      <AnimatePresence>
        {labPadOpen && (
          <motion.aside
            key="labpad-drawer"
            data-testid="labpad-drawer"
            aria-label={t('labpad.title')}
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="pointer-events-auto w-[min(92vw,350px)] max-h-[68dvh] flex flex-col rounded-3xl border border-slate-200 bg-white/95 backdrop-blur-md shadow-2xl overflow-hidden"
          >
            {/* LabPad Header */}
            <div className="px-3.5 py-2.5 bg-slate-900 text-white flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Tablet
                  className="w-4 h-4 text-sky-400 shrink-0"
                  aria-hidden="true"
                />
                <span className="text-xs font-extrabold truncate">
                  {t('labpad.title')}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  dir="ltr"
                  className="font-lab-mono text-[11px] font-bold text-emerald-400"
                >
                  {progressPct}%
                </span>
                <button
                  type="button"
                  data-testid="labpad-close-btn"
                  onClick={() => {
                    labAudio.playClick();
                    setLabPadOpen(false);
                  }}
                  aria-label={t('labpad.collapseAria')}
                  className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* 3 Tabs: Overview | Missions | Theory */}
            <div
              role="tablist"
              aria-label={t('labpad.title')}
              className="grid grid-cols-3 gap-1 p-1.5 bg-slate-100/90 border-b border-slate-200 shrink-0"
            >
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = normalizedTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    data-testid={`labpad-tab-${tab.id}`}
                    aria-selected={active}
                    onClick={() => {
                      labAudio.playClick();
                      setLabPadTab(tab.id);
                    }}
                    className={`py-1.5 px-1.5 rounded-lg text-[11px] font-extrabold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-sky-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Tab Content Area */}
            <div className="p-3.5 overflow-y-auto flex-1 space-y-3 text-xs">
              {normalizedTab === 'overview' ? (
                /* TAB 1: OVERVIEW */
                <div data-testid="labpad-overview-panel" className="space-y-2.5">
                  <div className="rounded-xl border border-sky-200 bg-sky-50/80 p-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold text-sky-800">
                      <span>{registryPad.trackLabel[lang]}</span>
                      <span dir="ltr" className="font-lab-mono">{registryPad.standardCode}</span>
                    </div>
                    <h3 className="font-extrabold text-slate-900">{loc(mission.title)}</h3>
                    <p className="text-slate-700 leading-relaxed">{registryPad.overview.objective[lang]}</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-1">
                    <h4 className="font-extrabold text-slate-900">
                      {lang === 'ar' ? 'الأهمية المخبرية' : 'Clinical & QC Importance'}
                    </h4>
                    <p className="text-slate-700 leading-relaxed">{registryPad.overview.importance[lang]}</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-1">
                    <h4 className="font-extrabold text-slate-900">
                      {lang === 'ar' ? 'سياق العينة والأدوات' : 'Specimen & Bench Setup'}
                    </h4>
                    <p className="text-slate-700 leading-relaxed">{registryPad.overview.specimenContext[lang]}</p>
                  </div>
                </div>
              ) : normalizedTab === 'mission' ? (
                /* TAB 2: LIVE MISSION CHECKLIST (ZUSTAND SYNCED) */
                <div data-testid="labpad-mission-panel" className="space-y-2.5">
                  {isExam && (
                    <div
                      data-testid="labpad-drawer-exam-banner"
                      className="rounded-xl border border-amber-300 bg-amber-50/95 p-2.5 space-y-2 text-[11px] text-amber-950"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-slate-900 text-amber-300 border border-slate-800">
                          {lang === 'ar'
                            ? 'وضع امتحان بدون تلميحات'
                            : 'No-Hints Exam Mode'}
                        </span>
                        <span
                          data-testid="labpad-drawer-hints-used"
                          className="font-lab-mono tabular-nums text-[10px] font-extrabold text-amber-900"
                        >
                          {lang === 'ar'
                            ? `التلميحات: ${hintsUsedCount}`
                            : `Hints used: ${hintsUsedCount}`}
                        </span>
                      </div>
                      <p className="font-bold leading-snug">
                        {lang === 'ar'
                          ? 'وضع الامتحان: التلميحات الفورية مخفية وتُقيَّم كل الأخطاء بعد التسليم.'
                          : 'Exam Mode: live warnings & numeric spoilers hidden until Post-Lab Autopsy.'}
                      </p>
                      <button
                        type="button"
                        data-testid="labpad-drawer-reveal-hint-btn"
                        onClick={() => {
                          labAudio.playClick();
                          setHintRevealed(true);
                          ctx?.recordHintUsed();
                          setLabPadOpen(false);
                          onTriggerHint();
                        }}
                        className="h-8 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 border border-amber-500 text-slate-950 font-extrabold text-[11px] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Lightbulb className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{lang === 'ar' ? 'كشف تلميح' : 'Reveal Hint'}</span>
                      </button>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-slate-700">
                      {t('labpad.checklistHeader')}
                    </span>
                    <span className="tabular-nums text-[11px] font-bold text-sky-700 shrink-0">
                      {t('labpad.stepsDoneCount', {
                        done: completedCount,
                        total: steps.length,
                      })}
                    </span>
                  </div>

                  <ul className="space-y-1.5">
                    {steps.map((step) => (
                      <li
                        key={step.id}
                        data-testid={`checklist-step-${step.id}`}
                        data-done={step.done ? 'true' : 'false'}
                        className={`flex items-start gap-2 rounded-xl px-2.5 py-2 border transition-colors ${
                          step.done
                            ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                            : 'bg-white/90 border-slate-200 text-slate-800'
                        }`}
                      >
                        {step.done ? (
                          <CheckCircle2
                            className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            className="w-4 h-4 text-slate-300 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        )}
                        <span
                          className={`leading-snug font-semibold ${
                            step.done ? 'line-through opacity-75' : ''
                          }`}
                        >
                          {loc(step.label)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {!isExam && (
                    <button
                      type="button"
                      onClick={() => {
                        labAudio.playClick();
                        setLabPadOpen(false);
                        onTriggerHint();
                      }}
                      className="tactile-btn w-full py-2 px-3 rounded-xl bg-amber-400 border-amber-500 text-slate-950 hover:bg-amber-300 font-extrabold text-xs inline-flex items-center justify-center gap-1.5"
                    >
                      <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('labpad.spotlightBtn')}</span>
                    </button>
                  )}

                  {!isExam && quizQuestions.length > 0 && (
                    <div data-testid="labpad-quiz-panel" className="pt-2 border-t border-slate-200 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-600">
                        <span>{t('labpad.quizProgressHeader')}</span>
                        <span className="font-lab-mono text-sky-700">
                          {unlockedQuizCount}/{quizQuestions.length}
                        </span>
                      </div>
                      {quizQuestions.map((q, qIdx) => {
                        const unlocked = isQuizQuestionUnlocked(
                          q,
                          progressPct,
                          hasEvaluation
                        );
                        const picked = quizAnswers[q.id];
                        const answered = picked !== undefined;
                        const isCorrect = picked === q.correctIndex;
                        if (!unlocked) {
                          return (
                            <div
                              key={q.id}
                              data-testid={`quiz-locked-${q.id}`}
                              className="rounded-xl border border-dashed border-slate-300 bg-slate-50/80 p-2.5 flex items-center gap-2 text-slate-500"
                            >
                              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span className="font-semibold text-[11px]">
                                Q{qIdx + 1}: {t('labpad.quizLockedLabel', { pct: q.unlockAtPct })}
                              </span>
                            </div>
                          );
                        }
                        return (
                          <div
                            key={q.id}
                            data-testid={`quiz-card-${q.id}`}
                            className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-1.5"
                          >
                            <div className="font-extrabold text-slate-900 leading-snug">
                              {qIdx + 1}. {loc(q.question)}
                            </div>
                            <div className="space-y-1">
                              {q.options.map((opt, optIdx) => {
                                const isPickedOpt = picked === optIdx;
                                const isRightOpt = q.correctIndex === optIdx;
                                let optStyle =
                                  'bg-slate-50 border-slate-200 text-slate-800 hover:bg-sky-50 hover:border-sky-300';
                                if (answered) {
                                  if (isRightOpt) {
                                    optStyle = 'bg-emerald-50 border-emerald-400 text-emerald-900 font-bold';
                                  } else if (isPickedOpt) {
                                    optStyle = 'bg-rose-50 border-rose-400 text-rose-900';
                                  } else {
                                    optStyle = 'bg-slate-50 border-slate-200 text-slate-400';
                                  }
                                }
                                return (
                                  <button
                                    key={optIdx}
                                    type="button"
                                    disabled={answered}
                                    onClick={() => {
                                      const correct = optIdx === q.correctIndex;
                                      if (correct) playSuccess();
                                      else playError();
                                      answerQuizQuestion(q.id, optIdx, correct);
                                    }}
                                    className={`w-full text-start px-2.5 py-1.5 rounded-lg border text-[11px] transition-colors ${optStyle}`}
                                  >
                                    {loc(opt)}
                                  </button>
                                );
                              })}
                            </div>
                            {answered && (
                              <div
                                className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                                  isCorrect ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'
                                }`}
                              >
                                <div className="font-extrabold">{isCorrect ? t('labpad.quizCorrect') : t('labpad.quizIncorrect')}</div>
                                <p>{loc(q.explanation)}</p>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                /* TAB 3: SCIENTIFIC THEORY + COMPENDIAL ORGANISM SPEC + RECHARTS GROWTH CURVE */
                <div data-testid="labpad-theory-panel" className="space-y-3">
                  {selectedOrganism && (
                    <div
                      data-testid="labpad-compendial-card"
                      className="rounded-xl border border-sky-200 bg-sky-50/75 p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-slate-900 italic">
                          {selectedOrganism.scientificName}
                        </span>
                        <span className="font-lab-mono text-[10px] font-extrabold text-sky-800 shrink-0">
                          {selectedOrganism.pharmacopoeiaRef}
                        </span>
                      </div>
                      <div className="text-[11px] font-bold text-slate-600">
                        {loc(selectedOrganism.gramOrTypeBadge)} ·{' '}
                        <span dir="ltr" className="font-lab-mono text-sky-700">
                          {selectedOrganism.incubation.tempLabel}
                        </span>{' '}
                        · {loc(selectedOrganism.incubation.timeLabel)}
                      </div>
                      <p className="text-slate-700 leading-relaxed">
                        {loc(selectedOrganism.labPadTheory)}
                      </p>
                      <p className="text-[11px] text-slate-600">
                        <strong className="text-slate-800">
                          {t('compendial.mediaSpec')}:{' '}
                        </strong>
                        {loc(selectedOrganism.compendialMediaSummary)}
                      </p>
                    </div>
                  )}

                  <div>
                    <h3 className="font-extrabold text-slate-900 mb-1">
                      {mission.subculturingGuide
                        ? loc(mission.subculturingGuide.reactionTitle)
                        : t('labpad.theoryPrincipleTitle')}
                    </h3>
                    <p className="text-slate-700 leading-relaxed">
                      {mission.subculturingGuide
                        ? loc(mission.subculturingGuide.reactionExplanation)
                        : loc(mission.scientificBrief)}
                    </p>
                  </div>

                  {/* Lazy-Loaded KaTeX Chemical / Kinetics Equation */}
                  <Suspense
                    fallback={
                      <div className="h-14 rounded-xl border border-slate-200 bg-slate-50 animate-pulse" />
                    }
                  >
                    <FormulaBlock
                      latex={scienceSpec.equationLatex}
                      caption={loc(scienceSpec.equationCaption)}
                    />
                  </Suspense>

                  {/* Lazy-Loaded LiveLabChart (Recharts) Growth Kinetics Curve */}
                  <Suspense
                    fallback={
                      <div className="h-44 rounded-xl border border-slate-200 bg-white animate-pulse" />
                    }
                  >
                    <LiveLabChart
                      data={growthData}
                      xKey="hourLabel"
                      variant="area"
                      title={t('labpad.theoryChartTitle')}
                      yDomain={[1, 10]}
                      height={144}
                      series={[
                        {
                          dataKey: 'optimalLogCfu',
                          name: t('labpad.theoryOptimalSeries'),
                          color: '#0EA5E9',
                        },
                        {
                          dataKey: 'suboptimalLogCfu',
                          name: t('labpad.theorySuboptimalSeries'),
                          color: '#F59E0B',
                          dashed: true,
                        },
                      ]}
                      legendLabels={[
                        {
                          label: `${t('labpad.theoryOptimalSeries')} (${mission.incubation?.tempC ?? 37}°C)`,
                          color: '#0EA5E9',
                        },
                        {
                          label: t('labpad.theorySuboptimalSeries'),
                          color: '#F59E0B',
                        },
                      ]}
                    />
                  </Suspense>

                  {/* Lazy-Loaded 3Dmol Interactive Substrate Molecule Viewer */}
                  <Suspense
                    fallback={
                      <div className="h-40 rounded-xl border border-slate-200 bg-[#FFFDF9] animate-pulse" />
                    }
                  >
                    <MoleculeViewer
                      sdf={scienceSpec.sdf}
                      title={loc(scienceSpec.moleculeName)}
                      formula={scienceSpec.chemicalFormula}
                      height={138}
                    />
                  </Suspense>

                  {/* Target Medium Quick Facts */}
                  {targetMediumSpec && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-2.5 space-y-1">
                      <div className="font-extrabold text-slate-900">
                        {t('labpad.theoryMediaSpecs')}: {targetMediumSpec.code}
                      </div>
                      <p className="text-slate-700">
                        <strong className="text-slate-900">
                          {t('mediaGuide.selectiveAgent')}:{' '}
                        </strong>
                        {loc(targetMediumSpec.selectiveAgent)}
                      </p>
                      <p className="text-slate-700">
                        <strong className="text-slate-900">
                          {t('mediaGuide.differentialIndicator')}:{' '}
                        </strong>
                        {loc(targetMediumSpec.differentialIndicator)}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Floating Tactile LabPad Toggle Button (Unified Single-Hero Studio FAB) */}
      <motion.button
        type="button"
        data-testid="labpad-toggle-btn"
        aria-expanded={labPadOpen}
        aria-label={t('hud.labPadToggleAria')}
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.96 }}
        onClick={() => {
          labAudio.playClick();
          toggleLabPad();
        }}
        className={`hidden lg:inline-flex pointer-events-auto tactile-btn h-11 px-3.5 rounded-2xl font-extrabold text-xs items-center gap-2 shadow-xl whitespace-nowrap cursor-pointer ${
          labPadOpen
            ? 'bg-sky-600 border-sky-700 text-white'
            : 'bg-slate-900 hover:bg-slate-800 border-2 border-sky-400/70 text-white'
        }`}
      >
        <Tablet
          className={`w-4 h-4 shrink-0 ${labPadOpen ? 'text-white' : 'text-sky-400'}`}
          aria-hidden="true"
        />
        <span className="hidden sm:inline">{t('hud.labPadBtn')}</span>
        {!isExam && unansweredUnlockedCount > 0 && !labPadOpen && (
          <span className="font-lab-mono text-[10px] px-1.5 py-0.5 rounded-md bg-amber-400 text-slate-950 font-extrabold">
            {unansweredUnlockedCount}
          </span>
        )}
      </motion.button>
    </div>
  );
}

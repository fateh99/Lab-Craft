import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Compass,
  FlaskConical,
  Lightbulb,
  ShieldCheck,
  Tablet,
  X,
} from 'lucide-react';
import { useLabDiagnosticsOptional } from '../context/LabDiagnosticsContext';
import { getLabPadContentSafe } from '../data/labPadRegistry';
import { getConcentrationGuide } from '../data/labPad/concentrationGuides';
import { getLabById, resolveLabId } from '../data/labRegistry';
import { useI18n } from '../i18n/I18nContext';
import type {
  LabId,
  LabPadTabId,
  LabRunMode,
} from '../types/labDiagnostics';
import { labAudio } from '../utils/audio';

export interface UnifiedLabPadModalProps {
  open: boolean;
  labId: LabId;
  onClose: () => void;
  initialTab?: LabPadTabId;
  activeTab?: LabPadTabId;
  onChangeTab?: (tab: LabPadTabId) => void;
  /** Optional override for mode when rendered outside LabDiagnosticsProvider */
  mode?: LabRunMode;
  /** Optional override for completed step IDs if managed locally */
  completedStepIds?: string[];
  /** Optional extra content rendered under the Missions checklist */
  extraMissionsSlot?: React.ReactNode;
  /** Optional extra content rendered under Theory (e.g. live HPLC telemetry/chart) */
  extraTheorySlot?: React.ReactNode;
  testId?: string;
}

export function UnifiedLabPadModal({
  open,
  labId,
  onClose,
  initialTab = 'overview',
  activeTab: controlledTab,
  onChangeTab,
  mode: modeProp,
  completedStepIds: completedIdsProp,
  extraMissionsSlot,
  extraTheorySlot,
  testId = 'unified-labpad-modal',
}: UnifiedLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const ctx = useLabDiagnosticsOptional();

  const [internalTab, setInternalTab] = useState<LabPadTabId>(initialTab);
  const [revealedHintStepIds, setRevealedHintStepIds] = useState<string[]>([]);
  const currentTab = controlledTab ?? internalTab;

  useEffect(() => {
    if (open && !controlledTab) {
      setInternalTab(initialTab);
    }
  }, [open, initialTab, controlledTab]);

  useEffect(() => {
    setRevealedHintStepIds([]);
  }, [labId]);

  const setTab = (next: LabPadTabId) => {
    labAudio.playClick();
    if (onChangeTab) onChangeTab(next);
    else setInternalTab(next);
  };

  const resolvedPadKey = resolveLabId(String(labId)) as LabId;
  const registryEntry = getLabById(resolvedPadKey);
  const content =
    getLabPadContentSafe(resolvedPadKey) ??
    getLabPadContentSafe(registryEntry?.id ?? null);
  const overviewObj = content?.overview;
  const missionsList = content?.missions ?? [];
  const resolvedTitle = registryEntry?.title ?? content?.title ?? { ar: 'المختبر التفاعلي', en: 'Interactive Lab' };
  const resolvedStandard =
    registryEntry && registryEntry.standards.length > 0
      ? registryEntry.standards.join(' / ')
      : content?.standardCode ?? 'SOP';
  const resolvedMode: LabRunMode = modeProp ?? ctx?.mode ?? 'guided';
  const isExam = resolvedMode === 'realistic';
  const hasFullPhysics = Boolean(registryEntry?.hasFullExamPhysics);
  const hintsUsedCount = ctx?.hintsUsedCount ?? revealedHintStepIds.length;
  const completedIds = completedIdsProp ?? ctx?.completedStepIds ?? [];

  const firstPendingStepId =
    missionsList.find((s) => !completedIds.includes(s.id))?.id ?? null;
  const currentPendingStep =
    missionsList.find((s) => s.id === firstPendingStepId) ?? null;
  const isCurrentHintRevealed = currentPendingStep
    ? revealedHintStepIds.includes(currentPendingStep.id)
    : false;

  const handleRevealHint = () => {
    const targetId = currentPendingStep?.id ?? 'general-exam-hint';
    if (revealedHintStepIds.includes(targetId)) return;
    labAudio.playClick();
    setRevealedHintStepIds((prev) => [...prev, targetId]);
    ctx?.recordHintUsed();
  };

  const doneCount = missionsList.filter((s) =>
    completedIds.includes(s.id)
  ).length;
  const totalSteps = missionsList.length;
  const progressPct =
    totalSteps > 0 ? Math.round((doneCount / totalSteps) * 100) : 0;

  const tabs: Array<{
    id: LabPadTabId;
    label: string;
    icon: typeof Compass;
  }> = [
    {
      id: 'overview',
      label: isAr ? 'لمحة تعريفية' : 'Overview',
      icon: Compass,
    },
    {
      id: 'missions',
      label: isAr ? 'المهام المطلوبة' : 'Missions',
      icon: ClipboardList,
    },
    {
      id: 'theory',
      label: isAr ? 'النظرية والمعايير' : 'Theory',
      icon: BookOpen,
    },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          data-testid={testId}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-[55] bg-slate-950/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-5"
        >
          <motion.div
            dir={isAr ? 'rtl' : 'ltr'}
            initial={{ y: 24, scale: 0.97, opacity: 0 }}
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
            className="w-[min(94vw,960px)] max-h-[90dvh] rounded-3xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="shrink-0 px-4 sm:px-5 py-3 bg-slate-900 text-white flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-sky-500 text-white flex items-center justify-center shrink-0">
                  <Tablet className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-xs sm:text-sm font-extrabold leading-tight truncate">
                    LabPad · {resolvedTitle[lang]}
                  </h2>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    <span
                      dir="ltr"
                      className="font-lab-mono text-[10px] font-bold text-sky-300 truncate"
                    >
                      {resolvedStandard}
                    </span>
                    <span
                      className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-md ${
                        isExam
                          ? 'bg-amber-400/20 text-amber-300 border border-amber-400/30'
                          : 'bg-sky-400/20 text-sky-200 border border-sky-400/30'
                      }`}
                    >
                      {isAr
                        ? isExam
                          ? 'وضع الامتحان'
                          : 'وضع التدريب'
                        : isExam
                          ? 'Exam Mode'
                          : 'Training Mode'}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                data-testid="labpad-close-btn"
                onClick={() => {
                  labAudio.playClick();
                  onClose();
                }}
                aria-label={isAr ? 'إغلاق LabPad' : 'Close LabPad'}
                className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Standardized 3 Tabs: Overview / Missions / Theory */}
            <div
              role="tablist"
              aria-label={isAr ? 'أقسام LabPad' : 'LabPad Sections'}
              className="shrink-0 grid grid-cols-3 gap-1.5 px-3 sm:px-4 py-2.5 bg-slate-100 border-b border-slate-200"
            >
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = currentTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    data-testid={`labpad-tab-${tab.id}`}
                    aria-selected={active}
                    onClick={() => setTab(tab.id)}
                    className={`h-9 px-2 rounded-xl text-[11px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-sky-600 text-white shadow-xs'
                        : 'bg-white text-slate-700 border border-slate-200 hover:border-sky-300 hover:text-sky-700'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Body (Safe at 390x844 mobile portrait) */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-3.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
              {isExam && (
                <div
                  data-testid="labpad-exam-banner"
                  className="rounded-2xl border border-amber-300 bg-amber-50/95 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span
                      data-testid="labpad-physics-tier-badge"
                      className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${
                        hasFullPhysics
                          ? 'bg-emerald-100 border-emerald-300 text-emerald-900'
                          : 'bg-slate-900 border-slate-800 text-amber-300'
                      }`}
                    >
                      {hasFullPhysics
                        ? isAr
                          ? 'فيزياء الأثر الكامل'
                          : 'Full Consequence Physics'
                        : isAr
                          ? 'وضع امتحان بدون تلميحات'
                          : 'No-Hints Exam Mode'}
                    </span>
                    <span
                      data-testid="labpad-hints-used-count"
                      className="font-lab-mono tabular-nums text-[10.5px] font-extrabold text-amber-900"
                    >
                      {isAr
                        ? `التلميحات: ${hintsUsedCount}`
                        : `Hints used: ${hintsUsedCount}`}
                    </span>
                  </div>

                  <p className="text-[11px] font-bold text-amber-950 leading-snug">
                    {isAr
                      ? 'حرية تامة بدون تلميحات — أخطاؤك تؤثر فعلياً على النتيجة النهائية.'
                      : 'Full freedom with no hints — your actions directly shape the final result.'}
                  </p>

                  {currentPendingStep && !isCurrentHintRevealed && (
                    <button
                      type="button"
                      data-testid="labpad-reveal-hint-btn"
                      onClick={handleRevealHint}
                      className="h-8 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 border border-amber-500 text-slate-950 text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Lightbulb className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{isAr ? 'كشف تلميح' : 'Reveal Hint'}</span>
                    </button>
                  )}

                  {currentPendingStep && isCurrentHintRevealed && (
                    <div
                      data-testid="labpad-revealed-hint-box"
                      className="rounded-xl bg-white border border-amber-200 px-2.5 py-2 text-[11px] font-semibold text-slate-800 flex items-start gap-1.5"
                    >
                      <Lightbulb
                        className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>
                        {currentPendingStep.guidedHint?.[lang] ??
                          currentPendingStep.guidedTitle[lang]}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 1: OVERVIEW */}
              {currentTab === 'overview' && (
                <div data-testid="labpad-panel-overview" className="space-y-3">
                  <div className="rounded-2xl border border-sky-200 bg-sky-50/80 p-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] font-extrabold text-sky-800">
                        {content?.trackLabel[lang] ?? (isAr ? 'مختبر تفاعلي' : 'Interactive Lab')}
                      </span>
                      <span
                        dir="ltr"
                        className="font-lab-mono text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-white border border-sky-200 text-sky-700"
                      >
                        {resolvedStandard}
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-slate-900">
                      {isAr ? 'الهدف العلمي للتجربة' : 'Experiment Objective'}
                    </h3>
                    <p className="text-slate-700 font-medium">
                      {overviewObj?.objective[lang] ??
                        resolvedTitle[lang]}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-1">
                    <h3 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                      <ShieldCheck
                        className="w-4 h-4 text-emerald-600 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {isAr ? 'الأهمية المخبرية والصناعية' : 'Clinical & Industrial Importance'}
                      </span>
                    </h3>
                    <p className="text-slate-700 font-medium">
                      {overviewObj?.importance[lang] ??
                        (isAr
                          ? 'تطبيق عملي قياسي لمهارات الفحص وضبط الجودة المخبرية.'
                          : 'Standard hands-on procedure for analytical accuracy and QC verification.')}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-1">
                    <h3 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                      <FlaskConical
                        className="w-4 h-4 text-sky-600 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {isAr ? 'سياق العينة المختبرة' : 'Specimen & Test Matrix'}
                      </span>
                    </h3>
                    <p className="text-slate-700 font-medium">
                      {overviewObj?.specimenContext[lang] ??
                        (isAr
                          ? 'عينة اختبار قياسية محضّرة وفق معايير المختبر المرجعية.'
                          : 'Standard test specimen prepared per laboratory reference SOP.')}
                    </p>
                  </div>

                  {(overviewObj?.keyEquipment.length ?? 0) > 0 && (
                    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2">
                      <h3 className="text-xs font-extrabold text-slate-900">
                        {isAr ? 'الأدوات والمحاليل الأساسية' : 'Key Bench Equipment & Reagents'}
                      </h3>
                      <ul className="space-y-1.5">
                        {overviewObj!.keyEquipment.map((item, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2 text-xs text-slate-700 font-semibold"
                          >
                            <span className="font-lab-mono text-[11px] font-extrabold text-sky-600 shrink-0">
                              0{idx + 1}.
                            </span>
                            <span>{item[lang]}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: MISSIONS (Live Sync + Spoiler-Free in Realistic Mode) */}
              {currentTab === 'missions' && (
                <div data-testid="labpad-panel-missions" className="space-y-3">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-slate-800">
                      <span>
                        {isAr ? 'تقدم خطوات البروتوكول' : 'Protocol Progress'}
                      </span>
                      <span
                        dir="ltr"
                        className="font-lab-mono tabular-nums text-sky-700"
                      >
                        {doneCount}/{totalSteps} · {progressPct}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>

                  <ol className="space-y-2">
                    {missionsList.map((step) => {
                      const isDone = completedIds.includes(step.id);
                      const isCurrent = !isDone && firstPendingStepId === step.id;
                      const stepTitle = isExam
                        ? step.realisticTitle[lang]
                        : step.guidedTitle[lang];

                      return (
                        <li
                          key={step.id}
                          data-testid={`labpad-step-${step.id}`}
                          data-done={isDone ? 'true' : 'false'}
                          className={`rounded-2xl border p-3 transition-colors ${
                            isDone
                              ? 'bg-emerald-50/85 border-emerald-200 text-emerald-950'
                              : isCurrent
                                ? 'bg-sky-50 border-sky-300 text-slate-900 shadow-2xs'
                                : 'bg-white border-slate-200 text-slate-800'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <span
                              className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 font-lab-mono text-[11px] font-extrabold mt-0.5 ${
                                isDone
                                  ? 'bg-emerald-600 text-white'
                                  : isCurrent
                                    ? 'bg-sky-600 text-white'
                                    : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {isDone ? (
                                <CheckCircle2
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                              ) : (
                                step.order
                              )}
                            </span>
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span
                                  className={`text-xs sm:text-sm font-bold leading-snug ${
                                    isDone ? 'line-through opacity-75' : ''
                                  }`}
                                >
                                  {stepTitle}
                                </span>
                                {isCurrent && (
                                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-sky-600 text-white shrink-0">
                                    {isAr ? 'الحالية' : 'Current'}
                                  </span>
                                )}
                              </div>
                              {!isExam && step.guidedHint && !isDone && (
                                <div className="flex items-start gap-1.5 text-[11px] font-semibold text-amber-800 bg-amber-50/90 border border-amber-200 rounded-xl px-2.5 py-1.5">
                                  <Lightbulb
                                    className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5"
                                    aria-hidden="true"
                                  />
                                  <span>{step.guidedHint[lang]}</span>
                                </div>
                              )}
                              {isExam &&
                                revealedHintStepIds.includes(step.id) &&
                                !isDone && (
                                  <div className="flex items-start gap-1.5 text-[11px] font-semibold text-amber-900 bg-amber-50/90 border border-amber-200 rounded-xl px-2.5 py-1.5">
                                    <Lightbulb
                                      className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5"
                                      aria-hidden="true"
                                    />
                                    <span>
                                      {step.guidedHint?.[lang] ??
                                        step.guidedTitle[lang]}
                                    </span>
                                  </div>
                                )}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ol>

                  {extraMissionsSlot}
                </div>
              )}

              {/* TAB 3: THEORY & COMPENDIAL STANDARDS */}
              {currentTab === 'theory' && content && (
                <div data-testid="labpad-panel-theory" className="space-y-3.5">
                  <section className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                    <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                      {isAr ? 'المبدأ العلمي الأساسي' : 'Core Scientific Principle'}
                    </h3>
                    <p className="text-slate-700 font-medium">
                      {content.theory.principle[lang]}
                    </p>
                  </section>

                  <section className="rounded-2xl border border-sky-200 bg-sky-50/75 p-3.5 space-y-1.5">
                    <h3 className="text-xs sm:text-sm font-extrabold text-sky-950">
                      {isAr ? 'الآلية المخبرية والتحليلية' : 'Analytical & Biological Mechanism'}
                    </h3>
                    <p className="text-slate-800 font-medium">
                      {content.theory.mechanism[lang]}
                    </p>
                  </section>

                  {content.theory.equations.length > 0 && (
                    <section className="rounded-2xl bg-slate-900 text-slate-100 p-3.5 space-y-2">
                      <h3 className="text-xs font-extrabold text-sky-300">
                        {isAr ? 'المعادلات والحسابات القياسية' : 'Governing Equations'}
                      </h3>
                      <div className="space-y-2">
                        {content.theory.equations.map((eq, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl bg-slate-800/80 border border-slate-700 p-2.5 space-y-1"
                          >
                            <div
                              dir="ltr"
                              className="font-lab-mono text-xs font-bold text-emerald-300 overflow-x-auto whitespace-nowrap"
                            >
                              {eq.formula}
                            </div>
                            <p className="text-[11px] text-slate-300 font-medium">
                              {eq.description[lang]}
                            </p>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {content.theory.acceptanceCriteria.length > 0 && (
                    <section className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
                      <div className="px-3.5 py-2 bg-slate-100 border-b border-slate-200 text-xs font-extrabold text-slate-800">
                        {isAr ? 'معايير القبول الدستورية' : 'Compendial Acceptance Criteria'}
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <tbody className="divide-y divide-slate-100">
                            {content.theory.acceptanceCriteria.map((crit, idx) => (
                              <tr key={idx} className="flex flex-col sm:table-row">
                                <td className="px-3.5 pt-2 pb-1 sm:py-2 font-semibold text-slate-800">
                                  {crit.parameter[lang]}
                                </td>
                                <td
                                  dir="ltr"
                                  className="px-3.5 pt-0.5 pb-2 sm:py-2 font-lab-mono font-extrabold text-emerald-700 text-start sm:text-end tabular-nums"
                                >
                                  {crit.limit}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  )}

                  {content.theory.pitfalls.length > 0 && (
                    <section className="rounded-2xl border border-amber-200 bg-amber-50/85 p-3.5 space-y-1.5">
                      <h3 className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
                        <AlertTriangle
                          className="w-4 h-4 text-amber-600 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          {isAr ? 'أخطاء شائعة يجب تجنبها' : 'Common Analytical Pitfalls'}
                        </span>
                      </h3>
                      <ul className="space-y-1.5">
                        {content.theory.pitfalls.map((pitfall, idx) => (
                          <li
                            key={idx}
                            className="text-xs font-semibold text-amber-950 flex items-start gap-1.5"
                          >
                            <span className="font-lab-mono text-amber-700">•</span>
                            <span>{pitfall[lang]}</span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}

                  {(() => {
                    const guide = getConcentrationGuide(resolvedPadKey);
                    if (!guide) return null;
                    return (
                      <section
                        data-testid="labpad-concentration-guide"
                        className="rounded-2xl border border-indigo-200 bg-indigo-50/55 p-3.5 space-y-2.5"
                      >
                        <h3 className="text-xs sm:text-sm font-extrabold text-indigo-950">
                          {isAr
                            ? 'كيفية حساب التراكيز خطوة بخطوة'
                            : 'Concentration Calculations — Step by Step'}
                        </h3>

                        <div
                          dir="ltr"
                          className="rounded-xl bg-slate-900 text-emerald-300 px-3 py-2 font-lab-mono text-[11px] leading-relaxed overflow-x-auto [unicode-bidi:isolate] space-y-0.5"
                        >
                          {guide.formulas.map((formula, idx) => (
                            <div key={idx} className="whitespace-nowrap">
                              {formula}
                            </div>
                          ))}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                          {guide.variables.map((v, idx) => (
                            <div
                              key={idx}
                              className="rounded-lg bg-white border border-indigo-100 px-2.5 py-1 flex items-center gap-1.5"
                            >
                              <span
                                dir="ltr"
                                className="font-lab-mono font-extrabold text-indigo-800 shrink-0 [unicode-bidi:isolate]"
                              >
                                {v.symbol}
                              </span>
                              <span className="text-slate-600 font-medium leading-snug">
                                {v.meaning[lang]}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="rounded-xl bg-white border border-slate-200 p-2.5 space-y-1.5">
                          <div className="text-[11px] font-extrabold text-slate-900">
                            {guide.exampleTitle[lang]}
                          </div>
                          <div
                            dir="ltr"
                            className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-2 font-lab-mono text-[11px] text-slate-800 leading-relaxed overflow-x-auto [unicode-bidi:isolate] space-y-0.5"
                          >
                            {guide.exampleSteps.map((step, idx) => (
                              <div key={idx}>{step}</div>
                            ))}
                          </div>
                        </div>

                        <div className="rounded-xl bg-amber-50 border border-amber-200 px-2.5 py-2 text-[11px] font-semibold text-amber-950 leading-relaxed">
                          <span className="font-extrabold">
                            {isAr ? 'تنبيه الوحدات والأخطاء الشائعة: ' : 'Unit Conversion & Error Tip: '}
                          </span>
                          <span>{guide.commonErrorTip[lang]}</span>
                        </div>
                      </section>
                    );
                  })()}

                  {extraTheorySlot}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

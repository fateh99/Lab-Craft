import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { getLabPadContentSafe } from '../../data/labPadRegistry';
import { mergePostLabAutopsy } from '../../engine/labDiagnosticsEngine';
import { useI18n } from '../../i18n/I18nContext';
import type { LabId, LabMistakeEntry } from '../../types/labDiagnostics';
import { labAudio } from '../../utils/audio';
import { PostLabAutopsyCard } from '../PostLabAutopsyCard';

export interface StudioComparisonRow {
  id: string;
  parameter: string;
  target: string;
  yours: string;
  inSpec: boolean;
  /** Render monospace LTR values for numeric targets/yours (default true) */
  monoValues?: boolean;
}

export interface StudioDiagnosisItem {
  id: string;
  severity: 'success' | 'warning' | 'error';
  title?: string;
  body: string;
}

export interface CompendialReferenceInfo {
  /** Exact monograph citation (e.g. "USP <85> / EP 2.6.14") */
  standardCode: string;
  standardTitle: { ar: string; en: string };
  summary: { ar: string; en: string };
  whyWeTest: { ar: string; en: string };
  industries: { ar: string; en: string };
}

export interface StudioResultModalProps {
  open: boolean;
  testId?: string;
  passed: boolean;
  title: string;
  subtitle: string;
  accuracyScore: number;
  accuracyLabel?: string;
  xpBadge?: string;
  /** Optional rich visual (e.g., Chromatogram or Grown Petri Dish) */
  visualSlot?: React.ReactNode;
  /** Side-by-side split layout on md+ when visualSlot is large (e.g. Petri Dish) */
  wideLayout?: boolean;
  rows: StudioComparisonRow[];
  diagnoses: StudioDiagnosisItem[];
  /** Optional Pharmacopoeia & Industry Reference Card (Compendial Reference Box) */
  compendialReference?: CompendialReferenceInfo;
  /** Optional explicit 3-part autopsy entries merged with LabDiagnosticsContext */
  autopsyEntries?: LabMistakeEntry[];
  /** Optional LabId override for standard citation */
  labId?: LabId;
  /** Optional extra section beneath diagnoses (e.g., Subculturing Guide) */
  extraBodySlot?: React.ReactNode;
  onClose: () => void;
  onRetry: () => void;
  onBack: () => void;
  onNext?: () => void;
  retryLabel?: string;
  backLabel?: string;
  nextLabel?: string;
  scoreTestId?: string;
  closeTestId?: string;
  retryTestId?: string;
  backTestId?: string;
}

/**
 * Unified Blurred Result Overlay shared across Magnetic Stirrer, HPLC Assay,
 * and Microbiology Streak Plate. Features Target vs. Yours comparison table,
 * Accuracy Score (0-100%), and concise bilingual scientific diagnosis.
 */
export function StudioResultModal({
  open,
  testId = 'studio-result-modal',
  passed,
  title,
  subtitle,
  accuracyScore,
  accuracyLabel,
  xpBadge,
  visualSlot,
  wideLayout = false,
  rows,
  diagnoses,
  compendialReference,
  autopsyEntries,
  labId,
  extraBodySlot,
  onClose,
  onRetry,
  onBack,
  onNext,
  retryLabel,
  backLabel,
  nextLabel,
  scoreTestId = 'studio-result-score',
  closeTestId = 'studio-result-close-btn',
  retryTestId = 'studio-result-retry-btn',
  backTestId = 'studio-result-back-btn',
}: StudioResultModalProps) {
  const { lang, isRtl, t } = useI18n();
  const diagnostics = useLabDiagnosticsOptional();
  const resolvedLabId = labId ?? diagnostics?.labId ?? undefined;
  const resolvedStandardCode =
    compendialReference?.standardCode ??
    getLabPadContentSafe(resolvedLabId)?.standardCode;
  const mergedAutopsy = useMemo(
    () =>
      mergePostLabAutopsy({
        loggedMistakes: diagnostics?.mistakeLog,
        explicitEntries: autopsyEntries,
        rows,
        diagnoses,
        passed,
        standardCode: resolvedStandardCode,
      }),
    [
      diagnostics?.mistakeLog,
      autopsyEntries,
      rows,
      diagnoses,
      passed,
      resolvedStandardCode,
    ]
  );
  const [compendialOpen, setCompendialOpen] = useState(true);
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;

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
          className="fixed inset-0 z-[60] bg-slate-900/50 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
        >
          <motion.div
            initial={{ y: 18, scale: 0.97, opacity: 0 }}
            animate={{
              y: 0,
              scale: 1,
              opacity: 1,
              transition: { type: 'spring', stiffness: 360, damping: 30 },
            }}
            exit={{
              y: 14,
              scale: 0.97,
              opacity: 0,
              transition: { duration: 0.14 },
            }}
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${
              wideLayout ? 'max-w-4xl' : 'max-w-xl'
            } max-h-[90dvh] rounded-3xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden`}
          >
            {/* Header */}
            <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                    passed
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {passed ? (
                    <CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-lg font-extrabold text-slate-900 leading-tight truncate">
                    {title}
                  </h2>
                  <p className="text-[11px] sm:text-xs font-semibold text-slate-500 truncate">
                    {subtitle}
                  </p>
                </div>
              </div>

              {/* Prominent Accuracy Score */}
              <div className="flex items-center gap-2.5 shrink-0">
                <div className="text-end">
                  <div className="text-[10px] font-bold text-slate-500">
                    {accuracyLabel ?? t('studio.accuracyLabel')}
                  </div>
                  <div className="flex items-baseline justify-end gap-1.5">
                    <span
                      dir="ltr"
                      data-testid={scoreTestId}
                      className={`font-lab-mono text-xl sm:text-2xl font-extrabold tabular-nums leading-none ${
                        passed
                          ? 'text-emerald-600'
                          : accuracyScore >= 60
                            ? 'text-amber-600'
                            : 'text-rose-600'
                      }`}
                    >
                      {accuracyScore}%
                    </span>
                    {xpBadge && (
                      <span
                        dir="ltr"
                        className="font-lab-mono text-[10px] font-extrabold text-amber-600 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-md"
                      >
                        {xpBadge}
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  data-testid={closeTestId}
                  onClick={() => {
                    labAudio.playClick();
                    onClose();
                  }}
                  aria-label={t('mobilePhase.closeResultAria')}
                  className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5">
              <div
                className={
                  wideLayout && visualSlot
                    ? 'grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5 items-start'
                    : 'space-y-4'
                }
              >
                {visualSlot && (
                  <div className={wideLayout ? 'md:col-span-5' : ''}>
                    {visualSlot}
                  </div>
                )}

                <div
                  className={
                    wideLayout && visualSlot
                      ? 'md:col-span-7 space-y-4'
                      : 'space-y-4'
                  }
                >
                  {/* Unified Target vs. Yours Table */}
                  <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
                    <table className="w-full text-xs sm:text-sm">
                      <thead className="bg-slate-50 text-slate-600 font-extrabold border-b border-slate-200">
                        <tr>
                          <th className="py-2.5 px-3 sm:px-3.5 text-start">
                            {t('studio.colParameter')}
                          </th>
                          <th className="py-2.5 px-2.5 sm:px-3 text-center">
                            {t('studio.colTarget')}
                          </th>
                          <th className="py-2.5 px-3 sm:px-3.5 text-end">
                            {t('studio.colYours')}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-bold">
                        {rows.map((row) => {
                          const isMono = row.monoValues !== false;
                          return (
                            <tr key={row.id}>
                              <td className="py-2.5 px-3 sm:px-3.5 text-slate-800">
                                {row.parameter}
                              </td>
                              <td
                                dir={isMono ? 'ltr' : undefined}
                                className={`py-2.5 px-2.5 sm:px-3 text-center text-slate-500 ${
                                  isMono ? 'font-lab-mono tabular-nums text-[11px] sm:text-xs' : 'text-xs'
                                }`}
                              >
                                {row.target}
                              </td>
                              <td
                                dir={isMono ? 'ltr' : undefined}
                                className={`py-2.5 px-3 sm:px-3.5 text-end ${
                                  isMono ? 'font-lab-mono tabular-nums text-[11px] sm:text-xs' : 'text-xs'
                                } ${
                                  row.inSpec ? 'text-emerald-600' : 'text-rose-600'
                                }`}
                              >
                                {row.yours} {row.inSpec ? '✓' : '✗'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Concise Bilingual Scientific Diagnosis */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-extrabold text-slate-500">
                      {t('studio.diagnosisHeading')}
                    </h3>
                    <ul className="space-y-2">
                      {diagnoses.map((item) => (
                        <li
                          key={item.id}
                          className={`rounded-2xl border p-3 text-xs sm:text-sm font-bold flex items-start gap-2.5 ${
                            item.severity === 'success'
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                              : item.severity === 'error'
                                ? 'bg-rose-50 border-rose-200 text-rose-900'
                                : 'bg-amber-50 border-amber-200 text-amber-900'
                          }`}
                        >
                          {item.severity === 'success' ? (
                            <CheckCircle2
                              className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                          ) : item.severity === 'error' ? (
                            <XCircle
                              className="w-4 h-4 text-rose-600 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                          ) : (
                            <AlertTriangle
                              className="w-4 h-4 text-amber-600 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                          )}
                          <div className="min-w-0 space-y-0.5 leading-relaxed">
                            {item.title && (
                              <div className="font-extrabold">{item.title}</div>
                            )}
                            <p className="font-semibold opacity-95">{item.body}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Standardized 3-Part Post-Lab Diagnostic Autopsy Report */}
                  <PostLabAutopsyCard
                    entries={mergedAutopsy}
                    passed={passed}
                    mode={diagnostics?.mode ?? 'guided'}
                  />

                  {compendialReference && (
                    <section
                      data-testid="studio-compendial-reference"
                      aria-label={
                        lang === 'ar'
                          ? 'شرح من الدستور العالمي'
                          : 'Compendial Reference'
                      }
                      className="rounded-2xl border border-slate-200 bg-slate-50/80 overflow-hidden"
                    >
                      <button
                        type="button"
                        data-testid="studio-compendial-toggle"
                        aria-expanded={compendialOpen}
                        onClick={() => {
                          labAudio.playClick();
                          setCompendialOpen((prev) => !prev);
                        }}
                        className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-start hover:bg-slate-100/70 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                            <BookOpen className="w-4 h-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-extrabold text-slate-900 leading-tight truncate">
                              {lang === 'ar'
                                ? 'المرجع الدستوري العالمي'
                                : 'Compendial & Industry Reference'}
                            </div>
                            <div
                              dir="ltr"
                              className="font-lab-mono text-[11px] font-bold text-sky-700 truncate [direction:ltr] [unicode-bidi:isolate]"
                            >
                              {compendialReference.standardCode}
                            </div>
                          </div>
                        </div>

                        {compendialOpen ? (
                          <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                        )}
                      </button>

                      {compendialOpen && (
                        <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-200/80 divide-y divide-slate-200/70 text-xs sm:text-[13px] space-y-2.5">
                          {/* 1. Compendial Standard */}
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-500">
                              <BookOpen className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
                              <span>
                                {lang === 'ar'
                                  ? 'المرجع الدستوري العالمي'
                                  : 'Compendial Standard'}
                              </span>
                            </div>
                            <p className="font-extrabold text-slate-900">
                              {compendialReference.standardTitle[lang]}
                            </p>
                            <p className="font-semibold text-slate-600 leading-relaxed">
                              {compendialReference.summary[lang]}
                            </p>
                          </div>

                          {/* 2. Why We Perform This Test */}
                          <div className="pt-2.5 space-y-1">
                            <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-500">
                              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                              <span>
                                {lang === 'ar'
                                  ? 'لماذا قمنا بهذا الاختبار؟'
                                  : 'Why We Perform This Test'}
                              </span>
                            </div>
                            <p className="font-semibold text-slate-700 leading-relaxed">
                              {compendialReference.whyWeTest[lang]}
                            </p>
                          </div>

                          {/* 3. Industries & Applications */}
                          <div className="pt-2.5 space-y-1">
                            <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-500">
                              <Building2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
                              <span>
                                {lang === 'ar'
                                  ? 'في أي صناعة يُستخدم؟'
                                  : 'Industries & Applications'}
                              </span>
                            </div>
                            <p className="font-semibold text-slate-700 leading-relaxed">
                              {compendialReference.industries[lang]}
                            </p>
                          </div>
                        </div>
                      )}
                    </section>
                  )}

                  {extraBodySlot}
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="px-4 sm:px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              <button
                type="button"
                data-testid={backTestId}
                onClick={() => {
                  labAudio.playClick();
                  onBack();
                }}
                className="h-10 px-4 rounded-xl bg-white border border-slate-200 hover:border-slate-300 text-slate-700 font-bold text-xs sm:text-sm cursor-pointer whitespace-nowrap"
              >
                {backLabel ?? t('studio.backToLabs')}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid={retryTestId}
                  onClick={() => {
                    labAudio.playClick();
                    onRetry();
                  }}
                  className="tactile-btn h-10 px-4 sm:px-5 rounded-xl bg-sky-500 hover:bg-sky-600 border-sky-600 text-white font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{retryLabel ?? t('studio.retryBtn')}</span>
                </button>

                {onNext && nextLabel && (
                  <button
                    type="button"
                    data-testid="studio-result-next-btn"
                    onClick={() => {
                      labAudio.playClick();
                      onNext();
                    }}
                    className="tactile-btn h-10 px-4 sm:px-5 rounded-xl bg-emerald-500 hover:bg-emerald-600 border-emerald-600 text-white font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <span>{nextLabel}</span>
                    <ForwardIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Droplets,
  Flame,
  FlaskConical,
  Gauge,
  Hand,
  LineChart,
  Microscope,
  MousePointerClick,
  Move,
  Pipette,
  SlidersHorizontal,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import type {
  GuideControlGestureId,
  GuideStepIconId,
  TestStartGuideDefinition,
} from '../../data/testGuides';

export interface TestStartGuideModalProps {
  open: boolean;
  guide: TestStartGuideDefinition | null;
  reopenedManually: boolean;
  initialDontShowAgain: boolean;
  onStart: (dontShowAgain: boolean) => void;
  onDismiss: (dontShowAgain: boolean) => void;
}

function StepIcon({ icon }: { icon: GuideStepIconId }) {
  const cls = 'w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-600 shrink-0';
  switch (icon) {
    case 'flame':
      return <Flame className={cls} aria-hidden="true" />;
    case 'drag':
      return <Move className={cls} aria-hidden="true" />;
    case 'flask':
      return <FlaskConical className={cls} aria-hidden="true" />;
    case 'microscope':
      return <Microscope className={cls} aria-hidden="true" />;
    case 'gauge':
      return <Gauge className={cls} aria-hidden="true" />;
    case 'dropper':
      return <Droplets className={cls} aria-hidden="true" />;
    case 'pipette':
      return <Pipette className={cls} aria-hidden="true" />;
    case 'chart':
      return <LineChart className={cls} aria-hidden="true" />;
    case 'check':
    default:
      return <CheckCircle2 className={cls} aria-hidden="true" />;
  }
}

function ControlGestureIcon({ id }: { id: GuideControlGestureId }) {
  const cls = 'w-3.5 h-3.5 text-sky-600 shrink-0';
  switch (id) {
    case 'drag-drop':
      return <Move className={cls} aria-hidden="true" />;
    case 'press-hold':
      return <Hand className={cls} aria-hidden="true" />;
    case 'tap-arrows':
      return <SlidersHorizontal className={cls} aria-hidden="true" />;
    case 'swipe-wipe':
      return <Sparkles className={cls} aria-hidden="true" />;
    case 'tap-tag':
      return <Target className={cls} aria-hidden="true" />;
    case 'tap-equip':
    default:
      return <MousePointerClick className={cls} aria-hidden="true" />;
  }
}

/**
 * Unified Frosted-Glass Pre-Lab Quick Start Guide modal (`دليل البدء السريع للاختبار`).
 * Fits comfortably inside 100dvh across desktop and 390px mobile with zero page scroll.
 */
export function TestStartGuideModal({
  open,
  guide,
  reopenedManually,
  initialDontShowAgain,
  onStart,
  onDismiss,
}: TestStartGuideModalProps) {
  const { lang, dir, isRtl } = useI18n();
  const [dontShowAgain, setDontShowAgain] = useState(initialDontShowAgain);

  useEffect(() => {
    if (open) {
      setDontShowAgain(initialDontShowAgain);
    }
  }, [open, initialDontShowAgain, guide?.id]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        labAudio.playClick();
        onDismiss(dontShowAgain);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, dontShowAgain, onDismiss]);

  const labels =
    lang === 'ar'
      ? {
          eyebrow: 'دليل البدء السريع للاختبار',
          objectiveHeading: 'الهدف من الاختبار',
          stepsHeading: 'كيف تبدأ — خطوات سريعة',
          controlsHeading: 'طريقة التحكم باللمس',
          tipHeading: 'تنبيه مخبري مهم',
          dontShow: 'عدم الإظهار مجدداً لهذا الاختبار',
          startCta: reopenedManually ? 'متابعة الاختبار' : 'ابدأ الاختبار الآن',
          closeAria: 'إغلاق دليل البدء السريع',
        }
      : {
          eyebrow: 'Pre-Lab Quick Start Guide',
          objectiveHeading: 'Test Objective',
          stepsHeading: 'Quick Start Steps',
          controlsHeading: 'Tactile Controls',
          tipHeading: 'Key Lab Tip',
          dontShow: "Don't show again for this test",
          startCta: reopenedManually ? 'Resume Lab' : 'Start Lab Now',
          closeAria: 'Close Quick Start Guide',
        };

  return (
    <AnimatePresence>
      {open && guide && (
        <motion.div
          key={`test-guide-backdrop-${guide.id}`}
          dir={dir}
          role="dialog"
          aria-modal="true"
          aria-labelledby="test-start-guide-title"
          data-testid="test-start-guide-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={() => {
            labAudio.playClick();
            onDismiss(dontShowAgain);
          }}
          className="fixed inset-0 z-[75] h-[100dvh] w-full bg-slate-900/45 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5 overflow-hidden overscroll-none"
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[93dvh] rounded-3xl bg-white/95 backdrop-blur-xl border border-white ring-1 ring-slate-200/80 shadow-[0_24px_64px_-16px_rgba(15,23,42,0.34)] flex flex-col overflow-hidden text-slate-900"
          >
            {/* Top Header & Section 1: Objective */}
            <div className="shrink-0 px-4 pt-3.5 pb-3 sm:px-6 sm:pt-5 sm:pb-3.5 bg-gradient-to-b from-sky-50/90 via-white to-white border-b border-slate-100">
              <div className="flex items-start justify-between gap-2.5">
                <div className="min-w-0 flex items-start gap-2.5">
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-sky-500/12 border border-sky-200/80 text-sky-600 flex items-center justify-center shrink-0 mt-0.5">
                    <BookOpen className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-sky-600 leading-tight">
                      {labels.eyebrow}
                    </p>
                    <h2
                      id="test-start-guide-title"
                      className={`mt-0.5 text-base sm:text-lg font-extrabold text-slate-900 leading-snug ${
                        isRtl ? 'font-display-ar' : 'font-display-en'
                      }`}
                    >
                      {guide.title[lang]}
                    </h2>
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="test-guide-close-btn"
                  aria-label={labels.closeAria}
                  onClick={() => {
                    labAudio.playClick();
                    onDismiss(dontShowAgain);
                  }}
                  className="w-8 h-8 rounded-xl bg-slate-100/90 hover:bg-slate-200 text-slate-500 hover:text-slate-900 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {/* Objective strip */}
              <div className="mt-2.5 rounded-2xl bg-slate-50/90 border border-slate-200/70 px-3 py-2 sm:px-3.5 sm:py-2.5">
                <p className="text-[10.5px] font-extrabold text-slate-500 mb-0.5">
                  {labels.objectiveHeading}
                </p>
                <p className="text-xs sm:text-[13px] font-semibold text-slate-700 leading-relaxed">
                  {guide.objective[lang]}
                </p>
              </div>
            </div>

            {/* Compact Scroll-Safe Middle Content (Sections 2, 3, 4) */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3 sm:px-6 sm:py-4 space-y-3 sm:space-y-3.5">
              {/* Section 2: Quick Start Steps */}
              <section aria-label={labels.stepsHeading}>
                <h3 className="text-[11px] sm:text-xs font-extrabold text-slate-500 uppercase tracking-wide mb-2">
                  {labels.stepsHeading}
                </h3>
                <ol className="space-y-1.5 sm:space-y-2">
                  {guide.steps.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-2xl bg-slate-50/80 border border-slate-200/60 px-2.5 py-2 sm:px-3 sm:py-2"
                    >
                      <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-sky-500 text-white font-mono text-[11px] sm:text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1 flex items-start gap-2">
                        <span className="mt-0.5">
                          <StepIcon icon={step.icon} />
                        </span>
                        <p className="text-[11.5px] sm:text-[13px] font-semibold text-slate-700 leading-snug">
                          {step[lang]}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>

              {/* Section 3: Touch & Interaction Key */}
              <section aria-label={labels.controlsHeading}>
                <h3 className="text-[11px] sm:text-xs font-extrabold text-slate-500 uppercase tracking-wide mb-1.5">
                  {labels.controlsHeading}
                </h3>
                <div className="flex flex-wrap gap-1.5 sm:gap-2">
                  {guide.controls.map((ctrl) => (
                    <div
                      key={ctrl.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-sky-50/90 border border-sky-200/75 text-sky-900 text-[11px] sm:text-xs font-bold"
                    >
                      <ControlGestureIcon id={ctrl.id} />
                      <span>{ctrl[lang]}</span>
                    </div>
                  ))}
                </div>
              </section>

              {/* Section 4: Lab Safety / Mistake Tip */}
              <section
                aria-label={labels.tipHeading}
                className="rounded-2xl bg-amber-50/90 border border-amber-200/80 px-3 py-2 sm:px-3.5 sm:py-2.5 flex items-start gap-2.5"
              >
                <div className="w-7 h-7 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
                  <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10.5px] sm:text-[11px] font-extrabold text-amber-800 leading-tight">
                    {labels.tipHeading}
                  </p>
                  <p className="mt-0.5 text-[11.5px] sm:text-xs font-semibold text-amber-950/90 leading-snug">
                    {guide.labTip[lang]}
                  </p>
                </div>
              </section>
            </div>

            {/* Footer: Subtle Opt-Out Checkbox + Tactile Sky Primary CTA */}
            <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-4 bg-slate-50/90 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer select-none">
                <input
                  type="checkbox"
                  data-testid="test-guide-dont-show-checkbox"
                  checked={dontShowAgain}
                  onChange={(e) => {
                    labAudio.playClick();
                    setDontShowAgain(e.target.checked);
                  }}
                  className="w-4 h-4 rounded border-slate-300 text-sky-500 focus:ring-sky-500 cursor-pointer accent-[#0EA5E9]"
                />
                <span>{labels.dontShow}</span>
              </label>

              <button
                type="button"
                data-testid="test-guide-start-btn"
                onClick={() => {
                  labAudio.playClick();
                  onStart(dontShowAgain);
                }}
                className="tactile-btn w-full sm:w-auto min-h-[44px] sm:min-h-[46px] px-5 sm:px-6 rounded-2xl bg-[#0EA5E9] border-[#0284C7] hover:bg-sky-400 text-white font-extrabold text-sm shadow-[0_10px_24px_-8px_rgba(14,165,233,0.55)] inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <span>{labels.startCta}</span>
                {isRtl ? (
                  <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

import React from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ClipboardCheck,
  XCircle,
} from 'lucide-react';
import { useLabDiagnosticsOptional } from '../context/LabDiagnosticsContext';
import { useI18n } from '../i18n/I18nContext';
import { getLabById } from '../data/labRegistry';
import type {
  LabMistakeEntry,
  LabRunMode,
} from '../types/labDiagnostics';

export interface PostLabAutopsyCardProps {
  entries: LabMistakeEntry[];
  passed: boolean;
  mode?: LabRunMode;
}

/**
 * Standardized 3-part Post-Lab Autopsy Report displayed inside final result modals:
 *   1) Red: What Went Wrong
 *   2) Amber: Why This Happened & Scientific Impact
 *   3) Emerald: What Is Correct (Standard SOP)
 * Or an Emerald "Flawless SOP Execution" badge when zero mistakes occurred.
 */
export function PostLabAutopsyCard({
  entries,
  passed,
  mode = 'guided',
}: PostLabAutopsyCardProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const ctx = useLabDiagnosticsOptional();
  const isExam = mode === 'realistic';
  const hasFullPhysics = Boolean(getLabById(ctx?.labId)?.hasFullExamPhysics);
  const hintsUsedCount = ctx?.hintsUsedCount ?? 0;

  const examBadge = isExam ? (
    <div
      data-testid="autopsy-physics-tier-badge"
      className="flex items-center justify-between gap-2 flex-wrap rounded-xl border border-amber-300/80 bg-amber-50/95 px-2.5 py-1.5 text-[10.5px] font-extrabold text-amber-950"
    >
      <span>
        {hasFullPhysics
          ? isAr
            ? 'وضع الامتحان · فيزياء الأثر الكامل'
            : 'Exam Mode · Full Consequence Physics'
          : isAr
            ? 'وضع الامتحان · بدون تلميحات'
            : 'Exam Mode · No-Hints Exam Mode'}
      </span>
      {hintsUsedCount > 0 && (
        <span className="font-lab-mono tabular-nums text-amber-800">
          {isAr
            ? `تلميحات مستخدمة: ${hintsUsedCount}`
            : `Hints used: ${hintsUsedCount}`}
        </span>
      )}
    </div>
  ) : null;

  if (entries.length === 0 && passed) {
    return (
      <section
        data-testid="post-lab-autopsy-flawless"
        aria-label={
          lang === 'ar'
            ? 'تقرير التشريح التقييمي بعد المختبر'
            : 'Post-Lab Autopsy Report'
        }
        className="rounded-2xl border border-emerald-200 bg-emerald-50/90 p-3.5 flex items-start gap-3"
      >
        <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
          <Award className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="text-xs sm:text-sm font-extrabold text-emerald-950">
            {lang === 'ar'
              ? 'تنفيذ مثالي وفق المعيار'
              : 'Flawless SOP Execution'}
          </h3>
          <p className="text-xs font-semibold text-emerald-800 leading-relaxed">
            {lang === 'ar'
              ? isExam
                ? 'أتممت وضع الامتحان دون أي أخطاء إجرائية أو انحراف في القيم القياسية.'
                : 'لم تُسجَّل أي مخالفات إجرائية أو أخطاء قياس خلال جميع مراحل التجربة.'
              : isExam
                ? 'Completed in Exam Mode with zero procedural errors or analytical deviations.'
                : 'Zero procedural deviations or out-of-spec analytical errors recorded across the run.'}
          </p>
          {examBadge}
        </div>
      </section>
    );
  }

  if (entries.length === 0) {
    return null;
  }

  return (
    <section
      data-testid="post-lab-autopsy-card"
      aria-label={
        lang === 'ar'
          ? 'تقرير التشريح التقييمي بعد المختبر'
          : 'Post-Lab Autopsy Report'
      }
      className="space-y-3"
    >
      {examBadge}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ClipboardCheck
            className="w-4 h-4 text-slate-700 shrink-0"
            aria-hidden="true"
          />
          <h3 className="text-xs sm:text-sm font-extrabold text-slate-800 truncate">
            {lang === 'ar'
              ? 'التشريح التقييمي للأخطاء بعد التسليم'
              : 'Post-Lab Diagnostic Autopsy Report'}
          </h3>
        </div>
        <span className="font-lab-mono tabular-nums text-[11px] font-extrabold px-2 py-0.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 shrink-0">
          {lang === 'ar'
            ? `${entries.length} ملاحظات`
            : `${entries.length} ${entries.length === 1 ? 'Finding' : 'Findings'}`}
        </span>
      </div>

      <div className="space-y-3">
        {entries.map((entry, idx) => (
          <article
            key={entry.id}
            data-testid={`autopsy-entry-${entry.code}`}
            className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2 shadow-2xs"
          >
            <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-100">
              <span className="text-[11px] font-extrabold text-slate-700">
                {lang === 'ar'
                  ? `المخالفة #${idx + 1}${entry.stepNumber ? ` · الخطوة ${entry.stepNumber}` : ''}`
                  : `Finding #${idx + 1}${entry.stepNumber ? ` · Step ${entry.stepNumber}` : ''}`}
              </span>
              <span
                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${
                  entry.severity === 'critical'
                    ? 'bg-rose-50 border-rose-200 text-rose-700'
                    : entry.severity === 'major'
                      ? 'bg-amber-50 border-amber-200 text-amber-800'
                      : 'bg-slate-100 border-slate-200 text-slate-700'
                }`}
              >
                {lang === 'ar'
                  ? entry.severity === 'critical'
                    ? 'خطأ حرج'
                    : entry.severity === 'major'
                      ? 'خطأ رئيسي'
                      : 'ملاحظة فنية'
                  : entry.severity === 'critical'
                    ? 'Critical'
                    : entry.severity === 'major'
                      ? 'Major'
                      : 'Minor'}
              </span>
            </div>

            {/* 1. Red Semantic Block — What Went Wrong */}
            <div className="rounded-xl border border-rose-200 bg-rose-50/90 p-2.5 flex items-start gap-2">
              <XCircle
                className="w-4 h-4 text-rose-600 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-0.5">
                <div className="text-[11px] font-extrabold text-rose-900">
                  {lang === 'ar' ? 'ما الخطأ الذي حدث؟' : 'What Went Wrong'}
                </div>
                <p className="text-xs font-semibold text-rose-950 leading-relaxed">
                  {entry.whatWentWrong[lang]}
                </p>
              </div>
            </div>

            {/* 2. Amber Semantic Block — Why This Happened */}
            <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-2.5 flex items-start gap-2">
              <AlertTriangle
                className="w-4 h-4 text-amber-600 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-0.5">
                <div className="text-[11px] font-extrabold text-amber-900">
                  {lang === 'ar'
                    ? 'لماذا حدث هذا الخطأ وأثره العلمي؟'
                    : 'Why This Happened & Impact'}
                </div>
                <p className="text-xs font-semibold text-amber-950 leading-relaxed">
                  {entry.whyThisHappened[lang]}
                </p>
              </div>
            </div>

            {/* 3. Emerald Semantic Block — What Is Correct */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/90 p-2.5 flex items-start gap-2">
              <CheckCircle2
                className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-0.5">
                <div className="text-[11px] font-extrabold text-emerald-900">
                  {lang === 'ar'
                    ? 'ما هو الإجراء الصحيح؟'
                    : 'What Is Correct (Standard SOP)'}
                </div>
                <p className="text-xs font-semibold text-emerald-950 leading-relaxed">
                  {entry.whatIsCorrect[lang]}
                </p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

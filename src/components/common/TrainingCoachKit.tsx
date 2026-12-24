import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Table2,
} from 'lucide-react';

export type TrainingCoachMode = 'training' | 'exam';

/** Consistent RTL-safe inline LTR isolator for scientific tokens, units, codes & formulas. */
export const LtrToken: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <span dir="ltr" className={`inline-block [unicode-bidi:isolate] ${className}`}>
    {children}
  </span>
);

export interface VisualSwatchItem {
  id: string;
  color: string;
  badge?: React.ReactNode;
  label: React.ReactNode;
}

export interface VisualReadLegendProps {
  mode: TrainingCoachMode;
  isAr?: boolean;
  swatches: VisualSwatchItem[];
  whyLabel?: string;
  whyText?: React.ReactNode;
  /** Optional high-priority scientific note (e.g., FeS blackening masks acid yellow butt). */
  calloutText?: React.ReactNode;
  /** Compact stacked or horizontal swatch layout. */
  layout?: 'row' | 'chips';
  defaultExpanded?: boolean;
  testId?: string;
}

/**
 * Reusable Training-Mode Visual Read Legend.
 * Displays compact color swatches alongside a collapsible 1-line "Why?" principle strip.
 * Strictly returns null in Exam Mode.
 */
export function VisualReadLegend({
  mode,
  isAr = true,
  swatches,
  whyLabel,
  whyText,
  calloutText,
  layout = 'row',
  defaultExpanded = false,
  testId = 'training-visual-legend',
}: VisualReadLegendProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (mode === 'exam') return null;

  const toggleLabel = whyLabel ?? (isAr ? '؟ لماذا؟' : 'Why?');

  return (
    <div
      data-testid={testId}
      className="rounded-xl bg-slate-50/95 border border-slate-200 px-2 py-1.5 space-y-1.5"
    >
      {/* Swatches row */}
      <div
        className={
          layout === 'chips'
            ? 'flex flex-wrap gap-1'
            : 'grid grid-cols-2 gap-1.5'
        }
      >
        {swatches.map((sw) => (
          <div
            key={sw.id}
            className={`rounded-lg bg-white border border-slate-200/90 px-1.5 py-1 flex items-center gap-1.5 min-w-0 ${
              layout === 'chips' ? 'flex-1 min-w-[92px]' : ''
            }`}
          >
            <span
              className="w-3 h-3 rounded-full shrink-0 border border-slate-900/15 shadow-2xs"
              style={{ backgroundColor: sw.color }}
              aria-hidden="true"
            />
            <span className="text-[9.5px] sm:text-[10px] font-bold text-slate-700 leading-tight min-w-0">
              {sw.badge && (
                <span className="font-extrabold text-slate-900 me-1">
                  {sw.badge}
                </span>
              )}
              {sw.label}
            </span>
          </div>
        ))}
      </div>

      {/* Collapsible 1-line "Why?" principle trigger */}
      {(whyText || calloutText) && (
        <div className="space-y-1">
          <button
            type="button"
            data-testid={`${testId}-why-btn`}
            onClick={() => setExpanded((prev) => !prev)}
            className="w-full flex items-center justify-between gap-1.5 rounded-lg bg-sky-50 hover:bg-sky-100/80 border border-sky-200/90 px-2 py-1 text-[10px] font-extrabold text-sky-900 cursor-pointer transition-colors"
          >
            <span className="inline-flex items-center gap-1">
              <HelpCircle className="w-3 h-3 text-sky-600 shrink-0" aria-hidden="true" />
              <span>{toggleLabel}</span>
            </span>
            {expanded ? (
              <ChevronUp className="w-3 h-3 text-sky-600 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3 h-3 text-sky-600 shrink-0" aria-hidden="true" />
            )}
          </button>

          {expanded && (
            <div
              data-testid={`${testId}-why-body`}
              className="rounded-lg bg-sky-50/70 border border-sky-200/70 px-2 py-1.5 text-[10px] font-semibold text-slate-800 leading-relaxed space-y-1"
            >
              {whyText && <p>{whyText}</p>}
              {calloutText && (
                <p className="rounded-md bg-amber-50 border border-amber-200 px-1.5 py-1 text-amber-950 font-bold leading-snug">
                  {calloutText}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export interface InstantChoiceFeedbackProps {
  mode: TrainingCoachMode;
  tone: 'ok' | 'warn';
  message: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  testId?: string;
}

/**
 * Reusable Training-Mode Instant Choice Feedback Strip.
 * Gives soft emerald confirmation or warm amber corrective guidance right after a tap.
 * Strictly returns null in Exam Mode.
 */
export function InstantChoiceFeedback({
  mode,
  tone,
  message,
  actionLabel,
  onAction,
  testId = 'training-choice-feedback',
}: InstantChoiceFeedbackProps) {
  if (mode === 'exam') return null;

  const isOk = tone === 'ok';
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid={testId}
      className={`rounded-xl border px-2.5 py-1.5 flex items-start justify-between gap-2 text-[10.5px] font-bold leading-snug transition-all ${
        isOk
          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
          : 'bg-amber-50 border-amber-300 text-amber-950'
      }`}
    >
      <div className="flex items-start gap-1.5 min-w-0">
        {isOk ? (
          <CheckCircle2
            className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5"
            aria-hidden="true"
          />
        ) : (
          <AlertTriangle
            className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5"
            aria-hidden="true"
          />
        )}
        <span className="min-w-0">{message}</span>
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9.5px] font-extrabold border cursor-pointer ${
            isOk
              ? 'bg-emerald-100 border-emerald-300 text-emerald-900'
              : 'bg-amber-100 border-amber-300 text-amber-950'
          }`}
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export interface ProfileMatchColumn {
  key: string;
  label: React.ReactNode;
  recordedValue: string | null;
}

export interface ProfileMatchRow {
  id: string;
  name: React.ReactNode;
  expectedValues: Record<string, string>;
  /** Optional custom matcher (e.g., comparing compact TSI strings). */
  matchOverrides?: Record<string, boolean | null>;
}

export interface ProfileMatchMatrixProps {
  mode: TrainingCoachMode;
  isAr?: boolean;
  title?: React.ReactNode;
  candidateHeader?: string;
  columns: ProfileMatchColumn[];
  rows: ProfileMatchRow[];
  selectedRowId?: string | null;
  onSelectRow?: (id: string) => void;
  defaultOpen?: boolean;
  testId?: string;
}

/**
 * Reusable Training-Mode Deduction Matrix.
 * Compares live recorded values against each candidate organism profile,
 * highlighting matches (emerald ✓) vs. mismatches (amber ✗) so learners deduce logically.
 * Strictly returns null in Exam Mode.
 */
export function ProfileMatchMatrix({
  mode,
  isAr = true,
  title,
  candidateHeader,
  columns,
  rows,
  selectedRowId = null,
  onSelectRow,
  defaultOpen = false,
  testId = 'training-profile-matrix',
}: ProfileMatchMatrixProps) {
  const [open, setOpen] = useState(defaultOpen);

  if (mode === 'exam') return null;

  const heading =
    title ??
    (isAr ? '؟ كيف أختار البكتيريا الصح؟' : 'How do I pick the right organism?');

  return (
    <div
      data-testid={testId}
      className="rounded-xl bg-sky-50/60 border border-sky-200 overflow-hidden"
    >
      <button
        type="button"
        data-testid={`${testId}-toggle`}
        onClick={() => setOpen((prev) => !prev)}
        className="w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-[10.5px] font-extrabold text-sky-900 hover:bg-sky-100/70 transition-colors cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5">
          <Table2 className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
          <span>{heading}</span>
        </span>
        {open ? (
          <ChevronUp className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div
          data-testid={`${testId}-table`}
          className="px-2 pb-2 pt-0.5 overflow-x-auto"
        >
          <table className="w-full border-separate border-spacing-y-1 text-[10px]">
            <thead>
              <tr>
                <th className="text-start font-extrabold text-slate-600 px-1.5 py-0.5 whitespace-nowrap">
                  {candidateHeader ?? (isAr ? 'المرشّح' : 'Candidate')}
                </th>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className="text-center font-extrabold text-slate-700 px-1 py-0.5 whitespace-nowrap"
                  >
                    <LtrToken>{col.label}</LtrToken>
                  </th>
                ))}
              </tr>
              {/* Live recorded row */}
              <tr className="bg-white/90">
                <td className="rounded-s-lg px-1.5 py-1 font-extrabold text-sky-800 border-y border-s border-sky-200 whitespace-nowrap">
                  {isAr ? 'قراءتك' : 'Yours'}
                </td>
                {columns.map((col, idx) => (
                  <td
                    key={col.key}
                    className={`px-1 py-1 text-center font-lab-mono font-extrabold text-sky-900 border-y border-sky-200 whitespace-nowrap ${
                      idx === columns.length - 1 ? 'rounded-e-lg border-e' : ''
                    }`}
                  >
                    <LtrToken>
                      {col.recordedValue === '-'
                        ? '−'
                        : (col.recordedValue ?? '?')}
                    </LtrToken>
                  </td>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const isSelected = selectedRowId === row.id;
                return (
                  <tr
                    key={row.id}
                    onClick={() => onSelectRow?.(row.id)}
                    className={onSelectRow ? 'cursor-pointer' : ''}
                  >
                    <td
                      className={`rounded-s-lg px-1.5 py-1 font-extrabold italic border-y border-s whitespace-nowrap ${
                        isSelected
                          ? 'bg-sky-100 border-sky-400 text-sky-950'
                          : 'bg-white border-slate-200 text-slate-800'
                      }`}
                    >
                      <LtrToken>{row.name}</LtrToken>
                    </td>
                    {columns.map((col, idx) => {
                      const expected = row.expectedValues[col.key] ?? '';
                      const recorded = col.recordedValue;
                      const match =
                        row.matchOverrides && col.key in row.matchOverrides
                          ? row.matchOverrides[col.key]
                          : recorded === null
                            ? null
                            : recorded === expected;
                      const cellClass =
                        match === true
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : match === false
                            ? 'bg-amber-50/90 border-amber-200 text-amber-900'
                            : 'bg-white border-slate-200 text-slate-600';
                      return (
                        <td
                          key={col.key}
                          className={`px-1 py-1 text-center font-lab-mono font-bold border-y whitespace-nowrap ${cellClass} ${
                            idx === columns.length - 1 ? 'rounded-e-lg border-e' : ''
                          }`}
                        >
                          <LtrToken className="inline-flex items-center gap-0.5">
                            <span>{expected === '-' ? '−' : expected}</span>
                            {match === true && (
                              <span className="text-emerald-700 font-black">✓</span>
                            )}
                            {match === false && (
                              <span className="text-amber-700 font-black">✗</span>
                            )}
                          </LtrToken>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

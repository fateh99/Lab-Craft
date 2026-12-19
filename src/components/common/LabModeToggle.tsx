import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calculator, ClipboardCheck, GraduationCap } from 'lucide-react';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useI18n } from '../../i18n/I18nContext';
import {
  toLabMode,
  toLabRunMode,
  type LabMode,
  type LabRunMode,
} from '../../types/labDiagnostics';
import { labAudio } from '../../utils/audio';
import { getSafeLocalStorage } from '../../utils/safeStorage';

export const EXAM_MODE_TOOLTIP_STORAGE_KEY =
  'labcraft_exam_mode_tooltip_seen_v1';

export const EXAM_MODE_TOOLTIP_COPY = {
  ar: 'حرية تامة بدون تلميحات — أخطاؤك تؤثر فعلياً على النتيجة النهائية',
  en: 'Full freedom with no hints — your actions directly shape the final result',
} as const;

export const LAB_MODE_LABELS = {
  training: { ar: 'تدريب', en: 'Training' },
  exam: { ar: 'امتحان', en: 'Exam' },
} as const;

function hasSeenExamTooltip(): boolean {
  const storage = getSafeLocalStorage();
  if (!storage) return false;
  try {
    return storage.getItem(EXAM_MODE_TOOLTIP_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function markExamTooltipSeen(): void {
  const storage = getSafeLocalStorage();
  if (!storage) return;
  try {
    storage.setItem(EXAM_MODE_TOOLTIP_STORAGE_KEY, '1');
  } catch {
    // ignore storage quota/privacy failures
  }
}

export interface LabModeToggleProps {
  /** Standardized dual-mode prop */
  labMode?: LabMode;
  onLabModeChange?: (mode: LabMode) => void;
  /** Backwards-compatible legacy run-mode props */
  mode?: LabRunMode;
  onChange?: (mode: LabRunMode) => void;
  compact?: boolean;
  className?: string;
  testIdPrefix?: string;
  /** Suppresses the contextual calculator pill when a host header renders its own button */
  hideCalculatorButton?: boolean;
}

export function LabModeToggle({
  labMode: labModeProp,
  onLabModeChange,
  mode: modeProp,
  onChange,
  compact = false,
  className = '',
  testIdPrefix = 'lab-mode-toggle',
  hideCalculatorButton = false,
}: LabModeToggleProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const ctx = useLabDiagnosticsOptional();

  const [showExamTip, setShowExamTip] = useState(false);
  const tipTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (tipTimerRef.current !== null) {
        window.clearTimeout(tipTimerRef.current);
      }
    };
  }, []);

  const hasControl =
    Boolean(ctx) ||
    labModeProp !== undefined ||
    Boolean(onLabModeChange) ||
    modeProp !== undefined ||
    Boolean(onChange);

  if (!hasControl) {
    return null;
  }

  const resolvedLabMode: LabMode =
    labModeProp ??
    (modeProp !== undefined ? toLabMode(modeProp) : ctx?.labMode ?? 'training');

  const triggerExamTipIfFirstTime = () => {
    if (hasSeenExamTooltip()) return;
    markExamTooltipSeen();
    setShowExamTip(true);
    if (tipTimerRef.current !== null) {
      window.clearTimeout(tipTimerRef.current);
    }
    tipTimerRef.current = window.setTimeout(() => {
      setShowExamTip(false);
      tipTimerRef.current = null;
    }, 6500);
  };

  const handleSelect = (nextLabMode: LabMode) => {
    if (nextLabMode === resolvedLabMode) return;
    labAudio.playClick();

    if (nextLabMode === 'exam') {
      triggerExamTipIfFirstTime();
    } else if (showExamTip) {
      setShowExamTip(false);
    }

    const nextRunMode = toLabRunMode(nextLabMode);
    if (onLabModeChange) {
      onLabModeChange(nextLabMode);
    } else if (onChange) {
      onChange(nextRunMode);
    } else if (ctx) {
      ctx.setLabMode(nextLabMode);
    }
  };

  const trainingLabel = LAB_MODE_LABELS.training[lang];
  const examLabel = LAB_MODE_LABELS.exam[lang];

  const groupAria = isAr
    ? 'وضع المختبر: تدريب أو امتحان'
    : 'Laboratory mode: Training or Exam';

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <div
        role="group"
        aria-label={groupAria}
        data-tour="lab-mode-toggle"
        data-testid={testIdPrefix}
        data-lab-mode={resolvedLabMode}
        className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100/95 p-0.5 shrink-0"
      >
        <button
          type="button"
          data-testid={`${testIdPrefix}-training`}
          aria-pressed={resolvedLabMode === 'training'}
          onClick={() => handleSelect('training')}
          className={`${
            compact ? 'h-7 px-2 text-[11px]' : 'h-8 px-2.5 text-xs'
          } rounded-lg font-extrabold inline-flex items-center gap-1 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
            resolvedLabMode === 'training'
              ? 'bg-white text-sky-700 shadow-xs border border-sky-200/80'
              : 'text-slate-600 hover:text-slate-900 border border-transparent'
          }`}
        >
          <GraduationCap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{trainingLabel}</span>
        </button>

        <button
          type="button"
          data-testid={`${testIdPrefix}-exam`}
          aria-pressed={resolvedLabMode === 'exam'}
          onClick={() => handleSelect('exam')}
          className={`${
            compact ? 'h-7 px-2 text-[11px]' : 'h-8 px-2.5 text-xs'
          } rounded-lg font-extrabold inline-flex items-center gap-1 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
            resolvedLabMode === 'exam'
              ? 'bg-slate-900 text-amber-300 shadow-xs border border-slate-800'
              : 'text-slate-600 hover:text-slate-900 border border-transparent'
          }`}
        >
          <ClipboardCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{examLabel}</span>
        </button>
      </div>

      {!hideCalculatorButton && ctx?.calculatorAvailable && (
        <button
          type="button"
          data-testid={`${testIdPrefix}-calc-btn`}
          aria-pressed={ctx.calculatorOpen}
          aria-label={isAr ? 'آلة حاسبة' : 'Calculator'}
          title={isAr ? 'آلة حاسبة' : 'Calculator'}
          onClick={() => {
            labAudio.playClick();
            ctx.toggleCalculator();
          }}
          className={`ms-1 ${
            compact ? 'w-7 h-7 sm:w-8 sm:h-8' : 'w-8 h-8'
          } rounded-lg border inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
            ctx.calculatorOpen
              ? 'border-slate-900 bg-slate-900 text-sky-300'
              : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700'
          }`}
        >
          <Calculator className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </button>
      )}

      {showExamTip &&
        typeof document !== 'undefined' &&
        createPortal(
          <button
            type="button"
            role="status"
            aria-live="polite"
            data-testid="exam-mode-first-switch-tooltip"
            onClick={() => setShowExamTip(false)}
            dir={isAr ? 'rtl' : 'ltr'}
            className="fixed bottom-4 sm:bottom-auto sm:top-16 inset-x-3 sm:inset-x-auto sm:end-4 mx-auto sm:mx-0 w-[min(92vw,340px)] sm:w-[300px] z-[90] rounded-xl bg-slate-900 text-amber-100 border border-amber-400/50 shadow-2xl px-3.5 py-2.5 text-[11px] font-bold leading-snug text-start cursor-pointer"
          >
            <span className="block text-amber-300 font-extrabold mb-0.5">
              {isAr ? 'وضع الامتحان مفعّل' : 'Exam Mode Active'}
            </span>
            <span>{EXAM_MODE_TOOLTIP_COPY[lang]}</span>
          </button>,
          document.body
        )}
    </div>
  );
}

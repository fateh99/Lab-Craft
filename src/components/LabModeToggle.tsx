import React from 'react';
import { Eye, Sparkles } from 'lucide-react';
import { useLabDiagnosticsOptional } from '../context/LabDiagnosticsContext';
import { useI18n } from '../i18n/I18nContext';
import type { LabRunMode } from '../types/labDiagnostics';
import { labAudio } from '../utils/audio';

export interface LabModeToggleProps {
  mode?: LabRunMode;
  onChange?: (mode: LabRunMode) => void;
  compact?: boolean;
  className?: string;
  testIdPrefix?: string;
}

export function LabModeToggle({
  mode: modeProp,
  onChange,
  compact = false,
  className = '',
  testIdPrefix = 'lab-mode-toggle',
}: LabModeToggleProps) {
  const { lang } = useI18n();
  const ctx = useLabDiagnosticsOptional();

  const resolvedMode: LabRunMode = modeProp ?? ctx?.mode ?? 'guided';
  const handleChange = (nextMode: LabRunMode) => {
    if (nextMode === resolvedMode) return;
    labAudio.playClick();
    if (onChange) {
      onChange(nextMode);
    } else {
      ctx?.setMode(nextMode);
    }
  };

  if (!ctx && modeProp === undefined && !onChange) {
    return null;
  }

  const guidedLabel =
    lang === 'ar'
      ? compact
        ? 'إرشادي'
        : 'تدريب إرشادي'
      : compact
        ? 'Guided'
        : 'Guided Mode';
  const realisticLabel =
    lang === 'ar'
      ? compact
        ? 'واقعي'
        : 'اختبار واقعي'
      : compact
        ? 'Realistic'
        : 'Realistic Mode';

  const groupAria =
    lang === 'ar'
      ? 'وضع تشغيل التجربة: تدريب إرشادي أو اختبار واقعي'
      : 'Lab execution mode: Guided or Realistic Exam';

  return (
    <div
      role="group"
      aria-label={groupAria}
      data-testid={testIdPrefix}
      className={`inline-flex items-center rounded-xl border border-slate-200 bg-slate-100/90 p-0.5 shrink-0 ${className}`}
    >
      <button
        type="button"
        data-testid={`${testIdPrefix}-guided`}
        aria-pressed={resolvedMode === 'guided'}
        onClick={() => handleChange('guided')}
        className={`${
          compact ? 'h-7 px-2 text-[11px]' : 'h-8 px-2.5 text-xs'
        } rounded-lg font-extrabold inline-flex items-center gap-1 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
          resolvedMode === 'guided'
            ? 'bg-white text-sky-700 shadow-xs border border-sky-200/80'
            : 'text-slate-600 hover:text-slate-900 border border-transparent'
        }`}
      >
        <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{guidedLabel}</span>
      </button>

      <button
        type="button"
        data-testid={`${testIdPrefix}-realistic`}
        aria-pressed={resolvedMode === 'realistic'}
        onClick={() => handleChange('realistic')}
        className={`${
          compact ? 'h-7 px-2 text-[11px]' : 'h-8 px-2.5 text-xs'
        } rounded-lg font-extrabold inline-flex items-center gap-1 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
          resolvedMode === 'realistic'
            ? 'bg-slate-900 text-amber-300 shadow-xs border border-slate-800'
            : 'text-slate-600 hover:text-slate-900 border border-transparent'
        }`}
      >
        <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{realisticLabel}</span>
      </button>
    </div>
  );
}

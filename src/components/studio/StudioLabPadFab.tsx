import React from 'react';
import { Tablet } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';

interface StudioLabPadFabProps {
  onClick: () => void;
  hasUnread?: boolean;
  label?: string;
  testId?: string;
  className?: string;
}

/**
 * Corner floating LabPad trigger shared across all LabCraft Single-Hero Studios.
 */
export function StudioLabPadFab({
  onClick,
  hasUnread = false,
  label,
  testId = 'labpad-open-btn',
  className = '',
}: StudioLabPadFabProps) {
  const { t } = useI18n();
  const displayLabel = label ?? t('studio.labPadBtn');

  return (
    <button
      type="button"
      data-testid={testId}
      data-tour="labpad-trigger"
      onClick={() => {
        labAudio.playClick();
        onClick();
      }}
      aria-label={displayLabel}
      className={`fixed bottom-3 end-3 sm:bottom-4 sm:end-5 z-30 h-10 sm:h-11 px-3 sm:px-4 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white border-2 border-sky-400/80 shadow-xl flex items-center gap-2 cursor-pointer transition-transform hover:scale-[1.03] active:scale-[0.98] ${className}`}
    >
      <Tablet className="w-4 h-4 sm:w-5 sm:h-5 text-sky-400 shrink-0" aria-hidden="true" />
      <span className="hidden sm:inline text-xs font-extrabold tracking-tight">
        {displayLabel}
      </span>
      {hasUnread && (
        <span
          data-testid="labpad-unread-dot"
          className="absolute -top-1.5 -end-1.5 w-3.5 h-3.5 rounded-full bg-emerald-400 border-2 border-slate-900"
        />
      )}
    </button>
  );
}

import { useSyncExternalStore } from 'react';
import { RotateCw } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import {
  getNarratorSnapshot,
  replayLastNarration,
  stopNarration,
  subscribeNarrator,
} from '../../utils/voiceNarrator';

export interface VoiceNarratorIndicatorProps {
  muted: boolean;
  /** Compact height variant matching TopBar (h-8 sm:h-10) vs StudioTopBar (h-9) */
  variant?: 'catalog' | 'studio';
}

/**
 * Minimal, zero-clutter Audio Wave / Speaking Indicator & Replay Control.
 * Sits right beside the header speaker icon without disrupting 100dvh zero-scroll
 * mobile layouts:
 * - While actively narrating: shows 3 smooth GPU-accelerated audio wave bars;
 *   tapping stops narration cleanly.
 * - When idle with a recent cue: shows a subtle replay icon to repeat the
 *   current instruction in the active language.
 * - When muted or before any cue has played: renders nothing to keep the header crisp.
 */
export function VoiceNarratorIndicator({
  muted,
  variant = 'studio',
}: VoiceNarratorIndicatorProps) {
  const { lang } = useI18n();
  const snap = useSyncExternalStore(
    subscribeNarrator,
    getNarratorSnapshot,
    getNarratorSnapshot
  );

  if (muted || snap.muted) return null;
  if (!snap.speaking && !snap.lastCue) return null;

  const isSpeaking = snap.speaking;
  const isAr = lang === 'ar';

  const ariaLabel = isSpeaking
    ? isAr
      ? 'إيقاف التعليق الصوتي الحالي'
      : 'Stop current voiceover'
    : isAr
      ? 'إعادة تشغيل التعليق الصوتي للتعليمات'
      : 'Replay voiceover instruction';

  const sizeClasses =
    variant === 'catalog'
      ? 'h-8 sm:h-10 px-2 sm:px-2.5 rounded-xl'
      : 'h-9 px-2 rounded-xl';

  return (
    <button
      type="button"
      data-testid="voice-narrator-indicator"
      data-speaking={isSpeaking ? 'true' : 'false'}
      onClick={() => {
        if (isSpeaking) {
          stopNarration();
          labAudio.playClick();
        } else {
          labAudio.playClick();
          void replayLastNarration(lang);
        }
      }}
      aria-label={ariaLabel}
      title={ariaLabel}
      className={`${sizeClasses} inline-flex items-center justify-center gap-1 border shrink-0 transition-all duration-150 active:scale-95 cursor-pointer ${
        isSpeaking
          ? 'bg-sky-50 border-sky-300 text-sky-600 shadow-xs hover:bg-sky-100'
          : 'bg-white border-slate-200 text-slate-500 hover:text-sky-600 hover:border-sky-300'
      }`}
    >
      {isSpeaking ? (
        <span
          aria-hidden="true"
          className="inline-flex items-end justify-center gap-[2px] h-3.5 w-3.5"
        >
          <span className="lc-voice-bar lc-voice-bar-1 w-[2.5px] h-full rounded-full bg-sky-500" />
          <span className="lc-voice-bar lc-voice-bar-2 w-[2.5px] h-full rounded-full bg-sky-600" />
          <span className="lc-voice-bar lc-voice-bar-3 w-[2.5px] h-full rounded-full bg-sky-500" />
        </span>
      ) : (
        <RotateCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      )}
      <span className="hidden lg:inline text-[11px] font-extrabold whitespace-nowrap">
        {isSpeaking
          ? isAr
            ? 'يتحدث'
            : 'Speaking'
          : isAr
            ? 'إعادة'
            : 'Replay'}
      </span>
    </button>
  );
}

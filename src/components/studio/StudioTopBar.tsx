import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  Eye,
  HelpCircle,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { labAudio } from '../../utils/audio';
import { LabModeToggle } from '../LabModeToggle';
import { useTestGuide } from './TestGuideContext';
import { useGhostGuideTrigger } from '../common/GhostGuideContext';
import { VoiceNarratorIndicator } from './VoiceNarratorIndicator';
import { renderChemBidi } from '../common/ChemText';

export interface StudioTopBarProps {
  backLabel: string;
  onBack: () => void;
  onReset: () => void;
  resetLabel?: string;
  goalText: string;
  goalIcon?: React.ReactNode;
  muted: boolean;
  onToggleMute: () => void;
  /** Optional small badge next to back/reset (e.g. Exam Mode badge) */
  badgeSlot?: React.ReactNode;
  /** Optional extra button before mute (e.g. Media Guide icon) */
  extraRightSlot?: React.ReactNode;
  /** Optional Media Guide trigger shown strictly for microbiology/culture-media labs per LAB_REGISTRY */
  onOpenMediaGuide?: () => void;
  backTestId?: string;
  resetTestId?: string;
  goalTestId?: string;
  muteTestId?: string;
  langTestId?: string;
}

/**
 * Unified Single-Hero Tactile Studio top bar shared across Mobile Phase,
 * HPLC Assay, and Microbiology Streak Plate simulations.
 * Desktop: Back + Reset | Centered sleek dark Objective Pill | Mute + AR/EN.
 * Mobile (<640px): Objective Pill drops cleanly beneath header with zero overlap.
 */
export function StudioTopBar({
  backLabel,
  onBack,
  onReset,
  resetLabel,
  goalText,
  goalIcon,
  muted,
  onToggleMute,
  badgeSlot,
  extraRightSlot,
  onOpenMediaGuide,
  backTestId = 'studio-back-btn',
  resetTestId = 'studio-reset-btn',
  goalTestId = 'studio-goal-pill',
  muteTestId = 'studio-mute-btn',
  langTestId = 'studio-lang-toggle',
}: StudioTopBarProps) {
  const { lang, setLang, t } = useI18n();
  const { canOpenGuide, openGuide } = useTestGuide();
  const diagCtx = useLabDiagnosticsOptional();
  const { triggerShowMe } = useGhostGuideTrigger();
  const isTrainingMode = (diagCtx?.labMode ?? 'training') === 'training';
  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;
  const resolvedResetLabel = resetLabel ?? t('mobilePhase.resetBtn');
  const guideLabel = lang === 'ar' ? 'دليل' : 'Guide';
  const guideAriaLabel =
    lang === 'ar'
      ? 'فتح دليل البدء السريع للاختبار'
      : 'Open Pre-Lab Quick Start Guide';
  const showMeLabel = lang === 'ar' ? '؟ أرني' : '? Show Me';
  const showMeAriaLabel =
    lang === 'ar'
      ? 'إظهار إرشاد بصري للخطوة الحالية'
      : 'Show visual cue for current step';
  const calcAriaLabel = lang === 'ar' ? 'آلة حاسبة' : 'Calculator';

  return (
    <>
      <header
        data-lab-domain={diagCtx?.labEntry?.domain}
        data-has-media-guide={diagCtx?.mediaGuideAvailable ? 'true' : 'false'}
        data-has-full-exam-physics={diagCtx?.hasFullExamPhysics ? 'true' : 'false'}
        className="shrink-0 h-13 sm:h-14 px-2 sm:px-5 bg-white/85 backdrop-blur-md border-b border-slate-200/80 flex items-center justify-between gap-1 sm:gap-2 z-30"
      >
        {/* Start: Back + Reset + optional badge */}
        <div className="flex items-center gap-1 sm:gap-2 min-w-0">
          <button
            type="button"
            data-testid={backTestId}
            onClick={() => {
              labAudio.playClick();
              onBack();
            }}
            aria-label={backLabel}
            title={backLabel}
            className="h-8 sm:h-9 px-2 sm:px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs sm:text-sm inline-flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer max-w-[116px] sm:max-w-none"
          >
            <BackIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{backLabel}</span>
          </button>

          <button
            type="button"
            data-testid={resetTestId}
            onClick={() => {
              labAudio.playClick();
              onReset();
            }}
            aria-label={resolvedResetLabel}
            title={resolvedResetLabel}
            className="h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl bg-white border border-slate-200 hover:border-slate-300 text-slate-600 hover:text-slate-900 font-bold text-xs inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">{resolvedResetLabel}</span>
          </button>

          {badgeSlot}
        </div>

        {/* Center: Sleek Dark Objective Pill (Desktop/Tablet) */}
        <div
          data-testid={goalTestId}
          title={goalText}
          className="hidden sm:flex px-3.5 py-1.5 rounded-full bg-slate-900 text-white text-xs font-bold tracking-tight shadow-xs items-center gap-2 max-w-[48vw] lg:max-w-xl min-w-0"
        >
          <span className="shrink-0 inline-flex items-center">{goalIcon}</span>
          <span className="truncate min-w-0">
            {renderChemBidi(goalText, lang === 'ar', 'font-lab-mono')}
          </span>
        </div>

        {/* End: Mode Toggle + Optional Extra + Quick Start Guide + Mute + AR/EN */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <div className="hidden sm:inline-flex">
            <LabModeToggle compact hideCalculatorButton />
          </div>
          {diagCtx?.calculatorAvailable && (
            <button
              type="button"
              data-testid="studio-calculator-btn"
              aria-pressed={diagCtx.calculatorOpen}
              aria-label={calcAriaLabel}
              title={calcAriaLabel}
              onClick={() => {
                labAudio.playClick();
                diagCtx.toggleCalculator();
              }}
              className={`h-8 sm:h-9 px-1.5 sm:px-2.5 rounded-xl border font-bold text-xs inline-flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                diagCtx.calculatorOpen
                  ? 'bg-slate-900 border-slate-900 text-sky-300'
                  : 'bg-white border-slate-200 hover:border-sky-300 text-slate-700 hover:text-sky-700'
              }`}
            >
              <Calculator className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">{calcAriaLabel}</span>
            </button>
          )}
          {onOpenMediaGuide && diagCtx?.mediaGuideAvailable && (
            <button
              type="button"
              data-testid="studio-media-guide-btn"
              onClick={() => {
                labAudio.playClick();
                onOpenMediaGuide();
              }}
              className="h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl bg-white border border-slate-200 hover:border-emerald-300 text-slate-700 hover:text-emerald-700 font-bold text-[11px] sm:text-xs inline-flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <span>{t('header.mediaGuide')}</span>
            </button>
          )}
          {extraRightSlot}

          {isTrainingMode && (
            <button
              type="button"
              data-testid="studio-show-me-btn"
              onClick={() => {
                labAudio.playClick();
                triggerShowMe();
              }}
              aria-label={showMeAriaLabel}
              title={showMeAriaLabel}
              className="h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 active:scale-95 text-white font-bold text-[10.5px] sm:text-xs inline-flex items-center justify-center gap-1 cursor-pointer transition-all shadow-xs whitespace-nowrap shrink-0"
            >
              <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{showMeLabel}</span>
            </button>
          )}

          {canOpenGuide && (
            <button
              type="button"
              data-testid="studio-guide-btn"
              onClick={() => {
                labAudio.playClick();
                openGuide();
              }}
              aria-label={guideAriaLabel}
              title={guideAriaLabel}
              className="h-8 sm:h-9 px-1.5 sm:px-2.5 rounded-xl bg-white border border-slate-200 hover:border-sky-300 text-slate-700 hover:text-sky-700 font-bold text-xs inline-flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <HelpCircle className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">{guideLabel}</span>
            </button>
          )}

          <VoiceNarratorIndicator muted={muted} variant="studio" />

          <button
            type="button"
            data-testid={muteTestId}
            onClick={() => {
              labAudio.playClick();
              onToggleMute();
            }}
            aria-label={muted ? t('header.unmuteAudio') : t('header.muteAudio')}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white border border-slate-200 hover:border-slate-300 text-slate-700 flex items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-slate-400" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4 text-sky-600" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            data-testid={langTestId}
            onClick={() => {
              labAudio.playClick();
              setLang(lang === 'ar' ? 'en' : 'ar');
            }}
            className="h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl bg-white border border-slate-200 hover:border-sky-300 text-[11px] sm:text-xs font-extrabold text-slate-700 cursor-pointer whitespace-nowrap transition-colors shrink-0"
          >
            {lang === 'ar' ? 'EN' : 'عربي'}
          </button>
        </div>
      </header>

      {/* Mobile Compact Objective Banner & Mode Toggle (2-line wrap + Bidi-safe on 390px viewports) */}
      <div className="sm:hidden shrink-0 px-2 pt-1.5 flex items-center justify-center gap-1.5 flex-wrap z-20">
        <div
          title={goalText}
          className="px-3 py-1 rounded-2xl bg-slate-900 text-white text-[11px] font-bold tracking-tight leading-snug shadow-xs inline-flex items-center justify-center gap-1.5 max-w-full min-w-0"
        >
          {goalIcon && (
            <span className="shrink-0 inline-flex items-center">{goalIcon}</span>
          )}
          <span className="line-clamp-2 text-center break-words min-w-0">
            {renderChemBidi(goalText, lang === 'ar', 'font-lab-mono')}
          </span>
        </div>
        <LabModeToggle compact testIdPrefix="mobile-lab-mode-toggle" hideCalculatorButton />
      </div>
    </>
  );
}

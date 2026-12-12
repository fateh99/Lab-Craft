import {
  ArrowLeft,
  ArrowRight,
  Award,
  ClipboardCheck,
  GraduationCap,
  Play,
} from 'lucide-react';
import { MissionDefinition, MissionMode } from '../types/lab';
import { useI18n } from '../i18n/I18nContext';
import { labAudio } from '../utils/audio';

interface BriefingModalProps {
  open: boolean;
  mission: MissionDefinition;
  mode: MissionMode;
  onChangeMode: (mode: MissionMode) => void;
  onStart: () => void;
}

export function BriefingModal({
  open,
  mission,
  mode,
  onChangeMode,
  onStart,
}: BriefingModalProps) {
  const { isRtl, t, loc } = useI18n();
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;

  if (!open) return null;

  const passScore = mission.passScore ?? 70;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="briefing-modal-title"
      data-testid="briefing-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/45 backdrop-blur-sm"
    >
      <div className="tactile-card w-full max-w-lg p-5 sm:p-6 bg-[#FFFDF9] shadow-2xl max-h-[94dvh] overflow-y-auto">
        <div className="flex items-center justify-between gap-2 text-xs font-bold text-sky-700 mb-1.5">
          <span>{t('freeform.briefingTitle')}</span>
          <span
            dir="ltr"
            className="font-lab-mono text-amber-600 inline-flex items-center gap-1"
          >
            <Award className="w-3.5 h-3.5" aria-hidden="true" />+{mission.xpReward}{' '}
            XP
          </span>
        </div>

        <h2
          id="briefing-modal-title"
          className="text-lg sm:text-2xl font-extrabold text-slate-900 leading-snug"
        >
          {loc(mission.title)}
        </h2>
        <p className="text-xs sm:text-sm font-semibold text-sky-700 mt-1">
          {loc(mission.subtitle)}
        </p>

        {/* Short Real-Lab Story Case */}
        {mission.storyCase && (
          <div className="mt-3 p-3 rounded-xl bg-sky-50/80 border border-sky-200 text-xs sm:text-sm text-slate-800 leading-relaxed">
            <div className="text-[11px] font-extrabold text-sky-800 uppercase tracking-wide mb-0.5">
              {t('exam.storyCaseHeading')}
            </div>
            <p>{loc(mission.storyCase)}</p>
          </div>
        )}

        <p className="text-xs sm:text-sm text-slate-700 mt-3 leading-relaxed">
          {loc(mission.scientificBrief)}
        </p>

        {/* Guided Practice vs Practical Exam Mode Switcher */}
        <div className="mt-4 pt-3.5 border-t border-slate-200">
          <div
            role="radiogroup"
            aria-label={t('exam.examMode')}
            className="grid grid-cols-2 gap-2"
          >
            <button
              type="button"
              role="radio"
              aria-checked={mode === 'guided'}
              data-testid="mode-guided-btn"
              onClick={() => {
                labAudio.playClick();
                onChangeMode('guided');
              }}
              className={`tactile-btn p-2.5 rounded-xl text-start transition-all ${
                mode === 'guided'
                  ? 'bg-sky-50 border-sky-500 text-sky-950'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-extrabold">
                <GraduationCap
                  className="w-4 h-4 text-sky-600 shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate">{t('exam.guidedMode')}</span>
              </div>
              <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                {t('exam.guidedDesc')}
              </p>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={mode === 'exam'}
              data-testid="mode-exam-btn"
              onClick={() => {
                labAudio.playClick();
                onChangeMode('exam');
              }}
              className={`tactile-btn p-2.5 rounded-xl text-start transition-all ${
                mode === 'exam'
                  ? 'bg-violet-50 border-violet-500 text-violet-950'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-xs font-extrabold">
                <span className="inline-flex items-center gap-1.5 truncate">
                  <ClipboardCheck
                    className="w-4 h-4 text-violet-600 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">{t('exam.examMode')}</span>
                </span>
                <span
                  dir="ltr"
                  className="font-lab-mono text-[10px] px-1.5 py-0.5 rounded bg-violet-100 text-violet-800 shrink-0"
                >
                  ≥{passScore}%
                </span>
              </div>
              <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                {t('exam.examDesc')}
              </p>
            </button>
          </div>
        </div>

        {/* Compact 3-Step Freeform Protocol (shown in Guided mode only) */}
        {mode === 'guided' && (
          <ol className="mt-4 pt-3.5 border-t border-slate-200 space-y-1.5 text-xs sm:text-sm text-slate-800 font-semibold">
            <li className="flex items-center gap-2.5">
              <span className="w-5 h-5 rounded-full bg-sky-100 text-sky-700 font-lab-mono text-[11px] font-extrabold flex items-center justify-center shrink-0">
                1
              </span>
              <span>{t('freeform.step1Micro')}</span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-700 font-lab-mono text-[11px] font-extrabold flex items-center justify-center shrink-0">
                2
              </span>
              <span>{t('freeform.step2Micro')}</span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 font-lab-mono text-[11px] font-extrabold flex items-center justify-center shrink-0">
                3
              </span>
              <span>{t('freeform.step3Micro')}</span>
            </li>
          </ol>
        )}

        <div className="mt-5">
          <button
            type="button"
            data-testid="briefing-start-btn"
            onClick={() => {
              labAudio.playClick();
              onStart();
            }}
            className={`tactile-btn w-full py-3 px-6 rounded-2xl text-white font-extrabold text-base inline-flex items-center justify-center gap-2.5 whitespace-nowrap ${
              mode === 'exam'
                ? 'bg-violet-600 border-violet-700 hover:bg-violet-700'
                : 'bg-sky-500 border-sky-600 hover:bg-sky-600'
            }`}
          >
            <Play className="w-5 h-5 fill-current" aria-hidden="true" />
            <span>
              {mode === 'exam'
                ? `${t('freeform.startLabBtn')} · ${t('exam.examBadge')}`
                : t('freeform.startLabBtn')}
            </span>
            <ForwardIcon className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

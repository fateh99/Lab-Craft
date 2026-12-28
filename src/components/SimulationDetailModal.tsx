import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FlaskConical,
  Lock,
  Play,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { MissionDefinition, MissionMode } from '../types/lab';
import { resolveMissionAccess } from '../engine/adminAccess';
import {
  formatLabDuration,
  getDisciplineLabel,
  getLevelLabel,
} from '../i18n/translations';
import { useI18n } from '../i18n/I18nContext';
import { SIMULATION_THUMBNAILS } from '../utils/thumbnails';
import { renderCatalogTitle } from '../utils/catalogFormat';
import { labAudio } from '../utils/audio';

interface SimulationDetailModalProps {
  mission: MissionDefinition | null;
  adminUnlockedView: boolean;
  onClose: () => void;
  onStartSimulation: (mission: MissionDefinition, mode: MissionMode) => void;
}

export function SimulationDetailModal({
  mission,
  adminUnlockedView,
  onClose,
  onStartSimulation,
}: SimulationDetailModalProps) {
  const { lang, t, loc } = useI18n();
  const [selectedMode, setSelectedMode] = useState<MissionMode>('guided');
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setSelectedMode('guided');
    setImgFailed(false);
  }, [mission?.id]);

  useEffect(() => {
    if (!mission) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mission, onClose]);

  const thumb = mission ? SIMULATION_THUMBNAILS[mission.thumbnailKey] : null;
  const storyline = mission
    ? loc(mission.storyCase ?? mission.scientificBrief)
    : '';
  const access = mission
    ? resolveMissionAccess(mission, adminUnlockedView)
    : null;

  return (
    <AnimatePresence>
      {mission && thumb && (
        <motion.div
          key="sim-detail-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sim-detail-title"
          data-testid="simulation-detail-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/55 backdrop-blur-xs"
        >
          <motion.div
            key={mission.id}
            initial={{ opacity: 0, scale: 0.95, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="tactile-card w-full max-w-lg bg-[#FFFDF9] overflow-hidden shadow-2xl max-h-[92dvh] flex flex-col"
          >
            {/* Visual Thumbnail Header */}
            <div className="relative h-36 sm:h-40 w-full shrink-0 overflow-hidden bg-slate-100">
              {!imgFailed ? (
                <img
                  src={thumb.src}
                  alt={loc(mission.title)}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  className={`w-full h-full bg-gradient-to-br ${thumb.fallbackGradient} flex items-center justify-center`}
                >
                  <FlaskConical
                    className="w-10 h-10 text-sky-600/70"
                    aria-hidden="true"
                  />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/20 to-transparent" />

              <button
                type="button"
                data-testid="close-sim-detail-btn"
                onClick={() => {
                  labAudio.playClick();
                  onClose();
                }}
                aria-label={t('simModal.closeAria')}
                className="absolute top-3 end-3 w-9 h-9 rounded-xl bg-white/90 hover:bg-white text-slate-800 border border-slate-200 flex items-center justify-center shadow-sm transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>

              <div className="absolute bottom-3 start-4 end-4 text-white">
                <div className="flex items-center gap-2 text-xs font-semibold text-white/90">
                  <span>{getDisciplineLabel(mission.discipline, lang)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{getLevelLabel(mission.level, lang)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    <span>{formatLabDuration(mission.estimatedMinutes, lang)}</span>
                  </span>
                </div>
                <h2
                  id="sim-detail-title"
                  dir={lang === 'ar' ? 'rtl' : 'ltr'}
                  className="text-lg sm:text-xl font-extrabold leading-snug mt-0.5 line-clamp-1"
                >
                  {renderCatalogTitle(loc(mission.title), lang === 'ar')}
                </h2>
              </div>
            </div>

            {/* Compact Body */}
            <div className="p-5 space-y-4 overflow-y-auto">
              {/* Storyline (2 lines max) */}
              <div>
                <div className="text-xs font-extrabold text-slate-500 mb-1">
                  {t('simModal.storylineLabel')}
                </div>
                <p className="text-sm text-slate-700 leading-relaxed line-clamp-2">
                  {storyline}
                </p>
              </div>

              {/* Learning Objectives (3 short bullets) */}
              {mission.learningObjectives.length > 0 && (
                <div>
                  <div className="text-xs font-extrabold text-slate-500 mb-1.5">
                    {t('simModal.objectivesLabel')}
                  </div>
                  <ul className="space-y-1.5">
                    {mission.learningObjectives.slice(0, 3).map((obj, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-xs sm:text-sm text-slate-800"
                      >
                        <CheckCircle2
                          className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{loc(obj)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Techniques tags */}
              {mission.techniques.length > 0 && (
                <div>
                  <div className="text-xs font-extrabold text-slate-500 mb-1.5">
                    {t('simModal.techniquesLabel')}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {mission.techniques.map((tech, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold"
                      >
                        {loc(tech)}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Mode Selector (for playable simulations or Admin Unlocked view) */}
              {access?.canLaunch ? (
                <div className="space-y-3">
                  {access.unlockedByAdmin && (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 flex items-center gap-2 text-xs font-bold text-emerald-900">
                      <ShieldCheck
                        className="w-4 h-4 text-emerald-600 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{t('admin.unlockedNote')}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-600">
                      {t('simModal.modeLabel')}
                    </span>
                    <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200">
                      <button
                        type="button"
                        onClick={() => {
                          labAudio.playClick();
                          setSelectedMode('guided');
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                          selectedMode === 'guided'
                            ? 'bg-white text-sky-700 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {t('exam.guidedMode')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          labAudio.playClick();
                          setSelectedMode('exam');
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1 whitespace-nowrap ${
                          selectedMode === 'exam'
                            ? 'bg-violet-600 text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <ClipboardCheck className="w-3 h-3" aria-hidden="true" />
                        <span>{t('exam.examMode')}</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : access?.isComingSoonPreview ? (
                <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 flex items-start gap-2.5 text-xs text-sky-900">
                  <Sparkles
                    className="w-4 h-4 text-sky-600 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{t('simModal.comingSoonNote')}</span>
                </div>
              ) : (
                <div className="rounded-xl bg-violet-50 border border-violet-200 p-3 flex items-start gap-2.5 text-xs text-violet-900">
                  <Sparkles
                    className="w-4 h-4 text-violet-600 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{t('simModal.proLockedNote')}</span>
                </div>
              )}

              {/* Primary Action */}
              <div className="pt-1 flex items-center justify-end gap-2">
                {access?.canLaunch ? (
                  <button
                    type="button"
                    data-testid="modal-start-sim-btn"
                    onClick={() => {
                      labAudio.playClick();
                      onClose();
                      onStartSimulation(mission, selectedMode);
                    }}
                    className={`tactile-btn w-full py-3 px-5 rounded-xl font-extrabold text-sm sm:text-base inline-flex items-center justify-center gap-2 whitespace-nowrap ${
                      selectedMode === 'exam'
                        ? 'bg-violet-600 border-violet-700 text-white hover:bg-violet-700'
                        : 'bg-sky-500 border-sky-600 text-white hover:bg-sky-600'
                    }`}
                  >
                    <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    <span>{t('simModal.startSimulationBtn')}</span>
                  </button>
                ) : access?.isComingSoonPreview ? (
                  <button
                    type="button"
                    onClick={() => {
                      labAudio.playClick();
                      onClose();
                    }}
                    className="tactile-btn w-full py-2.5 px-5 rounded-xl bg-sky-500 border-sky-600 text-white hover:bg-sky-600 font-bold text-sm inline-flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>{t('proModal.closeBtn')}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      labAudio.playClick();
                      onClose();
                    }}
                    className="tactile-btn w-full py-2.5 px-5 rounded-xl bg-violet-600 border-violet-700 text-white hover:bg-violet-700 font-bold text-sm inline-flex items-center justify-center gap-1.5"
                  >
                    <Lock className="w-4 h-4" aria-hidden="true" />
                    <span>{t('proModal.closeBtn')}</span>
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

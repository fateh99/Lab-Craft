import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Hammer,
  Sparkles,
  X,
} from 'lucide-react';
import { MissionDefinition } from '../types/lab';
import { useI18n } from '../i18n/I18nContext';
import { SIMULATION_THUMBNAILS } from '../utils/thumbnails';
import { labAudio } from '../utils/audio';

interface ComingSoonPreviewModalProps {
  mission: MissionDefinition | null;
  onClose: () => void;
}

/**
 * Sleek bilingual "Coming Soon — In Development" preview modal shown whenever
 * a placeholder PRO simulation (e.g. ELISA, Mitosis Microscopy, ECG) is opened
 * in Admin Mode or preview, preventing accidental fallback to the Petri dish workbench.
 */
export function ComingSoonPreviewModal({
  mission,
  onClose,
}: ComingSoonPreviewModalProps) {
  const { lang, loc } = useI18n();
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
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
  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;

  return (
    <AnimatePresence>
      {mission && thumb && (
        <motion.div
          key="coming-soon-preview-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="coming-soon-preview-title"
          data-testid="coming-soon-preview-modal"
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
            {/* Header Thumbnail */}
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
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-slate-900/25 to-transparent" />

              <span className="absolute top-3 start-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-400/95 text-slate-950 text-[11px] font-extrabold shadow-xs">
                <Hammer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {lang === 'ar'
                    ? 'قريباً — قيد التطوير'
                    : 'Coming Soon — In Development'}
                </span>
              </span>

              <button
                type="button"
                data-testid="close-coming-soon-preview-btn"
                onClick={() => {
                  labAudio.playClick();
                  onClose();
                }}
                aria-label={lang === 'ar' ? 'إغلاق المعاينة' : 'Close preview'}
                className="absolute top-3 end-3 w-9 h-9 rounded-xl bg-white/90 hover:bg-white text-slate-800 border border-slate-200 flex items-center justify-center shadow-sm transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>

              <div className="absolute bottom-3 start-4 end-4 text-white">
                <h2
                  id="coming-soon-preview-title"
                  className="text-lg sm:text-xl font-extrabold leading-snug line-clamp-2"
                >
                  {loc(mission.title)}
                </h2>
              </div>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4 overflow-y-auto">
              <div className="rounded-2xl bg-sky-50 border border-sky-200 p-3.5 flex items-start gap-2.5">
                <Sparkles
                  className="w-4 h-4 text-sky-600 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="text-xs sm:text-sm font-extrabold text-sky-950">
                    {lang === 'ar'
                      ? 'قريباً — قيد التطوير'
                      : 'Coming Soon — In Development'}
                  </p>
                  <p className="text-xs text-sky-900/90 leading-relaxed">
                    {lang === 'ar'
                      ? 'هذه المحاكاة التفاعلية قيد البناء حالياً لتشمل الأدوات اليدوية الكاملة وتكامل LabPad ومنحنى التقييم. ستُفعّل فور اكتمال تطويرها.'
                      : 'This hands-on laboratory simulation is currently in active development with full tactile bench mechanics, LabPad integration, and scoring.'}
                  </p>
                </div>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">
                {loc(mission.scientificBrief)}
              </p>

              {mission.learningObjectives.length > 0 && (
                <div>
                  <div className="text-xs font-extrabold text-slate-500 mb-1.5">
                    {lang === 'ar'
                      ? 'الأهداف المخبرية المخططة'
                      : 'Planned Lab Objectives'}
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

              <button
                type="button"
                data-testid="coming-soon-back-btn"
                onClick={() => {
                  labAudio.playClick();
                  onClose();
                }}
                className="tactile-btn w-full py-2.5 px-5 rounded-xl bg-sky-500 border-sky-600 text-white hover:bg-sky-600 font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <BackIcon className="w-4 h-4" aria-hidden="true" />
                <span>
                  {lang === 'ar' ? 'العودة للمختبر' : 'Back to Lab'}
                </span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

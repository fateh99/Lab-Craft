import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Copy,
  Dna,
  FlaskConical,
  Gauge,
  Microscope,
  Play,
  ShieldCheck,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { InstrumentCategoryId } from '../data/instrumentsCatalog';
import {
  ResolvedInstrumentItem,
  resolveInstrumentAccess,
} from '../engine/instrumentsEngine';
import { useI18n } from '../i18n/I18nContext';
import { labAudio } from '../utils/audio';

export const INSTRUMENT_CATEGORY_THEME: Record<
  InstrumentCategoryId,
  {
    icon: typeof FlaskConical;
    iconBg: string;
    tagBg: string;
    tagText: string;
    pillActiveBg: string;
    headerGradient: string;
  }
> = {
  chemical_lab: {
    icon: FlaskConical,
    iconBg: 'bg-sky-500 border-sky-600 text-white',
    tagBg: 'bg-sky-50 border-sky-200',
    tagText: 'text-sky-800',
    pillActiveBg: 'bg-sky-500 border-sky-600 text-white',
    headerGradient: 'from-sky-50 via-[#FFFDF9] to-indigo-50/60',
  },
  physical_lab: {
    icon: Gauge,
    iconBg: 'bg-amber-500 border-amber-600 text-white',
    tagBg: 'bg-amber-50 border-amber-200',
    tagText: 'text-amber-900',
    pillActiveBg: 'bg-amber-500 border-amber-600 text-white',
    headerGradient: 'from-amber-50 via-[#FFFDF9] to-orange-50/60',
  },
  medical_lab: {
    icon: Dna,
    iconBg: 'bg-rose-500 border-rose-600 text-white',
    tagBg: 'bg-rose-50 border-rose-200',
    tagText: 'text-rose-800',
    pillActiveBg: 'bg-rose-500 border-rose-600 text-white',
    headerGradient: 'from-rose-50 via-[#FFFDF9] to-pink-50/60',
  },
  microbiology_lab: {
    icon: Microscope,
    iconBg: 'bg-emerald-500 border-emerald-600 text-white',
    tagBg: 'bg-emerald-50 border-emerald-200',
    tagText: 'text-emerald-800',
    pillActiveBg: 'bg-emerald-500 border-emerald-600 text-white',
    headerGradient: 'from-emerald-50 via-[#FFFDF9] to-teal-50/60',
  },
};

interface InstrumentPreviewModalProps {
  instrument: ResolvedInstrumentItem | null;
  adminUnlockedView: boolean;
  openedFromDeepLink?: boolean;
  onClose: () => void;
  onLaunchSimulator?: (missionId: string) => void;
}

export function InstrumentPreviewModal({
  instrument,
  adminUnlockedView,
  openedFromDeepLink = false,
  onClose,
  onLaunchSimulator,
}: InstrumentPreviewModalProps) {
  const { lang, t } = useI18n();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [instrument?.id]);

  useEffect(() => {
    if (!instrument) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [instrument, onClose]);

  const handleCopyId = async (id: string) => {
    labAudio.playClick();
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be restricted in sandboxed frames
    }
  };

  const theme = instrument
    ? INSTRUMENT_CATEGORY_THEME[instrument.category_id]
    : null;
  const access = instrument
    ? resolveInstrumentAccess(instrument, adminUnlockedView)
    : null;

  return (
    <AnimatePresence>
      {instrument && theme && access && (
        <motion.div
          key="instrument-preview-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="instrument-preview-title"
          data-testid="instrument-preview-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/55 backdrop-blur-md"
        >
          <motion.div
            key={`${instrument.category_id}:${instrument.id}`}
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="tactile-card w-full max-w-lg rounded-2xl bg-[#FFFDF9] border-2 border-slate-200 border-b-4 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col"
          >
            {/* Header */}
            <div
              className={`px-5 pt-5 pb-4 border-b border-slate-200 bg-gradient-to-br ${theme.headerGradient} flex items-start justify-between gap-3`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-11 h-11 rounded-xl border-2 border-b-4 flex items-center justify-center shrink-0 ${theme.iconBg}`}
                >
                  <theme.icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-lg border text-[11px] font-extrabold ${theme.tagBg} ${theme.tagText}`}
                    >
                      {lang === 'ar'
                        ? instrument.category_name_ar
                        : instrument.category_name_en}
                    </span>
                    {openedFromDeepLink && (
                      <span
                        data-testid="instrument-deeplink-badge"
                        className="inline-flex items-center px-2 py-0.5 rounded-lg bg-sky-600 text-white text-[10px] font-bold"
                      >
                        {t('instrumentsCatalog.deepLinkBanner')}
                      </span>
                    )}
                  </div>
                  <h2
                    id="instrument-preview-title"
                    className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug"
                  >
                    {lang === 'ar' ? instrument.name_ar : instrument.name_en}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                data-testid="instrument-modal-close-btn"
                onClick={() => {
                  labAudio.playClick();
                  onClose();
                }}
                aria-label={t('instrumentsCatalog.closeModalAria')}
                className="w-8 h-8 rounded-xl bg-white/90 hover:bg-white text-slate-600 border border-slate-200 flex items-center justify-center shrink-0 transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4 overflow-y-auto">
              {/* Bilingual Names Block */}
              <div className="grid grid-cols-1 gap-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5">
                <div>
                  <div className="text-[11px] font-extrabold text-slate-500">
                    {t('instrumentsCatalog.modalArabicNameLabel')}
                  </div>
                  <p
                    dir="rtl"
                    className="text-sm font-bold text-slate-900 mt-0.5 leading-relaxed font-display-ar"
                  >
                    {instrument.name_ar}
                  </p>
                </div>
                <div className="border-t border-slate-200/80 pt-2">
                  <div className="text-[11px] font-extrabold text-slate-500">
                    {t('instrumentsCatalog.modalEnglishNameLabel')}
                  </div>
                  <p
                    dir="ltr"
                    className="text-sm font-bold text-slate-800 mt-0.5 leading-relaxed font-display-en"
                  >
                    {instrument.name_en}
                  </p>
                </div>
              </div>

              {/* Technical Function */}
              <div>
                <div className="text-xs font-extrabold text-slate-500 mb-1">
                  {t('instrumentsCatalog.modalFunctionLabel')}
                </div>
                <p
                  dir="ltr"
                  className="text-sm text-slate-700 leading-relaxed bg-white rounded-xl border border-slate-200 px-3.5 py-2.5"
                >
                  {instrument.short_function}
                </p>
              </div>

              {/* Exact Sync ID */}
              <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-100/90 border border-slate-200 px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="text-[11px] font-extrabold text-slate-500">
                    {t('instrumentsCatalog.modalIdLabel')}
                  </div>
                  <code
                    dir="ltr"
                    data-testid="instrument-modal-exact-id"
                    className="block text-xs sm:text-sm font-lab-mono font-extrabold text-slate-900 truncate mt-0.5"
                  >
                    {instrument.id}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyId(instrument.id)}
                  className="tactile-btn px-2.5 py-1.5 rounded-lg bg-white border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                >
                  {copied ? (
                    <>
                      <Check
                        className="w-3.5 h-3.5 text-emerald-600"
                        aria-hidden="true"
                      />
                      <span className="text-emerald-700">
                        {t('instrumentsCatalog.copiedIdBtn')}
                      </span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('instrumentsCatalog.copyIdBtn')}</span>
                    </>
                  )}
                </button>
              </div>

              {/* SOP Status Banner */}
              {access.unlockedByAdmin ? (
                <div className="rounded-xl bg-emerald-50 border-2 border-emerald-200 p-3.5 space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
                    <ShieldCheck
                      className="w-4 h-4 text-emerald-600 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{t('instrumentsCatalog.statusAdminPreview')}</span>
                  </div>
                  <p className="text-xs text-emerald-900/90 leading-relaxed">
                    {t('instrumentsCatalog.adminUnlockedModalNote')}
                  </p>
                </div>
              ) : access.status === 'coming_soon' ? (
                <div className="rounded-xl bg-violet-50 border-2 border-violet-200 p-3.5 space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-violet-800">
                    <Wrench
                      className="w-4 h-4 text-violet-600 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{t('instrumentsCatalog.sopInDevBadge')}</span>
                  </div>
                  <p className="text-xs text-violet-900/90 leading-relaxed">
                    {t('instrumentsCatalog.sopInDevNote')}
                  </p>
                </div>
              ) : (
                <div className="rounded-xl bg-emerald-50 border-2 border-emerald-200 p-3 flex items-center gap-2 text-xs font-bold text-emerald-900">
                  <Sparkles
                    className="w-4 h-4 text-emerald-600 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{t('instrumentsCatalog.statusPlayable')}</span>
                </div>
              )}

              {/* Footer Actions */}
              <div className="pt-1 flex items-center gap-2">
                {access.canLaunchSimulator &&
                  instrument.linkedMissionId &&
                  onLaunchSimulator && (
                    <button
                      type="button"
                      data-testid="instrument-modal-launch-btn"
                      onClick={() => {
                        labAudio.playClick();
                        onClose();
                        onLaunchSimulator(instrument.linkedMissionId!);
                      }}
                      className="tactile-btn flex-1 py-2.5 px-4 rounded-xl bg-sky-500 border-sky-600 text-white hover:bg-sky-600 font-extrabold text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      <Play
                        className="w-4 h-4 fill-current"
                        aria-hidden="true"
                      />
                      <span>{t('instrumentsCatalog.launchSimBtn')}</span>
                    </button>
                  )}

                <button
                  type="button"
                  onClick={() => {
                    labAudio.playClick();
                    onClose();
                  }}
                  className={`tactile-btn py-2.5 px-4 rounded-xl font-extrabold text-sm inline-flex items-center justify-center whitespace-nowrap ${
                    access.canLaunchSimulator &&
                    instrument.linkedMissionId &&
                    onLaunchSimulator
                      ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                      : 'w-full bg-slate-900 border-slate-950 text-white hover:bg-slate-800'
                  }`}
                >
                  {t('instrumentsCatalog.closeModalBtn')}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

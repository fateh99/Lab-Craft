import { X } from 'lucide-react';
import { MEDIA_CATALOG } from '../data/missions';
import { useI18n } from '../i18n/I18nContext';
import { labAudio } from '../utils/audio';

interface MediaReferenceModalProps {
  open: boolean;
  onClose: () => void;
}

export function MediaReferenceModal({
  open,
  onClose,
}: MediaReferenceModalProps) {
  const { t, loc } = useI18n();

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="media-guide-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="tactile-card w-full max-w-3xl max-h-[86vh] overflow-y-auto p-6 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h2
              id="media-guide-title"
              className="text-xl sm:text-2xl font-extrabold text-slate-900"
            >
              {t('mediaGuide.title')}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {t('mediaGuide.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              labAudio.playClick();
              onClose();
            }}
            aria-label={t('mediaGuide.close')}
            className="tactile-btn w-10 h-10 rounded-xl bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="divide-y divide-slate-200 mt-2">
          {MEDIA_CATALOG.map((medium) => (
            <div
              key={medium.id}
              className="py-5 flex flex-col sm:flex-row gap-4 sm:gap-6"
            >
              <div className="flex items-center sm:items-start gap-3 shrink-0">
                <div
                  className="w-14 h-14 rounded-full border-4 shadow-inner shrink-0 flex items-center justify-center font-lab-mono text-xs font-bold text-slate-900/80"
                  style={{
                    backgroundColor: medium.agarColor,
                    borderColor: medium.agarRimColor,
                  }}
                >
                  {medium.code}
                </div>
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <h3 className="text-base font-bold text-slate-900">
                    {loc(medium.name)}
                  </h3>
                  <span className="text-xs font-medium text-slate-500">
                    · {loc(medium.category)}
                  </span>
                </div>
                <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">
                  {loc(medium.description)}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3 pt-3 border-t border-slate-100 text-xs">
                  <div>
                    <div className="font-bold text-slate-500">
                      {t('mediaGuide.selectiveAgent')}
                    </div>
                    <div className="text-slate-800 mt-0.5 leading-relaxed">
                      {loc(medium.selectiveAgent)}
                    </div>
                  </div>
                  <div>
                    <div className="font-bold text-slate-500">
                      {t('mediaGuide.differentialIndicator')}
                    </div>
                    <div className="text-slate-800 mt-0.5 leading-relaxed">
                      {loc(medium.differentialIndicator)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="pt-5 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={() => {
              labAudio.playClick();
              onClose();
            }}
            className="tactile-btn px-5 py-2.5 rounded-xl bg-sky-500 border-sky-600 text-white font-bold text-sm hover:bg-sky-600 whitespace-nowrap"
          >
            {t('mediaGuide.close')}
          </button>
        </div>
      </div>
    </div>
  );
}

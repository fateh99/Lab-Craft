import React, { useState } from 'react';
import { Eye, Maximize2, X } from 'lucide-react';
import {
  MitosisMicrographRef,
  MitosisSpecimenId,
  getMitosisPhaseInfo,
  getMitosisSpecimen,
} from '../../data/mitosisSpecimens';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';

interface MitosisMicrographGalleryProps {
  specimenId: MitosisSpecimenId;
  activeLightbox: MitosisMicrographRef | null;
  onOpenLightbox: (ref: MitosisMicrographRef) => void;
  onCloseLightbox: () => void;
}

/**
 * Displays real Wikimedia Commons CC/Public-Domain optical microscopy photographs
 * of Prophase, Metaphase, Anaphase, and Telophase matching the chosen specimen,
 * with tap-to-zoom lightbox viewing and a resilient offline/error fallback card.
 */
export function MitosisMicrographGallery({
  specimenId,
  activeLightbox,
  onOpenLightbox,
  onCloseLightbox,
}: MitosisMicrographGalleryProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const spec = getMitosisSpecimen(specimenId);
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});

  const markFailed = (id: string) => {
    setFailedIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  return (
    <div
      data-testid="mitosis-real-micrographs-gallery"
      className="mt-4 pt-4 border-t border-slate-200/90 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Eye className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
          <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
            {isAr
              ? 'صور مجهرية حقيقية للأطوار (Real Optical Microscopy Reference)'
              : 'Real Optical Microscopy Reference'}
          </h3>
        </div>
        <span className="text-[10px] font-bold text-slate-500">
          {isAr ? 'اضغط للتكبير' : 'Tap to zoom'}
        </span>
      </div>

      {/* Horizontal Scrollable / 4-Column Responsive Gallery */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {spec.micrographs.map((ref) => {
          const phaseInfo = getMitosisPhaseInfo(ref.phase);
          const hasFailed = Boolean(failedIds[ref.id]);
          return (
            <button
              key={ref.id}
              type="button"
              data-testid={`mitosis-micrograph-card-${ref.phase}`}
              onClick={() => {
                labAudio.playClick();
                onOpenLightbox(ref);
              }}
              className="group text-start rounded-2xl bg-white border-2 border-slate-200 hover:border-sky-400 overflow-hidden transition-all shadow-xs cursor-pointer flex flex-col"
            >
              <div className="relative w-full aspect-[4/3] bg-slate-900 overflow-hidden">
                {!hasFailed ? (
                  <img
                    src={ref.imageUrl}
                    alt={isAr ? ref.title.ar : ref.title.en}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={() => markFailed(ref.id)}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div
                    className="w-full h-full flex flex-col items-center justify-center p-2 text-center"
                    style={{ backgroundColor: spec.stainBgHex }}
                  >
                    <span
                      className="w-8 h-8 rounded-full text-white font-lab-mono font-extrabold text-xs flex items-center justify-center mb-1"
                      style={{ backgroundColor: phaseInfo.badgeHex }}
                    >
                      {phaseInfo.code}
                    </span>
                    <span className="text-[10px] font-extrabold text-slate-800 leading-tight">
                      {isAr ? phaseInfo.shortName.ar : phaseInfo.shortName.en}
                    </span>
                  </div>
                )}

                <span
                  className="absolute top-1.5 start-1.5 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold text-white shadow-xs"
                  style={{ backgroundColor: phaseInfo.badgeHex }}
                >
                  {isAr ? phaseInfo.shortName.ar : phaseInfo.shortName.en}
                </span>

                <span className="absolute bottom-1.5 end-1.5 w-6 h-6 rounded-lg bg-slate-950/70 text-white flex items-center justify-center opacity-85 group-hover:opacity-100">
                  <Maximize2 className="w-3 h-3" aria-hidden="true" />
                </span>
              </div>

              <div className="p-2 flex-1 flex flex-col justify-between gap-1">
                <p className="text-[10.5px] font-bold text-slate-700 leading-snug line-clamp-2">
                  {isAr ? ref.caption.ar : ref.caption.en}
                </p>
                <span className="text-[9px] font-lab-mono text-slate-400 truncate">
                  {ref.license}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Tap-to-Zoom Lightbox Modal */}
      {activeLightbox && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="mitosis-micrograph-lightbox"
          onClick={onCloseLightbox}
          className="fixed inset-0 z-[70] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-3xl bg-[#FFFDF9] border-2 border-slate-200 overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-3 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-sm font-extrabold text-slate-900 truncate">
                  {isAr ? activeLightbox.title.ar : activeLightbox.title.en}
                </h4>
                <p className="text-[11px] font-medium text-slate-500 truncate">
                  {activeLightbox.credit} · {activeLightbox.license}
                </p>
              </div>
              <button
                type="button"
                data-testid="mitosis-lightbox-close"
                onClick={() => {
                  labAudio.playClick();
                  onCloseLightbox();
                }}
                aria-label={isAr ? 'إغلاق التكبير' : 'Close zoom view'}
                className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-slate-950 flex items-center justify-center max-h-[58dvh] overflow-hidden">
              {!failedIds[activeLightbox.id] ? (
                <img
                  src={activeLightbox.imageUrl}
                  alt={isAr ? activeLightbox.title.ar : activeLightbox.title.en}
                  referrerPolicy="no-referrer"
                  onError={() => markFailed(activeLightbox.id)}
                  className="max-h-[58dvh] w-auto max-w-full object-contain"
                />
              ) : (
                <div className="p-8 text-center text-white space-y-2">
                  <div className="text-sm font-extrabold">
                    {isAr ? activeLightbox.title.ar : activeLightbox.title.en}
                  </div>
                  <div className="text-xs text-slate-300">
                    {isAr
                      ? 'الصورة المرجعية الخارجية غير متاحة حالياً دون اتصال.'
                      : 'External reference micrograph currently unavailable offline.'}
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 text-xs sm:text-sm font-semibold text-slate-700 leading-relaxed">
              {isAr ? activeLightbox.caption.ar : activeLightbox.caption.en}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

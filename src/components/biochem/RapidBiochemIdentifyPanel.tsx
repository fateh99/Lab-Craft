import React from 'react';
import { CheckCircle2, ClipboardCheck, Microscope } from 'lucide-react';
import {
  BIOCHEM_ISOLATE_LIST,
  BiochemIsolateId,
  BiochemOutcome,
  RapidBiochemState,
  areAllThreeTestsRecorded,
} from '../../engine/rapidBiochemEngine';
import { useI18n } from '../../i18n/I18nContext';

export interface RapidBiochemIdentifyPanelProps {
  state: RapidBiochemState;
  onSelectIsolate: (id: BiochemIsolateId) => void;
  onSubmit: () => void;
}

function outcomeBadge(outcome: BiochemOutcome | null, isAr: boolean) {
  if (outcome === 'positive') {
    return {
      text: isAr ? 'إيجابي (+)' : 'Positive (+)',
      cls: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    };
  }
  if (outcome === 'negative') {
    return {
      text: isAr ? 'سلبي (−)' : 'Negative (−)',
      cls: 'text-slate-700 bg-slate-100 border-slate-200',
    };
  }
  return {
    text: isAr ? 'غير مسجّل' : 'Not Recorded',
    cls: 'text-amber-700 bg-amber-50 border-amber-200',
  };
}

/**
 * Step 4 — Final Organism Identification panel.
 * Summarizes the user's 3 recorded rapid test outcomes and lets them choose
 * between S. aureus, S. pyogenes, and P. aeruginosa to submit their final ID.
 */
export function RapidBiochemIdentifyPanel({
  state,
  onSelectIsolate,
  onSubmit,
}: RapidBiochemIdentifyPanelProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const allRecorded = areAllThreeTestsRecorded(state);
  const canSubmit = allRecorded && state.selectedIsolateId !== null;

  const catBadge = outcomeBadge(state.recordedCatalase, isAr);
  const oxiBadge = outcomeBadge(state.recordedOxidase, isAr);
  const coagBadge = outcomeBadge(state.recordedCoagulase, isAr);

  return (
    <div
      data-tour="biochem-stage"
      className="flex-1 min-h-0 flex flex-col justify-between gap-2.5 sm:gap-3"
    >
      {/* Recorded Biochemical Profile Summary */}
      <div className="shrink-0 rounded-2xl border border-slate-200 bg-slate-50/90 p-2.5 sm:p-3">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-slate-900">
            <Microscope className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
            <span>
              {isAr
                ? 'ملخّص نتائج الاختبارات الثلاثة المسجّلة'
                : 'Your Recorded Rapid Biochemical Profile'}
            </span>
          </div>
          {!allRecorded && (
            <span className="text-[11px] font-bold text-amber-700">
              {isAr ? 'أكمل الاختبارات الثلاثة أولاً' : 'Complete all 3 tests first'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[
            {
              key: 'cat',
              short: isAr ? '1. الكاتالاز' : '1. Catalase',
              detail: ' (3% H₂O₂)',
              badge: catBadge,
            },
            {
              key: 'oxi',
              short: isAr ? '2. الأوكسيداز' : '2. Oxidase',
              detail: ' (TMPD)',
              badge: oxiBadge,
            },
            {
              key: 'coag',
              short: isAr ? '3. الكوأغيولاز' : '3. Coagulase',
              detail: isAr ? ' (بلازما)' : ' (Plasma)',
              badge: coagBadge,
            },
          ].map((row) => (
            <div
              key={row.key}
              className="rounded-xl bg-white border border-slate-200 px-2 sm:px-2.5 py-2 text-center"
            >
              <div className="text-[10px] sm:text-[11px] font-bold text-slate-500 truncate">
                <span>{row.short}</span>
                <span className="hidden sm:inline">{row.detail}</span>
              </div>
              <div
                className={`mt-1 inline-block px-2 py-0.5 rounded-lg border text-[11px] sm:text-xs font-extrabold ${row.badge.cls}`}
              >
                {row.badge.text}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Candidate Organism Selection Cards */}
      <div className="flex-1 min-h-0 flex flex-col justify-center gap-2">
        <h3 className="text-xs sm:text-sm font-extrabold text-slate-700 px-0.5">
          {isAr
            ? 'اختر التشخيص النهائي للعزلة المجهولة بناءً على المصفوفة:'
            : 'Select the final organism identity matching your recorded results:'}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
          {BIOCHEM_ISOLATE_LIST.map((candidate) => {
            const selected = state.selectedIsolateId === candidate.id;
            return (
              <button
                key={candidate.id}
                type="button"
                data-testid={`biochem-identify-card-${candidate.id}`}
                onClick={() => onSelectIsolate(candidate.id)}
                className={`tactile-btn text-start rounded-2xl p-3 sm:p-3.5 flex flex-col justify-between gap-2 cursor-pointer ${
                  selected
                    ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-200'
                    : 'bg-white border-slate-200 hover:border-sky-300 hover:bg-slate-50/70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-4 h-4 rounded-full border shrink-0"
                      style={{
                        backgroundColor: candidate.colonyFill,
                        borderColor: candidate.colonyStroke,
                      }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-extrabold italic text-slate-900 leading-tight truncate">
                        {candidate.scientificName}
                      </div>
                      <div className="text-[11px] font-bold text-slate-500 truncate">
                        {isAr ? candidate.arabicName : candidate.gramHint.en}
                      </div>
                    </div>
                  </div>
                  {selected && (
                    <CheckCircle2 className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
                  )}
                </div>

                <p className="text-[11px] font-semibold text-slate-600 leading-snug line-clamp-2">
                  {candidate.gramHint[lang]}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Submit Final Identification CTA */}
      <div
        data-tour="biochem-tools"
        className="shrink-0 flex items-center justify-end bg-white border border-slate-200 rounded-2xl p-2"
      >
        <button
          type="button"
          data-testid="biochem-submit-id-btn"
          disabled={!canSubmit}
          onClick={onSubmit}
          className={`tactile-btn w-full sm:w-auto h-11 px-6 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 ${
            canSubmit
              ? 'bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white cursor-pointer'
              : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
          }`}
        >
          <ClipboardCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {isAr
              ? 'اعتماد التشخيص النهائي وإصدار التقرير'
              : 'Submit Final Organism Identification'}
          </span>
        </button>
      </div>
    </div>
  );
}

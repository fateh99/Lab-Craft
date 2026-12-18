import React from 'react';
import {
  BIOCHEM_ISOLATE_LIST,
  BiochemOutcome,
  RapidBiochemState,
} from '../../engine/rapidBiochemEngine';
import { useI18n } from '../../i18n/I18nContext';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

export interface RapidBiochemLabPadModalProps {
  open: boolean;
  state: RapidBiochemState;
  onClose: () => void;
}

function formatOutcome(
  outcome: BiochemOutcome | null,
  isAr: boolean
): string {
  if (outcome === 'positive') return isAr ? 'إيجابي (+)' : 'Positive (+)';
  if (outcome === 'negative') return isAr ? 'سلبي (−)' : 'Negative (−)';
  return isAr ? 'لم يُسجَّل' : 'Pending';
}

export function RapidBiochemLabPadModal({
  open,
  state,
  onClose,
}: RapidBiochemLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const benchLogSlot = (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
      <div className="text-[11px] font-extrabold text-slate-600">
        {isAr ? 'حالة تسجيلك الحالية' : 'Your Current Bench Log'}
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-white border border-slate-200 p-2">
          <div className="text-[10px] font-bold text-slate-500">
            {isAr ? 'الكاتالاز' : 'Catalase'}
          </div>
          <div className="text-xs font-extrabold text-slate-900 mt-0.5">
            {formatOutcome(state.recordedCatalase, isAr)}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-2">
          <div className="text-[10px] font-bold text-slate-500">
            {isAr ? 'الأوكسيداز' : 'Oxidase'}
          </div>
          <div className="text-xs font-extrabold text-slate-900 mt-0.5">
            {formatOutcome(state.recordedOxidase, isAr)}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-2">
          <div className="text-[10px] font-bold text-slate-500">
            {isAr ? 'الكوأغيولاز' : 'Coagulase'}
          </div>
          <div className="text-xs font-extrabold text-slate-900 mt-0.5">
            {formatOutcome(state.recordedCoagulase, isAr)}
          </div>
        </div>
      </div>
    </div>
  );

  const matrixSlot = (
    <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
      <div className="px-3.5 py-2 bg-slate-100 border-b border-slate-200 text-xs font-extrabold text-slate-800">
        {isAr ? 'جدول التشخيص المخبري' : 'Phenotypic Identification Matrix'}
      </div>
      <table className="w-full text-xs">
        <thead className="bg-slate-50 text-slate-600 font-extrabold border-b border-slate-200">
          <tr>
            <th className="py-2 px-3 text-start">{isAr ? 'الكائن الدقيق' : 'Organism'}</th>
            <th className="py-2 px-2 text-center">{isAr ? 'كاتالاز' : 'Catalase'}</th>
            <th className="py-2 px-2 text-center">{isAr ? 'أوكسيداز' : 'Oxidase'}</th>
            <th className="py-2 px-2 text-center">{isAr ? 'كوأغيولاز' : 'Coagulase'}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 font-bold">
          {BIOCHEM_ISOLATE_LIST.map((iso) => (
            <tr key={iso.id}>
              <td className="py-2 px-3">
                <div dir="ltr" className="font-extrabold italic text-slate-900">
                  {iso.scientificName}
                </div>
                <div className="text-[11px] font-semibold text-slate-500">
                  {isAr ? iso.arabicName : iso.gramHint.en}
                </div>
              </td>
              <td className="py-2 px-2 text-center">
                <span
                  dir="ltr"
                  className={`font-lab-mono font-extrabold ${
                    iso.catalase === 'positive' ? 'text-emerald-700' : 'text-slate-500'
                  }`}
                >
                  {iso.catalase === 'positive' ? '(+)' : '(−)'}
                </span>
              </td>
              <td className="py-2 px-2 text-center">
                <span
                  dir="ltr"
                  className={`font-lab-mono font-extrabold ${
                    iso.oxidase === 'positive' ? 'text-indigo-700' : 'text-slate-500'
                  }`}
                >
                  {iso.oxidase === 'positive' ? '(+)' : '(−)'}
                </span>
              </td>
              <td className="py-2 px-2 text-center">
                <span
                  dir="ltr"
                  className={`font-lab-mono font-extrabold ${
                    iso.coagulase === 'positive' ? 'text-sky-700' : 'text-slate-500'
                  }`}
                >
                  {iso.coagulase === 'positive' ? '(+)' : '(−)'}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <UnifiedLabPadModal
      open={open}
      labId="rapid-biochem-id"
      onClose={onClose}
      testId="biochem-labpad-modal"
      extraMissionsSlot={benchLogSlot}
      extraTheorySlot={matrixSlot}
    />
  );
}

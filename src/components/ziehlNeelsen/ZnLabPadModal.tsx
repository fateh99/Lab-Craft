import React from 'react';
import { Language } from '../../types/lab';
import {
  ZN_SPECIMENS,
  ZN_WHO_GRADES,
  ZnState,
  isZnScene1Complete,
  isZnScene2Complete,
} from '../../engine/ziehlNeelsenEngine';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

interface ZnLabPadModalProps {
  open: boolean;
  lang: Language;
  state: ZnState;
  onClose: () => void;
}

export const ZnLabPadModal: React.FC<ZnLabPadModalProps> = ({
  open,
  lang,
  state,
  onClose,
}) => {
  const isAr = lang === 'ar';
  const specimen = ZN_SPECIMENS[state.specimenId];

  const completedStepIds: string[] = [];
  if (isZnScene1Complete(state)) {
    completedStepIds.push('heat-carbol-fuchsin');
  }
  if (isZnScene2Complete(state)) {
    completedStepIds.push('acid-alcohol-and-methylene');
  }
  if (state.oilApplied && state.slideMounted && state.submitted) {
    completedStepIds.push('oil-immersion-who-grade');
  }

  const extraMissionsSlot = (
    <div className="space-y-2 pt-1">
      <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-extrabold text-rose-900">
        {isAr
          ? `العينة النشطة: ${specimen.sampleCode} — كشف العصيات المقاومة للحمض`
          : `Active Sample: ${specimen.sampleCode} — Acid-Fast Bacilli Microscopy`}
      </div>
      {state.logs.slice(-5).map((entry) => (
        <div
          key={entry.id}
          className={`p-2 rounded-xl border text-xs font-medium ${
            entry.severity === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : entry.severity === 'warning'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-slate-50 border-slate-200 text-slate-700'
          }`}
        >
          <span className="font-extrabold me-1.5">
            {isAr ? `[المرحلة ${entry.scene}]` : `[Stage ${entry.scene}]`}
          </span>
          {entry.text[lang]}
        </div>
      ))}
    </div>
  );

  const extraTheorySlot = (
    <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
      <div className="px-3 py-2 bg-slate-100 border-b border-slate-200 font-extrabold text-slate-800 text-xs">
        {isAr
          ? 'مقياس منظمة الصحة العالمية (WHO / IUATLD) لتصنيف مسحة AFB'
          : 'Official WHO / IUATLD Acid-Fast Smear Grading Scale'}
      </div>
      <table className="w-full text-xs">
        <thead>
          <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
            <th className="py-2 px-3 text-start font-bold">{isAr ? 'الدرجة' : 'Grade'}</th>
            <th className="py-2 px-3 text-start font-bold">
              {isAr ? 'عدد العصيات (عدسة 100×)' : 'AFB Count (100× Oil)'}
            </th>
            <th className="py-2 px-3 text-start font-bold">{isAr ? 'النتيجة' : 'Result'}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {ZN_WHO_GRADES.map((g) => (
            <tr key={g.grade} className="hover:bg-slate-50/70">
              <td className="py-2 px-3 font-extrabold text-slate-900">{g.label[lang]}</td>
              <td className="py-2 px-3 font-semibold text-slate-700">{g.criterion[lang]}</td>
              <td className="py-2 px-3">
                <span
                  className={`inline-block px-2 py-0.5 rounded-md font-bold ${
                    g.afbResult === 'positive'
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-sky-100 text-sky-800'
                  }`}
                >
                  {g.afbResult === 'positive'
                    ? isAr
                      ? 'إيجابي AFB+'
                      : 'AFB Positive'
                    : isAr
                      ? 'سلبي AFB−'
                      : 'AFB Negative'}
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
      labId="ziehl-neelsen-afb"
      onClose={onClose}
      completedStepIds={completedStepIds}
      extraMissionsSlot={extraMissionsSlot}
      extraTheorySlot={extraTheorySlot}
      testId="zn-labpad-modal"
    />
  );
};

import React from 'react';
import {
  MITOSIS_PHASES,
  MitosisPhaseId,
  getMitosisSpecimen,
} from '../../data/mitosisSpecimens';
import {
  MitosisSlidePrepState,
  MitosisTagSummary,
  computeMitosisFocusSharpness,
} from '../../engine/mitosisEngine';
import { MicroscopeState } from '../../engine/microscopeEngine';
import { useI18n } from '../../i18n/I18nContext';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

interface MitosisLabPadModalProps {
  open: boolean;
  prep: MitosisSlidePrepState;
  microscopeState: MicroscopeState;
  tagSummary: MitosisTagSummary;
  onClose: () => void;
}

export function MitosisLabPadModal({
  open,
  prep,
  microscopeState,
  tagSummary,
  onClose,
}: MitosisLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const spec = getMitosisSpecimen(prep.specimenId);
  const sharpness = computeMitosisFocusSharpness(microscopeState);

  const completedStepIds: string[] = [];
  if (
    (spec.kind === 'plant'
      ? prep.cutZone === 'apical-meristem' && prep.hclApplied && prep.rinsed
      : prep.sectionMounted && prep.rinsed) &&
    prep.stainApplied &&
    prep.coverslipPlaced
  ) {
    completedStepIds.push('excise-and-stain');
  }
  if (microscopeState.powerOn && microscopeState.slideMounted && sharpness >= 75) {
    completedStepIds.push('focus-microscope');
  }
  if (tagSummary.phasesCoveredCount === 5) {
    completedStepIds.push('tag-phases-and-mi');
  }

  const extraMissionsSlot = (
    <div className="space-y-3 pt-1">
      <div className="p-3.5 rounded-2xl bg-white border border-slate-200 text-center space-y-1">
        <div className="text-xs font-bold text-slate-500">
          {isAr
            ? 'حساب المؤشر الانقسامي الحي من الخلايا الموسومة:'
            : 'Live Mitotic Index Calculation:'}
        </div>
        <div className="text-base sm:text-xl font-lab-mono font-extrabold text-sky-700 tabular-nums" dir="ltr">
          ({tagSummary.mitoticCount} / {Math.max(1, tagSummary.totalTagged)}) × 100 ={' '}
          {tagSummary.mitoticIndexPct}%
        </div>
        <div className="text-[11px] font-semibold text-slate-500">
          {isAr
            ? `العينة النشطة: ${spec.name.ar} · النطاق المرجعي: ${spec.expectedMitoticIndexRange[0]}% – ${spec.expectedMitoticIndexRange[1]}%`
            : `Specimen: ${spec.name.en} · Expected range: ${spec.expectedMitoticIndexRange[0]}% – ${spec.expectedMitoticIndexRange[1]}%`}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="py-2 px-3 text-start font-extrabold">
                {isAr ? 'الطور الخلوي' : 'Phase'}
              </th>
              <th className="py-2 px-3 text-center font-extrabold">
                {isAr ? 'الرمز' : 'Code'}
              </th>
              <th className="py-2 px-3 text-end font-extrabold">
                {isAr ? 'العدد الموسوم' : 'Tagged Count'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {MITOSIS_PHASES.map((p) => (
              <tr key={p.id}>
                <td className="py-2 px-3 font-bold text-slate-800">
                  {isAr ? p.name.ar : p.name.en}
                </td>
                <td className="py-2 px-3 text-center">
                  <span
                    className="inline-flex w-6 h-6 rounded-lg text-white font-lab-mono font-extrabold items-center justify-center"
                    style={{ backgroundColor: p.badgeHex }}
                  >
                    {p.code}
                  </span>
                </td>
                <td className="py-2 px-3 text-end font-lab-mono font-extrabold text-slate-900 tabular-nums">
                  {tagSummary.countsByPhase[p.id as MitosisPhaseId]}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const extraTheorySlot = (
    <div className="space-y-2.5">
      {MITOSIS_PHASES.map((phase) => (
        <div
          key={phase.id}
          className="p-3 rounded-2xl bg-white border border-slate-200 flex items-start gap-3"
        >
          <span
            className="w-7 h-7 rounded-xl text-white font-lab-mono font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5"
            style={{ backgroundColor: phase.badgeHex }}
          >
            {phase.code}
          </span>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-extrabold text-slate-900">
              {isAr ? phase.name.ar : phase.name.en}
            </div>
            <p className="text-xs font-medium text-slate-600 mt-0.5 leading-relaxed">
              {isAr ? phase.hallmark.ar : phase.hallmark.en}
            </p>
          </div>
        </div>
      ))}

      <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200 text-xs font-bold text-sky-950">
        <div className="font-extrabold mb-1">
          {isAr
            ? 'الفرق الجوهري بين الخلية النباتية والحيوانية في الانقسام:'
            : 'Key Plant vs. Animal Cytokinesis Distinction:'}
        </div>
        <p className="font-medium leading-relaxed whitespace-pre-line">
          {isAr
            ? '• الخلايا النباتية (البصل والفول): تمتلك جداراً خلوياً مستطيلاً وتنقسم بتكوين الصفيحة الخلوية (Cell Plate) في المنتصف.\n• الخلايا الحيوانية (أريمة الوايت فيش): مستديرة بدون جدار خلوي، وتُظهر المريكزات والخيوط النجمية وتنقسم عبر أخدود الانقسام (Cleavage Furrow).'
            : '• Plant Cells (Onion / Broad Bean): Rigid rectangular cell wall; divide via an equatorial Cell Plate.\n• Animal Cells (Whitefish Blastula): Rounded without cell walls; prominent Centrioles & Spindle Asters; divide via a Cleavage Furrow.'}
        </p>
      </div>
    </div>
  );

  return (
    <UnifiedLabPadModal
      open={open}
      labId="bio-mitosis-microscopy"
      onClose={onClose}
      completedStepIds={completedStepIds}
      extraMissionsSlot={extraMissionsSlot}
      extraTheorySlot={extraTheorySlot}
      testId="mitosis-labpad-modal"
    />
  );
}

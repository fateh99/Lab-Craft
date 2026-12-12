import React, { useState } from 'react';
import {
  BookOpen,
  Calculator,
  CheckCircle2,
  ClipboardList,
  Table2,
  X,
} from 'lucide-react';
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
import { labAudio } from '../../utils/audio';

interface MitosisLabPadModalProps {
  open: boolean;
  prep: MitosisSlidePrepState;
  microscopeState: MicroscopeState;
  tagSummary: MitosisTagSummary;
  onClose: () => void;
}

type LabPadTab = 'mission' | 'phases' | 'formula' | 'data';

/**
 * Bilingual LabPad modal synchronized with the live Mitosis Microscopy lab.
 * Strictly informational (zero step-skipping action buttons).
 */
export function MitosisLabPadModal({
  open,
  prep,
  microscopeState,
  tagSummary,
  onClose,
}: MitosisLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<LabPadTab>('mission');

  if (!open) return null;

  const spec = getMitosisSpecimen(prep.specimenId);
  const sharpness = computeMitosisFocusSharpness(microscopeState);

  const milestones =
    spec.kind === 'plant'
      ? [
          {
            done: prep.cutZone === 'apical-meristem',
            label: isAr
              ? 'عزل القمة النامية (1–2 مم) بالمشرط'
              : 'Slice Apical Meristem (1–2 mm) with Scalpel',
          },
          {
            done: prep.hclApplied && prep.rinsed,
            label: isAr
              ? 'التحلل بحمض 1M HCl (60°C) والشطف بالماء المقطّر'
              : '1M HCl (60°C) hydrolysis & distilled water rinse',
          },
          {
            done: prep.stainApplied,
            label: isAr
              ? `الصبغ بـ ${spec.stainName.ar}`
              : `Stain with ${spec.stainName.en}`,
          },
          {
            done: prep.coverslipPlaced && prep.squashQuality === 'optimal',
            label: isAr
              ? 'غطاء 45° والسحق بالإبهام (طبقة أحادية مثالية)'
              : '45° coverslip & Optimal Monolayer thumb squash',
          },
          {
            done: microscopeState.powerOn && microscopeState.slideMounted && sharpness >= 75,
            label: isAr
              ? 'تركيب الشريحة وضبط البؤرة على 40x في المجهر 3D'
              : 'Mount slide & achieve crisp 40x focus on 3D Microscope',
          },
          {
            done: tagSummary.phasesCoveredCount === 5,
            label: isAr
              ? `تحديد ووسم الأطوار الخمسة (${tagSummary.phasesCoveredCount}/5)`
              : `Tag all 5 cell cycle phases (${tagSummary.phasesCoveredCount}/5)`,
          },
        ]
      : [
          {
            done: prep.sectionMounted,
            label: isAr
              ? 'تثبيت مقطع أريمة سمك الوايت فيش على الشريحة'
              : 'Mount fixed Whitefish Blastula section on slide',
          },
          {
            done: prep.stainApplied && prep.rinsed,
            label: isAr
              ? 'الصبغ بصبغة H&E والشطف بالماء المقطّر'
              : 'Apply H&E stain & rinse with distilled water',
          },
          {
            done: prep.coverslipPlaced && prep.coverslipAngleOk,
            label: isAr
              ? 'إنزال غطاء الشريحة بزاوية 45° بدون فقاعات'
              : 'Lower 45° coverslip cleanly without air bubbles',
          },
          {
            done: microscopeState.powerOn && microscopeState.slideMounted && sharpness >= 75,
            label: isAr
              ? 'تركيب الشريحة وضبط البؤرة على 40x في المجهر 3D'
              : 'Mount slide & focus cleanly at 40x on 3D Microscope',
          },
          {
            done: tagSummary.phasesCoveredCount === 5,
            label: isAr
              ? `تحديد ووسم الأطوار الخمسة (${tagSummary.phasesCoveredCount}/5)`
              : `Tag all 5 cell cycle phases (${tagSummary.phasesCoveredCount}/5)`,
          },
        ];

  const tabs: Array<{ id: LabPadTab; label: string; icon: typeof ClipboardList }> = [
    { id: 'mission', label: isAr ? 'المهمة' : 'Mission', icon: ClipboardList },
    { id: 'phases', label: isAr ? 'الأطوار' : 'Phases', icon: BookOpen },
    { id: 'formula', label: isAr ? 'المؤشر' : 'Formula', icon: Calculator },
    { id: 'data', label: isAr ? 'البيانات' : 'Data', icon: Table2 },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="mitosis-labpad-modal"
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[86dvh] rounded-3xl bg-[#FFFDF9] border-2 border-slate-200 border-b-4 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-white">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
              {isAr ? 'LabPad — مرجع الانقسام المتساوي' : 'LabPad — Mitosis Lab Reference'}
            </h2>
            <p className="text-[11px] font-semibold text-slate-500 truncate">
              {isAr ? spec.name.ar : spec.name.en} · {spec.chromosomeCountLabel}
            </p>
          </div>
          <button
            type="button"
            data-testid="mitosis-labpad-close"
            onClick={() => {
              labAudio.playClick();
              onClose();
            }}
            aria-label={isAr ? 'إغلاق LabPad' : 'Close LabPad'}
            className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div
          role="tablist"
          className="px-4 pt-2.5 pb-2 border-b border-slate-200/80 flex items-center gap-1.5 overflow-x-auto bg-slate-50/70"
        >
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  labAudio.playClick();
                  setTab(item.id);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          {tab === 'mission' && (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-slate-600 leading-relaxed">
                {isAr ? spec.description.ar : spec.description.en}
              </p>
              <div className="space-y-1.5">
                {milestones.map((m, idx) => (
                  <div
                    key={idx}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2.5 ${
                      m.done
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${
                        m.done ? 'text-emerald-600' : 'text-slate-300'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{m.label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'phases' && (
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
                <p className="font-medium leading-relaxed">
                  {isAr
                    ? '• الخلايا النباتية (البصل والفول): تمتلك جداراً خلوياً مستطيلاً وتنقسم بتكوين الصفيحة الخلوية (Cell Plate) في المنتصف.\n• الخلايا الحيوانية (أريمة الوايت فيش): مستديرة بدون جدار خلوي، وتُظهر المريكزات والخيوط النجمية وتنقسم عبر أخدود الانقسام (Cleavage Furrow).'
                    : '• Plant Cells (Onion / Broad Bean): Rigid rectangular cell wall; divide via an equatorial Cell Plate.\n• Animal Cells (Whitefish Blastula): Rounded without cell walls; prominent Centrioles & Spindle Asters; divide via a Cleavage Furrow.'}
                </p>
              </div>
            </div>
          )}

          {tab === 'formula' && (
            <div className="space-y-3">
              <div
                dir="ltr"
                className="p-4 rounded-2xl bg-slate-900 text-white text-center font-lab-mono"
              >
                <div className="text-[11px] text-sky-300 uppercase tracking-wider font-bold mb-1">
                  Mitotic Index Formula
                </div>
                <div className="text-sm sm:text-base font-extrabold">
                  MI (%) = [ (P + M + A + T) / Total Cells ] × 100
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-slate-200 text-center space-y-1">
                <div className="text-xs font-bold text-slate-500">
                  {isAr ? 'حسابك المباشر من الخلايا الموسومة:' : 'Live Calculation from Your Tagged Cells:'}
                </div>
                <div className="text-lg sm:text-2xl font-lab-mono font-extrabold text-sky-700" dir="ltr">
                  ({tagSummary.mitoticCount} / {Math.max(1, tagSummary.totalTagged)}) × 100 ={' '}
                  {tagSummary.mitoticIndexPct}%
                </div>
                <div className="text-[11px] font-semibold text-slate-500">
                  {isAr
                    ? `النطاق المرجعي المتوقع لهذه العينة: ${spec.expectedMitoticIndexRange[0]}% – ${spec.expectedMitoticIndexRange[1]}%`
                    : `Expected reference range for this specimen: ${spec.expectedMitoticIndexRange[0]}% – ${spec.expectedMitoticIndexRange[1]}%`}
                </div>
              </div>
            </div>
          )}

          {tab === 'data' && (
            <div className="space-y-3">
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
                        <td className="py-2 px-3 text-end font-lab-mono font-extrabold text-slate-900">
                          {tagSummary.countsByPhase[p.id as MitosisPhaseId]}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-50 border-t border-slate-200 font-extrabold">
                    <tr>
                      <td colSpan={2} className="py-2 px-3 text-slate-800">
                        {isAr ? 'إجمالي الخلايا الموسومة / المؤشر الانقسامي' : 'Total Tagged / Mitotic Index'}
                      </td>
                      <td className="py-2 px-3 text-end font-lab-mono text-sky-700">
                        {tagSummary.totalTagged} ({tagSummary.mitoticIndexPct}%)
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

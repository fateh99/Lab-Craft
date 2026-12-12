import React, { useState } from 'react';
import { BookOpen, ClipboardList, FlaskConical, X } from 'lucide-react';
import {
  USP81_POTENCY_MAX_PCT,
  USP81_POTENCY_MIN_PCT,
  USP81_WELL_SPECS,
  Usp81State,
  getUsp81Profile,
} from '../../engine/usp81Engine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';

export interface Usp81LabPadModalProps {
  open: boolean;
  state: Usp81State;
  onClose: () => void;
}

type LabPadTab = 'mission' | 'theory' | 'batch';

/**
 * Purely informational 3-tab bilingual LabPad for USP <81> Agar Well Diffusion.
 * Covers official ATCC 12228 & ATCC 2601 monographs, Stock C = W/V, 1:2 serial dilution,
 * semi-log regression math, and live batch progress.
 */
export function Usp81LabPadModal({ open, state, onClose }: Usp81LabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<LabPadTab>('mission');

  if (!open) return null;

  const profile = getUsp81Profile(state.mode);
  const preparedDilutionsCount =
    (state.preparedStandards.S3 ? 1 : 0) +
    (state.preparedStandards.S2 ? 1 : 0) +
    (state.preparedStandards.S1 ? 1 : 0);

  const tabs: Array<{ id: LabPadTab; labelAr: string; labelEn: string; icon: React.ReactNode }> = [
    {
      id: 'mission',
      labelAr: 'المهمة (4 مراحل)',
      labelEn: '4-Stage Mission',
      icon: <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />,
    },
    {
      id: 'theory',
      labelAr: 'USP <81> و ATCC',
      labelEn: 'USP <81> & ATCC',
      icon: <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />,
    },
    {
      id: 'batch',
      labelAr: 'سجل الدُفعة',
      labelEn: 'Batch Log',
      icon: <ClipboardList className="w-3.5 h-3.5" aria-hidden="true" />,
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="usp81-labpad-modal"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
    >
      <div className="w-full max-w-2xl max-h-[88dvh] rounded-3xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden text-slate-900">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-slate-50">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
              {isAr
                ? 'دليل LabPad — المعايرة الميكروبيولوجية USP <81>'
                : 'LabPad — USP <81> Microbiological Assay'}
            </h2>
            <p className="text-xs font-semibold text-slate-500 truncate">
              {isAr
                ? `${profile.drugAr} · ${profile.atccStrain} · ${profile.batchCode}`
                : `${profile.drugEn} · ${profile.atccStrain} · Batch ${profile.batchCode}`}
            </p>
          </div>
          <button
            type="button"
            data-testid="usp81-labpad-close"
            onClick={() => {
              labAudio.playClick();
              onClose();
            }}
            aria-label={isAr ? 'إغلاق LabPad' : 'Close LabPad'}
            className="w-9 h-9 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Tab Bar */}
        <div className="shrink-0 px-5 pt-3 pb-2 bg-white border-b border-slate-100">
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100">
            {tabs.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`usp81-labpad-tab-${t.id}`}
                  onClick={() => {
                    labAudio.playClick();
                    setTab(t.id);
                  }}
                  className={`h-9 px-2 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    active
                      ? 'bg-white text-sky-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.icon}
                  <span className="truncate">{isAr ? t.labelAr : t.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4 text-xs sm:text-sm leading-relaxed">
          {tab === 'mission' && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5">
                <h3 className="font-extrabold text-slate-900">
                  {isAr ? 'الهدف الرقابي الدوائي' : 'Pharmaceutical QC Objective'}
                </h3>
                <p className="text-slate-700">
                  {isAr
                    ? `تحديد الفعالية البيولوجية لدُفعة ${profile.drugAr} (التركيز المصرح 20 µg/mL) وفق دستور الأدوية USP <81> ضد السلالة المرجعية ${profile.organismAr} (${profile.atccStrain}) بدءاً من الوزن التحليلي وسلسلة التخفيفات وحتى تحليل هالات التثبيط.`
                    : `Quantify the biological potency of ${profile.drugEn} batch ${profile.batchCode} (labeled 20 µg/mL) per USP <81> against ${profile.organismEn} (${profile.atccStrain}) from analytical weighing and serial dilution through inhibition zone potency analysis.`}
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="font-extrabold text-slate-900">
                  {isAr ? 'مراحل المعايرة الدستورية الأربع' : 'Four End-to-End Compendial Stages'}
                </h3>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-700 font-medium">
                  <li>
                    {isAr
                      ? 'الوزن التحليلي وتحضير المحلول الأم: تصفير قارب الوزن (TARE)، وزن 40.0 mg (±0.5 mg) من المعيار المرجعي (1000 µg/mg)، وإكماله إلى 100 mL بالممدّد الدستوري → 400 µg/mL.'
                      : 'Analytical Weighing & Stock Prep: Tare weighing boat, weigh 40.0 mg (±0.5 mg) of Reference Standard (1000 µg/mg), transfer to 100 mL volumetric flask, bring to mark & swirl → 400 µg/mL.'}
                  </li>
                  <li>
                    {isAr
                      ? 'سلسلة التخفيفات القياسية 1:2: تخفيف المحلول الأم 1:10 إلى S3 (40 µg/mL)، ثم 1:2 إلى S2 (20 µg/mL)، ثم 1:2 إلى S1 (10 µg/mL) مع تبديل الطرف العقيم في كل خطوة.'
                      : '1:2 Serial Dilution Series: Dilute Stock 1:10 into S3 (40 µg/mL), then 1:2 into S2 (20 µg/mL) and 1:2 into S1 (10 µg/mL), swapping sterile tips every transfer to prevent carryover.'}
                  </li>
                  <li>
                    {isAr
                      ? 'حفر الآبار والملء والحضن: حفر 4 آبار (Ø 8 مم) على وسط الآغار الملقح بسلالة ATCC، ملء 100 µL لكل بئر، ثم الحضن الدستوري.'
                      : 'Agar Well Diffusion & Incubation: Punch 4 Ø 8 mm wells on the ATCC-seeded plate, pipette 100 µL per well with fresh tips, and incubate at compendial temperature.'}
                  </li>
                  <li>
                    {isAr
                      ? 'المسطرة والمنحنى وقرار الفعالية: قياس أقطار الهالات (±1 مم)، حساب المنحنى نصف اللوغاريتمي، وإصدار حكم 90.0%–115.0% PASS أو OOS FAIL.'
                      : 'Millimeter Ruler & Potency Verdict: Measure all 4 halos (±1 mm), verify semi-log linearity (R² ≥ 0.99), calculate % Potency, and issue 90.0%–115.0% PASS or OOS FAIL.'}
                  </li>
                </ol>
              </div>
            </div>
          )}

          {tab === 'theory' && (
            <div className="space-y-3.5">
              {/* Official USP <81> ATCC Monographs Table */}
              <div className="rounded-2xl border border-slate-200 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-100 text-slate-700 font-extrabold">
                    <tr>
                      <th className="py-2 px-2.5 text-start">{isAr ? 'المضاد والسلالة' : 'Drug & ATCC Strain'}</th>
                      <th className="py-2 px-2.5 text-start">{isAr ? 'الوسط و pH' : 'Medium & pH'}</th>
                      <th className="py-2 px-2.5 text-start">{isAr ? 'الممدّد والحضن' : 'Diluent & Incubation'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-medium text-slate-700">
                    <tr>
                      <td className="py-2 px-2.5">
                        <div className="font-extrabold text-sky-800">Gentamicin</div>
                        <div className="text-[11px]">
                          <em>S. epidermidis</em> <span className="font-lab-mono font-bold">ATCC 12228</span>
                        </div>
                      </td>
                      <td className="py-2 px-2.5 font-lab-mono">
                        Medium No. 11 (pH 8.0)
                      </td>
                      <td className="py-2 px-2.5">
                        <div>Buffer No. 3 (pH 8.0)</div>
                        <div className="font-lab-mono text-[11px] text-slate-500">32–35 °C · 16–18 h</div>
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 px-2.5">
                        <div className="font-extrabold text-amber-800">Nystatin</div>
                        <div className="text-[11px]">
                          <em>S. cerevisiae</em> <span className="font-lab-mono font-bold">ATCC 2601</span>
                        </div>
                      </td>
                      <td className="py-2 px-2.5 font-lab-mono">
                        Medium No. 19 (pH 6.0)
                      </td>
                      <td className="py-2 px-2.5">
                        <div>DMF → Buffer No. 6 (pH 6.0)</div>
                        <div className="font-lab-mono text-[11px] text-slate-500">29–31 °C · 18–24 h</div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Mathematical Equations */}
              <div
                dir="ltr"
                className="rounded-2xl bg-slate-900 text-slate-100 p-4 font-lab-mono text-xs space-y-1.5"
              >
                <div className="text-sky-300 font-extrabold">USP &lt;81&gt; Stock &amp; Semi-Log Potency Equations</div>
                <div>C_stock = W / V = 40.0 mg / 100 mL = 400 µg/mL</div>
                <div>Serial Standards: Stock (1:10) → S3 (40) → S2 (20) → S1 (10 µg/mL)</div>
                <div>D = m · log₁₀(C) + b &nbsp;(R² ≥ 0.99)</div>
                <div>C_calc = 10 ^ ((D_U − b) / m)</div>
                <div>Potency (%) = (C_calc / C_labeled) × 100</div>
              </div>

              {/* Compendial Acceptance Limits */}
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 text-emerald-950 space-y-1">
                <div className="font-extrabold">
                  {isAr
                    ? `حدود القبول الدستورية: ${USP81_POTENCY_MIN_PCT.toFixed(1)}% – ${USP81_POTENCY_MAX_PCT.toFixed(1)}%`
                    : `Compendial Acceptance Limits: ${USP81_POTENCY_MIN_PCT.toFixed(1)}% – ${USP81_POTENCY_MAX_PCT.toFixed(1)}%`}
                </div>
                <p className="text-xs font-medium text-emerald-900">
                  {isAr
                    ? 'إذا وقعت الفعالية المحسوبة بين 90.0% و 115.0% تُقبل الدفعة (PASS)؛ أما إذا كانت أقل من 90.0% أو أعلى من 115.0% فتُرفض خارج المواصفة (OOS FAIL).'
                    : 'Batches scoring between 90.0% and 115.0% of labeled potency PASS QC release; values below 90.0% (sub-potent) or above 115.0% (super-potent) fail as Out-of-Specification (OOS FAIL).'}
                </p>
              </div>
            </div>
          )}

          {tab === 'batch' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <div className="text-[11px] font-bold text-slate-500">
                    {isAr ? 'الوزن التحليلي / المحلول الأم' : 'Analytical Weight / Stock'}
                  </div>
                  <div dir="ltr" className="font-lab-mono text-sm font-extrabold text-slate-900">
                    {state.weighedMg.toFixed(1)} mg · {state.stockConcUgPerMl.toFixed(0)} µg/mL
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <div className="text-[11px] font-bold text-slate-500">
                    {isAr ? 'التخفيفات القياسية المحضّرة' : 'Prepared 1:2 Standards'}
                  </div>
                  <div dir="ltr" className="font-lab-mono text-sm font-extrabold text-slate-900">
                    {preparedDilutionsCount}/3 (S3 · S2 · S1)
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <div className="text-[11px] font-bold text-slate-500">
                    {isAr ? 'الآبار المحفورة / المعبّأة' : 'Punched / Filled Wells'}
                  </div>
                  <div dir="ltr" className="font-lab-mono text-sm font-extrabold text-slate-900">
                    {state.punchedWells.length}/4 ·{' '}
                    {state.punchedWells.filter((w) => w.filledVolUl >= 100).length}/4
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <div className="text-[11px] font-bold text-slate-500">
                    {isAr ? 'مخالفات التلوث / التباعد' : 'Carryover / Spacing Alerts'}
                  </div>
                  <div dir="ltr" className="font-lab-mono text-sm font-extrabold text-slate-900">
                    {state.dilutionCarryoverCount + state.crossContaminationCount} · {state.spacingViolations}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 overflow-hidden">
                <table className="w-full text-xs font-lab-mono">
                  <thead className="bg-slate-100 text-slate-700 font-extrabold">
                    <tr>
                      <th className="py-2 px-3 text-start">{isAr ? 'البئر' : 'Well'}</th>
                      <th className="py-2 px-3 text-start">{isAr ? 'التركيز' : 'Conc.'}</th>
                      <th className="py-2 px-3 text-start">{isAr ? 'القطر المسجّل' : 'Logged D'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-slate-800">
                    {USP81_WELL_SPECS.map((spec) => (
                      <tr key={spec.id}>
                        <td className="py-2 px-3 font-extrabold">{spec.id}</td>
                        <td className="py-2 px-3">
                          {spec.concUgPerMl} µg/mL {spec.isUnknown ? '(Lbl)' : ''}
                        </td>
                        <td className="py-2 px-3 font-bold">
                          {state.loggedMm[spec.id] !== null ? `${state.loggedMm[spec.id]} mm` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

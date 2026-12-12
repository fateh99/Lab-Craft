import React, { useEffect, useState } from 'react';
import { BookOpen, ClipboardCheck, FlaskConical, ShieldCheck, X } from 'lucide-react';
import {
  IMVIC_COMPENDIAL_REFERENCE,
  IMVIC_ORGANISM_LIST,
  ImvicTsiState,
  REQUIRED_REAGENT_DROPS,
  countInoculatedTubes,
  getImvicOrganismProfile,
} from '../../engine/imvicTsiEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';

export interface ImvicTsiLabPadModalProps {
  open: boolean;
  state: ImvicTsiState;
  onClose: () => void;
}

type LabPadTab = 'protocol' | 'matrix' | 'log';

/**
 * Bilingual Compendial LabPad Modal for IMViC Series & TSI Agar (USP <62> / ISO 21528 / FDA BAM).
 * Tabs:
 * 1) 3-Stage Tactile SOP Protocol & Compendial Scope
 * 2) Official Enterobacteriaceae IMViC + TSI Differentiation Matrix & Reagent Chemistry
 * 3) Live Session Batch Log (Inoculation, Reagents, Recorded Results & Mistake Audit)
 */
export function ImvicTsiLabPadModal({ open, state, onClose }: ImvicTsiLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<LabPadTab>('matrix');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        labAudio.playClick();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const profile = getImvicOrganismProfile(state.targetOrganism);
  const inoculatedCount = countInoculatedTubes(state);

  return (
    <div
      data-testid="imvic-labpad-modal"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'دليل LabPad المرجعي لسلسلة IMViC و TSI' : 'IMViC & TSI Compendial LabPad'}
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88dvh] rounded-3xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <header className="shrink-0 px-4 sm:px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-lab-mono font-bold text-sky-300">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span dir="ltr" className="truncate">
                {IMVIC_COMPENDIAL_REFERENCE.standardCode}
              </span>
            </div>
            <h2 className="text-sm sm:text-base font-extrabold truncate mt-0.5">
              {isAr
                ? 'دليل LabPad — التعريف الكيميائي الحيوي (IMViC & TSI)'
                : 'LabPad Reference — Enterobacteriaceae IMViC & TSI'}
            </h2>
          </div>

          <button
            type="button"
            data-testid="imvic-labpad-close"
            onClick={() => {
              labAudio.playClick();
              onClose();
            }}
            aria-label={isAr ? 'إغلاق LabPad' : 'Close LabPad'}
            className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Tab Strip */}
        <div className="shrink-0 px-4 pt-2.5 pb-2 bg-slate-50 border-b border-slate-200 flex items-center gap-2 overflow-x-auto scrollbar-none">
          {(
            [
              {
                id: 'matrix',
                icon: FlaskConical,
                ar: 'جدول IMViC و TSI والكواشف',
                en: 'IMViC + TSI Matrix & Chemistry',
              },
              {
                id: 'protocol',
                icon: BookOpen,
                ar: 'بروتوكول العمل القياسي',
                en: '3-Stage SOP Protocol',
              },
              {
                id: 'log',
                icon: ClipboardCheck,
                ar: 'سجل التجربة الحي',
                en: 'Live Batch Log',
              },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`imvic-labpad-tab-${t.id}`}
                onClick={() => {
                  labAudio.playClick();
                  setTab(t.id);
                }}
                className={`h-9 px-3 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:border-sky-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isAr ? t.ar : t.en}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4 pb-8">
          {tab === 'matrix' && (
            <>
              {/* Official Differentiation Table */}
              <div className="space-y-2">
                <h3 className="text-sm font-extrabold text-slate-900">
                  {isAr
                    ? 'الجدول المرجعي للتفريق بين الأمعائيات (USP <62> / ISO 21528)'
                    : 'Official Enterobacteriaceae Differentiation Table (USP <62> / ISO 21528)'}
                </h3>
                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full text-xs text-start border-collapse">
                    <thead className="bg-slate-900 text-white font-extrabold">
                      <tr>
                        <th className="p-2.5 text-start">{isAr ? 'الكائن المرجعي' : 'Reference Organism'}</th>
                        <th className="p-2.5 text-center" dir="ltr">I</th>
                        <th className="p-2.5 text-center" dir="ltr">M</th>
                        <th className="p-2.5 text-center" dir="ltr">Vi</th>
                        <th className="p-2.5 text-center" dir="ltr">C</th>
                        <th className="p-2.5 text-center" dir="ltr">TSI</th>
                        <th className="p-2.5 text-center" dir="ltr">Gas</th>
                        <th className="p-2.5 text-center" dir="ltr">H₂S</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {IMVIC_ORGANISM_LIST.map((org) => (
                        <tr key={org.id} className="hover:bg-sky-50/50">
                          <td className="p-2.5">
                            <div className="font-extrabold text-slate-900 italic">{org.nameEn}</div>
                            <div dir="ltr" className="font-lab-mono text-[11px] text-sky-700 font-bold">
                              {org.atccStrain} · {org.standardRef}
                            </div>
                          </td>
                          <td dir="ltr" className="p-2.5 text-center font-lab-mono font-extrabold">
                            <span className={org.imvic.I === '+' ? 'text-emerald-700' : 'text-slate-500'}>
                              {org.imvic.I}
                            </span>
                          </td>
                          <td dir="ltr" className="p-2.5 text-center font-lab-mono font-extrabold">
                            <span className={org.imvic.M === '+' ? 'text-emerald-700' : 'text-slate-500'}>
                              {org.imvic.M}
                            </span>
                          </td>
                          <td dir="ltr" className="p-2.5 text-center font-lab-mono font-extrabold">
                            <span className={org.imvic.Vi === '+' ? 'text-emerald-700' : 'text-slate-500'}>
                              {org.imvic.Vi}
                            </span>
                          </td>
                          <td dir="ltr" className="p-2.5 text-center font-lab-mono font-extrabold">
                            <span className={org.imvic.C === '+' ? 'text-emerald-700' : 'text-slate-500'}>
                              {org.imvic.C}
                            </span>
                          </td>
                          <td dir="ltr" className="p-2.5 text-center font-lab-mono font-extrabold text-sky-800">
                            {org.tsi.slantButt}
                          </td>
                          <td dir="ltr" className="p-2.5 text-center font-lab-mono font-extrabold">
                            {org.tsi.gas}
                          </td>
                          <td dir="ltr" className="p-2.5 text-center font-lab-mono font-extrabold">
                            <span className={org.tsi.h2s === '+' ? 'text-slate-950' : 'text-slate-400'}>
                              {org.tsi.h2s}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Chemical Basis of Reagents */}
              <div className="space-y-2">
                <h3 className="text-sm font-extrabold text-slate-900">
                  {isAr ? 'الأساس الكيميائي الحيوي للكواشف والأوساط' : 'Biochemical Basis of Reagents & Media'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3 space-y-1">
                    <div className="font-extrabold text-amber-900">
                      {isAr ? "الإندول — كاشف Kovac's (p-DMAB)" : "Indole — Kovac's Reagent (p-DMAB)"}
                    </div>
                    <p className="text-slate-700 leading-relaxed">
                      {isAr
                        ? 'يحوّل إنزيم التريبتوفاناز التريبتوفان إلى إندول يتفاعل مع p-DMAB في كحول الأيزوأميل لتكوين حلقة حمراء كرزية (+) على السطح؛ الطبقة الصفراء تعني (−).'
                        : 'Tryptophanase cleaves tryptophan to indole, which reacts with p-DMAB in isoamyl alcohol to form a cherry-red surface ring (+); yellow/amber layer is (−).'}
                    </p>
                  </div>

                  <div className="rounded-xl bg-rose-50/70 border border-rose-200 p-3 space-y-1">
                    <div className="font-extrabold text-rose-900">
                      {isAr ? 'أحمر الميثيل — Methyl Red (MR)' : 'Methyl Red (MR) — Mixed-Acid Fermentation'}
                    </div>
                    <p className="text-slate-700 leading-relaxed">
                      {isAr
                        ? 'يكشف إنتاج أحماض عضوية مستقرة تخفض pH الوسط إلى أقل من 4.4 فيثبت اللون الأحمر الساطع (+)، بينما يشير الأصفر (pH > 6.0) إلى نتيجة سلبية (−).'
                        : 'Detects stable mixed-acid end products lowering broth pH < 4.4 (stable bright red = +); golden yellow at pH > 6.0 indicates a negative (−) result.'}
                    </p>
                  </div>

                  <div className="rounded-xl bg-violet-50/70 border border-violet-200 p-3 space-y-1">
                    <div className="font-extrabold text-violet-900">
                      {isAr ? "فوغس-بروسكاور — Barritt's A ثم B + تهوية" : "Voges-Proskauer — Barritt's A → B + O₂"}
                    </div>
                    <p className="text-slate-700 leading-relaxed">
                      {isAr
                        ? 'يجب إضافة Barritt’s A (5% ألفا-نافثول) أولاً ثم Barritt’s B (40% KOH) مع رجّ الأنبوب للتهوية؛ يتأكسد الأسيتوين إلى ثنائي أسيتيل ليعطي طبقة وردية قرمزية (+).'
                        : 'Add Barritt’s A (5% α-naphthol) strictly BEFORE Barritt’s B (40% KOH), then shake to aerate. Acetoin oxidizes to diacetyl yielding a crimson-pink top layer (+).'}
                    </p>
                  </div>

                  <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-3 space-y-1">
                    <div className="font-extrabold text-sky-900">
                      {isAr ? 'سترات سيمونز ووسط TSI ثلاثي السكر' : 'Simmons Citrate & Triple Sugar Iron (TSI)'}
                    </div>
                    <p className="text-slate-700 leading-relaxed">
                      {isAr
                        ? 'السترات (+) يتحوّل من أخضر إلى أزرق بروسي (pH > 7.6) بتلقيح السطح المائل فقط. في TSI: الأصفر = حمضي (A)، الأحمر = قلوي (K)، التشققات = Gas +، والراسب الأسود FeS = H₂S +.'
                        : 'Citrate (+) turns green to Prussian blue (pH > 7.6) via slant streak only. On TSI: Yellow = Acid (A), Red = Alkaline (K), agar cracks/lift = Gas +, black FeS precipitate = H₂S +.'}
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === 'protocol' && (
            <div className="space-y-3 text-xs sm:text-sm text-slate-700">
              <div className="rounded-2xl bg-sky-50 border border-sky-200 p-3.5 space-y-1">
                <div className="font-extrabold text-sky-900">
                  {isAr
                    ? IMVIC_COMPENDIAL_REFERENCE.standardTitle.ar
                    : IMVIC_COMPENDIAL_REFERENCE.standardTitle.en}
                </div>
                <p className="text-xs leading-relaxed text-slate-700">
                  {isAr ? IMVIC_COMPENDIAL_REFERENCE.summary.ar : IMVIC_COMPENDIAL_REFERENCE.summary.en}
                </p>
              </div>

              <ol className="space-y-2.5 list-decimal list-inside">
                <li className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <span className="font-extrabold text-slate-900">
                    {isAr ? 'المرحلة 1 — التلقيح العقيم والحضن (35–37 °C): ' : 'Stage 1 — Aseptic Inoculation & Incubation (35–37 °C): '}
                  </span>
                  {isAr
                    ? 'أشعل موقد بنزن، عقّم العروة حتى الاحمرار واتركها تبرد هوائياً، التقط مستعمرة ولقّح أنابيب المرق الثلاثة (Tryptone و MR و VP). ثم عقّم الإبرة المستقيمة وبرّدها ولقّح سطح Simmons Citrate بمسحة متعرجة فقط (دون وخز القعر)، وفي وسط TSI اغرز الإبرة بعمق القعر ثم اسحبها بمسحة متعرجة على السطح المائل، وأدخل الحامل إلى الحاضنة (18–24 ساعة).'
                    : 'Ignite the Bunsen burner, flame the loop red-hot, cool in air, pick an isolated colony, and swirl into Tryptone, MR, and VP broths. Flame & cool the straight needle, fishtail-streak Simmons Citrate slant ONLY (no butt stab), stab TSI deep into the butt + fishtail-streak the slant, then drag the rack into the 35–37 °C incubator (18–24 h).'}
                </li>
                <li className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <span className="font-extrabold text-slate-900">
                    {isAr ? 'المرحلة 2 — إضافة الكواشف والتهوية: ' : 'Stage 2 — Chemical Reagents & VP Aeration: '}
                  </span>
                  {isAr
                    ? "أضف 5 قطرات من Kovac's إلى أنبوب Tryptone، و5 قطرات من Methyl Red إلى MR، ثم أضف 5 قطرات من Barritt's A متبوعة بـ 5 قطرات من Barritt's B إلى VP (بالترتيب الصارم)، ورجّ أنبوب VP فعلياً لتهويته وأكسدة الأسيتوين."
                    : "Dispense 5 drops of Kovac's into Tryptone, 5 drops of Methyl Red into MR, then 5 drops of Barritt's A strictly before 5 drops of Barritt's B into VP, and physically shake/tilt the VP tube to aerate."}
                </li>
                <li className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <span className="font-extrabold text-slate-900">
                    {isAr ? 'المرحلة 3 — القراءة المكبّرة والتعريف: ' : 'Stage 3 — Magnified Reading & Identification: '}
                  </span>
                  {isAr
                    ? 'افحص كل أنبوب بالتكبير، سجّل إشارات IMViC (+/−) ورمز TSI (A/A أو K/A أو K/K مع Gas و H₂S)، وطابقها مع الجدول الدستوري لتحديد العزلة المجهولة.'
                    : 'Tap each tube to inspect it magnified, log all four IMViC signs and the TSI Slant/Butt + Gas + H₂S code, and match against the compendial matrix to identify the unknown isolate.'}
                </li>
              </ol>
            </div>
          )}

          {tab === 'log' && (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                  <div className="text-slate-500 font-bold">{isAr ? 'رمز العينة' : 'Sample Code'}</div>
                  <div dir="ltr" className="font-lab-mono font-extrabold text-sm text-sky-700 mt-0.5">
                    {profile.sampleCode}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                  <div className="text-slate-500 font-bold">{isAr ? 'الأنابيب الملقّحة' : 'Tubes Inoculated'}</div>
                  <div dir="ltr" className="font-lab-mono font-extrabold text-sm text-slate-900 mt-0.5">
                    {inoculatedCount} / 5
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                  <div className="text-slate-500 font-bold">{isAr ? 'الحضن 35–37 °C' : 'Incubation'}</div>
                  <div className="font-extrabold text-sm text-emerald-700 mt-0.5">
                    {state.incubationComplete
                      ? isAr
                        ? 'مكتمل ✓'
                        : 'Complete ✓'
                      : isAr
                        ? 'بانتظار الحضن'
                        : 'Pending'}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                  <div className="text-slate-500 font-bold">{isAr ? 'مخالفات التقنية' : 'Technique Flags'}</div>
                  <div dir="ltr" className="font-lab-mono font-extrabold text-sm text-rose-700 mt-0.5">
                    {state.asepticViolations +
                      state.hotKillCount +
                      state.citrateStabMistakes +
                      state.reagentOrderViolations +
                      state.wrongTubeViolations}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100 bg-white">
                <div className="px-3 py-2 flex items-center justify-between">
                  <span className="font-bold text-slate-700">Kovac&apos;s → Tryptone</span>
                  <span dir="ltr" className="font-lab-mono font-extrabold text-slate-900">
                    {state.kovacsDrops}/{REQUIRED_REAGENT_DROPS}
                  </span>
                </div>
                <div className="px-3 py-2 flex items-center justify-between">
                  <span className="font-bold text-slate-700">Methyl Red → MR</span>
                  <span dir="ltr" className="font-lab-mono font-extrabold text-slate-900">
                    {state.mrDrops}/{REQUIRED_REAGENT_DROPS}
                  </span>
                </div>
                <div className="px-3 py-2 flex items-center justify-between">
                  <span className="font-bold text-slate-700">Barritt&apos;s A → B → VP</span>
                  <span dir="ltr" className="font-lab-mono font-extrabold text-slate-900">
                    A:{state.barrittsADrops}/5 · B:{state.barrittsBDrops}/5 · O₂:{Math.round(state.vpAerationPct)}%
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

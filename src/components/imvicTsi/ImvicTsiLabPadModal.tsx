import React from 'react';
import {
  IMVIC_ORGANISM_LIST,
  ImvicTsiState,
  REQUIRED_REAGENT_DROPS,
  countInoculatedTubes,
  getImvicOrganismProfile,
} from '../../engine/imvicTsiEngine';
import { useI18n } from '../../i18n/I18nContext';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

export interface ImvicTsiLabPadModalProps {
  open: boolean;
  state: ImvicTsiState;
  onClose: () => void;
}

export function ImvicTsiLabPadModal({
  open,
  state,
  onClose,
}: ImvicTsiLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const profile = getImvicOrganismProfile(state.targetOrganism);
  const inoculatedCount = countInoculatedTubes(state);

  const completedStepIds: string[] = [];
  if (inoculatedCount >= 5) {
    completedStepIds.push('inoculate-imvic-tsi');
  }
  if (
    state.incubationComplete &&
    state.kovacsDrops >= REQUIRED_REAGENT_DROPS &&
    state.mrDrops >= REQUIRED_REAGENT_DROPS &&
    state.barrittsADrops >= REQUIRED_REAGENT_DROPS &&
    state.barrittsBDrops >= REQUIRED_REAGENT_DROPS &&
    state.vpAerationPct >= 100
  ) {
    completedStepIds.push('incubate-add-reagents');
  }
  if (state.selectedOrganism !== null && state.submitted) {
    completedStepIds.push('interpret-tsi-imvic');
  }

  const techniqueFlags =
    state.asepticViolations +
    state.hotKillCount +
    state.citrateStabMistakes +
    state.reagentOrderViolations +
    state.wrongTubeViolations;

  const extraMissionsSlot = (
    <div className="space-y-2.5 pt-1 text-xs">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
          <div className="text-slate-500 font-bold">
            {isAr ? 'رمز العينة' : 'Sample Code'}
          </div>
          <div dir="ltr" className="font-lab-mono font-extrabold text-sm text-sky-700 mt-0.5">
            {profile.sampleCode}
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
          <div className="text-slate-500 font-bold">
            {isAr ? 'الأنابيب الملقّحة' : 'Tubes Inoculated'}
          </div>
          <div dir="ltr" className="font-lab-mono font-extrabold text-sm text-slate-900 mt-0.5 tabular-nums">
            {inoculatedCount} / 5
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
          <div className="text-slate-500 font-bold">
            {isAr ? 'الحضن 35–37 °C' : 'Incubation'}
          </div>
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
          <div className="text-slate-500 font-bold">
            {isAr ? 'مخالفات التقنية' : 'Technique Flags'}
          </div>
          <div dir="ltr" className="font-lab-mono font-extrabold text-sm text-rose-700 mt-0.5 tabular-nums">
            {techniqueFlags}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100 bg-white">
        <div className="px-3 py-2 flex items-center justify-between">
          <span className="font-bold text-slate-700">Kovac&apos;s → Tryptone</span>
          <span dir="ltr" className="font-lab-mono font-extrabold text-slate-900 tabular-nums">
            {state.kovacsDrops}/{REQUIRED_REAGENT_DROPS}
          </span>
        </div>
        <div className="px-3 py-2 flex items-center justify-between">
          <span className="font-bold text-slate-700">Methyl Red → MR</span>
          <span dir="ltr" className="font-lab-mono font-extrabold text-slate-900 tabular-nums">
            {state.mrDrops}/{REQUIRED_REAGENT_DROPS}
          </span>
        </div>
        <div className="px-3 py-2 flex items-center justify-between">
          <span className="font-bold text-slate-700">Barritt&apos;s A → B → VP</span>
          <span dir="ltr" className="font-lab-mono font-extrabold text-slate-900 tabular-nums">
            A:{state.barrittsADrops}/5 · B:{state.barrittsBDrops}/5 · O₂:{Math.round(state.vpAerationPct)}%
          </span>
        </div>
      </div>
    </div>
  );

  const ltr = (token: string, extraClass = '') => (
    <span
      dir="ltr"
      className={`inline-block [unicode-bidi:isolate] ${extraClass}`.trim()}
    >
      {token}
    </span>
  );

  const mediaCards = [
    {
      code: 'I',
      titleAr: 'اختبار الإندول',
      titleEn: 'Indole Test',
      pathwayAr: 'تريبتوفان ← تريبتوفاناز ← إندول',
      pathwayEn: 'Tryptophan → tryptophanase → Indole',
      reagent: "Kovac's (DMABA)",
      posAr: 'حلقة حمراء قرمزية على السطح',
      posEn: 'Cherry-red top ring',
      posDot: 'bg-rose-600',
      negAr: 'طبقة صفراء دون حلقة حمراء',
      negEn: 'Yellow top layer',
      negDot: 'bg-amber-300',
    },
    {
      code: 'M',
      titleAr: 'أحمر الميثيل',
      titleEn: 'Methyl Red',
      pathwayAr: 'غلوكوز ← تخمير حمضي مختلط',
      pathwayEn: 'Glucose → mixed-acid fermentation',
      reagent: 'Methyl Red (pH < 4.4)',
      posAr: 'أحمر مستقر (حموضة عالية)',
      posEn: 'Stable red (strong acid)',
      posDot: 'bg-red-600',
      negAr: 'أصفر (حموضة غير كافية)',
      negEn: 'Yellow (pH > 6.0)',
      negDot: 'bg-yellow-400',
    },
    {
      code: 'Vi',
      titleAr: 'فوجس–بروسكاور',
      titleEn: 'Voges-Proskauer',
      pathwayAr: 'غلوكوز ← أسيتوين (مسار 2,3-butanediol)',
      pathwayEn: 'Glucose → acetoin (2,3-butanediol)',
      reagent: 'α-Naphthol + KOH + O₂',
      posAr: 'شريط وردي/أحمر سطحي',
      posEn: 'Pink-red surface band',
      posDot: 'bg-pink-500',
      negAr: 'أصفر/نحاسي دون احمرار',
      negEn: 'Yellow / coppery layer',
      negDot: 'bg-amber-400',
      noteAr: 'عادةً ما يكون M و Vi متعاكسَين في الأمعائيات التقليدية.',
      noteEn: 'M and Vi are typically opposite in classic Enterobacteriaceae.',
    },
    {
      code: 'C',
      titleAr: 'سترات سيمون',
      titleEn: 'Simmons Citrate',
      pathwayAr: 'سترات كمصدر كربون وحيد (بيرمياز) ← قلوية',
      pathwayEn: 'Sole carbon citrate (permease) → alkaline pH',
      reagent: 'Bromothymol Blue',
      posAr: 'أزرق بروسي (نمو واستهلاك سترات)',
      posEn: 'Prussian blue (citrate used)',
      posDot: 'bg-blue-600',
      negAr: 'يبقى أخضر (لا استهلاك للسترات)',
      negEn: 'Remains green',
      negDot: 'bg-emerald-600',
    },
  ];

  const signChipClass = (val: string) =>
    val === '+'
      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
      : 'bg-slate-100 border-slate-200 text-slate-600';

  const extraTheorySlot = (
    <div className="space-y-3.5 text-xs" data-testid="imvic-labpad-theory-extra">
      {/* 1. Per-Medium Metabolic Breakdown */}
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
            {isAr
              ? '1. ماذا يحدث كيميائياً داخل كل وسط؟'
              : '1. Metabolic Pathway Inside Each Medium'}
          </h3>
          {ltr('Substrate → Enzyme → Color', 'font-lab-mono text-[10px] font-bold text-sky-700 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-md')}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {mediaCards.map((m) => (
            <div
              key={m.code}
              className="rounded-2xl border border-slate-200 bg-white p-2.5 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    dir="ltr"
                    className="inline-flex items-center justify-center min-w-[26px] h-6 px-1.5 rounded-lg bg-slate-900 text-white font-lab-mono text-[11px] font-extrabold shrink-0 [unicode-bidi:isolate]"
                  >
                    {m.code}
                  </span>
                  <span className="font-extrabold text-slate-900 truncate">
                    {isAr ? m.titleAr : m.titleEn}
                  </span>
                </div>
                {ltr(m.reagent, 'font-lab-mono text-[10px] font-bold text-slate-600 shrink-0')}
              </div>

              <div className="text-[11px] font-semibold text-slate-600 leading-snug">
                {isAr ? m.pathwayAr : m.pathwayEn}
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                <div className="rounded-lg bg-emerald-50/70 border border-emerald-200 px-2 py-1 flex items-start gap-1.5">
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 mt-0.5 ${m.posDot}`} />
                  <span className="text-[10.5px] font-bold text-slate-800 leading-tight">
                    {ltr('+', 'font-lab-mono font-extrabold text-emerald-800 me-1')}
                    {isAr ? m.posAr : m.posEn}
                  </span>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 px-2 py-1 flex items-start gap-1.5">
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 mt-0.5 ${m.negDot}`} />
                  <span className="text-[10.5px] font-bold text-slate-700 leading-tight">
                    {ltr('−', 'font-lab-mono font-extrabold text-slate-600 me-1')}
                    {isAr ? m.negAr : m.negEn}
                  </span>
                </div>
              </div>

              {m.noteAr && (
                <div className="text-[10.5px] font-bold text-indigo-800 bg-indigo-50/70 border border-indigo-200 rounded-lg px-2 py-1 leading-snug">
                  {isAr ? m.noteAr : m.noteEn}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Dedicated TSI Card */}
        <div className="rounded-2xl border border-sky-200 bg-sky-50/60 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <span
                dir="ltr"
                className="inline-flex items-center justify-center h-6 px-2 rounded-lg bg-sky-700 text-white font-lab-mono text-[11px] font-extrabold [unicode-bidi:isolate]"
              >
                TSI
              </span>
              <span className="font-extrabold text-slate-900">
                {isAr ? 'وسط ثلاثي السكر والحديد (سطح مائل هوائي / قعر لاهوائي)' : 'Triple Sugar Iron (Aerobic Slant / Anaerobic Butt)'}
              </span>
            </div>
            {ltr('0.1% Glu : 1% Lac : 1% Suc', 'font-lab-mono text-[10px] font-extrabold text-sky-900 bg-white border border-sky-200 px-2 py-0.5 rounded-md')}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
            <div className="rounded-xl bg-white border border-slate-200 p-2">
              <div className="font-lab-mono font-extrabold text-rose-700">{ltr('K/K')}</div>
              <div className="text-[11px] font-semibold text-slate-700 leading-snug mt-0.5">
                {isAr ? 'أحمر/أحمر: لا تخمير للسكريات (استهلاك ببتون فقط).' : 'Red/red: non-fermenter (peptone only).'}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-slate-200 p-2">
              <div className="font-lab-mono font-extrabold text-amber-700">{ltr('K/A')}</div>
              <div className="text-[11px] font-semibold text-slate-700 leading-snug mt-0.5">
                {isAr ? 'مائل أحمر / قعر أصفر: غلوكوز فقط (ارتداد السطح للقلوي).' : 'Red slant / yellow butt: glucose only (slant reverts alkaline).'}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-slate-200 p-2">
              <div className="font-lab-mono font-extrabold text-yellow-700">{ltr('A/A')}</div>
              <div className="text-[11px] font-semibold text-slate-700 leading-snug mt-0.5">
                {isAr ? 'أصفر/أصفر: تخمير الغلوكوز + اللاكتوز أو السكروز.' : 'Yellow/yellow: glucose + lactose and/or sucrose fermented.'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            <div className="rounded-xl bg-slate-900 text-slate-100 p-2.5 text-[11px] leading-snug">
              <span className="font-extrabold text-amber-300">
                {isAr ? 'قاعدة السواد الحاسمة: ' : 'Critical Black-Butt Rule: '}
              </span>
              {isAr ? (
                <>
                  يتحوّل ثيوكبريتات الصوديوم إلى {ltr('H₂S', 'font-lab-mono font-bold text-amber-200')} فيرسب {ltr('FeS', 'font-lab-mono font-bold text-amber-200')} الأسود في وسط حمضي ويخفي اللون الأصفر، لكن القعر يُسجَّل دائماً {ltr('A', 'font-lab-mono font-extrabold text-emerald-300')} (وليس {ltr('K', 'font-lab-mono font-bold text-rose-300')}).
                </>
              ) : (
                <>
                  Sodium thiosulfate yields {ltr('H₂S', 'font-lab-mono font-bold text-amber-200')} and black {ltr('FeS', 'font-lab-mono font-bold text-amber-200')} under acid conditions, masking the yellow butt — ALWAYS score the butt {ltr('A', 'font-lab-mono font-extrabold text-emerald-300')}, never {ltr('K', 'font-lab-mono font-bold text-rose-300')}.
                </>
              )}
            </div>
            <div className="rounded-xl bg-amber-50 border border-amber-300 text-amber-950 p-2.5 text-[11px] leading-snug">
              <span className="font-extrabold">
                {isAr ? 'الغاز والتوقيت: ' : 'Gas & Timing Trap: '}
              </span>
              {isAr ? (
                <>
                  الغاز ({ltr('CO₂/H₂', 'font-lab-mono font-bold')}) = فقاعات أو تشققات أو رفع الآغار. اقرأ خلال {ltr('18–24 h', 'font-lab-mono font-extrabold')} (مبكراً = {ltr('A/A', 'font-lab-mono font-bold')} كاذب؛ متأخراً = ارتداد قلوي كاذب للسطح).
                </>
              ) : (
                <>
                  Gas ({ltr('CO₂/H₂', 'font-lab-mono font-bold')}) = bubbles, cracks, or lifted agar. Read at {ltr('18–24 h', 'font-lab-mono font-extrabold')} (too early = false {ltr('A/A', 'font-lab-mono font-bold')}; too late = false alkaline slant reversion).
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Organism Behavior & Reference Matrix (Mobile cards + Desktop table) */}
      <section className="space-y-2">
        <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
          {isAr
            ? '2. مصفوفة سلوك الجراثيم المرجعية الكاملة'
            : '2. Full Reference Organism Behavior Matrix'}
        </h3>

        {/* Mobile Stacked Mini-Cards (< sm) for crisp readability at 390x844 */}
        <div className="sm:hidden space-y-2" data-testid="imvic-labpad-matrix-mobile">
          {IMVIC_ORGANISM_LIST.map((org) => (
            <div
              key={org.id}
              className="rounded-2xl border border-slate-200 bg-white p-2.5 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-extrabold text-slate-900 italic leading-tight">
                    {ltr(org.nameEn)}
                  </div>
                  <div className="font-lab-mono text-[10.5px] font-bold text-sky-700 mt-0.5">
                    {ltr(`${org.atccStrain} · ${org.standardRef}`)}
                  </div>
                </div>
                <span className="shrink-0 font-lab-mono text-[11px] font-extrabold px-2 py-0.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-900">
                  {ltr(org.tsi.slantButt)}
                </span>
              </div>

              <div className="grid grid-cols-6 gap-1 text-center font-lab-mono text-[10.5px] font-extrabold">
                {(
                  [
                    ['I', org.imvic.I],
                    ['M', org.imvic.M],
                    ['Vi', org.imvic.Vi],
                    ['C', org.imvic.C],
                    ['H₂S', org.tsi.h2s],
                    ['Gas', org.tsi.gas],
                  ] as const
                ).map(([label, val]) => (
                  <div
                    key={label}
                    className={`rounded-lg border py-1 ${signChipClass(val)}`}
                  >
                    <div className="text-[9px] font-bold opacity-75">{ltr(label)}</div>
                    <div className="text-[11px] font-extrabold">{ltr(val)}</div>
                  </div>
                ))}
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-100 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 leading-snug">
                <span className="font-extrabold text-slate-900">
                  {isAr ? 'ما تفعله الجرثومة في الوسط: ' : 'Metabolic behavior: '}
                </span>
                {isAr ? org.clinicalNoteAr : org.clinicalNoteEn}
              </div>
            </div>
          ))}
        </div>

        {/* Tablet / Desktop Full Table (>= sm) */}
        <div
          className="hidden sm:block overflow-x-auto rounded-2xl border border-slate-200 bg-white"
          data-testid="imvic-labpad-matrix-table"
        >
          <table className="w-full text-xs text-start border-collapse">
            <thead className="bg-slate-900 text-white font-extrabold">
              <tr>
                <th className="p-2.5 text-start whitespace-nowrap">
                  {isAr ? 'الجرثومة المرجعية' : 'Organism (ATCC)'}
                </th>
                <th className="p-2 text-center">{ltr('I')}</th>
                <th className="p-2 text-center">{ltr('M')}</th>
                <th className="p-2 text-center">{ltr('Vi')}</th>
                <th className="p-2 text-center">{ltr('C')}</th>
                <th className="p-2 text-center">{ltr('TSI')}</th>
                <th className="p-2 text-center">{ltr('H₂S')}</th>
                <th className="p-2 text-center">{ltr('Gas')}</th>
                <th className="p-2.5 text-start min-w-[200px]">
                  {isAr ? 'ما تفعله الجرثومة في الوسط' : 'What it does in the media'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {IMVIC_ORGANISM_LIST.map((org) => (
                <tr key={org.id} className="hover:bg-sky-50/50 align-top">
                  <td className="p-2.5 whitespace-nowrap">
                    <div className="font-extrabold text-slate-900 italic">
                      {ltr(org.nameEn)}
                    </div>
                    <div className="font-lab-mono text-[10.5px] text-sky-700 font-bold">
                      {ltr(`${org.atccStrain} · ${org.standardRef}`)}
                    </div>
                  </td>
                  <td className="p-2 text-center font-lab-mono font-extrabold">{ltr(org.imvic.I)}</td>
                  <td className="p-2 text-center font-lab-mono font-extrabold">{ltr(org.imvic.M)}</td>
                  <td className="p-2 text-center font-lab-mono font-extrabold">{ltr(org.imvic.Vi)}</td>
                  <td className="p-2 text-center font-lab-mono font-extrabold">{ltr(org.imvic.C)}</td>
                  <td className="p-2 text-center font-lab-mono font-extrabold text-sky-800 whitespace-nowrap">
                    {ltr(org.tsi.slantButt)}
                  </td>
                  <td className="p-2 text-center font-lab-mono font-extrabold">{ltr(org.tsi.h2s)}</td>
                  <td className="p-2 text-center font-lab-mono font-extrabold">{ltr(org.tsi.gas)}</td>
                  <td className="p-2.5 text-[11px] font-medium text-slate-700 leading-snug">
                    {isAr ? org.clinicalNoteAr : org.clinicalNoteEn}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. 3-Step Elimination Key + Generic Worked Error Example */}
      <section
        className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-2"
        data-testid="imvic-labpad-elimination-key"
      >
        <h3 className="text-xs sm:text-sm font-extrabold text-emerald-950">
          {isAr
            ? '3. دليل الاستنتاج السريع بخطوات (كيف تختار الجرثومة الصحيحة؟)'
            : '3. 3-Step Quick Deduction & Elimination Key'}
        </h3>

        <ol className="space-y-1.5 text-[11.5px] font-semibold text-slate-800">
          <li className="rounded-xl bg-white border border-emerald-200 p-2">
            <span className="font-extrabold text-emerald-800">
              {isAr ? 'الخطوة 1 — افحص TSI أولاً: ' : 'Step 1 — Check TSI first: '}
            </span>
            {isAr ? (
              <>
                ميّز {ltr('A/A', 'font-lab-mono font-bold text-sky-800')} (أصفر/أصفر = لاكتوز/سكروز) عن {ltr('K/A', 'font-lab-mono font-bold text-amber-800')} (أحمر/أصفر أو أسود = غلوكوز فقط)، وتحقّق من راسب {ltr('H₂S / FeS', 'font-lab-mono font-bold')} الأسود (تذكّر: القعر الأسود يُسجَّل {ltr('A', 'font-lab-mono font-extrabold')}).
              </>
            ) : (
              <>
                Separate {ltr('A/A', 'font-lab-mono font-bold text-sky-800')} (yellow/yellow = lactose/sucrose) from {ltr('K/A', 'font-lab-mono font-bold text-amber-800')} (red/yellow-or-black = glucose only), and check for black {ltr('H₂S / FeS', 'font-lab-mono font-bold')} precipitate (black butt = {ltr('A', 'font-lab-mono font-extrabold')}).
              </>
            )}
          </li>
          <li className="rounded-xl bg-white border border-emerald-200 p-2">
            <span className="font-extrabold text-emerald-800">
              {isAr ? 'الخطوة 2 — اقرأ I و M و Vi: ' : 'Step 2 — Read I, M, and Vi: '}
            </span>
            {isAr ? (
              <>
                حلقة {ltr('I +', 'font-lab-mono font-bold text-rose-700')} الحمراء تشير بقوة نحو {ltr('E. coli', 'italic font-bold')}؛ ونمط {ltr('M − / Vi +', 'font-lab-mono font-bold text-pink-700')} يشير لمجموعة {ltr('Enterobacter / Klebsiella', 'italic font-bold')}؛ أمّا {ltr('M + / Vi −', 'font-lab-mono font-bold')} مع {ltr('I −', 'font-lab-mono font-bold')} و{ltr('H₂S +', 'font-lab-mono font-bold')} فيشير إلى {ltr('Salmonella', 'italic font-bold')}.
              </>
            ) : (
              <>
                A cherry-red {ltr('I +', 'font-lab-mono font-bold text-rose-700')} ring strongly points to {ltr('E. coli', 'italic font-bold')}; {ltr('M − / Vi +', 'font-lab-mono font-bold text-pink-700')} points to the {ltr('Enterobacter / Klebsiella', 'italic font-bold')} group; {ltr('M + / Vi −', 'font-lab-mono font-bold')} with {ltr('I −', 'font-lab-mono font-bold')} and {ltr('H₂S +', 'font-lab-mono font-bold')} points to {ltr('Salmonella', 'italic font-bold')}.
              </>
            )}
          </li>
          <li className="rounded-xl bg-white border border-emerald-200 p-2">
            <span className="font-extrabold text-emerald-800">
              {isAr ? 'الخطوة 3 — أكّد بـ C والغاز واستبعد المتناقض: ' : 'Step 3 — Confirm with C & Gas, then eliminate mismatches: '}
            </span>
            {isAr ? (
              <>
                استخدم سترات سيمون ({ltr('C', 'font-lab-mono font-bold')}: أخضر {ltr('−')} مقابل أزرق {ltr('+')}) للتأكيد النهائي؛ إذا تعارضت إشارة واحدة مع النمط، أعد فحص الأنبوب المكبّر قبل اختيار الكائن.
              </>
            ) : (
              <>
                Use Simmons Citrate ({ltr('C', 'font-lab-mono font-bold')}: green {ltr('−')} vs. blue {ltr('+')}) to lock your choice; if a single sign conflicts with the row, re-inspect that magnified tube before submitting.
              </>
            )}
          </li>
        </ol>

        <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5 text-[11px] font-semibold text-rose-950 leading-snug">
          <span className="font-extrabold">
            {isAr ? 'مثال عام لخطأ شائع: ' : 'Generic common error example: '}
          </span>
          {isAr ? (
            <>
              الخلط بين طبقة كوفاكس الصفراء ({ltr('I −', 'font-lab-mono font-bold')}) والحلقة الحمراء ({ltr('I +', 'font-lab-mono font-bold')}) أو تجاهل قاعدة السواد ({ltr('FeS', 'font-lab-mono font-bold')} = قعر {ltr('A', 'font-lab-mono font-bold')}) يدفعك لاختيار نوع خاطئ رغم أن باقي الأنابيب تشير بوضوح إلى نوع آخر.
            </>
          ) : (
            <>
              Mistaking a yellow Kovac&apos;s layer ({ltr('I −', 'font-lab-mono font-bold')}) for a red ring ({ltr('I +', 'font-lab-mono font-bold')}) or ignoring the black {ltr('FeS = A', 'font-lab-mono font-bold')} butt rule leads to selecting the wrong species even when the other four tubes disagree.
            </>
          )}
        </div>
      </section>
    </div>
  );

  return (
    <UnifiedLabPadModal
      open={open}
      labId="imvic-tsi-id"
      onClose={onClose}
      completedStepIds={completedStepIds}
      extraMissionsSlot={extraMissionsSlot}
      extraTheorySlot={extraTheorySlot}
      testId="imvic-labpad-modal"
    />
  );
}

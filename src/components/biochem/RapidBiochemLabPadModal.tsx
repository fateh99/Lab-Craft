import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  BookOpen,
  ClipboardList,
  FlaskConical,
  Table2,
  X,
} from 'lucide-react';
import {
  BIOCHEM_ISOLATE_LIST,
  BiochemOutcome,
  RAPID_BIOCHEM_COMPENDIAL_REFERENCE,
  RapidBiochemState,
} from '../../engine/rapidBiochemEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';

export interface RapidBiochemLabPadModalProps {
  open: boolean;
  state: RapidBiochemState;
  onClose: () => void;
}

type LabPadTab = 'mission' | 'theory' | 'matrix';

function formatOutcome(
  outcome: BiochemOutcome | null,
  isAr: boolean
): string {
  if (outcome === 'positive') return isAr ? 'إيجابي (+)' : 'Positive (+)';
  if (outcome === 'negative') return isAr ? 'سلبي (−)' : 'Negative (−)';
  return isAr ? 'لم يُسجَّل' : 'Pending';
}

/**
 * Purely informational Bilingual LabPad for Rapid Biochemical Identification Bench.
 * 3 tabs: Mission | Biochemical Principles (Catalase, Oxidase TMPD, Coagulase) | Bacterial ID Matrix.
 * Zero skip/action buttons (read-only SOP reference).
 */
export function RapidBiochemLabPadModal({
  open,
  state,
  onClose,
}: RapidBiochemLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<LabPadTab>('mission');

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          data-testid="biochem-labpad-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-[55] bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
        >
          <motion.div
            initial={{ y: 16, scale: 0.97, opacity: 0 }}
            animate={{
              y: 0,
              scale: 1,
              opacity: 1,
              transition: { type: 'spring', stiffness: 360, damping: 30 },
            }}
            exit={{ y: 12, scale: 0.97, opacity: 0, transition: { duration: 0.14 } }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[88dvh] rounded-3xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0 bg-slate-50/70">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                    {isAr
                      ? 'المرجع المخبري — الاختبارات الكيميائية الحيوية السريعة'
                      : 'LabPad — Rapid Biochemical Identification'}
                  </h2>
                  <p
                    dir="ltr"
                    className="font-lab-mono text-[11px] font-bold text-sky-700 truncate [direction:ltr] [unicode-bidi:isolate]"
                  >
                    {RAPID_BIOCHEM_COMPENDIAL_REFERENCE.standardCode}
                  </p>
                </div>
              </div>

              <button
                type="button"
                data-testid="biochem-labpad-close"
                onClick={() => {
                  labAudio.playClick();
                  onClose();
                }}
                aria-label={isAr ? 'إغلاق المرجع' : 'Close LabPad'}
                className="w-8 h-8 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* 3-Tab Switcher */}
            <div className="px-4 sm:px-5 pt-3 pb-2 border-b border-slate-200 flex items-center gap-1.5 shrink-0 bg-white">
              {(
                [
                  {
                    id: 'mission' as const,
                    icon: ClipboardList,
                    label: isAr ? 'المهمة' : 'Mission',
                  },
                  {
                    id: 'theory' as const,
                    icon: FlaskConical,
                    label: isAr ? 'المبادئ العلمية' : 'Theory',
                  },
                  {
                    id: 'matrix' as const,
                    icon: Table2,
                    label: isAr ? 'جدول التشخيص' : 'ID Matrix',
                  },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`biochem-labpad-tab-${item.id}`}
                    onClick={() => {
                      labAudio.playClick();
                      setTab(item.id);
                    }}
                    className={`flex-1 h-9 px-2.5 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Reference Body */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
              {tab === 'mission' && (
                <>
                  <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-3.5 space-y-1.5">
                    <h3 className="font-extrabold text-slate-900">
                      {isAr ? 'الهدف التشخيصي للعزلة المجهولة' : 'Diagnostic Objective'}
                    </h3>
                    <p className="font-semibold text-slate-700">
                      {isAr
                        ? 'أمامك طبق بتري يحتوي على عزلة بكتيرية نقية مجهولة الهوية. نفّذ الفحوصات الأنزيمية السريعة الثلاثة (الكاتالاز، الأوكسيداز، والكوأغيولاز الشرائحي) وسجّل نتيجة كل اختبار، ثم حدّد الكائن الصحيح استناداً إلى جدول التشخيص.'
                        : 'You have a pure unknown bacterial isolate on an agar plate. Execute all three rapid enzyme tests (Catalase, Oxidase, and Slide Coagulase), record each reaction accurately, and determine the unknown organism using the identification matrix.'}
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <h4 className="text-xs font-extrabold text-slate-500">
                      {isAr ? 'خطوات العمل القياسية (SOP)' : 'Standard Operating Sequence'}
                    </h4>
                    <ol className="space-y-2 list-decimal list-inside font-semibold text-slate-700">
                      <li>
                        {isAr
                          ? 'الكاتالاز (3% H₂O₂): التقط مستعمرة بعود خشبي معقّم إلى الشريحة الزجاجية، أضف 1–2 قطرة من 3% H₂O₂، وراقب فوران فقاعات O₂ الفوري.'
                          : 'Catalase (3% H₂O₂): Pick a colony onto a clean glass slide with a sterile wooden stick, dispense 1–2 drops of 3% H₂O₂, and observe immediate O₂ effervescence.'}
                      </li>
                      <li>
                        {isAr
                          ? 'الأوكسيداز (شريط TMPD): استخدم عروة بلاستيكية معقّمة حصراً (ممنوع استخدام عروة النيكروم المعدنية)، امسح المستعمرة على شريط الأوكسيداز، شغّل مؤقت 10 ثوانٍ وراقب اللون البنفسجي النيلي.'
                          : 'Oxidase (TMPD Strip): Use ONLY a sterile plastic loop (never a metal nichrome wire), smear a colony onto the white oxidase strip, run the 10-second timer, and watch for deep purple/indigo.'}
                      </li>
                      <li>
                        {isAr
                          ? 'الكوأغيولاز (بلازما الأرانب): ضع قطرة من بلازما الأرانب على الشريحة، استحلِب مستعمرة طازجة داخلها، ثم أمل الشريحة بلطف لمدة 10 ثوانٍ لمتابعة التكتّل الحبيبي الأبيض.'
                          : 'Slide Coagulase (Rabbit Plasma): Dispense a drop of Rabbit Plasma onto the slide, emulsify a fresh colony inside it, and gently rock the slide for 10 seconds to detect white granular clumping.'}
                      </li>
                      <li>
                        {isAr
                          ? 'التشخيص النهائي: قارن النتائج الثلاث المسجّلة بجدول التشخيص وحدّد العزلة بدقة.'
                          : 'Final Identification: Match your three recorded outcomes against the decision table and submit your organism ID.'}
                      </li>
                    </ol>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                    <div className="text-[11px] font-extrabold text-slate-500 mb-2">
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
                </>
              )}

              {tab === 'theory' && (
                <div className="space-y-3">
                  {/* Catalase */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-extrabold text-slate-900">
                        {isAr ? '1. اختبار الكاتالاز (Catalase — 3% H₂O₂)' : '1. Catalase Test (3% H₂O₂)'}
                      </h3>
                      <span
                        dir="ltr"
                        className="font-lab-mono text-[11px] font-bold text-sky-700 [direction:ltr] [unicode-bidi:isolate]"
                      >
                        2H₂O₂ → 2H₂O + O₂↑
                      </span>
                    </div>
                    <p className="font-semibold text-slate-600">
                      {isAr
                        ? 'يحلّل إنزيم الكاتالاز فوق أكسيد الهيدروجين السام إلى ماء وأكسجين غازي فوري، مما يُنتج فوراناً واضحاً للفقاعات. يُعدّ الفحص الأول للتفريق بين المكورات العنقودية (إيجابية +) والمكورات العقدية (سلبية −).'
                        : 'Catalase rapidly decomposes toxic hydrogen peroxide into water and oxygen gas, producing immediate vigorous bubbling. It is the frontline assay separating Catalase-positive Staphylococci from Catalase-negative Streptococci.'}
                    </p>
                  </div>

                  {/* Oxidase */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-extrabold text-slate-900">
                        {isAr ? '2. اختبار الأوكسيداز (Cytochrome c Oxidase — TMPD)' : '2. Oxidase Test (TMPD Filter Strip)'}
                      </h3>
                      <span
                        dir="ltr"
                        className="font-lab-mono text-[11px] font-bold text-indigo-700 [direction:ltr] [unicode-bidi:isolate]"
                      >
                        5–10 s → Indigo
                      </span>
                    </div>
                    <p className="font-semibold text-slate-600">
                      {isAr
                        ? 'يكشف عن وجود إنزيم Cytochrome c Oxidase في السلسلة التنفسية الهوائية. تؤكسد البكتيريا الإيجابية مثل الزائفة الزنجارية كاشف TMPD عديم اللون إلى مركّب إندوفينول بنفسجي نيلي عميق خلال 5 إلى 10 ثوانٍ.'
                        : 'Detects cytochrome c oxidase in the aerobic electron transport chain. Positive organisms such as Pseudomonas aeruginosa oxidize colorless TMPD reagent to deep purple/indigo indophenol within 5–10 seconds.'}
                    </p>
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 flex items-start gap-2 text-amber-900">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <p className="text-xs font-bold">
                        {isAr
                          ? 'تحذير SOP حرج: يُمنع استخدام عروة النيكروم المعدنية لأن أيونات الحديد تؤكسد كاشف TMPD كيميائياً وتسبّب نتيجة إيجابية كاذبة! استخدم دائماً عروة بلاستيكية أو عوداً خشبياً معقماً.'
                          : 'Critical SOP Rule: Never use a metal nichrome wire loop. Trace iron ions chemically oxidize TMPD and cause a false-positive purple color! Always use a sterile plastic loop or wooden stick.'}
                      </p>
                    </div>
                  </div>

                  {/* Slide Coagulase */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-extrabold text-slate-900">
                        {isAr ? '3. اختبار الكوأغيولاز الشرائحي (Rabbit Plasma)' : '3. Slide Coagulase Test (Rabbit Plasma)'}
                      </h3>
                      <span
                        dir="ltr"
                        className="font-lab-mono text-[11px] font-bold text-emerald-700 [direction:ltr] [unicode-bidi:isolate]"
                      >
                        Fibrinogen → Fibrin
                      </span>
                    </div>
                    <p className="font-semibold text-slate-600">
                      {isAr
                        ? 'يكشف الكوأغيولاز الشرائحي عن عامل التكتّل المرتبط بجدار الخلية (Clumping Factor) الذي يحوّل الفيبرينوجين في بلازما الأرانب مباشرةً إلى فيبرين متشابك، مسبباً تكتّلاً حبيبياً أبيض واضحاً خلال 10 ثوانٍ من هزّ الشريحة، وهو السمة الفارقة لـ Staphylococcus aureus.'
                        : 'The slide assay detects cell-bound clumping factor, which directly converts fibrinogen in Rabbit Plasma into fibrin strands. Visible white granular clumping within 10 seconds of gentle rocking differentiates Staphylococcus aureus from coagulase-negative species.'}
                    </p>
                  </div>
                </div>
              )}

              {tab === 'matrix' && (
                <div className="space-y-3">
                  <p className="font-semibold text-slate-600">
                    {isAr
                      ? 'استخدم جدول القرار التشخيصي التالي لمطابقة نتائج اختباراتك الثلاثة مع الهوية البكتيرية الدقيقة:'
                      : 'Use this rapid phenotypic identification matrix to match your three recorded bench results to the unknown organism:'}
                  </p>

                  <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
                    <table className="w-full text-xs sm:text-sm">
                      <thead className="bg-slate-50 text-slate-600 font-extrabold border-b border-slate-200">
                        <tr>
                          <th className="py-2.5 px-3 text-start">
                            {isAr ? 'الكائن الدقيق' : 'Organism'}
                          </th>
                          <th className="py-2.5 px-2 text-center">
                            {isAr ? 'كاتالاز' : 'Catalase'}
                          </th>
                          <th className="py-2.5 px-2 text-center">
                            {isAr ? 'أوكسيداز' : 'Oxidase'}
                          </th>
                          <th className="py-2.5 px-2 text-center">
                            {isAr ? 'كوأغيولاز' : 'Coagulase'}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-bold">
                        {BIOCHEM_ISOLATE_LIST.map((iso) => (
                          <tr key={iso.id}>
                            <td className="py-2.5 px-3">
                              <div className="font-extrabold italic text-slate-900">
                                {iso.scientificName}
                              </div>
                              <div className="text-[11px] font-semibold text-slate-500">
                                {isAr ? iso.arabicName : iso.gramHint.en}
                              </div>
                            </td>
                            <td className="py-2.5 px-2 text-center">
                              <span
                                dir="ltr"
                                className={`font-lab-mono font-extrabold ${
                                  iso.catalase === 'positive'
                                    ? 'text-emerald-700'
                                    : 'text-slate-500'
                                }`}
                              >
                                {iso.catalase === 'positive' ? '(+)' : '(−)'}
                              </span>
                            </td>
                            <td className="py-2.5 px-2 text-center">
                              <span
                                dir="ltr"
                                className={`font-lab-mono font-extrabold ${
                                  iso.oxidase === 'positive'
                                    ? 'text-indigo-700'
                                    : 'text-slate-500'
                                }`}
                              >
                                {iso.oxidase === 'positive' ? '(+)' : '(−)'}
                              </span>
                            </td>
                            <td className="py-2.5 px-2 text-center">
                              <span
                                dir="ltr"
                                className={`font-lab-mono font-extrabold ${
                                  iso.coagulase === 'positive'
                                    ? 'text-sky-700'
                                    : 'text-slate-500'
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

                  {/* Live recorded comparison strip */}
                  <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-sky-900">
                      {isAr ? 'نتائجك المسجّلة حتى الآن:' : 'Your Recorded Profile:'}
                    </span>
                    <div
                      dir="ltr"
                      className="font-lab-mono text-xs font-extrabold text-slate-900 flex items-center gap-3 [direction:ltr] [unicode-bidi:isolate]"
                    >
                      <span>
                        Cat:{' '}
                        {state.recordedCatalase === 'positive'
                          ? '+'
                          : state.recordedCatalase === 'negative'
                            ? '−'
                            : '?'}
                      </span>
                      <span>
                        Oxi:{' '}
                        {state.recordedOxidase === 'positive'
                          ? '+'
                          : state.recordedOxidase === 'negative'
                            ? '−'
                            : '?'}
                      </span>
                      <span>
                        Coag:{' '}
                        {state.recordedCoagulase === 'positive'
                          ? '+'
                          : state.recordedCoagulase === 'negative'
                            ? '−'
                            : '?'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

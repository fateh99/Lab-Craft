import React, { useState } from 'react';
import { BookOpen, FlaskConical, ShieldCheck, X } from 'lucide-react';
import {
  SALMONELLA_MATRICES,
  SalmonellaState,
} from '../../engine/salmonellaIsoEngine';
import { useI18n } from '../../i18n/I18nContext';

export interface SalmonellaLabPadModalProps {
  open: boolean;
  onClose: () => void;
  state: SalmonellaState;
}

/**
 * Bilingual LabPad Reference Card for Salmonella spp. Detection (ISO 6579-1 / USP <62>).
 */
export function SalmonellaLabPadModal({
  open,
  onClose,
  state,
}: SalmonellaLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<'phases' | 'chemistry' | 'log'>('phases');

  if (!open) return null;

  const matrix = SALMONELLA_MATRICES[state.matrixId];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      data-testid="salmonella-labpad-modal"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="shrink-0 px-4 sm:px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="w-5 h-5 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black truncate">
                {isAr
                  ? 'دليل LabPad — كشف السالمونيلا (ISO 6579-1 / USP <62>)'
                  : 'LabPad Reference — Salmonella Detection (ISO 6579-1 / USP <62>)'}
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                {isAr
                  ? 'معيار الغياب الصفري في 25 غرام · الإثراء المزدوج · كيمياء وسط XLD'
                  : 'Zero-Tolerance Absent / 25 g · Dual Selective Enrichment · XLD Biochemistry'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            data-testid="salmonella-labpad-close"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="shrink-0 px-4 py-2 bg-slate-100 border-b border-slate-200 flex items-center gap-1.5">
          {[
            { id: 'phases' as const, label: isAr ? 'المراحل الأربع (ISO 6579-1)' : '4 ISO Phases' },
            { id: 'chemistry' as const, label: isAr ? 'كيمياء XLD و Proteus' : 'XLD & Confirmation' },
            { id: 'log' as const, label: isAr ? 'سجل العينة الحي' : 'Live Sample Log' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                tab === item.id
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs sm:text-sm text-slate-700">
          {tab === 'phases' && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5">
                <ShieldCheck className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-extrabold text-rose-950">
                    {isAr
                      ? 'معيار السلامة الغذائية الصارم: غياب تام في 25 غرام (Absent / 25 g)'
                      : 'Zero-Tolerance Food Safety Criterion: Absent in 25 g'}
                  </div>
                  <p className="text-xs text-rose-800 mt-0.5">
                    {isAr
                      ? 'تُرفض الدُفعة الغذائية وتُسحب فوراً عند تأكيد خلية سالمونيلا واحدة حية في 25 g من المنتج.'
                      : 'Any confirmed viable Salmonella cell in a 25 g food portion mandates immediate lot rejection and recall.'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    step: '1',
                    title: isAr ? 'الإثراء الأولي غير الانتقائي (BPW)' : 'Phase 1: Non-Selective Pre-Enrichment',
                    spec: '25 g + 225 mL BPW (1:10) · 37 °C · 18 h ± 2 h',
                    desc: isAr
                      ? 'إنعاش خلايا السالمونيلا المجهدة حرارياً أو جفافياً قبل تعريضها للمثبطات.'
                      : 'Resuscitates sub-lethally injured Salmonella cells prior to selective inhibitors.',
                  },
                  {
                    step: '2',
                    title: isAr ? 'الإثراء الانتقائي المزدوج (RVS & MKTTn)' : 'Phase 2: Dual Selective Enrichment',
                    spec: '0.1 mL → RVS @ 41.5 °C | 1.0 mL → MKTTn @ 37 °C · 24 h',
                    desc: isAr
                      ? 'RVS الأزرق يثبط المنافسين بشدة عند 41.5 °C، بينما يحمي MKTTn (37 °C) السلالات الحساسة للحرارة.'
                      : 'Cobalt-blue RVS suppresses flora at 41.5 °C, while MKTTn at 37 °C recovers heat-sensitive serovars.',
                  },
                  {
                    step: '3',
                    title: isAr ? 'العزل على وسطين انتقائيين (XLD + ثانٍ)' : 'Phase 3: Selective Plating (XLD + 2nd Medium)',
                    spec: 'XLD Agar + HE / BGA / Chromogenic · 37 °C · 24 h',
                    desc: isAr
                      ? 'يلزم ISO 6579-1 التخطيط على XLD (مستعمرات حمراء بمركز أسود) مع وسط ثانٍ مكمّل مثل HE أو BGA.'
                      : 'ISO 6579-1 mandates plating onto XLD (red/black-centered colonies) plus a complementary medium such as HE or BGA.',
                  },
                  {
                    step: '4',
                    title: isAr ? 'التأكيد الكيميائي الحيوي والمصلي' : 'Phase 4: Biochemical & Serological Confirmation',
                    spec: 'TSI (K/A, H₂S+) · Urea (−) · LDC (+) · Polyvalent O/H',
                    desc: isAr
                      ? 'تأكيد المستعمرات المشتبه بها لاستبعاد المشابهات المنتجة لـ H₂S مثل Proteus (Urea +).'
                      : 'Confirms suspect colonies and excludes H₂S-producing mimics like Proteus (Urea +, LDC −).',
                  },
                ].map((p) => (
                  <div key={p.step} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <div className="font-extrabold text-slate-900">{p.title}</div>
                    <div className="text-[11px] font-mono font-bold text-sky-800" dir="ltr">
                      {p.spec}
                    </div>
                    <p className="text-xs text-slate-600">{p.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'chemistry' && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center gap-2 font-extrabold text-rose-900">
                  <FlaskConical className="w-4 h-4 text-rose-600" />
                  <span>
                    {isAr
                      ? 'آلية التفاعل الكيميائي على وسط XLD Agar'
                      : 'Biochemical Mechanism of XLD Agar'}
                  </span>
                </div>
                <p className="text-xs leading-relaxed">
                  {isAr
                    ? 'تُخمّر السالمونيلا سكر الزيلوز سريعاً فينخفض الـ pH مؤقتاً، وعند نفاد الزيلوز تقوم بنزع كربوكسيل اللايسين (LDC) مما يرفع الـ pH مجدداً ويُعيد المستعمرات والوسط للون الأحمر القلوي. بالتوازي، تُنتج كبريتيد الهيدروجين (H₂S) من ثيوكبريتات الصوديوم الذي يتفاعل مع سترات الحديديك الأمونيومي لتكوين راسب FeS أسود لامع في مركز المستعمرة.'
                    : 'Salmonella rapidly ferments xylose, then exhausts it and decarboxylates lysine (LDC), raising pH back to alkaline red/pink. Simultaneously, H₂S from sodium thiosulfate reacts with ferric ammonium citrate to precipitate a shiny jet-black FeS center.'}
                </p>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs text-start">
                  <thead className="bg-slate-100 text-slate-700 font-extrabold">
                    <tr>
                      <th className="p-2.5">{isAr ? 'الكائن' : 'Organism'}</th>
                      <th className="p-2.5">XLD Agar</th>
                      <th className="p-2.5" dir="ltr">TSI</th>
                      <th className="p-2.5" dir="ltr">Urea</th>
                      <th className="p-2.5" dir="ltr">LDC</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr className="bg-rose-50/50">
                      <td className="p-2.5 font-extrabold text-rose-900" dir="ltr">Salmonella enterica</td>
                      <td className="p-2.5">{isAr ? 'أحمر بمركز أسود لامع' : 'Red + shiny black center'}</td>
                      <td className="p-2.5 font-mono font-bold" dir="ltr">K/A, H₂S +</td>
                      <td className="p-2.5 font-mono font-bold text-amber-700" dir="ltr">− (Yellow)</td>
                      <td className="p-2.5 font-mono font-bold text-purple-700" dir="ltr">+ (Purple)</td>
                    </tr>
                    <tr>
                      <td className="p-2.5 font-extrabold text-amber-900" dir="ltr">E. coli (Coliform)</td>
                      <td className="p-2.5">{isAr ? 'أصفر بهالة صفراء' : 'Yellow + yellow halo'}</td>
                      <td className="p-2.5 font-mono" dir="ltr">A/A, Gas+</td>
                      <td className="p-2.5 font-mono" dir="ltr">− (Yellow)</td>
                      <td className="p-2.5 font-mono" dir="ltr">+</td>
                    </tr>
                    <tr className="bg-pink-50/50">
                      <td className="p-2.5 font-extrabold text-pink-900" dir="ltr">Proteus mirabilis</td>
                      <td className="p-2.5">{isAr ? 'مشتبه بمركز أسود خفيف' : 'Suspicious slight black center'}</td>
                      <td className="p-2.5 font-mono" dir="ltr">K/A, H₂S +</td>
                      <td className="p-2.5 font-mono font-black text-pink-700" dir="ltr">+ (Magenta!)</td>
                      <td className="p-2.5 font-mono font-bold text-amber-700" dir="ltr">− (Yellow)</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'log' && (
            <div className="space-y-2.5">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="font-bold text-slate-600">{isAr ? 'مصفوفة العينة' : 'Sample Matrix'}</span>
                <span className="font-extrabold text-slate-900">{matrix.title[lang]}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  {
                    label: isAr ? 'الوزن (25.0 g في BPW)' : 'Sample Weight (25.0 g)',
                    val: `${state.sampleWeightGrams.toFixed(1)} g`,
                    ok: state.weightConfirmed,
                  },
                  {
                    label: isAr ? 'الإثراء الأولي BPW (37 °C)' : 'BPW Pre-Enrichment (37 °C)',
                    val: state.bpwIncubated ? '18 h ✓' : `${state.homogenizePct}%`,
                    ok: state.bpwIncubated,
                  },
                  {
                    label: 'RVS (0.1 mL @ 41.5 °C)',
                    val: state.rvsInIncubator ? '41.5 °C ✓' : state.rvsInoculated ? '0.1 mL ✓' : 'Pending',
                    ok: state.rvsInIncubator,
                  },
                  {
                    label: 'MKTTn (1.0 mL @ 37 °C)',
                    val: state.mkttnInIncubator ? '37.0 °C ✓' : state.mkttnSwirled ? 'Swirled ✓' : 'Pending',
                    ok: state.mkttnInIncubator,
                  },
                  {
                    label: isAr ? 'تخطيط وحضن XLD' : 'XLD Streak & Incubation',
                    val: state.xldIncubated ? '24 h ✓' : `${state.xldStreakPct}%`,
                    ok: state.xldIncubated,
                  },
                  {
                    label: isAr ? 'شريط التأكيد (TSI/Urea/LDC)' : 'Confirmation Strip',
                    val: state.confirmationRun ? (isAr ? 'مكتمل ✓' : 'Complete ✓') : isAr ? 'لم يُجرَ بعد' : 'Not run',
                    ok: state.confirmationRun,
                  },
                ].map((row) => (
                  <div
                    key={row.label}
                    className={`p-2.5 rounded-xl border ${
                      row.ok ? 'bg-emerald-50 border-emerald-200' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="text-[11px] text-slate-500 font-bold">{row.label}</div>
                    <div className="font-extrabold text-slate-900 mt-0.5" dir="ltr">
                      {row.val}
                    </div>
                  </div>
                ))}
              </div>
              {state.violations.length > 0 && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 space-y-1">
                  <div className="text-xs font-extrabold text-rose-900">
                    {isAr ? 'مخالفات البروتوكول المسجّلة:' : 'Recorded SOP Violations:'}
                  </div>
                  {state.violations.map((v) => (
                    <div key={v.code} className="text-xs text-rose-800">
                      • {v.label[lang]} (−{v.points})
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

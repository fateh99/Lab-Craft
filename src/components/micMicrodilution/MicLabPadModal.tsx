import React from 'react';
import { BookOpen, FlaskConical, ShieldCheck, X } from 'lucide-react';
import { MIC_TRACKS, MicMicrodilutionState } from '../../engine/micMicrodilutionEngine';
import { useI18n } from '../../i18n/I18nContext';

export interface MicLabPadModalProps {
  open: boolean;
  onClose: () => void;
  state: MicMicrodilutionState;
}

/**
 * Concise bilingual CLSI M07 & CLSI M100 Broth Microdilution LabPad Reference Card:
 * CAMHB prep, 0.5 McFarland -> 5×10⁵ CFU/mL math, 2× stock halving, GC/SC rules,
 * CLSI M100 S/I/R breakpoint tables, and MIC vs. MBC distinction.
 */
export function MicLabPadModal({ open, onClose, state }: MicLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  if (!open) return null;

  const track = MIC_TRACKS[state.trackId];

  return (
    <div
      data-testid="mic-labpad-modal"
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
    >
      <div className="w-full max-w-2xl max-h-[88dvh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="shrink-0 bg-slate-900 text-white px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-5 h-5 text-teal-400 shrink-0" />
            <h2 className="text-sm sm:text-base font-black truncate">
              {isAr
                ? 'مرجع LabPad · التخفيف الميكروي في المرق MIC (CLSI M07 / M100)'
                : 'LabPad Reference · Broth Microdilution MIC (CLSI M07 / M100)'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs sm:text-sm text-slate-800">
          {/* Active Track Banner */}
          <div className="rounded-xl bg-teal-50 border border-teal-200 px-3.5 py-2.5 flex items-center justify-between gap-2">
            <span className="font-black text-teal-950">{track.title[lang]}</span>
            <span className="font-mono font-black text-teal-800 text-xs shrink-0" dir="ltr">
              QC: {track.qcStrain}
            </span>
          </div>

          {/* Section 1: CAMHB, 0.5 McFarland -> 5×10⁵ CFU/mL & 2× Stock Math */}
          <section className="space-y-2">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
              <FlaskConical className="w-4 h-4 text-teal-600" />
              <span>
                {isAr
                  ? '١. وسط CAMHB ومعادلة التلقيح (5 × 10⁵ CFU/mL) وتنصيف المضاد 2×'
                  : '1. CAMHB Broth, 5 × 10⁵ CFU/mL Inoculum Math & 2× Stock Halving'}
              </span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 space-y-1">
                <div className="font-mono font-black text-sky-900 text-xs" dir="ltr">
                  0.5 McFarland (~1.5×10⁸) → 1:150 → 1×10⁶ CFU/mL
                </div>
                <p className="text-slate-700 leading-relaxed">
                  {isAr
                    ? 'إضافة 50 µL من المعلّق الجرثومي (1×10⁶ CFU/mL) إلى 50 µL من المرق يُنتج حجماً نهائياً 100 µL بكثافة قياسية دقيقة 5 × 10⁵ CFU/mL.'
                    : 'Adding 50 µL of 1×10⁶ CFU/mL inoculum to 50 µL broth gives 100 µL final volume at the exact CLSI M07 target of 5 × 10⁵ CFU/mL.'}
                </p>
              </div>
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-1">
                <div className="font-mono font-black text-amber-900 text-xs" dir="ltr">
                  2× Stock (64 → 0.125) ÷ 2 = 32 → 0.06 µg/mL
                </div>
                <p className="text-slate-700 leading-relaxed">
                  {isAr
                    ? 'نحضّر المضاد بتركيز مضاعف (2×) لأن إضافة 50 µL من اللقاح الجرثومي تنصّف التركيز فوراً ليطابق التراكيز النهائية الدقيقة؛ ويُتخلّص من آخر 50 µL من A10 في النفايات لتوحيد الحجم.'
                    : 'Antibiotic is serially diluted at 2× strength because adding 50 µL inoculum cuts concentrations exactly in half (32 → 0.06 µg/mL). Discard the final 50 µL from A10 to waste.'}
                </p>
              </div>
            </div>
          </section>

          {/* Section 2: Mandatory GC & SC Control Rules */}
          <section className="space-y-2">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>
                {isAr
                  ? '٢. شواهد ضبط الجودة الإلزامية (GC و SC) وجدول CLSI M100'
                  : '2. Mandatory QC Controls (GC / SC) & CLSI M100 Breakpoints'}
              </span>
            </h3>
            <ul className="space-y-1.5 text-slate-700 leading-relaxed list-disc list-inside">
              <li>
                <strong className="text-slate-900">A11 (GC — Growth Control):</strong>{' '}
                {isAr
                  ? '50 µL CAMHB + 50 µL لقاح جرثومي دون مضاد حيوي — يجب أن يظهر زر نمو واضح (+) وإلا يُلغى الاختبار.'
                  : '50 µL CAMHB + 50 µL inoculum with ZERO antibiotic — must show a clear bacterial button (+) or the run is invalid.'}
              </li>
              <li>
                <strong className="text-slate-900">A12 (SC — Sterility Control):</strong>{' '}
                {isAr
                  ? '100 µL CAMHB فقط دون جراثيم — يجب أن يبقى رائقاً تماماً (−)؛ أي تعكّر يعني تلوث الوسط ورفض التجربة.'
                  : '100 µL CAMHB only (no bacteria) — must remain crystal clear (−); turbidity proves contamination and invalidates the run.'}
              </li>
            </ul>

            {/* CLSI M100 Table */}
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-slate-100 text-slate-800 font-black">
                  <tr>
                    <th className="p-2 text-start">{isAr ? 'الجرثوم / المضاد' : 'Organism / Agent'}</th>
                    <th className="p-2 text-center" dir="ltr">S</th>
                    <th className="p-2 text-center" dir="ltr">I</th>
                    <th className="p-2 text-center" dir="ltr">R</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono">
                  <tr>
                    <td className="p-2 font-sans font-bold text-slate-900">S. aureus / Vancomycin (24 h)</td>
                    <td className="p-2 text-center text-emerald-700 font-black" dir="ltr">≤ 2</td>
                    <td className="p-2 text-center text-amber-700 font-black" dir="ltr">4–8</td>
                    <td className="p-2 text-center text-rose-700 font-black" dir="ltr">≥ 16</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-sans font-bold text-slate-900">E. coli / Meropenem (16–20 h)</td>
                    <td className="p-2 text-center text-emerald-700 font-black" dir="ltr">≤ 1</td>
                    <td className="p-2 text-center text-amber-700 font-black" dir="ltr">2</td>
                    <td className="p-2 text-center text-rose-700 font-black" dir="ltr">≥ 4</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Section 3: MIC vs. MBC */}
          <section className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
            <div className="font-black text-slate-900">
              {isAr ? '٣. الفرق بين MIC و MBC (التركيز المثبّط مقابل القاتل):' : '3. MIC vs. MBC (Inhibitory vs. Bactericidal):'}
            </div>
            <p className="text-slate-700 leading-relaxed">
              {isAr
                ? 'التركيز المثبّط الأصغري (MIC) هو أقل تركيز يمنع النمو المرئي (أقل بئر رائق)، بينما التركيز القاتل الأصغري (MBC) هو أقل تركيز يقتل ≥ 99.9% من الجراثيم ويُقاس بإعادة زرع الآبار الرائقة على وسط آغار صلب خالٍ من المضاد الحيوي.'
                : 'MIC (Minimum Inhibitory Concentration) is the lowest concentration preventing visible growth (lowest clear well). MBC (Minimum Bactericidal Concentration) is the lowest concentration killing ≥ 99.9% of cells, determined by subculturing clear wells onto antibiotic-free agar.'}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

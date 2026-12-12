import React from 'react';
import { BookOpen, ShieldCheck, Wind, X } from 'lucide-react';
import {
  CLEANROOM_ZONES,
  CleanroomZoneId,
  ISO_ANNEX1_REFERENCE_TABLE,
} from '../../engine/cleanroomEmEngine';
import { useI18n } from '../../i18n/I18nContext';

interface CleanroomLabPadModalProps {
  open: boolean;
  onClose: () => void;
  zoneId: CleanroomZoneId;
}

export function CleanroomLabPadModal({
  open,
  onClose,
  zoneId,
}: CleanroomLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const activeZone = CLEANROOM_ZONES[zoneId];

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div
        data-testid="cleanroom-labpad-modal"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88dvh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="shrink-0 px-4 sm:px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="w-5 h-5 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black truncate">
                {isAr
                  ? 'دليل LabPad — المراقبة البيئية للغرف النظيفة (USP <1116> / EU GMP Annex 1)'
                  : 'LabPad — Cleanroom Environmental Monitoring (USP <1116> / EU GMP Annex 1)'}
              </h2>
              <p className="text-[11px] text-slate-300 truncate" dir="ltr">
                ISO 14644-1 · Active Zone: {activeZone.shortCode} · ΔP +{activeZone.differentialPressurePa} Pa
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            data-testid="cleanroom-labpad-close"
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-5 text-xs sm:text-sm text-slate-700">
          {/* Section 1: ISO 5-8 / EU GMP Grade A-D Table */}
          <section className="space-y-2">
            <div className="flex items-center gap-2 text-slate-900 font-black">
              <ShieldCheck className="w-4 h-4 text-teal-600" />
              <h3>
                {isAr
                  ? '١. جدول تصنيف الغرف النظيفة (ISO 5–8 / EU GMP Grades A–D) وحدود USP <1116> و Annex 1'
                  : '1. Cleanroom Classifications (ISO 5–8 / EU GMP Grades A–D) & Compendial Limits'}
              </h3>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-[11px] sm:text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white">
                    <th className="py-2 px-2.5 text-start font-bold">EU GMP</th>
                    <th className="py-2 px-2 text-center font-bold">ISO 14644</th>
                    <th className="py-2 px-2 text-center font-bold">USP &lt;1116&gt; CRR</th>
                    <th className="py-2 px-2 text-center font-bold">Active Air</th>
                    <th className="py-2 px-2 text-center font-bold">Settle (4 h)</th>
                    <th className="py-2 px-2 text-center font-bold">RODAC</th>
                    <th className="py-2 px-2 text-center font-bold" dir="ltr">5-Finger Glove</th>
                  </tr>
                </thead>
                <tbody>
                  {ISO_ANNEX1_REFERENCE_TABLE.map((row) => (
                    <tr key={row.grade} className="border-t border-slate-100 even:bg-slate-50/70">
                      <td className="py-2 px-2.5 font-black text-slate-900" dir="ltr">
                        {row.grade}
                      </td>
                      <td className="py-2 px-2 text-center font-mono font-bold text-sky-700" dir="ltr">
                        {row.iso}
                      </td>
                      <td className="py-2 px-2 text-center font-mono font-bold text-teal-700" dir="ltr">
                        {row.crr}
                      </td>
                      <td className="py-2 px-2 text-center font-mono" dir="ltr">
                        {row.activeAir}
                      </td>
                      <td className="py-2 px-2 text-center font-mono" dir="ltr">
                        {row.settle}
                      </td>
                      <td className="py-2 px-2 text-center font-mono" dir="ltr">
                        {row.rodac}
                      </td>
                      <td className="py-2 px-2 text-center font-mono" dir="ltr">
                        {row.glove}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-950 font-mono text-[11px] sm:text-xs" dir="ltr">
              USP &lt;1116&gt; CRR (%) = (Positive Samples with ≥ 1 CFU ÷ Total Samples Collected) × 100
            </div>
          </section>

          {/* Section 2: 4 Sampling Methods & Neutralizers */}
          <section className="space-y-2">
            <h3 className="font-black text-slate-900">
              {isAr
                ? '٢. طرق المراقبة الميكروبيولوجية الأربع (EM Sampling Methods)'
                : '2. Four Core Viable Environmental Monitoring Methods'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <div className="font-black text-sky-800">
                  {isAr ? 'الهواء النشط (Active Air — 1000 L / 1 m³)' : 'Active Air Impaction (1000 L / 1 m³)'}
                </div>
                <p className="text-xs leading-relaxed">
                  {isAr
                    ? 'تسحب ساحبة الهواء النشط 1000 لتر (1 م³) عبر رأس فولاذي مثقّب (300 ثقب) لتصطدم الميكروبات بسطح طبق 90 mm TSA.'
                    : 'An impaction air sampler draws 1000 L (1 m³) through a 300-hole perforated stainless steel head directly onto a 90 mm TSA plate.'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <div className="font-black text-sky-800">
                  {isAr ? 'الأطباق الترسيبية (Settle Plates — 4 ساعات)' : 'Passive Settle Plates (4 h Exposure)'}
                </div>
                <p className="text-xs leading-relaxed">
                  {isAr
                    ? 'طبق 90 mm TSA مكشوف بجوار القوارير المفتوحة لحد أقصى 4 ساعات (لتفادي جفاف الآغار) دون قطع مسار الهواء الأولي (First Air).'
                    : 'Open 90 mm TSA plate exposed beside open filling vials for up to 4 hours (preventing agar desiccation) without obstructing First Air.'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <div className="font-black text-teal-800">
                  {isAr ? 'أطباق التلامس المحدّبة RODAC + محيّدات' : 'Convex 55 mm RODAC + Neutralizers'}
                </div>
                <p className="text-xs leading-relaxed">
                  {isAr
                    ? 'تحتوي TSA + Lecithin & Polysorbate 80 لتحييد بقايا المطهرات. تُضغط عمودياً بثبات لـ 5–10 ثوانٍ دون تدوير، ويتبعها مسح إلزامي بـ 70% IPA.'
                    : 'Contains TSA + Lecithin & Polysorbate 80 to neutralize sanitizer residues. Press straight down steadily for 5–10 s without twisting, then immediately wipe the spot with sterile 70% IPA.'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <div className="font-black text-teal-800">
                  {isAr ? 'بصمة القفازات (5-Finger Glove Print)' : 'Personnel 5-Finger Glove Print'}
                </div>
                <p className="text-xs leading-relaxed">
                  {isAr
                    ? 'تُضغط أطراف الأصابع الخمسة (الإبهام حتى الخنصر) في نهاية التدخل العقيم وقبل استخدام معقّم اليدين لتقييم تقنية المشغّل.'
                    : 'Roll all 5 gloved fingertips (Thumb to Little) onto 90 mm TSA at the end of an aseptic intervention BEFORE applying hand sanitizer.'}
                </p>
              </div>
            </div>
          </section>

          {/* Section 3: First Air, Dual-Temp Incubation & Flora CAPA */}
          <section className="space-y-2">
            <div className="flex items-center gap-2 text-slate-900 font-black">
              <Wind className="w-4 h-4 text-sky-600" />
              <h3>
                {isAr
                  ? '٣. حماية الهواء الأولي (First Air) والحضن ثنائي الحرارة وتوجيه CAPA'
                  : '3. First Air Protection, Dual-Temp Incubation & Flora-Driven CAPA'}
              </h3>
            </div>
            <ul className="space-y-1.5 list-disc ps-5 text-xs leading-relaxed">
              <li>
                <strong>{isAr ? 'الهواء الأولي (First Air):' : 'First Air Rule:'}</strong>{' '}
                {isAr
                  ? 'الهواء الخارج مباشرة من مرشح HEPA بسرعة 0.45 m/s يجب ألا يمر فوق يد المشغّل أو طبق قبل وصوله للقوارير العقيمة المفتوحة.'
                  : 'Filtered laminar air (0.45 m/s) leaving the HEPA face must reach open sterile containers unobstructed by hands, lids, or sampling heads.'}
              </li>
              <li>
                <strong>{isAr ? 'الحضن المتسلسل ثنائي الحرارة:' : 'Dual-Temperature Sequential Incubation:'}</strong>{' '}
                {isAr
                  ? 'تُحضن الأطباق عند 30–35 °C لمدة 48–72 ساعة لاستعادة البكتيريا ثم عند 20–25 °C لمدة 72 ساعة إضافية لاستعادة الخمائر والأعفان (أو العكس وفق التحقق المعتمد).'
                  : 'Incubate at 30–35 °C for 48–72 h for mesophilic bacteria followed by 20–25 °C for 72 h for yeasts and molds (total 5–7 days).'}
              </li>
              <li>
                <strong>{isAr ? 'الفلورا الجلدية مقابل الأبواغ:' : 'Human Skin Flora vs. Sporeformers:'}</strong>{' '}
                {isAr
                  ? 'ظهور Staphylococcus epidermidis يشير لتقنية الارتداء والقفازات، بينما ظهور Bacillus spp. أو Aspergillus يستوجب تعقيماً بمبيد بوغي (Sporicide) لأن كحول 70% IPA لا يقتل الأبواغ.'
                  : 'Staphylococcus epidermidis points to operator gowning/technique gaps, whereas Bacillus spp. or Aspergillus mold demands sporicidal decontamination (70% IPA does not kill bacterial spores).'}
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

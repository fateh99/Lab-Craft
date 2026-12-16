import React from 'react';
import { BookOpen, X, Droplets, FlaskConical, ShieldCheck, Thermometer } from 'lucide-react';
import { Language } from '../../types/lab';

interface Bod5LabPadModalProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
}

export const Bod5LabPadModal: React.FC<Bod5LabPadModalProps> = ({
  open,
  lang,
  onClose,
}) => {
  if (!open) return null;
  const isAr = lang === 'ar';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88dvh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="shrink-0 px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-sky-400 shrink-0" />
            <div>
              <h2 className="text-sm sm:text-base font-extrabold leading-tight">
                {isAr
                  ? 'دليل LabPad — الأكسجين الحيوي المستهلَك (BOD₅)'
                  : 'LabPad Reference — 5-Day Biochemical Oxygen Demand (BOD₅)'}
              </h2>
              <p className="text-[11px] text-slate-300 font-mono">
                APHA Standard Methods 5210B • ISO 5815-1
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
          {/* 1. Why 20 °C Dark 5-Day Incubation */}
          <section className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 font-extrabold text-slate-900">
              <Thermometer className="w-4 h-4 text-sky-600 shrink-0" />
              <span>
                {isAr
                  ? 'لماذا الحضن المظلم 5 أيام عند 20 ± 1 °C؟'
                  : 'Why Standardized 5-Day Dark Incubation at 20 ± 1 °C?'}
              </span>
            </div>
            <p>
              {isAr
                ? 'تقيس طريقة APHA 5210B كمية الأكسجين المذاب التي تستهلكها البكتيريا الهوائية أثناء أكسدة المادة العضوية القابلة للتحلل الحيوي. خلال 5 أيام عند 20 °C يتأكسد قرابة 65–70% من الحمل العضوي الكربوني قبل بدء النترتة المزعجة. أما الظلام التام (0 lux) فإلزامي لمنع الطحالب من البناء الضوئي وإنتاج أكسجين إضافي يُفسد القراءة.'
                : 'APHA 5210B quantifies dissolved oxygen consumed by aerobic microorganisms oxidizing biodegradable organic matter. Five days at 20 °C captures ~65–70% of carbonaceous oxidation while limiting nitrogenous interference. Total darkness (0 lux) prevents algal photosynthesis from generating oxygen inside the bottle.'}
            </p>
          </section>

          {/* 2. Flared-Neck Water Seal & Air-Free Stoppering */}
          <section className="rounded-xl bg-sky-50/70 border border-sky-200 p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 font-extrabold text-sky-900">
              <Droplets className="w-4 h-4 text-sky-600 shrink-0" />
              <span>
                {isAr
                  ? 'الطوق الزجاجي المتسع والختم المائي (Flared-Collar Water Seal)'
                  : 'Flared-Collar Water Seal & Bubble-Free Stoppering'}
              </span>
            </div>
            <p>
              {isAr
                ? 'تمتاز قوارير BOD سعة 300 mL بسدادة زجاجية مصنفرة وطوق علوي متسع يُملأ بالماء المقطر ويُغطّى بغطاء منع التبخر. يمنع هذا الختم المائي تسرب الأكسجين الجوي إلى داخل القارورة طوال 5 أيام، كما يجب إغلاق القارورة خالية تماماً من أي فقاعة هواء لأن الهواء يحتوي ~21% أكسجين.'
                : '300 mL BOD bottles use a ground-glass tapered stopper seated inside a flared collar filled with distilled water and topped with an evaporation over-cap. This water seal blocks atmospheric oxygen ingress over 5 days, while bubble-free filling prevents trapped air (~21% O₂) from biasing DO₅ upward.'}
            </p>
          </section>

          {/* 3. Three APHA 5210B Validity Criteria */}
          <section className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 font-extrabold text-emerald-900">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {isAr ? 'شروط صلاحية الاختبار الثلاثة (APHA 5210B)' : '3 Mandatory APHA 5210B Validity Gates'}
              </span>
            </div>
            <ul className="list-disc ps-5 space-y-1">
              <li>
                {isAr
                  ? 'شاهد ماء التخفيف (Blank): يجب ألا يتجاوز النقص 0.20 mg/L (وإلا فإن ماء التخفيف أو القوارير ملوثة).'
                  : 'Dilution Water Blank: DO₁ − DO₅ ≤ 0.20 mg/L (otherwise dilution water or glassware is contaminated).'}
              </li>
              <li>
                {isAr
                  ? 'النقص في العينة: يجب أن يبلغ DO₁ − DO₅ ≥ 2.0 mg/L (أقل من ذلك يعني تخفيفاً مفرطاً ودقة منخفضة).'
                  : 'Minimum Depletion: DO₁ − DO₅ ≥ 2.0 mg/L (below this indicates over-dilution / poor precision).'}
              </li>
              <li>
                {isAr
                  ? 'الأكسجين المتبقي: يجب أن يبقى DO₅ ≥ 1.0 mg/L (أقل من ذلك يعني نضوب الأكسجين وتخفيفاً غير كافٍ).'
                  : 'Minimum Residual DO: DO₅ ≥ 1.0 mg/L (below this indicates oxygen exhaustion — needs higher dilution).'}
              </li>
            </ul>
          </section>

          {/* 4. Unseeded vs Seeded Equations, ATU & GGA */}
          <section className="rounded-xl bg-slate-900 text-slate-100 p-3.5 space-y-2 font-mono text-xs">
            <div className="flex items-center gap-2 font-sans font-extrabold text-white text-sm">
              <FlaskConical className="w-4 h-4 text-teal-400 shrink-0" />
              <span>{isAr ? 'المعادلات القياسية وضبط الجودة (Seeded / CBOD₅ / GGA)' : 'Equations & QA/QC Controls (Seeded / CBOD₅ / GGA)'}</span>
            </div>
            <div dir="ltr" className="space-y-1">
              <div className="text-sky-300">P = V_sample (mL) / 300 mL</div>
              <div className="text-teal-300">Unseeded BOD₅ = (DO₁ − DO₅) / P</div>
              <div className="text-amber-300">Seeded BOD₅ = [(DO₁ − DO₅) − (B₁ − B₅) × f] / P</div>
            </div>
            <p className="font-sans text-slate-300 text-xs">
              {isAr
                ? '• يُضاف لقاح بكتيري (Seed) عند فحص مياه معقّمة أو صناعية فقيرة بالميكروبات.\n• يُضاف مثبط النترتة ATU (أليل ثيوريا) لقياس CBOD₅ الكربوني فقط.\n• يُستخدم محلول الجلوكوز–حمض الجلوتاميك (GGA) للتحقق من دقة النظام ضمن 198 ± 30.5 mg/L.'
                : '• Microbial seed is added for chlorinated/sterile industrial effluents lacking active biomass. • Allylthiourea (ATU) suppresses nitrification for Carbonaceous BOD₅ (CBOD₅). • Glucose-Glutamic Acid (GGA) QC standard must recover 198 ± 30.5 mg/L.'}
            </p>
          </section>

          {/* 5. Typical BOD5 Ranges Table */}
          <section className="rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-3.5 py-2 bg-slate-100 font-extrabold text-slate-800">
              {isAr ? 'القيم المرجعية النموذجية لـ BOD₅ في المياه' : 'Typical Environmental BOD₅ Reference Ranges'}
            </div>
            <table className="w-full text-xs">
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <td className="px-3.5 py-2 font-semibold text-slate-800">
                    {isAr ? 'مياه الشرب / أنهار نقية جداً' : 'Drinking Water / Pristine River'}
                  </td>
                  <td className="px-3.5 py-2 font-mono font-bold text-emerald-700" dir="ltr">
                    &lt; 2 – 5 mg/L
                  </td>
                </tr>
                <tr>
                  <td className="px-3.5 py-2 font-semibold text-slate-800">
                    {isAr ? 'صرف صحي معالَج ثانوياً (حد التصريف)' : 'Secondary Treated Effluent (Discharge Limit)'}
                  </td>
                  <td className="px-3.5 py-2 font-mono font-bold text-sky-700" dir="ltr">
                    ≤ 30 mg/L
                  </td>
                </tr>
                <tr>
                  <td className="px-3.5 py-2 font-semibold text-slate-800">
                    {isAr ? 'مياه صرف منزلي خام' : 'Untreated Municipal Wastewater'}
                  </td>
                  <td className="px-3.5 py-2 font-mono font-bold text-amber-700" dir="ltr">
                    150 – 350 mg/L
                  </td>
                </tr>
                <tr>
                  <td className="px-3.5 py-2 font-semibold text-slate-800">
                    {isAr ? 'مياه صرف صناعي ثقيل (أغذية / ورق / ألبان)' : 'Heavy Industrial Wastewater (Food / Dairy / Pulp)'}
                  </td>
                  <td className="px-3.5 py-2 font-mono font-bold text-rose-700" dir="ltr">
                    &gt; 300 – 2,000+ mg/L
                  </td>
                </tr>
              </tbody>
            </table>
          </section>
        </div>
      </div>
    </div>
  );
};

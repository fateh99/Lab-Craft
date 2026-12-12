import React, { useState } from 'react';
import { BookOpen, FlaskConical, ShieldCheck, X } from 'lucide-react';
import {
  COSMETIC_MATRICES,
  CosmeticMatrixId,
  ISO_11930_ALL_STRAINS,
} from '../../engine/cosmeticsChallengeEngine';
import { useI18n } from '../../i18n/I18nContext';

interface CosmeticsLabPadModalProps {
  open: boolean;
  onClose: () => void;
  matrixId: CosmeticMatrixId;
}

export function CosmeticsLabPadModal({
  open,
  onClose,
  matrixId,
}: CosmeticsLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<'strains' | 'criteria' | 'neutralizer'>('strains');

  if (!open) return null;

  const matrix = COSMETIC_MATRICES[matrixId];

  return (
    <div
      data-testid="cosmetics-labpad-modal"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[88dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="shrink-0 bg-slate-900 text-white px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-teal-400" />
            <div>
              <h2 className="text-sm sm:text-base font-black">
                {isAr
                  ? 'دليل LabPad — اختبار فعالية الحفظ لمستحضرات التجميل (ISO 11930:2019)'
                  : 'LabPad Reference — Cosmetics Preservative Efficacy (ISO 11930:2019)'}
              </h2>
              <p className="text-[11px] text-slate-300">
                {matrix.title[lang]}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            data-testid="cosmetics-labpad-close-btn"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="shrink-0 bg-slate-100 border-b border-slate-200 px-3 py-2 flex gap-1.5 overflow-x-auto">
          {[
            { id: 'strains' as const, label: isAr ? 'السلالات الخمس (ATCC)' : '5 Official ATCC Strains' },
            { id: 'criteria' as const, label: isAr ? 'المعيار A و B مقابل USP <51>' : 'Criterion A & B vs. USP <51>' },
            { id: 'neutralizer' as const, label: isAr ? 'التحييد (Eugon LT 100)' : 'Eugon LT 100 Neutralization' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap cursor-pointer ${
                tab === t.id
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 text-xs sm:text-sm text-slate-700">
          {tab === 'strains' && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-950 text-xs leading-relaxed">
                {isAr
                  ? 'يشترط المعيار الدولي ISO 11930:2019 تحدّي المستحضر التجميلي بخمس سلالات قياسية منفصلة بنسبة لقاح لا تتجاوز ١٪ من وزن المستحضر (200 µL لكل 20 g) للحفاظ على ثبات المستحلب: 10⁵–10⁶ CFU/g للبكتيريا و 10⁴–10⁵ CFU/g للخميرة والعفن.'
                  : 'ISO 11930:2019 requires challenging each cosmetic formulation separately with 5 reference strains using an inoculum volume ≤ 1% w/w (200 µL per 20 g) to preserve emulsion integrity: 10⁵–10⁶ CFU/g for bacteria and 10⁴–10⁵ CFU/g for yeast and mold.'}
              </div>

              <div className="space-y-2">
                {ISO_11930_ALL_STRAINS.map((s) => (
                  <div
                    key={s.id}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                  >
                    <div>
                      <div className="font-black text-slate-900 flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                          style={{ backgroundColor: s.colorHex }}
                        />
                        <span dir="ltr">
                          <em>{s.species}</em> ({s.atccCode})
                        </span>
                        {s.isActiveBenchRepresentative && (
                          <span className="px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 text-[10px] font-black">
                            {isAr ? 'ممثّل المنصة' : 'Bench Rep'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">{s.role[lang]}</p>
                    </div>
                    <div className="shrink-0 text-end font-mono text-[11px]" dir="ltr">
                      <div className="font-black text-slate-800">{s.targetInoculumLabel}</div>
                      <div className="text-slate-500">
                        {s.agarMedium} · {s.incubationTempC}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'criteria' && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5">
                <div className="font-black text-emerald-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  <span>{isAr ? 'المعيار A مقابل المعيار B (ISO 11930)' : 'Criterion A vs. Criterion B (ISO 11930)'}</span>
                </div>
                <p className="text-xs leading-relaxed text-emerald-950">
                  {isAr
                    ? '• المعيار A (الحماية الذاتية): يتطلب تخفيضاً سريعاً بحلول اليوم السابع (≥ 3 لوغ للبكتيريا و ≥ 1 لوغ للخميرة) و ≥ 1 لوغ للعفن في اليوم ٢٨ مع عدم زيادة (NI ≤ +0.5 لوغ).\n• المعيار B (الحماية المشروطة): يقبل تخفيض البكتيريا ≥ 3 لوغ والخميرة ≥ 1 لوغ بحلول اليوم ١٤ مع NI للعفن في اليومين ١٤ و ٢٨ — بشرط وجود تحليل مخاطر ميكروبيولوجي وتغليف واقٍ مثل المضخات الخالية من الهواء (Airless Pump).'
                    : '• Criterion A (Standalone): Rapid kill by Day 7 (≥ 3 log bacteria, ≥ 1 log yeast) and ≥ 1 log mold reduction at Day 28 with No Increase (NI ≤ +0.5 log).\n• Criterion B (Conditional): Allows Day 14 targets (≥ 3 log bacteria, ≥ 1 log yeast) and mold stasis (NI at T14 & T28) — permitted ONLY when paired with a documented Microbiological Risk Analysis and protective packaging (e.g., Airless Pump dispenser).'}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5">
                <div className="font-black text-amber-900">
                  {isAr ? 'الفرق بين ISO 11930 (مستحضرات التجميل) و USP <51> (الأدوية)' : 'ISO 11930 (Cosmetics) vs. USP <51> (Pharmaceuticals)'}
                </div>
                <p className="text-xs leading-relaxed text-amber-950">
                  {isAr
                    ? 'تُصنّف USP <51> المنتجات الدوائية إلى 4 فئات (حقنية، موضعية، فموية، مضادات حموضة) بحدود ثابتة، بينما صُمّم ISO 11930 خصيصاً لمستحضرات التجميل بإضافة مسار المعيار B الذي يربط بين فعالية الحفظ وتصميم العبوة الواقية وتقييم مخاطر الاستخدام اليومي.'
                    : 'USP <51> categorizes drug products into 4 strict pharmaceutical categories without packaging-compensated flexibility, whereas ISO 11930 is purpose-built for cosmetics — explicitly linking Criterion B acceptance to risk analysis, GMP, and protective Airless packaging.'}
                </p>
              </div>
            </div>
          )}

          {tab === 'neutralizer' && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 space-y-1.5">
                <div className="font-black text-teal-900 flex items-center gap-1.5">
                  <FlaskConical className="w-4 h-4" />
                  <span>{isAr ? 'لماذا يُحظر الزرع المباشر بدون Eugon LT 100؟' : 'Why Is Direct Plating Without Eugon LT 100 Forbidden?'}</span>
                </div>
                <p className="text-xs leading-relaxed text-teal-950">
                  {isAr
                    ? 'إذا نُقل الكريم أو الشامبو مباشرة إلى طبق الأجار، تستمر المواد الحافظة وخافضات التوتر السطحي في تثبيط البكتيريا الحية فوق الأجار، مما يعطي نتيجة سلبية كاذبة (False-Negative Bacteriostasis). يحتوي مرق Eugon LT 100 على Polysorbate 80 (Tween 80) والليسيثين (Lecithin) لتحييد الحوافظ، مع خرز زجاجي لكسر المستحلب الدهني وتحرير الخلايا الميكروبية.'
                    : 'Plating raw cream or shampoo directly onto agar carries residual preservatives and surfactants onto the plate, causing bacteriostasis and dangerous false-negative zero counts. Eugon LT 100 broth combines Polysorbate 80 (Tween 80) and Lecithin to chemically neutralize preservatives, plus glass beads to shear lipid emulsions and release viable cells.'}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-100 border border-slate-200 text-xs leading-relaxed">
                <strong>{isAr ? 'ملاحظة المصفوفة الحالية:' : 'Current Matrix Note:'}</strong>{' '}
                {matrix.neutralizerNote[lang]}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

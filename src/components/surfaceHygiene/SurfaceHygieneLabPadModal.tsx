import React, { useState } from 'react';
import { BookOpen, ClipboardList, FlaskConical, ShieldCheck, X } from 'lucide-react';
import {
  SURFACE_INDUSTRIES,
  SURFACE_SCENARIOS,
  SurfaceHygieneState,
} from '../../engine/surfaceHygieneEngine';
import { useI18n } from '../../i18n/I18nContext';

export interface SurfaceHygieneLabPadModalProps {
  open: boolean;
  onClose: () => void;
  state: SurfaceHygieneState;
}

export function SurfaceHygieneLabPadModal({
  open,
  onClose,
  state,
}: SurfaceHygieneLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<'sop' | 'limits' | 'log'>('sop');

  if (!open) return null;

  const industry = SURFACE_INDUSTRIES[state.industryId];
  const scenario = SURFACE_SCENARIOS[state.scenarioId];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      data-testid="surface-labpad-modal"
    >
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[88dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-4 py-3 bg-slate-900 text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-5 h-5 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold truncate">
                {isAr
                  ? 'دليل LabPad — نظافة الأسطح (ISO 18593 & ATP)'
                  : 'LabPad Reference — Surface Hygiene (ISO 18593 & ATP)'}
              </h2>
              <p className="text-[11px] text-slate-300 truncate" dir="ltr">
                {industry.standardRef}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="shrink-0 px-3 pt-2.5 bg-slate-50 border-b border-slate-200 flex gap-1.5 overflow-x-auto">
          {[
            {
              id: 'sop' as const,
              icon: FlaskConical,
              label: isAr ? 'ISO 18593 والمعادلات' : 'ISO 18593 & Neutralizers',
            },
            {
              id: 'limits' as const,
              icon: ShieldCheck,
              label: isAr ? 'حدود ATP والزرع' : 'ATP vs. Culture Limits',
            },
            {
              id: 'log' as const,
              icon: ClipboardList,
              label: isAr ? 'سجل القياس الحي' : 'Live Assay Log',
            },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-t-xl text-xs font-extrabold border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-white border-sky-600 text-sky-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
          {tab === 'sop' && (
            <>
              <div className="rounded-xl bg-sky-50 border border-sky-200 p-3.5 space-y-1.5">
                <h3 className="font-extrabold text-sky-950">
                  {isAr
                    ? '١. قاعدة مساحة التحديد (10 × 10 سم = 100 سم²) والمسح المتقاطع'
                    : '1. Calibrated 10 × 10 cm (100 cm²) Template & 3-Pass Cross-Hatch'}
                </h3>
                <p>
                  {isAr
                    ? 'يُلزم معيار ISO 18593 بتحديد مساحة قياسية (100 سم²) باستخدام إطار معقّم قبل المسح، ثم تمرير المسحة بزاوية ~30° بثلاثة اتجاهات متعامدة (أفقي ← عمودي ← قطري) مع تدوير رأس المسحة لالتقاط الأغشية الحيوية.'
                    : 'ISO 18593 mandates delimiting a calibrated 100 cm² area before swabbing, then scrubbing at ~30° across three directional passes (Horizontal → Vertical → Diagonal) while rotating the swab tip to maximize recovery.'}
                </p>
              </div>

              <div className="rounded-xl bg-violet-50 border border-violet-200 p-3.5 space-y-1.5">
                <h3 className="font-extrabold text-violet-950">
                  {isAr
                    ? '٢. لماذا نستخدم مرق التعادل (D/E أو Letheen Broth) في الزرع الميكروبي؟'
                    : '2. Why Neutralizing Broth (D/E or Letheen) Is Mandatory'}
                </h3>
                <p>
                  {isAr
                    ? 'الأسطح المغسولة حديثاً تحتوي على آثار من المطهرات (كحول IPA 70%، مركبات الأمونيوم الرباعية QAC، أو حمض البيراسيتيك). بدون مرق التعادل، تستمر هذه البقايا بقتل الميكروبات داخل الأنبوب مما يُنتج نتائج سلبية كاذبة (False Negatives) خطيرة!'
                    : 'Freshly cleaned CIP surfaces carry sanitizer residues (70% IPA, QAC, Peracetic Acid). Without D/E or Letheen neutralizer, residual disinfectant continues killing viable cells in transit, causing dangerous false-negative culture results.'}
                </p>
              </div>

              <div className="rounded-xl bg-slate-900 text-slate-100 p-3.5 font-mono text-xs space-y-1" dir="ltr">
                <div className="text-amber-300 font-bold">
                  ATP Bioluminescence: ATP + Luciferin + O₂ —(Luciferase)→ Oxyluciferin + Light (RLU)
                </div>
                <div className="text-sky-300 font-bold">
                  ISO 18593: CFU / 100 cm² = CFU_plate × (10 mL / 1 mL) = CFU_plate × 10
                </div>
                <div className="text-emerald-300 font-bold">
                  Per cm²: CFU / cm² = (CFU / 100 cm²) ÷ 100
                </div>
              </div>
            </>
          )}

          {tab === 'limits' && (
            <>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-xs text-start border-collapse">
                  <thead className="bg-slate-100 text-slate-800">
                    <tr>
                      <th className="p-2.5 font-extrabold border-b border-slate-200">
                        {isAr ? 'القطاع / السطح' : 'Industry / Surface'}
                      </th>
                      <th className="p-2.5 font-extrabold border-b border-slate-200">
                        {isAr ? 'حدود ATP (RLU)' : 'ATP Limits (RLU)'}
                      </th>
                      <th className="p-2.5 font-extrabold border-b border-slate-200">
                        {isAr ? 'حدود الزرع (CFU/100 cm²)' : 'Culture Limits (CFU/100 cm²)'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="p-2.5 font-bold text-slate-900">
                        {SURFACE_INDUSTRIES.pharma.badge[lang]}
                        <div className="text-[11px] text-slate-500 font-mono" dir="ltr">
                          SS 316L · TSA
                        </div>
                      </td>
                      <td className="p-2.5 font-mono" dir="ltr">
                        <div className="text-emerald-700 font-bold">PASS ≤ 10</div>
                        <div className="text-amber-700 font-bold">CAUTION 11–30</div>
                        <div className="text-rose-700 font-bold">FAIL &gt; 30</div>
                      </td>
                      <td className="p-2.5 font-mono" dir="ltr">
                        <div className="text-emerald-700 font-bold">PASS ≤ 25</div>
                        <div className="text-amber-700 font-bold">CAUTION 26–50</div>
                        <div className="text-rose-700 font-bold">FAIL &gt; 50</div>
                      </td>
                    </tr>
                    <tr>
                      <td className="p-2.5 font-bold text-slate-900">
                        {SURFACE_INDUSTRIES.food.badge[lang]}
                        <div className="text-[11px] text-slate-500 font-mono" dir="ltr">
                          SS 304 · PCA
                        </div>
                      </td>
                      <td className="p-2.5 font-mono" dir="ltr">
                        <div className="text-emerald-700 font-bold">PASS ≤ 30</div>
                        <div className="text-amber-700 font-bold">CAUTION 31–100</div>
                        <div className="text-rose-700 font-bold">FAIL &gt; 100</div>
                      </td>
                      <td className="p-2.5 font-mono" dir="ltr">
                        <div className="text-emerald-700 font-bold">PASS &lt; 100</div>
                        <div className="text-amber-700 font-bold">CAUTION 100–500</div>
                        <div className="text-rose-700 font-bold">FAIL &gt; 500</div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-950">
                <strong>{isAr ? 'الفرق الجوهري:' : 'Key Distinction:'}</strong>{' '}
                {isAr
                  ? 'اختبار ATP يكشف التلوث العضوي والميكروبي خلال 15 ثانية قبل تشغيل الخط مباشرة، بينما الزرع الميكروبي (ISO 18593) يوثّق الأحياء الدقيقة الحية فقط بوحدة CFU/100 cm² بعد 48–72 ساعة من التحضين.'
                  : 'ATP detects total organic + microbial ATP in 15 seconds for immediate pre-op line release, whereas ISO 18593 culture enumerates viable colony-forming units (CFU/100 cm²) after 48–72 h incubation.'}
              </div>
            </>
          )}

          {tab === 'log' && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <div className="text-[11px] text-slate-500 font-bold">
                    {isAr ? 'رمز المحطة' : 'Station Lot'}
                  </div>
                  <div className="font-mono font-extrabold text-slate-900" dir="ltr">
                    {scenario.lotCode}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <div className="text-[11px] text-slate-500 font-bold">
                    {isAr ? 'تغطية المسح (100 cm²)' : 'Swab Coverage (100 cm²)'}
                  </div>
                  <div className="font-mono font-extrabold text-sky-800" dir="ltr">
                    {state.swabCoveragePct}%
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
                <div className="flex justify-between">
                  <span className="font-bold">{isAr ? 'إطار التحديد 10×10 سم' : '10×10 cm Template'}</span>
                  <span className={state.templatePlaced ? 'text-emerald-700 font-extrabold' : 'text-slate-400'}>
                    {state.templatePlaced ? '✓' : '—'}
                  </span>
                </div>
                {state.method === 'atp' ? (
                  <>
                    <div className="flex justify-between">
                      <span className="font-bold">{isAr ? 'كسر صمام ATP والرجّ' : 'ATP Snap-Valve & Shake'}</span>
                      <span className={state.atpMixed ? 'text-emerald-700 font-extrabold' : 'text-slate-400'}>
                        {state.atpMixed ? '100% ✓' : `${state.atpShakePct}%`}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-bold">{isAr ? 'قراءة Luminometer' : 'Luminometer Readout'}</span>
                      <span className="font-mono font-extrabold text-slate-900" dir="ltr">
                        {state.measuredRlu !== null ? `${state.measuredRlu} RLU` : '--'}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex justify-between">
                      <span className="font-bold">{isAr ? 'التعادل في 10 mL والزرع' : '10 mL Neutralizer & Spread'}</span>
                      <span className={state.culturePlateSpread ? 'text-emerald-700 font-extrabold' : 'text-slate-400'}>
                        {state.culturePlateSpread ? '100% ✓' : `${state.cultureSpreadPct}%`}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-bold">{isAr ? 'عدّ المستعمرات (طبق 1.0 mL)' : 'Plate Colony Count (1.0 mL)'}</span>
                      <span className="font-mono font-extrabold text-slate-900" dir="ltr">
                        {state.cultureCountRecorded !== null ? `${state.cultureCountRecorded} CFU` : '--'}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

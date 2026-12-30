import React from 'react';
import {
  USP81_WELL_SPECS,
  Usp81State,
  getUsp81Profile,
  isSeedAgarTempInSpec,
  isWeightInSpec,
} from '../../engine/usp81Engine';
import { useI18n } from '../../i18n/I18nContext';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

export interface Usp81LabPadModalProps {
  open: boolean;
  state: Usp81State;
  onClose: () => void;
}

const MathIso = ({ children }: { children: React.ReactNode }) => (
  <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-lab-mono">
    {children}
  </span>
);

export function Usp81LabPadModal({ open, state, onClose }: Usp81LabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const profile = getUsp81Profile(state.mode);

  const preparedDilutionsCount =
    (state.preparedStandards.S2 ? 1 : 0) +
    (state.preparedStandards.S1 ? 1 : 0) +
    (state.preparedStandards.U1 ? 1 : 0);

  const filledWellsCount = state.punchedWells.filter((w) => w.filledVolUl >= 100).length;

  const completedStepIds: string[] = [];
  if (
    isWeightInSpec(state.weighedMg, state.mode) &&
    preparedDilutionsCount === 3 &&
    isSeedAgarTempInSpec(state.agarInocTempC) &&
    state.punchedWells.length >= 4 &&
    filledWellsCount >= 4
  ) {
    completedStepIds.push('dose-2plus2-wells');
  }
  if (state.incubationComplete && state.invertedPlateHazardCount === 0) {
    completedStepIds.push('incubate-zones');
  }
  if (state.submitted) {
    completedStepIds.push('measure-compute-potency');
  }

  const extraMissionsSlot = (
    <div className="space-y-2.5 pt-1 text-xs">
      <div className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 font-extrabold text-sky-900">
        {isAr
          ? `${profile.drugAr} · ${profile.atccStrain} · ${profile.batchCode}`
          : `${profile.drugEn} · ${profile.atccStrain} · Batch ${profile.batchCode}`}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
          <div className="text-[11px] font-bold text-slate-500">
            {isAr ? 'الوزن المصحّح / المحلول الأم' : 'RS-Corrected Mass / Stock'}
          </div>
          <div dir="ltr" className="font-lab-mono text-sm font-extrabold text-slate-900 tabular-nums">
            {state.weighedMg.toFixed(1)}/{profile.targetWeightMg.toFixed(1)} mg · {state.stockConcUgPerMl.toFixed(1)} µg/mL
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            <MathIso>RS {profile.certifiedPotencyUgPerMg} µg/mg · LOD {profile.moisturePct}%</MathIso>
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
          <div className="text-[11px] font-bold text-slate-500">
            {isAr ? 'تحضير محاليل 2+2' : 'Prepared 2+2 Dilutions'}
          </div>
          <div dir="ltr" className="font-lab-mono text-sm font-extrabold text-slate-900 tabular-nums">
            {preparedDilutionsCount}/3 (S2 · S1 · U1)
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
          <div className="text-[11px] font-bold text-slate-500">
            {isAr ? 'حرارة الآغار / وضعية الطبق' : 'Seed Agar / Plate Position'}
          </div>
          <div dir="ltr" className="font-lab-mono text-xs font-extrabold text-slate-900 tabular-nums">
            {state.agarInocTempC.toFixed(1)} °C · {state.plateOrientation === 'upright' ? 'Flat Upright' : 'Inverted!'}
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
          <div className="text-[11px] font-bold text-slate-500">
            {isAr ? 'الآبار / التلوث / التباعد' : 'Wells / Carryover / Spacing'}
          </div>
          <div dir="ltr" className="font-lab-mono text-xs font-extrabold text-slate-900 tabular-nums">
            {filledWellsCount}/4 · {state.dilutionCarryoverCount + state.crossContaminationCount} · {state.spacingViolations}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
        <table className="w-full text-xs font-lab-mono">
          <thead className="bg-slate-100 text-slate-700 font-extrabold">
            <tr>
              <th className="py-2 px-3 text-start">{isAr ? 'البئر' : 'Well'}</th>
              <th className="py-2 px-3 text-start">{isAr ? 'التركيز' : 'Conc.'}</th>
              <th className="py-2 px-3 text-start">{isAr ? 'القطر (0.1 مم)' : 'Logged D (0.1 mm)'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-slate-800">
            {USP81_WELL_SPECS.map((spec) => (
              <tr key={spec.id}>
                <td className="py-2 px-3 font-extrabold">{spec.id}</td>
                <td className="py-2 px-3">
                  {spec.concUgPerMl} µg/mL {spec.isUnknown ? '(Lbl)' : ''}
                </td>
                <td className="py-2 px-3 font-bold tabular-nums">
                  {state.loggedMm[spec.id] !== null ? `${state.loggedMm[spec.id]!.toFixed(1)} mm` : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const extraTheorySlot = (
    <div className="space-y-3.5 text-xs">
      {/* Terminology Honesty Notice */}
      <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 text-[11px] leading-relaxed text-amber-950">
        <div className="font-extrabold mb-0.5">
          {isAr
            ? 'تنبيه منهجي: الفرق بين الأسطوانات وآبار الآغار'
            : 'Method Note: Cylinders vs. Punched Agar Wells'}
        </div>
        {isAr ? (
          <p>
            يعتمد دستور <MathIso>USP &lt;81&gt;</MathIso> رسمياً على <strong>الأسطوانات المعدنية أو الخزفية</strong> (
            <MathIso>Cylinder-Plate</MathIso>)، بينما تُعتمَد <strong>آبار الآغار المثقوبة</strong> (
            <MathIso>Punched Cavities / Wells · Ø 8 mm</MathIso>) صراحةً في دستور{' '}
            <MathIso>Ph. Eur. 2.7.2</MathIso> وفي تطبيقات ضبط الجودة المكافئة.
          </p>
        ) : (
          <p>
            <MathIso>USP &lt;81&gt;</MathIso> formally specifies <strong>stainless-steel or porcelain cylinders</strong> (cylinder-plate). <strong>Punched agar wells/cavities</strong> (Ø 8 mm) are explicitly recognized in <MathIso>Ph. Eur. 2.7.2</MathIso> and adapted QC bioassays.
          </p>
        )}
      </div>

      {/* Section Title: Step-by-Step Potency Equations */}
      <div className="rounded-2xl border border-sky-200 bg-sky-50/60 p-3 space-y-2.5">
        <h4 className="text-xs sm:text-sm font-extrabold text-sky-950">
          {isAr
            ? 'معادلات حساب الفعالية البيولوجية — خطوة بخطوة'
            : 'Potency Assay Equations — Step by Step'}
        </h4>

        {/* 1) Active Engine Equation: Ph. Eur. 2.7.2 2+2 */}
        <div className="rounded-xl bg-white border border-sky-200 p-2.5 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="font-extrabold text-sky-900">
              {isAr
                ? '1) المعادلة النشطة في المحاكاة: تصميم 2+2 المتوازي'
                : '1) Active Simulator Equation: 2+2 Parallel-Line'}
            </span>
            <span className="text-[10px] font-bold text-sky-700 bg-sky-100 px-1.5 py-0.5 rounded">
              <MathIso>Ph. Eur. 2.7.2</MathIso>
            </span>
          </div>
          <div
            dir="ltr"
            className="rounded-lg bg-slate-900 text-sky-100 px-2.5 py-2 font-lab-mono text-[11px] leading-relaxed overflow-x-auto [unicode-bidi:isolate] space-y-0.5"
          >
            <div>C_stock (µg/mL) = (W_mg × P_RS_µg/mg) / V_mL</div>
            <div>V = (U₁ + U₂) − (S₁ + S₂)   [Potency contrast]</div>
            <div>W = (U₂ − U₁) + (S₂ − S₁)   [Common slope]</div>
            <div>P = (U₂ − U₁) − (S₂ − S₁)   [Parallelism ≈ 0]</div>
            <div>I = log₁₀(D_H / D_L) = log₁₀(R)</div>
            <div>M = (V / W) × I   →   % Potency = 10^M × 100%</div>
          </div>
          <p className="text-[11px] text-slate-600 leading-relaxed">
            {isAr ? (
              <>
                ملاحظة وزن المعيار المرجعي: يُصحَّح الوزن حسب الفعالية المعتمدة ومحتوى الرطوبة (
                <MathIso>LOD</MathIso>): مثلاً لجنتاميسين <MathIso>980 µg/mg · LOD 2.0%</MathIso> يلزم وزن{' '}
                <MathIso>40.8 mg</MathIso> في <MathIso>100 mL</MathIso> لتحقيق{' '}
                <MathIso>400 µg/mL</MathIso>.
              </>
            ) : (
              <>
                RS potency/LOD correction: using as-is certified potency (e.g., Gentamicin{' '}
                <MathIso>980 µg/mg · LOD 2.0%</MathIso>) requires <MathIso>40.8 mg</MathIso> in{' '}
                <MathIso>100 mL</MathIso> to yield <MathIso>400 µg/mL</MathIso> stock.
              </>
            )}
          </p>
        </div>

        {/* 2) Worked Numeric Example — 2+2 */}
        <div className="rounded-xl bg-white border border-slate-200 p-2.5 space-y-1.5">
          <div className="font-extrabold text-slate-900">
            {isAr
              ? 'مثال محلول (2+2): Gentamicin · R = 2'
              : 'Worked Example (2+2): Gentamicin · R = 2'}
          </div>
          <div
            dir="ltr"
            className="text-[11px] font-lab-mono text-slate-800 leading-relaxed overflow-x-auto [unicode-bidi:isolate] bg-slate-50 border border-slate-200 rounded-lg p-2 space-y-0.5"
          >
            <div>Inputs: S₁ = 16.0, S₂ = 20.0, U₁ = 15.8, U₂ = 19.8 mm, R = 2</div>
            <div>Step 1: V = (15.8 + 19.8) − (16.0 + 20.0) = 35.6 − 36.0 = −0.4 mm</div>
            <div>Step 2: W = (19.8 − 15.8) + (20.0 − 16.0) = 4.0 + 4.0 = 8.0 mm</div>
            <div>Step 3: P = (19.8 − 15.8) − (20.0 − 16.0) = 0.0 mm  (Parallel ✓)</div>
            <div>Step 4: I = log₁₀(2) = 0.30103</div>
            <div>Step 5: M = (−0.4 / 8.0) × 0.30103 = −0.01505</div>
            <div className="font-extrabold text-emerald-700">
              Step 6: % Potency = 10^(−0.01505) × 100% ≈ 96.6%  (PASS)
            </div>
          </div>
        </div>
      </div>

      {/* 3) Comparison Reference Box: 2+2 vs 3+3 vs USP <81> 5-Point */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="bg-slate-100 px-3 py-2 font-extrabold text-slate-800">
          {isAr
            ? '2) جدول مقارنة التصاميم الدستورية'
            : '2) Compendial Assay Design Comparison'}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[11px]">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="py-1.5 px-2 text-start">{isAr ? 'التصميم' : 'Design'}</th>
                <th className="py-1.5 px-2 text-start">{isAr ? 'المعادلة الرئيسية' : 'Core Formula'}</th>
                <th className="py-1.5 px-2 text-start">{isAr ? 'فحص الصلاحية' : 'Validity Check'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-700">
              <tr>
                <td className="py-2 px-2 font-extrabold text-sky-900 whitespace-nowrap">
                  <MathIso>Ph. Eur. 2.7.2 (2+2)</MathIso>
                </td>
                <td className="py-2 px-2">
                  <MathIso>M = (V / W) × log₁₀(R)</MathIso>
                </td>
                <td className="py-2 px-2">
                  <MathIso>P = (U₂−U₁)−(S₂−S₁) ≈ 0</MathIso>
                </td>
              </tr>
              <tr>
                <td className="py-2 px-2 font-extrabold text-indigo-900 whitespace-nowrap">
                  <MathIso>Ph. Eur. 2.7.2 (3+3)</MathIso>
                </td>
                <td className="py-2 px-2">
                  <MathIso>M = (4/3)·(V / W)·log₁₀(r)</MathIso>
                </td>
                <td className="py-2 px-2 space-y-0.5">
                  <div>
                    <MathIso>Curv = (U₁−2U₂+U₃)+(S₁−2S₂+S₃) ≈ 0</MathIso>
                  </div>
                  <div>
                    <MathIso>Par = (U₃−U₁)−(S₃−S₁) ≈ 0</MathIso>
                  </div>
                </td>
              </tr>
              <tr>
                <td className="py-2 px-2 font-extrabold text-teal-900 whitespace-nowrap">
                  <MathIso>USP &lt;81&gt; (5-Point)</MathIso>
                </td>
                <td className="py-2 px-2 space-y-0.5">
                  <div>
                    <MathIso>L = (3a + 2b + c − e) / 5</MathIso>
                  </div>
                  <div>
                    <MathIso>H = (3e + 2d + c − a) / 5</MathIso>
                  </div>
                  <div>
                    <MathIso>log₁₀(C_U/C_S3) = ((U_corr−y₀)/(H−L))·4·log₁₀(r)</MathIso>
                  </div>
                </td>
                <td className="py-2 px-2">
                  <MathIso>y₀ = (L + H) / 2</MathIso> ·{' '}
                  {isAr ? 'مصحح بجرعة S3' : 'S3-plate corrected'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 4) Worked Numeric Example — USP <81> 5-Point */}
      <div className="rounded-xl bg-white border border-teal-200 p-2.5 space-y-1.5">
        <div className="font-extrabold text-teal-900">
          {isAr
            ? 'مثال محلول (USP <81> خمس نقاط): r = 1.25'
            : 'Worked Example (USP <81> 5-Point): r = 1.25'}
        </div>
        <div
          dir="ltr"
          className="text-[11px] font-lab-mono text-slate-800 leading-relaxed overflow-x-auto [unicode-bidi:isolate] bg-teal-50/50 border border-teal-100 rounded-lg p-2 space-y-0.5"
        >
          <div>Std (a..e): 14.0, 15.6, 17.2, 18.8, 20.4 mm · U_corr = 17.0 mm · r = 1.25</div>
          <div>Step 1: L = (3×14.0 + 2×15.6 + 17.2 − 20.4) / 5 = 70.0 / 5 = 14.0 mm</div>
          <div>Step 2: H = (3×20.4 + 2×18.8 + 17.2 − 14.0) / 5 = 102.0 / 5 = 20.4 mm</div>
          <div>Step 3: y₀ = (14.0 + 20.4) / 2 = 17.2 mm · H − L = 6.4 mm</div>
          <div>Step 4: 4·log₁₀(1.25) = 4 × 0.09691 = 0.38764</div>
          <div>Step 5: log₁₀(C_U/C_S3) = ((17.0 − 17.2) / 6.4) × 0.38764 = −0.01211</div>
          <div className="font-extrabold text-teal-800">
            Step 6: Potency Ratio = 10^(−0.01211) × 100% ≈ 97.25%
          </div>
        </div>
      </div>

      {/* 5) Compact Validity & Acceptance Checklist */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-2.5 space-y-1.5">
        <div className="font-extrabold text-slate-900">
          {isAr
            ? '3) قائمة التحقق من صلاحية المقايسة والقبول'
            : '3) Validity & Acceptance Checklist'}
        </div>
        <ul className="space-y-1 text-[11px] text-slate-700 leading-relaxed list-disc ps-4">
          <li>
            <strong>{isAr ? 'الخطية (Linearity): ' : 'Linearity: '}</strong>
            {isAr
              ? 'استجابة رتيبة بين الجرعات وانعدام انحناء دال إحصائياً في تصميم 3+3 أو 5 نقاط.'
              : 'Monotonic dose response with non-significant curvature in 3+3 / 5-point ANOVA.'}
          </li>
          <li>
            <strong>{isAr ? 'التوازي (Parallelism): ' : 'Parallelism: '}</strong>
            {isAr
              ? 'تقارب ميل القياسي والعينة (P ≈ 0) لإثبات تكافؤ النشاط البيولوجي.'
              : 'Matching standard and sample slopes (P ≈ 0), confirming comparable bioactivity.'}
          </li>
          <li>
            <strong>{isAr ? 'معنوية الانحدار (Regression): ' : 'Regression Significance: '}</strong>
            {isAr
              ? 'ميل دال إحصائياً مع فارق واضح بين الجرعة المنخفضة والمرتفعة.'
              : 'Statistically significant slope across low and high concentrations (W > 0).'}
          </li>
          <li>
            <strong>{isAr ? 'تناسق التكرارات (Replicates): ' : 'Replicate Consistency: '}</strong>
            {isAr
              ? 'تكرار الأطباق (عادة 3–6 أطباق مستقلة في الروتين الدستوري) مع قياس متعامد بدقة 0.1 mm.'
              : 'Multiple independent plates (typically 3–6 in routine QC) with 0.1 mm perpendicular reads.'}
          </li>
          <li>
            <strong>{isAr ? 'حدود الثقة والمواصفة (Confidence Limits): ' : 'Confidence Limits & Spec: '}</strong>
            {isAr
              ? 'تعتمد حدود الفعالية وعرض فترة الثقة (مثل 95% CI) على الدواء والـ Monograph المحدد، ولا يوجد حد واحد لجميع المضادات.'
              : 'Acceptable potency and confidence interval (e.g., 95% CI width) are monograph-specific — never one universal limit for every drug.'}
          </li>
        </ul>
      </div>

      {/* 6) Official ATCC Strain / Medium / Buffer Table */}
      <div className="rounded-2xl border border-slate-200 overflow-x-auto bg-white">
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
              <td className="py-2 px-2.5 font-lab-mono">Medium No. 11 (pH 8.0)</td>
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
              <td className="py-2 px-2.5 font-lab-mono">Medium No. 19 (pH 6.0)</td>
              <td className="py-2 px-2.5">
                <div>DMF → Buffer No. 6 (pH 6.0)</div>
                <div className="font-lab-mono text-[11px] text-slate-500">29–31 °C · 18–24 h</div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <UnifiedLabPadModal
      open={open}
      labId="usp81-well-diffusion"
      onClose={onClose}
      completedStepIds={completedStepIds}
      extraMissionsSlot={extraMissionsSlot}
      extraTheorySlot={extraTheorySlot}
      testId="usp81-labpad-modal"
    />
  );
}

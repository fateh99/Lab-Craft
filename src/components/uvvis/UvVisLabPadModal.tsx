import React, { useState } from 'react';
import {
  Activity,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Table2,
  X,
} from 'lucide-react';
import {
  STANDARD_CUVETTE_IDS,
  TARGET_R_SQUARED_MIN,
  UV_VIS_LAMBDA_MAX_NM,
  UvVisSimulationState,
  buildCuvetteSpecs,
  computeLinearRegression,
  computeUnknownConcentrationFromCurve,
  getStandardReadings,
} from '../../engine/uvVisEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';

export interface UvVisLabPadModalProps {
  open: boolean;
  state: UvVisSimulationState;
  onClose: () => void;
}

type LabPadTab = 'mission' | 'beer-lambert' | 'sop' | 'data';

/**
 * Purely informational 4-tab bilingual LabPad for UV-Vis Spectrophotometry
 * (zero action/skip buttons — purely scientific reference & live tabular data).
 */
export function UvVisLabPadModal({ open, state, onClose }: UvVisLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<LabPadTab>('mission');

  if (!open) return null;

  const specs = buildCuvetteSpecs(state.unknownTrueConcUgMl);
  const stdReadings = getStandardReadings(state);
  const regression = computeLinearRegression(stdReadings);
  const unknownReading = state.readings.unknown ?? null;
  const calcUnknown =
    unknownReading && regression.valid
      ? computeUnknownConcentrationFromCurve(unknownReading.absorbance, regression)
      : null;

  const tabs: Array<{ id: LabPadTab; label: { ar: string; en: string }; icon: React.ReactNode }> = [
    {
      id: 'mission',
      label: { ar: 'المهمة', en: 'Mission' },
      icon: <ClipboardList className="w-3.5 h-3.5" aria-hidden="true" />,
    },
    {
      id: 'beer-lambert',
      label: { ar: 'قانون بير-لامبرت', en: 'Beer-Lambert' },
      icon: <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />,
    },
    {
      id: 'sop',
      label: { ar: 'معايير R² و SOP', en: 'R² & SOP' },
      icon: <Activity className="w-3.5 h-3.5" aria-hidden="true" />,
    },
    {
      id: 'data',
      label: { ar: 'جدول البيانات', en: 'Data Table' },
      icon: <Table2 className="w-3.5 h-3.5" aria-hidden="true" />,
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="uvvis-labpad-modal"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88dvh] rounded-3xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
              {isAr
                ? 'دليل LabPad — المطيافية الضوئية UV-Vis'
                : 'LabPad Reference — UV-Vis Spectrophotometry'}
            </h2>
            <p className="text-[11px] font-semibold text-slate-500">
              {isAr
                ? 'باراسيتامول · λmax = 243 nm · كيوفيت كوارتز 1.00 cm'
                : 'Paracetamol Assay · λmax = 243 nm · 1.00 cm Quartz Cuvette'}
            </p>
          </div>
          <button
            type="button"
            data-testid="uvvis-labpad-close"
            onClick={() => {
              labAudio.playClick();
              onClose();
            }}
            aria-label={isAr ? 'إغلاق LabPad' : 'Close LabPad'}
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="px-4 pt-3 pb-2 border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  labAudio.playClick();
                  setTab(item.id);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {item.icon}
                <span>{isAr ? item.label.ar : item.label.en}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 text-xs sm:text-sm text-slate-700 space-y-4">
          {tab === 'mission' && (
            <div className="space-y-3">
              <p className="leading-relaxed font-semibold text-slate-800">
                {isAr
                  ? 'هدف التجربة هو بناء منحنى معايرة خطي دقيق للباراسيتامول باستخدام مطياف UV-Vis ثم تحديد تركيز العينة المجهولة بدقة ضمن خطأ ≤ 5%.'
                  : 'Build a linear Beer-Lambert calibration curve for Paracetamol using the benchtop UV-Vis spectrophotometer, then quantify the unknown sample within ≤ 5% error.'}
              </p>
              <ol className="space-y-2 list-decimal list-inside font-semibold text-slate-700">
                <li>
                  {isAr
                    ? `اضبط الطول الموجي على ذروة الامتصاص الأعظم λmax = ${UV_VIS_LAMBDA_MAX_NM} nm.`
                    : `Set the monochromator wavelength to Paracetamol λmax = ${UV_VIS_LAMBDA_MAX_NM} nm.`}
                </li>
                <li>
                  {isAr
                    ? 'امسح الأوجه الشفافة لكل كيوفيت كوارتز بورق العدسات لإزالة بصمات الأصابع، وأغلق غطاء حجرة العينة قبل كل قراءة.'
                    : 'Wipe the clear optical faces of every quartz cuvette with lens tissue and close the dark compartment lid before every reading.'}
                </li>
                <li>
                  {isAr
                    ? 'صفّر الجهاز باستخدام المحلول المرجعي (Blank) للوصول إلى 0.000 Abs، ثم قس المحاليل القياسية (5، 10، 15، 20 µg/mL).'
                    : 'Zero the instrument with Blank solvent to 0.000 Abs, then measure all 4 standards (5, 10, 15, 20 µg/mL).'}
                </li>
                <li>
                  {isAr
                    ? 'قس العينة المجهولة واحسب تركيزها من معادلة الانحدار الخطي C = (A − b) / m.'
                    : 'Measure the Unknown Sample and confirm its concentration via C = (A − b) / m.'}
                </li>
              </ol>
            </div>
          )}

          {tab === 'beer-lambert' && (
            <div className="space-y-3">
              <div
                dir="ltr"
                className="rounded-2xl bg-slate-900 text-sky-300 p-4 font-lab-mono text-center space-y-1"
              >
                <div className="text-lg font-extrabold">A = ε · b · c</div>
                <div className="text-xs text-slate-300">
                  A = m · c + b &nbsp;→&nbsp; C_unknown = (A_unknown − b) / m
                </div>
              </div>
              <ul className="space-y-2 text-xs sm:text-sm font-semibold text-slate-700">
                <li>
                  <strong className="text-slate-900">A</strong>:{' '}
                  {isAr
                    ? 'الامتصاصية الضوئية (بلا وحدة، A = −log₁₀(I / I₀)).'
                    : 'Optical Absorbance (dimensionless, A = −log₁₀(I / I₀)).'}
                </li>
                <li>
                  <strong className="text-slate-900">ε</strong>:{' '}
                  {isAr
                    ? 'معامل الامتصاص المولاري (يبلغ ذروته للباراسيتامول عند 243 nm).'
                    : 'Molar absorptivity (peaks for Paracetamol at 243 nm).'}
                </li>
                <li>
                  <strong className="text-slate-900">b</strong>:{' '}
                  {isAr
                    ? 'طول المسار الضوئي داخل الكيوفيت الكوارتز (1.00 cm).'
                    : 'Optical path length of the quartz cuvette (1.00 cm).'}
                </li>
                <li>
                  <strong className="text-slate-900">c</strong>:{' '}
                  {isAr
                    ? 'تركيز المادة المذابة (µg/mL).'
                    : 'Analyte concentration (µg/mL).'}
                </li>
              </ul>
            </div>
          )}

          {tab === 'sop' && (
            <div className="space-y-2.5 font-semibold">
              <div className="rounded-2xl border border-slate-200 p-3 space-y-1">
                <div className="font-extrabold text-slate-900">
                  {isAr
                    ? `1. خطية المنحنى (R² ≥ ${TARGET_R_SQUARED_MIN})`
                    : `1. Calibration Linearity (R² ≥ ${TARGET_R_SQUARED_MIN})`}
                </div>
                <p className="text-slate-600 text-xs">
                  {isAr
                    ? 'القياس بعيداً عن 243 nm أو ترك بصمات على الكيوفيت يشتت النقاط ويخفض معامل التحديد R².'
                    : 'Off-peak wavelengths or fingerprint smudges scatter points and degrade R² below QC acceptance.'}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 p-3 space-y-1">
                <div className="font-extrabold text-slate-900">
                  {isAr
                    ? '2. تصفير المحلول المرجعي (ZERO / BLANK = 0.000 Abs)'
                    : '2. Blank Baseline Zeroing (0.000 Abs)'}
                </div>
                <p className="text-slate-600 text-xs">
                  {isAr
                    ? 'تخطي التصفير يترك إزاحة ثابتة (+0.120 Abs) ناتجة عن امتصاص المذيب وجدران الكوارتز.'
                    : 'Skipping BLANK leaves a +0.120 Abs baseline offset from solvent and quartz reflection.'}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 p-3 space-y-1">
                <div className="font-extrabold text-slate-900">
                  {isAr
                    ? '3. إغلاق غطاء الحجرة ومسح الأوجه الشفافة'
                    : '3. Lid Closure & Optical Face Wiping'}
                </div>
                <p className="text-slate-600 text-xs">
                  {isAr
                    ? 'ترك الغطاء مفتوحاً يدخل الضوء المحيط الشارد إلى الكاشف، بينما تسبب البصمات إزاحة تشتت +0.180 Abs.'
                    : 'Leaving the lid open injects ambient stray light; fingerprints add +0.180 Abs scattering error.'}
                </p>
              </div>
            </div>
          )}

          {tab === 'data' && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-slate-200 overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-extrabold">
                    <tr>
                      <th className="py-2 px-3 text-start">{isAr ? 'العينة' : 'Sample'}</th>
                      <th className="py-2 px-2 text-center">µg/mL</th>
                      <th className="py-2 px-2 text-center">λ (nm)</th>
                      <th className="py-2 px-3 text-end">Abs (AU)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-lab-mono tabular-nums">
                    <tr>
                      <td className="py-2 px-3 font-sans font-bold text-slate-800">
                        {isAr ? 'Blank المرجعي' : 'Blank Solvent'}
                      </td>
                      <td className="py-2 px-2 text-center">0.0</td>
                      <td className="py-2 px-2 text-center">
                        {state.blankWavelengthNm ?? '—'}
                      </td>
                      <td className="py-2 px-3 text-end font-bold text-emerald-700">
                        {state.isBlanked ? '0.000' : '—'}
                      </td>
                    </tr>
                    {STANDARD_CUVETTE_IDS.map((id) => {
                      const spec = specs.find((s) => s.id === id)!;
                      const r = state.readings[id];
                      return (
                        <tr key={id}>
                          <td className="py-2 px-3 font-sans font-bold text-slate-800">
                            {isAr ? spec.label.ar : spec.label.en}
                          </td>
                          <td className="py-2 px-2 text-center">
                            {spec.concentrationUgMl.toFixed(1)}
                          </td>
                          <td className="py-2 px-2 text-center">
                            {r ? r.wavelengthNm : '—'}
                          </td>
                          <td
                            className={`py-2 px-3 text-end font-bold ${
                              !r
                                ? 'text-slate-400'
                                : r.smudgeError || r.strayLightError || r.offPeakError
                                  ? 'text-rose-600'
                                  : 'text-sky-700'
                            }`}
                          >
                            {r ? r.absorbance.toFixed(3) : '—'}
                          </td>
                        </tr>
                      );
                    })}
                    <tr className="bg-amber-50/60">
                      <td className="py-2 px-3 font-sans font-extrabold text-amber-900">
                        {isAr ? 'العينة المجهولة' : 'Unknown Sample'}
                      </td>
                      <td className="py-2 px-2 text-center font-extrabold text-amber-800">
                        {calcUnknown !== null ? calcUnknown.toFixed(2) : '?'}
                      </td>
                      <td className="py-2 px-2 text-center">
                        {unknownReading ? unknownReading.wavelengthNm : '—'}
                      </td>
                      <td className="py-2 px-3 text-end font-extrabold text-amber-800">
                        {unknownReading ? unknownReading.absorbance.toFixed(3) : '—'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div
                dir="ltr"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 font-lab-mono tabular-nums text-xs text-slate-700"
              >
                <span>Slope m = {regression.valid ? regression.slope.toFixed(4) : '—'}</span>
                <span>Intercept b = {regression.valid ? regression.intercept.toFixed(4) : '—'}</span>
                <span className="font-extrabold inline-flex items-center gap-1 text-emerald-700">
                  {regression.valid && regression.rSquared >= TARGET_R_SQUARED_MIN && (
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  R² = {regression.valid ? regression.rSquared.toFixed(4) : '—'}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  ShieldCheck,
  Table2,
  X,
} from 'lucide-react';
import {
  ANTIBIOTIC_DISCS,
  KIRBY_AGAR_DEPTH_MM,
  KIRBY_INCUBATION_HOURS,
  KIRBY_INCUBATION_TEMP_C,
  KIRBY_MIN_DISC_SPACING_MM,
  KIRBY_MIN_RIM_CLEARANCE_MM,
  KirbyBauerState,
  areAllDiscsSeated,
} from '../../engine/kirbyBauerEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';

export interface KirbyLabPadModalProps {
  open: boolean;
  state: KirbyBauerState;
  onClose: () => void;
}

type KirbyLabPadTab = 'mission' | 'theory' | 'data';

/**
 * Purely informational 3-tab bilingual LabPad for:
 * Antibiotic Susceptibility Testing — Kirby-Bauer Disk Diffusion (CLSI M02 / M100).
 * Zero procedural skip/action buttons (strict tactilePolicy.ts compliance).
 */
export function KirbyLabPadModal({
  open,
  state,
  onClose,
}: KirbyLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<KirbyLabPadTab>('mission');

  if (!open) return null;

  const allSeated = areAllDiscsSeated(state);

  const checklist = [
    {
      id: 'mcfarland',
      done: state.swabDipped && state.swabSqueezed && !state.excessMoistureWarning,
      text: isAr
        ? 'غمس المسحة العقيمة في معلّق E. coli بعكارة 0.5 McFarland ثم عصرها جيداً على الجدار الداخلي للأنبوب.'
        : 'Dip sterile swab into 0.5 McFarland E. coli suspension and express excess broth firmly against the inner tube wall.',
    },
    {
      id: 'lawn',
      done: state.lawnCoveragePct >= 100 && state.plateAngleDeg >= 120,
      text: isAr
        ? 'تخطيط طبقة بكتيرية متجانسة على وسط مولر-هنتون (MHA، عمق 4 مم) عبر 3 تمريرات مع تدوير الطبق 60° بين كل تمريرة.'
        : 'Streak a confluent lawn across Mueller-Hinton Agar (MHA, 4 mm depth) in 3 passes, rotating the dish 60° between passes.',
    },
    {
      id: 'discs',
      done: allSeated && state.spacingViolations === 0,
      text: isAr
        ? `وضع الأقراص الأربعة (AMP 10، CIP 5، GEN 10، CRO 30) بالملقط المعقّم بتباعد ≥ ${KIRBY_MIN_DISC_SPACING_MM} مم و ≥ ${KIRBY_MIN_RIM_CLEARANCE_MM} مم عن الحافة وتثبيتها بلطف.`
        : `Place all 4 discs (AMP 10, CIP 5, GEN 10, CRO 30) with sterile forceps spaced ≥ ${KIRBY_MIN_DISC_SPACING_MM} mm apart and ≥ ${KIRBY_MIN_RIM_CLEARANCE_MM} mm from the rim, then press flat.`,
    },
    {
      id: 'incubate',
      done: state.incubationComplete,
      text: isAr
        ? `حضن الطبق عند ${KIRBY_INCUBATION_TEMP_C} °C لمدة 16–${KIRBY_INCUBATION_HOURS} ساعة لظهور هالات التثبيط الواضحة.`
        : `Incubate inverted at ${KIRBY_INCUBATION_TEMP_C} °C for 16–${KIRBY_INCUBATION_HOURS} h to reveal clear zones of inhibition.`,
    },
    {
      id: 'measure',
      done: state.submitted,
      text: isAr
        ? 'قياس قطر كل هالة تثبيط بالمسطرة المليمترية بدقة ±1 مم وتصنيفها (S / I / R) وفق جدول CLSI M100.'
        : 'Measure each zone diameter with the millimeter ruler (±1 mm) and classify S / I / R against CLSI M100 breakpoints.',
    },
  ];

  const tabs: Array<{
    id: KirbyLabPadTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'mission',
      label: isAr ? 'المهمة' : 'Mission',
      icon: ClipboardList,
    },
    {
      id: 'theory',
      label: isAr ? 'معايير CLSI' : 'CLSI M02/M100',
      icon: BookOpen,
    },
    {
      id: 'data',
      label: isAr ? 'سجل العزلة' : 'Isolate Log',
      icon: Table2,
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="kirby-labpad-modal"
      onClick={onClose}
      className="fixed inset-0 z-[55] bg-slate-900/50 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88dvh] rounded-3xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0 bg-slate-50/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                {isAr
                  ? 'LabPad — اختبار حساسية المضادات الحيوية (كيربي-باور)'
                  : 'LabPad — Kirby-Bauer Disk Diffusion AST'}
              </h2>
              <p
                dir="ltr"
                className="font-lab-mono text-[11px] font-bold text-sky-700 truncate [direction:ltr] [unicode-bidi:isolate]"
              >
                CLSI M02 / M100 · E. coli Isolate {state.isolateId}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="kirby-labpad-close"
            onClick={() => {
              labAudio.playClick();
              onClose();
            }}
            aria-label={isAr ? 'إغلاق LabPad' : 'Close LabPad'}
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* 3-Tab Switcher */}
        <div className="px-4 pt-3 pb-2 border-b border-slate-200 flex items-center gap-1.5 shrink-0">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`kirby-labpad-tab-${item.id}`}
                onClick={() => {
                  labAudio.playClick();
                  setTab(item.id);
                }}
                className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs sm:text-sm">
          {tab === 'mission' && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-sky-50 border border-sky-200 p-3.5 text-sky-950 font-semibold leading-relaxed">
                {isAr
                  ? `هدفك في مختبر الميكروبيولوجيا السريرية: إجراء اختبار انتشار الأقراص (كيربي-باور) لعزلة E. coli (${state.isolateId}) وفق CLSI M02/M100، لتحديد المضاد الحيوي الأنسب للعلاج بدقة.`
                  : `Clinical Microbiology Objective: Perform Kirby-Bauer Disk Diffusion AST on E. coli isolate (${state.isolateId}) per CLSI M02/M100 to guide evidence-based antibiotic therapy.`}
              </div>

              <ul className="space-y-2">
                {checklist.map((item, idx) => (
                  <li
                    key={item.id}
                    className={`rounded-2xl border p-3 flex items-start gap-2.5 font-bold ${
                      item.done
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        item.done ? 'text-emerald-600' : 'text-slate-300'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="leading-relaxed">
                      {idx + 1}. {item.text}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {tab === 'theory' && (
            <div className="space-y-3.5">
              {/* Key Compendial Standards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-sky-50 border border-sky-200 p-3 space-y-1">
                  <div className="font-extrabold text-sky-900 text-xs">
                    {isAr ? 'معيار العكارة 0.5 McFarland' : '0.5 McFarland Turbidity Standard'}
                  </div>
                  <p className="text-xs font-semibold text-sky-950/90 leading-relaxed">
                    {isAr
                      ? 'يعادل ~1.5 × 10⁸ CFU/mL. التركيز الزائد يقلّص هالات التثبيط (مقاومة كاذبة)، والتركيز المنخفض يوسّعها (حساسية كاذبة).'
                      : 'Equals ~1.5 × 10⁸ CFU/mL. Overly dense inoculum shrinks zones (false resistance); overly dilute inoculum enlarges zones (false susceptibility).'}
                  </p>
                </div>

                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 space-y-1">
                  <div className="font-extrabold text-amber-900 text-xs">
                    {isAr
                      ? `وسط مولر-هنتون MHA (عمق ${KIRBY_AGAR_DEPTH_MM} مم)`
                      : `Mueller-Hinton Agar (${KIRBY_AGAR_DEPTH_MM} mm Depth)`}
                  </div>
                  <p className="text-xs font-semibold text-amber-950/90 leading-relaxed">
                    {isAr
                      ? 'درجة حموضة 7.2–7.4 وعمق قياسي 4 مم يضمن معدل انتشار ثابت للمضاد الحيوي. التباعد ≥ 24 مم يمنع تداخل الهالات.'
                      : 'Standardized pH 7.2–7.4 and 4 mm depth ensure reproducible diffusion gradients. ≥ 24 mm center-to-center spacing prevents zone overlap.'}
                  </p>
                </div>
              </div>

              {/* CLSI M100 Breakpoints Table */}
              <div className="rounded-2xl border border-slate-200 overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-700 font-extrabold border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3 text-start">
                        {isAr ? 'القرص' : 'Disc'}
                      </th>
                      <th className="py-2 px-2 text-center text-rose-700">
                        {isAr ? 'مقاوم (R)' : 'R (mm)'}
                      </th>
                      <th className="py-2 px-2 text-center text-amber-700">
                        {isAr ? 'متوسط (I)' : 'I (mm)'}
                      </th>
                      <th className="py-2 px-2 text-center text-emerald-700">
                        {isAr ? 'حساس (S)' : 'S (mm)'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-bold text-slate-800">
                    {ANTIBIOTIC_DISCS.map((d) => (
                      <tr key={d.id}>
                        <td className="py-2 px-3">
                          <span dir="ltr" className="font-lab-mono font-extrabold">
                            {d.code}
                          </span>
                          <span className="text-[11px] text-slate-500 ms-1.5">
                            {isAr ? d.nameAr : d.nameEn}
                          </span>
                        </td>
                        <td
                          dir="ltr"
                          className="py-2 px-2 text-center font-lab-mono text-rose-700"
                        >
                          ≤ {d.rMaxMm}
                        </td>
                        <td
                          dir="ltr"
                          className="py-2 px-2 text-center font-lab-mono text-amber-700"
                        >
                          {d.iMinMm}–{d.iMaxMm}
                        </td>
                        <td
                          dir="ltr"
                          className="py-2 px-2 text-center font-lab-mono text-emerald-700"
                        >
                          ≥ {d.sMinMm}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 text-xs font-semibold text-slate-700 leading-relaxed">
                {isAr
                  ? 'دلالات التصنيف السريري: S (حساس) = استجابة علاجية متوقعة بالجرعة القياسية؛ I (متوسط) = فاعلية معتمدة على تركيز عالٍ أو موضع الإصابة؛ R (مقاوم) = فشل علاجي متوقع ويُتجنّب صرفه.'
                  : 'Clinical Meaning: S (Susceptible) = inhibited by standard dosing; I (Intermediate) = buffer zone / higher exposure needed; R (Resistant) = therapeutic failure expected, avoid agent.'}
              </div>
            </div>
          )}

          {tab === 'data' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-bold">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                  <div className="text-slate-500 text-[11px]">
                    {isAr ? 'عصر المسحة' : 'Wall Squeeze'}
                  </div>
                  <div
                    className={
                      state.excessMoistureWarning
                        ? 'text-rose-600 font-extrabold mt-0.5'
                        : state.swabSqueezed
                          ? 'text-emerald-600 font-extrabold mt-0.5'
                          : 'text-slate-600 mt-0.5'
                    }
                  >
                    {state.excessMoistureWarning
                      ? isAr
                        ? 'تحذير رطوبة زائدة'
                        : 'Moisture Warning'
                      : state.swabSqueezed
                        ? isAr
                          ? 'مُعصورة 100% ✓'
                          : 'Squeezed 100% ✓'
                        : isAr
                          ? 'قيد الانتظار'
                          : 'Pending'}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                  <div className="text-slate-500 text-[11px]">
                    {isAr ? 'تغطية الطبقة' : 'Lawn Coverage'}
                  </div>
                  <div dir="ltr" className="font-lab-mono font-extrabold text-slate-800 mt-0.5">
                    {state.lawnCoveragePct}% ({state.plateAngleDeg}°)
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 col-span-2 sm:col-span-1">
                  <div className="text-slate-500 text-[11px]">
                    {isAr ? 'مخالفات التباعد' : 'Spacing Violations'}
                  </div>
                  <div
                    dir="ltr"
                    className={`font-lab-mono font-extrabold mt-0.5 ${
                      state.spacingViolations > 0 ? 'text-rose-600' : 'text-emerald-600'
                    }`}
                  >
                    {state.spacingViolations}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-extrabold border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3 text-start">
                        {isAr ? 'المضاد الحيوي' : 'Antibiotic'}
                      </th>
                      <th className="py-2 px-2 text-center">
                        {isAr ? 'التثبيت' : 'Seated'}
                      </th>
                      <th className="py-2 px-2 text-center">
                        {isAr ? 'قطر الهالة' : 'Logged mm'}
                      </th>
                      <th className="py-2 px-3 text-end">
                        {isAr ? 'التصنيف' : 'CLSI'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-bold">
                    {ANTIBIOTIC_DISCS.map((spec) => {
                      const placed = state.placedDiscs.find((d) => d.id === spec.id);
                      const mm = state.loggedMm[spec.id];
                      const cat = state.selectedCategory[spec.id];
                      return (
                        <tr key={spec.id}>
                          <td className="py-2 px-3 text-slate-800 font-lab-mono">
                            {spec.code}
                          </td>
                          <td className="py-2 px-2 text-center">
                            {placed?.pressed
                              ? '✓'
                              : placed
                                ? isAr
                                  ? 'موضوع'
                                  : 'Placed'
                                : '—'}
                          </td>
                          <td dir="ltr" className="py-2 px-2 text-center font-lab-mono">
                            {mm !== null ? `${mm} mm` : '—'}
                          </td>
                          <td className="py-2 px-3 text-end font-lab-mono">
                            {cat ?? '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

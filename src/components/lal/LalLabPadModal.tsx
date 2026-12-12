import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  FlaskConical,
  Table2,
  X,
} from 'lucide-react';
import {
  LAL_INCUBATION_TARGET_MIN,
  LAL_TARGET_TEMP_C,
  LalEndotoxinState,
  LalTubeId,
  areAllLalTubesInverted,
  areAllLalTubesPrepared,
  computeMvd,
  computePhysicalTubeClots,
} from '../../engine/lalEndotoxinEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';

export interface LalLabPadModalProps {
  open: boolean;
  state: LalEndotoxinState;
  onClose: () => void;
}

type LalLabPadTab = 'mission' | 'theory' | 'data';

const TUBE_META: Record<
  LalTubeId,
  { code: string; ar: string; en: string; expectedBase: string }
> = {
  nc: {
    code: 'NC',
    ar: 'الشاهد السالب (LRW)',
    en: 'Negative Control (LRW)',
    expectedBase: 'LRW',
  },
  pc: {
    code: 'PC',
    ar: 'الشاهد الموجب (CSE 2λ)',
    en: 'Positive Control (CSE 2λ)',
    expectedBase: 'CSE 2λ',
  },
  s: {
    code: 'S',
    ar: 'العينة الحقنية (1:8)',
    en: 'Injectable Sample (1:8)',
    expectedBase: 'Sample',
  },
};

const SOURCE_LABELS: Record<'lrw' | 'cse' | 'sample', { ar: string; en: string }> = {
  lrw: { ar: 'ماء LRW', en: 'LRW' },
  cse: { ar: 'CSE 2λ', en: 'CSE 2λ' },
  sample: { ar: 'عينة حقنية', en: 'Sample' },
};

/**
 * Purely informational 3-tab bilingual LabPad for USP <85> / EP 2.6.14
 * LAL Gel-Clot Bacterial Endotoxins Test (zero skip/action buttons).
 */
export function LalLabPadModal({ open, state, onClose }: LalLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<LalLabPadTab>('mission');

  if (!open) return null;

  const mvd = computeMvd(state.endotoxinLimitEuMl, state.lambdaEuMl);
  const clots = computePhysicalTubeClots(state);
  const allPrepared = areAllLalTubesPrepared(state);
  const allInverted = areAllLalTubesInverted(state);

  const checklist = [
    {
      id: 'tips',
      done: state.pipette.tipsUsedCount > 0 && state.tipReuseMistakes === 0,
      text: isAr
        ? 'استخدام أطراف معقّمة خالية من البيروجينات وتبديلها بين كل محلول وأنبوب لمنع التلوث المتبادل.'
        : 'Mount fresh pyrogen-free tips and eject between every reagent and tube to prevent cross-contamination.',
    },
    {
      id: 'dispense',
      done: allPrepared,
      text: isAr
        ? 'نقل 100 µL من LRW إلى NC، وCSE (2λ) إلى PC، والعينة الحقنية إلى S، ثم إضافة 100 µL من كاشف LAL لكل أنبوب.'
        : 'Dispense 100 µL of LRW (NC), CSE 2λ (PC), and Injectable Sample (S), plus 100 µL LAL Reagent to each tube.',
    },
    {
      id: 'incubate',
      done: state.incubationComplete && !state.vibrationDisrupted,
      text: isAr
        ? `حضن الحامل في الحاضنة الجافة عند ${LAL_TARGET_TEMP_C.toFixed(1)} °C لمدة ${LAL_INCUBATION_TARGET_MIN} دقيقة دون أي اهتزاز.`
        : `Incubate the rack in the ${LAL_TARGET_TEMP_C.toFixed(1)} °C dry-block for ${LAL_INCUBATION_TARGET_MIN} min with zero vibration.`,
    },
    {
      id: 'invert',
      done: allInverted,
      text: isAr
        ? 'قلب كل أنبوب بسلاسة بزاوية 180° لفحص ثبات الجلطة الهلامية (+) مقابل تدفق السائل (−).'
        : 'Smoothly invert each tube 180° to inspect for a firm intact gel clot (+) versus flowing liquid (−).',
    },
    {
      id: 'verdict',
      done: state.selectedVerdict !== null,
      text: isAr
        ? 'إصدار قرار مراقبة الجودة النهائي (مطابق PASS / مرفوض FAIL / غير صالح INVALID) بناءً على صلاحية الضوابط.'
        : 'Submit the final QC release verdict (PASS / FAIL / INVALID) based on compendial control validity.',
    },
  ];

  const tabs: Array<{
    id: LalLabPadTab;
    label: { ar: string; en: string };
    icon: React.ReactNode;
  }> = [
    {
      id: 'mission',
      label: { ar: 'المهمة وSOP', en: 'Mission & SOP' },
      icon: <ClipboardList className="w-3.5 h-3.5" aria-hidden="true" />,
    },
    {
      id: 'theory',
      label: { ar: 'USP <85> و MVD', en: 'USP <85> & MVD' },
      icon: <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />,
    },
    {
      id: 'data',
      label: { ar: 'جدول الأنابيب', en: 'Tube Data' },
      icon: <Table2 className="w-3.5 h-3.5" aria-hidden="true" />,
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="lal-labpad-modal"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88dvh] rounded-3xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
              <FlaskConical className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                {isAr
                  ? 'دليل LabPad — اختبار السموم الداخلية (LAL Gel-Clot)'
                  : 'LabPad Reference — LAL Gel-Clot Endotoxin Assay'}
              </h2>
              <p
                dir="ltr"
                className="font-lab-mono text-[11px] font-bold text-slate-500 truncate [direction:ltr] [unicode-bidi:isolate]"
              >
                USP &lt;85&gt; / EP 2.6.14 · λ = {state.lambdaEuMl.toFixed(2)} EU/mL · 37.0 °C ± 1.0 °C
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="lal-labpad-close"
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

        {/* Tab Bar */}
        <div className="px-4 pt-3 pb-2 border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`lal-labpad-tab-${item.id}`}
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
                  ? 'نفّذ اختبار الجلطة الهلامية (LAL Gel-Clot) وفق دستور الأدوية USP <85> و EP 2.6.14 للتحقق من خلو دفعة دوائية حقنية من السموم الداخلية البكتيرية (Endotoxins) قبل الإفراج عنها.'
                  : 'Execute the compendial USP <85> / EP 2.6.14 LAL Gel-Clot Limit Test to determine whether an injectable pharmaceutical batch is pyrogen-free or endotoxin-contaminated.'}
              </p>

              <ul className="space-y-2">
                {checklist.map((item, idx) => (
                  <li
                    key={item.id}
                    className={`rounded-2xl border p-3 flex items-start gap-2.5 ${
                      item.done
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-extrabold shrink-0 mt-0.5 ${
                        item.done
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {item.done ? (
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        idx + 1
                      )}
                    </span>
                    <span className="font-semibold leading-relaxed">{item.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {tab === 'theory' && (
            <div className="space-y-3.5">
              {/* Formulas card */}
              <div
                dir="ltr"
                className="rounded-2xl bg-slate-900 text-sky-300 p-4 font-lab-mono space-y-2"
              >
                <div className="text-center text-sm sm:text-base font-extrabold">
                  EL = K / M &nbsp;&nbsp;|&nbsp;&nbsp; MVD = (EL × C) / λ
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-700/80 text-center text-[11px] text-slate-200">
                  <div>
                    <div className="text-slate-400">Sensitivity λ</div>
                    <div className="font-extrabold text-white">
                      {state.lambdaEuMl.toFixed(2)} EU/mL
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Limit (EL)</div>
                    <div className="font-extrabold text-white">
                      {state.endotoxinLimitEuMl.toFixed(2)} EU/mL
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">MVD (Applied 1:{state.appliedDilution})</div>
                    <div className="font-extrabold text-emerald-300">
                      {mvd.toFixed(2)}
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 p-3.5 space-y-1.5">
                <h3 className="font-extrabold text-slate-900">
                  {isAr
                    ? 'آلية التفاعل الإنزيمي (Factor C → Coagulin)'
                    : 'Biochemical Cascade (Factor C → Coagulin)'}
                </h3>
                <p className="text-xs font-semibold text-slate-600 leading-relaxed">
                  {isAr
                    ? 'ينشّط عديد السكاريد الدهني (LPS) من جدار البكتيريا سالبة غرام إنزيم Factor C في خلاصة LAL، ما يُطلق سلسلة تنشيط إنزيمية تحوّل الكواغولينوجين الذائب (Coagulogen) إلى شبكة كواغولين هلامية متماسكة (Coagulin) تبقى ثابتة عند قلب الأنبوب 180°.'
                    : 'Gram-negative lipopolysaccharide (LPS) activates Factor C in Limulus Amebocyte Lysate, triggering a serine-protease cascade that cleaves soluble coagulogen into an opaque, firm coagulin gel clot capable of resisting a 180° inversion.'}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 p-3.5 space-y-1.5">
                <h3 className="font-extrabold text-slate-900">
                  {isAr
                    ? 'شروط صلاحية الفحص الدستورية (USP <85>)'
                    : 'Compendial Assay Validity Criteria (USP <85>)'}
                </h3>
                <ul className="space-y-1 text-xs font-semibold text-slate-600">
                  <li>
                    <strong className="text-slate-900">NC (LRW):</strong>{' '}
                    {isAr
                      ? 'يجب أن يكون سالباً (−، تدفق كامل). تجلطه يعني تلوثاً متبادلاً ← الفحص غير صالح.'
                      : 'Must be negative (−, liquid flows). A clot indicates cross-contamination → INVALID.'}
                  </li>
                  <li>
                    <strong className="text-slate-900">PC (CSE 2λ = 0.06 EU/mL):</strong>{' '}
                    {isAr
                      ? 'يجب أن يكون موجباً (+، جلطة ثابتة). فشله (مثلاً بسبب اهتزاز الحاضنة) ← الفحص غير صالح.'
                      : 'Must be positive (+, firm gel clot). Failure (e.g., incubation vibration) → INVALID.'}
                  </li>
                  <li>
                    <strong className="text-slate-900">K:</strong>{' '}
                    {isAr
                      ? 'عتبة البيروجين = 5.0 EU/kg للحقن الوريدي (IV)، و0.2 EU/kg للحقن داخل القراب (Intrathecal).'
                      : 'Pyrogenic threshold K = 5.0 EU/kg for IV parenterals, 0.2 EU/kg for intrathecal products.'}
                  </li>
                </ul>
              </div>
            </div>
          )}

          {tab === 'data' && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-slate-200 overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-extrabold">
                    <tr>
                      <th className="py-2 px-3 text-start">
                        {isAr ? 'الأنبوب' : 'Tube'}
                      </th>
                      <th className="py-2 px-2 text-center">
                        {isAr ? 'المحلول (100 µL)' : 'Base (100 µL)'}
                      </th>
                      <th className="py-2 px-2 text-center">LAL (100 µL)</th>
                      <th className="py-2 px-2 text-center">
                        {isAr ? 'القلب' : 'Invert'}
                      </th>
                      <th className="py-2 px-3 text-end">
                        {isAr ? 'النتيجة' : 'Clot'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-semibold">
                    {(['nc', 'pc', 's'] as const).map((id) => {
                      const tube = state.tubes[id];
                      const meta = TUBE_META[id];
                      const observed = tube.invertedRead
                        ? clots[id]
                          ? '+ Clot'
                          : '− Liquid'
                        : '—';
                      return (
                        <tr key={id}>
                          <td className="py-2.5 px-3 font-extrabold text-slate-900">
                            <span dir="ltr" className="font-lab-mono text-sky-700 me-1.5">
                              {meta.code}
                            </span>
                            <span className="text-[11px] text-slate-600">
                              {isAr ? meta.ar : meta.en}
                            </span>
                          </td>
                          <td className="py-2.5 px-2 text-center text-slate-700">
                            {tube.baseSource
                              ? isAr
                                ? SOURCE_LABELS[tube.baseSource].ar
                                : SOURCE_LABELS[tube.baseSource].en
                              : '—'}
                          </td>
                          <td className="py-2.5 px-2 text-center font-lab-mono">
                            {tube.lalAdded ? '100 µL ✓' : '—'}
                          </td>
                          <td dir="ltr" className="py-2.5 px-2 text-center font-lab-mono tabular-nums">
                            {tube.inversionAngleDeg}°
                          </td>
                          <td
                            dir="ltr"
                            className={`py-2.5 px-3 text-end font-lab-mono font-extrabold ${
                              !tube.invertedRead
                                ? 'text-slate-400'
                                : clots[id]
                                  ? 'text-rose-600'
                                  : 'text-emerald-600'
                            }`}
                          >
                            {observed}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div
                dir="ltr"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 font-lab-mono tabular-nums text-xs text-slate-700"
              >
                <span>Temp: {LAL_TARGET_TEMP_C.toFixed(1)} °C</span>
                <span>
                  Incubation: {state.incubationMinutes}/{LAL_INCUBATION_TARGET_MIN} min
                </span>
                <span>Tips Used: {state.pipette.tipsUsedCount}</span>
                <span
                  className={
                    state.vibrationDisrupted
                      ? 'font-extrabold text-rose-600'
                      : 'font-extrabold text-emerald-700'
                  }
                >
                  Vibration: {state.vibrationDisrupted ? 'DISRUPTED' : 'CLEAN'}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

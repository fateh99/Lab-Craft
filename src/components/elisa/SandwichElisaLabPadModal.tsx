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
  ELISA_CUTOFF_OFFSET,
  ELISA_DARK_INCUBATION_MINUTES,
  ELISA_INCUBATION_TEMP_C,
  ELISA_NC_MAX_VALID_OD,
  ELISA_PC_MIN_VALID_OD,
  ELISA_REQUIRED_WASH_CYCLES,
  ELISA_SAMPLE_VOLUME_UL,
  ELISA_STOP_VOLUME_UL,
  ELISA_TMB_VOLUME_UL,
  ELISA_WAVELENGTH_NM,
  SandwichElisaState,
  areSamplesDispensed,
  computeElisaOpticalDensities,
  isHrpDispensed,
  isStopDispensedAll,
  isTmbDispensedAll,
} from '../../engine/sandwichElisaEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';

export interface SandwichElisaLabPadModalProps {
  open: boolean;
  state: SandwichElisaState;
  onClose: () => void;
}

type ElisaLabPadTab = 'mission' | 'theory' | 'data';

/**
 * Purely informational 3-tab bilingual LabPad for Sandwich ELISA
 * (USP <1103> / ISO 15189 / CLSI EP12). Zero skip/action buttons.
 */
export function SandwichElisaLabPadModal({
  open,
  state,
  onClose,
}: SandwichElisaLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<ElisaLabPadTab>('mission');

  if (!open) return null;

  const od = computeElisaOpticalDensities(state);

  const checklist = [
    {
      id: 'samples',
      done: areSamplesDispensed(state) && !state.ncCrossContaminated,
      text: isAr
        ? `توزيع ${ELISA_SAMPLE_VOLUME_UL} µL من الشاهد السالب (NC) والموجب (PC) وعينة المريض (S) مع تبديل طرف الماصة المعقّم لكل كاشف.`
        : `Dispense ${ELISA_SAMPLE_VOLUME_UL} µL of NC, PC, and Patient Sample (S) using a fresh sterile tip for each reagent.`,
    },
    {
      id: 'hrp',
      done: isHrpDispensed(state) && state.incubation37Complete,
      text: isAr
        ? `إضافة الأجسام المضادة الكاشفة المقترنة بإنزيم HRP وحضن الشريط عند ${ELISA_INCUBATION_TEMP_C} °C.`
        : `Add HRP-conjugated detection antibody to NC, PC, and S, then incubate at ${ELISA_INCUBATION_TEMP_C} °C.`,
    },
    {
      id: 'wash',
      done: state.washCycles >= ELISA_REQUIRED_WASH_CYCLES,
      text: isAr
        ? `غسل الصفيحة ${ELISA_REQUIRED_WASH_CYCLES} دورات بمحلول الغسيل (Wash Buffer) لإزالة إنزيم HRP غير المرتبط ومنع الإيجابية الكاذبة.`
        : `Wash the strip ${ELISA_REQUIRED_WASH_CYCLES} cycles with Wash Buffer to remove unbound HRP and prevent false-positive background.`,
    },
    {
      id: 'color',
      done:
        isTmbDispensedAll(state) &&
        state.darkIncubationComplete &&
        isStopDispensedAll(state),
      text: isAr
        ? `إضافة ركيزة TMB (${ELISA_TMB_VOLUME_UL} µL) والحضن المظلم (${ELISA_DARK_INCUBATION_MINUTES} دقيقة ← أزرق)، ثم إيقاف التفاعل بـ 1M H₂SO₄ (${ELISA_STOP_VOLUME_UL} µL ← أصفر).`
        : `Add TMB substrate (${ELISA_TMB_VOLUME_UL} µL), dark incubate (${ELISA_DARK_INCUBATION_MINUTES} min → blue), then stop with 1M H₂SO₄ (${ELISA_STOP_VOLUME_UL} µL → yellow).`,
    },
    {
      id: 'reader',
      done: state.readerScanComplete && state.submittedVerdict !== null,
      text: isAr
        ? `قراءة الكثافة الضوئية عند ${ELISA_WAVELENGTH_NM} nm، التحقق من صلاحية NC/PC، ومقارنة S بالعتبة (Cut-Off = NC + ${ELISA_CUTOFF_OFFSET}).`
        : `Read optical density at ${ELISA_WAVELENGTH_NM} nm, verify NC/PC validity, and compare S against Cut-Off = NC + ${ELISA_CUTOFF_OFFSET}.`,
    },
  ];

  const tabs: Array<{
    id: ElisaLabPadTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'mission', label: isAr ? 'المهمة' : 'Mission', icon: ClipboardList },
    {
      id: 'theory',
      label: isAr ? 'النظرية و 450 nm' : 'Theory & 450 nm',
      icon: BookOpen,
    },
    { id: 'data', label: isAr ? 'سجل الآبار' : 'Well Log', icon: Table2 },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="elisa-labpad-modal"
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
              <FlaskConical className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                {isAr
                  ? 'LabPad — اختبار الإليزا الشطيري (Sandwich ELISA)'
                  : 'LabPad — Sandwich ELISA Immunoassay'}
              </h2>
              <p
                dir="ltr"
                className="font-lab-mono text-[11px] font-bold text-sky-700 truncate [direction:ltr] [unicode-bidi:isolate]"
              >
                USP &lt;1103&gt; · ISO 15189 / CLSI EP12 · {state.sampleCode}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="elisa-labpad-close"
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
                data-testid={`elisa-labpad-tab-${item.id}`}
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
                  ? `هدفك في المختبر السريري والحيوي: فحص عينة المريض (${state.sampleCode}) على شريط 4 آبار مطلي مسبقاً بالأجسام المضادة الملتقطة (Blank, NC, PC, S) مع الالتزام بتبديل الأطراف والغسل 3 دورات وقراءة الكثافة الضوئية عند ${ELISA_WAVELENGTH_NM} nm.`
                  : `Clinical & Biopharma Objective: Assay patient specimen (${state.sampleCode}) on a pre-coated 4-well capture antibody strip (Blank, NC, PC, S) with strict fresh-tip discipline, 3× plate washing, TMB/H₂SO₄ colorimetry, and 450 nm OD interpretation.`}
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
              {/* Sandwich Principle Card */}
              <div className="rounded-2xl bg-sky-50 border border-sky-200 p-3.5 space-y-1.5 text-sky-950">
                <div className="font-extrabold text-xs">
                  {isAr
                    ? '1. مبدأ الإليزا الشطيري (Sandwich ELISA)'
                    : '1. Sandwich ELISA Immunological Principle'}
                </div>
                <p className="font-semibold leading-relaxed text-xs">
                  {isAr
                    ? 'تُطلى الآبار مسبقاً بأجسام مضادة ملتقطة (Capture Antibodies). عند إضافة عينة تحتوي على المستضد (Antigen)، يرتبط المستضد ثم يلتقطه الجسم المضاد الكاشف المقترن بإنزيم البيروكسيديز (HRP) مكوّناً «شطيرة مناعية» ثابتة.'
                    : 'Microplate wells are pre-coated with Capture Antibodies. When target Antigen is present in the specimen, it binds specifically and is sandwiched by an HRP-conjugated Detection Antibody.'}
                </p>
              </div>

              {/* HRP + TMB + Stop Reaction Card */}
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 space-y-1.5 text-amber-950">
                <div className="font-extrabold text-xs">
                  {isAr
                    ? '2. التفاعل الإنزيمي اللوني (HRP + TMB ← 1M H₂SO₄)'
                    : '2. Enzymatic Chromogenic Reaction (HRP + TMB → 1M H₂SO₄)'}
                </div>
                <p className="font-semibold leading-relaxed text-xs">
                  {isAr
                    ? 'يؤكسد إنزيم HRP ركيزة TMB عديمة اللون في الظلام إلى منتج أزرق عميق يتناسب مع تركيز المستضد. إضافة 50 µL من حمض الكبريتيك (1M H₂SO₄) توقف التفاعل فوراً وتحوّل اللون الأزرق إلى أصفر ساطع يُقاس بأعلى امتصاصية عند 450 nm.'
                    : 'Bound HRP oxidizes colorless TMB substrate in the dark into a deep blue chromophore proportional to antigen concentration. Adding 50 µL of 1M H₂SO₄ stops catalysis and shifts blue instantly to bright yellow (peak absorbance at 450 nm).'}
                </p>
              </div>

              {/* 450 nm OD Cut-Off & Validity Table */}
              <div className="rounded-2xl border border-slate-200 overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-extrabold border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3 text-start">
                        {isAr ? 'المعيار التحليلي (450 nm)' : '450 nm Evaluation Criterion'}
                      </th>
                      <th className="py-2 px-3 text-end">
                        {isAr ? 'المعادلة / الحد' : 'Formula / Threshold'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                    <tr>
                      <td className="py-2 px-3 font-extrabold text-slate-800">
                        {isAr ? 'عتبة القرار (Cut-Off Value)' : 'Clinical Cut-Off Formula'}
                      </td>
                      <td dir="ltr" className="py-2 px-3 text-end font-lab-mono font-extrabold text-sky-700">
                        Cut-Off = NC + {ELISA_CUTOFF_OFFSET.toFixed(2)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-extrabold text-slate-800">
                        {isAr ? 'صلاحية الشاهد السالب (NC)' : 'Negative Control Validity (NC)'}
                      </td>
                      <td dir="ltr" className="py-2 px-3 text-end font-lab-mono font-extrabold text-emerald-700">
                        OD &lt; {ELISA_NC_MAX_VALID_OD.toFixed(2)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-extrabold text-slate-800">
                        {isAr ? 'صلاحية الشاهد الموجب (PC)' : 'Positive Control Validity (PC)'}
                      </td>
                      <td dir="ltr" className="py-2 px-3 text-end font-lab-mono font-extrabold text-emerald-700">
                        OD ≥ {ELISA_PC_MIN_VALID_OD.toFixed(2)}
                      </td>
                    </tr>
                    <tr className="bg-sky-50/40">
                      <td className="py-2 px-3 font-extrabold text-sky-900">
                        {isAr ? 'تفسير عينة المريض (S)' : 'Patient Sample Interpretation (S)'}
                      </td>
                      <td dir="ltr" className="py-2 px-3 text-end font-lab-mono font-extrabold text-slate-800">
                        S ≥ Cut-Off → POS · S &lt; Cut-Off → NEG
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'data' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5 text-xs font-bold">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <div className="text-slate-500 text-[11px]">
                    {isAr ? 'نظافة أطراف الماصة' : 'Pipette Tip Hygiene'}
                  </div>
                  <div
                    className={`mt-1 font-extrabold ${
                      state.ncCrossContaminated
                        ? 'text-rose-600'
                        : state.tipReuseViolations > 0
                          ? 'text-amber-600'
                          : 'text-emerald-600'
                    }`}
                  >
                    {state.ncCrossContaminated
                      ? isAr
                        ? 'تلوث متبادل في NC!'
                        : 'NC Cross-Contaminated!'
                      : state.tipReuseViolations > 0
                        ? isAr
                          ? `${state.tipReuseViolations} إعادة استخدام طرف`
                          : `${state.tipReuseViolations} tip reuse(s)`
                        : isAr
                          ? 'أطراف معقّمة جديدة ✓'
                          : 'Fresh Sterile Tips ✓'}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <div className="text-slate-500 text-[11px]">
                    {isAr ? 'دورات الغسيل (Wash Buffer)' : 'Wash Buffer Cycles'}
                  </div>
                  <div
                    dir="ltr"
                    className={`mt-1 font-lab-mono text-base font-extrabold tabular-nums ${
                      state.washCycles >= ELISA_REQUIRED_WASH_CYCLES
                        ? 'text-emerald-600'
                        : 'text-amber-600'
                    }`}
                  >
                    {state.washCycles} / {ELISA_REQUIRED_WASH_CYCLES}
                  </div>
                </div>
              </div>

              {state.readerScanComplete && (
                <div className="rounded-2xl border border-slate-200 overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 text-slate-600 font-extrabold border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3 text-start">{isAr ? 'البئر' : 'Well'}</th>
                        <th className="py-2 px-3 text-end" dir="ltr">OD 450 nm</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-bold">
                      {(
                        [
                          { id: 'Blank', val: od.blank },
                          { id: 'NC', val: od.nc },
                          { id: 'PC', val: od.pc },
                          { id: 'S', val: od.sample },
                        ] as const
                      ).map((row) => (
                        <tr key={row.id}>
                          <td className="py-2 px-3 text-slate-800">{row.id}</td>
                          <td dir="ltr" className="py-2 px-3 text-end font-lab-mono tabular-nums text-sky-700">
                            {row.val.toFixed(3)}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-sky-50/60">
                        <td className="py-2 px-3 font-extrabold text-sky-900">
                          {isAr ? 'العتبة (Cut-Off)' : 'Cut-Off (NC + 0.15)'}
                        </td>
                        <td dir="ltr" className="py-2 px-3 text-end font-lab-mono font-extrabold text-sky-800 tabular-nums">
                          {od.cutOff.toFixed(3)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

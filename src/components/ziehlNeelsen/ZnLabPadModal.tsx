import React, { useEffect, useState } from 'react';
import { BookOpen, ClipboardList, FlaskConical, X } from 'lucide-react';
import { Language } from '../../types/lab';
import { ZN_SPECIMENS, ZN_WHO_GRADES, ZnState } from '../../engine/ziehlNeelsenEngine';

interface ZnLabPadModalProps {
  open: boolean;
  lang: Language;
  state: ZnState;
  onClose: () => void;
}

type LabPadTab = 'mechanism' | 'sop' | 'log';

export const ZnLabPadModal: React.FC<ZnLabPadModalProps> = ({
  open,
  lang,
  state,
  onClose,
}) => {
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<LabPadTab>('mechanism');

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const specimen = ZN_SPECIMENS[state.specimenId];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-3 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className="w-full max-w-2xl max-h-[88dvh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-100 border border-rose-200 text-rose-700 flex items-center justify-center shrink-0">
              <BookOpen className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                {isAr
                  ? 'دليل المختبر — صبغة تسيل–نيلسن (WHO / CLSI M48)'
                  : 'LabPad — Ziehl-Neelsen AFB Reference (WHO / CLSI M48)'}
              </h2>
              <p className="text-xs text-slate-500 truncate">
                {isAr
                  ? `العينة النشطة: ${specimen.sampleCode} — كشف العصيات المقاومة للحمض`
                  : `Active Sample: ${specimen.sampleCode} — Acid-Fast Bacilli Microscopy`}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="zn-labpad-close"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق دليل المختبر' : 'Close LabPad'}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1.5 px-4 pt-3 pb-2 border-b border-slate-100 bg-white shrink-0">
          {(
            [
              {
                id: 'mechanism',
                icon: FlaskConical,
                label: isAr ? 'الآلية وتصنيف WHO' : 'Mechanism & WHO Scale',
              },
              {
                id: 'sop',
                icon: BookOpen,
                label: isAr ? 'بروتوكول التلوين' : '3-Stage SOP',
              },
              {
                id: 'log',
                icon: ClipboardList,
                label: isAr ? `سجل الجلسة (${state.logs.length})` : `Run Log (${state.logs.length})`,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4 text-xs sm:text-sm text-slate-700">
          {tab === 'mechanism' && (
            <>
              <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200 space-y-1.5">
                <h3 className="font-extrabold text-rose-900">
                  {isAr
                    ? '1. آلية مقاومة الحمض (أحماض الميكوليك — Mycolic Acids)'
                    : '1. Acid-Fast Mechanism (Waxy Mycolic Acids)'}
                </h3>
                <p className="leading-relaxed text-slate-700">
                  {isAr
                    ? 'تمتلك عصيات المتفطرات (Mycobacterium spp.) جداراً خلوياً شمعياً غنياً بأحماض الميكوليك طويلة السلسلة؛ يمنع هذا الغلاف نفاذ صبغة غرام العادية، لكن التسخين اللطيف (60–70°م) مع الفينول في صبغة كاربول فوكسين يلين الطبقة الشمعية ويُدخل الصبغة القرمزية. بعد التبريد، تقاوم العصيات إزالة اللون بحمض–كحول 3% فتبقى قرمزية ساطعة بينما تتلوّن الخلفية بأزرق الميثيلين.'
                    : 'Mycobacteria possess a lipid-rich, waxy cell wall packed with long-chain mycolic acids. Gentle steaming (60–70 °C) plus phenol in 1% Carbol Fuchsin softens this waxy envelope so dye penetrates. Once cooled, AFB resist 3% Acid-Alcohol decolorization and appear bright magenta-red against a Methylene Blue background.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <h4 className="font-extrabold text-amber-900 mb-1">
                    {isAr ? 'قاعدة التبخير vs الغليان' : 'Steaming vs. Boiling Rule'}
                  </h4>
                  <p className="text-xs leading-relaxed text-amber-900/90">
                    {isAr
                      ? 'حافظ على حرارة الشريحة بين 60–70°م بتمرير اللهب ذهاباً وإياباً لمدة 5 دقائق. غليان الصبغة (≥90°م) أو جفافها يسبب ترسّباً بلورياً كاذباً.'
                      : 'Maintain gentle steaming at 60–70 °C by sweeping flame back-and-forth for 5 min. Boiling (≥90 °C) dries dye into false-positive crystals.'}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-sky-50 border border-sky-200">
                  <h4 className="font-extrabold text-sky-900 mb-1">
                    {isAr ? 'إزالة اللون بحمض–كحول 3%' : '3% Acid-Alcohol Timing'}
                  </h4>
                  <p className="text-xs leading-relaxed text-sky-900/90">
                    {isAr
                      ? 'أزِل اللون لمدة 15–30 ثانية حتى يتبقّى لون وردي باهت ثم اشطف بالماء المقطر فوراً لإيقاف التفاعل وحماية العصيات.'
                      : 'Decolorize for 15–30 seconds until only faint pink remains, then rinse promptly with distilled water to preserve AFB intensity.'}
                  </p>
                </div>
              </div>

              {/* Official WHO / IUATLD Grading Table */}
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-3 py-2 bg-slate-100 border-b border-slate-200 font-extrabold text-slate-800 text-xs">
                  {isAr
                    ? 'مقياس منظمة الصحة العالمية (WHO / IUATLD) لتصنيف مسحة AFB'
                    : 'Official WHO / IUATLD Acid-Fast Smear Grading Scale'}
                </div>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <th className="py-2 px-3 text-start font-bold">{isAr ? 'الدرجة' : 'Grade'}</th>
                      <th className="py-2 px-3 text-start font-bold">
                        {isAr ? 'عدد العصيات (عدسة 100×)' : 'AFB Count (100× Oil)'}
                      </th>
                      <th className="py-2 px-3 text-start font-bold">{isAr ? 'النتيجة' : 'Result'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ZN_WHO_GRADES.map((g) => (
                      <tr key={g.grade} className="hover:bg-slate-50/70">
                        <td className="py-2 px-3 font-extrabold text-slate-900">{g.label[lang]}</td>
                        <td className="py-2 px-3 font-semibold text-slate-700">{g.criterion[lang]}</td>
                        <td className="py-2 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md font-bold ${
                              g.afbResult === 'positive'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-sky-100 text-sky-800'
                            }`}
                          >
                            {g.afbResult === 'positive'
                              ? isAr
                                ? 'إيجابي AFB+'
                                : 'AFB Positive'
                              : isAr
                              ? 'سلبي AFB−'
                              : 'AFB Negative'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {tab === 'sop' && (
            <div className="space-y-2.5">
              {[
                {
                  step: '1',
                  title: isAr ? 'تحضير المسحة والتثبيت الحراري' : 'Smear Preparation & Heat Fixation',
                  desc: isAr
                    ? 'اختر الجزء القيحي المخاطي بالحلقة العقيمة، افرده بمسحة بيضاوية (2 × 1 سم)، ثم مرّر الشريحة بالملقط فوق اللهب 3 مرات دون إبقائها ساكنة.'
                    : 'Collect mucopurulent sputum with a sterile loop, spread a 2 × 1 cm oval smear, then pass slide through upper flame 3 times smoothly without scorching.',
                },
                {
                  step: '2',
                  title: isAr ? 'التلوين الساخن بصبغة كاربول فوكسين (1%)' : 'Hot 1% Carbol Fuchsin Steaming',
                  desc: isAr
                    ? 'اغمر المسحة بالكامل بكاربول فوكسين، ثم حرّك اللهب اليدوي بلطف أسفل الشريحة للحفاظ على تبخير لطيف (60–70°م) لمدة 5 دقائق دون غليان، ثم اشطف بالماء المقطر.'
                    : 'Flood smear completely with 1% Carbol Fuchsin, sweep flame gently underneath to keep light steam (60–70 °C) for 5 min without boiling, then rinse with distilled water.',
                },
                {
                  step: '3',
                  title: isAr ? 'إزالة اللون والتلوين المضاد' : 'Decolorization & Methylene Blue Counterstain',
                  desc: isAr
                    ? 'أزِل اللون بـ 3% حمض–كحول (15–30 ث) واشطف بالماء المقطر، ثم اغمر الشريحة بأزرق الميثيلين (0.3% لمدة دقيقة) واشطف برفق.'
                    : 'Decolorize with 3% Acid-Alcohol (15–30 s), rinse immediately, counterstain with 0.3% Methylene Blue (1 min), and rinse gently.',
                },
                {
                  step: '4',
                  title: isAr ? 'الفحص بالعدسة الزيتية 100×' : '100× Oil-Immersion Microscopy',
                  desc: isAr
                    ? 'ضع قطرة زيت غمر، ثبّت الشريحة على المنضدة، اضبط الضابط الدقيق، وامسح عدة حقول لتحديد العصيات القرمزية المسبحية وتقدير درجة WHO.'
                    : 'Apply 1 drop of immersion oil, mount slide on stage, adjust Fine Focus wheel until sharp, and pan multiple fields to grade magenta beaded rods per WHO scale.',
                },
              ].map((s) => (
                <div
                  key={s.step}
                  className="flex gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200"
                >
                  <div className="w-7 h-7 rounded-lg bg-sky-600 text-white font-black text-xs flex items-center justify-center shrink-0">
                    {s.step}
                  </div>
                  <div>
                    <h4 className="font-extrabold text-slate-900">{s.title}</h4>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'log' && (
            <div className="space-y-2">
              {state.logs.map((entry) => (
                <div
                  key={entry.id}
                  className={`p-2.5 rounded-xl border text-xs font-medium ${
                    entry.severity === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : entry.severity === 'warning'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <span className="font-extrabold me-1.5">
                    {isAr ? `[المرحلة ${entry.scene}]` : `[Stage ${entry.scene}]`}
                  </span>
                  {entry.text[lang]}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

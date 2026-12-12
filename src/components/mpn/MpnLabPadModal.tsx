import React, { useEffect, useState } from 'react';
import { BookOpen, Calculator, ClipboardList, FlaskConical, X } from 'lucide-react';
import { Language } from '../../types/lab';
import { MPN_TRACKS, MpnState } from '../../engine/mpnEngine';

interface MpnLabPadModalProps {
  open: boolean;
  lang: Language;
  state: MpnState;
  onClose: () => void;
}

type MpnLabPadTab = 'phases' | 'math' | 'log';

export const MpnLabPadModal: React.FC<MpnLabPadModalProps> = ({
  open,
  lang,
  state,
  onClose,
}) => {
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<MpnLabPadTab>('phases');
  const track = MPN_TRACKS[state.trackId];

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="mpn-labpad-modal"
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88dvh] rounded-2xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-slate-900 text-white shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 text-sky-400 shrink-0" />
            <h2 className="text-sm sm:text-base font-extrabold truncate">
              {isAr
                ? 'مفكرة المختبر — العدد الأكثر احتمالاً للقولونيات (\u2066MPN — ISO 4831 / APHA 9221\u2069)'
                : 'LabPad — Most Probable Number (MPN — ISO 4831 / APHA 9221)'}
            </h2>
          </div>
          <button
            type="button"
            data-testid="mpn-labpad-close"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Strip */}
        <div className="flex items-center gap-1 p-2 bg-slate-100 border-b border-slate-200 shrink-0">
          {(
            [
              {
                id: 'phases',
                icon: FlaskConical,
                ar: 'مراحل \u2066LST / BGLB / EC\u2069',
                en: 'LST / BGLB / EC Phases',
              },
              {
                id: 'math',
                icon: Calculator,
                ar: 'قواعد درهام ورياضيات \u2066MPN\u2069',
                en: 'Durham & MPN Math',
              },
              {
                id: 'log',
                icon: ClipboardList,
                ar: 'سجل أنابيب \u20663×3\u2069 المباشر',
                en: 'Live 3×3 Tube Log',
              },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex-1 py-2 px-2.5 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  active
                    ? 'bg-white text-sky-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{isAr ? t.ar : t.en}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
          {tab === 'phases' && (
            <>
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-slate-900">
                  {isAr
                    ? 'المراحل الثلاث القياسية لكشف القولونيات بطريقة MPN'
                    : 'Standard 3-Phase MPN Coliform Detection Workflow'}
                </h3>
                <p className="text-xs text-slate-600">
                  {isAr
                    ? 'يُستخدم اختبار MPN لتقدير التراكيز المنخفضة جداً من القولونيات (< 100 CFU/g) في المياه والألبان والأغذية التي يصعب عدّها على الأطباق.'
                    : 'MPN estimates very low coliform populations (< 100 CFU/g) in water, dairy, and food samples where standard plate counts lose statistical sensitivity.'}
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3 space-y-1">
                  <div className="text-xs font-extrabold text-amber-900">
                    1. {isAr ? 'الطور الاحتمالي — مرق \u2066LST (Lauryl Sulfate Tryptose)\u2069' : 'Presumptive Phase — LST (Lauryl Sulfate Tryptose) Broth'}
                  </div>
                  <p className="text-xs text-slate-700">
                    {isAr
                      ? 'تُحضَّن أنابيب 3×3 مع أنابيب درهام المقلوبة عند 35 °C لمدة 24–48 ساعة. يُعدّ الأنبوب موجباً احتمالياً عند ظهور العكارة مع فقاعة غاز محتجزة لا تقل عن 10% من ارتفاع أنبوب درهام.'
                      : '3×3 tubes with inverted Durham tubes incubate at 35 °C for 24–48 h. A tube is Presumptive Positive only when turbidity accompanies trapped gas occupying ≥ 10% of the Durham tube.'}
                  </p>
                </div>

                <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 space-y-1">
                  <div className="text-xs font-extrabold text-emerald-900">
                    2. {isAr ? 'الطور التأكيدي — مرق \u2066BGLB 2% (Brilliant Green Lactose Bile)\u2069' : 'Confirmed Phase — BGLB 2% (Brilliant Green Lactose Bile) Broth'}
                  </div>
                  <p className="text-xs text-slate-700">
                    {isAr
                      ? 'تُنقل عروة معقّمة باللهب من كل أنبوب LST موجب إلى وسط BGLB 2% وتُحضَّن عند 35 °C لمدة 24–48 ساعة. تُثبّط أملاح الصفراء والأخضر اللامع البكتيريا موجبة الغرام المسببة للغاز الكاذب (مثل العصيات والكلوستريديا).'
                      : 'A flamed & cooled loop transfers inoculum from every gas-positive LST tube into emerald-green BGLB 2% (35 °C, 24–48 h). Brilliant green dye and 2% oxgall inhibit false-positive Gram-positive gas producers.'}
                  </p>
                </div>

                <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-3 space-y-1">
                  <div className="text-xs font-extrabold text-sky-900">
                    3. {isAr ? 'التأكيد البرازي / الإشريكية القولونية — وسط \u2066EC Broth (44.5 °C)\u2069' : 'Fecal Coliforms / E. coli — EC Broth at 44.5 °C'}
                  </div>
                  <p className="text-xs text-slate-700">
                    {isAr
                      ? 'للتفريق بين القولونيات الكلية والقولونيات البرازية أو الإشريكية القولونية (E. coli)، تُنقل عروة من الأنابيب الموجبة إلى مرق EC Broth في حمام مائي عند 44.5 °C لمدة 24 ساعة أو تُزرع على آغار EMB/MacConkey.'
                      : 'To differentiate Total Coliforms from Fecal Coliforms / E. coli, transfer positive loops into EC Broth in a 44.5 °C ± 0.2 °C water bath for 24 h (gas+) or streak onto EMB/MacConkey agar.'}
                  </p>
                </div>
              </div>
            </>
          )}

          {tab === 'math' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-3 space-y-1">
                  <div className="text-xs font-extrabold text-sky-900">
                    {isAr ? 'لماذا 2× LST لعينة 10 mL ماء؟' : 'Why 2× Double-Strength LST for 10 mL Water?'}
                  </div>
                  <p className="text-xs text-slate-700">
                    {isAr
                      ? 'إضافة 10 mL من الماء إلى 10 mL من المرق تضاعف الحجم الكلي إلى 20 mL؛ لذا يجب استخدام مرق مضاعف القوة (2× LST) للحفاظ على تركيز المغذيات واللوريل سلفات عند 1× بعد الخلط.'
                      : 'Adding 10 mL water to 10 mL broth doubles the total volume to 20 mL. Double-strength (2× LST) maintains final 1× nutrient and lauryl sulfate concentrations after mixing.'}
                  </p>
                </div>

                <div className="rounded-xl bg-rose-50/70 border border-rose-200 p-3 space-y-1">
                  <div className="text-xs font-extrabold text-rose-900">
                    {isAr ? 'فحص فقاعة أنبوب درهام قبل التلقيح' : 'Pre-Inoculation Durham Bubble Check'}
                  </div>
                  <p className="text-xs text-slate-700">
                    {isAr
                      ? 'يجب طرد أي فقاعة هواء عالقة داخل أنبوب درهام المقلوب قبل التلقيح بإمالة الأنبوب أو النقر عليه؛ وإلا ستُقرأ لاحقاً كغاز تخمّر موجب كاذب!'
                      : 'Always inspect and tilt tubes to expel any pre-existing trapped air inside the inverted Durham tube before inoculation; otherwise it mimics fermentation gas!'}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-slate-900 text-white p-3.5 space-y-2">
                <div className="text-xs font-extrabold text-sky-300">
                  {isAr ? 'معادلة تعديل معامل التخفيف في جداول MPN' : 'MPN Dilution-Factor Adjustment Formula'}
                </div>
                <div dir="ltr" className="font-lab-mono text-xs text-emerald-300 font-bold">
                  Water (10 / 1.0 / 0.1 mL): MPN / 100 mL = Table Value × (1.0 / Middle Volume mL)
                </div>
                <div dir="ltr" className="font-lab-mono text-xs text-amber-300 font-bold">
                  Food (0.1 / 0.01 / 0.001 g): MPN / g = Table Value × (0.01 / Middle Mass g)
                </div>
                <p className="text-xs text-slate-300">
                  {isAr
                    ? 'إذا استُخدمت تخفيفات أعلى (مثل 10⁻² و10⁻³ و10⁻⁴)، يُضرب دليل الجدول في 10 للحصول على MPN/g الحقيقي مع فاصل الثقة 95%.'
                    : 'If higher dilutions are selected (e.g. 10⁻², 10⁻³, 10⁻⁴), multiply the table value by 10 to obtain the true MPN/g along with its 95% confidence limits.'}
                </p>
              </div>
            </>
          )}

          {tab === 'log' && (
            <div className="space-y-3">
              <div className="rounded-xl bg-slate-900 text-white p-3.5 space-y-1">
                <div className="text-xs font-bold text-sky-300">{track.standardCode}</div>
                <div className="text-sm font-extrabold">{track.sampleName[lang]}</div>
                <div className="text-xs text-slate-300">{track.qcLimitText[lang]}</div>
              </div>

              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <table className="w-full text-xs text-start border-collapse">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="p-2 font-bold">{isAr ? 'الأنبوب' : 'Tube'}</th>
                      <th className="p-2 font-bold">{isAr ? 'التخفيف' : 'Set'}</th>
                      <th className="p-2 font-bold">{isAr ? 'LST الاحتمالي' : 'LST Presumptive'}</th>
                      <th className="p-2 font-bold">{isAr ? 'BGLB 2% المؤكَّد' : 'BGLB 2% Confirmed'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-lab-mono tabular-nums">
                    {state.tubes.map((t) => {
                      const setSpec = track.sets[t.setIndex];
                      return (
                        <tr key={t.id}>
                          <td dir="ltr" className="p-2 font-bold text-slate-900">
                            {t.id.toUpperCase()}
                          </td>
                          <td dir="ltr" className="p-2 text-slate-600">
                            {setSpec.shortLabel}
                          </td>
                          <td dir="ltr" className="p-2">
                            {!state.lstIncubated
                              ? t.inoculated
                                ? 'Inoc.'
                                : '—'
                              : t.isPresumptivePositive
                              ? `Gas ${t.lstGasPct}% (+)`
                              : t.lstTurbid
                              ? 'Turbid / No Gas (−)'
                              : 'Clear (−)'}
                          </td>
                          <td dir="ltr" className="p-2 font-bold">
                            {!state.bglbIncubated
                              ? t.bglbInoculated
                                ? 'Inoc.'
                                : '—'
                              : t.isConfirmedPositive
                              ? `Gas ${t.bglbGasPct}% (+)`
                              : t.isFalsePositiveSuppressed
                              ? 'Inhibited (−)'
                              : '—'}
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
};

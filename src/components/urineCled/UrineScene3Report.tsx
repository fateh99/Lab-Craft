import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Grid3X3,
  Microscope,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  URINE_ORDERS,
  URINE_SCENARIOS,
  UrineClinicalVerdictChoice,
  UrineColonySpec,
  UrineCultureState,
  UrineMorphologyChoice,
  buildCfuOptions,
  generateCledColonies,
  getActualColonyCount,
} from '../../engine/urineCledEngine';
import { useI18n } from '../../i18n/I18nContext';

export interface UrineScene3ReportProps {
  state: UrineCultureState;
  onMarkInspected: () => void;
  onToggleTapColony: (colonyId: string) => void;
  onSelectMorphology: (choice: UrineMorphologyChoice) => void;
  onSelectCfuOption: (optionId: string) => void;
  onSelectVerdict: (choice: UrineClinicalVerdictChoice) => void;
  onSubmitReport: () => void;
}

function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return isMobile;
}

function renderColonyStyle(kind: UrineColonySpec['kind']): {
  fill: string;
  stroke: string;
  halo?: string;
} {
  switch (kind) {
    case 'ecoli-yellow':
      return { fill: '#facc15', stroke: '#ca8a04', halo: '#fef08a' };
    case 'proteus-blue':
      return { fill: '#7dd3fc', stroke: '#0369a1' };
    case 'staph-white':
      return { fill: '#f8fafc', stroke: '#94a3b8' };
    case 'enterococcus-tiny':
      return { fill: '#cbd5e1', stroke: '#475569' };
  }
}

/**
 * Scene 3 — Incubated CLED Plate, Full-Screen Magnified Colony Counter
 * (1× / 2× zoom + countable grid overlay + tap-to-count audio),
 * Quantitative CFU/mL Formula Card, and Scrollable Clinical Report Submission.
 */
export function UrineScene3Report({
  state,
  onMarkInspected,
  onToggleTapColony,
  onSelectMorphology,
  onSelectCfuOption,
  onSelectVerdict,
  onSubmitReport,
}: UrineScene3ReportProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const isMobile = useIsMobileViewport();

  const order = URINE_ORDERS[state.orderId];
  const scenario = URINE_SCENARIOS[state.scenarioId];

  const [lensOpen, setLensOpen] = useState(false);
  const [zoom2x, setZoom2x] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [showReportPanel, setShowReportPanel] = useState(false);

  const colonies = useMemo(
    () => generateCledColonies(state.scenarioId, state.orderId),
    [state.scenarioId, state.orderId]
  );
  const actualCountN = useMemo(
    () => getActualColonyCount(state.orderId, state.scenarioId),
    [state.orderId, state.scenarioId]
  );
  const cfuOptions = useMemo(
    () => buildCfuOptions(state.orderId, state.scenarioId),
    [state.orderId, state.scenarioId]
  );

  const vw = isMobile ? 420 : 880;
  const vh = isMobile ? 560 : 500;
  const platePos = isMobile ? { x: 210, y: 186 } : { x: 280, y: 214 };
  const plateRadius = isMobile ? 104 : 118;

  const openMagnifiedCounter = () => {
    onMarkInspected();
    setLensOpen(true);
  };

  const canSubmit =
    state.selectedMorphology !== null &&
    state.selectedCfuOptionId !== null &&
    state.selectedVerdict !== null &&
    !state.submitted;

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-50 overflow-hidden relative">
      {/* Compact Header Bar */}
      <div className="shrink-0 px-3 sm:px-4 py-1.5 sm:py-2 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="shrink-0 px-2 py-0.5 rounded-md bg-teal-100 text-teal-900 text-xs font-extrabold">
            {isAr ? 'المرحلة ٣ · العدّ والتقرير السريري' : 'Scene 3 · Count & Clinical Report'}
          </span>
          <p className="text-xs sm:text-sm font-bold text-slate-800 leading-snug">
            {showReportPanel
              ? isAr
                ? 'أدخل شكل المستعمرات واحسب CFU/mL ثم أصدِر التقرير السريري النهائي'
                : 'Select CLED Morphology, compute CFU/mL, and issue the final clinical report'
              : isAr
              ? 'انقر على طبق CLED المحضون لفتح عدّاد المستعمرات المكبّر (1× / 2× + شبكة العدّ)'
              : 'Tap the incubated CLED plate to open the Magnified Colony Counter (1× / 2× + Grid)'}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={openMagnifiedCounter}
            data-testid="urine-open-lens-btn"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
          >
            <Microscope className="w-3.5 h-3.5 text-teal-300" />
            <span>{isAr ? 'العدّاد المكبّر' : 'Colony Counter'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowReportPanel((v) => !v)}
            data-testid="urine-toggle-report-btn"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold cursor-pointer"
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>
              {showReportPanel
                ? isAr
                  ? 'عرض الطبق'
                  : 'Show Plate'
                : isAr
                ? 'التقرير السريري'
                : 'Clinical Report'}
            </span>
          </button>
        </div>
      </div>

      {/* ================= VIEW A: INCUBATED CLED PLATE INSPECTION BENCH ================= */}
      {!showReportPanel && (
        <div className="relative flex-1 min-h-0 w-full flex items-center justify-center bg-[#f1f5f9] p-0.5 sm:p-2 overflow-hidden">
          <svg
            viewBox={`0 0 ${vw} ${vh}`}
            preserveAspectRatio="xMidYMid meet"
            data-testid="urine-scene3-svg"
            className="w-full h-full max-w-[960px] select-none touch-none"
          >
            <defs>
              <radialGradient id="cledIncubatedBg" cx="42%" cy="38%" r="64%">
                <stop
                  offset="0%"
                  stopColor={scenario.agarTurnsYellow ? '#fef9c3' : '#99f6e4'}
                />
                <stop
                  offset="55%"
                  stopColor={scenario.agarTurnsYellow ? '#fde047' : '#2dd4bf'}
                />
                <stop
                  offset="100%"
                  stopColor={scenario.agarTurnsYellow ? '#eab308' : '#0f766e'}
                />
              </radialGradient>
              <filter id="urineShadow3" x="-15%" y="-15%" width="130%" height="135%">
                <feDropShadow dx="0" dy="3" stdDeviation="3.5" floodColor="#0f172a" floodOpacity="0.16" />
              </filter>
            </defs>

            <rect x="0" y="0" width={vw} height={vh} rx="14" fill="#f1f5f9" />

            {/* Top / Main Panel */}
            <g data-tour="urine-counter-stage">
              <rect
                x={isMobile ? 12 : 24}
                y={isMobile ? 12 : 16}
                width={isMobile ? 396 : 832}
                height={isMobile ? 336 : 468}
                rx="16"
                fill="#ffffff"
                stroke="#cbd5e1"
                strokeWidth="1.6"
              />
              <text
                x={isMobile ? 210 : 440}
                y={isMobile ? 36 : 42}
                textAnchor="middle"
                fill="#0f172a"
                fontSize={isMobile ? 14 : 16}
                fontWeight="800"
              >
                {isAr
                  ? 'طبق \u2066CLED Agar\u2069 بعد التحضين الهوائي (\u206618–24 h @ 35–37 °C\u2069)'
                  : 'Incubated CLED Agar Plate (18–24 h Aerobic @ 35–37 °C)'}
              </text>

              {/* Tappable Incubated CLED Plate */}
              <g
                transform={`translate(${platePos.x}, ${platePos.y})`}
                onClick={openMagnifiedCounter}
                data-testid="urine-incubated-cled-plate"
                className="cursor-pointer"
                filter="url(#urineShadow3)"
              >
                <circle
                  cx="0"
                  cy="0"
                  r={plateRadius + 7}
                  fill="#e2e8f0"
                  stroke="#0d9488"
                  strokeWidth="2.8"
                />
                <circle cx="0" cy="0" r={plateRadius} fill="url(#cledIncubatedBg)" />

                {/* Rendered Colonies (Zero Swarming on Proteus!) */}
                {colonies.map((c) => {
                  const cx = c.nx * (plateRadius - 12);
                  const cy = c.ny * (plateRadius - 12);
                  const style = renderColonyStyle(c.kind);
                  const r = Math.max(2.6, c.radiusPx * (isMobile ? 0.85 : 1.0));
                  return (
                    <g key={c.id}>
                      {style.halo && (
                        <circle cx={cx} cy={cy} r={r * 1.9} fill={style.halo} fillOpacity="0.45" />
                      )}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={r}
                        fill={style.fill}
                        stroke={style.stroke}
                        strokeWidth="1"
                      />
                      <circle
                        cx={cx - r * 0.25}
                        cy={cy - r * 0.25}
                        r={Math.max(0.8, r * 0.25)}
                        fill="#ffffff"
                        fillOpacity="0.65"
                      />
                    </g>
                  );
                })}

                {/* Glass Specular Reflection */}
                <path
                  d={`M ${-plateRadius * 0.68} ${-plateRadius * 0.34} A ${plateRadius * 0.8} ${
                    plateRadius * 0.8
                  } 0 0 1 ${plateRadius * 0.38} ${-plateRadius * 0.68}`}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="3.4"
                  strokeOpacity="0.58"
                  strokeLinecap="round"
                />

                <text
                  x="0"
                  y={plateRadius + 28}
                  textAnchor="middle"
                  fill="#0f172a"
                  fontSize="15"
                  fontWeight="900"
                  direction="ltr"
                >
                  CLED Agar · {order.loopVolumeUl} µL
                </text>
                <text
                  x="0"
                  y={plateRadius + 46}
                  textAnchor="middle"
                  fill="#0f766e"
                  fontSize="12.5"
                  fontWeight="800"
                >
                  {isAr ? 'انقر على الطبق لفتح العدّاد المكبّر 🔍' : 'Tap Plate for Magnified Counter 🔍'}
                </text>
              </g>

              {/* Desktop / Mobile Calibration & Counting Summary Card */}
              <g
                transform={isMobile ? 'translate(210, 448)' : 'translate(632, 236)'}
                filter="url(#urineShadow3)"
              >
                <rect
                  x={isMobile ? -194 : -184}
                  y={isMobile ? -86 : -144}
                  width={isMobile ? 388 : 368}
                  height={isMobile ? 174 : 288}
                  rx="16"
                  fill="#0f172a"
                  stroke="#334155"
                  strokeWidth="1.6"
                />
                <text
                  x="0"
                  y={isMobile ? -58 : -112}
                  textAnchor="middle"
                  fill="#2dd4bf"
                  fontSize={isMobile ? 14 : 15.5}
                  fontWeight="900"
                >
                  {isAr ? 'معادلة الحساب الكمي (CFU/mL)' : 'Quantitative CFU/mL Formula'}
                </text>
                <text
                  x="0"
                  y={isMobile ? -28 : -74}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize={isMobile ? 16 : 18}
                  fontWeight="900"
                  fontFamily="monospace"
                  direction="ltr"
                >
                  CFU/mL = N × {order.multiplier.toLocaleString('en-US')}
                </text>
                <text
                  x="0"
                  y={isMobile ? -4 : -44}
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize={isMobile ? 12 : 13}
                  fontWeight="700"
                >
                  {order.loopVolumeUl === 1
                    ? isAr
                      ? 'لوب 1 µL (0.001 mL) ← كل مستعمرة = 1,000 CFU/mL'
                      : '1 µL loop (0.001 mL) → 1 colony = 1,000 CFU/mL'
                    : isAr
                    ? 'لوب 10 µL (0.01 mL) ← كل مستعمرة = 100 CFU/mL'
                    : '10 µL loop (0.01 mL) → 1 colony = 100 CFU/mL'}
                </text>

                {/* Observed Count Readout Box */}
                <rect
                  x={isMobile ? -168 : -154}
                  y={isMobile ? 14 : -18}
                  width={isMobile ? 336 : 308}
                  height={isMobile ? 56 : 78}
                  rx="12"
                  fill="#1e293b"
                  stroke="#0d9488"
                  strokeWidth="1.4"
                />
                <text
                  x="0"
                  y={isMobile ? 38 : 14}
                  textAnchor="middle"
                  fill="#cbd5e1"
                  fontSize="12"
                  fontWeight="700"
                >
                  {state.plateInspected
                    ? isAr
                      ? 'إجمالي المستعمرات المرصودة على الطبق (N):'
                      : 'Total Plate Colony Count (N):'
                    : isAr
                    ? 'افتح العدّاد المكبّر لقراءة عدد المستعمرات (N)'
                    : 'Open Magnified Counter to read colony count (N)'}
                </text>
                <text
                  x="0"
                  y={isMobile ? 60 : 44}
                  textAnchor="middle"
                  fill="#facc15"
                  fontSize={isMobile ? 18 : 22}
                  fontWeight="900"
                  fontFamily="monospace"
                  direction={state.plateInspected && isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="embed"
                >
                  {state.plateInspected
                    ? isAr
                      ? `N = ${actualCountN} مستعمرة`
                      : `N = ${actualCountN} colonies`
                    : 'N = ?'}
                </text>

                {!isMobile && (
                  <text
                    x="0"
                    y="102"
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="12"
                    fontWeight="700"
                  >
                    {isAr
                      ? 'قارن اللون (أصفر LF+ أم أزرق NLF−) والنقاء (نوع واحد أم ≥ 3)'
                      : 'Assess color (Yellow LF+ vs Blue NLF−) & purity (1 vs ≥ 3 types)'}
                  </text>
                )}
              </g>
            </g>
          </svg>
        </div>
      )}

      {/* ================= VIEW B: SCROLLABLE QUANTITATIVE CALCULATION & CLINICAL REPORT ================= */}
      {showReportPanel && (
        <div
          className="flex-1 min-h-0 overflow-y-auto pb-8 px-3 sm:px-6 py-4"
          data-testid="urine-clinical-report-panel"
        >
          <div className="max-w-3xl mx-auto space-y-4">
            {/* Formula & Specimen Summary Header Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-extrabold text-teal-700">
                    ASM CMPH · UK SMI B 41 · {order.shortBadge[lang]}
                  </div>
                  <h2 className="text-base sm:text-lg font-black text-slate-900">
                    {isAr
                      ? 'حساب CFU/mL وإصدار تقرير زرع البول الكمي'
                      : 'Quantitative CFU/mL Calculation & Clinical Urine Report'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={openMagnifiedCounter}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
                >
                  <Search className="w-4 h-4 text-teal-300" />
                  <span>{isAr ? 'فتح العدّاد المكبّر (1×/2×)' : 'Inspect Counter (1×/2×)'}</span>
                </button>
              </div>

              {/* Quantitative Calculation Card */}
              <div className="bg-slate-900 text-white rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 border border-slate-700">
                <div className="flex items-center gap-2.5">
                  <Calculator className="w-5 h-5 text-teal-400 shrink-0" />
                  <div>
                    <div className="text-xs text-slate-400 font-bold">
                      {isAr ? 'معادلة اللوب المعايَر:' : 'Calibrated Loop Formula:'}
                    </div>
                    <div className="font-mono font-black text-sm sm:text-base text-teal-300 tabular-nums" dir="ltr">
                      CFU/mL = N × {order.multiplier.toLocaleString('en-US')}
                      <span className="text-slate-400 text-xs ms-2">
                        ({order.loopVolumeUl} µL = {order.loopVolumeMl} mL)
                      </span>
                    </div>
                  </div>
                </div>
                <div className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-mono font-black text-amber-300 tabular-nums" dir="ltr">
                  {state.plateInspected ? `Observed N = ${actualCountN}` : 'Inspect plate for N'}
                </div>
              </div>

              {!state.plateInspected && (
                <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 flex items-center gap-2 text-amber-900 text-xs font-bold">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    {isAr
                      ? 'افتح العدّاد المكبّر أولاً لمعاينة لون المستعمرات وقراءة العدد N بدقة قبل الحساب.'
                      : 'Open the Magnified Colony Counter first to examine colony purity/color and read count N.'}
                  </span>
                </div>
              )}
            </div>

            {/* Step 1: CLED Morphology & Purity */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-sm">
              <h3 className="text-sm font-extrabold text-slate-900">
                {isAr
                  ? '١. حدّد شكل المستعمرات ونقاء النمو على وسط CLED Agar:'
                  : '1. Select Observed CLED Morphology & Culture Purity:'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  {
                    id: 'pure-yellow-lf' as const,
                    swatch: 'bg-yellow-400 ring-2 ring-amber-500',
                    title: isAr ? 'نمو نقي أصفر مخمّر للاكتوز (LF+)' : 'Pure Yellow LF+ Colonies',
                    sub: isAr
                      ? 'مستعمرات صفراء معتمة تحوّل CLED للأصفر (مثل E. coli)'
                      : 'Opaque yellow colonies shifting CLED yellow (e.g. E. coli)',
                  },
                  {
                    id: 'pure-blue-nlf' as const,
                    swatch: 'bg-sky-400 ring-2 ring-sky-600',
                    title: isAr
                      ? 'نمو نقي أزرق/رمادي غير مخمّر (NLF−) دون زحف'
                      : 'Pure Blue/Grey NLF− (No Swarming)',
                    sub: isAr
                      ? 'مستعمرات زرقاء منفصلة دون زحف بفضل CLED (مثل Proteus)'
                      : 'Discrete blue-grey colonies with zero swarming (e.g. Proteus)',
                  },
                  {
                    id: 'mixed-3plus' as const,
                    swatch: 'bg-gradient-to-tr from-yellow-400 via-slate-200 to-sky-400 ring-2 ring-slate-500',
                    title: isAr ? 'نمو مختلط (≥ 3 أشكال مستعمرات)' : 'Mixed Growth (≥ 3 Morphotypes)',
                    sub: isAr
                      ? 'مستعمرات صفراء وبيضاء دقيقة وزرقاء مختلطة معاً'
                      : 'Yellow, tiny white, and blue colonies mixed together',
                  },
                  {
                    id: 'scant-negative' as const,
                    swatch: 'bg-teal-200 ring-2 ring-teal-500',
                    title: isAr ? 'نمو شحيح / متفرق جداً (< 10 مستعمرات)' : 'Scant / No Significant Growth',
                    sub: isAr
                      ? 'عدد قليل جداً من المستعمرات دون عتبة الإنتان'
                      : 'Only a few scattered colonies below clinical cutoff',
                  },
                ].map((opt) => {
                  const active = state.selectedMorphology === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSelectMorphology(opt.id)}
                      data-testid={`urine-morph-${opt.id}`}
                      className={`p-3 rounded-xl border-2 text-start transition-all cursor-pointer flex items-start gap-2.5 ${
                        active
                          ? 'bg-teal-50 border-teal-600 ring-2 ring-teal-200'
                          : 'bg-white border-slate-200 hover:border-teal-300'
                      }`}
                    >
                      <span className={`w-4 h-4 rounded-full shrink-0 mt-0.5 ${opt.swatch}`} />
                      <div>
                        <div className="text-xs sm:text-sm font-extrabold text-slate-900">
                          {opt.title}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{opt.sub}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Calculated CFU/mL (includes 10× calibrated-loop factor distractor) */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-sm">
              <h3 className="text-sm font-extrabold text-slate-900">
                {isAr
                  ? `٢. اختر التعداد الكمي المحسوب (CFU/mL) باستخدام لوب ${order.loopVolumeUl} µL (×${order.multiplier.toLocaleString('en-US')}):`
                  : `2. Select Calculated CFU/mL using the ${order.loopVolumeUl} µL Loop (×${order.multiplier.toLocaleString('en-US')}):`}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {cfuOptions.map((opt) => {
                  const active = state.selectedCfuOptionId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSelectCfuOption(opt.id)}
                      data-testid={`urine-cfu-${opt.id}`}
                      className={`p-3 rounded-xl border-2 text-start transition-all cursor-pointer font-mono tabular-nums ${
                        active
                          ? 'bg-sky-50 border-sky-600 ring-2 ring-sky-200 text-sky-950'
                          : 'bg-white border-slate-200 hover:border-sky-300 text-slate-900'
                      }`}
                      dir="ltr"
                    >
                      <div className="text-xs sm:text-sm font-black">{opt.label[lang]}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Final Clinical Microbiology Report Verdict */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-sm">
              <h3 className="text-sm font-extrabold text-slate-900">
                {isAr
                  ? '٣. أصدِر قرار التقرير السريري النهائي (ASM CMPH / UK SMI B 41):'
                  : '3. Issue Final Clinical Microbiology Report Verdict (ASM / UK SMI B 41):'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => onSelectVerdict('significant-uti')}
                  data-testid="urine-verdict-significant-uti"
                  className={`p-3.5 rounded-xl border-2 text-start transition-all cursor-pointer flex items-start gap-2.5 ${
                    state.selectedVerdict === 'significant-uti'
                      ? 'bg-rose-50 border-rose-600 ring-2 ring-rose-200'
                      : 'bg-white border-slate-200 hover:border-rose-300'
                  }`}
                >
                  <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs sm:text-sm font-black text-rose-950">
                      {isAr
                        ? 'إنتان بولي حقيقي — جراثيم مهمّة سريرياً'
                        : 'Significant Bacteriuria — True UTI'}
                    </div>
                    <div className="text-[11px] text-slate-600 mt-1">
                      {isAr
                        ? 'المتابعة للتعريف واختبار الحساسية (ID & AST)'
                        : 'Proceed to Organism ID & AST'}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectVerdict('mixed-contamination')}
                  data-testid="urine-verdict-mixed-contamination"
                  className={`p-3.5 rounded-xl border-2 text-start transition-all cursor-pointer flex items-start gap-2.5 ${
                    state.selectedVerdict === 'mixed-contamination'
                      ? 'bg-amber-50 border-amber-600 ring-2 ring-amber-200'
                      : 'bg-white border-slate-200 hover:border-amber-300'
                  }`}
                >
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs sm:text-sm font-black text-amber-950">
                      {isAr
                        ? 'تلوث مختلط من الفلورا — إعادة العينة'
                        : 'Mixed Flora Contamination'}
                    </div>
                    <div className="text-[11px] text-slate-600 mt-1">
                      {isAr
                        ? 'رفض العينة وطلب إعادة جمع بول منتصف التبول'
                        : 'Reject & request repeat clean-catch specimen'}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectVerdict('no-significant-growth')}
                  data-testid="urine-verdict-no-significant-growth"
                  className={`p-3.5 rounded-xl border-2 text-start transition-all cursor-pointer flex items-start gap-2.5 ${
                    state.selectedVerdict === 'no-significant-growth'
                      ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-200'
                      : 'bg-white border-slate-200 hover:border-emerald-300'
                  }`}
                >
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs sm:text-sm font-black text-emerald-950">
                      {isAr ? 'لا يوجد نمو مهم سريرياً' : 'No Significant Growth'}
                    </div>
                    <div className="text-[11px] text-slate-600 mt-1">
                      {isAr
                        ? 'نتيجة سلبية لإنتان المسالك البولية'
                        : 'Negative for active bacterial UTI'}
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* Submit Clinical Report CTA */}
            <div className="flex justify-end">
              <button
                type="button"
                disabled={!canSubmit}
                onClick={onSubmitReport}
                data-testid="urine-submit-report-btn"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white text-sm sm:text-base font-extrabold shadow-md cursor-pointer transition-colors"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>
                  {isAr
                    ? 'اعتماد التقرير السريري وإظهار التقييم'
                    : 'Submit Clinical Report & Debrief'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Ready Banner on Plate View */}
      {!showReportPanel && (
        <div className="shrink-0 px-3 sm:px-4 py-2.5 bg-teal-50 border-t border-teal-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-teal-950 text-xs sm:text-sm font-bold min-w-0">
            <Microscope className="w-5 h-5 text-teal-600 shrink-0" />
            <span className="truncate">
              {state.plateInspected
                ? isAr
                  ? `تمت معاينة طبق CLED (N = ${actualCountN}) — افتح نموذج التقرير السريري للحساب`
                  : `CLED Plate Inspected (N = ${actualCountN}) — open Clinical Report to compute CFU/mL`
                : isAr
                ? 'انقر على طبق CLED أو زر العدّاد المكبّر لفحص المستعمرات وعدّها'
                : 'Tap the CLED plate or Colony Counter to inspect & count colonies'}
            </span>
          </div>
          <button
            type="button"
            onClick={state.plateInspected ? () => setShowReportPanel(true) : openMagnifiedCounter}
            data-testid="urine-bottom-action-btn"
            className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer"
          >
            {state.plateInspected ? (
              <>
                <ClipboardCheck className="w-4 h-4" />
                <span>{isAr ? 'فتح التقرير السريري' : 'Open Clinical Report'}</span>
              </>
            ) : (
              <>
                <Microscope className="w-4 h-4" />
                <span>{isAr ? 'العدّاد المكبّر (1×/2×)' : 'Colony Counter (1×/2×)'}</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* ================= FULL-SCREEN MAGNIFIED COLONY COUNTER MODAL (1×/2× + GRID + TAP AUDIO) ================= */}
      {lensOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4"
          data-testid="urine-magnified-counter-modal"
        >
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl max-h-[94dvh] flex flex-col overflow-hidden shadow-2xl text-white">
            {/* Modal Header */}
            <div className="shrink-0 px-4 py-3 bg-slate-800 border-b border-slate-700 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Microscope className="w-5 h-5 text-teal-400 shrink-0" />
                <h3 className="text-sm sm:text-base font-extrabold truncate">
                  {isAr
                    ? 'عدّاد المستعمرات المكبّر على CLED Agar'
                    : 'Magnified CLED Agar Colony Counter'}
                </h3>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowGrid((g) => !g)}
                  data-testid="urine-grid-toggle-btn"
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-extrabold cursor-pointer ${
                    showGrid ? 'bg-teal-600 text-white' : 'bg-slate-700 text-slate-200'
                  }`}
                >
                  <Grid3X3 className="w-3.5 h-3.5" />
                  <span>{isAr ? 'شبكة' : 'Grid'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setZoom2x((z) => !z)}
                  data-testid="urine-zoom-toggle-btn"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold cursor-pointer"
                >
                  {zoom2x ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
                  <span dir={isAr ? 'rtl' : 'ltr'}>
                    {isAr ? (zoom2x ? 'تكبير 2×' : 'عرض 1×') : zoom2x ? '2× Zoom' : '1× View'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setLensOpen(false)}
                  className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 cursor-pointer"
                  aria-label={isAr ? 'إغلاق' : 'Close'}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs">
                <div>
                  <span className="text-slate-400 font-bold">
                    {isAr ? 'عدد المستعمرات على الطبق الكامل: ' : 'Verified Plate Count: '}
                  </span>
                  <strong className="font-mono text-amber-300 text-sm tabular-nums" dir="ltr">
                    N = {actualCountN}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 font-bold">
                    {isAr ? 'المستعمرات المعلَّمة بالنقر: ' : 'Tap-Counted Marks: '}
                  </span>
                  <strong className="font-mono text-teal-300 text-sm tabular-nums" dir="ltr">
                    {state.tappedColonyIds.length}
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                {/* Interactive Illuminated CLED Plate with Grid & Tap-to-Count Audio */}
                <div className="w-full max-w-[280px] mx-auto aspect-square">
                  <svg
                    viewBox={zoom2x ? '-70 -65 130 130' : '-120 -120 240 240'}
                    className="w-full h-full select-none rounded-full border-2 border-slate-700 bg-slate-950"
                  >
                    <defs>
                      <radialGradient id="lensCledBg" cx="40%" cy="35%" r="68%">
                        <stop
                          offset="0%"
                          stopColor={scenario.agarTurnsYellow ? '#fef9c3' : '#99f6e4'}
                        />
                        <stop
                          offset="55%"
                          stopColor={scenario.agarTurnsYellow ? '#fde047' : '#2dd4bf'}
                        />
                        <stop
                          offset="100%"
                          stopColor={scenario.agarTurnsYellow ? '#ca8a04' : '#0f766e'}
                        />
                      </radialGradient>
                    </defs>
                    <circle cx="0" cy="0" r="110" fill="url(#lensCledBg)" />

                    {/* Countable Grid Overlay */}
                    {showGrid && (
                      <g stroke="#0f172a" strokeOpacity="0.24" strokeWidth="0.9">
                        {[-75, -50, -25, 0, 25, 50, 75].map((pos) => (
                          <React.Fragment key={pos}>
                            <line x1={pos} y1="-108" x2={pos} y2="108" />
                            <line x1="-108" y1={pos} x2="108" y2={pos} />
                          </React.Fragment>
                        ))}
                      </g>
                    )}

                    {/* Tappable Colonies */}
                    {colonies.map((c) => {
                      const cx = c.nx * 96;
                      const cy = c.ny * 96;
                      const style = renderColonyStyle(c.kind);
                      const tapped = state.tappedColonyIds.includes(c.id);
                      return (
                        <g
                          key={c.id}
                          onClick={() => onToggleTapColony(c.id)}
                          data-testid="urine-tappable-colony"
                          className="cursor-pointer"
                        >
                          <circle cx={cx} cy={cy} r={c.radiusPx + 6} fill="transparent" />
                          {style.halo && (
                            <circle
                              cx={cx}
                              cy={cy}
                              r={c.radiusPx * 2.1}
                              fill={style.halo}
                              fillOpacity="0.48"
                            />
                          )}
                          <circle
                            cx={cx}
                            cy={cy}
                            r={c.radiusPx * 1.15}
                            fill={style.fill}
                            stroke={tapped ? '#f43f5e' : style.stroke}
                            strokeWidth={tapped ? '2.2' : '1.2'}
                          />
                          {tapped && (
                            <path
                              d={`M ${cx - 3} ${cy} L ${cx + 3} ${cy} M ${cx} ${cy - 3} L ${cx} ${cy + 3}`}
                              stroke="#e11d48"
                              strokeWidth="1.6"
                              strokeLinecap="round"
                            />
                          )}
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {/* Live Observation Guide & Formula Card */}
                <div className="bg-slate-800/90 border border-slate-700 rounded-2xl p-3.5 space-y-3 text-xs">
                  <div className="font-extrabold text-teal-300">
                    {isAr ? 'ملاحظات المعاينة البصرية:' : 'Visual Inspection Notes:'}
                  </div>
                  <p className="text-slate-200 leading-relaxed">{scenario.colonyDesc[lang]}</p>

                  <div className="bg-slate-900/80 border border-slate-700 rounded-xl p-2.5 space-y-1">
                    <div className="text-[11px] text-slate-400 font-bold">
                      {isAr ? 'معادلة الحساب الكمي المطلوبة:' : 'Formula to Apply:'}
                    </div>
                    <div className="font-mono font-black text-amber-300 tabular-nums" dir="ltr">
                      {actualCountN} × {order.multiplier.toLocaleString('en-US')} = ? CFU/mL
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {order.thresholdLabel[lang]}
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-400">
                    {isAr
                      ? 'انقر على أي مستعمرة داخل الشبكة لتعليمها بسماع نقرة العدّاد الصوتية.'
                      : 'Tap individual colonies inside the grid to mark them with counter audio feedback.'}
                  </p>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="shrink-0 px-4 py-3 bg-slate-800 border-t border-slate-700 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setLensOpen(false)}
                className="px-3.5 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-extrabold cursor-pointer"
              >
                {isAr ? 'العودة للطبق' : 'Back to Plate'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLensOpen(false);
                  setShowReportPanel(true);
                }}
                data-testid="urine-lens-proceed-report-btn"
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-extrabold cursor-pointer"
              >
                {isAr ? 'المتابعة لحساب CFU/mL والتقرير ✓' : 'Proceed to CFU/mL & Report ✓'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

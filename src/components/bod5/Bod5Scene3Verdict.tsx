import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, XCircle, ShieldAlert, Calculator, ClipboardCheck } from 'lucide-react';
import {
  BOD5_MAX_BLANK_DEPLETION,
  BOD5_MIN_RESIDUAL_DO,
  BOD5_MIN_SAMPLE_DEPLETION,
  Bod5Scenario,
  Bod5Scene3State,
  Bod5VerdictId,
  lockFinalDo5,
  uncapDay5Bottle,
} from '../../engine/bod5Engine';
import { Language } from '../../types/lab';
import { TOUCH_POINTER_Y_OFFSET_PX, isPointInCircle, Point2D } from '../../utils/kineticPointer';
import {
  getSvgPoint,
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { labAudio } from '../../utils/audio';
import {
  Bod300BottleSvg,
  Bod5SvgDefs,
  DoMeterConsoleSvg,
  DoProbeSvg,
  svgTextDir,
} from './Bod5Visuals';

interface Bod5Scene3VerdictProps {
  lang: Language;
  scenario: Bod5Scenario;
  state: Bod5Scene3State;
  onChangeState: (updater: (prev: Bod5Scene3State) => Bod5Scene3State) => void;
  onSubmitVerdict: () => void;
}

export const Bod5Scene3Verdict: React.FC<Bod5Scene3VerdictProps> = ({
  lang,
  scenario,
  state,
  onChangeState,
  onSubmitVerdict,
}) => {
  const isAr = lang === 'ar';
  const isIndustrial = scenario.matrixId === 'industrial-wastewater';
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [draggingProbe, setDraggingProbe] = useState(false);
  const [probePos, setProbePos] = useState<Point2D>({ x: 356, y: 120 });
  const [hoverBottle, setHoverBottle] = useState<'blank' | 'sample' | null>(null);
  const [holdPct, setHoldPct] = useState(0);
  const [lcdReading, setLcdReading] = useState<number | null>(null);
  const [lcdLocked, setLcdLocked] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;
  const hoverRef = useRef<'blank' | 'sample' | null>(null);
  hoverRef.current = hoverBottle;

  const bothDo5Done = state.blankDo5Measured && state.sampleDo5Measured;

  // Compact horizontal DO5 bench (viewBox 440 x 240 — works crisp on mobile & desktop)
  const vbW = 440;
  const vbH = 240;
  const blankCoords = { x: 185, y: 58 };
  const sampleCoords = { x: 288, y: 58 };
  const probeHome = { x: 382, y: 98 };

  useEffect(() => {
    if (!draggingProbe) return;
    let lastTs = performance.now();
    let progress = 0;
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(80, now - lastTs);
      lastTs = now;
      const target = hoverRef.current;
      if (target) {
        const done = target === 'blank' ? stateRef.current.blankDo5Measured : stateRef.current.sampleDo5Measured;
        const reading = target === 'blank' ? scenario.blankDo5 : scenario.sampleDo5;
        if (!done) {
          progress = Math.min(100, progress + (dt / 750) * 100);
          setHoldPct(progress);
          setLcdReading(Number((reading + (1 - progress / 100) * 0.5).toFixed(1)));
          setLcdLocked(false);
          if (progress >= 100) {
            labAudio.playSterileChime();
            setLcdReading(reading);
            setLcdLocked(true);
            onChangeState((prev) => lockFinalDo5(prev, target));
          }
        } else {
          setLcdReading(reading);
          setLcdLocked(true);
        }
      } else {
        progress = 0;
        setHoldPct(0);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [draggingProbe, scenario.blankDo5, scenario.sampleDo5, onChangeState]);

  const handleUncap = (bottle: 'blank' | 'sample') => (e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    labAudio.playCapTwist();
    onChangeState((prev) => uncapDay5Bottle(prev, bottle));
  };

  const toSvgPt = (e: { clientX: number; clientY: number; pointerType: string }): Point2D =>
    getSvgPoint(svgRef.current, e.clientX, e.clientY, {
      offsetY: e.pointerType === 'touch' ? TOUCH_POINTER_Y_OFFSET_PX : 0,
      viewBox: { x: 0, y: 0, width: vbW, height: vbH },
    });

  const handleProbeDown = (e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = toSvgPt(e);
    setDraggingProbe(true);
    setProbePos(pt);
  };

  const handleSvgMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingProbe) return;
    const pt = toSvgPt(e);
    setProbePos(pt);
    const tip = { x: pt.x, y: pt.y + 62 };
    if (state.blankUncapped && isPointInCircle(tip, blankCoords.x, blankCoords.y + 38, 48)) {
      setHoverBottle('blank');
    } else if (state.sampleUncapped && isPointInCircle(tip, sampleCoords.x, sampleCoords.y + 38, 48)) {
      setHoverBottle('sample');
    } else {
      setHoverBottle(null);
    }
  };

  const finishProbe = (pointerId?: number) => {
    if (pointerId !== undefined) {
      safeReleasePointerCapture(svgRef.current, pointerId);
    }
    setDraggingProbe(false);
    setHoverBottle(null);
    setHoldPct(0);
  };

  const activeProbePos = draggingProbe ? probePos : probeHome;
  const { audit } = scenario;
  const canSubmit =
    bothDo5Done &&
    state.selectedValidity !== null &&
    state.selectedBodOptionId !== null &&
    state.selectedVerdict !== null &&
    !state.submitted;

  return (
    <div
      data-tour="bod5-scene3-verdict"
      data-spotlight="bod5-scene3-verdict"
      className="flex flex-col flex-1 min-h-0 w-full bg-slate-50 overflow-hidden"
    >
      {/* Internally scrollable audit & DO5 workspace (scroll-safe on mobile) */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-3 pb-8">
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left / Top: Hands-On Day 5 DO5 Measurement Bench */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-3.5 py-2.5 bg-slate-900 text-white flex items-center justify-between gap-2">
              <span className="text-xs sm:text-sm font-bold">
                {isAr ? 'محطة قياس DO₅ بعد 5 أيام (20 °C)' : 'Day-5 Final DO₅ Station (20 °C)'}
              </span>
              <span className="text-[11px] font-mono font-bold text-teal-300">
                {bothDo5Done ? (isAr ? 'اكتمل القياس ✓' : 'DO₅ Locked ✓') : isAr ? 'اسحب الغطاء ثم اغمر المجس' : 'Uncap & Dip DO Probe'}
              </span>
            </div>

            <div className="p-2 bg-slate-50 touch-none select-none">
              <svg
                ref={svgRef}
                viewBox={`0 0 ${vbW} ${vbH}`}
                preserveAspectRatio="xMidYMid meet"
                direction="ltr"
                className="w-full h-auto block touch-none select-none"
                style={{ minHeight: '210px' }}
                onPointerMove={handleSvgMove}
                onPointerUp={(e) => finishProbe(e.pointerId)}
                onPointerCancel={(e) => finishProbe(e.pointerId)}
                onLostPointerCapture={() => finishProbe()}
              >
                <Bod5SvgDefs />
                <rect x={0} y={0} width={vbW} height={vbH} fill="#F8FAFC" rx={10} />
                <rect x={0} y={196} width={vbW} height={44} fill="#E2E8F0" />

                <DoMeterConsoleSvg
                  x={72}
                  y={52}
                  scale={0.86}
                  lang={lang}
                  readingMgL={lcdReading}
                  label={isAr ? 'مقياس DO₅' : 'DO₅ METER'}
                  locked={lcdLocked}
                />

                {/* Day-5 Blank Bottle */}
                <Bod300BottleSvg
                  x={blankCoords.x}
                  y={blankCoords.y}
                  scale={0.85}
                  lang={lang}
                  label={isAr ? 'الشاهد' : 'Blank'}
                  subLabel={
                    state.blankDo5Measured
                      ? `DO₅ = ${scenario.blankDo5.toFixed(1)}`
                      : state.blankUncapped
                        ? isAr
                          ? 'اغمر مجس DO'
                          : 'Dip DO Probe'
                        : isAr
                          ? 'اضغط للفتح'
                          : 'Tap to Uncap'
                  }
                  fillPct={100}
                  isSample={false}
                  stopperState={state.blankUncapped ? 'off' : 'seated'}
                  waterSealPct={state.blankUncapped ? 0 : 100}
                  capOn={!state.blankUncapped}
                  readingBadge={state.blankDo5Measured ? `DO₅ ${scenario.blankDo5.toFixed(1)}` : undefined}
                  highlight={state.blankDo5Measured ? 'done' : 'active'}
                  onBottlePointerDown={!state.blankUncapped ? handleUncap('blank') : undefined}
                  bottleCursor={!state.blankUncapped ? 'pointer' : undefined}
                />

                {/* Day-5 Sample Bottle */}
                <Bod300BottleSvg
                  x={sampleCoords.x}
                  y={sampleCoords.y}
                  scale={0.85}
                  lang={lang}
                  label={isAr ? 'العينة' : 'Sample'}
                  subLabel={
                    state.sampleDo5Measured
                      ? `DO₅ = ${scenario.sampleDo5.toFixed(1)}`
                      : state.sampleUncapped
                        ? isAr
                          ? 'اغمر مجس DO'
                          : 'Dip DO Probe'
                        : isAr
                          ? 'اضغط للفتح'
                          : 'Tap to Uncap'
                  }
                  fillPct={100}
                  isSample
                  isIndustrial={isIndustrial}
                  stopperState={state.sampleUncapped ? 'off' : 'seated'}
                  waterSealPct={state.sampleUncapped ? 0 : 100}
                  capOn={!state.sampleUncapped}
                  readingBadge={state.sampleDo5Measured ? `DO₅ ${scenario.sampleDo5.toFixed(1)}` : undefined}
                  highlight={state.sampleDo5Measured ? 'done' : 'active'}
                  onBottlePointerDown={!state.sampleUncapped ? handleUncap('sample') : undefined}
                  bottleCursor={!state.sampleUncapped ? 'pointer' : undefined}
                />

                {/* Probe cable */}
                <path
                  d={`M 112 94 Q 210 10 ${activeProbePos.x} ${activeProbePos.y - 12}`}
                  fill="none"
                  stroke="#0F172A"
                  strokeWidth={2.2}
                  opacity={0.6}
                />

                <text
                  x={probeHome.x}
                  y={probeHome.y + 92}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={800}
                  fill="#0F172A"
                  direction={svgTextDir(isAr ? 'مجس DO₅' : 'DO₅ Probe')}
                >
                  {isAr ? 'مجس DO₅' : 'DO₅ Probe'}
                </text>

                <DoProbeSvg
                  x={activeProbePos.x}
                  y={activeProbePos.y}
                  stirring={draggingProbe && hoverBottle !== null}
                  highlight={!bothDo5Done}
                  onPointerDown={handleProbeDown}
                />

                {draggingProbe && hoverBottle && holdPct > 0 && holdPct < 100 && (
                  <g transform={`translate(${activeProbePos.x - 28}, ${activeProbePos.y - 26})`}>
                    <rect x={0} y={0} width={56} height={9} rx={4} fill="#0F172A" />
                    <rect x={2} y={2} width={(52 * holdPct) / 100} height={5} rx={2.5} fill="#2DD4BF" />
                  </g>
                )}
              </svg>
            </div>

            {/* Measured DO1 / DO5 Data Table */}
            <div className="p-3.5 border-t border-slate-200 grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                <div className="font-bold text-slate-500 mb-1">
                  {isAr ? 'الشاهد (Blank)' : 'Dilution Blank'}
                </div>
                <div dir="ltr" className="flex justify-between font-mono text-slate-800">
                  <span>DO₁:</span>
                  <strong>{scenario.blankDo1.toFixed(1)} mg/L</strong>
                </div>
                <div dir="ltr" className="flex justify-between font-mono text-slate-800">
                  <span>DO₅:</span>
                  <strong>{state.blankDo5Measured ? `${scenario.blankDo5.toFixed(1)} mg/L` : '—'}</strong>
                </div>
                <div dir="ltr" className="flex justify-between font-mono text-sky-700 border-t border-slate-200 mt-1 pt-1">
                  <span>ΔBlank:</span>
                  <strong>{state.blankDo5Measured ? `${audit.blankDepletion.toFixed(2)} mg/L` : '—'}</strong>
                </div>
              </div>

              <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-2.5">
                <div className="font-bold text-sky-800 mb-1">
                  {isAr ? 'العينة (Sample)' : 'Sample Bottle'}
                </div>
                <div dir="ltr" className="flex justify-between font-mono text-slate-800">
                  <span>DO₁:</span>
                  <strong>{scenario.sampleDo1.toFixed(1)} mg/L</strong>
                </div>
                <div dir="ltr" className="flex justify-between font-mono text-slate-800">
                  <span>DO₅:</span>
                  <strong>{state.sampleDo5Measured ? `${scenario.sampleDo5.toFixed(1)} mg/L` : '—'}</strong>
                </div>
                <div dir="ltr" className="flex justify-between font-mono text-sky-800 border-t border-sky-200 mt-1 pt-1">
                  <span>DO₁ − DO₅:</span>
                  <strong>{state.sampleDo5Measured ? `${audit.sampleDepletion.toFixed(1)} mg/L` : '—'}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Right / Bottom: APHA 5210B 3-Gate Validity Audit, Formula & Verdict */}
          <div className="lg:col-span-7 space-y-3.5">
            {/* Formula & Dilution Fraction Card */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-sm mb-2">
                <Calculator className="w-4 h-4 text-sky-600" />
                <span>{isAr ? 'معادلة APHA 5210B / ISO 5815-1 الرسمية' : 'Official APHA 5210B / ISO 5815-1 Formula'}</span>
              </div>
              <div
                dir="ltr"
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-slate-900 text-slate-100 rounded-xl p-3 font-mono text-xs sm:text-sm"
              >
                <div>
                  <div dir={isAr ? 'rtl' : 'ltr'} className="text-slate-400 text-[11px] font-sans">
                    {isAr ? 'كسر التخفيف (P)' : 'Dilution Fraction (P)'}
                  </div>
                  <div className="font-bold text-sky-300">
                    P = {scenario.sampleVolumeMl} mL / {scenario.bottleVolumeMl} mL = {scenario.dilutionFraction.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div dir={isAr ? 'rtl' : 'ltr'} className="text-slate-400 text-[11px] font-sans">
                    {isAr ? 'حساب BOD₅ غير الملقّح' : 'Unseeded BOD₅'}
                  </div>
                  <div className="font-bold text-teal-300">BOD₅ (mg/L) = (DO₁ − DO₅) / P</div>
                </div>
              </div>
              <p className="text-xs text-slate-600 mt-2">
                {isAr ? (
                  <>
                    حد التصريف البيئي المرجعي:{' '}
                    <span dir="ltr" className="inline-block font-mono font-bold">
                      BOD₅ ≤ {scenario.dischargeLimitMgL} mg/L
                    </span>
                  </>
                ) : (
                  `Environmental discharge limit: BOD₅ ≤ ${scenario.dischargeLimitMgL} mg/L`
                )}
              </p>
            </div>

            {/* 3 Mandatory APHA 5210B Validity Gates */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-sm mb-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-600" />
                <span>
                  {isAr ? 'بوابات صلاحية الاختبار الثلاثة (APHA 5210B)' : '3 Mandatory APHA 5210B Validity Gates'}
                </span>
              </div>

              {!bothDo5Done ? (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs sm:text-sm font-medium text-amber-900">
                  {isAr
                    ? 'افتح غطاءي القارورتين واغمر مجس DO₅ في الشاهد والعينة أولاً لإظهار قيم التدقيق.'
                    : 'Uncap both bottles and dip the DO₅ probe into Blank and Sample first to unlock the validity audit.'}
                </div>
              ) : (
                <div className="space-y-2 text-xs sm:text-sm">
                  <div
                    className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 border ${
                      audit.blankOk
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-rose-50 border-rose-200 text-rose-900'
                    }`}
                  >
                    <span className="font-semibold">
                      {isAr ? (
                        <>
                          1. استهلاك الشاهد (
                          <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                            ΔBlank ≤ {BOD5_MAX_BLANK_DEPLETION} mg/L
                          </span>
                          )
                        </>
                      ) : (
                        `1. Dilution Blank Depletion (≤ ${BOD5_MAX_BLANK_DEPLETION} mg/L)`
                      )}
                    </span>
                    <span dir="ltr" className="inline-flex items-center gap-1.5 font-mono font-bold shrink-0">
                      {audit.blankDepletion.toFixed(2)} mg/L
                      {audit.blankOk ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <XCircle className="w-4 h-4 text-rose-600" />}
                    </span>
                  </div>

                  <div
                    className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 border ${
                      audit.depletionOk
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-rose-50 border-rose-200 text-rose-900'
                    }`}
                  >
                    <span className="font-semibold">
                      {isAr ? (
                        <>
                          2. نقص الأكسجين بالعينة (
                          <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                            DO₁ − DO₅ ≥ {BOD5_MIN_SAMPLE_DEPLETION.toFixed(1)} mg/L
                          </span>
                          )
                        </>
                      ) : (
                        `2. Sample Oxygen Depletion (DO₁ − DO₅ ≥ ${BOD5_MIN_SAMPLE_DEPLETION.toFixed(1)} mg/L)`
                      )}
                    </span>
                    <span dir="ltr" className="inline-flex items-center gap-1.5 font-mono font-bold shrink-0">
                      {audit.sampleDepletion.toFixed(1)} mg/L
                      {audit.depletionOk ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <XCircle className="w-4 h-4 text-rose-600" />}
                    </span>
                  </div>

                  <div
                    className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 border ${
                      audit.residualOk
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-rose-50 border-rose-200 text-rose-900'
                    }`}
                  >
                    <span className="font-semibold">
                      {isAr ? (
                        <>
                          3. الأكسجين المتبقي (
                          <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                            DO₅ ≥ {BOD5_MIN_RESIDUAL_DO.toFixed(1)} mg/L
                          </span>
                          )
                        </>
                      ) : (
                        `3. Residual Dissolved Oxygen (DO₅ ≥ ${BOD5_MIN_RESIDUAL_DO.toFixed(1)} mg/L)`
                      )}
                    </span>
                    <span dir="ltr" className="inline-flex items-center gap-1.5 font-mono font-bold shrink-0">
                      {audit.residualDo5.toFixed(1)} mg/L
                      {audit.residualOk ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <XCircle className="w-4 h-4 text-rose-600" />}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Scientific Decision Controls (SCIENTIFIC_VERDICT) */}
            {bothDo5Done && (
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-4">
                <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                  <ClipboardCheck className="w-4 h-4 text-emerald-600" />
                  <span>{isAr ? 'التحقق الحسابي والقرار البيئي النهائي' : 'Validity Confirmation, Calculation & QC Verdict'}</span>
                </div>

                {/* Q1: Valid vs Invalid */}
                <div>
                  <div className="text-xs font-bold text-slate-700 mb-1.5">
                    {isAr ? 'أولاً: هل استوفى الاختبار شروط صلاحية APHA 5210B الثلاثة؟' : '1. Does this BOD₅ run satisfy all three APHA 5210B validity gates?'}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onChangeState((prev) => ({ ...prev, selectedValidity: 'valid' }))}
                      className={`px-3 py-2.5 rounded-xl border text-xs sm:text-sm font-bold transition ${
                        state.selectedValidity === 'valid'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {isAr ? 'صالح إحصائياً (Valid)' : 'Valid QC Run'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeState((prev) => ({ ...prev, selectedValidity: 'invalid' }))}
                      className={`px-3 py-2.5 rounded-xl border text-xs sm:text-sm font-bold transition ${
                        state.selectedValidity === 'invalid'
                          ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {isAr ? 'غير صالح — يُعاد (Invalid)' : 'Invalid QC Run'}
                    </button>
                  </div>
                </div>

                {/* Q2: Select Calculated BOD5 */}
                <div>
                  <div className="text-xs font-bold text-slate-700 mb-1.5">
                    {isAr ? 'ثانياً: اختر قيمة BOD₅ المحسوبة (انتبه للقسمة على P):' : '2. Select the reportable BOD₅ (mg/L) result (remember P):'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {scenario.calcOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        dir={opt.numericValue !== null && !opt.label[lang].includes('(') ? 'ltr' : undefined}
                        onClick={() => onChangeState((prev) => ({ ...prev, selectedBodOptionId: opt.id }))}
                        className={`px-3 py-2.5 rounded-xl border text-start text-xs sm:text-sm font-bold transition ${
                          state.selectedBodOptionId === opt.id
                            ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                            : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {opt.label[lang]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Q3: Final Environmental QC Verdict */}
                <div>
                  <div className="text-xs font-bold text-slate-700 mb-1.5">
                    {isAr ? 'ثالثاً: القرار البيئي النهائي:' : '3. Final Environmental Quality Control Verdict:'}
                  </div>
                  <div className="space-y-2">
                    {(
                      [
                        {
                          id: 'pass' as Bod5VerdictId,
                          ar: 'مطابق لمعايير التصريف البيئي (PASS)',
                          en: 'Compliant Discharge — Within Limit (PASS)',
                          activeCls: 'bg-emerald-600 text-white border-emerald-600',
                        },
                        {
                          id: 'fail' as Bod5VerdictId,
                          ar: 'تلوث عضوي مرتفع — غير مطابق للتصريف (FAIL)',
                          en: 'High Organic Pollution — Non-Compliant Discharge (FAIL)',
                          activeCls: 'bg-amber-600 text-white border-amber-600',
                        },
                        {
                          id: 'invalid' as Bod5VerdictId,
                          ar: 'اختبار غير صالح — يُعاد بتخفيف مناسب أو ماء تخفيف جديد',
                          en: 'Invalid Run — Repeat with Adjusted Dilution / Fresh Blank',
                          activeCls: 'bg-rose-600 text-white border-rose-600',
                        },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onChangeState((prev) => ({ ...prev, selectedVerdict: item.id }))}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-start text-xs sm:text-sm font-bold transition ${
                          state.selectedVerdict === item.id
                            ? `${item.activeCls} shadow-sm`
                            : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {isAr ? item.ar : item.en}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  data-cue="bod5-s3-submit"
                  disabled={!canSubmit}
                  onClick={onSubmitVerdict}
                  className={`w-full py-3 rounded-xl font-extrabold text-sm transition ${
                    canSubmit
                      ? 'bg-slate-900 hover:bg-slate-800 text-white shadow-md cursor-pointer'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {isAr ? 'اعتماد التقرير البيئي النهائي' : 'Submit Final Environmental QC Verdict'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  Lightbulb,
  ShieldAlert,
} from 'lucide-react';
import {
  LEGIONELLA_MATRICES,
  LegionellaCysteineChoice,
  LegionellaPlateId,
  LegionellaScenario,
  LegionellaScene3State,
  LegionellaVerdictId,
  isSplitConfirmationComplete,
} from '../../engine/legionellaEngine';
import { Language } from '../../types/lab';
import {
  TOUCH_POINTER_Y_OFFSET_PX,
  advanceRubProgress,
  createRubTracker,
  isPointInCircle,
  Point2D,
} from '../../utils/kineticPointer';
import {
  getSvgPoint,
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { labAudio } from '../../utils/audio';
import {
  CharcoalAgarPlateSvg,
  LegionellaSvgDefs,
  SplitConfirmPlateSvg,
  SterileLoopSvg,
  svgDirStyle,
  svgTextDir,
} from './LegionellaVisuals';

interface LegionellaScene3ConfirmVerdictProps {
  lang: Language;
  scenario: LegionellaScenario;
  state: LegionellaScene3State;
  onChangeState: (updater: (prev: LegionellaScene3State) => LegionellaScene3State) => void;
  onStepFeedback: (ar: string, en: string) => void;
  onSubmitVerdict: () => void;
}

export const LegionellaScene3ConfirmVerdict: React.FC<LegionellaScene3ConfirmVerdictProps> = ({
  lang,
  scenario,
  state,
  onChangeState,
  onStepFeedback,
  onSubmitVerdict,
}) => {
  const isAr = lang === 'ar';
  const matrix = LEGIONELLA_MATRICES[scenario.matrixId];
  const diagnostics = useLabDiagnosticsOptional();
  const isRealistic = diagnostics?.mode === 'realistic';
  const svgRef = useRef<SVGSVGElement | null>(null);
  const latexSvgRef = useRef<SVGSVGElement | null>(null);

  const [draggingLoop, setDraggingLoop] = useState(false);
  const [loopPos, setLoopPos] = useState<Point2D>({ x: 240, y: 215 });
  const [highlightHalf, setHighlightHalf] = useState<'plus' | 'minus' | null>(null);
  const [draggingDropper, setDraggingDropper] = useState(false);
  const [dropperPos, setDropperPos] = useState<Point2D>({ x: 240, y: 46 });

  const stateRef = useRef(state);
  stateRef.current = state;
  const plusTrackerRef = useRef(createRubTracker());
  const minusTrackerRef = useRef(createRubTracker());

  const vbW = 480;
  const vbH = 282;
  const gvpcCenter = { x: 118, y: 120 };
  const splitCenter = { x: 356, y: 120 };
  const loopHome = { x: 236, y: 202 };

  const bothStreaked = state.streakedPlusCysPct >= 100 && state.streakedMinusCysPct >= 100;
  const splitDone = isSplitConfirmationComplete(state);

  // Accelerated 24-48h split plate incubation once both BCYE+Cys & BCYE-Cys halves are streaked
  useEffect(() => {
    if (!bothStreaked || state.splitIncubated) return;
    const id = window.setInterval(() => {
      onChangeState((prev) => {
        if (prev.splitIncubated) return prev;
        const nextPct = Math.min(100, prev.splitIncubationPct + 14);
        const done = nextPct >= 100;
        if (done) {
          labAudio.playSterileChime();
          onStepFeedback(
            'اكتمل التحضين التأكيدي (24–48 h)! قارن النمو بين نصف BCYE (+Cys) ونصف BCYE (−Cys).',
            'Split-plate confirmation (24–48 h) complete! Compare growth on BCYE (+Cys) vs. BCYE (−Cys).'
          );
        }
        return { ...prev, splitIncubationPct: nextPct, splitIncubated: done };
      });
    }, 180);
    return () => window.clearInterval(id);
  }, [bothStreaked, state.splitIncubated, onChangeState, onStepFeedback]);

  const handleSelectPlate = (plateId: LegionellaPlateId) => {
    labAudio.playClick();
    onChangeState((prev) => ({
      ...prev,
      activeInspectorPlate: plateId,
      inspectedPlates: prev.inspectedPlates.includes(plateId)
        ? prev.inspectedPlates
        : [...prev.inspectedPlates, plateId],
    }));
  };

  const handleToggleOblique = () => {
    labAudio.playClick();
    onChangeState((prev) => ({
      ...prev,
      obliqueLightOn: !prev.obliqueLightOn,
    }));
  };

  const toMainSvgPt = (e: { clientX: number; clientY: number; pointerType: string }): Point2D =>
    getSvgPoint(svgRef.current, e.clientX, e.clientY, {
      offsetY: e.pointerType === 'touch' ? TOUCH_POINTER_Y_OFFSET_PX : 0,
      viewBox: { x: 0, y: 0, width: vbW, height: vbH },
    });

  const toLatexSvgPt = (e: { clientX: number; clientY: number; pointerType: string }): Point2D =>
    getSvgPoint(latexSvgRef.current, e.clientX, e.clientY, {
      offsetY: e.pointerType === 'touch' ? TOUCH_POINTER_Y_OFFSET_PX : 0,
      viewBox: { x: 0, y: 0, width: 300, height: 92 },
    });

  const handleLoopDown = (e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = toMainSvgPt(e);
    setDraggingLoop(true);
    setLoopPos(pt);
    plusTrackerRef.current = createRubTracker();
    minusTrackerRef.current = createRubTracker();
  };

  const handleSvgMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingLoop) return;
    const pt = toMainSvgPt(e);
    setLoopPos(pt);
    const loopTip = { x: pt.x, y: pt.y + 34 };

    // Step 1: Pick colony from left GVPC/BCYE plate
    if (!stateRef.current.pickedColonyWithLoop && isPointInCircle(loopTip, gvpcCenter.x, gvpcCenter.y, 58)) {
      labAudio.playSterileChime();
      onChangeState((prev) => ({ ...prev, pickedColonyWithLoop: true }));
      onStepFeedback(
        'تم التقاط مستعمرة مصنفرة! خطّط الآن على نصفي الطبق المقسوم: BCYE (+Cys) و BCYE (−Cys).',
        'Iridescent colony picked! Streak across BOTH halves of the Split Plate: BCYE (+Cys) & BCYE (−Cys).'
      );
      return;
    }

    // Step 2: Streak both halves of split confirmation plate
    if (stateRef.current.pickedColonyWithLoop && !stateRef.current.splitIncubated) {
      const insideSplit = isPointInCircle(loopTip, splitCenter.x, splitCenter.y, 68);
      if (insideSplit && loopTip.x < splitCenter.x - 4) {
        setHighlightHalf('plus');
        const nextRub = advanceRubProgress(plusTrackerRef.current, loopTip, true, 75);
        plusTrackerRef.current = nextRub;
        const rubPct = Math.round(nextRub.progress * 100);
        if (rubPct > 0) {
          onChangeState((prev) => {
            const nextVal = Math.min(100, Math.max(prev.streakedPlusCysPct, rubPct));
            if (nextVal >= 100 && prev.streakedPlusCysPct < 100) {
              labAudio.playClick();
            }
            return { ...prev, streakedPlusCysPct: nextVal };
          });
        }
      } else if (insideSplit && loopTip.x > splitCenter.x + 4) {
        setHighlightHalf('minus');
        const nextRub = advanceRubProgress(minusTrackerRef.current, loopTip, true, 75);
        minusTrackerRef.current = nextRub;
        const rubPct = Math.round(nextRub.progress * 100);
        if (rubPct > 0) {
          onChangeState((prev) => {
            const nextVal = Math.min(100, Math.max(prev.streakedMinusCysPct, rubPct));
            if (nextVal >= 100 && prev.streakedMinusCysPct < 100) {
              labAudio.playClick();
            }
            return { ...prev, streakedMinusCysPct: nextVal };
          });
        }
      } else {
        setHighlightHalf(null);
      }
    }
  };

  const finishLoop = (pointerId?: number) => {
    if (pointerId !== undefined) {
      safeReleasePointerCapture(svgRef.current, pointerId);
    }
    setDraggingLoop(false);
    setHighlightHalf(null);
  };

  // Latex SG1 Dropper drag
  const handleDropperDown = (e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    safeSetPointerCapture(latexSvgRef.current, e.pointerId);
    const pt = toLatexSvgPt(e);
    setDraggingDropper(true);
    setDropperPos(pt);
  };

  const handleLatexMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingDropper) return;
    const pt = toLatexSvgPt(e);
    setDropperPos(pt);
    if (!stateRef.current.latexAgglutinationTested && isPointInCircle(pt, 95, 46, 38)) {
      labAudio.playLiquidDrop();
      onChangeState((prev) => ({ ...prev, latexAgglutinationTested: true }));
    }
  };

  const finishDropper = (pointerId?: number) => {
    if (pointerId !== undefined) {
      safeReleasePointerCapture(latexSvgRef.current, pointerId);
    }
    setDraggingDropper(false);
  };

  const activeLoopPos = draggingLoop ? loopPos : loopHome;
  const activeDropperPos = draggingDropper ? dropperPos : { x: 245, y: 46 };
  const isTrueLegionella = scenario.expectedCysteineVerdict === 'cysteine-dependent';
  const canSubmit =
    (splitDone || isRealistic) &&
    state.selectedCysteineVerdict !== null &&
    state.selectedCfuOptionId !== null &&
    state.selectedActionVerdict !== null &&
    !state.submitted;

  return (
    <div
      data-tour="legionella-scene3"
      data-spotlight="legionella-scene3"
      className="flex flex-col flex-1 min-h-0 w-full bg-slate-50 overflow-hidden"
    >
      <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-3 pb-10">
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Column: Dark Charcoal Inspector + Split BCYE(+Cys/-Cys) Confirmation */}
          <div className="lg:col-span-6 space-y-3">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-3.5 py-2.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold">
                  <Eye className="w-4 h-4 text-sky-400" />
                  <span>
                    {isAr
                      ? 'فحص الفحم الأسود + تأكيد L-Cysteine'
                      : 'Dark Charcoal Inspector & L-Cysteine Split Confirm'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleToggleOblique}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition ${
                    state.obliqueLightOn
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>{isAr ? 'إضاءة مائلة' : 'Oblique Light'}</span>
                </button>
              </div>

              {/* Plate Switcher Tabs (Hardware inspection selectors) */}
              <div className="px-3 py-2 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'bcye', ar: 'BCYE (دون معالجة)', en: 'BCYE (Untreated)' },
                    { id: 'gvpc-heat', ar: 'GVPC (50 °C)', en: 'GVPC (Heat 50 °C)' },
                    { id: 'gvpc-acid', ar: 'GVPC (pH 2.2)', en: 'GVPC (Acid pH 2.2)' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleSelectPlate(tab.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition border ${
                      state.activeInspectorPlate === tab.id
                        ? 'bg-sky-700 text-white border-sky-700'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span dir="ltr">{isAr ? tab.ar : tab.en}</span>
                  </button>
                ))}
              </div>

              {/* Interactive SVG: Left Colony Plate -> Drag Loop -> Right Split Confirmation Plate */}
              <div className="p-2 bg-slate-50 touch-none select-none">
                <svg
                  ref={svgRef}
                  viewBox={`0 0 ${vbW} ${vbH}`}
                  preserveAspectRatio="xMidYMid meet"
                  direction="ltr"
                  className="w-full h-auto block touch-none select-none"
                  style={{ minHeight: '220px' }}
                  onPointerMove={handleSvgMove}
                  onPointerUp={(e) => finishLoop(e.pointerId)}
                  onPointerCancel={(e) => finishLoop(e.pointerId)}
                  onLostPointerCapture={() => finishLoop()}
                >
                  <LegionellaSvgDefs />
                  <rect x={0} y={0} width={vbW} height={vbH} fill="#F8FAFC" rx={12} />

                  {/* Active Inspected Plate on Left */}
                  <CharcoalAgarPlateSvg
                    x={gvpcCenter.x}
                    y={gvpcCenter.y}
                    radius={56}
                    plateId={state.activeInspectorPlate}
                    label={
                      state.activeInspectorPlate === 'bcye'
                        ? isAr
                          ? 'BCYE (غير معالج)'
                          : 'BCYE (Untreated)'
                        : state.activeInspectorPlate === 'gvpc-heat'
                          ? isAr
                            ? 'GVPC (حرارة)'
                            : 'GVPC (Heat)'
                          : isAr
                            ? 'GVPC (حمض)'
                            : 'GVPC (Acid)'
                    }
                    subLabel={
                      state.activeInspectorPlate === 'bcye'
                        ? isAr
                          ? `نمو ملوث كثيف (${scenario.untreatedBcyeBackgroundColonies})`
                          : `Heavy Overgrowth (${scenario.untreatedBcyeBackgroundColonies})`
                        : isAr
                          ? `مشتبه = ${scenario.suspectColoniesGvpc} • فُحص = ${scenario.coloniesTested}`
                          : `N_suspect = ${scenario.suspectColoniesGvpc} • Tested = ${scenario.coloniesTested}`
                    }
                    hasDrop={false}
                    spreadPct={100}
                    incubated
                    obliqueLightOn={state.obliqueLightOn}
                    scenario={scenario}
                    highlight={state.pickedColonyWithLoop ? 'done' : 'active'}
                  />

                  {/* Arrow connecting GVPC -> Split Plate */}
                  <path
                    d="M 192 122 L 268 122"
                    stroke="#0284C7"
                    strokeWidth={2}
                    strokeDasharray="4 3"
                  />
                  <text
                    x={230}
                    y={110}
                    textAnchor="middle"
                    fontSize="10.2"
                    fontWeight="800"
                    fill="#0369A1"
                    style={svgDirStyle(
                      !state.pickedColonyWithLoop
                        ? isAr
                          ? '1. التقط مستعمرة'
                          : '1. Pick Colony'
                        : !bothStreaked
                          ? isAr
                            ? '2. خطّط النصفين'
                            : '2. Streak Both'
                          : !state.splitIncubated
                            ? isAr
                              ? `حضن ${Math.round(state.splitIncubationPct)}%`
                              : `Incubating ${Math.round(state.splitIncubationPct)}%`
                            : isAr
                              ? 'قراءة 24–48 h ✓'
                              : 'Read 24–48h ✓'
                    )}
                  >
                    {!state.pickedColonyWithLoop
                      ? isAr
                        ? '1. التقط مستعمرة'
                        : '1. Pick Colony'
                      : !bothStreaked
                        ? isAr
                          ? '2. خطّط النصفين'
                          : '2. Streak Both'
                        : !state.splitIncubated
                          ? isAr
                            ? `حضن ${Math.round(state.splitIncubationPct)}%`
                            : `Incubating ${Math.round(state.splitIncubationPct)}%`
                          : isAr
                            ? 'قراءة 24–48 h ✓'
                            : 'Read 24–48h ✓'}
                  </text>

                  {/* Split Confirmation Plate on Right */}
                  <g data-cue="leg-s3-split-plate">
                    <SplitConfirmPlateSvg
                      x={splitCenter.x}
                      y={splitCenter.y}
                      radius={64}
                      streakedPlusPct={state.streakedPlusCysPct}
                      streakedMinusPct={state.streakedMinusCysPct}
                      incubated={state.splitIncubated}
                      isTrueLegionella={isTrueLegionella}
                      highlightHalf={highlightHalf}
                    />
                  </g>

                  {/* Status Bar under split plate */}
                  <text
                    x={splitCenter.x}
                    y={208}
                    textAnchor="middle"
                    fontSize="10.8"
                    fontWeight="900"
                    fill="#0F172A"
                    style={svgDirStyle(
                      state.splitIncubated
                        ? isTrueLegionella
                          ? isAr
                            ? `تأكيد ${scenario.coloniesConfirmedBcyeCysOnly}/${scenario.coloniesTested} على (+Cys) فقط`
                            : `Confirmed ${scenario.coloniesConfirmedBcyeCysOnly}/${scenario.coloniesTested} on BCYE (+Cys) ONLY`
                          : isAr
                            ? 'نمو على النصفين (+Cys و −Cys) → ليست ليجيونيلا!'
                            : 'Grew on BOTH (+Cys & −Cys) → Not Legionella!'
                        : `+Cys: ${Math.round(state.streakedPlusCysPct)}%  |  −Cys: ${Math.round(state.streakedMinusCysPct)}%`
                    )}
                  >
                    {state.splitIncubated
                      ? isTrueLegionella
                        ? isAr
                          ? `تأكيد ${scenario.coloniesConfirmedBcyeCysOnly}/${scenario.coloniesTested} على (+Cys) فقط`
                          : `Confirmed ${scenario.coloniesConfirmedBcyeCysOnly}/${scenario.coloniesTested} on BCYE (+Cys) ONLY`
                        : isAr
                          ? 'نمو على النصفين (+Cys و −Cys) → ليست ليجيونيلا!'
                          : 'Grew on BOTH (+Cys & −Cys) → Not Legionella!'
                      : `+Cys: ${Math.round(state.streakedPlusCysPct)}%  |  −Cys: ${Math.round(state.streakedMinusCysPct)}%`}
                  </text>

                  {/* Draggable Sterile Inoculating Loop */}
                  <g data-cue="leg-s3-loop">
                    <SterileLoopSvg
                      x={activeLoopPos.x}
                      y={activeLoopPos.y}
                      hasColony={state.pickedColonyWithLoop}
                      onPointerDown={handleLoopDown}
                    />
                  </g>
                  <text
                    x={loopHome.x}
                    y={272}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="800"
                    fill="#0369A1"
                    style={isAr ? { direction: 'rtl', unicodeBidi: 'embed' } : svgTextDir}
                  >
                    {isAr ? 'اسحب العروة لالتقاط مستعمرة ثم خطّط نصفي الطبق' : 'Drag Loop: Pick colony → Streak both halves'}
                  </text>
                </svg>
              </div>
            </div>

            {/* Tactile Serogroup 1 Latex Agglutination Mini-Card */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-xs font-extrabold text-slate-900">
                  {isAr
                    ? 'اختبار التلازن المناعي (SG1 Latex)'
                    : 'Serogrouping Slide (SG1 Latex)'}
                </span>
                <span dir={isAr ? 'rtl' : 'ltr'} className="text-[11px] font-mono font-bold text-slate-500">
                  {state.latexAgglutinationTested
                    ? scenario.latexSg1Positive
                      ? isAr
                        ? 'تلازن موجب SG1 (+)'
                        : 'SG1 POSITIVE (+)'
                      : isAr
                        ? 'تلازن سالب SG1 (−)'
                        : 'SG1 NEGATIVE (−)'
                    : isAr
                      ? 'اسحب القطّارة ← البطاقة'
                      : 'Drag Dropper → Card'}
                </span>
              </div>
              <svg
                ref={latexSvgRef}
                viewBox="0 0 300 92"
                direction="ltr"
                className="w-full h-auto block touch-none select-none bg-slate-50 rounded-xl"
                onPointerMove={handleLatexMove}
                onPointerUp={(e) => finishDropper(e.pointerId)}
                onPointerCancel={(e) => finishDropper(e.pointerId)}
                onLostPointerCapture={() => finishDropper()}
              >
                <rect x={16} y={14} width={160} height={64} rx={8} fill="#1E293B" stroke="#475569" strokeWidth={1.6} />
                <circle data-cue="leg-s3-latex-card" cx={95} cy={46} r={24} fill="#0F172A" stroke="#94A3B8" strokeWidth={1.5} />
                {state.latexAgglutinationTested &&
                  (scenario.latexSg1Positive ? (
                    <g>
                      {[
                        [85, 39],
                        [98, 41],
                        [91, 52],
                        [105, 50],
                        [86, 56],
                        [102, 37],
                      ].map(([cx, cy], idx) => (
                        <circle key={idx} cx={cx} cy={cy} r={3.2} fill="#F8FAFC" />
                      ))}
                      <text
                        x={144}
                        y={50}
                        fontSize="11"
                        fontWeight="900"
                        fill="#34D399"
                        style={svgDirStyle(isAr ? 'تكتّل +' : 'Clump +')}
                      >
                        {isAr ? 'تكتّل +' : 'Clump +'}
                      </text>
                    </g>
                  ) : (
                    <g>
                      <circle cx={95} cy={46} r={18} fill="#E2E8F0" fillOpacity={0.5} />
                      <text
                        x={140}
                        y={50}
                        fontSize="11"
                        fontWeight="900"
                        fill="#FBBF24"
                        style={svgDirStyle(isAr ? 'متجانس −' : 'Smooth −')}
                      >
                        {isAr ? 'متجانس −' : 'Smooth −'}
                      </text>
                    </g>
                  ))}

                {/* Tactile Anti-SG1 Latex Dropper */}
                <g
                  data-cue="leg-s3-latex-dropper"
                  transform={`translate(${activeDropperPos.x}, ${activeDropperPos.y})`}
                  onPointerDown={handleDropperDown}
                  style={{ cursor: 'grab' }}
                >
                  <rect x={-12} y={-24} width={24} height={36} rx={5} fill="#0284C7" stroke="#0369A1" strokeWidth={1.4} />
                  <polygon points="-5,12 5,12 0,24" fill="#E0F2FE" stroke="#0284C7" strokeWidth={1.2} />
                  <text x={0} y={-2} textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#FFFFFF" style={svgTextDir}>
                    SG1
                  </text>
                </g>
              </svg>
            </div>
          </div>

          {/* Right Column: ISO 11731 Equation, Cysteine Verdict, CFU/L & Public Health Action */}
          <div className="lg:col-span-6 space-y-3">
            {/* Formula Card */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-slate-900">
                <Calculator className="w-4 h-4 text-sky-600" />
                <span>
                  {isAr ? 'بيانات العدّ ومعادلة ISO 11731' : 'Plate Count Data & ISO 11731 Equation'}
                </span>
              </div>
              <div dir="ltr" className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center font-mono text-xs">
                <div className="rounded-xl bg-slate-100 p-2">
                  <div className="text-[10px] text-slate-500">V_filtered</div>
                  <div className="font-extrabold text-slate-900">{matrix.volumeFilteredMl} mL</div>
                </div>
                <div className="rounded-xl bg-slate-100 p-2">
                  <div className="text-[10px] text-slate-500">V_eluate / plated</div>
                  <div className="font-extrabold text-slate-900">10 / 0.1 mL</div>
                </div>
                <div className="rounded-xl bg-slate-100 p-2">
                  <div className="text-[10px] text-slate-500">N_suspect</div>
                  <div className="font-extrabold text-sky-700">{scenario.suspectColoniesGvpc} col</div>
                </div>
                <div className="rounded-xl bg-slate-100 p-2">
                  <div className="text-[10px] text-slate-500">c_conf / c_test</div>
                  <div className="font-extrabold text-emerald-700">
                    {splitDone
                      ? `${scenario.coloniesConfirmedBcyeCysOnly} / ${scenario.coloniesTested}`
                      : '? / 5'}
                  </div>
                </div>
              </div>
              <div dir="ltr" className="rounded-xl bg-slate-900 text-sky-300 font-mono text-[11px] p-2.5 overflow-x-auto">
                CFU/L = (N_suspect × (c_conf / c_test) / 0.1) × 10 × (1000 / {matrix.volumeFilteredMl})
              </div>
              {!splitDone && !isRealistic && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] font-bold text-amber-900 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    {isAr
                      ? 'اسحب العروة على الرسم أعلاه لزرع نصفي BCYE (+Cys) و BCYE (−Cys) أولاً!'
                      : 'Complete the tactile split-plate loop streak on BCYE (+Cys) & BCYE (−Cys) first!'}
                  </span>
                </div>
              )}
            </div>

            {/* Step A: L-Cysteine Dependency */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3.5 space-y-2">
              <div className="text-xs sm:text-sm font-extrabold text-slate-900">
                {isAr
                  ? '١) نتيجة اختبار L-Cysteine على الطبق المقسوم:'
                  : '1) Split-Plate L-Cysteine Dependency Result:'}
              </div>
              <div className="grid grid-cols-1 gap-2">
                {(
                  [
                    {
                      id: 'cysteine-dependent',
                      ar: 'يعتمد على L-Cysteine — نما على BCYE (+Cys) فقط (ليجيونيلا مؤكدة)',
                      en: 'L-Cysteine Dependent — Grew ONLY on BCYE (+Cys) (Confirmed Legionella)',
                    },
                    {
                      id: 'cysteine-independent',
                      ar: 'نمو على النصفين معاً (+Cys و −Cys) — ملوث غير تابع لليجيونيلا',
                      en: 'Grew on BOTH (+Cys & −Cys) — Non-Legionella Background Flora',
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!splitDone && !isRealistic}
                    onClick={() => {
                      labAudio.playClick();
                      onChangeState((prev) => ({
                        ...prev,
                        selectedCysteineVerdict: opt.id as LegionellaCysteineChoice,
                      }));
                    }}
                    className={`p-2.5 rounded-xl border text-start text-xs font-bold transition disabled:opacity-50 ${
                      state.selectedCysteineVerdict === opt.id
                        ? 'bg-sky-700 text-white border-sky-700 shadow-sm'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-sky-50'
                    }`}
                  >
                    {isAr ? opt.ar : opt.en}
                  </button>
                ))}
              </div>
            </div>

            {/* Step B: CFU/L Calculation */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3.5 space-y-2">
              <div className="text-xs sm:text-sm font-extrabold text-slate-900">
                {isAr
                  ? '٢) التركيز المؤكد للّيجيونيلا (CFU/L):'
                  : '2) Calculated Confirmed Legionella (CFU/L):'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {scenario.cfuOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!splitDone && !isRealistic}
                    onClick={() => {
                      labAudio.playClick();
                      onChangeState((prev) => ({ ...prev, selectedCfuOptionId: opt.id }));
                    }}
                    className={`p-2.5 rounded-xl border text-start text-xs font-bold transition disabled:opacity-50 ${
                      state.selectedCfuOptionId === opt.id
                        ? 'bg-sky-700 text-white border-sky-700 shadow-sm'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-sky-50'
                    }`}
                  >
                    <span>{opt.label[lang]}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Step C: Public Health Action Verdict */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3.5 space-y-2.5">
              <div className="text-xs sm:text-sm font-extrabold text-slate-900">
                {isAr
                  ? `٣) قرار الصحة العامة والرقابة (${matrix.code}):`
                  : `3) Public Health & Remediation Verdict (${matrix.code}):`}
              </div>
              <div className="grid grid-cols-1 gap-2">
                {(
                  [
                    {
                      id: 'high-risk-disinfect',
                      ar: 'خطر مرتفع (HIGH RISK) — تطهير صدمي حراري/كيميائي وإيقاف النقطة المصابة فوراً',
                      en: 'HIGH RISK — Immediate Shock Disinfection / Remedial Action',
                    },
                    {
                      id: 'alert-monitor',
                      ar: 'مستوى تنبيه (ALERT) — مراجعة المعالجة، ضبط الحرارة/المبيد، وإعادة الفحص',
                      en: 'ALERT — Investigate Thermal/Biocide Regime & Re-Sample',
                    },
                    {
                      id: 'negative-not-legionella',
                      ar: 'سلبي لليجيونيلا (0 CFU/L) — نمو غير معتمد على السيستئين (فلورا مرافقة فقط)',
                      en: 'NEGATIVE (0 Confirmed CFU/L) — Not Legionella (Background Flora)',
                    },
                  ] as const
                ).map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    disabled={!splitDone && !isRealistic}
                    onClick={() => {
                      labAudio.playClick();
                      onChangeState((prev) => ({
                        ...prev,
                        selectedActionVerdict: v.id as LegionellaVerdictId,
                      }));
                    }}
                    className={`p-2.5 rounded-xl border text-start text-xs font-bold transition disabled:opacity-50 ${
                      state.selectedActionVerdict === v.id
                        ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-emerald-50'
                    }`}
                  >
                    {isAr ? v.ar : v.en}
                  </button>
                ))}
              </div>

              <button
                type="button"
                data-cue="leg-s3-submit"
                disabled={!canSubmit}
                onClick={onSubmitVerdict}
                className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition cursor-pointer disabled:cursor-not-allowed"
              >
                <ClipboardCheck className="w-4 h-4" />
                <span>
                  {isAr ? 'اعتماد التقرير الميكروبيولوجي (ISO 11731)' : 'Submit ISO 11731 QC Report'}
                </span>
                <CheckCircle2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

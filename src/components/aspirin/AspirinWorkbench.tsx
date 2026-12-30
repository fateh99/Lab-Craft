import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calculator,
  CheckCircle2,
  Flame,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { ChemText } from '../common/ChemText';
import { LabInstructionBanner } from '../common/LabInstructionBanner';
import { LabCalculatorDrawer } from '../common/LabCalculatorDrawer';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';
import { AspirinBalancePanel } from './AspirinBalancePanel';
import { RotaryTempDial } from './RotaryTempDial';
import { AspirinWorkbenchSvg } from './AspirinWorkbenchSvg';
import { AspirinRealityBridgeCard } from './AspirinRealityBridgeCard';
import {
  ASPIRIN_CONSTANTS,
  type AspirinEvaluationResult,
  type AspirinLimitingChoice,
  type AspirinMode,
  type AspirinPurityVerdict,
  type AspirinStage,
  type AspirinState,
  type AspirinTubeId,
  computeProductOutcome,
  createInitialAspirinState,
  evaluateAspirinRun,
} from '../../engine/aspirinEngine';

export interface AspirinWorkbenchProps {
  mode?: AspirinMode;
  muted?: boolean;
  onToggleMute?: () => void;
  onExit: () => void;
  onCompleted?: (score: number, passed: boolean) => void;
}

const STAGES: readonly {
  id: AspirinStage;
  label: { ar: string; en: string };
}[] = [
  { id: 'react', label: { ar: '1. الأستلة', en: '1. React' } },
  { id: 'filter', label: { ar: '2. التبريد', en: '2. Filter' } },
  { id: 'recryst', label: { ar: '3. البلورة', en: '3. Recryst' } },
  { id: 'purity', label: { ar: '4. النقاوة', en: '4. Purity' } },
  { id: 'mp', label: { ar: '5. الانصهار', en: '5. M.P.' } },
];

export const AspirinWorkbench: React.FC<AspirinWorkbenchProps> = ({
  mode: initialMode = 'training',
  muted = false,
  onToggleMute,
  onExit,
  onCompleted,
}) => {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const [state, setState] = useState<AspirinState>(() =>
    createInitialAspirinState(initialMode)
  );
  const [padOpen, setPadOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [cueActive, setCueActive] = useState(initialMode === 'training');
  const [toast, setToast] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<AspirinEvaluationResult | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const outcome = useMemo(() => computeProductOutcome(state), [state]);

  const switchMode = useCallback((nextMode: AspirinMode) => {
    setEvaluation(null);
    setCueActive(nextMode === 'training');
    setState(createInitialAspirinState(nextMode));
  }, []);

  const resetLab = useCallback(() => {
    setEvaluation(null);
    setCueActive(state.mode === 'training');
    setState(createInitialAspirinState(state.mode));
  }, [state.mode]);

  // Continuous physics loops: reaction timer, ice precipitation, drying oven, M.P. ramp
  useEffect(() => {
    const id = window.setInterval(() => {
      setState((prev) => {
        let next = prev;

        // 1. Hot-water bath acetylation reaction timer
        if (prev.flaskInBath && prev.bathTempC >= 55 && prev.reactionTimeMin < 20) {
          const stepMin = prev.reactionSpeed === 5 ? 1.25 : 0.25;
          const nextMin = Math.min(20, prev.reactionTimeMin + stepMin);
          next = {
            ...next,
            reactionTimeMin: nextMin,
            overheatedHydrolysis: prev.overheatedHydrolysis || prev.bathTempC > 92,
          };
        }

        // 2. Ice-bath crystal precipitation
        if (prev.flaskInIceBath && prev.coldDiluteWaterMl >= 10 && prev.crystalsPrecipitatedPct < 100) {
          const boost = prev.scratchedWallNucleated ? 12 : 4.5;
          next = {
            ...next,
            crystalsPrecipitatedPct: Math.min(100, prev.crystalsPrecipitatedPct + boost),
          };
        }

        // 3. Drying oven progress
        if (prev.recrystFiltered && prev.ovenTempC >= 40 && prev.ovenDriedMinutes < 15) {
          next = {
            ...next,
            ovenDriedMinutes: Math.min(15, prev.ovenDriedMinutes + 1.0),
            ovenOverheatedError: prev.ovenOverheatedError || prev.ovenTempC > 100,
          };
        }

        // 4. Melting-point apparatus live temperature climb
        if (prev.mpRunning && prev.mpInserted && prev.mpTempC < 168) {
          const fast = prev.mpRampRateCPerMin > ASPIRIN_CONSTANTS.fastRampThresholdCPerMin;
          const stepC = prev.mpRampRateCPerMin * 0.45;
          next = {
            ...next,
            mpTempC: Number(Math.min(168, prev.mpTempC + stepC).toFixed(1)),
            mpFastRampError: prev.mpFastRampError || (fast && prev.mpTempC >= 115),
          };
        }

        return next;
      });
    }, 300);
    return () => window.clearInterval(id);
  }, []);

  const handleSubmit = useCallback(() => {
    const res = evaluateAspirinRun(state);
    setEvaluation(res);
    setState((prev) => ({
      ...prev,
      submitted: true,
      productIsWetError: prev.productIsWetError || (prev.recrystFiltered && prev.ovenDriedMinutes < 6),
    }));
    onCompleted?.(res.score, res.passed);
  }, [onCompleted, state]);

  const instructionText = useMemo(() => {
    switch (state.stage) {
      case 'react':
        return isAr ? (
          <>
            ارتدِ القفازات والنظارات، صفّر الميزان بـ <ChemText>TARE</ChemText>، زنْ{' '}
            <ChemText>Salicylic acid</ChemText>، أضف <ChemText>5.0 mL</ChemText> أنهيدريد الأسيتيك و{' '}
            <ChemText>5</ChemText> قطرات <ChemText>H₃PO₄</ChemText>، ثم سخّن عند{' '}
            <ChemText>70–85 °C</ChemText>.
          </>
        ) : (
          'Wear PPE, TARE balance, weigh Salicylic acid, pour 5.0 mL Acetic anhydride + 5 drops H₃PO₄, heat at 70–85 °C.'
        );
      case 'filter':
        return isAr ? (
          <>
            برّد بالماء المثلج (<ChemText>0–4 °C</ChemText>)، بلّل ورقة بوشنر، رشّح ثم اغسل بالماء{' '}
            المثلج فقط — احذر الماء الساخن!
          </>
        ) : (
          'Quench & chill (0–4 °C), seal Büchner paper, filter, rinse strictly with ICE-COLD DI water — avoid HOT water!'
        );
      case 'recryst':
        return isAr ? (
          <>
            انقل الكعكة الخام، أذبها بأقل حجم <ChemText>95% Ethanol</ChemText> ثم ماء دافئ، برّد ببطء، وجفف عند{' '}
            <ChemText>50–60 °C</ChemText>.
          </>
        ) : (
          'Dissolve crude cake in minimal warm 95% Ethanol + warm DI water, cool slowly, filter, and dry at 50–60 °C.'
        );
      case 'purity':
        return isAr ? (
          <>
            زن الناتج المجفف بـ <ChemText>TARE</ChemText>، أضف <ChemText>1% w/v FeCl₃</ChemText> للأنابيب الثلاثة، ثم احسب المردود النظري والنسبة المئوية.
          </>
        ) : (
          'TARE & weigh dried Aspirin, test 3 tubes with 1% w/v FeCl₃, and calculate theoretical & % Yield.'
        );
      case 'mp':
        return isAr ? (
          <>
            عبّئ الأنبوب الشعري (<ChemText>2–3 mm</ChemText>)، ارفع الحرارة بمعدل بطيء{' '}
            <ChemText>1–2 °C/min</ChemText> وسجّل <ChemText>T_onset</ChemText> و<ChemText>T_clear</ChemText>.
          </>
        ) : (
          'Pack capillary 2–3 mm, ramp slowly at 1–2 °C/min, record T_onset & T_clear, and submit verdict.'
        );
    }
  }, [isAr, state.stage]);

  const statusPill = useMemo(() => {
    if (state.stage === 'react') return `${state.bathTempC} °C`;
    if (state.stage === 'filter') return state.hotWashMl > 0 ? 'HOT WASH!' : `${state.iceWashMl.toFixed(0)} mL ice`;
    if (state.stage === 'recryst') return `${state.ovenDriedMinutes.toFixed(0)} min dry`;
    if (state.stage === 'purity') return state.finalBoatLoaded ? `${outcome.measuredProductMassG.toFixed(2)} g` : 'Weigh ASA';
    return `${state.mpTempC.toFixed(1)} °C`;
  }, [outcome.measuredProductMassG, state]);

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      data-testid="aspirin-workbench-root"
      className="min-h-[100dvh] w-full bg-slate-100 text-slate-900 flex flex-col"
    >
      {/* Top Header (SINGLE LabPad button!) */}
      <header className="shrink-0 bg-slate-900 text-white px-2.5 sm:px-4 py-2 flex items-center justify-between gap-2 border-b border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onExit}
            aria-label={isAr ? 'رجوع' : 'Back'}
            className="h-9 w-9 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
          </button>
          <div className="min-w-0">
            <h1 className="text-xs sm:text-sm font-extrabold truncate">
              {isAr ? (
                <>
                  تخليق الأسبرين <ChemText>(C₉H₈O₄)</ChemText> وإعادة التبلور والانصهار
                </>
              ) : (
                'Aspirin Synthesis, Recrystallization & Melting Point'
              )}
            </h1>
            <p className="text-[10.5px] text-slate-400 font-semibold truncate">
              <ChemText>C₇H₆O₃ + (CH₃CO)₂O → C₉H₈O₄ · FeCl₃ · 135–136 °C</ChemText>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center bg-slate-800 rounded-xl p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => switchMode('training')}
              className={`px-2 py-1 rounded-lg cursor-pointer whitespace-nowrap ${
                state.mode === 'training' ? 'bg-teal-600 text-white' : 'text-slate-300'
              }`}
            >
              {isAr ? 'تدريب' : 'Train'}
            </button>
            <button
              type="button"
              onClick={() => switchMode('exam')}
              className={`px-2 py-1 rounded-lg cursor-pointer whitespace-nowrap ${
                state.mode === 'exam' ? 'bg-amber-600 text-white' : 'text-slate-300'
              }`}
            >
              {isAr ? 'امتحان' : 'Exam'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setCalcOpen((v) => !v)}
            aria-label={isAr ? 'الآلة الحاسبة' : 'Calculator'}
            className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 cursor-pointer ${
              calcOpen ? 'bg-sky-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-sky-300'
            }`}
          >
            <Calculator className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setPadOpen(true)}
            data-testid="aspirin-labpad-btn"
            className="h-9 px-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">LabPad</span>
          </button>

          {onToggleMute && (
            <button
              type="button"
              onClick={onToggleMute}
              className="h-9 w-9 rounded-xl bg-slate-800 hover:bg-slate-700 hidden sm:flex items-center justify-center shrink-0 cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          )}
        </div>
      </header>

      {/* 5 Short Unclipped Stage Tabs fitting 390px! */}
      <nav className="shrink-0 bg-white border-b border-slate-200 px-1.5 py-1.5">
        <div className="max-w-6xl mx-auto grid grid-cols-5 gap-1">
          {STAGES.map((st) => {
            const active = state.stage === st.id;
            return (
              <button
                key={st.id}
                type="button"
                data-testid={`aspirin-stage-${st.id}`}
                onClick={() => setState((prev) => ({ ...prev, stage: st.id }))}
                className={`py-1.5 px-1 rounded-xl text-[11px] sm:text-xs font-extrabold text-center whitespace-nowrap cursor-pointer ${
                  active ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {isAr ? st.label.ar : st.label.en}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Top-pinned Instruction Banner (Show Me strictly hidden in Exam Mode!) */}
      <LabInstructionBanner
        mode={state.mode}
        isAr={isAr}
        instruction={instructionText}
        statusPill={statusPill}
        onShowMe={state.mode === 'training' ? () => setCueActive((c) => !c) : undefined}
        tone={state.stage === 'mp' ? 'purple' : state.stage === 'purity' ? 'emerald' : 'sky'}
      />

      {toast && (
        <div className="px-3 pt-2 max-w-6xl mx-auto w-full">
          <div className="rounded-xl bg-amber-100 border border-amber-300 px-3 py-1.5 text-xs font-extrabold text-amber-950 text-center">
            {toast}
          </div>
        </div>
      )}

      {/* Main Scrollable Bench (zero crushing 100dvh overflow lock!) */}
      <main className="flex-1 w-full max-w-6xl mx-auto p-2 sm:p-4 flex flex-col gap-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          {/* Interactive SVG Bench */}
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden p-1.5 sm:p-2">
            <AspirinWorkbenchSvg
              state={state}
              isAr={isAr}
              cueActive={cueActive}
              onToggleSafety={(field) =>
                setState((prev) => ({ ...prev, [field]: !prev[field] }))
              }
              onPourAa={(nextMl) =>
                setState((prev) => ({
                  ...prev,
                  aaBottleCapped: false,
                  aaVolumeMl: nextMl,
                  aaLeftOpenVaporError: nextMl >= 4.5 ? prev.aaLeftOpenVaporError : false,
                }))
              }
              onToggleAaCap={() =>
                setState((prev) => ({ ...prev, aaBottleCapped: !prev.aaBottleCapped }))
              }
              onDropCatalyst={() =>
                setState((prev) => ({
                  ...prev,
                  catalystDrops: Math.min(8, prev.catalystDrops + 1),
                }))
              }
              onToggleFlaskInBath={(inBath) =>
                setState((prev) => ({
                  ...prev,
                  flaskInBath: inBath,
                  aaLeftOpenVaporError: prev.aaLeftOpenVaporError || !prev.aaBottleCapped,
                }))
              }
              onPourQuenchWater={(nextMl, fast) =>
                setState((prev) => ({
                  ...prev,
                  quenchWaterMl: nextMl,
                  quenchSputterError: prev.quenchSputterError || fast,
                }))
              }
              onPourColdDiluteWater={(nextMl) =>
                setState((prev) => ({ ...prev, coldDiluteWaterMl: nextMl }))
              }
              onToggleFlaskInIce={(inIce) =>
                setState((prev) => ({ ...prev, flaskInIceBath: inIce }))
              }
              onScratchGlassWall={() => {
                setState((prev) => ({
                  ...prev,
                  scratchedWallNucleated: true,
                  crystalsPrecipitatedPct: Math.min(100, prev.crystalsPrecipitatedPct + 25),
                }));
                showToast(isAr ? 'بدأ تبلور الأسبرين على جدار الدورق!' : 'Scratching nucleated crystal growth!');
              }}
              onSeatFilterPaper={() =>
                setState((prev) => ({ ...prev, buchnerPaperSeated: true }))
              }
              onMoistenFilterPaper={() =>
                setState((prev) => ({ ...prev, buchnerPaperMoistened: true }))
              }
              onToggleVacuum={(on) =>
                setState((prev) => {
                  const suckBack =
                    !on && prev.vacuumOn && !prev.vacuumHoseDisconnectedBeforeOff;
                  if (suckBack) {
                    showToast(
                      isAr
                        ? '⚠️ ارتداد عكسي! افصل خرطوم التفريغ قبل إطفاء المضخة!'
                        : 'Suck-back risk! Disconnect hose before turning off vacuum!'
                    );
                  }
                  return {
                    ...prev,
                    vacuumOn: on,
                    vacuumSuckBackError: prev.vacuumSuckBackError || suckBack,
                  };
                })
              }
              onDisconnectVacuumHose={() =>
                setState((prev) => ({ ...prev, vacuumHoseDisconnectedBeforeOff: true }))
              }
              onPourSlurryToBuchner={() =>
                setState((prev) => {
                  const dryLeak = !prev.buchnerPaperSeated || !prev.buchnerPaperMoistened;
                  if (dryLeak) {
                    showToast(
                      isAr
                        ? '⚠️ ورقة الترشيح غير مبللة — تسربت بلورات للرشاحة!'
                        : 'Dry unsealed paper — crystals leaked into filtrate!'
                    );
                  }
                  return {
                    ...prev,
                    slurryPouredToBuchner: true,
                    crudeFiltered: true,
                    paperDryLeakError: prev.paperDryLeakError || dryLeak,
                  };
                })
              }
              onPourIceWash={(nextMl) =>
                setState((prev) => ({ ...prev, iceWashMl: nextMl }))
              }
              onPourHotWash={(nextMl) => {
                setState((prev) => ({
                  ...prev,
                  hotWashMl: nextMl,
                  hotWaterWashError: true,
                }));
                showToast(
                  isAr
                    ? '⚠️ خطأ حرج: الماء الساخن يُذيب بلورات الأسبرين ويخفّض المردود!'
                    : 'Critical error: HOT water dissolves Aspirin crystals straight through the funnel!'
                );
              }}
              onTransferCrudeToBeaker={() =>
                setState((prev) => ({ ...prev, crudeTransferredToBeaker: true }))
              }
              onPourEthanol={(nextMl) =>
                setState((prev) => ({ ...prev, ethanolMl: nextMl }))
              }
              onPourWarmWater={(nextMl) =>
                setState((prev) => ({ ...prev, warmWaterMl: nextMl }))
              }
              onSlowCoolRoomTemp={() =>
                setState((prev) => ({ ...prev, slowCooledRoomTemp: true }))
              }
              onShockChillIce={() => {
                setState((prev) => ({ ...prev, shockChilledError: true }));
                showToast(
                  isAr
                    ? '⚠️ التبريد الصادم بالثلج يحبس الشوائب داخل البلورات!'
                    : 'Shock-chilling traps salicylic acid impurities!'
                );
              }}
              onRecrystIceChill={() =>
                setState((prev) => ({ ...prev, recrystIceChilled: true }))
              }
              onFilterRecrystCake={() =>
                setState((prev) => ({ ...prev, recrystFiltered: true }))
              }
              onDropFeCl3={(tid: AspirinTubeId) =>
                setState((prev) => ({
                  ...prev,
                  fecl3DropsAdded: {
                    ...prev.fecl3DropsAdded,
                    [tid]: prev.fecl3DropsAdded[tid] + 1,
                  },
                }))
              }
              onToggleCrudeCompare={() =>
                setState((prev) => ({ ...prev, compareCrudeInTube: !prev.compareCrudeInTube }))
              }
              onPackCapillary={() =>
                setState((prev) => ({
                  ...prev,
                  capillaryPackedMm: Math.min(4.0, Number((prev.capillaryPackedMm + 0.8).toFixed(1))),
                }))
              }
              onInsertCapillaryInMp={() =>
                setState((prev) => ({ ...prev, mpInserted: true }))
              }
              onRecordOnset={() =>
                setState((prev) => ({ ...prev, userOnsetInputC: prev.mpTempC.toFixed(1) }))
              }
              onRecordClear={() =>
                setState((prev) => ({
                  ...prev,
                  userClearInputC: prev.mpTempC.toFixed(1),
                  mpRunning: false,
                }))
              }
              onNotifyHint={(ar, en) => showToast(isAr ? ar : en)}
            />
          </div>

          {/* Right/Side Standard A Balance, Rotary Hardware Dials & Calculations */}
          <aside className="lg:col-span-4 flex flex-col gap-3">
            {/* Stage 1: Standard A Analytical Balance + Bath Rotary Temp Dial */}
            {state.stage === 'react' && (
              <>
                <AspirinBalancePanel
                  label="Salicylic Acid"
                  targetMassG={state.targetSaG}
                  massG={state.saBoatMassG}
                  tared={state.saBalanceTared}
                  mode={state.mode}
                  isAr={isAr}
                  transferred={state.saTransferredToFlask}
                  onTare={() =>
                    setState((prev) => ({ ...prev, saBalanceTared: true }))
                  }
                  onChangeMassG={(nextG, skipped) =>
                    setState((prev) => ({
                      ...prev,
                      saBoatMassG: nextG,
                      saSkippedTareError: prev.saSkippedTareError || skipped,
                    }))
                  }
                  onTransferToFlask={() =>
                    setState((prev) => ({ ...prev, saTransferredToFlask: true }))
                  }
                  testId="sa-balance"
                />

                <div className="rounded-2xl border border-slate-200 bg-white p-3 flex items-center justify-between gap-3">
                  <div className="space-y-1 text-xs">
                    <h2 className="font-extrabold text-slate-900 flex items-center gap-1">
                      <Flame className="w-4 h-4 text-amber-600" />
                      <span>{isAr ? 'حمام الماء الساخن' : 'Water Bath Dial'}</span>
                    </h2>
                    <p className="text-[11px] font-semibold text-slate-600">
                      {state.mode === 'training' ? (
                        isAr ? (
                          <>الهدف: <ChemText>70–85 °C</ChemText></>
                        ) : (
                          'Target: 70–85 °C'
                        )
                      ) : isAr ? (
                        'اضبط القرص الدوار'
                      ) : (
                        'Adjust rotary knob'
                      )}
                    </p>
                    <div className="flex gap-1 pt-1">
                      {([1, 5] as const).map((sp) => (
                        <button
                          key={sp}
                          type="button"
                          onClick={() => setState((prev) => ({ ...prev, reactionSpeed: sp }))}
                          className={`px-2 py-0.5 rounded-md text-[10.5px] font-extrabold cursor-pointer ${
                            state.reactionSpeed === sp ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <ChemText>{sp}×</ChemText>
                        </button>
                      ))}
                    </div>
                  </div>
                  <RotaryTempDial
                    value={state.bathTempC}
                    min={20}
                    max={110}
                    step={1}
                    safeMin={state.mode === 'training' ? 70 : undefined}
                    safeMax={state.mode === 'training' ? 85 : 92}
                    unitLabel="°C"
                    ariaLabel="Water bath temperature"
                    onChange={(next) =>
                      setState((prev) => ({ ...prev, bathTempC: next }))
                    }
                    testId="bath-temp-dial"
                  />
                </div>
              </>
            )}

            {/* Stage 2 Summary Card */}
            {state.stage === 'filter' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2 text-xs">
                <h2 className="font-extrabold text-slate-900">
                  {isAr ? 'متابعة الترشيح بالتفريغ' : 'Büchner Filtration Status'}
                </h2>
                <div className="space-y-1 text-[11.5px] font-semibold text-slate-700">
                  <div className="flex justify-between">
                    <span>{isAr ? 'ماء الإخماد:' : 'Quench DI:'}</span>
                    <ChemText>{state.quenchWaterMl.toFixed(1)} / 2.0 mL</ChemText>
                  </div>
                  <div className="flex justify-between">
                    <span>{isAr ? 'ماء مثلج للتخفيف:' : 'Cold dilute:'}</span>
                    <ChemText>{state.coldDiluteWaterMl.toFixed(1)} / 20 mL</ChemText>
                  </div>
                  <div className="flex justify-between">
                    <span>{isAr ? 'غسيل مثلّج:' : 'Ice-cold wash:'}</span>
                    <ChemText>{state.iceWashMl.toFixed(1)} / 10 mL</ChemText>
                  </div>
                  {state.hotWashMl > 0 && (
                    <div className="flex justify-between text-rose-700 font-extrabold">
                      <span>{isAr ? 'غسيل ساخن:' : 'HOT wash loss:'}</span>
                      <ChemText>{state.hotWashMl.toFixed(1)} mL!</ChemText>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Stage 3: Drying Oven Rotary Temp Dial */}
            {state.stage === 'recryst' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 flex items-center justify-between gap-3">
                <div className="space-y-1 text-xs">
                  <h2 className="font-extrabold text-slate-900">
                    {isAr ? 'قرص فرن التجفيف' : 'Drying Oven Dial'}
                  </h2>
                  <p className="text-[11px] font-semibold text-slate-600">
                    {isAr ? (
                      <>الآمن: <ChemText>50–65 °C</ChemText></>
                    ) : (
                      'Safe: 50–65 °C'
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setState((prev) => ({
                        ...prev,
                        recrystFiltered: true,
                        productIsWetError: true,
                      }))
                    }
                    className="mt-1 px-2 py-1 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-[10.5px] font-bold cursor-pointer"
                  >
                    {isAr ? 'وزن بدون تجفيف (فخ!)' : 'Skip drying (wet trap)'}
                  </button>
                </div>
                <RotaryTempDial
                  value={state.ovenTempC}
                  min={25}
                  max={120}
                  step={1}
                  safeMax={65}
                  unitLabel="°C"
                  ariaLabel="Drying oven temperature"
                  onChange={(next) =>
                    setState((prev) => ({ ...prev, ovenTempC: next }))
                  }
                  testId="oven-temp-dial"
                />
              </div>
            )}

            {/* Stage 4: Standard A Final Weighing + Yield Calculation Form */}
            {state.stage === 'purity' && (
              <>
                <AspirinBalancePanel
                  label="Dry Aspirin"
                  targetMassG={null}
                  massG={state.finalBoatLoaded ? outcome.measuredProductMassG : 0}
                  tared={state.finalBalanceTared}
                  mode={state.mode}
                  isAr={isAr}
                  transferred={false}
                  readOnlyWeigh
                  onTare={() =>
                    setState((prev) => ({
                      ...prev,
                      finalBalanceTared: true,
                      finalBoatLoaded: true,
                    }))
                  }
                  onChangeMassG={() => {}}
                  onTransferToFlask={() => {}}
                  testId="final-balance"
                />
                {!state.finalBoatLoaded && (
                  <button
                    type="button"
                    onClick={() =>
                      setState((prev) => ({
                        ...prev,
                        finalBoatLoaded: true,
                        finalSkippedTareError: prev.finalSkippedTareError || !prev.finalBalanceTared,
                      }))
                    }
                    className="w-full py-2 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
                  >
                    {isAr ? 'وضع بلورات الأسبرين على الكفّة' : 'Seat dried Aspirin on balance pan'}
                  </button>
                )}

                <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-slate-900">
                      {isAr ? 'حساب المردود الكمي' : 'Stoichiometry & Yield'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCalcOpen(true)}
                      className="px-2 py-0.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Calculator className="w-3.5 h-3.5" />
                      <span>{isAr ? 'حاسبة' : 'Calc'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-1">
                    {([
                      ['salicylic_acid', isAr ? 'ساليسيليك' : 'SA'],
                      ['acetic_anhydride', isAr ? 'أنهيدريد' : 'AA'],
                      ['h3po4', 'H₃PO₄'],
                    ] as [AspirinLimitingChoice, string][]).map(([val, lbl]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() =>
                          setState((prev) => ({ ...prev, userLimitingChoice: val }))
                        }
                        className={`py-1.5 rounded-lg border text-[10.5px] font-extrabold cursor-pointer ${
                          state.userLimitingChoice === val
                            ? 'bg-sky-600 text-white border-sky-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        <ChemText>{lbl}</ChemText>
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="block space-y-0.5">
                      <span className="text-[10.5px] font-bold text-slate-700">
                        {isAr ? 'المردود النظري (g)' : 'Theo. Yield (g)'}
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        dir="ltr"
                        value={state.userTheoYieldInput}
                        onChange={(e) =>
                          setState((prev) => ({ ...prev, userTheoYieldInput: e.target.value }))
                        }
                        placeholder="2.61"
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-mono font-bold"
                      />
                    </label>
                    <label className="block space-y-0.5">
                      <span className="text-[10.5px] font-bold text-slate-700">
                        <ChemText>% Yield</ChemText>
                      </span>
                      <input
                        type="number"
                        step="0.1"
                        dir="ltr"
                        value={state.userPctYieldInput}
                        onChange={(e) =>
                          setState((prev) => ({ ...prev, userPctYieldInput: e.target.value }))
                        }
                        placeholder="78.0"
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-mono font-bold"
                      />
                    </label>
                  </div>
                </div>
              </>
            )}

            {/* Stage 5: Melting Point Heating Dial + Purity Verdict Submit */}
            {state.stage === 'mp' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="space-y-1">
                    <h2 className="font-extrabold text-slate-900">
                      {isAr ? 'معدل التسخين (M.P.)' : 'Heating Ramp Dial'}
                    </h2>
                    <button
                      type="button"
                      onClick={() =>
                        setState((prev) => ({
                          ...prev,
                          mpRunning: !prev.mpRunning,
                          mpTempC: prev.mpTempC < 110 && !prev.mpRunning ? 115 : prev.mpTempC,
                        }))
                      }
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold text-white cursor-pointer ${
                        state.mpRunning ? 'bg-rose-600' : 'bg-emerald-700'
                      }`}
                    >
                      {state.mpRunning ? (isAr ? 'إيقاف' : 'Pause') : isAr ? 'تسخين ← 115 °C' : 'Preheat → 115 °C'}
                    </button>
                  </div>
                  <RotaryTempDial
                    value={state.mpRampRateCPerMin}
                    min={1.0}
                    max={10.0}
                    step={0.5}
                    safeMax={3.0}
                    unitLabel="°C/m"
                    ariaLabel="Melting point ramp rate"
                    onChange={(next) =>
                      setState((prev) => ({ ...prev, mpRampRateCPerMin: next }))
                    }
                    testId="mp-ramp-dial"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-0.5">
                    <span className="text-[10.5px] font-bold"><ChemText>T_onset (°C)</ChemText></span>
                    <input
                      type="number"
                      step="0.1"
                      dir="ltr"
                      value={state.userOnsetInputC}
                      onChange={(e) =>
                        setState((prev) => ({ ...prev, userOnsetInputC: e.target.value }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-mono font-bold"
                    />
                  </label>
                  <label className="block space-y-0.5">
                    <span className="text-[10.5px] font-bold"><ChemText>T_clear (°C)</ChemText></span>
                    <input
                      type="number"
                      step="0.1"
                      dir="ltr"
                      value={state.userClearInputC}
                      onChange={(e) =>
                        setState((prev) => ({ ...prev, userClearInputC: e.target.value }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-mono font-bold"
                    />
                  </label>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-[11px] font-extrabold text-slate-800">
                    {isAr ? 'حكم نقاوة الأسبرين:' : 'Purity Verdict:'}
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {([
                      ['pure', isAr ? 'نقي مقبول' : 'Pure'],
                      ['impure_recryst', isAr ? 'أعد البلورة' : 'Recrystallize'],
                      ['failed_hydrolyzed', isAr ? 'فشل / تحلّل' : 'Failed'],
                    ] as [AspirinPurityVerdict, string][]).map(([val, lbl]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() =>
                          setState((prev) => ({ ...prev, userPurityVerdict: val }))
                        }
                        className={`py-1.5 px-1 rounded-lg border text-[10.5px] font-extrabold cursor-pointer ${
                          state.userPurityVerdict === val
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    data-testid="aspirin-submit-btn"
                    onClick={handleSubmit}
                    className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isAr ? 'تسليم وتشريح الأخطاء' : 'Submit & Error Autopsy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={resetLab}
                    className="px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>

        {/* Post-Lab Error Autopsy */}
        {evaluation && (
          <section
            data-testid="aspirin-autopsy-card"
            className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  {isAr ? 'تشريح الأخطاء والنتيجة النهائية' : 'Post-Lab Error Autopsy'}
                </h2>
                <p className="text-xs font-semibold text-slate-600">
                  <ChemText>
                    Dry: {evaluation.outcome.trueDryYieldG.toFixed(2)} g ({evaluation.outcome.truePctYield.toFixed(1)}%) · M.P.: {evaluation.outcome.observedOnsetC}–{evaluation.outcome.observedClearC} °C
                  </ChemText>
                </p>
              </div>
              <div
                dir="ltr"
                className={`px-3.5 py-1.5 rounded-xl text-base font-black font-mono ${
                  evaluation.passed ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-900'
                }`}
              >
                {evaluation.score} / 100
              </div>
            </div>

            {evaluation.issues.length > 0 ? (
              <ul className="space-y-2">
                {evaluation.issues.map((issue) => (
                  <li key={issue.code} className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between font-extrabold text-amber-950">
                      <span>{isAr ? issue.title.ar : issue.title.en}</span>
                      <ChemText className="text-rose-700">−{issue.penalty}</ChemText>
                    </div>
                    <p className="text-slate-700 font-medium">
                      {isAr ? issue.consequence.ar : issue.consequence.en}
                    </p>
                    <p className="text-emerald-800 font-bold">
                      {isAr ? 'التصحيح: ' : 'Fix: '}
                      {isAr ? issue.fix.ar : issue.fix.en}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-bold text-emerald-900">
                {isAr
                  ? 'أداء مثالي! بلورات إبرية نقية بدون أي أخطاء تقنية أو حرارية.'
                  : 'Outstanding run! Clean recrystallized aspirin with zero procedural or thermal errors.'}
              </p>
            )}
          </section>
        )}

        {state.stage === 'mp' && (
          <AspirinRealityBridgeCard
            isAr={isAr}
            mode={state.mode}
            submitted={state.submitted}
          />
        )}
      </main>

      <LabCalculatorDrawer open={calcOpen} onClose={() => setCalcOpen(false)} />

      <UnifiedLabPadModal
        open={padOpen}
        onClose={() => setPadOpen(false)}
        labId="aspirin-synthesis-lab"
        mode={state.mode === 'exam' ? 'realistic' : 'guided'}
      />
    </div>
  );
};

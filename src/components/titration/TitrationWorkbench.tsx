import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { ClipboardCheck, FlaskConical, Tablet } from 'lucide-react';
import {
  INDICATOR_SPECS,
  StopcockFlowMode,
  TITRATION_BURETTE_MAX_ML,
  TITRATION_MIN_INDICATOR_DROPS,
  TITRATION_NEAR_EQ_WINDOW_ML,
  TITRATION_SINGLE_DROP_ML,
  TitrationDirection,
  TitrationIndicatorId,
  TitrationState,
  addIndicatorDrop,
  clampStopcockAngle,
  computeTitrationPh,
  createInitialTitrationState,
  decayTitrationSwirl,
  dispenseTitrantVolume,
  evaluateTitrationRun,
  getFlaskSolutionAppearance,
  resolveStopcockFlowMode,
  resolveTitrationBackAction,
  swirlFlaskManually,
} from '../../engine/titrationEngine';
import {
  createHistoryState,
  isLabCraftHistoryState,
} from '../../engine/navHistoryEngine';
import { useI18n } from '../../i18n/I18nContext';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';
import { TranslationKey } from '../../i18n/translations';
import { labAudio } from '../../utils/audio';
import { StudioTopBar } from '../studio/StudioTopBar';
import {
  StudioComparisonRow,
  StudioDiagnosisItem,
  StudioResultModal,
} from '../studio/StudioResultModal';
import { DomGhostDragCue } from '../common/DomGhostDragCue';
import {
  useGhostGuideTrigger,
  useRegisterCustomGhostCue,
} from '../common/GhostGuideContext';
import { TitrationBenchSvg } from './TitrationBenchSvg';
import { TitrationCurveSvg } from './TitrationCurveSvg';
import {
  TitrationLabPadModal,
  TitrationLabPadTab,
} from './TitrationLabPadModal';

interface TitrationWorkbenchProps {
  muted: boolean;
  launchedFromInstruments?: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted?: (score: number, passed: boolean) => void;
}

export function TitrationWorkbench({
  muted,
  launchedFromInstruments = false,
  onToggleMute,
  onExit,
  onCompleted,
}: TitrationWorkbenchProps) {
  const { lang, t, dir } = useI18n();
  const diagnostics = useLabDiagnosticsOptional();
  const { logMistakeByCode, markStepDone } = useLabToastAndDiagnostics();
  const isExamMode = diagnostics?.mode === 'realistic';
  const { triggerCount } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();

  const [state, setState] = useState<TitrationState>(() =>
    createInitialTitrationState('acid-in-flask')
  );
  const [stopcockAngleDeg, setStopcockAngleDeg] = useState<number>(0);
  const [fallingDropKey, setFallingDropKey] = useState(0);
  const [indicatorDropAnim, setIndicatorDropAnim] = useState<{
    key: number;
    color: string;
  } | null>(null);
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [labPadTab, setLabPadTab] = useState<TitrationLabPadTab>('mission');
  const [showResult, setShowResult] = useState(false);

  const flowMode: StopcockFlowMode = resolveStopcockFlowMode(stopcockAngleDeg);
  const flowModeRef = useRef<StopcockFlowMode>('closed');
  const labPadOpenRef = useRef(labPadOpen);
  const showResultRef = useRef(showResult);
  const onExitRef = useRef(onExit);

  flowModeRef.current = flowMode;
  labPadOpenRef.current = labPadOpen;
  showResultRef.current = showResult;
  onExitRef.current = onExit;

  const currentPh = useMemo(
    () =>
      computeTitrationPh(
        state.direction,
        state.equivalenceVolumeMl,
        state.volumeDispensedMl
      ),
    [state.direction, state.equivalenceVolumeMl, state.volumeDispensedMl]
  );

  const appearance = useMemo(
    () =>
      getFlaskSolutionAppearance(
        state.flaskIndicator,
        state.indicatorDrops,
        currentPh,
        state.direction
      ),
    [state.flaskIndicator, state.indicatorDrops, currentPh, state.direction]
  );

  const evaluation = useMemo(() => evaluateTitrationRun(state), [state]);

  const nearEquivalence =
    state.volumeDispensedMl > 0 &&
    state.equivalenceVolumeMl - state.volumeDispensedMl > 0 &&
    state.equivalenceVolumeMl - state.volumeDispensedMl <=
      TITRATION_NEAR_EQ_WINDOW_ML;

  const stopFlow = useCallback(() => {
    setStopcockAngleDeg(0);
    labAudio.stopPourLoop();
  }, []);

  // ================= HISTORY API BACK STACK =================
  useEffect(() => {
    const cur = window.history.state;
    if (!isLabCraftHistoryState(cur)) {
      window.history.replaceState(createHistoryState(0, 'dashboard'), '');
      window.history.pushState(createHistoryState(1, 'titration_studio'), '');
    } else if (cur.depth === 0) {
      window.history.pushState(createHistoryState(1, 'titration_studio'), '');
    }

    const handlePopState = () => {
      const action = resolveTitrationBackAction({
        showResult: showResultRef.current,
        labPadOpen: labPadOpenRef.current,
      });
      if (action.type === 'close_result') {
        setShowResult(false);
        return;
      }
      if (action.type === 'close_labpad') {
        setLabPadOpen(false);
        return;
      }
      stopFlow();
      onExitRef.current();
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      stopFlow();
    };
  }, [stopFlow]);

  const triggerUnifiedBack = useCallback(() => {
    const action = resolveTitrationBackAction({
      showResult: showResultRef.current,
      labPadOpen: labPadOpenRef.current,
    });
    if (action.type === 'close_result') {
      setShowResult(false);
      return;
    }
    if (action.type === 'close_labpad') {
      setLabPadOpen(false);
      return;
    }
    stopFlow();
    const cur = window.history.state;
    if (isLabCraftHistoryState(cur) && cur.depth > 0) {
      window.history.replaceState(createHistoryState(0, 'dashboard'), '');
    }
    onExitRef.current();
  }, [stopFlow]);

  // ================= REAL-TIME STOPCOCK FLOW LOOP =================
  useEffect(() => {
    if (flowMode === 'closed') return;

    const intervalMs = flowMode === 'fast' ? 50 : 210;
    if (flowMode === 'fast') {
      labAudio.startPourLoop(0.55);
    }

    const timer = window.setInterval(() => {
      if (flowModeRef.current === 'closed') return;
      const stepMl =
        flowModeRef.current === 'fast' ? 0.15 : TITRATION_SINGLE_DROP_ML;
      setState((prev) => {
        if (prev.volumeDispensedMl >= TITRATION_BURETTE_MAX_ML) {
          stopFlow();
          return prev;
        }
        return dispenseTitrantVolume(prev, stepMl);
      });
      if (flowModeRef.current === 'slow') {
        setFallingDropKey((k) => k + 1);
        labAudio.playLiquidDrop();
      }
    }, intervalMs);

    const handleGlobalUp = () => stopFlow();
    window.addEventListener('pointerup', handleGlobalUp);
    window.addEventListener('pointercancel', handleGlobalUp);
    window.addEventListener('blur', handleGlobalUp);

    return () => {
      window.clearInterval(timer);
      labAudio.stopPourLoop();
      window.removeEventListener('pointerup', handleGlobalUp);
      window.removeEventListener('pointercancel', handleGlobalUp);
      window.removeEventListener('blur', handleGlobalUp);
    };
  }, [flowMode, stopFlow]);

  // ================= NATURAL SWIRL DECAY LOOP (2-3s NEAR EQUIVALENCE) =================
  useEffect(() => {
    const timer = window.setInterval(() => {
      setState((prev) =>
        prev.swirlIntensity > 0 ? decayTitrationSwirl(prev, 0.08) : prev
      );
    }, 80);
    return () => window.clearInterval(timer);
  }, []);

  // ================= DIRECT PHYSICAL MANIPULATION CALLBACKS =================
  const handleSwitchDirection = (direction: TitrationDirection) => {
    if (direction === state.direction) return;
    stopFlow();
    labAudio.playClick();
    diagnostics?.resetDiagnostics();
    setState(createInitialTitrationState(direction));
    setShowResult(false);
  };

  const handleReset = useCallback(() => {
    stopFlow();
    diagnostics?.resetDiagnostics();
    setState((prev) => createInitialTitrationState(prev.direction));
    setShowResult(false);
    setLabPadOpen(false);
  }, [stopFlow, diagnostics]);

  useEffect(() => {
    if (state.indicatorDrops >= TITRATION_MIN_INDICATOR_DROPS) {
      markStepDone?.('add-indicator');
    }
    if (state.volumeDispensedMl > 0) {
      markStepDone?.('titrate-to-endpoint');
    }
    if (state.endpointRecorded) {
      markStepDone?.('read-meniscus-compute');
    }
  }, [
    state.indicatorDrops,
    state.volumeDispensedMl,
    state.endpointRecorded,
    markStepDone,
  ]);

  const handleAddIndicatorDrop = useCallback(
    (chosen: Exclude<TitrationIndicatorId, 'none'>) => {
      labAudio.playLiquidDrop();
      setIndicatorDropAnim({
        key: Date.now() + Math.random(),
        color: INDICATOR_SPECS[chosen].bottleCapHex,
      });
      setState((prev) => addIndicatorDrop(prev, chosen));
    },
    []
  );

  const handleStopcockAngleChange = useCallback((angleDeg: number) => {
    setStopcockAngleDeg(clampStopcockAngle(angleDeg));
  }, []);

  const handleSingleDrop = useCallback(() => {
    setState((prev) => {
      if (prev.volumeDispensedMl >= TITRATION_BURETTE_MAX_ML) return prev;
      labAudio.playLiquidDrop();
      setFallingDropKey((k) => k + 1);
      return dispenseTitrantVolume(prev, TITRATION_SINGLE_DROP_ML);
    });
  }, []);

  const handleSwirlFlask = useCallback((strength = 0.32) => {
    setState((prev) => swirlFlaskManually(prev, strength));
  }, []);

  const handleRecordEndpoint = () => {
    stopFlow();
    const updatedState = { ...state, endpointRecorded: true };
    setState(updatedState);
    const ev = evaluateTitrationRun(updatedState);
    if (updatedState.indicatorDrops < TITRATION_MIN_INDICATOR_DROPS) {
      logMistakeByCode?.('missing-indicator-drops');
    }
    if (!ev.passed) {
      if (ev.absVolumeErrorMl > 0.25 && ev.volumeErrorMl > 0) {
        logMistakeByCode?.('titration-overshoot');
      } else {
        logMistakeByCode?.('wrong-submission-verdict');
      }
    }
    setShowResult(true);
    window.history.pushState(
      createHistoryState(2, 'titration_overlay', { overlay: 'result' }),
      ''
    );
    onCompleted?.(ev.accuracyScore, ev.passed);

    if (ev.passed) {
      labAudio.playSuccessFanfare();
      try {
        confetti({
          particleCount: 55,
          spread: 68,
          origin: { y: 0.6 },
        });
      } catch {
        // Ignore headless restrictions
      }
    } else {
      labAudio.playFailureTone();
    }
  };

  // ================= LOCALIZED LABELS & RESULT DIAGNOSTICS =================
  const goalText =
    state.indicatorDrops < TITRATION_MIN_INDICATOR_DROPS
      ? t('titration.goalAddIndicator')
      : nearEquivalence
        ? t('titration.goalNearEq')
        : state.direction === 'acid-in-flask'
          ? t('titration.goalTitrateAcid')
          : t('titration.goalTitrateBase');

  const activeColorLabel = t(
    `titration.color_${appearance.colorStateId}` as TranslationKey
  );

  const activeIndicatorName =
    state.flaskIndicator === 'phenolphthalein'
      ? t('titration.indPhthName')
      : state.flaskIndicator === 'bromothymol_blue'
        ? t('titration.indBtbName')
        : state.flaskIndicator === 'methyl_orange'
          ? t('titration.indMoName')
          : t('titration.noneLabel');

  const expectedColorStateId =
    state.flaskIndicator === 'phenolphthalein'
      ? state.direction === 'acid-in-flask'
        ? 'faint_pink'
        : 'colorless'
      : state.flaskIndicator === 'bromothymol_blue'
        ? 'emerald_green'
        : state.flaskIndicator === 'methyl_orange'
          ? 'orange_peach'
          : null;

  const resultRows: StudioComparisonRow[] = [
    {
      id: 'eqVol',
      parameter: t('titration.rowEqVolume'),
      target: `${state.equivalenceVolumeMl.toFixed(2)} mL`,
      yours: `${state.volumeDispensedMl.toFixed(2)} mL`,
      inSpec: evaluation.volumeInSpec,
    },
    {
      id: 'finalPh',
      parameter: t('titration.rowFinalPh'),
      target: `pH ${evaluation.equivalencePh.toFixed(2)} (3.4–10.6)`,
      yours: `pH ${evaluation.finalPh.toFixed(2)}`,
      inSpec: Math.abs(evaluation.finalPh - evaluation.equivalencePh) <= 3.6,
    },
    {
      id: 'colorState',
      parameter: t('titration.rowColorState'),
      target:
        expectedColorStateId !== null
          ? t(`titration.color_${expectedColorStateId}` as TranslationKey)
          : t('titration.targetIndicatorRequired'),
      yours: activeColorLabel,
      inSpec:
        expectedColorStateId !== null &&
        evaluation.colorStateId === expectedColorStateId,
      monoValues: false,
    },
    {
      id: 'molarity',
      parameter: t('titration.rowCalcMolarity'),
      target: `${evaluation.trueMolarity.toFixed(4)} M`,
      yours: `${evaluation.calculatedMolarity.toFixed(4)} M`,
      inSpec: evaluation.molarityInSpec,
    },
    {
      id: 'indicator',
      parameter: t('titration.rowIndicator'),
      target: t('titration.targetDrops'),
      yours: `${activeIndicatorName} (${state.indicatorDrops})`,
      inSpec:
        evaluation.hasIndicator &&
        state.indicatorDrops >= TITRATION_MIN_INDICATOR_DROPS,
      monoValues: false,
    },
  ];

  const resultDiagnoses: StudioDiagnosisItem[] = useMemo(() => {
    const vars = {
      vol: state.volumeDispensedMl.toFixed(2),
      target: state.equivalenceVolumeMl.toFixed(2),
      err: evaluation.absVolumeErrorMl.toFixed(2),
      ph: evaluation.finalPh.toFixed(2),
      molarity: evaluation.calculatedMolarity.toFixed(4),
      trueM: evaluation.trueMolarity.toFixed(4),
    };

    if (evaluation.outcomeCode === 'no_indicator') {
      return [
        {
          id: 'no_indicator',
          severity: 'error',
          title: t('titration.diagNoIndicatorTitle'),
          body: t('titration.diagNoIndicatorBody'),
        },
      ];
    }
    if (evaluation.outcomeCode === 'no_titrant') {
      return [
        {
          id: 'no_titrant',
          severity: 'warning',
          title: t('titration.diagNoTitrantTitle'),
          body: t('titration.diagNoTitrantBody'),
        },
      ];
    }
    if (evaluation.outcomeCode === 'exact_endpoint') {
      return [
        {
          id: 'exact',
          severity: 'success',
          title: t('titration.diagExactTitle'),
          body: t('titration.diagExactBody', vars),
        },
      ];
    }
    if (evaluation.outcomeCode === 'under_titrated') {
      return [
        {
          id: 'under',
          severity: 'warning',
          title:
            state.direction === 'acid-in-flask'
              ? t('titration.diagUnderAcidTitle')
              : t('titration.diagUnderBaseTitle'),
          body:
            state.direction === 'acid-in-flask'
              ? t('titration.diagUnderAcidBody', vars)
              : t('titration.diagUnderBaseBody', vars),
        },
      ];
    }
    return [
      {
        id: 'over',
        severity: 'error',
        title:
          state.direction === 'acid-in-flask'
            ? t('titration.diagOverAcidTitle')
            : t('titration.diagOverBaseTitle'),
        body:
          state.direction === 'acid-in-flask'
            ? t('titration.diagOverAcidBody', vars)
            : t('titration.diagOverBaseBody', vars),
      },
    ];
  }, [evaluation, state, t]);

  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    const isAr = lang === 'ar';
    if (showResult || labPadOpen) return null;

    if (state.indicatorDrops < TITRATION_MIN_INDICATOR_DROPS) {
      return {
        stepKey: 'titration-indicator',
        fromSelector: '[data-testid="titration-bottle-phenolphthalein"]',
        toSelector: '[data-testid="titration-flask-target"]',
        actionType: 'drag',
        label: isAr ? 'أضف الكاشف' : 'Add indicator',
      };
    }
    if (state.volumeDispensedMl < 0.05) {
      return {
        stepKey: 'titration-open-stopcock',
        fromSelector: '[data-testid="titration-stopcock-handle"]',
        toSelector: '[data-testid="titration-flask-target"]',
        actionType: 'drag',
        label: isAr ? 'افتح الصنبور' : 'Open stopcock',
      };
    }
    if (nearEquivalence && state.manualSwirlCount < 1) {
      return {
        stepKey: 'titration-swirl',
        fromSelector: '[data-testid="titration-flask-target"]',
        actionType: 'tap',
        label: isAr ? 'حرّك الدورق' : 'Swirl flask',
      };
    }
    if (Math.abs(state.volumeDispensedMl - state.equivalenceVolumeMl) <= 0.35) {
      return {
        stepKey: 'titration-record',
        fromSelector: '[data-testid="titration-record-btn"]',
        actionType: 'tap',
        label: isAr ? 'سجّل النقطة' : 'Record endpoint',
      };
    }
    return {
      stepKey: 'titration-drip',
      fromSelector: '[data-testid="titration-stopcock-handle"]',
      toSelector: '[data-testid="titration-flask-target"]',
      actionType: 'drag',
      label: isAr ? 'قطّر ببطء' : 'Add dropwise',
    };
  }, [labPadOpen, lang, nearEquivalence, showResult, state]);

  return (
    <div
      dir={dir}
      data-testid="titration-workbench"
      className="h-dvh w-screen overflow-hidden flex flex-col select-none touch-none studio-backdrop text-slate-900"
    >
      {/* UNIFIED SINGLE-HERO STUDIO TOP BAR */}
      <StudioTopBar
        backLabel={
          launchedFromInstruments
            ? t('titration.backToInstruments')
            : t('titration.backToLabs')
        }
        onBack={triggerUnifiedBack}
        onReset={handleReset}
        goalText={goalText}
        goalIcon={
          <FlaskConical
            className="w-3.5 h-3.5 text-sky-400 shrink-0"
            aria-hidden="true"
          />
        }
        muted={muted}
        onToggleMute={onToggleMute}
        backTestId="titration-back-btn"
        resetTestId="titration-reset-btn"
        goalTestId="titration-goal-pill"
        muteTestId="titration-mute-btn"
        langTestId="titration-lang-toggle"
        extraRightSlot={
          <button
            type="button"
            data-testid="titration-labpad-btn"
            data-tour="labpad-trigger"
            onClick={() => {
              labAudio.playClick();
              window.history.pushState(
                createHistoryState(2, 'titration_overlay', { overlay: 'labpad' }),
                ''
              );
              setLabPadOpen(true);
            }}
            aria-label={t('hud.labPadToggleAria')}
            className="h-9 px-2.5 rounded-xl bg-sky-50 border border-sky-200 hover:bg-sky-100 text-sky-800 font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Tablet className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">LabPad</span>
          </button>
        }
      />

      {/* DUAL-DIRECTION MODE SWITCHER STRIP */}
      <div className="shrink-0 px-3 pt-1 flex items-center justify-center">
        <div
          role="group"
          data-tour="titration-mode-bar"
          aria-label={t('titration.modeAria')}
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/95 border border-slate-200 shadow-xs"
        >
          <button
            type="button"
            data-testid="titration-mode-acid"
            onClick={() => handleSwitchDirection('acid-in-flask')}
            className={`h-7 sm:h-8 px-2.5 sm:px-3.5 rounded-lg text-[10.5px] sm:text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
              state.direction === 'acid-in-flask'
                ? 'bg-sky-500 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t('titration.modeAcidInFlask')}
          </button>
          <button
            type="button"
            data-testid="titration-mode-base"
            onClick={() => handleSwitchDirection('base-in-flask')}
            className={`h-7 sm:h-8 px-2.5 sm:px-3.5 rounded-lg text-[10.5px] sm:text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
              state.direction === 'base-in-flask'
                ? 'bg-sky-500 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t('titration.modeBaseInFlask')}
          </button>
        </div>
      </div>

      {/* FULL-CANVAS TACTILE SVG BENCH (ZERO PROCEDURAL ACTION BUTTONS) */}
      <main className="flex-1 min-h-0 w-full max-w-5xl mx-auto px-2 sm:px-5 py-1 flex items-center justify-center overflow-hidden">
        <TitrationBenchSvg
          state={state}
          appearance={appearance}
          stopcockAngleDeg={stopcockAngleDeg}
          flowMode={flowMode}
          fallingDropKey={fallingDropKey}
          indicatorDropAnim={indicatorDropAnim}
          nearEquivalence={nearEquivalence}
          onStopcockAngleChange={handleStopcockAngleChange}
          onStopcockSingleDrop={handleSingleDrop}
          onAddIndicatorDrop={handleAddIndicatorDrop}
          onSwirlFlask={handleSwirlFlask}
        />
      </main>

      {/* SLEEK BOTTOM VERDICT BAR (EXPLICIT COLOR SWATCH + FINAL SCIENTIFIC VERDICT CTA ONLY) */}
      <footer className="shrink-0 px-3 sm:px-6 py-2 bg-white/95 border-t border-slate-200">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          {/* Explicit Solution Color Swatch + Text Readout (Never Hue-Only) */}
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[11px] sm:text-xs font-bold text-slate-500 hidden sm:inline">
              {t('titration.colorStateLabel')}
            </span>
            <span
              data-testid="titration-color-state"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-slate-800 truncate"
            >
              <span
                className="w-4 h-4 rounded-full border border-slate-300 shrink-0"
                style={{ backgroundColor: appearance.bulkFillRgba }}
                aria-hidden="true"
              />
              <span className="truncate">{activeColorLabel}</span>
            </span>
          </div>

          {/* Single Scientific Verdict Button (Record Equivalence Point) */}
          <button
            type="button"
            data-testid="titration-record-btn"
            onClick={handleRecordEndpoint}
            className="tactile-btn h-10 sm:h-11 px-4 sm:px-6 rounded-xl bg-emerald-500 hover:bg-emerald-600 border-emerald-600 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer touch-none shrink-0"
          >
            <ClipboardCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t('titration.recordEndpointBtn')}</span>
          </button>
        </div>
      </footer>

      <TitrationLabPadModal
        open={labPadOpen}
        activeTab={labPadTab}
        onChangeTab={setLabPadTab}
        onClose={() => setLabPadOpen(false)}
        state={state}
        evaluation={evaluation}
      />

      {/* STANDARDIZED BLURRED RESULT OVERLAY WITH LIVE pH TITRATION CURVE */}
      <StudioResultModal
        open={showResult}
        labId="acid-base-titration"
        testId="titration-result-modal"
        passed={evaluation.passed}
        title={
          evaluation.passed
            ? t('titration.resultTitlePass')
            : t('titration.resultTitleFail')
        }
        subtitle={
          evaluation.passed
            ? t('titration.resultSubtitlePass')
            : t('titration.resultSubtitleFail')
        }
        accuracyScore={evaluation.accuracyScore}
        xpBadge={evaluation.passed ? '+420 XP' : undefined}
        wideLayout
        visualSlot={
          <TitrationCurveSvg
            evaluation={evaluation}
            equivalenceVolumeMl={state.equivalenceVolumeMl}
            userVolumeMl={state.volumeDispensedMl}
            indicator={state.flaskIndicator}
          />
        }
        rows={resultRows}
        diagnoses={resultDiagnoses}
        onClose={() => setShowResult(false)}
        onRetry={handleReset}
        onBack={triggerUnifiedBack}
        retryLabel={t('studio.retryBtn')}
        backLabel={
          launchedFromInstruments
            ? t('titration.backToInstruments')
            : t('titration.backToLabs')
        }
      />

      {/* Training-Only Universal Ghost-Hand Guidance Overlay */}
      <DomGhostDragCue
        active={!isExamMode && Boolean(ghostCue)}
        stepKey={ghostCue?.stepKey}
        fromSelector={ghostCue?.fromSelector}
        toSelector={ghostCue?.toSelector}
        actionType={ghostCue?.actionType ?? 'tap'}
        label={ghostCue?.label}
        labelDir={lang === 'ar' ? 'rtl' : 'ltr'}
        forceShowTrigger={triggerCount}
        idleDelayMs={6000}
        testId="titration-ghost-cue"
      />
    </div>
  );
}

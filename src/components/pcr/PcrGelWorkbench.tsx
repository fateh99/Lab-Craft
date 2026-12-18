import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { CheckCircle2, Dna, Flame, Pipette, Zap } from 'lucide-react';
import {
  ElectrodeColor,
  GelSourceId,
  GelWellId,
  PCR_TARGET_ANNEALING_C,
  PCR_TARGET_DENATURATION_C,
  PCR_TARGET_EXTENSION_C,
  PCR_TOTAL_CYCLES,
  PcrGelSceneId,
  PcrGelState,
  PcrReagentId,
  PcrTubeId,
  TankTerminalId,
  adjustThermalStageTemp,
  aspiratePcrReagent,
  attachFreshTip,
  connectElectrodeWire,
  createInitialPcrGelState,
  dispenseGelWell,
  dispenseIntoPcrTube,
  ejectPipetteTip,
  evaluatePcrGelRun,
  isPcrPrepComplete,
  loadGelSourceIntoPipette,
  placeTubesInThermalBlock,
  resolvePcrGelBackAction,
  toggleThermalLid,
} from '../../engine/pcrGelEngine';
import {
  createHistoryState,
  isLabCraftHistoryState,
} from '../../engine/navHistoryEngine';
import { useI18n } from '../../i18n/I18nContext';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';
import { labAudio } from '../../utils/audio';
import { StudioTopBar } from '../studio/StudioTopBar';
import { StudioLabPadFab } from '../studio/StudioLabPadFab';
import {
  StudioComparisonRow,
  StudioDiagnosisItem,
  StudioResultModal,
} from '../studio/StudioResultModal';
import { PcrPrepScene } from './PcrPrepScene';
import { PcrCyclerScene } from './PcrCyclerScene';
import { PcrGelScene, UvGelSnapshotSvg } from './PcrGelScene';
import { PcrLabPadModal, PcrLabPadTab } from './PcrLabPadModal';

interface PcrGelWorkbenchProps {
  muted: boolean;
  launchedFromInstruments?: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted?: (score: number, passed: boolean) => void;
}

export function PcrGelWorkbench({
  muted,
  launchedFromInstruments = false,
  onToggleMute,
  onExit,
  onCompleted,
}: PcrGelWorkbenchProps) {
  const { t, dir } = useI18n();
  const diagnostics = useLabDiagnosticsOptional();
  const { logMistakeByCode, markStepDone } = useLabToastAndDiagnostics();
  const resolvedLabId =
    diagnostics?.labId ??
    (launchedFromInstruments
      ? 'instrument-pcr-cycler'
      : 'pcr-gel-electrophoresis');

  const [state, setState] = useState<PcrGelState>(() =>
    createInitialPcrGelState()
  );
  const [activeScene, setActiveScene] = useState<PcrGelSceneId>('prep');
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [labPadTab, setLabPadTab] = useState<PcrLabPadTab>('mission');
  const [showResult, setShowResult] = useState(false);
  const [liveBlockTempC, setLiveBlockTempC] = useState(25.0);
  const [cyclePhaseProgress, setCyclePhaseProgress] = useState(0);

  const activeSceneRef = useRef(activeScene);
  const labPadOpenRef = useRef(labPadOpen);
  const showResultRef = useRef(showResult);
  const onExitRef = useRef(onExit);
  const cyclerTimerRef = useRef<number | null>(null);
  const gelTimerRef = useRef<number | null>(null);

  activeSceneRef.current = activeScene;
  labPadOpenRef.current = labPadOpen;
  showResultRef.current = showResult;
  onExitRef.current = onExit;

  const evaluation = useMemo(() => evaluatePcrGelRun(state), [state]);

  const stopTimers = useCallback(() => {
    if (cyclerTimerRef.current !== null) {
      window.clearInterval(cyclerTimerRef.current);
      cyclerTimerRef.current = null;
    }
    if (gelTimerRef.current !== null) {
      window.clearInterval(gelTimerRef.current);
      gelTimerRef.current = null;
    }
  }, []);

  // ================= HISTORY API MULTI-LEVEL BACK STACK =================
  useEffect(() => {
    const cur = window.history.state;
    if (!isLabCraftHistoryState(cur)) {
      window.history.replaceState(createHistoryState(0, 'dashboard'), '');
      window.history.pushState(createHistoryState(1, 'pcr_gel_scene'), '');
    } else if (cur.depth === 0) {
      window.history.pushState(createHistoryState(1, 'pcr_gel_scene'), '');
    }

    const handlePopState = () => {
      const action = resolvePcrGelBackAction({
        showResult: showResultRef.current,
        labPadOpen: labPadOpenRef.current,
        activeScene: activeSceneRef.current,
      });

      if (action.type === 'close_result') {
        setShowResult(false);
        return;
      }
      if (action.type === 'close_labpad') {
        setLabPadOpen(false);
        return;
      }
      if (action.type === 'prev_scene') {
        setActiveScene(action.target);
        return;
      }
      stopTimers();
      onExitRef.current();
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      stopTimers();
    };
  }, [stopTimers]);

  const navigateToScene = useCallback((target: PcrGelSceneId) => {
    setActiveScene((prev) => {
      if (prev === target) return prev;
      window.history.pushState(
        createHistoryState(target === 'prep' ? 1 : target === 'cycler' ? 2 : 3, 'pcr_gel_scene'),
        ''
      );
      return target;
    });
  }, []);

  const triggerUnifiedBack = useCallback(() => {
    const action = resolvePcrGelBackAction({
      showResult: showResultRef.current,
      labPadOpen: labPadOpenRef.current,
      activeScene: activeSceneRef.current,
    });
    if (action.type === 'close_result') {
      setShowResult(false);
      return;
    }
    if (action.type === 'close_labpad') {
      setLabPadOpen(false);
      return;
    }
    if (action.type === 'prev_scene') {
      setActiveScene(action.target);
      return;
    }
    stopTimers();
    const cur = window.history.state;
    if (isLabCraftHistoryState(cur) && cur.depth > 0) {
      window.history.replaceState(createHistoryState(0, 'dashboard'), '');
    }
    onExitRef.current();
  }, [stopTimers]);

  // ================= SCENE 2: 30-CYCLE THERMAL TIME-LAPSE =================
  const handleStartCycles = useCallback(() => {
    stopTimers();
    setState((prev) => ({
      ...prev,
      cyclerStatus: 'running',
      currentCycle: 1,
    }));

    const startMs = performance.now();
    const totalDurationMs = 3000;

    cyclerTimerRef.current = window.setInterval(() => {
      const elapsed = performance.now() - startMs;
      const tNorm = Math.min(1, elapsed / totalDurationMs);
      const exactCycle = Math.min(
        PCR_TOTAL_CYCLES,
        Math.max(1, Math.ceil(tNorm * PCR_TOTAL_CYCLES))
      );
      const phase = (elapsed % 300) / 300;
      setCyclePhaseProgress(phase);

      setState((prev) => {
        const temp =
          phase < 0.33
            ? prev.denaturationC
            : phase < 0.66
              ? prev.annealingC
              : prev.extensionC;
        setLiveBlockTempC(temp);

        if (tNorm >= 1) {
          stopTimers();
          labAudio.playThermalBeep();
          setLiveBlockTempC(4.0);
          return {
            ...prev,
            cyclerStatus: 'complete',
            currentCycle: PCR_TOTAL_CYCLES,
          };
        }

        if (exactCycle !== prev.currentCycle && exactCycle % 10 === 0) {
          labAudio.playThermalBeep();
        }
        return { ...prev, currentCycle: exactCycle };
      });
    }, 60);
  }, [stopTimers]);

  // ================= SCENE 3: 100V GEL MIGRATION TIME-LAPSE =================
  const handleRunVoltage = useCallback(() => {
    stopTimers();
    setState((prev) => ({
      ...prev,
      voltageOn: true,
      migrationProgress: 4,
    }));

    const startMs = performance.now();
    const totalDurationMs = 2200;

    gelTimerRef.current = window.setInterval(() => {
      const tNorm = Math.min(1, (performance.now() - startMs) / totalDurationMs);
      const pct = Math.round(tNorm * 100);
      setState((prev) => {
        if (tNorm >= 1) {
          stopTimers();
          labAudio.playThermalBeep();
          return { ...prev, voltageOn: false, migrationProgress: 100 };
        }
        return { ...prev, migrationProgress: Math.max(4, pct) };
      });
    }, 60);
  }, [stopTimers]);

  // ================= RESULT OVERLAY & RESET =================
  const handleOpenResult = useCallback(() => {
    if (evaluation.crossContaminated) {
      logMistakeByCode?.('reused-contaminated-tip');
    }
    if (
      evaluation.polarity !== 'correct' ||
      !evaluation.annealingInSpec ||
      !evaluation.denaturationInSpec ||
      !evaluation.extensionInSpec
    ) {
      logMistakeByCode?.('wrong-pcr-polarity-or-temp');
    }
    setShowResult(true);
    window.history.pushState(
      createHistoryState(4, 'pcr_gel_overlay', { overlay: 'result' }),
      ''
    );
    onCompleted?.(evaluation.accuracyScore, evaluation.passed);

    if (evaluation.passed) {
      labAudio.playSuccessFanfare();
      try {
        confetti({
          particleCount: 55,
          spread: 68,
          origin: { y: 0.62 },
        });
      } catch {
        // Ignore headless canvas restrictions
      }
    } else {
      labAudio.playFailureTone();
    }
  }, [evaluation, logMistakeByCode, onCompleted]);

  const handleReset = useCallback(() => {
    stopTimers();
    diagnostics?.resetDiagnostics();
    setState(createInitialPcrGelState());
    setActiveScene('prep');
    setShowResult(false);
    setLabPadOpen(false);
    setLiveBlockTempC(25.0);
    setCyclePhaseProgress(0);
  }, [stopTimers, diagnostics]);

  useEffect(() => {
    if (resolvedLabId === 'instrument-pcr-cycler') {
      if (isPcrPrepComplete(state)) markStepDone?.('prep-reaction');
      if (state.cyclerStatus === 'complete') {
        markStepDone?.('configure-thermal-profile');
      }
      if (state.migrationProgress >= 100 && state.uvMode) {
        markStepDone?.('verify-electrophoresis');
      }
    } else {
      if (isPcrPrepComplete(state)) markStepDone?.('prep-tubes-ice');
      if (state.cyclerStatus === 'complete') markStepDone?.('program-cycler');
      if (state.migrationProgress >= 100) markStepDone?.('load-and-wire-gel');
      if (state.migrationProgress >= 100 && state.uvMode) {
        markStepDone?.('uv-band-verdict');
      }
    }
  }, [resolvedLabId, state, markStepDone]);

  const goalText =
    activeScene === 'prep'
      ? t('pcrGel.goalPrep')
      : activeScene === 'cycler'
        ? t('pcrGel.goalCycler')
        : t('pcrGel.goalGel');

  const isUvDark = activeScene === 'gel' && state.uvMode && state.migrationProgress >= 100;

  // Build Target vs. Yours comparison table rows
  const uvResultSummary = (() => {
    if (evaluation.primaryFault === 'reversed_electrodes') {
      return t('pcrGel.statusBandsEmpty');
    }
    if (evaluation.primaryFault === 'cross_contamination') {
      return t('pcrGel.statusBandsContam');
    }
    if (evaluation.primaryFault === 'annealing_too_low') {
      return t('pcrGel.statusBandsNonspecific');
    }
    if (evaluation.primaryFault === 'annealing_too_high') {
      return t('pcrGel.statusBandsNoAmp');
    }
    return t('pcrGel.statusBandsPerfect');
  })();

  const resultRows: StudioComparisonRow[] = [
    {
      id: 'tips',
      parameter: t('pcrGel.rowTipHygiene'),
      target: t('pcrGel.statusCleanTips'),
      yours: evaluation.crossContaminated
        ? t('pcrGel.statusContaminated')
        : t('pcrGel.statusCleanTips'),
      inSpec: !evaluation.crossContaminated,
      monoValues: false,
    },
    {
      id: 'denaturation',
      parameter: t('pcrGel.rowDenaturation'),
      target: `${PCR_TARGET_DENATURATION_C} °C`,
      yours: `${state.denaturationC} °C`,
      inSpec: evaluation.denaturationInSpec,
    },
    {
      id: 'annealing',
      parameter: t('pcrGel.rowAnnealing'),
      target: `${PCR_TARGET_ANNEALING_C} °C`,
      yours: `${state.annealingC} °C`,
      inSpec: evaluation.annealingInSpec,
    },
    {
      id: 'extension',
      parameter: t('pcrGel.rowExtension'),
      target: `${PCR_TARGET_EXTENSION_C} °C`,
      yours: `${state.extensionC} °C`,
      inSpec: evaluation.extensionInSpec,
    },
    {
      id: 'electrodes',
      parameter: t('pcrGel.rowElectrodes'),
      target: t('pcrGel.statusPolarityOk'),
      yours:
        evaluation.polarity === 'correct'
          ? t('pcrGel.statusPolarityOk')
          : evaluation.polarity === 'reversed'
            ? t('pcrGel.statusPolarityRev')
            : t('pcrGel.statusPolarityOff'),
      inSpec: evaluation.polarity === 'correct',
      monoValues: false,
    },
    {
      id: 'uv',
      parameter: t('pcrGel.rowUvBands'),
      target: t('pcrGel.statusBandsPerfect'),
      yours: uvResultSummary,
      inSpec: evaluation.passed,
      monoValues: false,
    },
  ];

  const resultDiagnoses: StudioDiagnosisItem[] = useMemo(() => {
    if (evaluation.passed) {
      return [
        {
          id: 'perfect',
          severity: 'success',
          title: t('pcrGel.diagPerfectTitle'),
          body: t('pcrGel.diagPerfectBody'),
        },
      ];
    }

    const items: StudioDiagnosisItem[] = [];
    if (evaluation.faults.includes('cross_contamination')) {
      items.push({
        id: 'cross_contamination',
        severity: 'error',
        title: t('pcrGel.diagContamTitle'),
        body: t('pcrGel.diagContamBody'),
      });
    }
    if (evaluation.faults.includes('reversed_electrodes')) {
      items.push({
        id: 'reversed_electrodes',
        severity: 'error',
        title: t('pcrGel.diagReversedTitle'),
        body: t('pcrGel.diagReversedBody'),
      });
    }
    if (evaluation.faults.includes('annealing_too_low')) {
      items.push({
        id: 'annealing_too_low',
        severity: 'error',
        title: t('pcrGel.diagAnnealingLowTitle'),
        body: t('pcrGel.diagAnnealingLowBody'),
      });
    }
    if (evaluation.faults.includes('annealing_too_high')) {
      items.push({
        id: 'annealing_too_high',
        severity: 'error',
        title: t('pcrGel.diagAnnealingHighTitle'),
        body: t('pcrGel.diagAnnealingHighBody'),
      });
    }
    if (
      evaluation.faults.includes('denaturation_off') ||
      evaluation.faults.includes('extension_off')
    ) {
      items.push({
        id: 'thermal_minor',
        severity: 'warning',
        title: t('pcrGel.diagThermalMinorTitle'),
        body: t('pcrGel.diagThermalMinorBody'),
      });
    }
    return items;
  }, [evaluation, t]);

  const stagesNav: Array<{
    id: PcrGelSceneId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    done: boolean;
  }> = [
    {
      id: 'prep',
      label: t('pcrGel.stagePrep'),
      icon: Pipette,
      done: isPcrPrepComplete(state),
    },
    {
      id: 'cycler',
      label: t('pcrGel.stageCycler'),
      icon: Flame,
      done: state.cyclerStatus === 'complete',
    },
    {
      id: 'gel',
      label: t('pcrGel.stageGel'),
      icon: Zap,
      done: state.migrationProgress >= 100 && state.uvMode,
    },
  ];

  return (
    <div
      dir={dir}
      data-testid="pcr-gel-workbench"
      className={`h-dvh w-screen overflow-hidden flex flex-col select-none touch-none ${
        isUvDark
          ? 'bg-[#090D16] text-slate-100'
          : 'studio-backdrop text-slate-900'
      }`}
    >
      {/* UNIFIED SINGLE-HERO STUDIO TOP BAR */}
      <StudioTopBar
        backLabel={
          launchedFromInstruments
            ? t('pcrGel.backToInstruments')
            : t('pcrGel.backToLabs')
        }
        onBack={triggerUnifiedBack}
        onReset={handleReset}
        goalText={goalText}
        goalIcon={
          <Dna className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
        }
        muted={muted}
        onToggleMute={onToggleMute}
        backTestId="pcr-back-btn"
        resetTestId="pcr-reset-btn"
        goalTestId="pcr-goal-pill"
        muteTestId="pcr-mute-btn"
        langTestId="pcr-lang-toggle"
      />

      {/* ACTIVE SCENE STAGE (100% ZERO-SCROLL SINGLE HERO) */}
      <main data-tour="pcr-hero-stage" className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <AnimatePresence mode="wait">
          {activeScene === 'prep' && (
            <motion.div
              key="prep"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.16 }}
              className="flex-1 min-h-0 flex flex-col"
            >
              <PcrPrepScene
                state={state}
                onAttachTip={() => setState((prev) => attachFreshTip(prev))}
                onEjectTip={() => setState((prev) => ejectPipetteTip(prev))}
                onAspirate={(reagent: PcrReagentId) =>
                  setState((prev) => aspiratePcrReagent(prev, reagent))
                }
                onDispense={(tube: PcrTubeId) =>
                  setState((prev) => dispenseIntoPcrTube(prev, tube))
                }
                onProceedToCycler={() => navigateToScene('cycler')}
              />
            </motion.div>
          )}

          {activeScene === 'cycler' && (
            <motion.div
              key="cycler"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.16 }}
              className="flex-1 min-h-0 flex flex-col"
            >
              <PcrCyclerScene
                state={state}
                liveBlockTempC={liveBlockTempC}
                cyclePhaseProgress={cyclePhaseProgress}
                onPlaceTubes={() =>
                  setState((prev) => placeTubesInThermalBlock(prev))
                }
                onToggleLid={() => setState((prev) => toggleThermalLid(prev))}
                onAdjustTemp={(stage, delta) =>
                  setState((prev) => adjustThermalStageTemp(prev, stage, delta))
                }
                onStartCycles={handleStartCycles}
                onProceedToGel={() => navigateToScene('gel')}
              />
            </motion.div>
          )}

          {activeScene === 'gel' && (
            <motion.div
              key="gel"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.16 }}
              className="flex-1 min-h-0 flex flex-col"
            >
              <PcrGelScene
                state={state}
                evaluation={evaluation}
                onSelectSource={(src: GelSourceId) =>
                  setState((prev) => loadGelSourceIntoPipette(prev, src))
                }
                onDispenseWell={(well: GelWellId) =>
                  setState((prev) => dispenseGelWell(prev, well))
                }
                onConnectWire={(wire: ElectrodeColor, terminal: TankTerminalId) =>
                  setState((prev) => connectElectrodeWire(prev, wire, terminal))
                }
                onRunVoltage={handleRunVoltage}
                onToggleUv={() =>
                  setState((prev) => ({ ...prev, uvMode: !prev.uvMode }))
                }
                onOpenResult={handleOpenResult}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* BOTTOM 3-STAGE NAVIGATION BAR (Kept strictly clear of corner LabPad FAB on 390px mobile) */}
      <footer className="shrink-0 ps-2.5 pe-14 sm:px-5 pb-2.5 sm:pb-3.5 pt-1 flex items-center justify-start sm:justify-center z-20">
        <nav
          data-tour="pcr-stage-nav"
          aria-label={t('pcrGel.title')}
          className={`inline-flex items-center gap-0.5 sm:gap-1.5 p-1 rounded-2xl border shadow-sm max-w-full overflow-hidden ${
            isUvDark
              ? 'bg-slate-900/95 border-slate-700'
              : 'bg-white/92 border-slate-200'
          }`}
        >
          {stagesNav.map(({ id, label, icon: Icon, done }) => {
            const active = activeScene === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`pcr-nav-${id}`}
                onClick={() => {
                  labAudio.playClick();
                  navigateToScene(id);
                }}
                className={`h-8 sm:h-9 px-1.5 sm:px-3.5 rounded-xl text-[9.5px] sm:text-xs font-extrabold inline-flex items-center gap-1 sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap min-w-0 ${
                  active
                    ? 'bg-sky-500 text-white shadow-xs'
                    : isUvDark
                      ? 'text-slate-300 hover:bg-slate-800'
                      : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{label}</span>
                {done && (
                  <CheckCircle2
                    className={`w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 ${
                      active ? 'text-white' : 'text-emerald-500'
                    }`}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>
      </footer>

      {/* CORNER LABPAD TRIGGER & VIRTUAL TABLET */}
      <StudioLabPadFab
        onClick={() => {
          window.history.pushState(
            createHistoryState(4, 'pcr_gel_overlay', { overlay: 'labpad' }),
            ''
          );
          setLabPadOpen(true);
        }}
        testId="pcr-labpad-btn"
      />

      <PcrLabPadModal
        open={labPadOpen}
        labId={resolvedLabId}
        activeTab={labPadTab}
        onChangeTab={setLabPadTab}
        onClose={() => setLabPadOpen(false)}
        state={state}
        evaluation={evaluation}
        onSelectScene={navigateToScene}
      />

      {/* STANDARDIZED BLURRED RESULT OVERLAY WITH UV GEL SNAPSHOT */}
      <StudioResultModal
        open={showResult}
        labId={resolvedLabId}
        testId="pcr-result-modal"
        passed={evaluation.passed}
        title={
          evaluation.passed
            ? t('pcrGel.resultTitlePass')
            : t('pcrGel.resultTitleFail')
        }
        subtitle={
          evaluation.passed
            ? t('pcrGel.resultSubtitlePass')
            : t('pcrGel.resultSubtitleFail')
        }
        accuracyScore={evaluation.accuracyScore}
        xpBadge={evaluation.passed ? '+380 XP' : undefined}
        wideLayout
        visualSlot={
          <UvGelSnapshotSvg
            evaluation={evaluation}
            ladderLabel={t('pcrGel.wellLadder')}
            sampleLabel={t('pcrGel.wellSample')}
            negLabel={t('pcrGel.wellNeg')}
          />
        }
        rows={resultRows}
        diagnoses={resultDiagnoses}
        onClose={() => setShowResult(false)}
        onRetry={handleReset}
        onBack={() => {
          stopTimers();
          onExitRef.current();
        }}
        scoreTestId="pcr-result-score"
        closeTestId="pcr-result-close-btn"
        retryTestId="pcr-result-retry-btn"
        backTestId="pcr-result-back-btn"
      />
    </div>
  );
}

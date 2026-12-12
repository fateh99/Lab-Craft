import React from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  Lock,
  Play,
  Unlock,
} from 'lucide-react';
import {
  PCR_TARGET_ANNEALING_C,
  PCR_TARGET_DENATURATION_C,
  PCR_TARGET_EXTENSION_C,
  PCR_TOTAL_CYCLES,
  PcrGelState,
} from '../../engine/pcrGelEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';

interface PcrCyclerSceneProps {
  state: PcrGelState;
  liveBlockTempC: number;
  cyclePhaseProgress: number; // 0..1 within current cycle for curve indicator
  onPlaceTubes: () => void;
  onToggleLid: () => void;
  onAdjustTemp: (
    stage: 'denaturation' | 'annealing' | 'extension',
    deltaC: number
  ) => void;
  onStartCycles: () => void;
  onProceedToGel: () => void;
}

export function PcrCyclerScene({
  state,
  liveBlockTempC,
  cyclePhaseProgress,
  onPlaceTubes,
  onToggleLid,
  onAdjustTemp,
  onStartCycles,
  onProceedToGel,
}: PcrCyclerSceneProps) {
  const { t, isRtl } = useI18n();
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;

  const isRunning = state.cyclerStatus === 'running';
  const isComplete = state.cyclerStatus === 'complete';
  const canStart = state.tubesInBlock && state.lidClosed && !isRunning;

  // Map 40..100 °C to SVG Y coordinate (56..8) for real-time thermal profile
  const tempToY = (c: number) => {
    const clamped = Math.max(40, Math.min(100, c));
    return Number((56 - ((clamped - 40) / 60) * 46).toFixed(1));
  };

  const yDen = tempToY(state.denaturationC);
  const yAnn = tempToY(state.annealingC);
  const yExt = tempToY(state.extensionC);
  const curvePath = `M 6 52 L 22 ${yDen} L 68 ${yDen} L 92 ${yAnn} L 138 ${yAnn} L 160 ${yExt} L 208 ${yExt} L 228 52`;

  // Approximate cursor position along curve during active thermal cycling
  const cursorX = isRunning ? 22 + cyclePhaseProgress * 186 : 22;
  const cursorY = isRunning
    ? cyclePhaseProgress < 0.33
      ? yDen
      : cyclePhaseProgress < 0.66
        ? yAnn
        : yExt
    : yDen;

  const stages: Array<{
    id: 'denaturation' | 'annealing' | 'extension';
    label: string;
    value: number;
    target: number;
    accentText: string;
  }> = [
    {
      id: 'denaturation',
      label: t('pcrGel.stageDenaturation'),
      value: state.denaturationC,
      target: PCR_TARGET_DENATURATION_C,
      accentText: 'text-rose-400',
    },
    {
      id: 'annealing',
      label: t('pcrGel.stageAnnealing'),
      value: state.annealingC,
      target: PCR_TARGET_ANNEALING_C,
      accentText: 'text-sky-400',
    },
    {
      id: 'extension',
      label: t('pcrGel.stageExtension'),
      value: state.extensionC,
      target: PCR_TARGET_EXTENSION_C,
      accentText: 'text-emerald-400',
    },
  ];

  return (
    <div
      data-testid="pcr-scene-cycler"
      className="flex-1 min-h-0 w-full max-w-4xl mx-auto px-2.5 sm:px-6 py-1.5 sm:py-3 flex flex-col items-center justify-center overflow-hidden"
    >
      {/* SINGLE-HERO BRAND-NEUTRAL 96-WELL THERMAL CYCLER CHASSIS */}
      <div
        data-testid="pcr-cycler-chassis"
        className="w-full max-w-2xl rounded-3xl bg-gradient-to-b from-white via-slate-50 to-slate-200/90 border-2 border-slate-300/90 shadow-[0_24px_48px_-16px_rgba(15,23,42,0.28)] p-3 sm:p-5 flex flex-col gap-2.5 sm:gap-3.5"
      >
        {/* Chassis Header Strip */}
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="text-[11px] sm:text-xs font-extrabold text-slate-700 truncate">
            {t('pcrGel.cyclerChassisLabel')}
          </span>
          <span
            dir="ltr"
            className="font-lab-mono text-[10px] sm:text-[11px] font-extrabold text-sky-700 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-lg shrink-0"
          >
            96-WELL · PELTIER
          </span>
        </div>

        {/* UPPER HARDWARE BAY: HEATED LID + 96-WELL THERMAL BLOCK */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
          {/* Interactive 96-Well Aluminum Block */}
          <button
            type="button"
            data-testid="pcr-cycler-block"
            onClick={() => {
              if (!state.tubesInBlock) {
                labAudio.playPipetteSnap();
                onPlaceTubes();
              }
            }}
            disabled={state.tubesInBlock}
            className={`rounded-2xl border-2 p-2.5 sm:p-3 flex flex-col items-center gap-2 transition-all touch-none ${
              state.tubesInBlock
                ? 'bg-slate-800 border-slate-700 text-white cursor-default'
                : 'bg-slate-100 border-sky-400 hover:bg-sky-50/70 text-slate-900 shadow-sm ring-2 ring-sky-200/70 cursor-pointer'
            }`}
          >
            {/* 96-Well Aluminum Matrix */}
            <div
              className="w-full rounded-xl bg-gradient-to-b from-slate-300 to-slate-400 p-2 border border-slate-500/40 shadow-inner"
              aria-hidden="true"
            >
              <div className="grid grid-cols-8 gap-1">
                {Array.from({ length: 24 }).map((_, idx) => {
                  const isSampleWell = state.tubesInBlock && idx === 10;
                  const isNegWell = state.tubesInBlock && idx === 11;
                  return (
                    <span
                      key={idx}
                      className={`h-2.5 sm:h-3 rounded-full mx-auto w-2.5 sm:w-3 transition-transform ${
                        isSampleWell
                          ? 'bg-sky-500 ring-2 ring-white scale-110'
                          : isNegWell
                            ? 'bg-violet-500 ring-2 ring-white scale-110'
                            : 'bg-slate-700/80'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            <div className="text-[11px] sm:text-xs font-extrabold flex items-center gap-1.5">
              {state.tubesInBlock ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{t('pcrGel.blockLoadedBadge')}</span>
                </>
              ) : (
                <span>{t('pcrGel.blockEmptyHint')}</span>
              )}
            </div>
          </button>

          {/* Interactive Heated Lid (105 °C) */}
          <button
            type="button"
            data-testid="pcr-cycler-lid"
            onClick={() => {
              if (!state.tubesInBlock || isRunning) return;
              labAudio.playClick();
              onToggleLid();
            }}
            disabled={!state.tubesInBlock || isRunning}
            className={`rounded-2xl border-2 p-2.5 sm:p-3 flex flex-col items-center justify-between gap-2 transition-all touch-none ${
              state.lidClosed
                ? 'bg-slate-900 border-emerald-500/70 text-white cursor-pointer'
                : state.tubesInBlock
                  ? 'bg-amber-50 border-amber-400 hover:bg-amber-100/70 text-amber-950 shadow-sm ring-2 ring-amber-200/80 cursor-pointer'
                  : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            <motion.div
              animate={{ rotateX: state.lidClosed ? 0 : -28 }}
              transition={{ type: 'spring', stiffness: 300, damping: 24 }}
              className={`w-full h-11 sm:h-12 rounded-xl border flex items-center justify-center gap-2 ${
                state.lidClosed
                  ? 'bg-gradient-to-b from-slate-700 to-slate-800 border-slate-600'
                  : 'bg-white border-amber-300'
              }`}
              aria-hidden="true"
            >
              {state.lidClosed ? (
                <Lock className="w-4 h-4 text-emerald-400" />
              ) : (
                <Unlock className="w-4 h-4 text-amber-600" />
              )}
              <Flame
                className={`w-4 h-4 ${
                  state.lidClosed ? 'text-rose-400' : 'text-slate-400'
                }`}
              />
              <span
                dir="ltr"
                className={`font-lab-mono text-xs font-extrabold ${
                  state.lidClosed ? 'text-slate-100' : 'text-slate-600'
                }`}
              >
                LID 105 °C
              </span>
            </motion.div>

            <div className="text-[11px] sm:text-xs font-extrabold text-center">
              {state.lidClosed
                ? t('pcrGel.lidClosedBadge')
                : t('pcrGel.lidOpenHint')}
            </div>
          </button>
        </div>

        {/* EMBEDDED DARK DIGITAL TOUCHSCREEN CONSOLE */}
        <div className="rounded-2xl bg-slate-950 border border-slate-800 p-3 sm:p-4 text-white shadow-inner space-y-3">
          {/* Live Curve + Telemetry Header */}
          <div className="grid grid-cols-12 gap-2.5 items-center">
            <div className="col-span-7 sm:col-span-8 rounded-xl bg-slate-900/90 border border-slate-800 px-2 py-1.5">
              <svg
                viewBox="0 0 234 62"
                className="w-full h-12 sm:h-14 overflow-visible"
                aria-hidden="true"
              >
                {/* Reference grid lines */}
                <line x1="6" y1="12" x2="228" y2="12" stroke="#1E293B" strokeWidth="1" />
                <line x1="6" y1="32" x2="228" y2="32" stroke="#1E293B" strokeWidth="1" />
                <line x1="6" y1="52" x2="228" y2="52" stroke="#1E293B" strokeWidth="1" />
                {/* Dynamic 3-Stage Sawtooth Thermal Profile */}
                <path
                  d={curvePath}
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Stage Labels on Curve */}
                <text x="45" y={Math.max(9, yDen - 3)} textAnchor="middle" fill="#FB7185" fontSize="8" fontFamily="JetBrains Mono, monospace" fontWeight="700">
                  {state.denaturationC}°
                </text>
                <text x="115" y={Math.max(9, yAnn - 3)} textAnchor="middle" fill="#38BDF8" fontSize="8" fontFamily="JetBrains Mono, monospace" fontWeight="700">
                  {state.annealingC}°
                </text>
                <text x="184" y={Math.max(9, yExt - 3)} textAnchor="middle" fill="#34D399" fontSize="8" fontFamily="JetBrains Mono, monospace" fontWeight="700">
                  {state.extensionC}°
                </text>
                {/* Animated Cycle Cursor */}
                {isRunning && (
                  <circle
                    cx={cursorX}
                    cy={cursorY}
                    r="4.2"
                    fill="#FACC15"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                )}
              </svg>
            </div>

            <div className="col-span-5 sm:col-span-4 rounded-xl bg-slate-900/90 border border-slate-800 p-2 text-center space-y-1">
              <div className="text-[9.5px] font-bold text-slate-400">
                {t('pcrGel.liveTempLabel')}
              </div>
              <div
                dir="ltr"
                data-testid="pcr-live-temp"
                className="font-lab-mono text-base sm:text-xl font-extrabold text-amber-300 tabular-nums leading-none"
              >
                {liveBlockTempC.toFixed(1)} °C
              </div>
              <div
                data-testid="pcr-cycle-readout"
                className="font-lab-mono text-[10px] sm:text-[11px] font-bold text-sky-300 tabular-nums"
              >
                {t('pcrGel.cycleReadout', {
                  current: String(state.currentCycle),
                  total: String(PCR_TOTAL_CYCLES),
                })}
              </div>
            </div>
          </div>

          {/* 3 TACTILE THERMAL STAGE DIALS (▲ / ▼) */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {stages.map((st) => (
              <div
                key={st.id}
                className="rounded-xl bg-slate-900 border border-slate-800 p-2 sm:p-2.5 flex flex-col items-center gap-1"
              >
                <span className="text-[10px] sm:text-[11px] font-extrabold text-slate-200 text-center leading-tight truncate max-w-full">
                  {st.label}
                </span>

                <div className="flex items-center justify-center gap-1 sm:gap-2 w-full my-0.5">
                  <button
                    type="button"
                    data-testid={`pcr-temp-${st.id}-down`}
                    disabled={isRunning}
                    aria-label={`${st.label} -1 °C`}
                    onClick={() => {
                      labAudio.playClick();
                      onAdjustTemp(st.id, -1);
                    }}
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer touch-none shrink-0"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>

                  <span
                    dir="ltr"
                    data-testid={`pcr-temp-${st.id}-val`}
                    className={`font-lab-mono text-sm sm:text-lg font-extrabold tabular-nums min-w-[44px] sm:min-w-[54px] text-center ${st.accentText}`}
                  >
                    {st.value}°C
                  </span>

                  <button
                    type="button"
                    data-testid={`pcr-temp-${st.id}-up`}
                    disabled={isRunning}
                    aria-label={`${st.label} +1 °C`}
                    onClick={() => {
                      labAudio.playClick();
                      onAdjustTemp(st.id, 1);
                    }}
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer touch-none shrink-0"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                </div>

                <span className="font-lab-mono text-[9.5px] font-bold text-slate-400">
                  {t('pcrGel.targetTempTag', { temp: String(st.target) })}
                </span>
              </div>
            ))}
          </div>

          {/* 30-CYCLE PROGRESS BAR & HARDWARE RUN / PROCEED CONTROLS */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-1">
            <div className="flex-1 space-y-1">
              <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-150 ${
                    isComplete ? 'bg-emerald-400' : 'bg-sky-400'
                  }`}
                  style={{
                    width: `${Math.round((state.currentCycle / PCR_TOTAL_CYCLES) * 100)}%`,
                  }}
                />
              </div>
              <div className="text-[10.5px] font-bold text-slate-400">
                {isRunning
                  ? t('pcrGel.runningCyclesLabel')
                  : isComplete
                    ? t('pcrGel.proceedToGelHint')
                    : t('pcrGel.runCyclesSwitch')}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 justify-end">
              <button
                type="button"
                data-testid="pcr-run-cycles-btn"
                disabled={!canStart}
                onClick={() => {
                  labAudio.playThermalBeep();
                  onStartCycles();
                }}
                className={`tactile-btn h-10 px-4 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  canStart
                    ? 'bg-sky-500 hover:bg-sky-600 border-sky-600 text-white'
                    : 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                }`}
              >
                <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {isRunning
                    ? t('pcrGel.runningCyclesLabel')
                    : isComplete
                      ? t('pcrGel.cyclesDoneLabel')
                      : t('pcrGel.runCyclesSwitch')}
                </span>
              </button>

              {isComplete && (
                <button
                  type="button"
                  data-testid="pcr-goto-gel"
                  onClick={() => {
                    labAudio.playClick();
                    onProceedToGel();
                  }}
                  className="tactile-btn h-10 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-600 border-emerald-600 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <span>{t('pcrGel.stageGel')}</span>
                  <ForwardIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Subtle Studio Floor Contact Shadow */}
      <div
        className="w-3/4 max-w-lg h-3.5 -mt-1.5 rounded-full bg-slate-900/15 blur-md pointer-events-none"
        aria-hidden="true"
      />
    </div>
  );
}

import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  FastForward,
  Microscope,
  Thermometer,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CultureMediumId,
  EvaluationResult,
  IncubationParams,
  MissionDefinition,
  MissionMode,
  ScorchMark,
  StreakStroke,
} from '../types/lab';
import { CompendialOrganismSpec } from '../data/compendialOrganisms';
import { getMediumSpec } from '../data/missions';
import { buildMicrobiologyComparison } from '../engine/studioScoring';
import { useI18n } from '../i18n/I18nContext';
import { labAudio } from '../utils/audio';
import { PetriDishCanvas } from './PetriDishCanvas';
import { ColonyMacroInspectModal } from './ColonyMacroInspectModal';
import type { LabMistakeEntry } from '../types/labDiagnostics';
import {
  StudioComparisonRow,
  StudioDiagnosisItem,
  StudioResultModal,
} from './studio/StudioResultModal';

const MicroReactionLottie = lazy(() => import('./science/MicroReactionLottie'));

interface IncubatorOverlayModalProps {
  open: boolean;
  mission: MissionDefinition;
  mode: MissionMode;
  mediumId: CultureMediumId;
  selectedOrganism?: CompendialOrganismSpec;
  strokes: StreakStroke[];
  scorchMarks: ScorchMark[];
  evaluation: EvaluationResult | null;
  hasNextMission: boolean;
  initialInverted?: boolean;
  onEvaluateIncubation: (params: IncubationParams) => void;
  onExamineMicroscope?: () => void;
  onCloseToBench: () => void;
  onRetry: () => void;
  onNextMission: () => void;
  onBackToMap: () => void;
}

export function IncubatorOverlayModal({
  open,
  mission,
  mode,
  mediumId,
  selectedOrganism,
  strokes,
  scorchMarks,
  evaluation,
  hasNextMission,
  initialInverted = true,
  onEvaluateIncubation,
  onExamineMicroscope,
  onCloseToBench,
  onRetry,
  onNextMission,
  onBackToMap,
}: IncubatorOverlayModalProps) {
  const { t, loc } = useI18n();
  const isExam = mode === 'exam';
  const defaultTemp = isExam
    ? 33
    : (selectedOrganism?.incubation.optimalTempC ??
      mission.incubation?.tempC ??
      mission.optimalTempC ??
      33);
  const defaultHours = isExam
    ? 24
    : (selectedOrganism?.incubation.optimalHours ??
      mission.incubation?.hours ??
      mission.optimalHours ??
      24);

  const [temperatureC, setTemperatureC] = useState(defaultTemp);
  const [durationHours, setDurationHours] = useState(defaultHours);
  const [inverted, setInverted] = useState(initialInverted);

  const [isRunning, setIsRunning] = useState(false);
  const [elapsedSimHours, setElapsedSimHours] = useState(0);

  const [zoomed, setZoomed] = useState(false);
  const [showCallouts, setShowCallouts] = useState(true);
  const [guideOpen, setGuideOpen] = useState(false);
  const [macroOpen, setMacroOpen] = useState(false);

  const rafRef = useRef<number | null>(null);
  const lastTickStepRef = useRef(0);
  const confettiFiredRef = useRef(false);

  const medium = getMediumSpec(mediumId);

  // Reset local timer state & sync plate physical inversion whenever modal re-opens cleanly
  useEffect(() => {
    if (open && !evaluation) {
      setIsRunning(false);
      setElapsedSimHours(0);
      setInverted(initialInverted);
      setTemperatureC(defaultTemp);
      setDurationHours(defaultHours);
      confettiFiredRef.current = false;
      setGuideOpen(false);
    }
  }, [open, evaluation, initialInverted, defaultTemp, defaultHours]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Celebrate when procedural result arrives
  useEffect(() => {
    if (open && evaluation && !confettiFiredRef.current) {
      confettiFiredRef.current = true;
      if (evaluation.passed) {
        labAudio.playSuccessFanfare();
        const prefersReducedMotion = window.matchMedia(
          '(prefers-reduced-motion: reduce)'
        ).matches;
        if (!prefersReducedMotion) {
          try {
            confetti({
              particleCount: 85,
              spread: 72,
              origin: { y: 0.6 },
              colors: ['#0EA5E9', '#10B981', '#F59E0B', '#8B5CF6'],
            });
          } catch {
            // Non-fatal in headless browsers
          }
        }
      } else {
        labAudio.playFailureTone();
      }
    }
  }, [open, evaluation]);

  const studioDebrief = useMemo(() => {
    if (!evaluation) return null;
    const effectiveMission: MissionDefinition = selectedOrganism
      ? {
          ...mission,
          expectedMedium: selectedOrganism.expectedMedium,
          incubation: {
            tempC: selectedOrganism.incubation.optimalTempC,
            hours: selectedOrganism.incubation.optimalHours,
            minTempC: selectedOrganism.incubation.minTempC,
            maxTempC: selectedOrganism.incubation.maxTempC,
            minHours: selectedOrganism.incubation.minHours,
            maxHours: selectedOrganism.incubation.maxHours,
          },
        }
      : mission;

    const summary = buildMicrobiologyComparison(
      effectiveMission,
      mediumId,
      evaluation,
      {
        temperatureC,
        durationHours,
        inverted,
      }
    );

    const rows: StudioComparisonRow[] = [
      {
        id: 'medium',
        parameter: t('studio.microRowMedium'),
        target: summary.expectedMediumCode,
        yours: summary.actualMediumCode,
        inSpec: summary.mediumInSpec,
      },
      {
        id: 'isolation',
        parameter: t('studio.microRowIsolation'),
        target: t('studio.microTargetIsolation'),
        yours: t('studio.microYoursQuads', {
          quads: summary.quadrantsDone,
          colonies: summary.isolatedColonies,
        }),
        inSpec: summary.isolationInSpec,
        monoValues: false,
      },
      {
        id: 'aseptic',
        parameter: t('studio.microRowAseptic'),
        target: t('studio.microTargetAseptic'),
        yours: `${summary.asepticScore}%`,
        inSpec: summary.asepticInSpec,
      },
      {
        id: 'incubation',
        parameter: t('studio.microRowIncubation'),
        target: selectedOrganism
          ? `${selectedOrganism.incubation.tempLabel} · ${loc(selectedOrganism.incubation.timeLabel)}`
          : `${summary.targetTempC}°C · ${summary.targetHours}h`,
        yours: `${summary.actualTempC}°C · ${summary.actualHours}h`,
        inSpec: summary.incubationInSpec,
      },
    ];

    const diagnoses: StudioDiagnosisItem[] =
      evaluation.mistakes.length === 0
        ? [
            {
              id: 'diagnosis-main',
              severity: evaluation.passed ? 'success' : 'warning',
              body: loc(evaluation.diagnosis),
            },
          ]
        : evaluation.mistakes.map((m) => ({
            id: m.code,
            severity: m.severity === 'critical' ? 'error' : 'warning',
            title: loc(m.title),
            body: `${loc(m.whyItMatters)} ${loc(m.correctStep)}`,
          }));

    const autopsyEntries: LabMistakeEntry[] = evaluation.mistakes.map((m) => ({
      id: `micro-mistake-${m.code}`,
      code: m.code,
      severity: m.severity,
      pointsLost: m.penalty,
      whatWentWrong: m.title,
      whyThisHappened: m.whyItMatters,
      whatIsCorrect: m.correctStep,
    }));

    return { rows, diagnoses, autopsyEntries };
  }, [evaluation, mission, mediumId, temperatureC, durationHours, inverted, selectedOrganism, t, loc]);

  if (!open) return null;

  const handleAccelerate = () => {
    if (isRunning) return;
    labAudio.playClick();
    setIsRunning(true);
    setElapsedSimHours(0);
    lastTickStepRef.current = 0;

    const totalAnimationMs = 2200;
    const startMs = performance.now();
    let lastEmit = 0;

    const step = (now: number) => {
      const progress = Math.min(1, (now - startMs) / totalAnimationMs);
      const eased =
        progress < 0.5
          ? 2 * progress * progress
          : 1 - Math.pow(-2 * progress + 2, 2) / 2;

      const simHours = eased * durationHours;
      if (now - lastEmit >= 45 || progress >= 1) {
        lastEmit = now;
        setElapsedSimHours(simHours);
      }

      const tickInterval = Math.max(2, Math.round(durationHours / 12));
      const tickStep = Math.floor(simHours / tickInterval);
      if (tickStep > lastTickStepRef.current) {
        lastTickStepRef.current = tickStep;
        labAudio.playClockTick(0.9 + progress * 0.4);
      }

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        setElapsedSimHours(durationHours);
        setIsRunning(false);
        labAudio.playSterileChime();
        onEvaluateIncubation({ temperatureC, durationHours, inverted });
      }
    };

    rafRef.current = requestAnimationFrame(step);
  };

  // Simulated clock starting Day 1 09:00
  const totalMinutes = Math.round(9 * 60 + elapsedSimHours * 60);
  const simDay = 1 + Math.floor(totalMinutes / (24 * 60));
  const hourOfDay = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minuteOfHour = totalMinutes % 60;
  const formattedClock = `${String(hourOfDay).padStart(2, '0')}:${String(
    minuteOfHour
  ).padStart(2, '0')}`;
  const progressPct = Math.min(
    100,
    Math.round((elapsedSimHours / Math.max(1, durationHours)) * 100)
  );

  const formattedDuration =
    durationHours >= 24
      ? `${durationHours}h (${Number((durationHours / 24).toFixed(1))} ${t('exam.daysUnit')})`
      : `${durationHours}h`;

  const isNightHour = hourOfDay >= 20 || hourOfDay < 6;
  const isDuskOrDawn =
    (hourOfDay >= 17 && hourOfDay < 20) || (hourOfDay >= 6 && hourOfDay < 8);
  const chamberGlow = isRunning
    ? isNightHour
      ? 'radial-gradient(circle at center, rgba(99, 102, 241, 0.32), rgba(15, 23, 42, 0.96))'
      : isDuskOrDawn
        ? 'radial-gradient(circle at center, rgba(245, 158, 11, 0.34), rgba(15, 23, 42, 0.92))'
        : 'radial-gradient(circle at center, rgba(56, 189, 248, 0.28), rgba(15, 23, 42, 0.92))'
    : 'radial-gradient(circle at center, rgba(56, 189, 248, 0.14), rgba(15, 23, 42, 0.96))';

  // STAGE 2: Unified Single-Hero Blurred StudioResultModal
  if (evaluation && studioDebrief) {
    const speciesLegend = Array.from(
      new Map(
        evaluation.colonies.map((c) => [c.appearance.id, c.appearance])
      ).values()
    );

    return (
      <>
      <StudioResultModal
        open={open}
        testId="evaluation-result-modal"
        wideLayout
        passed={evaluation.passed}
        title={loc(evaluation.headline)}
        subtitle={`${loc(mission.title)} · ${loc(medium.name)}`}
        accuracyScore={evaluation.overallScore}
        xpBadge={`+${evaluation.xpEarned} XP`}
        rows={studioDebrief.rows}
        diagnoses={studioDebrief.diagnoses}
        autopsyEntries={studioDebrief.autopsyEntries}
        labId="micro-isolation-identification"
        visualSlot={
          <div className="flex flex-col items-center rounded-2xl bg-slate-50/80 border border-slate-200 p-3.5">
            <div className="w-full flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-extrabold text-slate-700 truncate">
                {loc(medium.name)}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    labAudio.playClick();
                    setZoomed((z) => !z);
                  }}
                  aria-pressed={zoomed}
                  className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  {zoomed ? (
                    <ZoomOut className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <ZoomIn className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span>{t('freeform.zoomShort')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    labAudio.playClick();
                    setShowCallouts((c) => !c);
                  }}
                  aria-pressed={showCallouts}
                  className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3 h-3" aria-hidden="true" />
                  <span>{t('freeform.calloutsShort')}</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              data-testid="macro-inspect-trigger"
              onClick={() => {
                labAudio.playClick();
                setMacroOpen(true);
              }}
              aria-label={t('macroInspect.tapDishCue')}
              style={{
                width: 'min(280px, 76vw)',
                height: 'min(280px, 76vw)',
                minWidth: '240px',
                minHeight: '240px',
              }}
              className="group relative shrink-0 aspect-square rounded-full cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-sky-400 transition-transform hover:scale-[1.02]"
            >
              <PetriDishCanvas
                mode="inspect"
                mediumId={mediumId}
                strokes={strokes}
                scorchMarks={scorchMarks}
                colonies={evaluation.colonies}
                zoomed={zoomed}
                showSpeciesCallouts={showCallouts}
                className="w-full h-full"
              />
              <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-full bg-slate-900/88 border border-sky-400/60 text-white text-[10px] font-extrabold inline-flex items-center gap-1 shadow-lg whitespace-nowrap">
                <ZoomIn className="w-3 h-3 text-sky-300 shrink-0" />
                <span>{t('macroInspect.tapDishCue')}</span>
              </span>
            </button>

            <div className="mt-3 w-full flex flex-wrap items-center justify-between gap-2 text-xs pt-2.5 border-t border-slate-200">
              <span className="font-semibold text-slate-600">
                {t('debrief.isolatedColoniesLabel')}:{' '}
                <strong className="font-lab-mono text-emerald-700">
                  {evaluation.isolatedColonyCount}
                </strong>
              </span>
              {speciesLegend.map((sp) => (
                <span
                  key={sp.id}
                  className="inline-flex items-center gap-1 text-slate-700 font-semibold"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border shrink-0"
                    style={{
                      backgroundColor: sp.fillColor,
                      borderColor: sp.strokeColor,
                    }}
                  />
                  <span className="truncate max-w-[165px]">
                    {loc(sp.speciesName)}
                  </span>
                </span>
              ))}
            </div>

            {onExamineMicroscope && evaluation.colonies.length > 0 && (
              <button
                type="button"
                data-testid="examine-microscope-btn"
                onClick={() => {
                  labAudio.playClick();
                  onExamineMicroscope();
                }}
                className="mt-3 tactile-btn w-full py-2.5 px-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm"
              >
                <Microscope className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t('compendial.examineMicroscopeBtn')}</span>
              </button>
            )}
          </div>
        }
        extraBodySlot={
          mission.subculturingGuide ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 overflow-hidden">
              <button
                type="button"
                aria-expanded={guideOpen}
                onClick={() => {
                  labAudio.playClick();
                  setGuideOpen((o) => !o);
                }}
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-extrabold text-slate-800 hover:bg-slate-100/70 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen
                    className="w-4 h-4 text-sky-600 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{t('debrief.scientificGuideHeading')}</span>
                </span>
                {guideOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-500" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500" />
                )}
              </button>
              {guideOpen && (
                <div className="px-3.5 pb-3 pt-1 text-xs text-slate-700 space-y-2 border-t border-slate-200">
                  <p className="leading-relaxed">
                    {loc(mission.subculturingGuide.reactionExplanation)}
                  </p>
                  <ol className="space-y-1">
                    {mission.subculturingGuide.steps.map((s, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="font-lab-mono font-bold text-emerald-700">
                          0{idx + 1}.
                        </span>
                        <span>{loc(s)}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          ) : undefined
        }
        onClose={onCloseToBench}
        onRetry={onRetry}
        onBack={onBackToMap}
        onNext={hasNextMission ? onNextMission : undefined}
        retryLabel={t('debrief.retryBtn')}
        backLabel={t('phases.backToMap')}
        nextLabel={t('debrief.nextMissionBtn')}
        scoreTestId="evaluation-score"
      />
      <ColonyMacroInspectModal
        open={macroOpen}
        organismId={
          selectedOrganism?.id ??
          (mission.expectedMedium === 'sda'
            ? 'candida-albicans'
            : mission.expectedMedium === 'macconkey'
              ? 'ecoli'
              : 'staph-aureus')
        }
        mediumId={mediumId}
        hasGrowth={evaluation.colonies.length > 0}
        onClose={() => setMacroOpen(false)}
        onLaunchMicroscope={onExamineMicroscope}
      />
      </>
    );
  }

  // STAGE 1: ATMOSPHERIC BLURRED INCUBATOR TIME-LAPSE
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="incubator-overlay-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 backdrop-blur-md bg-slate-900/45"
    >
      <div className="w-full max-w-xl rounded-3xl bg-white/95 border border-slate-200 p-5 sm:p-6 shadow-2xl max-h-[92dvh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2 min-w-0">
            <h2
              id="incubator-overlay-title"
              className="text-lg sm:text-xl font-extrabold text-slate-900 truncate"
            >
              {t('incubator.heading')}
            </h2>
            {isExam && (
              <span className="px-2 py-0.5 rounded-md bg-violet-100 border border-violet-300 text-violet-800 text-[11px] font-extrabold shrink-0">
                {t('exam.examBadge')}
              </span>
            )}
          </div>
          {!isRunning && (
            <button
              type="button"
              onClick={() => {
                labAudio.playClick();
                onCloseToBench();
              }}
              aria-label={t('freeform.closeIncubator')}
              className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Cinematic Digital Clock & Chamber */}
        <div className="rounded-2xl p-4 sm:p-5 border border-slate-800 bg-slate-900 text-white">
          <div className="grid grid-cols-2 gap-3 items-center">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                <Calendar
                  className="w-3.5 h-3.5 text-sky-400"
                  aria-hidden="true"
                />
                <span>
                  {t('incubator.dayLabel')} {simDay}
                </span>
              </div>
              <div
                dir="ltr"
                data-testid="incubator-clock"
                className="font-lab-mono text-3xl sm:text-4xl font-bold tracking-tight text-sky-300 mt-0.5 text-start"
              >
                {formattedClock}
              </div>
            </div>

            <div className="text-end">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                <Thermometer
                  className="w-3.5 h-3.5 text-amber-400"
                  aria-hidden="true"
                />
                <span>{t('incubator.chamberTempLabel')}</span>
              </div>
              <div
                dir="ltr"
                className="font-lab-mono text-3xl sm:text-4xl font-bold text-amber-400 mt-0.5 text-end"
              >
                {temperatureC}.0°C
              </div>
            </div>
          </div>

          <div
            className="mt-4 rounded-xl border border-slate-700 p-4 flex flex-col items-center justify-center transition-all duration-300"
            style={{ background: chamberGlow }}
          >
            <div
              className="w-44 h-8 rounded-full border-2 border-slate-300/80 flex items-center justify-center shadow-lg transition-transform duration-300 px-3"
              style={{
                backgroundColor: medium.agarColor,
                transform: inverted ? 'rotate(180deg)' : 'rotate(0deg)',
              }}
            >
              <span
                className="font-lab-mono text-[11px] font-extrabold text-slate-900/85 whitespace-nowrap"
                style={{
                  transform: inverted ? 'rotate(180deg)' : 'rotate(0deg)',
                }}
              >
                {medium.code} ·{' '}
                {inverted
                  ? t('incubator.plateInvertedBadge')
                  : t('incubator.plateUprightBadge')}
              </span>
            </div>
            <div className="w-52 h-1.5 rounded-full bg-slate-600/80 mt-2" />

            <div className="mt-3.5 w-full max-w-xs">
              <div className="flex items-center justify-between text-xs text-slate-300 mb-1">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  {isRunning && (
                    <Suspense fallback={null}>
                      <MicroReactionLottie variant="microbe-pulse" size={18} />
                    </Suspense>
                  )}
                  <span>
                    {isRunning
                      ? t('incubator.statusRunning')
                      : t('incubator.statusStandby')}
                  </span>
                </span>
                <span className="font-lab-mono">{progressPct}%</span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-amber-400 transition-all duration-75"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Sliders & Inverted Toggle */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-800 mb-1.5">
              <label htmlFor="overlay-temp-slider">
                {t('incubator.temperatureLabel')}
              </label>
              <span
                dir="ltr"
                data-testid="incubator-temp-value"
                className="font-lab-mono text-sky-700 font-extrabold"
              >
                {temperatureC}°C
              </span>
            </div>
            <input
              id="overlay-temp-slider"
              type="range"
              min={20}
              max={55}
              step={1}
              disabled={isRunning}
              value={temperatureC}
              onChange={(e) => setTemperatureC(Number(e.target.value))}
              className="w-full accent-sky-500 cursor-pointer"
            />
            <div
              dir="ltr"
              className="flex justify-between text-[10px] font-lab-mono text-slate-400 mt-0.5"
            >
              <span>20°C</span>
              <span>28°C</span>
              <span>37°C</span>
              <span>55°C</span>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-800 mb-1.5">
              <label htmlFor="overlay-duration-slider">
                {t('incubator.durationLabel')}
              </label>
              <span
                dir="ltr"
                data-testid="incubator-duration-value"
                className="font-lab-mono text-sky-700 font-extrabold inline-flex items-center gap-1"
              >
                <Clock className="w-3 h-3" aria-hidden="true" />
                {formattedDuration}
              </span>
            </div>
            <input
              id="overlay-duration-slider"
              type="range"
              min={6}
              max={168}
              step={6}
              disabled={isRunning}
              value={durationHours}
              onChange={(e) => setDurationHours(Number(e.target.value))}
              className="w-full accent-sky-500 cursor-pointer"
            />
            <div
              dir="ltr"
              className="flex justify-between text-[10px] font-lab-mono text-slate-400 mt-0.5"
            >
              <span>6h</span>
              <span>24h</span>
              <span>96h</span>
              <span>168h (7d)</span>
            </div>
          </div>
        </div>

        <label className="mt-3 flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer text-xs font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={inverted}
            disabled={isRunning}
            onChange={(e) => {
              labAudio.playClick();
              setInverted(e.target.checked);
            }}
            className="w-4 h-4 accent-emerald-600 rounded"
          />
          <span>{t('incubator.invertedCheckboxLabel')}</span>
        </label>

        {!inverted && !isExam && (
          <div
            role="status"
            data-testid="incubator-upright-hint"
            className="mt-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold flex items-center gap-2"
          >
            <AlertCircle
              className="w-4 h-4 text-amber-600 shrink-0"
              aria-hidden="true"
            />
            <span>{t('freeform.incubateUprightHint')}</span>
          </div>
        )}

        <button
          type="button"
          data-testid="accelerate-time-btn"
          disabled={isRunning}
          onClick={handleAccelerate}
          className={`mt-4 tactile-btn w-full py-3.5 px-5 rounded-2xl font-extrabold text-base inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer ${
            isRunning
              ? 'bg-amber-400 border-amber-500 text-slate-900 cursor-wait'
              : 'bg-sky-500 border-sky-600 text-white hover:bg-sky-600'
          }`}
        >
          <FastForward className="w-5 h-5" aria-hidden="true" />
          <span>
            {isRunning
              ? t('incubator.statusRunning')
              : t('freeform.accelerateTimeBtn')}
          </span>
        </button>
      </div>
    </div>
  );
}

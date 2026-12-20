import React, { useEffect, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Droplets,
  Flame,
  Wind,
} from 'lucide-react';
import {
  DISSOLUTION_MAX_VOLUME_ML,
  DISSOLUTION_TARGET_VOLUME_ML,
  DissolutionApparatusId,
  DissolutionDosageFormId,
  DissolutionFormulationTypeId,
  DissolutionState,
  getFormulationProfile,
  isBathTempInSpec,
  isCapsuleFloatingInPaddle,
  isMediaVolumeInSpec,
  isScene1Ready,
} from '../../engine/dissolutionEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';

interface DissolutionMediaSceneProps {
  state: DissolutionState;
  onConfigure: (
    patch: Partial<{
      apparatus: DissolutionApparatusId;
      dosageForm: DissolutionDosageFormId;
      formulationType: DissolutionFormulationTypeId;
    }>
  ) => void;
  onPourStep: (dtSec: number) => void;
  onStartDegas: () => void;
  degassingActive: boolean;
  onAdjustTemp: (deltaC: number) => void;
  onProceedToPaddle: () => void;
}

export function DissolutionMediaScene({
  state,
  onConfigure,
  onPourStep,
  onStartDegas,
  degassingActive,
  onAdjustTemp,
  onProceedToPaddle,
}: DissolutionMediaSceneProps) {
  const { t, lang, isRtl } = useI18n();
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;

  const [pouring, setPouring] = useState(false);
  const pouringRef = useRef(false);
  const onPourStepRef = useRef(onPourStep);
  const volRef = useRef(state.mediaVolumeMl);

  pouringRef.current = pouring;
  onPourStepRef.current = onPourStep;
  volRef.current = state.mediaVolumeMl;

  // Smooth press-and-hold pouring loop with Web Audio pitch modulation
  useEffect(() => {
    if (!pouring) return;
    let rafId = 0;
    let prevMs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.08, Math.max(0.008, (now - prevMs) / 1000));
      prevMs = now;
      if (pouringRef.current) {
        onPourStepRef.current(dt);
        labAudio.updatePourPitch(volRef.current / DISSOLUTION_MAX_VOLUME_ML);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    const stop = () => {
      setPouring(false);
      labAudio.stopPourLoop();
    };
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    window.addEventListener('blur', stop);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      window.removeEventListener('blur', stop);
    };
  }, [pouring]);

  const startPour = () => {
    if (state.mediaVolumeMl >= DISSOLUTION_MAX_VOLUME_ML) return;
    setPouring(true);
    labAudio.startPourLoop(state.mediaVolumeMl / DISSOLUTION_MAX_VOLUME_ML);
  };

  const stopPour = () => {
    setPouring(false);
    labAudio.stopPourLoop();
  };

  const formulation = getFormulationProfile(
    state.dosageForm,
    state.formulationType
  );
  const floatingCapsuleWarning = isCapsuleFloatingInPaddle(state);
  const volInSpec = isMediaVolumeInSpec(state.mediaVolumeMl);
  const tempInSpec = isBathTempInSpec(state.bathTempC);
  const canProceed = isScene1Ready(state);

  // Vessel liquid fill height inside SVG (0..1000 mL -> 0..136px height)
  const fillRatio = Math.max(
    0,
    Math.min(1, state.mediaVolumeMl / DISSOLUTION_MAX_VOLUME_ML)
  );
  const liquidTopY = 178 - fillRatio * 136;
  const bubbleOpacity = state.degassed
    ? 0
    : Math.max(0.08, (1 - state.degasProgress / 100) * 0.85);

  return (
    <div
      data-testid="diss-scene-media"
      className="flex-1 min-h-0 w-full max-w-5xl mx-auto px-2.5 sm:px-6 py-1 sm:py-2 flex flex-col items-center justify-between gap-1.5 sm:gap-2 overflow-hidden"
    >
      {/* COMPENDIAL SETUP STRIP: APPARATUS 1/2 + DOSAGE FORM + SINGLE/MULTI-API */}
      <div
        role="group"
        aria-label={t('dissolution.configApparatusAria')}
        className="shrink-0 w-full flex flex-col items-center gap-1"
      >
        <div className="w-full flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
          {/* Apparatus Toggle */}
          <div className="inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-white/95 border border-slate-200 shadow-xs">
            <button
              type="button"
              data-testid="diss-cfg-paddle"
              onClick={() => {
                labAudio.playClick();
                onConfigure({ apparatus: 'paddle' });
              }}
              className={`h-7 px-2 sm:px-2.5 rounded-lg text-[10px] sm:text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                state.apparatus === 'paddle'
                  ? 'bg-sky-500 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t('dissolution.apparatusPaddle')}
            </button>
            <button
              type="button"
              data-testid="diss-cfg-basket"
              onClick={() => {
                labAudio.playClick();
                onConfigure({ apparatus: 'basket' });
              }}
              className={`h-7 px-2 sm:px-2.5 rounded-lg text-[10px] sm:text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                state.apparatus === 'basket'
                  ? 'bg-sky-500 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t('dissolution.apparatusBasket')}
            </button>
          </div>

          {/* Dosage Form Toggle */}
          <div className="inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-white/95 border border-slate-200 shadow-xs">
            <button
              type="button"
              data-testid="diss-cfg-tablet"
              onClick={() => {
                labAudio.playClick();
                onConfigure({ dosageForm: 'tablet' });
              }}
              className={`h-7 px-2 sm:px-2.5 rounded-lg text-[10px] sm:text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                state.dosageForm === 'tablet'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t('dissolution.dosageTablet')}
            </button>
            <button
              type="button"
              data-testid="diss-cfg-capsule"
              onClick={() => {
                labAudio.playClick();
                onConfigure({ dosageForm: 'capsule' });
              }}
              className={`h-7 px-2 sm:px-2.5 rounded-lg text-[10px] sm:text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                state.dosageForm === 'capsule'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t('dissolution.dosageCapsule')}
            </button>
          </div>

          {/* Formulation API Count Toggle */}
          <div className="inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-white/95 border border-slate-200 shadow-xs">
            <button
              type="button"
              data-testid="diss-cfg-single"
              onClick={() => {
                labAudio.playClick();
                onConfigure({ formulationType: 'single_api' });
              }}
              className={`h-7 px-2 sm:px-2.5 rounded-lg text-[10px] sm:text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                state.formulationType === 'single_api'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t('dissolution.apiSingle')}
            </button>
            <button
              type="button"
              data-testid="diss-cfg-multi"
              onClick={() => {
                labAudio.playClick();
                onConfigure({ formulationType: 'multi_api' });
              }}
              className={`h-7 px-2 sm:px-2.5 rounded-lg text-[10px] sm:text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                state.formulationType === 'multi_api'
                  ? 'bg-violet-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t('dissolution.apiMulti')}
            </button>
          </div>
        </div>

        {/* Active Monograph Metadata Line or Floating Capsule Compendial Warning */}
        {floatingCapsuleWarning ? (
          <div
            data-testid="diss-capsule-float-tip"
            className="text-[10px] sm:text-[11px] font-extrabold text-amber-800 bg-amber-50 border border-amber-300 rounded-xl px-2.5 py-1 inline-flex items-center gap-1.5 max-w-full"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span className="truncate">{t('dissolution.capsuleFloatWarn')}</span>
          </div>
        ) : (
          <div
            data-testid="diss-active-formulation"
            className="text-[10px] sm:text-[11px] font-bold text-slate-600 truncate max-w-full px-2"
          >
            {lang === 'ar' ? formulation.nameAr : formulation.nameEn}
          </div>
        )}
      </div>

      {/* MAIN STUDIO BENCH: BUFFER DISPENSER | HERO VESSEL IN WATER BATH | DEGASSER + TEMP CONTROLLER */}
      <div className="flex-1 min-h-0 w-full grid grid-cols-2 sm:grid-cols-12 gap-2 sm:gap-4 items-center">
        {/* START FLANK: HOLD-TO-POUR PHOSPHATE BUFFER (pH 5.8) DISPENSER */}
        <div className="col-span-1 sm:col-span-3 flex flex-col gap-2 justify-center">
          <button
            type="button"
            data-testid="diss-pour-btn"
            onPointerDown={(e) => {
              e.preventDefault();
              safeSetPointerCapture(e.currentTarget, e.pointerId);
              startPour();
            }}
            onPointerUp={(e) => {
              safeReleasePointerCapture(e.currentTarget, e.pointerId);
              stopPour();
            }}
            onPointerLeave={() => {
              if (pouring) stopPour();
            }}
            onPointerCancel={(e) => {
              safeReleasePointerCapture(e.currentTarget, e.pointerId);
              stopPour();
            }}
            onLostPointerCapture={() => stopPour()}
            onKeyDown={(e) => {
              if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                e.preventDefault();
                startPour();
              }
            }}
            onKeyUp={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                stopPour();
              }
            }}
            className={`rounded-2xl border-2 border-b-4 p-2.5 sm:p-4 flex flex-col items-center gap-1.5 sm:gap-2 transition-all cursor-pointer select-none touch-none ${
              pouring
                ? 'bg-sky-500 border-sky-600 text-white translate-y-0.5 border-b-2 shadow-inner'
                : volInSpec
                  ? 'bg-emerald-50/90 border-emerald-400 text-emerald-950 shadow-xs'
                  : 'bg-white/95 border-sky-400 hover:bg-sky-50/60 text-slate-900 shadow-sm ring-2 ring-sky-200/60'
            }`}
          >
            <div
              className={`w-10 h-10 sm:w-13 sm:h-13 rounded-2xl flex items-center justify-center border shadow-inner ${
                pouring
                  ? 'bg-sky-400/50 border-white/40 text-white'
                  : 'bg-sky-50 border-sky-200 text-sky-600'
              }`}
              aria-hidden="true"
            >
              <Droplets className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>

            <div className="text-center space-y-0.5">
              <div className="text-[10.5px] sm:text-xs font-extrabold leading-tight">
                {t('dissolution.bufferDispenserLabel')}
              </div>
              <div
                dir="ltr"
                data-testid="diss-vol-readout"
                className={`font-lab-mono text-base sm:text-xl font-extrabold tabular-nums ${
                  pouring
                    ? 'text-white'
                    : volInSpec
                      ? 'text-emerald-600'
                      : 'text-sky-700'
                }`}
              >
                {Math.round(state.mediaVolumeMl)} mL
              </div>
              <div
                className={`text-[9.5px] sm:text-[10.5px] font-bold leading-snug ${
                  pouring ? 'text-sky-100' : 'text-slate-500'
                }`}
              >
                {pouring
                  ? t('dissolution.bufferPouring')
                  : volInSpec
                    ? t('dissolution.bufferDoneBadge')
                    : t('dissolution.bufferHoldHint')}
              </div>
            </div>
          </button>
        </div>

        {/* CENTER HERO: 1000 mL BOROSILICATE DISSOLUTION VESSEL IN THERMOSTATIC WATER BATH */}
        <div className="col-span-2 order-first sm:order-none sm:col-span-6 flex flex-col items-center justify-center">
          <div
            data-testid="diss-water-bath"
            className="w-full max-w-md rounded-3xl bg-white/95 border-2 border-slate-200/95 shadow-[0_22px_42px_-16px_rgba(15,23,42,0.2)] p-2.5 sm:p-4 flex flex-col items-center gap-1.5 sm:gap-2"
          >
            <div className="w-full flex items-center justify-between gap-2 px-1">
              <span className="text-[10.5px] sm:text-xs font-extrabold text-slate-700 truncate">
                {t('dissolution.vesselTitle')}
              </span>
              <span
                dir="ltr"
                className="font-lab-mono text-[10px] font-extrabold text-sky-700 shrink-0"
              >
                pH 5.8 · 1000 mL
              </span>
            </div>

            <div dir="ltr" className="w-full flex justify-center">
              <svg
                direction="ltr"
                style={{ direction: 'ltr' }}
                viewBox="0 0 300 220"
                className="w-full max-w-[295px] h-36 sm:h-56 overflow-visible"
                role="img"
                aria-label="1000 mL Dissolution Vessel inside Thermostatic Water Bath"
              >
                <defs>
                  <linearGradient id="bathWaterGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.65" />
                    <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.82" />
                  </linearGradient>
                  <linearGradient id="bufferMediaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.42" />
                    <stop offset="100%" stopColor="#0284C7" stopOpacity="0.62" />
                  </linearGradient>
                  <clipPath id="vesselInnerClip">
                    <path d="M 94 34 L 206 34 L 206 144 A 56 42 0 0 1 94 144 Z" />
                  </clipPath>
                </defs>

                {/* Outer Acrylic Thermostatic Water Bath Tank */}
                <rect
                  x="26"
                  y="62"
                  width="248"
                  height="144"
                  rx="14"
                  fill="url(#bathWaterGrad)"
                  stroke="#94A3B8"
                  strokeWidth="2"
                />
                <line
                  x1="30"
                  y1="78"
                  x2="270"
                  y2="78"
                  stroke="#7DD3FC"
                  strokeWidth="1.5"
                />
                <rect
                  x="48"
                  y="192"
                  width="204"
                  height="6"
                  rx="3"
                  fill={state.bathTempC >= 36.5 ? '#FB923C' : '#64748B'}
                  opacity="0.75"
                />

                {/* Animated Pouring Liquid Stream entering Vessel */}
                {pouring && state.mediaVolumeMl < DISSOLUTION_MAX_VOLUME_ML && (
                  <g>
                    <rect
                      x="146"
                      y="2"
                      width="8"
                      height={Math.max(24, liquidTopY)}
                      rx="4"
                      fill="#38BDF8"
                      opacity="0.9"
                    />
                    <ellipse
                      cx="150"
                      cy={liquidTopY}
                      rx="18"
                      ry="4"
                      fill="#7DD3FC"
                      opacity="0.75"
                    />
                  </g>
                )}

                {/* Inner 1000 mL Borosilicate Hemispherical Dissolution Vessel */}
                <g clipPath="url(#vesselInnerClip)">
                  {state.mediaVolumeMl > 0 && (
                    <>
                      <rect
                        x="90"
                        y={liquidTopY}
                        width="120"
                        height={190 - liquidTopY}
                        fill="url(#bufferMediaGrad)"
                      />
                      <ellipse
                        cx="150"
                        cy={liquidTopY}
                        rx="55"
                        ry="4.5"
                        fill="#BAE6FD"
                        opacity="0.9"
                      />

                      {bubbleOpacity > 0.05 &&
                        [
                          [112, 162, 2.6],
                          [128, 138, 2.0],
                          [142, 152, 2.8],
                          [160, 132, 2.2],
                          [176, 156, 2.6],
                          [188, 124, 1.9],
                          [122, 114, 2.1],
                          [168, 110, 2.3],
                          [148, 170, 2.2],
                        ].map(([bx, by, br], idx) => {
                          const shiftedY = degassingActive
                            ? Math.max(
                                liquidTopY + 4,
                                by - (state.degasProgress / 100) * 44
                              )
                            : by;
                          return shiftedY > liquidTopY + 2 ? (
                            <circle
                              key={idx}
                              cx={bx}
                              cy={shiftedY}
                              r={br}
                              fill="#FFFFFF"
                              stroke="#0284C7"
                              strokeWidth="0.6"
                              opacity={bubbleOpacity}
                            />
                          ) : null;
                        })}
                    </>
                  )}
                </g>

                <rect
                  x="84"
                  y="28"
                  width="132"
                  height="7"
                  rx="3.5"
                  fill="#F8FAFC"
                  stroke="#64748B"
                  strokeWidth="1.6"
                />
                <path
                  d="M 94 35 L 94 144 A 56 42 0 0 0 206 144 L 206 35"
                  fill="none"
                  stroke="#475569"
                  strokeWidth="2.2"
                />

                {[
                  { ml: 1000, y: 42 },
                  { ml: 900, y: 55.6 },
                  { ml: 700, y: 82.8 },
                  { ml: 500, y: 110 },
                  { ml: 300, y: 137.2 },
                ].map(({ ml, y }) => {
                  const isTarget = ml === DISSOLUTION_TARGET_VOLUME_ML;
                  return (
                    <g key={ml}>
                      <line
                        x1={isTarget ? 186 : 193}
                        y1={y}
                        x2="205"
                        y2={y}
                        stroke={isTarget ? '#059669' : '#64748B'}
                        strokeWidth={isTarget ? 2.2 : 1.2}
                      />
                      <text
                        x="213"
                        y={y + 3}
                        textAnchor="start"
                        fill={isTarget ? '#059669' : '#475569'}
                        fontSize={isTarget ? '9.5' : '8.5'}
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight={isTarget ? '800' : '600'}
                      >
                        {ml} mL
                      </text>
                    </g>
                  );
                })}

                <rect x="44" y="48" width="6" height="92" rx="3" fill="#334155" />
                <circle cx="47" cy="142" r="4" fill="#0EA5E9" />
              </svg>
            </div>

            {canProceed && (
              <button
                type="button"
                data-testid="diss-goto-paddle"
                onClick={() => {
                  labAudio.playClick();
                  onProceedToPaddle();
                }}
                className="tactile-btn h-8 sm:h-9 px-3.5 sm:px-5 rounded-xl bg-sky-500 hover:bg-sky-600 border-sky-600 text-white text-[11px] sm:text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <span>
                  {state.apparatus === 'basket'
                    ? t('dissolution.proceedToBasket')
                    : t('dissolution.proceedToPaddle')}
                </span>
                <ForwardIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* END FLANK: VACUUM DEGASSER & DIGITAL TEMPERATURE CONTROLLER (37.0 °C) */}
        <div className="col-span-1 sm:col-span-3 flex flex-col gap-2 sm:gap-2.5 justify-center">
          <button
            type="button"
            data-testid="diss-degas-btn"
            disabled={state.mediaVolumeMl < 100 || state.degassed || degassingActive}
            onClick={() => {
              labAudio.playThermalBeep();
              onStartDegas();
            }}
            className={`rounded-2xl border-2 p-2 sm:p-3 flex flex-col items-center gap-1.5 transition-all touch-none ${
              state.degassed
                ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                : degassingActive
                  ? 'bg-sky-50 border-sky-500 text-sky-950'
                  : state.mediaVolumeMl >= 100
                    ? 'bg-white/95 border-amber-400 hover:bg-amber-50/70 text-slate-900 shadow-sm ring-2 ring-amber-200/70 cursor-pointer'
                    : 'bg-white/75 border-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            <div className="flex items-center gap-1.5">
              {state.degassed ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <Wind className="w-4 h-4 text-sky-600 shrink-0" />
              )}
              <span className="text-[10.5px] sm:text-xs font-extrabold leading-tight">
                {t('dissolution.degasserLabel')}
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-150 ${
                  state.degassed ? 'bg-emerald-500' : 'bg-sky-500'
                }`}
                style={{ width: `${state.degasProgress}%` }}
              />
            </div>

            <span className="text-[9.5px] sm:text-[10px] font-bold text-center leading-snug text-slate-600">
              {state.degassed
                ? t('dissolution.degasserDone')
                : degassingActive
                  ? t('dissolution.degasserRunning')
                  : state.mediaVolumeMl >= 100
                    ? t('dissolution.degasserHint')
                    : t('dissolution.degasserWarning')}
            </span>
          </button>

          <div
            data-testid="diss-temp-controller"
            className="rounded-2xl bg-slate-900 border border-slate-700 p-2 sm:p-3 text-white shadow-sm flex flex-col items-center gap-1.5"
          >
            <div className="flex items-center gap-1.5 text-[10.5px] sm:text-xs font-extrabold text-slate-300">
              <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{t('dissolution.tempControllerLabel')}</span>
            </div>

            <div className="flex items-center justify-center gap-1.5 sm:gap-2 w-full">
              <button
                type="button"
                data-testid="diss-temp-down"
                aria-label={`${t('dissolution.tempControllerLabel')} -0.5 °C`}
                onClick={() => {
                  labAudio.playClick();
                  onAdjustTemp(-0.5);
                }}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 flex items-center justify-center cursor-pointer touch-none shrink-0"
              >
                <ChevronDown className="w-4 h-4" />
              </button>

              <span
                dir="ltr"
                data-testid="diss-temp-val"
                className={`font-lab-mono text-base sm:text-xl font-extrabold tabular-nums min-w-[64px] text-center ${
                  tempInSpec ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {state.bathTempC.toFixed(1)}°C
              </span>

              <button
                type="button"
                data-testid="diss-temp-up"
                aria-label={`${t('dissolution.tempControllerLabel')} +0.5 °C`}
                onClick={() => {
                  labAudio.playClick();
                  onAdjustTemp(0.5);
                }}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 flex items-center justify-center cursor-pointer touch-none shrink-0"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
            </div>

            <span className="font-lab-mono text-[9.5px] font-bold text-slate-400">
              {t('dissolution.tempTargetTag')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

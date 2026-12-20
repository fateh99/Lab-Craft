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
  FlaskRound,
  RotateCcw,
  Scale,
  TestTube2,
  Wind,
} from 'lucide-react';
import {
  DISSOLUTION_BUFFER_TARGET_PH,
  DISSOLUTION_MAX_VOLUME_ML,
  DISSOLUTION_SALT_MAX_G,
  DISSOLUTION_SALT_TARGET_G,
  DISSOLUTION_TARGET_VOLUME_ML,
  DissolutionAcidChoice,
  DissolutionApparatusId,
  DissolutionBenchMode,
  DissolutionDosageFormId,
  DissolutionFormulationTypeId,
  DissolutionState,
  getFormulationProfile,
  isBathTempInSpec,
  isBufferPhInSpec,
  isCapsuleFloatingInPaddle,
  isMediaVolumeInSpec,
  isSaltMassInSpec,
  isScene1Ready,
} from '../../engine/dissolutionEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import { ChemText } from '../common/ChemText';

interface DissolutionMediaSceneProps {
  state: DissolutionState;
  isExamMode?: boolean;
  onConfigure: (
    patch: Partial<{
      apparatus: DissolutionApparatusId;
      dosageForm: DissolutionDosageFormId;
      formulationType: DissolutionFormulationTypeId;
    }>
  ) => void;
  onSetBenchMode: (mode: DissolutionBenchMode) => void;
  onPourStep: (dtSec: number) => void;
  onWeighSaltStep: (deltaG: number) => void;
  onTransferSalt: () => void;
  onSelectAcid: (acid: DissolutionAcidChoice) => void;
  onAddAcidDrop: (acid: DissolutionAcidChoice, drops?: number) => void;
  onAddSolventStep: (dtSec: number) => void;
  onVerifyPh: () => void;
  onDismissVapor: () => void;
  onResetBufferPrep: () => void;
  onStartDegas: () => void;
  degassingActive: boolean;
  onAdjustTemp: (deltaC: number) => void;
  onProceedToPaddle: () => void;
}

type ActiveDragKind = 'salt' | 'acid';

export function DissolutionMediaScene({
  state,
  isExamMode = false,
  onConfigure,
  onSetBenchMode,
  onPourStep,
  onWeighSaltStep,
  onTransferSalt,
  onSelectAcid,
  onAddAcidDrop,
  onAddSolventStep,
  onVerifyPh,
  onDismissVapor,
  onResetBufferPrep,
  onStartDegas,
  degassingActive,
  onAdjustTemp,
  onProceedToPaddle,
}: DissolutionMediaSceneProps) {
  const { t, lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;
  const isPharma = state.benchMode === 'pharmacopeial';

  const [pouring, setPouring] = useState(false);
  const [weighing, setWeighing] = useState(false);
  const [dragItem, setDragItem] = useState<{
    kind: ActiveDragKind;
    x: number;
    y: number;
    overVessel: boolean;
  } | null>(null);

  const vesselDropRef = useRef<HTMLDivElement | null>(null);
  const pouringRef = useRef(false);
  const weighingRef = useRef(false);
  const onPourStepRef = useRef(onPourStep);
  const onAddSolventRef = useRef(onAddSolventStep);
  const onWeighSaltRef = useRef(onWeighSaltStep);
  const volRef = useRef(state.mediaVolumeMl);

  pouringRef.current = pouring;
  weighingRef.current = weighing;
  onPourStepRef.current = onPourStep;
  onAddSolventRef.current = onAddSolventStep;
  onWeighSaltRef.current = onWeighSaltStep;
  volRef.current = state.mediaVolumeMl;

  // Smooth press-and-hold pouring loop (routes to solvent prep in Pharmacopeial mode)
  useEffect(() => {
    if (!pouring) return;
    let rafId = 0;
    let prevMs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.08, Math.max(0.008, (now - prevMs) / 1000));
      prevMs = now;
      if (pouringRef.current) {
        if (isPharma) {
          onAddSolventRef.current(dt);
        } else {
          onPourStepRef.current(dt);
        }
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
  }, [pouring, isPharma]);

  // Smooth press-and-hold phosphate salt weighing loop
  useEffect(() => {
    if (!weighing) return;
    let rafId = 0;
    let prevMs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.08, Math.max(0.01, (now - prevMs) / 1000));
      prevMs = now;
      if (weighingRef.current) {
        const rate = state.saltWeighedG >= 6.1 && state.saltWeighedG <= 7.2 ? 0.95 : 2.9;
        onWeighSaltRef.current(dt * rate);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    const stop = () => setWeighing(false);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    window.addEventListener('blur', stop);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      window.removeEventListener('blur', stop);
    };
  }, [weighing, state.saltWeighedG]);

  const startPour = () => {
    if (state.mediaVolumeMl >= DISSOLUTION_MAX_VOLUME_ML) return;
    setPouring(true);
    labAudio.startPourLoop(state.mediaVolumeMl / DISSOLUTION_MAX_VOLUME_ML);
  };

  const stopPour = () => {
    setPouring(false);
    labAudio.stopPourLoop();
  };

  const isOverVessel = (clientX: number, clientY: number): boolean => {
    const rect = vesselDropRef.current?.getBoundingClientRect();
    if (!rect) return false;
    return (
      clientX >= rect.left - 22 &&
      clientX <= rect.right + 22 &&
      clientY >= rect.top - 22 &&
      clientY <= rect.bottom + 22
    );
  };

  const beginDrag = (kind: ActiveDragKind, e: React.PointerEvent<HTMLElement>) => {
    if (kind === 'salt' && (state.saltAddedToVessel || state.saltWeighedG < 0.5)) return;
    e.preventDefault();
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    setDragItem({
      kind,
      x: e.clientX,
      y: e.clientY,
      overVessel: isOverVessel(e.clientX, e.clientY),
    });
  };

  const moveDrag = (e: React.PointerEvent<HTMLElement>) => {
    if (!dragItem) return;
    setDragItem((prev) =>
      prev
        ? {
            ...prev,
            x: e.clientX,
            y: e.clientY,
            overVessel: isOverVessel(e.clientX, e.clientY),
          }
        : null
    );
  };

  const endDrag = (e: React.PointerEvent<HTMLElement>) => {
    safeReleasePointerCapture(e.currentTarget, e.pointerId);
    if (!dragItem) return;
    const dropped = isOverVessel(e.clientX, e.clientY);
    const kind = dragItem.kind;
    setDragItem(null);
    if (dropped) {
      if (kind === 'salt') {
        labAudio.playLiquidDrop();
        onTransferSalt();
      } else {
        labAudio.playLiquidDrop();
        onAddAcidDrop(state.acidChoice, 1);
      }
    }
  };

  const cancelDrag = (e?: React.PointerEvent<HTMLElement>) => {
    if (e) safeReleasePointerCapture(e.currentTarget, e.pointerId);
    setDragItem(null);
  };

  const formulation = getFormulationProfile(
    state.dosageForm,
    state.formulationType
  );
  const floatingCapsuleWarning = isCapsuleFloatingInPaddle(state);
  const volInSpec = isMediaVolumeInSpec(state.mediaVolumeMl);
  const tempInSpec = isBathTempInSpec(state.bathTempC);
  const phInSpec = isBufferPhInSpec(state.bufferPh);
  const saltInSpec = isSaltMassInSpec(state.saltWeighedG);
  const canProceed = isScene1Ready(state);
  const acidDisplay = state.acidChoice === 'H3PO4' ? 'H₃PO₄' : 'HCl';

  const fillRatio = Math.max(
    0,
    Math.min(1, state.mediaVolumeMl / DISSOLUTION_MAX_VOLUME_ML)
  );
  const liquidTopY = 178 - fillRatio * 136;
  const bubbleOpacity = state.degassed
    ? 0
    : Math.max(0.08, (1 - state.degasProgress / 100) * 0.85);

  const showTrainingAcidWarning =
    isPharma && !isExamMode && state.acidInVesselFirst && state.solventVolumeMl < 50;

  return (
    <div
      data-testid="diss-scene-media"
      className="flex-1 min-h-0 w-full max-w-5xl mx-auto px-2 sm:px-5 py-1 sm:py-2 flex flex-col items-center justify-between gap-1.5 overflow-y-auto overscroll-contain sm:overflow-hidden"
    >
      {/* COMPENDIAL SETUP STRIP: APPARATUS + DOSAGE + FORMULATION + BENCH MODE */}
      <div
        role="group"
        aria-label={t('dissolution.configApparatusAria')}
        className="shrink-0 w-full flex flex-col items-center gap-1"
      >
        <div className="w-full flex flex-wrap items-center justify-center gap-1 sm:gap-1.5">
          {/* Apparatus Toggle */}
          <div className="inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-white/95 border border-slate-200 shadow-xs">
            <button
              type="button"
              data-testid="diss-cfg-paddle"
              onClick={() => {
                labAudio.playClick();
                onConfigure({ apparatus: 'paddle' });
              }}
              className={`h-7 px-2 rounded-lg text-[10px] sm:text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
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
              className={`h-7 px-2 rounded-lg text-[10px] sm:text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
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
              className={`h-7 px-2 rounded-lg text-[10px] sm:text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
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
              className={`h-7 px-2 rounded-lg text-[10px] sm:text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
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
              className={`h-7 px-2 rounded-lg text-[10px] sm:text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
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
              className={`h-7 px-2 rounded-lg text-[10px] sm:text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                state.formulationType === 'multi_api'
                  ? 'bg-violet-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t('dissolution.apiMulti')}
            </button>
          </div>

          {/* Bench Workflow Mode: Pharmacopeial vs Quick Legacy */}
          <div className="inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-white/95 border border-slate-200 shadow-xs">
            <button
              type="button"
              data-testid="diss-mode-pharma"
              onClick={() => {
                labAudio.playClick();
                onSetBenchMode('pharmacopeial');
              }}
              className={`h-7 px-2 rounded-lg text-[10px] sm:text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                isPharma
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {isAr ? 'وضع المنضدة الدستوري' : 'Pharmacopeial Bench'}
            </button>
            <button
              type="button"
              data-testid="diss-mode-legacy"
              onClick={() => {
                labAudio.playClick();
                onSetBenchMode('legacy');
              }}
              className={`h-7 px-2 rounded-lg text-[10px] sm:text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                !isPharma
                  ? 'bg-slate-700 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {isAr ? 'سريع' : 'Quick'}
            </button>
          </div>
        </div>

        {/* Active Monograph Metadata Line or Floating Capsule Warning */}
        {floatingCapsuleWarning ? (
          <div
            data-testid="diss-capsule-float-tip"
            className="text-[10px] sm:text-[11px] font-extrabold text-amber-800 bg-amber-50 border border-amber-300 rounded-xl px-2.5 py-0.5 inline-flex items-center gap-1.5 max-w-full"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span className="truncate">{t('dissolution.capsuleFloatWarn')}</span>
          </div>
        ) : (
          <div
            data-testid="diss-active-formulation"
            className="text-[10px] sm:text-[11px] font-bold text-slate-600 truncate max-w-full px-2"
          >
            {isAr ? formulation.nameAr : formulation.nameEn}
          </div>
        )}
      </div>

      {/* NON-BLOCKING INLINE SAFETY / TRAINING WARNINGS */}
      {state.waterOnAcidHazardTriggered && (
        <div
          data-testid="diss-acid-hazard-banner"
          role="alert"
          className="shrink-0 w-full max-w-3xl rounded-2xl border-2 border-rose-400 bg-rose-50 px-3 py-1.5 flex items-center justify-between gap-2 text-rose-950 shadow-xs"
        >
          <div className="flex items-start gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="text-[10.5px] sm:text-xs font-extrabold leading-snug">
              {isAr ? (
                <>
                  مخالفة سلامة حرجة: تم صبّ الماء فوق حمض مركز (<ChemText>{acidDisplay}</ChemText>) مما ولّد أبخرة طاردة للحرارة! سُجّلت في تقرير الامتحان.
                </>
              ) : (
                <>
                  Critical safety violation: water poured onto concentrated <ChemText>{acidDisplay}</ChemText> caused exothermic vapor! Logged in Exam report.
                </>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {state.waterOnAcidVaporActive && (
              <button
                type="button"
                data-testid="diss-clear-vapor-btn"
                onClick={onDismissVapor}
                className="h-7 px-2 rounded-lg bg-white border border-rose-300 text-[10px] font-extrabold text-rose-800 cursor-pointer whitespace-nowrap"
              >
                {isAr ? 'تهوية البخار' : 'Vent'}
              </button>
            )}
            <button
              type="button"
              data-testid="diss-reset-prep-btn"
              onClick={onResetBufferPrep}
              className="h-7 px-2 rounded-lg bg-rose-600 text-white text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{isAr ? 'إعادة التحضير' : 'Reset Prep'}</span>
            </button>
          </div>
        </div>
      )}

      {showTrainingAcidWarning && (
        <div
          data-testid="diss-training-acid-hint"
          className="shrink-0 w-full max-w-3xl rounded-2xl border border-amber-300 bg-amber-50 px-3 py-1.5 flex items-center justify-between gap-2 text-amber-950"
        >
          <div className="flex items-center gap-2 text-[10.5px] sm:text-xs font-bold leading-snug">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              {isAr ? (
                <>
                  توجيه تدريبي: أضف الحمض إلى الماء دائماً وليس الماء إلى الحمض المركز (<ChemText>{acidDisplay}</ChemText>). أعد التحضير وأضف الماء النقي أولاً.
                </>
              ) : (
                <>
                  Training guidance: Always add acid to water, never water to concentrated <ChemText>{acidDisplay}</ChemText>. Reset prep and add purified water first.
                </>
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={onResetBufferPrep}
            className="h-7 px-2 rounded-lg bg-amber-600 text-white text-[10px] font-extrabold cursor-pointer shrink-0 whitespace-nowrap"
          >
            {isAr ? 'تصحيح' : 'Fix'}
          </button>
        </div>
      )}

      {/* MAIN STUDIO BENCH */}
      <div className="flex-1 min-h-0 w-full grid grid-cols-2 sm:grid-cols-12 gap-1.5 sm:gap-3 items-center">
        {/* START FLANK: PHOSPHATE SALT BALANCE + ACID ADJUSTMENT (Pharmacopeial) OR LEGACY DISPENSER */}
        <div className="col-span-1 sm:col-span-3 flex flex-col gap-1.5 sm:gap-2 justify-center">
          {isPharma ? (
            <>
              {/* Analytical Balance for Phosphate Salt (target 6.80 g) */}
              <div
                data-testid="diss-salt-balance"
                className={`rounded-2xl border-2 p-2 sm:p-2.5 flex flex-col gap-1.5 shadow-xs ${
                  state.saltAddedToVessel
                    ? 'bg-emerald-50/90 border-emerald-300'
                    : saltInSpec
                      ? 'bg-white border-emerald-400'
                      : 'bg-white/95 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-extrabold text-slate-800">
                    <Scale className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span>{isAr ? 'ملح الفوسفات' : 'Phosphate Salt'}</span>
                  </span>
                  <span className="text-[9.5px] font-bold text-slate-500">
                    <ChemText>KH₂PO₄</ChemText>
                  </span>
                </div>

                <div className="flex items-center justify-between gap-1.5 bg-slate-900 rounded-xl px-2 py-1 text-white">
                  <span className="text-[9px] font-bold text-slate-400">
                    {isAr ? 'الهدف' : 'Target'} <ChemText>{DISSOLUTION_SALT_TARGET_G.toFixed(1)} g</ChemText>
                  </span>
                  <span
                    dir="ltr"
                    data-testid="diss-salt-mass"
                    className={`font-lab-mono text-xs sm:text-sm font-extrabold tabular-nums ${
                      saltInSpec || state.saltAddedToVessel
                        ? 'text-emerald-400'
                        : 'text-sky-300'
                    }`}
                  >
                    {state.saltWeighedG.toFixed(2)} g
                  </span>
                </div>

                {!state.saltAddedToVessel ? (
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      data-testid="diss-weigh-salt-btn"
                      disabled={state.saltWeighedG >= DISSOLUTION_SALT_MAX_G}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        safeSetPointerCapture(e.currentTarget, e.pointerId);
                        setWeighing(true);
                      }}
                      onPointerUp={(e) => {
                        safeReleasePointerCapture(e.currentTarget, e.pointerId);
                        setWeighing(false);
                      }}
                      onPointerCancel={(e) => {
                        safeReleasePointerCapture(e.currentTarget, e.pointerId);
                        setWeighing(false);
                      }}
                      onLostPointerCapture={() => setWeighing(false)}
                      onClick={() => {
                        if (!weighing && state.saltWeighedG < DISSOLUTION_SALT_MAX_G) {
                          labAudio.playClick();
                          onWeighSaltStep(0.85);
                        }
                      }}
                      className={`h-8 rounded-lg text-[9.5px] sm:text-[10px] font-extrabold border transition-colors cursor-pointer touch-none ${
                        weighing
                          ? 'bg-indigo-600 text-white border-indigo-700'
                          : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border-indigo-200'
                      }`}
                    >
                      {weighing
                        ? isAr ? 'جاري الوزن...' : 'Weighing...'
                        : isAr ? 'اضغط للوزن' : 'Hold Weigh'}
                    </button>
                    <button
                      type="button"
                      data-testid="diss-salt-drag-btn"
                      disabled={state.saltWeighedG < 0.5}
                      onPointerDown={(e) => beginDrag('salt', e)}
                      onPointerMove={moveDrag}
                      onPointerUp={endDrag}
                      onPointerCancel={cancelDrag}
                      onLostPointerCapture={() => cancelDrag()}
                      className="h-8 rounded-lg bg-slate-900 disabled:bg-slate-200 disabled:text-slate-400 text-white text-[9.5px] sm:text-[10px] font-extrabold cursor-grab active:cursor-grabbing disabled:cursor-not-allowed touch-none"
                    >
                      {isAr ? 'اسحب للدورق' : 'Drag to Vessel'}
                    </button>
                  </div>
                ) : (
                  <div
                    data-testid="diss-salt-added-badge"
                    className="h-7 rounded-lg bg-emerald-100 text-emerald-900 text-[10px] font-extrabold inline-flex items-center justify-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{isAr ? 'تم نقل الملح' : 'Salt Transferred'}</span>
                  </div>
                )}
              </div>

              {/* Concentrated Acid Dropper (HCl / H3PO4) */}
              <div
                data-testid="diss-acid-station"
                className="rounded-2xl border-2 border-amber-200 bg-white/95 p-2 sm:p-2.5 flex flex-col gap-1.5 shadow-xs"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-extrabold text-amber-950">
                    <TestTube2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>{isAr ? 'تعديل الأس الهيدروجيني' : 'pH Adjustment'}</span>
                  </span>
                  <span dir="ltr" className="font-lab-mono text-[9.5px] font-bold text-slate-500">
                    {state.acidDropsAdded} {isAr ? 'قطرة' : 'drp'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1">
                  {(['H3PO4', 'HCl'] as const).map((acid) => {
                    const active = state.acidChoice === acid;
                    return (
                      <button
                        key={acid}
                        type="button"
                        data-testid={`diss-acid-choice-${acid}`}
                        onClick={() => {
                          labAudio.playClick();
                          onSelectAcid(acid);
                        }}
                        className={`h-7 rounded-lg text-[10px] font-extrabold border cursor-pointer transition-colors ${
                          active
                            ? 'bg-amber-500 border-amber-600 text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-amber-50'
                        }`}
                      >
                        <ChemText>{acid === 'H3PO4' ? 'H₃PO₄' : 'HCl'}</ChemText>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  data-testid="diss-acid-drag-btn"
                  onPointerDown={(e) => beginDrag('acid', e)}
                  onPointerMove={moveDrag}
                  onPointerUp={endDrag}
                  onPointerCancel={cancelDrag}
                  onLostPointerCapture={() => cancelDrag()}
                  onClick={() => {
                    if (!dragItem) {
                      labAudio.playLiquidDrop();
                      onAddAcidDrop(state.acidChoice, 1);
                    }
                  }}
                  className="h-8 rounded-lg bg-amber-100 hover:bg-amber-200 border border-dashed border-amber-500 text-amber-950 text-[9.5px] sm:text-[10px] font-extrabold cursor-grab active:cursor-grabbing touch-none flex items-center justify-center gap-1"
                >
                  <FlaskRound className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isAr ? (
                      <>اسحب قطّارة <ChemText>{acidDisplay}</ChemText> للدورق</>
                    ) : (
                      <>Drag <ChemText>{acidDisplay}</ChemText> Dropper</>
                    )}
                  </span>
                </button>
              </div>
            </>
          ) : (
            /* LEGACY QUICK BUFFER DISPENSER */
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
          )}
        </div>

        {/* CENTER HERO: 1000 mL BOROSILICATE DISSOLUTION VESSEL IN THERMOSTATIC WATER BATH */}
        <div className="col-span-2 order-first sm:order-none sm:col-span-6 flex flex-col items-center justify-center">
          <div
            ref={vesselDropRef}
            data-testid="diss-water-bath"
            className={`w-full max-w-md rounded-3xl border-2 p-2.5 sm:p-3.5 flex flex-col items-center gap-1.5 transition-colors shadow-[0_22px_42px_-16px_rgba(15,23,42,0.2)] ${
              dragItem?.overVessel
                ? dragItem.kind === 'acid'
                  ? 'bg-amber-50/90 border-amber-500 ring-4 ring-amber-200/70'
                  : 'bg-emerald-50/90 border-emerald-500 ring-4 ring-emerald-200/70'
                : state.waterOnAcidVaporActive
                  ? 'bg-rose-50/75 border-rose-400'
                  : 'bg-white/95 border-slate-200/95'
            }`}
          >
            <div className="w-full flex items-center justify-between gap-2 px-1">
              <span className="text-[10.5px] sm:text-xs font-extrabold text-slate-700 truncate">
                {t('dissolution.vesselTitle')}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  data-testid="diss-ph-readout"
                  className={`font-lab-mono text-[10px] font-extrabold px-1.5 py-0.5 rounded-md border ${
                    phInSpec
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                      : state.acidInVesselFirst
                        ? 'bg-rose-50 border-rose-300 text-rose-700'
                        : 'bg-sky-50 border-sky-200 text-sky-700'
                  }`}
                >
                  <ChemText>pH {state.bufferPh.toFixed(2)}</ChemText>
                </span>
                <span
                  data-testid="diss-vol-readout-pill"
                  className="font-lab-mono text-[10px] font-extrabold text-slate-600"
                >
                  <ChemText>{Math.round(state.mediaVolumeMl)} / 900 mL</ChemText>
                </span>
              </div>
            </div>

            <div dir="ltr" className="w-full flex justify-center">
              <svg
                direction="ltr"
                style={{ direction: 'ltr' }}
                viewBox="0 0 300 220"
                className="w-full max-w-[295px] h-32 sm:h-52 overflow-visible"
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
                  {/* Concentrated acid puddle warning when added to dry vessel */}
                  {state.acidInVesselFirst && state.mediaVolumeMl < 50 && (
                    <rect
                      x="94"
                      y="172"
                      width="112"
                      height="16"
                      fill="#F59E0B"
                      opacity="0.58"
                    />
                  )}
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
                  {/* Visible phosphate crystals settled before full water addition */}
                  {state.saltAddedToVessel && state.mediaVolumeMl < 250 && (
                    <g opacity="0.88">
                      {[126, 138, 148, 159, 171].map((cx, i) => (
                        <circle key={cx} cx={cx} cy={176 - (i % 2) * 3} r={2.8} fill="#FFFFFF" />
                      ))}
                    </g>
                  )}
                </g>

                {/* Exothermic Vapor / Mist Hazard Plume when Water hits Concentrated Acid */}
                {state.waterOnAcidVaporActive && (
                  <g data-testid="diss-acid-vapor-svg" className="pointer-events-none">
                    {[
                      { cx: 132, cy: 26, r: 16, o: 0.72 },
                      { cx: 152, cy: 14, r: 21, o: 0.78 },
                      { cx: 170, cy: 24, r: 15, o: 0.66 },
                      { cx: 144, cy: 4, r: 14, o: 0.56 },
                      { cx: 162, cy: 2, r: 12, o: 0.48 },
                    ].map((puff, idx) => (
                      <circle
                        key={idx}
                        cx={puff.cx}
                        cy={puff.cy}
                        r={puff.r}
                        fill="#F1F5F9"
                        stroke="#F43F5E"
                        strokeOpacity="0.35"
                        strokeWidth="1"
                        opacity={puff.o}
                      />
                    ))}
                  </g>
                )}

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

            {isPharma && (
              <div className="w-full flex flex-wrap items-center justify-center gap-1 text-[9.5px] font-extrabold">
                <span className={`px-2 py-0.5 rounded-full border ${state.saltAddedToVessel ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                  {isAr ? '1. ملح' : '1. Salt'}
                </span>
                <span className={`px-2 py-0.5 rounded-full border ${volInSpec ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                  {isAr ? '2. ماء 900 mL' : '2. Water 900 mL'}
                </span>
                <span className={`px-2 py-0.5 rounded-full border ${phInSpec && state.bufferPhVerified ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                  <ChemText>pH {DISSOLUTION_BUFFER_TARGET_PH.toFixed(1)}</ChemText>
                </span>
                <span className={`px-2 py-0.5 rounded-full border ${state.degassed ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                  {isAr ? '4. تفريغ' : '4. Degas'}
                </span>
                <span className={`px-2 py-0.5 rounded-full border ${tempInSpec ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                  <ChemText>37 °C</ChemText>
                </span>
              </div>
            )}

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

        {/* END FLANK: SOLVENT POUR (Pharma) + pH VERIFY + VACUUM DEGASSER + TEMP CONTROLLER */}
        <div className="col-span-1 sm:col-span-3 flex flex-col gap-1.5 sm:gap-2 justify-center">
          {isPharma && (
            <>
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
                className={`rounded-2xl border-2 p-2 flex items-center justify-between gap-2 transition-all cursor-pointer select-none touch-none ${
                  pouring
                    ? 'bg-sky-500 border-sky-600 text-white'
                    : volInSpec
                      ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                      : 'bg-white border-sky-400 text-slate-900 shadow-xs'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-extrabold">
                  <Droplets className="w-4 h-4 shrink-0" />
                  <span>{isAr ? 'ماء نقي (اضغط مطولاً)' : 'Purified Water (Hold)'}</span>
                </span>
                <span
                  data-testid="diss-vol-readout"
                  dir="ltr"
                  className="font-lab-mono text-xs font-extrabold tabular-nums shrink-0"
                >
                  {Math.round(state.mediaVolumeMl)} mL
                </span>
              </button>

              <button
                type="button"
                data-testid="diss-verify-ph-btn"
                disabled={state.mediaVolumeMl < 100}
                onClick={() => {
                  labAudio.playThermalBeep();
                  onVerifyPh();
                }}
                className={`h-8 rounded-xl border text-[10px] sm:text-[11px] font-extrabold px-2.5 flex items-center justify-between gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  state.bufferPhVerified && phInSpec
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                    : 'bg-white border-indigo-200 hover:bg-indigo-50 text-indigo-900'
                }`}
              >
                <span>{isAr ? 'التحقق من pH' : 'Verify pH'}</span>
                <span dir="ltr" className="font-lab-mono font-extrabold">
                  {state.bufferPh.toFixed(2)} {state.bufferPhVerified && phInSpec ? '✓' : ''}
                </span>
              </button>
            </>
          )}

          <button
            type="button"
            data-testid="diss-degas-btn"
            disabled={state.mediaVolumeMl < 100 || state.degassed || degassingActive}
            onClick={() => {
              labAudio.playThermalBeep();
              onStartDegas();
            }}
            className={`rounded-2xl border-2 p-2 sm:p-2.5 flex flex-col items-center gap-1 transition-all touch-none ${
              state.degassed
                ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                : degassingActive
                  ? 'bg-sky-50 border-sky-500 text-sky-950'
                  : state.mediaVolumeMl >= 100
                    ? 'bg-white/95 border-amber-400 hover:bg-amber-50/70 text-slate-900 shadow-sm cursor-pointer'
                    : 'bg-white/75 border-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            <div className="flex items-center gap-1.5">
              {state.degassed ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <Wind className="w-4 h-4 text-sky-600 shrink-0" />
              )}
              <span className="text-[10px] sm:text-xs font-extrabold leading-tight">
                {t('dissolution.degasserLabel')}
              </span>
            </div>

            <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-150 ${
                  state.degassed ? 'bg-emerald-500' : 'bg-sky-500'
                }`}
                style={{ width: `${state.degasProgress}%` }}
              />
            </div>

            <span className="text-[9px] sm:text-[10px] font-bold text-center leading-snug text-slate-600">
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
            className="rounded-2xl bg-slate-900 border border-slate-700 p-2 sm:p-2.5 text-white shadow-sm flex flex-col items-center gap-1"
          >
            <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-extrabold text-slate-300">
              <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{t('dissolution.tempControllerLabel')}</span>
            </div>

            <div className="flex items-center justify-center gap-1.5 w-full">
              <button
                type="button"
                data-testid="diss-temp-down"
                aria-label={`${t('dissolution.tempControllerLabel')} -0.5 °C`}
                onClick={() => {
                  labAudio.playClick();
                  onAdjustTemp(-0.5);
                }}
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 flex items-center justify-center cursor-pointer touch-none shrink-0"
              >
                <ChevronDown className="w-4 h-4" />
              </button>

              <span
                dir="ltr"
                data-testid="diss-temp-val"
                className={`font-lab-mono text-sm sm:text-lg font-extrabold tabular-nums min-w-[60px] text-center ${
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
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 flex items-center justify-center cursor-pointer touch-none shrink-0"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
            </div>

            <span className="font-lab-mono text-[9px] font-bold text-slate-400">
              {t('dissolution.tempTargetTag')}
            </span>
          </div>
        </div>
      </div>

      {/* FLOATING DRAG GHOST (SALT WEIGH BOAT OR ACID DROPPER) */}
      {dragItem && (
        <div
          style={{
            left: `${dragItem.x}px`,
            top: `${dragItem.y}px`,
            transform: 'translate(-50%, -50%)',
          }}
          className="fixed z-50 pointer-events-none"
        >
          <div
            className={`px-3 py-1.5 rounded-full border-2 shadow-xl text-xs font-extrabold whitespace-nowrap ${
              dragItem.kind === 'acid'
                ? dragItem.overVessel
                  ? 'bg-amber-500 border-amber-700 text-white'
                  : 'bg-amber-100 border-amber-500 text-amber-950'
                : dragItem.overVessel
                  ? 'bg-emerald-500 border-emerald-700 text-white'
                  : 'bg-white border-indigo-500 text-indigo-950'
            }`}
          >
            {dragItem.kind === 'acid' ? (
              <ChemText>{acidDisplay}</ChemText>
            ) : (
              <ChemText>{`${state.saltWeighedG.toFixed(2)} g KH₂PO₄`}</ChemText>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

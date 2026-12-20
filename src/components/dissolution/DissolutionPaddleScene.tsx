import React, { useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Gauge,
  Play,
  Scale,
  Syringe,
} from 'lucide-react';
import {
  DISSOLUTION_DURATION_MIN,
  DISSOLUTION_SAMPLE_TARGET_ML,
  DissolutionState,
  getDosageDropPrerequisites,
  getFormulationProfile,
  getTargetRpmForApparatus,
  isCapsuleFloatingInPaddle,
  isPaddleRpmInSpec,
} from '../../engine/dissolutionEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import { ChemText } from '../common/ChemText';

interface DissolutionPaddleSceneProps {
  state: DissolutionState;
  onAdjustRpm: (deltaRpm: number) => void;
  onPlaceUnitOnBalance: () => void;
  onRecordSampleLog: (note?: string) => void;
  onDropTablet: (options?: { enforceChecks?: boolean }) => void;
  onLowerPaddle: () => void;
  onStartRun: () => void;
  onPullSyringeDelta: (deltaPct: number) => void;
  onProceedToQuantify: () => void;
}

export function DissolutionPaddleScene({
  state,
  onAdjustRpm,
  onPlaceUnitOnBalance,
  onRecordSampleLog,
  onDropTablet,
  onLowerPaddle,
  onStartRun,
  onPullSyringeDelta,
  onProceedToQuantify,
}: DissolutionPaddleSceneProps) {
  const { t, lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const isPharma = state.benchMode === 'pharmacopeial';
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;

  const vesselDropRef = useRef<HTMLDivElement>(null);
  const balanceDropRef = useRef<HTMLDivElement>(null);
  const [tabletDrag, setTabletDrag] = useState<{
    x: number;
    y: number;
    overVessel: boolean;
    overBalance: boolean;
  } | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [blockedHint, setBlockedHint] = useState(false);

  const syringeDragYRef = useRef<number | null>(null);

  const isBasket = state.apparatus === 'basket';
  const isCapsule = state.dosageForm === 'capsule';
  const floatingCapsule = isCapsuleFloatingInPaddle(state);
  const formulation = getFormulationProfile(
    state.dosageForm,
    state.formulationType
  );

  const targetRpm = getTargetRpmForApparatus(state.apparatus);
  const isRunning = state.runStatus === 'running';
  const isComplete = state.runStatus === 'complete';
  const rpmInSpec = isPaddleRpmInSpec(state.rpm, state.apparatus);
  const canLower = !state.paddleLowered && (!isBasket || state.tabletDropped);
  const canStartRun =
    state.tabletDropped && state.paddleLowered && state.runStatus === 'idle';
  const progressNorm = state.elapsedMin / DISSOLUTION_DURATION_MIN;

  const prereq = getDosageDropPrerequisites(state);

  const isOverRect = (
    el: HTMLDivElement | null,
    clientX: number,
    clientY: number
  ): boolean => {
    const rect = el?.getBoundingClientRect();
    if (!rect) return false;
    return (
      clientX >= rect.left - 24 &&
      clientX <= rect.right + 24 &&
      clientY >= rect.top - 24 &&
      clientY <= rect.bottom + 24
    );
  };

  const tryDropIntoVessel = () => {
    if (isPharma && !prereq.allReady) {
      setBlockedHint(true);
      return;
    }
    setBlockedHint(false);
    labAudio.playLiquidDrop();
    onDropTablet(isPharma ? { enforceChecks: true } : undefined);
  };

  const handleTabletPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (state.tabletDropped) return;
    e.preventDefault();
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    setTabletDrag({
      x: e.clientX,
      y: e.clientY,
      overVessel: isOverRect(vesselDropRef.current, e.clientX, e.clientY),
      overBalance: isOverRect(balanceDropRef.current, e.clientX, e.clientY),
    });
  };

  const handleTabletPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!tabletDrag) return;
    setTabletDrag({
      x: e.clientX,
      y: e.clientY,
      overVessel: isOverRect(vesselDropRef.current, e.clientX, e.clientY),
      overBalance: isOverRect(balanceDropRef.current, e.clientX, e.clientY),
    });
  };

  const handleTabletPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    safeReleasePointerCapture(e.currentTarget, e.pointerId);
    if (!tabletDrag) return;
    const droppedBalance = isPharma && isOverRect(balanceDropRef.current, e.clientX, e.clientY);
    const droppedVessel = isOverRect(vesselDropRef.current, e.clientX, e.clientY);
    setTabletDrag(null);
    if (droppedBalance) {
      labAudio.playClick();
      onPlaceUnitOnBalance();
      setBlockedHint(false);
      return;
    }
    if (droppedVessel) {
      tryDropIntoVessel();
    }
  };

  // Cumulative upward syringe pull (comfortable 70px stroke on mobile)
  const handleSyringeDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!isComplete) return;
    e.preventDefault();
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    syringeDragYRef.current = e.clientY;
  };

  const handleSyringeMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (syringeDragYRef.current === null || !isComplete) return;
    const dyUp = syringeDragYRef.current - e.clientY;
    if (Math.abs(dyUp) >= 3) {
      syringeDragYRef.current = e.clientY;
      const deltaPct = (dyUp / 70) * 100;
      onPullSyringeDelta(deltaPct);
    }
  };

  const handleSyringeUp = (e?: React.PointerEvent<HTMLButtonElement>) => {
    if (e) {
      safeReleasePointerCapture(e.currentTarget, e.pointerId);
    }
    if (syringeDragYRef.current !== null) {
      syringeDragYRef.current = null;
      labAudio.playLiquidDrop();
    }
  };

  const handleSyringeCancel = (e?: React.PointerEvent<HTMLButtonElement>) => {
    if (e) {
      safeReleasePointerCapture(e.currentTarget, e.pointerId);
    }
    syringeDragYRef.current = null;
  };

  const sampledMl = (state.syringeFillPct / 100) * DISSOLUTION_SAMPLE_TARGET_ML;
  const dosageScale = Math.max(0.24, 1 - progressNorm * 0.76);
  const cloudOpacity = state.tabletDropped
    ? Math.min(0.75, progressNorm * 0.85)
    : 0;
  const spinDurationSec = Math.max(0.28, 60 / Math.max(20, state.rpm) / 1.4);

  // Dosage unit SVG visual (Capsule vs Scored Tablet)
  const renderDosageSvg = (scale: number) =>
    isCapsule ? (
      <g transform={`scale(${scale})`}>
        {/* Two-Tone Gelatin Capsule */}
        <rect
          x="-15"
          y="-6.5"
          width="16"
          height="13"
          rx="6.5"
          fill="#0284C7"
          stroke="#0369A1"
          strokeWidth="1.2"
        />
        <rect
          x="-1"
          y="-6.5"
          width="16"
          height="13"
          rx="6.5"
          fill="#F8FAFC"
          stroke="#94A3B8"
          strokeWidth="1.2"
        />
        <line x1="0" y1="-6.5" x2="0" y2="6.5" stroke="#0369A1" strokeWidth="1" />
      </g>
    ) : (
      <g transform={`scale(${scale})`}>
        <ellipse
          cx="0"
          cy="0"
          rx="15"
          ry="7"
          fill="#FFFFFF"
          stroke="#94A3B8"
          strokeWidth="1.5"
        />
        <line x1="-9" y1="0" x2="9" y2="0" stroke="#CBD5E1" strokeWidth="1.2" />
      </g>
    );

  return (
    <div
      data-testid="diss-scene-paddle"
      className="flex-1 min-h-0 w-full max-w-5xl mx-auto px-2 sm:px-5 py-1 sm:py-2 flex flex-col items-center justify-between gap-1.5 overflow-y-auto overscroll-contain sm:overflow-hidden"
    >
      <div className="flex-1 min-h-0 w-full grid grid-cols-2 sm:grid-cols-12 gap-1.5 sm:gap-3 items-center">
        {/* START FLANK: RPM CONTROLLER & DRAGGABLE DOSAGE UNIT + BALANCE / SAMPLE LOG */}
        <div className="col-span-1 sm:col-span-3 flex flex-col gap-1.5 sm:gap-2 justify-center">
          {/* Rotary/Tactile RPM Controller */}
          <div
            data-testid="diss-rpm-controller"
            className="rounded-2xl bg-slate-900 border border-slate-700 p-2.5 sm:p-3.5 text-white shadow-sm flex flex-col items-center gap-1.5"
          >
            <div className="flex items-center gap-1.5 text-[10.5px] sm:text-xs font-extrabold text-slate-300">
              <Gauge className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>{t('dissolution.rpmControllerLabel')}</span>
            </div>

            <div className="flex items-center justify-center gap-1.5 w-full">
              <button
                type="button"
                data-testid="diss-rpm-down"
                disabled={isRunning}
                aria-label={`${t('dissolution.rpmControllerLabel')} -5 RPM`}
                onClick={() => {
                  labAudio.playClick();
                  onAdjustRpm(-5);
                }}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 text-slate-100 flex items-center justify-center cursor-pointer touch-none shrink-0"
              >
                <ChevronDown className="w-4 h-4" />
              </button>

              <span
                dir="ltr"
                data-testid="diss-rpm-val"
                className={`font-lab-mono text-base sm:text-xl font-extrabold tabular-nums min-w-[66px] text-center ${
                  rpmInSpec ? 'text-emerald-400' : 'text-sky-300'
                }`}
              >
                {state.rpm} RPM
              </span>

              <button
                type="button"
                data-testid="diss-rpm-up"
                disabled={isRunning}
                aria-label={`${t('dissolution.rpmControllerLabel')} +5 RPM`}
                onClick={() => {
                  labAudio.playClick();
                  onAdjustRpm(5);
                }}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 text-slate-100 flex items-center justify-center cursor-pointer touch-none shrink-0"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
            </div>

            <span className="font-lab-mono text-[9.5px] font-bold text-slate-400">
              {t('dissolution.rpmTargetTag', { rpm: String(targetRpm) })}
            </span>
          </div>

          {/* Dosage Form Dock (Tablet or Capsule — Drag & Drop + Tap Fallback) */}
          <div className="rounded-2xl bg-white/95 border-2 border-slate-200 p-2.5 sm:p-3 flex flex-col items-center gap-1.5 shadow-xs">
            <span className="text-[10.5px] sm:text-xs font-extrabold text-slate-800 text-center leading-tight">
              {isCapsule
                ? t('dissolution.capsuleLabel')
                : t('dissolution.tabletLabel')}
            </span>
            <span className="text-[9px] sm:text-[10px] font-bold text-sky-700 text-center leading-tight line-clamp-2">
              {lang === 'ar' ? formulation.nameAr : formulation.nameEn}
            </span>

            {!state.tabletDropped ? (
              <button
                type="button"
                data-testid="diss-tablet-drag"
                onPointerDown={handleTabletPointerDown}
                onPointerMove={handleTabletPointerMove}
                onPointerUp={handleTabletPointerUp}
                onPointerCancel={(e) => {
                  safeReleasePointerCapture(e.currentTarget, e.pointerId);
                  setTabletDrag(null);
                }}
                onLostPointerCapture={() => setTabletDrag(null)}
                onClick={() => {
                  if (!tabletDrag) {
                    if (isPharma && !state.unitWeighedOnBalance) {
                      labAudio.playClick();
                      onPlaceUnitOnBalance();
                    } else {
                      tryDropIntoVessel();
                    }
                  }
                }}
                aria-label={
                  isBasket
                    ? t('dissolution.basketLoadHint')
                    : t('dissolution.tabletDragHint')
                }
                className="w-full h-10 rounded-xl bg-sky-50/70 border-2 border-dashed border-sky-400 hover:bg-sky-100/70 flex items-center justify-center cursor-grab active:cursor-grabbing touch-none"
              >
                {isCapsule ? (
                  <div className="w-11 h-5 rounded-full overflow-hidden border border-sky-700/40 shadow-sm flex">
                    <span className="flex-1 bg-sky-600" />
                    <span className="flex-1 bg-white" />
                  </div>
                ) : (
                  <div className="w-11 h-5 rounded-full bg-gradient-to-b from-white via-slate-50 to-slate-200 border border-slate-300 shadow-sm flex items-center justify-center">
                    <span className="w-0.5 h-3.5 bg-slate-300/90" />
                  </div>
                )}
              </button>
            ) : (
              <div
                data-testid="diss-tablet-seated"
                className="w-full h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center gap-1.5 text-[10px] font-extrabold text-emerald-700 px-1.5 text-center"
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isBasket
                    ? t('dissolution.basketLoadedBadge')
                    : t('dissolution.tabletDroppedBadge')}
                </span>
              </div>
            )}

            {/* Analytical Balance Pan & Inline Sample Log (Pharmacopeial Bench Mode) */}
            {isPharma && (
              <div
                ref={balanceDropRef}
                data-testid="diss-dosage-balance"
                className={`w-full rounded-xl border p-1.5 space-y-1 transition-colors ${
                  tabletDrag?.overBalance
                    ? 'bg-indigo-100 border-indigo-500 ring-2 ring-indigo-300'
                    : state.unitWeighedOnBalance
                      ? 'bg-emerald-50/75 border-emerald-300'
                      : 'bg-slate-50 border-dashed border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[9.5px] font-extrabold text-slate-700">
                  <span className="inline-flex items-center gap-1">
                    <Scale className="w-3 h-3 text-indigo-600 shrink-0" />
                    <span>{isAr ? 'الميزان التحليلي' : 'Balance'}</span>
                  </span>
                  <span
                    data-testid="diss-dosage-mass-readout"
                    dir="ltr"
                    className="font-lab-mono font-extrabold text-slate-900 tabular-nums"
                  >
                    {state.balanceReadingMg !== null ? (
                      <ChemText>{`${state.balanceReadingMg.toFixed(1)} mg`}</ChemText>
                    ) : (
                      '— mg'
                    )}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={noteInput}
                    maxLength={60}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder={isAr ? 'ملاحظة الدفعة...' : 'Batch note...'}
                    aria-label={isAr ? 'ملاحظة سجل العينة' : 'Sample log note'}
                    className="min-w-0 flex-1 h-6 px-1.5 rounded-md border border-slate-200 bg-white text-[9.5px] text-slate-800"
                  />
                  <button
                    type="button"
                    data-testid="diss-record-log-btn"
                    disabled={!state.unitWeighedOnBalance}
                    onClick={() => {
                      labAudio.playClick();
                      onRecordSampleLog(noteInput);
                      setNoteInput('');
                      setBlockedHint(false);
                    }}
                    className="h-6 px-2 rounded-md bg-slate-900 disabled:bg-slate-200 disabled:text-slate-400 text-white text-[9.5px] font-extrabold inline-flex items-center gap-0.5 cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <ClipboardList className="w-3 h-3" />
                    <span>{isAr ? 'تسجيل' : 'Log'}</span>
                  </button>
                </div>

                {state.sampleLog.length > 0 && (
                  <div
                    data-testid="diss-sample-log-list"
                    className="max-h-12 overflow-y-auto space-y-0.5 pt-0.5 border-t border-slate-200/80"
                  >
                    {state.sampleLog.slice(-2).map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between text-[9px] font-bold text-emerald-900"
                      >
                        <span className="truncate">{isAr ? entry.labelAr : entry.labelEn}</span>
                        <ChemText className="font-lab-mono shrink-0">{`${entry.massMg.toFixed(1)} mg`}</ChemText>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <span className="text-[9px] sm:text-[9.5px] font-semibold text-slate-500 text-center leading-snug">
              {state.tabletDropped
                ? isBasket
                  ? t('dissolution.snapBasketHint')
                  : t('dissolution.paddleLoweredBadge')
                : isPharma && !state.unitWeighedOnBalance
                  ? isAr ? 'اسحب الوحدة للميزان أولاً' : 'Drag unit onto Balance first'
                  : isPharma && state.sampleLog.length === 0
                    ? isAr ? 'سجّل الكتلة ثم اسحب للدورق' : 'Log mass, then drag to vessel'
                    : isBasket
                      ? t('dissolution.basketLoadHint')
                      : t('dissolution.tabletDragHint')}
            </span>

            {blockedHint && isPharma && !prereq.allReady && (
              <div
                data-testid="diss-prereq-warning"
                className="w-full rounded-lg bg-amber-50 border border-amber-300 px-1.5 py-1 text-[9px] font-bold text-amber-900 text-center leading-snug"
              >
                {isAr ? 'مطلوب قبل الإسقاط: ' : 'Required before drop: '}
                {!prereq.tempOk && <ChemText>37 °C </ChemText>}
                {!prereq.degasOk && (isAr ? 'تفريغ · ' : 'Degas · ')}
                {!prereq.weighedOk && (isAr ? 'وزن · ' : 'Weigh · ')}
                {!prereq.loggedOk && (isAr ? 'تسجيل' : 'Log')}
              </div>
            )}
          </div>
        </div>

        {/* CENTER HERO: USP APPARATUS 1 (BASKET) OR APPARATUS 2 (PADDLE) VESSEL */}
        <div className="col-span-2 order-first sm:order-none sm:col-span-6 flex flex-col items-center justify-center">
          <div
            ref={vesselDropRef}
            data-testid="diss-vessel-dropzone"
            data-apparatus={state.apparatus}
            onClick={() => {
              if (!state.tabletDropped) {
                tryDropIntoVessel();
              }
            }}
            className={`w-full max-w-md rounded-3xl border-2 p-3 sm:p-4 flex flex-col items-center gap-2 transition-colors shadow-[0_20px_40px_-16px_rgba(15,23,42,0.22)] ${
              tabletDrag?.overVessel
                ? isPharma && !prereq.allReady
                  ? 'bg-amber-50/90 border-amber-500 ring-4 ring-amber-200/70'
                  : 'bg-emerald-50/90 border-emerald-500 ring-4 ring-emerald-200/70'
                : 'bg-white/95 border-slate-200/95'
            }`}
          >
            {/* Instrument Head Controls: Lower Paddle / Snap Basket + Start 30-Min Run */}
            <div className="w-full flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
              <button
                type="button"
                data-testid="diss-lower-paddle-btn"
                disabled={!canLower}
                onClick={(e) => {
                  e.stopPropagation();
                  labAudio.playPipetteSnap();
                  onLowerPaddle();
                }}
                className={`h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl border text-[10px] sm:text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors touch-none max-w-full ${
                  state.paddleLowered
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800 cursor-default'
                    : canLower
                      ? 'bg-amber-50 border-amber-400 hover:bg-amber-100 text-amber-950 cursor-pointer'
                      : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                <ArrowDownToLine className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {state.paddleLowered
                    ? isBasket
                      ? t('dissolution.basketLoweredBadge')
                      : t('dissolution.paddleLoweredBadge')
                    : isBasket
                      ? t('dissolution.snapBasketHint')
                      : t('dissolution.lowerPaddleHint')}
                </span>
              </button>

              <button
                type="button"
                data-testid="diss-start-run-btn"
                disabled={!canStartRun}
                onClick={(e) => {
                  e.stopPropagation();
                  labAudio.playThermalBeep();
                  onStartRun();
                }}
                className={`h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl text-[10px] sm:text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors touch-none ${
                  canStartRun
                    ? 'bg-sky-500 hover:bg-sky-600 text-white cursor-pointer shadow-xs'
                    : isComplete
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                }`}
              >
                <Play className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isRunning
                    ? t('dissolution.runningLabel', {
                        min: state.elapsedMin.toFixed(0),
                      })
                    : isComplete
                      ? '30 / 30 min ✓'
                      : t('dissolution.startRunSwitch')}
                </span>
              </button>
            </div>

            {/* USP Apparatus 1 (Basket) OR Apparatus 2 (Paddle) SVG */}
            <div dir="ltr" className="w-full flex justify-center relative">
              <svg
                direction="ltr"
                style={{ direction: 'ltr' }}
                viewBox="0 0 280 198"
                className="w-full max-w-[290px] h-40 sm:h-52 overflow-visible"
                role="img"
                aria-label={
                  isBasket
                    ? 'USP Apparatus 1 Wire-Mesh Basket Dissolution Vessel'
                    : 'USP Apparatus 2 Paddle Dissolution Vessel'
                }
              >
                <defs>
                  <linearGradient id="paddleMediaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#0284C7" stopOpacity="0.58" />
                  </linearGradient>
                  <radialGradient id="drugCloudGrad" cx="50%" cy="55%" r="55%">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
                    <stop offset="65%" stopColor="#E0F2FE" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
                  </radialGradient>
                  <pattern
                    id="basketWireMesh"
                    width="6"
                    height="6"
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d="M 6 0 L 0 0 0 6"
                      fill="none"
                      stroke="#475569"
                      strokeWidth="0.9"
                    />
                  </pattern>
                </defs>

                {/* Vessel Media Fill */}
                <path
                  d="M 74 52 L 206 52 L 206 138 A 66 48 0 0 1 74 138 Z"
                  fill="url(#paddleMediaGrad)"
                />
                <ellipse cx="140" cy="52" rx="66" ry="5" fill="#BAE6FD" opacity="0.9" />

                {/* Dissolving Drug Plume */}
                {cloudOpacity > 0.02 && (
                  <ellipse
                    cx="140"
                    cy={
                      isBasket
                        ? 136 - progressNorm * 14
                        : floatingCapsule
                          ? 74 + progressNorm * 12
                          : 162 - progressNorm * 30
                    }
                    rx={22 + progressNorm * 38}
                    ry={14 + progressNorm * 26}
                    fill="url(#drugCloudGrad)"
                    opacity={cloudOpacity}
                  />
                )}

                {/* Stainless Cannula Sampling Probe */}
                <path
                  d="M 186 24 L 186 122"
                  stroke="#64748B"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <rect
                  x="182"
                  y="120"
                  width="8"
                  height="10"
                  rx="2"
                  fill="#CBD5E1"
                  stroke="#475569"
                  strokeWidth="1"
                />

                {/* APPARATUS 1: ROTATING WIRE-MESH BASKET ASSEMBLY */}
                {isBasket ? (
                  <motion.g
                    data-testid="diss-apparatus-basket-svg"
                    animate={{ y: state.paddleLowered ? 62 : 0 }}
                    transition={{ type: 'spring', stiffness: 220, damping: 24 }}
                  >
                    {/* Stainless Shaft */}
                    <rect
                      x="137"
                      y="2"
                      width="6"
                      height="64"
                      rx="2"
                      fill="#94A3B8"
                      stroke="#475569"
                      strokeWidth="1"
                    />
                    {/* Spring-Clip Basket Hub Collar */}
                    <rect
                      x="120"
                      y="64"
                      width="40"
                      height="7"
                      rx="2.5"
                      fill="#CBD5E1"
                      stroke="#334155"
                      strokeWidth="1.3"
                    />
                    {/* Dosage seated INSIDE Wire-Mesh Basket */}
                    {state.tabletDropped && (
                      <g transform="translate(140, 88)">
                        {renderDosageSvg(dosageScale * 0.88)}
                      </g>
                    )}
                    {/* 40-Mesh Wire Cylinder */}
                    <motion.rect
                      x="121"
                      y="71"
                      width="38"
                      height="32"
                      rx="4"
                      fill="url(#basketWireMesh)"
                      stroke="#334155"
                      strokeWidth="1.7"
                      style={{ transformOrigin: '140px 87px' }}
                      animate={
                        isRunning
                          ? { scaleX: [1, 0.88, 1, 0.88, 1] }
                          : { scaleX: 1 }
                      }
                      transition={
                        isRunning
                          ? {
                              duration: spinDurationSec,
                              repeat: Infinity,
                              ease: 'linear',
                            }
                          : { duration: 0.2 }
                      }
                    />
                    {/* Clinging air bubbles on basket mesh if un-degassed */}
                    {!state.degassed && state.tabletDropped && (
                      <g data-testid="diss-clinging-bubbles">
                        {[
                          [124, 82, 2.5],
                          [134, 94, 2.3],
                          [151, 86, 2.7],
                          [143, 98, 2.2],
                        ].map(([bx, by, br], idx) => (
                          <circle
                            key={idx}
                            cx={bx}
                            cy={by}
                            r={br}
                            fill="#FFFFFF"
                            stroke="#F59E0B"
                            strokeWidth="0.9"
                          />
                        ))}
                      </g>
                    )}
                  </motion.g>
                ) : (
                  /* APPARATUS 2: ROTATING PADDLE ASSEMBLY */
                  <motion.g
                    data-testid="diss-apparatus-paddle-svg"
                    animate={{ y: state.paddleLowered ? 48 : 0 }}
                    transition={{ type: 'spring', stiffness: 220, damping: 24 }}
                  >
                    <rect
                      x="137"
                      y="4"
                      width="6"
                      height="96"
                      rx="2"
                      fill="#94A3B8"
                      stroke="#475569"
                      strokeWidth="1"
                    />
                    <motion.path
                      d="M 114 96 L 166 96 L 160 112 L 120 112 Z"
                      fill="#CBD5E1"
                      stroke="#334155"
                      strokeWidth="1.5"
                      style={{ transformOrigin: '140px 104px' }}
                      animate={
                        isRunning
                          ? { scaleX: [1, 0.22, 1, 0.22, 1] }
                          : { scaleX: 1 }
                      }
                      transition={
                        isRunning
                          ? {
                              duration: spinDurationSec,
                              repeat: Infinity,
                              ease: 'linear',
                            }
                          : { duration: 0.2 }
                      }
                    />
                  </motion.g>
                )}

                {/* Apparatus 2 Dosage Unit: Sinks to Bottom (Tablet) OR Floats at Meniscus (Capsule without Sinker!) */}
                {!isBasket && state.tabletDropped && (
                  <motion.g
                    data-testid={
                      floatingCapsule
                        ? 'diss-floating-capsule-svg'
                        : 'diss-sunk-tablet-svg'
                    }
                    initial={{ y: floatingCapsule ? -24 : -96, opacity: 0.6 }}
                    animate={
                      floatingCapsule
                        ? { y: [0, -3, 1, 0], rotate: [-6, 5, -4, -6], opacity: 1 }
                        : { y: 0, opacity: 1 }
                    }
                    transition={
                      floatingCapsule
                        ? { duration: 1.8, repeat: Infinity, ease: 'easeInOut' }
                        : { type: 'spring', stiffness: 180, damping: 18 }
                    }
                    style={{
                      transformOrigin: floatingCapsule ? '112px 58px' : '140px 174px',
                    }}
                  >
                    <g
                      transform={
                        floatingCapsule
                          ? 'translate(112, 58)'
                          : 'translate(140, 174)'
                      }
                    >
                      {renderDosageSvg(dosageScale)}
                    </g>

                    {!state.degassed && (
                      <g data-testid="diss-clinging-bubbles">
                        {(floatingCapsule
                          ? [
                              [100, 56, 2.5],
                              [110, 65, 2.3],
                              [122, 57, 2.6],
                            ]
                          : [
                              [126, 171, 2.8],
                              [134, 166, 2.4],
                              [144, 165, 3.0],
                              [153, 170, 2.5],
                            ]
                        ).map(([bx, by, br], idx) => (
                          <circle
                            key={idx}
                            cx={bx}
                            cy={by}
                            r={br}
                            fill="#FFFFFF"
                            stroke="#F59E0B"
                            strokeWidth="0.9"
                            opacity="0.95"
                          />
                        ))}
                      </g>
                    )}
                  </motion.g>
                )}

                {/* Vessel Borosilicate Outline */}
                <path
                  d="M 74 36 L 74 138 A 66 48 0 0 0 206 138 L 206 36"
                  fill="none"
                  stroke="#475569"
                  strokeWidth="2.4"
                />
                <rect
                  x="64"
                  y="30"
                  width="152"
                  height="7"
                  rx="3.5"
                  fill="#F8FAFC"
                  stroke="#64748B"
                  strokeWidth="1.5"
                />
              </svg>
            </div>

            {/* Live Progress Bar & Physical Alerts */}
            <div className="w-full space-y-1.5">
              <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-150 ${
                    isComplete ? 'bg-emerald-500' : 'bg-sky-500'
                  }`}
                  style={{ width: `${Math.round(progressNorm * 100)}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[10px] sm:text-[10.5px] font-bold">
                <span className="text-slate-600">
                  {isComplete
                    ? t('dissolution.runCompleteLabel')
                    : isRunning
                      ? t('dissolution.runningLabel', {
                          min: state.elapsedMin.toFixed(0),
                        })
                      : isBasket
                        ? t('dissolution.basketHeadLabel')
                        : t('dissolution.paddleHeadLabel')}
                </span>
                {floatingCapsule && state.tabletDropped && (
                  <span
                    data-testid="diss-floating-alert"
                    className="inline-flex items-center gap-1 text-amber-700 font-extrabold shrink-0"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>{t('dissolution.capsuleFloatingBadge')}</span>
                  </span>
                )}
                {!state.degassed && state.tabletDropped && (
                  <span className="inline-flex items-center gap-1 text-amber-700 font-extrabold shrink-0">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>{t('dissolution.bubbleClingBadge')}</span>
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* END FLANK: TACTILE SAMPLING SYRINGE (10 mL CANNULA FILTER) */}
        <div className="col-span-1 sm:col-span-3 flex flex-col gap-2 justify-center">
          <div
            data-testid="diss-syringe-station"
            className={`rounded-2xl border-2 p-2.5 sm:p-3.5 flex flex-col items-center gap-2 transition-all ${
              state.sampleWithdrawn
                ? 'bg-emerald-50/90 border-emerald-400 text-emerald-950'
                : isComplete
                  ? 'bg-sky-50/95 border-sky-400 text-slate-900 shadow-md ring-2 ring-sky-200/80'
                  : 'bg-white/80 border-slate-200 text-slate-400'
            }`}
          >
            <div className="flex items-center gap-1.5 text-[10.5px] sm:text-xs font-extrabold text-center leading-tight">
              <Syringe className="w-4 h-4 text-sky-600 shrink-0" />
              <span>{t('dissolution.syringeLabel')}</span>
            </div>

            <button
              type="button"
              data-testid="diss-syringe-plunger"
              disabled={!isComplete}
              onPointerDown={handleSyringeDown}
              onPointerMove={handleSyringeMove}
              onPointerUp={handleSyringeUp}
              onPointerCancel={handleSyringeCancel}
              onLostPointerCapture={() => handleSyringeCancel()}
              onClick={() => {
                if (isComplete && state.syringeFillPct < 100) {
                  labAudio.playLiquidDrop();
                  onPullSyringeDelta(35);
                }
              }}
              aria-label={t('dissolution.syringeDragHint')}
              className="w-full py-2 rounded-xl bg-white border border-slate-300 flex flex-col items-center justify-center gap-1 cursor-ns-resize disabled:cursor-not-allowed select-none touch-none shadow-inner"
            >
              <div
                style={{
                  transform: `translateY(${Math.round((1 - state.syringeFillPct / 100) * 14)}px)`,
                }}
                className="flex flex-col items-center transition-transform duration-75"
                aria-hidden="true"
              >
                <div className="w-10 h-2 rounded-full bg-sky-600" />
                <div className="w-2 h-4 bg-slate-400" />
              </div>

              <div
                className="w-8 h-16 sm:h-20 rounded-md border-2 border-slate-400 bg-slate-50 relative overflow-hidden flex items-end"
                aria-hidden="true"
              >
                <div
                  className="w-full bg-gradient-to-t from-sky-500/85 to-sky-300/75 transition-all duration-100"
                  style={{ height: `${state.syringeFillPct}%` }}
                />
              </div>

              <div className="w-5 h-2 rounded-sm bg-emerald-500" aria-hidden="true" />
            </button>

            <div
              dir="ltr"
              data-testid="diss-syringe-ml"
              className="font-lab-mono text-sm sm:text-base font-extrabold text-sky-700 tabular-nums"
            >
              {sampledMl.toFixed(1)} / 10.0 mL
            </div>

            <span className="text-[9.5px] sm:text-[10.5px] font-bold text-center leading-snug text-slate-600">
              {state.sampleWithdrawn
                ? t('dissolution.syringeDoneBadge')
                : isComplete
                  ? t('dissolution.syringeDragHint')
                  : t('dissolution.syringeWaitHint')}
            </span>

            {state.sampleWithdrawn && (
              <button
                type="button"
                data-testid="diss-goto-quantify"
                onClick={() => {
                  labAudio.playClick();
                  onProceedToQuantify();
                }}
                className="tactile-btn w-full h-9 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 border-emerald-600 text-white text-[10.5px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <span className="truncate">{t('dissolution.proceedToQuantify')}</span>
                <ForwardIcon className="w-3.5 h-3.5 shrink-0" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* FLOATING DRAGGED DOSAGE GHOST */}
      {tabletDrag && (
        <div
          style={{
            left: `${tabletDrag.x}px`,
            top: `${tabletDrag.y}px`,
            transform: 'translate(-50%, -50%)',
          }}
          className="fixed z-50 pointer-events-none"
        >
          {isCapsule ? (
            <div
              className={`w-12 h-5.5 rounded-full overflow-hidden border-2 shadow-xl flex transition-transform ${
                tabletDrag.overVessel
                  ? 'border-emerald-500 scale-115'
                  : 'border-sky-500 scale-105'
              }`}
            >
              <span className="flex-1 bg-sky-600" />
              <span className="flex-1 bg-white" />
            </div>
          ) : (
            <div
              className={`w-12 h-5.5 rounded-full bg-white border-2 shadow-xl flex items-center justify-center transition-transform ${
                tabletDrag.overVessel
                  ? 'border-emerald-500 scale-115'
                  : 'border-sky-500 scale-105'
              }`}
            >
              <span className="w-0.5 h-3.5 bg-slate-300" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
